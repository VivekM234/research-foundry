"""Persistent run history, saved artifacts index, and interactive Project Plan storage."""

from __future__ import annotations

import json
import re
import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Any


ARTIFACT_DESCRIPTIONS: dict[str, str] = {
    "PROJECT_PLAN.md": "Step-by-step action plan following the research SOP",
    "literature/gaps.json": "Ranked candidate gaps and anti-replication audits",
    "literature/papers.json": "Deduplicated literature corpus across scholarly APIs",
    "literature/seed_dissection.json": "Extracted seed-paper assumptions and citation gaps",
    "datasets/datasets.json": "3-tier discovered datasets (Big Open, Niche Open, Request-Access)",
    "datasets/manifest.json": "Frozen dataset manifest written by Phase 0",
    "datasets/splits/split_audit.json": "Disjoint group-split and leakage verification report",
    "methodology/methodology_spec.json": "Structured research spec, hypotheses, baselines, and audits",
    "methodology/execution_plan.json": "6-phase experimental schedule and acceptance gates",
    "methodology/METHODOLOGY.md": "Multi-page scientific methodology specification",
    "methodology/AGENT_RUNBOOK.md": "Autonomous execution runbook and verification gates",
    "experiments/run_phase.py": "Phase runner CLI entrypoint",
    "experiments/stats_eval.py": "Holm-Bonferroni paired statistical evaluator",
    "results/phase1_baselines.json": "Phase 1 compute-matched baseline metrics",
    "results/phase2_proposed.json": "Phase 2 proposed method metrics & ECE calibration",
    "results/phase3_stress_ood.json": "Phase 3 out-of-distribution alpha stress sweep",
    "results/phase4_ablations.json": "Phase 4 structured component ablations",
    "results/metrics.json": "Aggregated multi-seed metric matrix",
    "results/statistical_summary.json": "Final Holm-Bonferroni significance & Cliff's delta table",
    "results/run_history.json": "Persistent history of executed runs and saved outputs",
    "results/project_plan_state.json": "Saved checklist progress and research notes",
    "paper/main.pdf": "Compiled conference manuscript PDF",
    "paper/main.tex": "Generated conference LaTeX source",
    "paper/references.bib": "Verified BibTeX bibliography",
    "paper/PAPER.md": "Markdown draft of the manuscript",
}


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def _read_json(path: Path, default: Any = None) -> Any:
    if not path.exists():
        return default
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except Exception:
        return default


def _build_seed_history(proj_dir: Path) -> list[dict[str, Any]]:
    """Synthesize initial saved run records from existing project files so no prior run is lost."""
    spec = _read_json(proj_dir / "methodology" / "methodology_spec.json", {}) or {}
    gaps_data = _read_json(proj_dir / "literature" / "gaps.json", {}) or {}
    gap = spec.get("gap") or {}
    history: list[dict[str, Any]] = []

    if spec or gap:
        action = "hunt-paper" if (proj_dir / "literature" / "seed_dissection.json").exists() else "hunt-niche"
        history.append(
            {
                "id": f"seed-{proj_dir.name[:15]}",
                "timestamp": spec.get("created_at") or _now_iso(),
                "action": action,
                "ok": True,
                "headline": gap.get("title") or spec.get("title") or proj_dir.name,
                "summary": {
                    "selected_gap_id": gaps_data.get("selected_gap_id") or gap.get("gap_id") or "GAP-01",
                    "gap_class": gap.get("gap_class", ""),
                    "novelty_score": gap.get("novelty_score"),
                    "feasibility_score": gap.get("feasibility_score"),
                    "rigor_score": gap.get("rigor_score"),
                    "overall_score": gap.get("overall_score"),
                    "baselines_to_beat": gap.get("baselines_to_beat") or [],
                    "anti_replication_mitigation": gap.get("anti_replication_mitigation", ""),
                    "estimated_compute_days": gap.get("estimated_compute_days") or spec.get("compute_horizon", ""),
                    "novelty_audit": spec.get("novelty_audit") or {},
                    "paper_compiled": (proj_dir / "paper" / "main.pdf").exists(),
                },
                "log_file": "",
            }
        )

    stats = _read_json(proj_dir / "results" / "statistical_summary.json", None)
    if stats:
        history.append(
            {
                "id": f"seed-stats-{proj_dir.name[:15]}",
                "timestamp": _now_iso(),
                "action": "run-all",
                "ok": True,
                "headline": f"Phase 5 statistics saved ({stats.get('mode', 'completed')})",
                "summary": {
                    "mode": stats.get("mode", ""),
                    "primary_metric": stats.get("primary_metric", ""),
                    "proposed_method": stats.get("proposed_method", ""),
                    "n_seeds": stats.get("n_seeds"),
                },
                "log_file": "",
            }
        )
    return list(reversed(history))


def load_run_history(proj_dir: Path) -> list[dict[str, Any]]:
    hist_path = proj_dir / "results" / "run_history.json"
    data = _read_json(hist_path, None)
    if isinstance(data, list) and data:
        return data
    seeded = _build_seed_history(proj_dir)
    if seeded:
        hist_path.parent.mkdir(parents=True, exist_ok=True)
        hist_path.write_text(json.dumps(seeded, indent=2, ensure_ascii=False), encoding="utf-8")
    return seeded


