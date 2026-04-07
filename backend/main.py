import asyncio
import os
import random
from typing import Dict, Optional

import socketio
from dotenv import load_dotenv
from fastapi import FastAPI, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import RedirectResponse

from deezer import get_preview_url
from game import Lobby, LobbyManager, Player
from spotify import exchange_code, get_auth_url, get_playlist_tracks, get_user_info, get_user_playlists

load_dotenv()

FRONTEND_URL = os.getenv("FRONTEND_URL", "http://localhost:5173")

lobby_manager = LobbyManager()
pending_oauth: Dict[str, Dict] = {}
phase_tasks: Dict[str, asyncio.Task] = {}

sio = socketio.AsyncServer(
    async_mode="asgi",
    cors_allowed_origins=[FRONTEND_URL],
    logger=False,
    engineio_logger=False,
)

app = FastAPI()
app.add_middleware(
    CORSMiddleware,
    allow_origins=[FRONTEND_URL],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

combined_app = socketio.ASGIApp(sio, app)


async def emit_lobby(lobby: Lobby):
    await sio.emit("lobby_update", lobby.to_dict(), room=lobby.code)


async def emit_round(lobby: Lobby):
    await sio.emit("round_state", lobby.get_round_state(), room=lobby.code)


def cancel_task(lobby_code: str):
    task = phase_tasks.pop(lobby_code, None)
    if task and not task.done():
        task.cancel()


def schedule_task(lobby_code: str, delay: float, coro_fn):
    cancel_task(lobby_code)

    async def run():
        await asyncio.sleep(delay)
        await coro_fn(lobby_code)

    phase_tasks[lobby_code] = asyncio.create_task(run())


async def start_vote_player(lobby_code: str):
    lobby = lobby_manager.get_lobby(lobby_code)
    if not lobby:
        return

    spotify_players = lobby.get_spotify_players()
    if not spotify_players:
        await sio.emit(
            "error",
            {"message": "At least one player must connect Spotify before starting"},
            room=lobby_code,
        )
        lobby.phase = "lobby"
        await emit_lobby(lobby)
        return

    lobby.phase = "vote_player"
    lobby.player_votes = {}
    await emit_lobby(lobby)
    await emit_round(lobby)
    schedule_task(lobby_code, 20.0, finish_vote_player)


async def finish_vote_player(lobby_code: str):
    lobby = lobby_manager.get_lobby(lobby_code)
    if not lobby or lobby.phase != "vote_player":
        return

    spotify_ids = [p.id for p in lobby.get_spotify_players()]
    winner_id = lobby.get_vote_winner(lobby.player_votes, candidates=spotify_ids)
    if not winner_id:
        winner_id = random.choice(spotify_ids)

    lobby.selected_player_id = winner_id
    winner = lobby.players.get(winner_id)

    playlists = []
    if winner and winner.spotify_token:
        try:
            playlists = await get_user_playlists(winner.spotify_token)
        except Exception:
            pass

    lobby.available_playlists = playlists[:20]
    lobby.phase = "vote_playlist"
    lobby.playlist_votes = {}
    await emit_lobby(lobby)
    await emit_round(lobby)
    schedule_task(lobby_code, 20.0, finish_vote_playlist)


async def finish_vote_playlist(lobby_code: str):
    lobby = lobby_manager.get_lobby(lobby_code)
    if not lobby or lobby.phase != "vote_playlist":
        return

    playlist_ids = [p["id"] for p in lobby.available_playlists]
    winner_id = lobby.get_vote_winner(lobby.playlist_votes, candidates=playlist_ids)
    if not winner_id:
        if not playlist_ids:
            await sio.emit("error", {"message": "No playlists available"}, room=lobby_code)
            return
        winner_id = random.choice(playlist_ids)

    lobby.selected_playlist_id = winner_id
    selected_player = lobby.players.get(lobby.selected_player_id or "")

    tracks = []
    if selected_player and selected_player.spotify_token:
        try:
            tracks = await get_playlist_tracks(selected_player.spotify_token, winner_id)
        except Exception:
            pass

    if len(tracks) < 4:
        await sio.emit("error", {"message": "Playlist needs at least 4 tracks"}, room=lobby_code)
        return

    correct = random.choice(tracks)
    decoys = random.sample([t for t in tracks if t["id"] != correct["id"]], 3)
    options = [correct] + decoys
    random.shuffle(options)

    preview_url = await get_preview_url(correct)

    lobby.correct_track = correct
    lobby.options = options
    lobby.preview_url = preview_url
    lobby.guesses = {}
    lobby.first_correct_player = None
    lobby.current_round += 1
    lobby.phase = "playing"

    await emit_lobby(lobby)
    await emit_round(lobby)
    schedule_task(lobby_code, 35.0, finish_playing)


async def finish_playing(lobby_code: str):
    lobby = lobby_manager.get_lobby(lobby_code)
    if not lobby or lobby.phase != "playing":
        return

    lobby.phase = "round_results"
    await emit_lobby(lobby)
    await emit_round(lobby)

    if lobby.current_round >= lobby.total_rounds:
        schedule_task(lobby_code, 8.0, finish_game)


async def finish_game(lobby_code: str):
    lobby = lobby_manager.get_lobby(lobby_code)
    if not lobby:
        return

    lobby.phase = "game_over"
    winner = max(lobby.players.values(), key=lambda p: p.score, default=None)
    scores = {p.id: {"name": p.name, "score": p.score} for p in lobby.players.values()}

    await sio.emit(
        "game_over",
        {
            "scores": scores,
            "winner_id": winner.id if winner else None,
            "winner_name": winner.name if winner else None,
        },
        room=lobby_code,
    )
    await emit_lobby(lobby)


@sio.event
async def connect(sid, environ, auth):
    pass


@sio.event
async def disconnect(sid):
    lobby = lobby_manager.find_player_lobby(sid)
    if not lobby:
        return

    player = lobby.players.pop(sid, None)

    if not lobby.players:
        cancel_task(lobby.code)
        lobby_manager.remove_lobby(lobby.code)
        return

    if lobby.host_id == sid:
        new_host = next(iter(lobby.players.values()))
        new_host.is_host = True
        lobby.host_id = new_host.id

    await sio.leave_room(sid, lobby.code)
    await sio.emit(
        "player_left",
        {"player_id": sid, "name": player.name if player else sid},
        room=lobby.code,
    )
    await emit_lobby(lobby)


@sio.event
async def create_lobby(sid, data):
    name = (data.get("name") or "").strip()
    if not name:
        await sio.emit("error", {"message": "Name is required"}, to=sid)
        return

    lobby = lobby_manager.create_lobby()
    player = Player(id=sid, name=name, is_host=True)
    lobby.players[sid] = player
    lobby.host_id = sid

    await sio.enter_room(sid, lobby.code)
    await sio.emit("lobby_created", {"code": lobby.code, "lobby": lobby.to_dict()}, to=sid)


@sio.event
async def join_lobby(sid, data):
    code = (data.get("code") or "").strip().upper()
    name = (data.get("name") or "").strip()

    if not code or not name:
        await sio.emit("error", {"message": "Lobby code and name are required"}, to=sid)
        return

    lobby = lobby_manager.get_lobby(code)
    if not lobby:
        await sio.emit("error", {"message": "Lobby not found"}, to=sid)
        return
    if lobby.phase != "lobby":
        await sio.emit("error", {"message": "Game already in progress"}, to=sid)
        return
    if len(lobby.players) >= 8:
        await sio.emit("error", {"message": "Lobby is full (max 8)"}, to=sid)
        return

    player = Player(id=sid, name=name)
    lobby.players[sid] = player

    await sio.enter_room(sid, lobby.code)
    await sio.emit("lobby_joined", {"code": lobby.code, "lobby": lobby.to_dict()}, to=sid)
    await sio.emit("player_joined", {"player": player.to_dict()}, room=lobby.code, skip_sid=sid)
    await emit_lobby(lobby)


@sio.event
async def start_game(sid, data):
    lobby = lobby_manager.find_player_lobby(sid)
    if not lobby:
        return
    if lobby.host_id != sid:
        await sio.emit("error", {"message": "Only the host can start the game"}, to=sid)
        return
    if lobby.phase != "lobby":
        return
    if len(lobby.players) < 2:
        await sio.emit("error", {"message": "Need at least 2 players to start"}, to=sid)
        return

    await start_vote_player(lobby.code)


@sio.event
async def vote_player(sid, data):
    lobby = lobby_manager.find_player_lobby(sid)
    if not lobby or lobby.phase != "vote_player":
        return

    target_id = data.get("player_id")
    if target_id not in lobby.players:
        return
    if not lobby.players[target_id].spotify_token:
        await sio.emit("error", {"message": "That player hasn't connected Spotify"}, to=sid)
        return

    lobby.player_votes[sid] = target_id
    await emit_round(lobby)

    if len(lobby.player_votes) >= len(lobby.players):
        cancel_task(lobby.code)
        await finish_vote_player(lobby.code)


@sio.event
async def vote_playlist(sid, data):
    lobby = lobby_manager.find_player_lobby(sid)
    if not lobby or lobby.phase != "vote_playlist":
        return

    playlist_id = data.get("playlist_id")
    valid_ids = {p["id"] for p in lobby.available_playlists}
    if playlist_id not in valid_ids:
        return

    lobby.playlist_votes[sid] = playlist_id
    await emit_round(lobby)

    if len(lobby.playlist_votes) >= len(lobby.players):
        cancel_task(lobby.code)
        await finish_vote_playlist(lobby.code)


@sio.event
async def submit_guess(sid, data):
    lobby = lobby_manager.find_player_lobby(sid)
    if not lobby or lobby.phase != "playing":
        return
    if sid in lobby.guesses:
        return

    track_id = data.get("track_id")
    lobby.guesses[sid] = track_id

    correct = lobby.correct_track is not None and track_id == lobby.correct_track["id"]

    if correct:
        points = 10
        if lobby.first_correct_player is None:
            lobby.first_correct_player = sid
            points += 5
        lobby.players[sid].score += points
        await sio.emit("guess_result", {"correct": True, "points": points}, to=sid)
    else:
        await sio.emit("guess_result", {"correct": False, "points": 0}, to=sid)

    await emit_round(lobby)

    if len(lobby.guesses) >= len(lobby.players):
        cancel_task(lobby.code)
        await finish_playing(lobby.code)


@sio.event
async def next_round(sid, data):
    lobby = lobby_manager.find_player_lobby(sid)
    if not lobby or lobby.host_id != sid or lobby.phase != "round_results":
        return

    cancel_task(lobby.code)
    if lobby.current_round >= lobby.total_rounds:
        await finish_game(lobby.code)
    else:
        await start_vote_player(lobby.code)


@sio.event
async def request_state(sid, data):
    lobby = lobby_manager.find_player_lobby(sid)
    if not lobby:
        return
    await sio.emit("lobby_update", lobby.to_dict(), to=sid)
    await sio.emit("round_state", lobby.get_round_state(), to=sid)


@app.get("/api/auth/spotify/login")
async def spotify_login(lobby_code: str = Query(...), socket_id: str = Query(...)):
    state = f"{lobby_code}:{socket_id}"
    pending_oauth[state] = {"lobby_code": lobby_code, "socket_id": socket_id}
    return RedirectResponse(get_auth_url(state))


@app.get("/api/auth/spotify/callback")
async def spotify_callback(
    code: Optional[str] = Query(None),
    state: Optional[str] = Query(None),
    error: Optional[str] = Query(None),
):
    if error or not code or not state:
        return RedirectResponse(f"{FRONTEND_URL}?spotify_error=denied")

    pending = pending_oauth.pop(state, None)
    if not pending:
        return RedirectResponse(f"{FRONTEND_URL}?spotify_error=invalid_state")

    lobby_code = pending["lobby_code"]
    socket_id = pending["socket_id"]
    lobby = lobby_manager.get_lobby(lobby_code)

    if not lobby or socket_id not in lobby.players:
        return RedirectResponse(f"{FRONTEND_URL}?spotify_error=lobby_not_found")

    try:
        tokens = await exchange_code(code)
        access_token = tokens["access_token"]
        refresh_token = tokens.get("refresh_token")
        user_info = await get_user_info(access_token)

        player = lobby.players[socket_id]
        player.spotify_token = access_token
        player.spotify_refresh_token = refresh_token
        player.spotify_user_id = user_info.get("id")

        await sio.emit(
            "spotify_connected",
            {"player_id": socket_id, "spotify_user": user_info.get("display_name")},
            room=lobby_code,
        )
        await emit_lobby(lobby)
    except Exception:
        return RedirectResponse(f"{FRONTEND_URL}?spotify_error=token_exchange_failed")

    return RedirectResponse(f"{FRONTEND_URL}/lobby/{lobby_code}?spotify_success=1")


@app.get("/api/health")
async def health():
    return {"status": "ok", "lobbies": len(lobby_manager.lobbies)}
