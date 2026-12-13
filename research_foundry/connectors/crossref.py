"""Crossref API connector for authoritative DOI metadata and BibTeX-ready citation fields."""

from __future__ import annotations

import re
import urllib.parse
from html import unescape
from typing import Any

from research_foundry.http_client import fetch_json
from research_foundry.models import PaperRecord

BASE_URL = "https://api.crossref.org/works"


def _strip_jats(text: str | None) -> str:
    if not text:
        return ""
    return re.sub(r"\s+", " ", unescape(re.sub(r"<[^>]+>", " ", text))).strip()


def _parse_item(item: dict[str, Any]) -> PaperRecord:
    titles = item.get("title") or []
    title = str(titles[0]).strip() if titles else ""
    authors: list[str] = []
    for a in (item.get("author") or [])[:12]:
        given = str(a.get("given") or "").strip()
        family = str(a.get("family") or "").strip()
        full = f"{given} {family}".strip() or family
        if full:
            authors.append(full)
    year = None
    for date_field in ("published-print", "published-online", "issued", "created"):
        parts = ((item.get(date_field) or {}).get("date-parts") or [[]])[0]
        if parts and isinstance(parts[0], int):
            year = parts[0]
            break
    containers = item.get("container-title") or []
    venue = str(containers[0]).strip() if containers else str(item.get("publisher") or "")
    doi = str(item.get("DOI") or "").strip()
    return PaperRecord(
        uid=f"cr:{doi}" if doi else f"cr:{title[:40]}",
        title=title,
        authors=authors,
        year=year,
        venue=venue,
        source="crossref",
        doi=doi,
        url=str(item.get("URL") or (f"https://doi.org/{doi}" if doi else "")),
        abstract=_strip_jats(item.get("abstract")),
        citation_count=int(item.get("is-referenced-by-count") or 0),
        reference_count=int(item.get("reference-count") or 0),
        raw_ids={
            "volume": str(item.get("volume") or ""),
            "issue": str(item.get("issue") or ""),
            "pages": str(item.get("page") or ""),
            "publisher": str(item.get("publisher") or ""),
            "type": str(item.get("type") or ""),
        },
    )


def search_crossref(query: str, *, rows: int = 10) -> list[PaperRecord]:
    params = urllib.parse.urlencode({"query": query, "rows": max(1, min(rows, 25))})
    data = fetch_json(f"{BASE_URL}?{params}")
    items = (data.get("message") or {}).get("items") or []
    return [_parse_item(i) for i in items if i.get("title")]


def lookup_doi(doi: str) -> PaperRecord | None:
    clean = re.sub(r"^https?://(?:dx\.)?doi\.org/", "", doi.strip())
    encoded = urllib.parse.quote(clean, safe="")
    try:
        data = fetch_json(f"{BASE_URL}/{encoded}")
        msg = data.get("message")
        if isinstance(msg, dict) and msg.get("title"):
            return _parse_item(msg)
    except Exception:
        return None
    return None
