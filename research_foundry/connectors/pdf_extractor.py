"""Local PDF and open-access PDF section & limitation extractor."""

from __future__ import annotations

import io
import re
from pathlib import Path

from pypdf import PdfReader  # type: ignore

from research_foundry.http_client import fetch_bytes

SECTION_PATTERNS = [
    ("abstract", r"(?im)^\s*(?:\d+\.?\s*)?abstract\b"),
    ("introduction", r"(?im)^\s*(?:\d+\.?\s*|I\.?\s*)?introduction\b"),
    ("related_work", r"(?im)^\s*(?:\d+\.?\s*|II\.?\s*)?(?:related\s+work|background|literature\s+review)\b"),
    ("methods", r"(?im)^\s*(?:\d+\.?\s*|III\.?\s*)?(?:method(?:ology|s)?|approach|proposed\s+(?:framework|method|model)|materials\s+and\s+methods)\b"),
    ("experiments", r"(?im)^\s*(?:\d+\.?\s*|IV\.?\s*)?(?:experiments?|evaluation|empirical\s+results|results)\b"),
    ("limitations", r"(?im)^\s*(?:\d+\.?\s*|V\.?\s*)?(?:limitations?(?:\s+and\s+future\s+work)?|threats\s+to\s+validity|discussion(?:\s+and\s+limitations)?)\b"),
    ("conclusion", r"(?im)^\s*(?:\d+\.?\s*|VI\.?\s*)?(?:conclusions?(?:\s+and\s+future\s+work)?|summary)\b"),
    ("references", r"(?im)^\s*(?:references|bibliography)\b"),
]

LIMITATION_CUES = re.compile(
    r"(?i)\b(?:limitation|assume[sd]?|assumption|restrict(?:ed|s)?\s+to|only\s+evaluated|"
    r"fails?\s+(?:when|to|under)|future\s+work|drawback|bottleneck|threat(?:s)?\s+to\s+validity|"
    r"cannot\s+(?:scale|generalize|handle)|out[- ]of[- ]distribution|bias(?:ed)?\s+toward|"
    r"not\s+(?:tested|validated|evaluated)\s+on|open\s+question|remain(?:s)?\s+unexplored)\b"
)


def extract_text_from_pdf_bytes(raw_bytes: bytes, *, max_pages: int = 24) -> str:
    reader = PdfReader(io.BytesIO(raw_bytes))
    chunks: list[str] = []
    for page in reader.pages[:max_pages]:
        txt = page.extract_text() or ""
        if txt.strip():
            chunks.append(txt)
    return "\n".join(chunks)


def extract_text_from_pdf_file(path: str | Path, *, max_pages: int = 24) -> str:
    p = Path(path)
    return extract_text_from_pdf_bytes(p.read_bytes(), max_pages=max_pages)


def download_and_extract_pdf(pdf_url: str, *, max_pages: int = 20) -> str:
    raw = fetch_bytes(pdf_url, timeout=35)
    return extract_text_from_pdf_bytes(raw, max_pages=max_pages)


def split_sections(full_text: str) -> dict[str, str]:
    if not full_text.strip():
        return {}
    found: list[tuple[int, str]] = []
    for name, pat in SECTION_PATTERNS:
        m = re.search(pat, full_text)
        if m:
            found.append((m.start(), name))
    found.sort(key=lambda x: x[0])
    if not found:
        return {"body": full_text[:18000]}
    sections: dict[str, str] = {"header": full_text[: found[0][0]].strip()[:2000]}
    for i, (pos, name) in enumerate(found):
        end = found[i + 1][0] if i + 1 < len(found) else len(full_text)
        if name == "references":
            sections[name] = full_text[pos:end].strip()[:4000]
        else:
            sections[name] = full_text[pos:end].strip()[:8000]
    return {k: v for k, v in sections.items() if v}


def extract_limitation_sentences(text: str, *, max_items: int = 12) -> list[str]:
    if not text:
        return []
    collapsed = re.sub(r"\s+", " ", text)
    sentences = re.split(r"(?<=[.!?])\s+", collapsed)
    hits: list[str] = []
    seen: set[str] = set()
    for sent in sentences:
        s = sent.strip()
        if 40 <= len(s) <= 420 and LIMITATION_CUES.search(s):
            norm = s[:80].lower()
            if norm not in seen:
                seen.add(norm)
                hits.append(s)
                if len(hits) >= max_items:
                    break
    return hits