def _extract_json_block(text: str) -> dict[str, Any] | None:
    """Extract the trailing JSON object emitted by Foundry CLI commands, if any."""
    if not text:
        return None
    matches = list(re.finditer(r"\{", text))
    for m in reversed(matches[-12:]):
        candidate = text[m.start() :]
        # Strip trailing process exit footer added by foundry_ui worker
        candidate = re.split(r"\n\[(?:Process exited|Job terminated|Error)", candidate)[0].strip()
        try:
            obj = json.loads(candidate)
            if isinstance(obj, dict):
                return obj
        except Exception:
            continue
    return None


def record_run(
    proj_dir: Path,
    action: str,
    *,
    command: str = "",
    ok: bool = True,
    returncode: int | None = 0,
    elapsed: float | None = None,
    summary: dict[str, Any] | None = None,
    raw_log: str = "",
    headline: str = "",
) -> dict[str, Any]:
    """Persist a structured run record and optional raw log inside projects/<slug>/results/."""
    proj_dir = proj_dir.resolve()
    res_dir = proj_dir / "results"
    logs_dir = res_dir / "logs"
    res_dir.mkdir(parents=True, exist_ok=True)

    history = load_run_history(proj_dir)
    parsed = summary if summary is not None else _extract_json_block(raw_log)
    compact_summary: dict[str, Any] = {}

    if isinstance(parsed, dict):
        if "selected_gap" in parsed and isinstance(parsed["selected_gap"], dict):
            sg = parsed["selected_gap"]
            compact_summary.update(
                {
                    "selected_gap_id": sg.get("gap_id"),
                    "gap_class": sg.get("gap_class"),
                    "novelty_score": sg.get("novelty_score"),
                    "feasibility_score": sg.get("feasibility_score"),
                    "rigor_score": sg.get("rigor_score"),
                    "overall_score": sg.get("overall_score"),
                    "baselines_to_beat": sg.get("baselines_to_beat", []),
                    "anti_replication_mitigation": sg.get("anti_replication_mitigation", ""),
                    "estimated_compute_days": sg.get("estimated_compute_days", ""),
                }
            )
        for key in ("phase", "phases_completed", "skipped_cached", "gap_id", "status", "ok"):
            if key in parsed:
                compact_summary[key] = parsed[key]
        if isinstance(parsed.get("compile"), dict):
            compact_summary["paper_compiled"] = bool(parsed["compile"].get("ok"))
            compact_summary["page_count"] = parsed["compile"].get("page_count")
        if isinstance(parsed.get("novelty_audit"), dict):
            compact_summary["novelty_audit"] = parsed["novelty_audit"]

    log_rel = ""
    if raw_log.strip():
        logs_dir.mkdir(parents=True, exist_ok=True)
        stamp = datetime.now(timezone.utc).strftime("%Y%m%d_%H%M%S")
        safe_action = re.sub(r"[^a-zA-Z0-9_-]", "_", action)
        log_path = logs_dir / f"{stamp}_{safe_action}.log"
        log_path.write_text(raw_log, encoding="utf-8", errors="replace")
        log_rel = f"results/logs/{log_path.name}"

    if not headline:
        if action in ("hunt-niche", "hunt-paper") and isinstance(parsed, dict):
            headline = (parsed.get("selected_gap") or {}).get("title") or f"{action} completed"
        elif action == "run-phase" and "phase" in compact_summary:
            headline = f"Phase {compact_summary['phase']} {'completed' if ok else 'failed'}"
        elif action == "run-all":
            headline = "End-to-end 6-phase pipeline completed" if ok else "Pipeline stopped or failed"
        elif action == "draft-paper":
            pages = compact_summary.get("page_count")
            headline = f"Manuscript drafted & compiled ({pages} pp.)" if pages else "Manuscript drafted"
        else:
            headline = f"{action} {'completed' if ok else 'failed'}"

    entry = {
        "id": f"run-{int(time.time() * 1000)}",
        "timestamp": _now_iso(),
        "action": action,
        "command": command,
        "ok": bool(ok),
        "returncode": returncode,
        "elapsed": round(float(elapsed), 1) if elapsed is not None else None,
        "headline": headline,
        "summary": compact_summary,
        "log_file": log_rel,
    }

    updated = [entry, *history][:50]
    (res_dir / "run_history.json").write_text(json.dumps(updated, indent=2, ensure_ascii=False), encoding="utf-8")
    return entry


def load_plan_state(proj_dir: Path) -> dict[str, Any]:
    path = proj_dir / "results" / "project_plan_state.json"
    data = _read_json(path, None)
    if isinstance(data, dict):
        return {
            "completed_tasks": list(data.get("completed_tasks") or []),
            "notes": str(data.get("notes") or ""),
            "updated_at": str(data.get("updated_at") or ""),
        }
    return {"completed_tasks": [], "notes": "", "updated_at": ""}


