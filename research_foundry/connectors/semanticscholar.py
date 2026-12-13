"""Semantic Scholar Academic Graph API connector (free public tier + optional API key)."""

from __future__ import annotations

import os
import re
import urllib.parse
from typing import Any

from research_foundry.config_loader import load_dotenv
from research_foundry.http_client import fetch_json
from research_foundry.models import PaperRecord

BASE_URL = "https://api.semanticscholar.org/graph/v1"
FIELDS = (
    "paperId,title,abstract,year,venue,authors,citationCount,influentialCitationCount,"
    "referenceCount,externalIds,openAccessPdf,tldr,fieldsOfStudy,url"
)


def _headers() -> dict[str, str]:
    load_dotenv()
    key = os.environ.get("SEMANTIC_SCHOLAR_API_KEY", "").strip()
    return {"x-api-key": key} if key else {}


def _parse_paper(p: dict[str, Any]) -> PaperRecord:
    ext = p.get("externalIds") or {}
    tldr = (p.get("tldr") or {}).get("text") or ""
    oa_pdf = (p.get("openAccessPdf") or {}).get("url") or ""
    authors = [str(a.get("name") or "") for a in (p.get("authors") or [])[:12] if a.get("name")]
    fields = [str(f) for f in (p.get("fieldsOfStudy") or []) if f]
    pid = str(p.get("paperId") or "")
    return PaperRecord(
        uid=f"s2:{pid}",
        title=str(p.get("title") or "").strip(),
        authors=authors,
        year=p.get("year"),
        venue=str(p.get("venue") or ""),
        source="semanticscholar",
        doi=str(ext.get("DOI") or ""),
        arxiv_id=str(ext.get("ArXiv") or ""),
        pmid=str(ext.get("PubMed") or ""),
        pmcid=str(ext.get("PubMedCentral") or ""),
        url=str(p.get("url") or (f"https://www.semanticscholar.org/paper/{pid}" if pid else "")),
        pdf_url=str(oa_pdf),
        abstract=str(p.get("abstract") or "").strip(),
        tldr=str(tldr).strip(),
        citation_count=int(p.get("citationCount") or 0),
        influential_citation_count=int(p.get("influentialCitationCount") or 0),
        reference_count=int(p.get("referenceCount") or 0),
        concepts=fields,
        raw_ids={"s2_id": pid},
    )


def search_papers(query: str, *, limit: int = 12) -> list[PaperRecord]:
    params = urllib.parse.urlencode({"query": query, "limit": max(1, min(limit, 30)), "fields": FIELDS})
    data = fetch_json(f"{BASE_URL}/paper/search?{params}", headers=_headers())
    return [_parse_paper(p) for p in data.get("data", []) if p.get("title")]


def _normalize_s2_id(identifier: str) -> str:
    ident = identifier.strip()
    if "semanticscholar.org/paper/" in ident:
        return ident.rstrip("/").rsplit("/", 1)[-1]
    if "arxiv.org" in ident or re.match(r"^\d{4}\.\d{4,5}(?:v\d+)?$", ident):
        m = re.search(r"(\d{4}\.\d{4,5})", ident)
        if m:
            return f"ARXIV:{m.group(1)}"
    if "doi.org/" in ident or re.match(r"^10\.\d{4,9}/", ident):
        clean_doi = re.sub(r"^https?://(?:dx\.)?doi\.org/", "", ident).strip()
        return f"DOI:{clean_doi}"
    if re.match(r"^PMID:\d+$", ident, re.IGNORECASE):
        return ident.upper()
    return ident


def lookup_paper(identifier: str) -> PaperRecord | None:
    s2_id = _normalize_s2_id(identifier)
    encoded = urllib.parse.quote(s2_id, safe=":")
    params = urllib.parse.urlencode({"fields": FIELDS})
    try:
        data = fetch_json(f"{BASE_URL}/paper/{encoded}?{params}", headers=_headers())
        if data.get("title"):
            return _parse_paper(data)
    except Exception:
        pass
    hits = search_papers(identifier, limit=1)
    return hits[0] if hits else None


def fetch_citations(s2_id: str, *, limit: int = 12) -> list[PaperRecord]:
    encoded = urllib.parse.quote(s2_id, safe=":")
    sub_fields = "title,abstract,year,venue,authors,citationCount,influentialCitationCount,externalIds,openAccessPdf,url"
    params = urllib.parse.urlencode({"fields": sub_fields, "limit": max(1, min(limit, 30))})
    data = fetch_json(f"{BASE_URL}/paper/{encoded}/citations?{params}", headers=_headers())
    out: list[PaperRecord] = []
    for row in data.get("data", []):
        cp = row.get("citingPaper") or {}
        if cp.get("title"):
            out.append(_parse_paper(cp))
    return out


def fetch_references(s2_id: str, *, limit: int = 12) -> list[PaperRecord]:
    encoded = urllib.parse.quote(s2_id, safe=":")
    sub_fields = "title,abstract,year,venue,authors,citationCount,influentialCitationCount,externalIds,openAccessPdf,url"
    params = urllib.parse.urlencode({"fields": sub_fields, "limit": max(1, min(limit, 30))})
    data = fetch_json(f"{BASE_URL}/paper/{encoded}/references?{params}", headers=_headers())
    out: list[PaperRecord] = []
    for row in data.get("data", []):
        rp = row.get("citedPaper") or {}
        if rp.get("title"):
            out.append(_parse_paper(rp))
    return out
