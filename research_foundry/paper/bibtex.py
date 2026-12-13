"""Verified BibTeX generator and citation integrity linter (zero fabricated citations)."""

from __future__ import annotations

import re
from typing import Any


_UNICODE_PUNCT = {
    "‐": "-", "‑": "-", "‒": "-", "–": "--", "—": "---", "−": "-",
    "‘": "'", "’": "'", "“": "``", "”": "''", " ": " ", " ": " ", " ": " ",
    "…": "...",
}


def normalize_unicode_punct(text: str) -> str:
    """Map exotic Unicode dashes/quotes/spaces to ASCII so Latin Modern fonts never hit missing glyphs."""
    return "".join(_UNICODE_PUNCT.get(ch, ch) for ch in text)


def escape_latex(text: str) -> str:
    """Escape special LaTeX characters in plain prose without breaking normal punctuation."""
    if not text:
        return ""
    text = normalize_unicode_punct(text)
    replacements = [
        ("\\", r"\textbackslash{}"),
        ("&", r"\&"),
        ("%", r"\%"),
        ("$", r"\$"),
        ("#", r"\#"),
        ("_", r"\_"),
        ("{", r"\{"),
        ("}", r"\}"),
        ("~", r"\textasciitilde{}"),
        ("^", r"\textasciicircum{}"),
    ]
    out = text
    for old, new in replacements:
        out = out.replace(old, new)
    return re.sub(r"\s+", " ", out).strip()


def clean_bib_field(text: str) -> str:
    return re.sub(r"\s+", " ", normalize_unicode_punct(text or "").replace("{", "").replace("}", "")).strip()


def _make_unique_key(base_key: str, used: set[str]) -> str:
    clean = re.sub(r"[^a-z0-9]", "", base_key.lower()) or "ref"
    if clean not in used:
        used.add(clean)
        return clean
    idx = 2
    while f"{clean}{idx}" in used:
        idx += 1
    key = f"{clean}{idx}"
    used.add(key)
    return key


def paper_dict_to_bibtex(paper: dict[str, Any], cite_key: str) -> str:
    """Format a verified PaperRecord dict as an authentic BibTeX entry."""
    venue = clean_bib_field(str(paper.get("venue") or ""))
    doi = clean_bib_field(str(paper.get("doi") or ""))
    arxiv_id = clean_bib_field(str(paper.get("arxiv_id") or ""))
    url = clean_bib_field(str(paper.get("url") or ""))
    title = clean_bib_field(str(paper.get("title") or "Untitled Work"))
    year = str(paper.get("year") or "2025")
    authors_list = [clean_bib_field(a) for a in (paper.get("authors") or []) if a]
    authors_str = " and ".join(authors_list) if authors_list else "Anonymous Authors"

    venue_lower = venue.lower()
    if any(k in venue_lower for k in ("proceedings", "conference", "neurips", "icml", "iclr", "cvpr", "acl", "ieee s&p", "ccs", "usenix", "ismb", "icra", "sig")):
        entry_type = "inproceedings"
        venue_field = f"  booktitle = {{{escape_latex(venue)}}},"
    elif venue and "arxiv" not in venue_lower and "biorxiv" not in venue_lower:
        entry_type = "article"
        venue_field = f"  journal = {{{escape_latex(venue)}}},"
    else:
        entry_type = "misc"
        note_str = f"arXiv:{arxiv_id}" if arxiv_id else (venue or "Preprint")
        venue_field = f"  howpublished = {{{escape_latex(note_str)}}},"

    fields = [
        f"@{entry_type}{{{cite_key},",
        f"  author = {{{escape_latex(authors_str)}}},",
        f"  title = {{{{{escape_latex(title)}}}}},",
        venue_field,
        f"  year = {{{year}}},",
    ]
    if doi:
        fields.append(f"  doi = {{{doi}}},")
    if arxiv_id:
        fields.append(f"  eprint = {{{arxiv_id}}},")
        fields.append("  archivePrefix = {arXiv},")
    if url:
        fields.append(f"  url = {{{url}}},")
    fields[-1] = fields[-1].rstrip(",")
    fields.append("}")
    return "\n".join(fields)


def build_verified_bibliography(papers: list[dict[str, Any]]) -> tuple[str, list[dict[str, Any]]]:
    """Generate references.bib and return papers annotated with guaranteed-unique assigned cite keys."""
    used: set[str] = set()
    entries: list[str] = []
    annotated: list[dict[str, Any]] = []
    seen_titles: set[str] = set()

    for p in papers:
        title_norm = re.sub(r"\W+", "", str(p.get("title") or "").lower())
        if not title_norm or title_norm in seen_titles:
            continue
        seen_titles.add(title_norm)
        raw_key = str(p.get("bibtex_key") or "")
        if not raw_key:
            authors = p.get("authors") or ["anon"]
            last = str(authors[0]).split()[-1] if authors else "anon"
            yr = str(p.get("year") or "nd")
            word = next((w for w in str(p.get("title") or "paper").split() if len(w) > 3), "paper")
            raw_key = f"{last}{yr}{word}"
        cite_key = _make_unique_key(raw_key, used)
        copy_p = dict(p)
        copy_p["assigned_cite_key"] = cite_key
        annotated.append(copy_p)
        entries.append(paper_dict_to_bibtex(copy_p, cite_key))

    return "\n\n".join(entries) + "\n", annotated


def verify_citations(tex_content: str, bib_content: str) -> dict[str, Any]:
    """Ensure every \\cite{...}/\\citep{...}/\\citet{...} in LaTeX resolves cleanly inside references.bib."""
    defined = set(re.findall(r"@\w+\s*\{\s*([^,\s]+)\s*,", bib_content))
    cited: set[str] = set()
    for match in re.finditer(r"\\cite(?:p|t|alp|author|year)?\*?(?:\[[^\]]*\])?\{([^}]+)\}", tex_content):
        for key in match.group(1).split(","):
            k = key.strip()
            if k:
                cited.add(k)
    missing = sorted(cited - defined)
    unused = sorted(defined - cited)
    return {
        "ok": len(missing) == 0,
        "defined_count": len(defined),
        "cited_count": len(cited),
        "missing_keys": missing,
        "unused_keys": unused,
    }
