"""Persistent multi-run project registry so Research Foundry generates fresh, non-duplicate projects repeatedly."""

from __future__ import annotations

import datetime as dt
import hashlib
import json
import re
from pathlib import Path
from typing import Any

from research_foundry.config_loader import PROJECTS_DIR


def slugify(text: str, max_len: int = 48) -> str:
    cleaned = re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")
    return cleaned[:max_len].strip("-") or "research-project"


def compute_gap_signature(niche: str, title: str, gap_class: str, problem: str) -> str:
    tokens = sorted(
        {
            tok
            for tok in re.findall(r"[a-z0-9]{4,}", f"{title} {problem}".lower())
            if tok not in {"using", "under", "model", "models", "method", "methods", "paper", "based", "data"}
        }
    )
    core = f"{niche}|{gap_class}|{' '.join(tokens[:16])}"
    return hashlib.sha1(core.encode("utf-8")).hexdigest()[:16]


class ProjectRegistry:
    """Tracks all generated research projects, gap signatures, and execution state."""

    def __init__(self, root: Path | None = None) -> None:
        self.projects_dir = root or PROJECTS_DIR
        self.projects_dir.mkdir(parents=True, exist_ok=True)
        self.registry_path = self.projects_dir / "registry.json"
        if not self.registry_path.exists():
            self._write({"projects": []})

    def _read(self) -> dict[str, Any]:
        try:
            return json.loads(self.registry_path.read_text(encoding="utf-8"))
        except Exception:
            return {"projects": []}

    def _write(self, data: dict[str, Any]) -> None:
        self.registry_path.write_text(json.dumps(data, indent=2, ensure_ascii=False), encoding="utf-8")

    def list_projects(self, niche: str | None = None) -> list[dict[str, Any]]:
        entries = self._read().get("projects", [])
        if niche:
            return [p for p in entries if p.get("niche") == niche]
        return entries

    def existing_signatures(self, niche: str | None = None) -> set[str]:
        sigs: set[str] = set()
        for p in self.list_projects(niche):
            if p.get("gap_signature"):
                sigs.add(str(p["gap_signature"]))
            for t in p.get("title_tokens", []):
                sigs.add(f"tok:{t}")
        return sigs

    def existing_titles(self, niche: str | None = None) -> list[str]:
        return [str(p.get("title", "")) for p in self.list_projects(niche) if p.get("title")]

    def create_project_dir(self, niche: str, title: str, slug_override: str | None = None) -> tuple[str, Path]:
        stamp = dt.datetime.now().strftime("%Y%m%d_%H%M%S")
        slug = slug_override or f"{stamp}_{niche}_{slugify(title, 36)}"
        project_dir = self.projects_dir / slug
        for sub in ("literature", "datasets", "methodology", "experiments", "results", "paper", "paper/figures"):
            (project_dir / sub).mkdir(parents=True, exist_ok=True)
        return slug, project_dir

    def register_project(self, entry: dict[str, Any]) -> None:
        data = self._read()
        projects = [p for p in data.get("projects", []) if p.get("slug") != entry.get("slug")]
        entry.setdefault("updated_at", dt.datetime.now(dt.timezone.utc).isoformat())
        projects.append(entry)
        data["projects"] = projects
        self._write(data)

    def get_project(self, slug: str) -> dict[str, Any] | None:
        for p in self._read().get("projects", []):
            if p.get("slug") == slug:
                return p
        return None