def save_plan_state(proj_dir: Path, completed_tasks: list[str], notes: str) -> dict[str, Any]:
    res_dir = proj_dir / "results"
    res_dir.mkdir(parents=True, exist_ok=True)
    payload = {
        "completed_tasks": sorted({str(t) for t in completed_tasks if str(t).strip()}),
        "notes": str(notes or "")[:8000],
        "updated_at": _now_iso(),
    }
    (res_dir / "project_plan_state.json").write_text(
        json.dumps(payload, indent=2, ensure_ascii=False), encoding="utf-8"
    )
    return payload


def ensure_project_plan_md(proj_dir: Path) -> Path:
    """Create a plain-English PROJECT_PLAN.md inside the project folder if missing."""
    plan_path = proj_dir / "PROJECT_PLAN.md"
    if plan_path.exists():
        return plan_path

    spec = _read_json(proj_dir / "methodology" / "methodology_spec.json", {}) or {}
    gap = spec.get("gap") or {}
    ds_json = _read_json(proj_dir / "datasets" / "datasets.json", {}) or {}
    datasets = ds_json.get("datasets") or []

    baselines = "\n".join(f"- {b}" for b in (gap.get("baselines_to_beat") or ["See methodology_spec.json"]))
    ds_lines = "\n".join(
        f"- [{d.get('tier', 'open')}] **{d.get('name', 'Dataset')}** — {d.get('request_procedure') or d.get('download_command') or d.get('url', '')}"
        for d in datasets[:8]
    ) or "- See `datasets/datasets.json`"

    md = f"""# Research Project Action Plan — {spec.get('title', proj_dir.name)}

**Slug:** `{proj_dir.name}`  
**Gap ID & Class:** `{gap.get('gap_id', 'GAP-01')}` (`{gap.get('gap_class', '')}`)  
**Target Venue:** `{str(spec.get('venue', 'neurips')).upper()}` · **Estimated Horizon:** `{gap.get('estimated_compute_days') or spec.get('compute_horizon', '7-14 days')}`  
**Scores:** Overall `{gap.get('overall_score', 'N/A')}` · Novelty `{gap.get('novelty_score', 'N/A')}` · Feasibility `{gap.get('feasibility_score', 'N/A')}` · Rigor `{gap.get('rigor_score', 'N/A')}`

---

## Anti-Replication & Scientific Rigor Guardrails
> {gap.get('anti_replication_mitigation') or 'Enforce disjoint cohort/group splits, multi-seed paired tests, and calibration metrics.'}

## Stage 1 — Gap Discovery & Critique (Initial Hunt Saved)
- [x] Literature triangulation saved in `literature/papers.json`
- [x] Candidate gaps & novelty audit saved in `literature/gaps.json`
- [ ] Review selected gap (`{gap.get('gap_id', 'GAP-01')}`) and confirm or switch candidates in the **Gap** tab.

## Stage 2 — Datasets & Split Integrity
{ds_lines}
- [ ] Acquire Big-Open + Niche-Open datasets (or file DUA requests for restricted cohorts).
- [ ] Verify zero overlap across splits (`datasets/splits/split_audit.json`).

## Stage 3 — Multi-Day Experimental Execution (Phases 0–5)
Run Phases 0–5 incrementally (`--skip-completed` caches finished phases so nothing runs twice unnecessarily):
- Required Baselines:
{baselines}
- [ ] Run proxy benchmark verification (Phases 0–5) to validate leakage & Holm-Bonferroni statistics harness.
- [ ] Execute `methodology/AGENT_RUNBOOK.md` on the real acquired datasets (compute-matched, >=10 paired seeds).
- [ ] Run `python experiments/stats_eval.py` to refresh `results/statistical_summary.json`.

## Stage 4 — Final Conference Paper & Submission Gate
- [ ] Re-draft & compile PDF via `python -m research_foundry draft-paper --project-dir {proj_dir.name} --compile`
- [ ] Confirm zero `[PENDING]` cells and verify `paper/main.pdf` + `paper/references.bib`.
"""
    plan_path.write_text(md, encoding="utf-8")
    return plan_path


def list_project_artifacts(proj_dir: Path) -> list[dict[str, Any]]:
    """Return an indexed list of key stored artifacts inside projects/<slug>/."""
    items: list[dict[str, Any]] = []
    if not proj_dir.exists():
        return items
    for path in sorted(proj_dir.rglob("*")):
        if not path.is_file():
            continue
        rel = path.relative_to(proj_dir).as_posix()
        # Skip noisy pycache or internal files
        if "__pycache__" in rel or rel.endswith(".pyc"):
            continue
        stat = path.stat()
        items.append(
            {
                "path": rel,
                "category": rel.split("/", 1)[0] if "/" in rel else "root",
                "description": ARTIFACT_DESCRIPTIONS.get(rel, "Saved run log / project artifact" if rel.startswith("results/logs/") else ""),
                "size_bytes": stat.st_size,
                "updated_at": datetime.fromtimestamp(stat.st_mtime, tz=timezone.utc).isoformat(timespec="seconds"),
            }
        )
    return items
