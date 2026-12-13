"""Configuration and .env loader for Research Foundry."""

from __future__ import annotations

import json
import os
from pathlib import Path
from typing import Any

PACKAGE_ROOT = Path(__file__).resolve().parent.parent
CONFIG_DIR = PACKAGE_ROOT / "config"
# Override with RESEARCH_FOUNDRY_PROJECTS_DIR to keep projects elsewhere (or to test against a scratch folder).
PROJECTS_DIR = Path(os.environ.get("RESEARCH_FOUNDRY_PROJECTS_DIR") or (PACKAGE_ROOT / "projects")).resolve()
TMP_DIR = PACKAGE_ROOT / ".tmp"


def load_dotenv(env_path: Path | None = None) -> None:
    """Populate os.environ from .env without overriding already-set variables."""
    target = env_path or (PACKAGE_ROOT / ".env")
    if not target.exists():
        return
    for raw_line in target.read_text(encoding="utf-8", errors="replace").splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, _, value = line.partition("=")
        key = key.strip()
        value = value.strip().strip('"').strip("'")
        if key and key not in os.environ:
            os.environ[key] = value


def load_json_config(filename: str) -> dict[str, Any]:
    path = CONFIG_DIR / filename
    return json.loads(path.read_text(encoding="utf-8"))


def get_niche_profile(niche: str) -> dict[str, Any]:
    data = load_json_config("niches.json")["niches"]
    key = niche.strip().lower()
    if key in data:
        return {"id": key, **data[key]}
    aliases = {
        "ai": "ai_ml",
        "ml": "ai_ml",
        "machine_learning": "ai_ml",
        "datascience": "ai_ml",
        "bio": "bio_compbio",
        "compbio": "bio_compbio",
        "bioinformatics": "bio_compbio",
        "healthcare": "bio_compbio",
        "medicine": "bio_compbio",
        "systems": "systems_sec_robotics",
        "security": "systems_sec_robotics",
        "robotics": "systems_sec_robotics",
        "engineering": "systems_sec_robotics",
        "stem": "general_stem",
        "physics": "general_stem",
        "chemistry": "general_stem",
    }
    mapped = aliases.get(key, "general_stem")
    return {"id": mapped, **data[mapped]}


def get_venue_profile(venue: str) -> dict[str, Any]:
    data = load_json_config("venues.json")["venues"]
    key = venue.strip().lower()
    if key in data:
        return {"id": key, **data[key]}
    aliases = {
        "icml": "neurips",
        "iclr": "neurips",
        "ml": "neurips",
        "ieeetran": "ieee",
        "sigconf": "acm",
        "acmart": "acm",
        "nature": "nature_imrad",
        "plos": "nature_imrad",
        "imrad": "nature_imrad",
    }
    mapped = aliases.get(key, "neurips")
    return {"id": mapped, **data[mapped]}


def get_dataset_catalog() -> list[dict[str, Any]]:
    return load_json_config("dataset_catalog.json")["catalog"]
