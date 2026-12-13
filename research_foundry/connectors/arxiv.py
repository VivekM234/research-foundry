"""arXiv Atom API + ar5iv/HTML full-text section extractor."""

from __future__ import annotations

import re
import urllib.parse
import xml.etree.ElementTree as ET
from html import unescape

from research_foundry.http_client import fetch_text
from research_foundry.models import PaperRecord

ATOM_NS = {"atom": "http://www.w3.org/2005/Atom", "arxiv": "http://arxiv.org/schemas/atom"}


def _clean(text: str | None) -> str:
    return re.sub(r"\s+", " ", text or "").strip()


def _parse_entry(entry: ET.Element) -> PaperRecord:
    raw_id = _clean(entry.findtext("atom:id", "", ATOM_NS))
    arxiv_id = raw_id.rsplit("/abs/", 1)[-1]
    title = _clean(entry.findtext("atom:title", "", ATOM_NS))
    abstract = _clean(entry.findtext("atom:summary", "", ATOM_NS))
    published = _clean(entry.findtext("atom:published", "", ATOM_NS))
    year = int(published[:4]) if len(published) >= 4 and published[:4].isdigit() else None
    authors = [_clean(a.findtext("atom:name", "", ATOM_NS)) for a in entry.findall("atom:author", ATOM_NS)]
    authors = [a for a in authors if a]
    cats = [c.attrib.get("term", "") for c in entry.findall("atom:category", ATOM_NS) if c.attrib.get("term")]
    doi_el = entry.find("arxiv:doi", ATOM_NS)
    doi = _clean(doi_el.text) if doi_el is not None else ""
    journal_el = entry.find("arxiv:journal_ref", ATOM_NS)
    venue = _clean(journal_el.text) if journal_el is not None else "arXiv"
    base_id = arxiv_id.split("v")[0]

    return PaperRecord(
        uid=f"arxiv:{base_id}",
        title=title,
        authors=authors,
        year=year,
        venue=venue,
        source="arxiv",
        doi=doi,
        arxiv_id=arxiv_id,
        url=f"https://arxiv.org/abs/{arxiv_id}",
        pdf_url=f"https://arxiv.org/pdf/{arxiv_id}.pdf",
        abstract=abstract,
        concepts=cats[:6],
        raw_ids={"arxiv_id": arxiv_id},
    )


def search_arxiv(
    query: str,
    *,
    categories: list[str] | None = None,
    max_results: int = 12,
    sort_by: str = "relevance",
) -> list[PaperRecord]:
    terms = [f'all:"{query}"'] if " " in query.strip() and len(query.split()) <= 3 else [f"all:{query}"]
    if categories:
        cat_clause = " OR ".join(f"cat:{c}" for c in categories)
        search_query = f"({terms[0]}) AND ({cat_clause})"
    else:
        search_query = terms[0]
    params = urllib.parse.urlencode(
        {
            "search_query": search_query,
            "start": 0,
            "max_results": max(1, min(max_results, 30)),
            "sortBy": sort_by,
            "sortOrder": "descending",
        }
    )
    xml_text = fetch_text(f"https://export.arxiv.org/api/query?{params}")
    root = ET.fromstring(xml_text)
    entries = root.findall("atom:entry", ATOM_NS)
    papers = [_parse_entry(e) for e in entries]
    if not papers and categories:
        return search_arxiv(query, categories=None, max_results=max_results, sort_by=sort_by)
    return [p for p in papers if p.title]


def lookup_arxiv(arxiv_id: str) -> PaperRecord | None:
    clean = re.sub(r"^https?://(?:arxiv\.org/(?:abs|pdf)/|ar5iv\.labs\.arxiv\.org/html/)", "", arxiv_id.strip())
    clean = clean.replace(".pdf", "").strip("/")
    xml_text = fetch_text(f"https://export.arxiv.org/api/query?id_list={urllib.parse.quote(clean)}")
    root = ET.fromstring(xml_text)
    entries = root.findall("atom:entry", ATOM_NS)
    if not entries:
        return None
    paper = _parse_entry(entries[0])
    return paper if paper.title else None


def fetch_arxiv_html_sections(arxiv_id: str, *, max_chars: int = 45000) -> dict[str, str]:
    """Attempt lightweight HTML full-text retrieval from arxiv.org/html or ar5iv for deep paper dissection."""
    base_id = re.sub(r"v\d+$", "", arxiv_id.strip())
    html_text = ""
    for url in (f"https://arxiv.org/html/{arxiv_id}", f"https://ar5iv.labs.arxiv.org/html/{base_id}"):
        try:
            html_text = fetch_text(url, timeout=20)
            if len(html_text) > 2000:
                break
        except Exception:
            continue
    if not html_text:
        return {}
    stripped = re.sub(r"(?is)<(script|style|math|svg).*?>.*?</\1>", " ", html_text)
    sections: dict[str, str] = {}
    heading_pat = re.compile(r"(?is)<h[1-3][^>]*>(.*?)</h[1-3]>")
    matches = list(heading_pat.finditer(stripped))
    if not matches:
        plain = re.sub(r"\s+", " ", unescape(re.sub(r"<[^>]+>", " ", stripped))).strip()
        return {"full_text": plain[:max_chars]}
    for idx, m in enumerate(matches[:25]):
        heading = re.sub(r"\s+", " ", unescape(re.sub(r"<[^>]+>", " ", m.group(1)))).strip()
        start = m.end()
        end = matches[idx + 1].start() if idx + 1 < len(matches) else len(stripped)
        chunk = re.sub(r"\s+", " ", unescape(re.sub(r"<[^>]+>", " ", stripped[start:end]))).strip()
        if heading and len(chunk) > 80:
            sections[heading[:80]] = chunk[:6000]
    return sections
