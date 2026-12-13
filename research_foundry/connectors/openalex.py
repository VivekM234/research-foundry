"""OpenAlex academic works and citation graph connector (100% free, 250M+ works)."""

from __future__ import annotations

import re
import urllib.parse
from typing import Any

from research_foundry.http_client import fetch_json
from research_foundry.models import PaperRecord

BASE_URL = "https://api.openalex.org"


def reconstruct_abstract(inverted_index: dict[str, list[int]] | None) -> str:
    if not inverted_index:
        return ""
    pos_word: list[tuple[int, str]] = []
    for word, positions in inverted_index.items():
        for pos in positions:
            pos_word.append((pos, word))
    pos_word.sort(key=lambda x: x[0])
    return " ".join(w for _, w in pos_word).strip()


def _extract_arxiv_id(work: dict[str, Any]) -> str:
    ids = work.get("ids") or {}
    for val in [ids.get("arxiv"), (work.get("primary_location") or {}).get("landing_page_url")]:
        if isinstance(val, str):
            m = re.search(r"arxiv\.org/(?:abs|pdf)/([0-9]{4}\.[0-9]{4,5}(?:v\d+)?|[a-z\-]+/\d+)", val)
            if m:
                return m.group(1)
    doi = str(work.get("doi") or "")
    m2 = re.search(r"10\.48550/arXiv\.([0-9]{4}\.[0-9]{4,5})", doi, re.IGNORECASE)
    return m2.group(1) if m2 else ""


def _parse_work(work: dict[str, Any]) -> PaperRecord:
    oa_id = str(work.get("id") or "").rsplit("/", 1)[-1]
    doi_raw = str(work.get("doi") or "")
    doi = doi_raw.replace("https://doi.org/", "").replace("http://doi.org/", "").strip()
    primary_loc = work.get("primary_location") or {}
    source_obj = primary_loc.get("source") or {}
    venue = str(source_obj.get("display_name") or "")
    oa_info = work.get("open_access") or {}
    pdf_url = str(oa_info.get("oa_url") or primary_loc.get("pdf_url") or "")
    landing = str(primary_loc.get("landing_page_url") or work.get("doi") or work.get("id") or "")
    authors = [
        str((a.get("author") or {}).get("display_name") or "")
        for a in (work.get("authorships") or [])[:12]
        if (a.get("author") or {}).get("display_name")
    ]
    concepts = [
        str(c.get("display_name") or "")
        for c in (work.get("concepts") or [])[:8]
        if c.get("display_name")
    ]
    if not concepts and work.get("topics"):
        concepts = [str(t.get("display_name") or "") for t in work.get("topics", [])[:6] if t.get("display_name")]
    ids = work.get("ids") or {}
    pmid = str(ids.get("pmid") or "").rsplit("/", 1)[-1]
    pmcid = str(ids.get("pmcid") or "").rsplit("/", 1)[-1]

    return PaperRecord(
        uid=f"oa:{oa_id}" if oa_id else f"oa:{doi}",
        title=str(work.get("title") or work.get("display_name") or "").strip(),
        authors=authors,
        year=work.get("publication_year"),
        venue=venue,
        source="openalex",
        doi=doi,
        arxiv_id=_extract_arxiv_id(work),
        pmid=pmid,
        pmcid=pmcid,
        url=landing,
        pdf_url=pdf_url,
        abstract=reconstruct_abstract(work.get("abstract_inverted_index")),
        citation_count=int(work.get("cited_by_count") or 0),
        reference_count=len(work.get("referenced_works") or []),
        concepts=concepts,
        raw_ids={"openalex_id": oa_id, "cited_by_api_url": str(work.get("cited_by_api_url") or "")},
    )


def search_works(
    query: str,
    *,
    limit: int = 15,
    from_year: int | None = None,
    sort: str = "relevance_score:desc",
) -> list[PaperRecord]:
    params: dict[str, Any] = {"search": query, "per-page": max(1, min(limit, 50)), "sort": sort}
    if from_year:
        params["filter"] = f"from_publication_date:{from_year}-01-01"
    url = f"{BASE_URL}/works?{urllib.parse.urlencode(params)}"
    data = fetch_json(url)
    return [_parse_work(w) for w in data.get("results", []) if w.get("title")]


def resolve_work(identifier: str) -> tuple[PaperRecord | None, list[str]]:
    """Resolve DOI, OpenAlex ID, arXiv ID, or title into a PaperRecord and referenced OpenAlex IDs."""
    ident = identifier.strip()
    work: dict[str, Any] | None = None
    if re.match(r"^W\d+$", ident, re.IGNORECASE):
        work = fetch_json(f"{BASE_URL}/works/{ident.upper()}")
    elif "doi.org/" in ident or re.match(r"^10\.\d{4,9}/", ident):
        clean_doi = re.sub(r"^https?://(?:dx\.)?doi\.org/", "", ident).strip()
        encoded = urllib.parse.quote(f"https://doi.org/{clean_doi}", safe="")
        work = fetch_json(f"{BASE_URL}/works/{encoded}")
    elif re.match(r"^\d{4}\.\d{4,5}(?:v\d+)?$", ident) or "arxiv.org" in ident:
        m = re.search(r"(\d{4}\.\d{4,5})", ident)
        if m:
            arxiv_doi = urllib.parse.quote(f"https://doi.org/10.48550/arXiv.{m.group(1)}", safe="")
            try:
                work = fetch_json(f"{BASE_URL}/works/{arxiv_doi}")
            except Exception:
                work = None
    if work is None:
        res = fetch_json(f"{BASE_URL}/works?{urllib.parse.urlencode({'search': ident, 'per-page': 1})}")
        results = res.get("results", [])
        if results:
            work = results[0]
    if not work:
        return None, []
    ref_ids = [str(r).rsplit("/", 1)[-1] for r in (work.get("referenced_works") or [])]
    return _parse_work(work), ref_ids


def fetch_citing_works(openalex_id: str, *, limit: int = 15) -> list[PaperRecord]:
    oa_id = openalex_id.strip().rsplit("/", 1)[-1]
    if not oa_id:
        return []
    params = urllib.parse.urlencode(
        {"filter": f"cites:{oa_id}", "sort": "cited_by_count:desc", "per-page": max(1, min(limit, 30))}
    )
    data = fetch_json(f"{BASE_URL}/works?{params}")
    return [_parse_work(w) for w in data.get("results", []) if w.get("title")]


def fetch_works_by_ids(openalex_ids: list[str], *, limit: int = 20) -> list[PaperRecord]:
    clean_ids = [i.rsplit("/", 1)[-1] for i in openalex_ids[:limit] if i]
    if not clean_ids:
        return []
    pipe_filter = "|".join(clean_ids)
    params = urllib.parse.urlencode({"filter": f"openalex:{pipe_filter}", "per-page": len(clean_ids)})
    data = fetch_json(f"{BASE_URL}/works?{params}")
    return [_parse_work(w) for w in data.get("results", []) if w.get("title")]
