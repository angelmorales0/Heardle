import os
from typing import Dict, List, Optional
from urllib.parse import urlencode

import httpx
from dotenv import load_dotenv

load_dotenv()

CLIENT_ID = os.getenv("SPOTIFY_CLIENT_ID", "")
CLIENT_SECRET = os.getenv("SPOTIFY_CLIENT_SECRET", "")
REDIRECT_URI = os.getenv("SPOTIFY_REDIRECT_URI", "http://localhost:8000/api/auth/spotify/callback")

AUTH_URL = "https://accounts.spotify.com/authorize"
TOKEN_URL = "https://accounts.spotify.com/api/token"
API_BASE = "https://api.spotify.com/v1"
SCOPES = "playlist-read-private playlist-read-collaborative user-read-private"


def get_auth_url(state: str) -> str:
    params = {
        "client_id": CLIENT_ID,
        "response_type": "code",
        "redirect_uri": REDIRECT_URI,
        "scope": SCOPES,
        "state": state,
    }
    return f"{AUTH_URL}?{urlencode(params)}"


async def exchange_code(code: str) -> Dict:
    async with httpx.AsyncClient() as client:
        resp = await client.post(
            TOKEN_URL,
            data={
                "grant_type": "authorization_code",
                "code": code,
                "redirect_uri": REDIRECT_URI,
            },
            auth=(CLIENT_ID, CLIENT_SECRET),
        )
        resp.raise_for_status()
        return resp.json()


async def get_user_info(access_token: str) -> Dict:
    async with httpx.AsyncClient() as client:
        resp = await client.get(
            f"{API_BASE}/me",
            headers={"Authorization": f"Bearer {access_token}"},
        )
        resp.raise_for_status()
        return resp.json()


async def get_user_playlists(access_token: str) -> List[Dict]:
    playlists: List[Dict] = []
    url: Optional[str] = f"{API_BASE}/me/playlists?limit=50"

    async with httpx.AsyncClient() as client:
        while url:
            resp = await client.get(url, headers={"Authorization": f"Bearer {access_token}"})
            resp.raise_for_status()
            data = resp.json()
            for item in data.get("items", []):
                if item:
                    playlists.append({
                        "id": item["id"],
                        "name": item["name"],
                        "image": item["images"][0]["url"] if item.get("images") else None,
                        "track_count": item["tracks"]["total"],
                    })
            url = data.get("next")

    return playlists


async def get_playlist_tracks(access_token: str, playlist_id: str) -> List[Dict]:
    tracks: List[Dict] = []
    url: Optional[str] = f"{API_BASE}/playlists/{playlist_id}/tracks?limit=100"

    async with httpx.AsyncClient() as client:
        while url:
            resp = await client.get(url, headers={"Authorization": f"Bearer {access_token}"})
            resp.raise_for_status()
            data = resp.json()
            for item in data.get("items", []):
                track = item.get("track")
                if not track or not track.get("id"):
                    continue
                tracks.append({
                    "id": track["id"],
                    "name": track["name"],
                    "artist": ", ".join(a["name"] for a in track.get("artists", [])),
                    "album": track["album"]["name"],
                    "image": track["album"]["images"][0]["url"] if track["album"].get("images") else None,
                    "duration_ms": track.get("duration_ms", 0),
                    "isrc": track.get("external_ids", {}).get("isrc"),
                })
            url = data.get("next")

    return tracks
