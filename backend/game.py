import random
import string
from dataclasses import dataclass, field
from typing import Dict, List, Optional


def generate_lobby_code() -> str:
    return "".join(random.choices(string.ascii_uppercase, k=4))


@dataclass
class Player:
    id: str
    name: str
    spotify_token: Optional[str] = None
    spotify_refresh_token: Optional[str] = None
    spotify_user_id: Optional[str] = None
    score: int = 0
    is_host: bool = False

    def to_dict(self) -> Dict:
        return {
            "id": self.id,
            "name": self.name,
            "score": self.score,
            "is_host": self.is_host,
            "has_spotify": self.spotify_token is not None,
            "spotify_user_id": self.spotify_user_id,
        }


@dataclass
class Lobby:
    code: str
    players: Dict[str, Player] = field(default_factory=dict)
    host_id: Optional[str] = None
    phase: str = "lobby"
    current_round: int = 0
    total_rounds: int = 5

    player_votes: Dict[str, str] = field(default_factory=dict)
    playlist_votes: Dict[str, str] = field(default_factory=dict)

    selected_player_id: Optional[str] = None
    available_playlists: List[Dict] = field(default_factory=list)
    selected_playlist_id: Optional[str] = None
    correct_track: Optional[Dict] = None
    options: List[Dict] = field(default_factory=list)
    preview_url: Optional[str] = None

    guesses: Dict[str, str] = field(default_factory=dict)
    first_correct_player: Optional[str] = None

    def get_spotify_players(self) -> List[Player]:
        return [p for p in self.players.values() if p.spotify_token]

    def get_vote_winner(self, votes: Dict[str, str], candidates: Optional[List[str]] = None) -> Optional[str]:
        if not votes:
            return None
        counts: Dict[str, int] = {}
        for target in votes.values():
            if candidates is None or target in candidates:
                counts[target] = counts.get(target, 0) + 1
        return max(counts, key=counts.get) if counts else None

    def to_dict(self) -> Dict:
        return {
            "code": self.code,
            "players": [p.to_dict() for p in self.players.values()],
            "host_id": self.host_id,
            "phase": self.phase,
            "current_round": self.current_round,
            "total_rounds": self.total_rounds,
        }

    def get_round_state(self) -> Dict:
        return {
            "phase": self.phase,
            "current_round": self.current_round,
            "total_rounds": self.total_rounds,
            "player_votes": self.player_votes,
            "playlist_votes": self.playlist_votes,
            "selected_player_id": self.selected_player_id,
            "available_playlists": self.available_playlists,
            "options": self.options,
            "preview_url": self.preview_url,
            "guesses": self.guesses if self.phase == "round_results" else {k: True for k in self.guesses},
            "correct_track": self.correct_track if self.phase == "round_results" else None,
            "first_correct_player": self.first_correct_player if self.phase == "round_results" else None,
            "scores": {p.id: p.score for p in self.players.values()},
        }


class LobbyManager:
    def __init__(self):
        self.lobbies: Dict[str, Lobby] = {}

    def create_lobby(self) -> Lobby:
        while True:
            code = generate_lobby_code()
            if code not in self.lobbies:
                break
        lobby = Lobby(code=code)
        self.lobbies[code] = lobby
        return lobby

    def get_lobby(self, code: str) -> Optional[Lobby]:
        return self.lobbies.get(code.upper() if code else "")

    def remove_lobby(self, code: str):
        self.lobbies.pop(code, None)

    def find_player_lobby(self, socket_id: str) -> Optional[Lobby]:
        for lobby in self.lobbies.values():
            if socket_id in lobby.players:
                return lobby
        return None
