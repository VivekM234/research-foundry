"""Tectonic LaTeX -> PDF compiler and pre-compilation citation/syntax verifier."""

from __future__ import annotations

import os
import shutil
import subprocess
from pathlib import Path
from typing import Any

from pypdf import PdfReader  # type: ignore

from research_foundry.paper.bibtex import verify_citations


def find_tectonic() -> str | None:
    found = shutil.which("tectonic")
    if found:
        return found
    candidate = Path.home() / ".local" / "bin" / ("tectonic.exe" if os.name == "nt" else "tectonic")
    if candidate.exists():
        return str(candidate)
    return None


def compile_paper(project_dir: Path, *, timeout: int = 240) -> dict[str, Any]:
    """Verify citations and compile paper/main.tex -> paper/main.pdf via Tectonic."""
    paper_dir = project_dir / "paper"
    tex_path = paper_dir / "main.tex"
    bib_path = paper_dir / "references.bib"
    pdf_path = paper_dir / "main.pdf"

    if not tex_path.exists():
        return {"ok": False, "error": f"Missing {tex_path}"}

    tex_content = tex_path.read_text(encoding="utf-8")
    bib_content = bib_path.read_text(encoding="utf-8") if bib_path.exists() else ""
    cite_report = verify_citations(tex_content, bib_content)
    if not cite_report["ok"]:
        return {
            "ok": False,
            "error": f"Unresolved LaTeX citations: {cite_report['missing_keys']}",
            "citation_check": cite_report,
        }

    tectonic_bin = find_tectonic()
    if not tectonic_bin:
        return {
            "ok": False,
            "error": "tectonic executable not found on PATH or ~/.local/bin",
            "citation_check": cite_report,
        }

    proc = subprocess.run(
        [tectonic_bin, str(tex_path.name)],
        cwd=str(paper_dir),
        capture_output=True,
        text=True,
        encoding="utf-8",
        errors="replace",
        timeout=timeout,
        check=False,
    )

    page_count = 0
    if proc.returncode == 0 and pdf_path.exists():
        try:
            page_count = len(PdfReader(str(pdf_path)).pages)
        except Exception:
            page_count = 0

    return {
        "ok": proc.returncode == 0 and pdf_path.exists(),
        "tectonic_bin": tectonic_bin,
        "returncode": proc.returncode,
        "pdf_path": str(pdf_path) if pdf_path.exists() else "",
        "page_count": page_count,
        "citation_check": cite_report,
        "stdout": proc.stdout[-2500:],
        "stderr": proc.stderr[-2500:],
    }
