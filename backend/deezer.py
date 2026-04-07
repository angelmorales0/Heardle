from typing import Dict, Optional

import httpx

DEEZER_API = "https://api.deezer.com"


async def _get(url: str, params: Optional[Dict] = None) -> Optional[Dict]:
    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            resp = await client.get(url, params=params, follow_redirects=True)
            if resp.status_code == 200:
                data = resp.json()
                if not data.get("error"):
                    return data
    except Exception:
        pass
    return None


async def get_preview_by_isrc(isrc: str) -> Optional[str]:
    data = await _get(f"{DEEZER_API}/track/isrc:{isrc}")
    if data:
        return data.get("preview") or None
    return None


async def get_preview_by_search(artist: str, title: str) -> Optional[str]:
    data = await _get(
        f"{DEEZER_API}/search",
        params={"q": f'artist:"{artist}" track:"{title}"', "limit": 1},
    )
    if data:
        results = data.get("data", [])
        if results:
            return results[0].get("preview") or None
    return None


async def get_preview_url(track: Dict) -> Optional[str]:
    isrc = track.get("isrc")
    if isrc:
        url = await get_preview_by_isrc(isrc)
        if url:
            return url

    artist = track.get("artist", "")
    name = track.get("name", "")
    if artist and name:
        return await get_preview_by_search(artist, name)

    return None
