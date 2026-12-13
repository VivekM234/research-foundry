"""bioRxiv & medRxiv preprint connector (via bioRxiv API + Europe PMC preprint search)."""

from __future__ import annotations

import re
import urllib.parse
from typing import Any

from research_foundry.connectors.europepmc_pubmed import _parse_epmc_item
from research_foundry.http_client import fetch_json
from research_foundry.models import PaperRecord

BIORXIV_API = "https://api.biorxiv.org/details"
EPMC_BASE = "https://www.ebi.ac.uk/europepmc/webservices/rest"


def search_biorxiv_medrxiv(query: str, *, limit: int = 10) -> list[PaperRecord]:
    """Search bioRxiv & medRxiv preprints indexed by Europe PMC (SRC:PPR)."""
    epmc_query = f'({query}) AND (PUBLISHER:"bioRxiv" OR PUBLISHER:"medRxiv" OR SRC:PPR)'
    params = urllib.parse.urlencode(
        {"query": epmc_query, "resultType": "core", "format": "json", "pageSize": max(1, min(limit, 25))}
    )
    data = fetch_json(f"{EPMC_BASE}/search?{params}")
    results = (data.get("resultList") or {}).get("result") or []
    out: list[PaperRecord] = []
    for row in results:
        if not row.get("title"):
            continue
        p = _parse_epmc_item(row)
        p.source = "biorxiv/medrxiv"
        if not p.venue:
            p.venue = str(row.get("bookOrReportDetails", {}).get("publisher") or "bioRxiv/medRxiv")
        out.append(p)
    return out


def lookup_biorxiv_doi(doi: str, *, server: str = "biorxiv") -> PaperRecord | None:
    clean = re.sub(r"^https?://(?:dx\.)?doi\.org/", "", doi.strip())
    for srv in (server, "medrxiv" if server == "biorxiv" else "biorxiv"):
        try:
            data = fetch_json(f"{BIORXIV_API}/{srv}/{urllib.parse.quote(clean, safe='/')}")
            col = data.get("collection") or []
            if col:
                item: dict[str, Any] = col[-1]
                yr = str(item.get("date") or "")[:4]
                authors = [a.strip() for a in str(item.get("authors") or "").split(";") if a.strip()]
                return PaperRecord(
                    uid=f"{srv}:{clean}",
                    title=str(item.get("title") or "").strip(),
                    authors=authors[:12],
                    year=int(yr) if yr.isdigit() else None,
                    venue=f"{srv} ({item.get('category', 'preprint')})",
                    source=srv,
                    doi=clean,
                    url=f"https://doi.org/{clean}",
                    pdf_url=f"https://www.{srv}.org/content/{clean}v{item.get('version', '1')}.full.pdf",
                    abstract=str(item.get("abstract") or "").strip(),
                    concepts=[str(item.get("category") or "")] if item.get("category") else [],
                )
        except Exception:
            continue
    return None
