"""DBLP Computer Science Bibliography connector (peer-reviewed CS conferences & journals)."""

from __future__ import annotations

import urllib.parse
from typing import Any

from research_foundry.http_client import fetch_json
from research_foundry.models import PaperRecord

BASE_URL = "https://dblp.org/search/publ/api"


def search_dblp(query: str, *, limit: int = 12) -> list[PaperRecord]:
    params = urllib.parse.urlencode({"q": query, "format": "json", "h": max(1, min(limit, 30))})
    data = fetch_json(f"{BASE_URL}?{params}")
    hits = (((data.get("result") or {}).get("hits") or {}).get("hit")) or []
    out: list[PaperRecord] = []
    for hit in hits:
        info: dict[str, Any] = hit.get("info") or {}
        title = str(info.get("title") or "").rstrip(".").strip()
        if not title:
            continue
        raw_authors = (info.get("authors") or {}).get("author") or []
        if isinstance(raw_authors, dict):
            raw_authors = [raw_authors]
        authors: list[str] = []
        for a in raw_authors[:12]:
            name = a.get("text") if isinstance(a, dict) else str(a)
            if name:
                authors.append(str(name).strip())
        yr_str = str(info.get("year") or "")
        year = int(yr_str) if yr_str.isdigit() else None
        doi = str(info.get("doi") or "")
        ee = info.get("ee")
        if isinstance(ee, list):
            ee = ee[0] if ee else ""
        url = str(ee or info.get("url") or "")
        out.append(
            PaperRecord(
                uid=f"dblp:{info.get('key', title[:40])}",
                title=title,
                authors=authors,
                year=year,
                venue=str(info.get("venue") or ""),
                source="dblp",
                doi=doi,
                url=url,
            )
        )
    return out
