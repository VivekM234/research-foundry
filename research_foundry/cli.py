"""Unified CLI entrypoint for Research Foundry."""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path
from typing import Any

from research_foundry.config_loader import get_niche_profile, get_venue_profile
from research_foundry.connectors.datasets import hunt_datasets
from research_foundry.connectors.literature import resolve_seed_paper, search_literature
from research_foundry.models import GapCandidate
from research_foundry.paper.compiler import compile_paper, find_tectonic
from research_foundry.paper.composer import compose_conference_paper
from research_foundry.registry import ProjectRegistry
from research_foundry.run_store import ensure_project_plan_md, record_run
from research_foundry.scientific.landscape_analyzer import analyze_landscape, synthesize_niche_gaps
from research_foundry.scientific.llm_adapter import detect_available_backends
from research_foundry.scientific.methodology_architect import (
    build_methodology_spec,
    write_experiment_scaffold,
)
from research_foundry.scientific.novelty_critic import audit_gap_candidate
from research_foundry.scientific.paper_dissector import dissect_seed_paper


def _slim_compile(comp: dict[str, Any]) -> dict[str, Any]:
    """Successful compiles dump kilobytes of TeX box warnings; keep only a count. Failures keep full output for debugging."""
    if not comp.get("ok"):
        return comp
    stderr = str(comp.get("stderr") or "")
    slim = {k: v for k, v in comp.items() if k not in {"stdout", "stderr"}}
    slim["tex_warnings"] = stderr.count("warning:")
    return slim


def _set_status(proj_dir: Path, status: str) -> None:
    """Keep registry status in step with what is actually on disk so the UI never shows stale state."""
    reg = ProjectRegistry(root=proj_dir.parent)
    entry = reg.get_project(proj_dir.name)
    if entry:
        entry["status"] = status
        reg.register_project(entry)


def _save_project_bundle(
    *,
    registry: ProjectRegistry,
    niche: str,
    venue: str,
    horizon: str,
    gaps: list[GapCandidate],
    gap_index: int,
    papers_payload: dict[str, Any],
    datasets_payload: dict[str, Any],
    seed_info: dict[str, Any] | None = None,
    do_compile: bool = False,
    author: str = "Vivek (Research Foundry)",
) -> dict[str, Any]:
    chosen = gaps[min(max(0, gap_index), len(gaps) - 1)]
    slug, proj_dir = registry.create_project_dir(niche, chosen.title)

    (proj_dir / "literature" / "papers.json").write_text(
        json.dumps(
            {
                **{k: v for k, v in papers_payload.items() if k != "papers"},
                "papers": [p.to_dict() if hasattr(p, "to_dict") else p for p in papers_payload.get("papers", [])],
            },
            indent=2,
            ensure_ascii=False,
        ),
        encoding="utf-8",
    )
    (proj_dir / "literature" / "gaps.json").write_text(
        json.dumps(
            {
                "selected_gap_id": chosen.gap_id,
                "gaps": [g.to_dict() for g in gaps],
                "audits": [audit_gap_candidate(g) for g in gaps],
            },
            indent=2,
            ensure_ascii=False,
        ),
        encoding="utf-8",
    )
    if seed_info:
        (proj_dir / "literature" / "seed_dissection.json").write_text(
            json.dumps(
                {k: v for k, v in seed_info.items() if k != "gaps"},
                indent=2,
                ensure_ascii=False,
            ),
            encoding="utf-8",
        )

    (proj_dir / "datasets" / "datasets.json").write_text(
        json.dumps(
            {
                "query": datasets_payload.get("query"),
                "niche": datasets_payload.get("niche"),
                "sources": datasets_payload.get("sources"),
                "datasets": [d.to_dict() for d in datasets_payload.get("datasets", [])],
            },
            indent=2,
            ensure_ascii=False,
        ),
        encoding="utf-8",
    )

    spec = build_methodology_spec(
        slug,
        chosen,
        venue=venue,
        compute_horizon=horizon,
        seed_paper=seed_info.get("seed") if seed_info else None,
    )
    scaffold_paths = write_experiment_scaffold(proj_dir, spec)
    ensure_project_plan_md(proj_dir)
    paper_info = compose_conference_paper(proj_dir, venue=venue, author_name=author)
    compile_info = compile_paper(proj_dir) if do_compile else {"skipped": True}

    registry.register_project(
        {
            "slug": slug,
            "project_dir": str(proj_dir),
            "title": chosen.title,
            "niche": niche,
            "venue": venue,
            "gap_class": chosen.gap_class,
            "gap_signature": chosen.signature,
            "title_tokens": [w for w in chosen.title.lower().split() if len(w) > 4][:10],
            "seed_title": (seed_info or {}).get("seed", {}).get("title", ""),
            "status": "paper_compiled" if compile_info.get("ok") else "methodology_ready",
            "artifacts": {**scaffold_paths, **paper_info},
        }
    )

    out = {
        "ok": True,
        "project_slug": slug,
        "project_dir": str(proj_dir),
        "selected_gap": chosen.to_dict(),
        "gap_count": len(gaps),
        "novelty_audit": spec.novelty_audit,
        "scaffold_paths": scaffold_paths,
        "paper": paper_info,
        "compile": _slim_compile(compile_info),
    }
    record_run(
        proj_dir,
        "hunt-paper" if seed_info else "hunt-niche",
        ok=True,
        returncode=0,
        summary=out,
        headline=chosen.title,
    )
    return out


def cmd_hunt_niche(args: argparse.Namespace) -> int:
    profile = get_niche_profile(args.niche)
    venue = get_venue_profile(args.venue or profile["default_venue"])["id"]
    registry = ProjectRegistry()

    lit = search_literature(
        args.topic,
        niche=profile["id"],
        per_source_limit=args.per_source,
        from_year=args.from_year,
    )
    ds = hunt_datasets(args.topic, niche=profile["id"], per_source_limit=5)
    landscape = analyze_landscape(lit["papers"], niche=profile["id"])
    gaps = synthesize_niche_gaps(
        args.topic,
        lit["papers"],
        ds["datasets"],
        landscape,
        niche=profile["id"],
        existing_signatures=registry.existing_signatures(profile["id"]),
    )
    lit["landscape"] = landscape
    out = _save_project_bundle(
        registry=registry,
        niche=profile["id"],
        venue=venue,
        horizon=args.horizon,
        gaps=gaps,
        gap_index=args.gap_index,
        papers_payload=lit,
        datasets_payload=ds,
        do_compile=args.compile,
        author=args.author,
    )
    print(json.dumps(out, indent=2, ensure_ascii=False))
    return 0


def cmd_hunt_paper(args: argparse.Namespace) -> int:
    profile = get_niche_profile(args.niche)
    venue = get_venue_profile(args.venue or profile["default_venue"])["id"]
    registry = ProjectRegistry()

    resolved = resolve_seed_paper(args.paper, download_pdf=not args.no_pdf)
    seed = resolved["seed"]
    ds_query = " ".join([seed.title, *seed.concepts[:3]])[:160]
    ds = hunt_datasets(ds_query, niche=profile["id"], per_source_limit=5)
    dissection = dissect_seed_paper(
        seed,
        resolved["citing_papers"],
        resolved["referenced_papers"],
        ds["datasets"],
        niche=profile["id"],
        existing_signatures=registry.existing_signatures(profile["id"]),
    )
    papers_all = [seed, *resolved["citing_papers"], *resolved["referenced_papers"]]
    lit_payload = {
        "query": args.paper,
        "niche": profile["id"],
        "total_unique": len(papers_all),
        "papers": papers_all,
    }
    out = _save_project_bundle(
        registry=registry,
        niche=profile["id"],
        venue=venue,
        horizon=args.horizon,
        gaps=dissection["gaps"],
        gap_index=args.gap_index,
        papers_payload=lit_payload,
        datasets_payload=ds,
        seed_info=dissection,
        do_compile=args.compile,
        author=args.author,
    )
    print(json.dumps(out, indent=2, ensure_ascii=False))
    return 0


def cmd_hunt_datasets(args: argparse.Namespace) -> int:
    profile = get_niche_profile(args.niche)
    res = hunt_datasets(args.query, niche=profile["id"], per_source_limit=args.per_source)
    payload = {
        "query": res["query"],
        "niche": res["niche"],
        "sources": res["sources"],
        "counts_by_tier": {k: len(v) for k, v in res["by_tier"].items()},
        "datasets": [d.to_dict() for d in res["datasets"]],
    }
    print(json.dumps(payload, indent=2, ensure_ascii=False))
    return 0


def _resolve_project_dir(project_dir: str | None, *, latest: bool = False) -> Path:
    reg = ProjectRegistry()
    projects = reg.list_projects()
    if latest:
        if not projects:
            raise FileNotFoundError("No generated projects exist yet in projects/registry.json.")
        return Path(projects[-1]["project_dir"]).resolve()

    raw = (project_dir or "").strip()
    if not raw or "<" in raw or ">" in raw:
        available = [p.get("slug", "") for p in projects[-5:]]
        raise ValueError(
            f"Invalid project path '{raw}'. Pass --latest or a real slug/path. Recent projects: {available}"
        )

    candidate = Path(raw)
    if candidate.exists() and (candidate / "methodology" / "methodology_spec.json").exists():
        return candidate.resolve()

    by_slug = reg.projects_dir / raw
    if by_slug.exists() and (by_slug / "methodology" / "methodology_spec.json").exists():
        return by_slug.resolve()

    matches = [p for p in projects if str(p.get("slug", "")).startswith(raw)]
    if len(matches) == 1:
        return Path(matches[0]["project_dir"]).resolve()

    available = [p.get("slug", "") for p in projects[-5:]]
    raise FileNotFoundError(
        f"Project directory not found: '{raw}'. Pass --latest or one of: {available}"
    )


def cmd_design_methodology(args: argparse.Namespace) -> int:
    try:
        proj_dir = _resolve_project_dir(args.project_dir, latest=args.latest)
    except Exception as exc:
        print(json.dumps({"ok": False, "error": str(exc)}, indent=2))
        return 2
    gaps_data = json.loads((proj_dir / "literature" / "gaps.json").read_text(encoding="utf-8"))
    raw_gaps = gaps_data.get("gaps", [])
    chosen_dict = raw_gaps[min(max(0, args.gap_index), len(raw_gaps) - 1)]
    gap = GapCandidate(**chosen_dict)
    seed_file = proj_dir / "literature" / "seed_dissection.json"
    seed_paper = json.loads(seed_file.read_text(encoding="utf-8")).get("seed") if seed_file.exists() else None
    spec = build_methodology_spec(
        proj_dir.name,
        gap,
        venue=args.venue,
        compute_horizon=args.horizon,
        seed_paper=seed_paper,
    )
    paths = write_experiment_scaffold(proj_dir, spec)
    gaps_data["selected_gap_id"] = gap.gap_id
    (proj_dir / "literature" / "gaps.json").write_text(json.dumps(gaps_data, indent=2, ensure_ascii=False), encoding="utf-8")
    reg = ProjectRegistry()
    entry = reg.get_project(proj_dir.name)
    if entry:
        entry["title"] = gap.title
        entry["gap_class"] = gap.gap_class
        entry["gap_signature"] = gap.signature
        reg.register_project(entry)
    out = {"ok": True, "gap_id": gap.gap_id, "novelty_audit": spec.novelty_audit, "paths": paths}
    record_run(proj_dir, "design-methodology", ok=True, summary=out, headline=f"Activated {gap.gap_id}: {gap.title}")
    print(json.dumps(out, indent=2))
    return 0


def cmd_draft_paper(args: argparse.Namespace) -> int:
    try:
        proj_dir = _resolve_project_dir(args.project_dir, latest=args.latest)
    except Exception as exc:
        print(json.dumps({"ok": False, "error": str(exc)}, indent=2))
        return 2
    info = compose_conference_paper(proj_dir, venue=args.venue, author_name=args.author)
    comp = compile_paper(proj_dir) if args.compile else {"skipped": True}
    if comp.get("ok"):
        _set_status(proj_dir, "paper_compiled")
    out = {"ok": (not args.compile or bool(comp.get("ok"))), "paper": info, "compile": _slim_compile(comp)}
    record_run(proj_dir, "draft-paper", ok=out["ok"], summary=out)
    print(json.dumps(out, indent=2))
    return 0 if out["ok"] else 1


def cmd_compile(args: argparse.Namespace) -> int:
    try:
        proj_dir = _resolve_project_dir(args.project_dir, latest=args.latest)
    except Exception as exc:
        print(json.dumps({"ok": False, "error": str(exc)}, indent=2))
        return 2
    res = compile_paper(proj_dir)
    if res.get("ok"):
        _set_status(proj_dir, "paper_compiled")
    print(json.dumps(_slim_compile(res), indent=2))
    return 0 if res.get("ok") else 1


def cmd_list_projects(args: argparse.Namespace) -> int:
    reg = ProjectRegistry()
    print(json.dumps({"projects": reg.list_projects(args.niche)}, indent=2))
    return 0


def cmd_check_env(_: argparse.Namespace) -> int:
    backends = detect_available_backends()
    tectonic = find_tectonic()
    print(json.dumps({"tectonic": tectonic, "backends": backends}, indent=2))
    return 0


def cmd_run_phase(args: argparse.Namespace) -> int:
    from research_foundry.phase_executor import run_project_phase

    try:
        proj_dir = _resolve_project_dir(args.project_dir, latest=args.latest)
    except Exception as exc:
        print(json.dumps({"ok": False, "error": str(exc)}, indent=2))
        return 2
    try:
        res = run_project_phase(proj_dir, args.phase, smoke_test=args.smoke_test)
    except (FileNotFoundError, ValueError, AssertionError) as exc:
        print(json.dumps({"ok": False, "project_slug": proj_dir.name, "phase": args.phase, "error": str(exc)}, indent=2))
        return 1
    out = {"ok": True, "project_slug": proj_dir.name, **res}
    record_run(proj_dir, "run-phase", ok=True, summary=out)
    print(json.dumps(out, indent=2))
    return 0


def _phase_already_cached(proj_dir: Path, phase: int) -> dict[str, Any] | None:
    ckpt = proj_dir / "results" / "checkpoints" / f"phase{phase}" / "status.json"
    if not ckpt.exists():
        return None
    try:
        data = json.loads(ckpt.read_text(encoding="utf-8"))
        if data.get("status") in {"completed", "smoke_verified"}:
            return data
    except Exception:
        return None
    return None


def cmd_run_all(args: argparse.Namespace) -> int:
    from research_foundry.phase_executor import run_project_phase

    try:
        proj_dir = _resolve_project_dir(args.project_dir, latest=args.latest)
    except Exception as exc:
        print(json.dumps({"ok": False, "error": str(exc)}, indent=2))
        return 2
    phases_out = []
    skipped_cached = []
    skip_completed = bool(getattr(args, "skip_completed", False))
    for ph in range(6):
        try:
            cached = _phase_already_cached(proj_dir, ph) if skip_completed else None
            if cached is not None:
                print(f"[run-all] phase {ph} already {cached.get('status')} (cached, skipping)", flush=True)
                phases_out.append(cached)
                skipped_cached.append(ph)
                continue
            print(f"[run-all] phase {ph} ...", flush=True)
            phases_out.append(run_project_phase(proj_dir, ph, smoke_test=args.smoke_test))
        except (FileNotFoundError, ValueError, AssertionError) as exc:
            print(json.dumps({"ok": False, "project_slug": proj_dir.name, "failed_phase": ph, "error": str(exc)}, indent=2))
            return 1
    paper_info = compose_conference_paper(proj_dir, venue=args.venue, author_name=args.author)
    comp = compile_paper(proj_dir) if args.compile else {"skipped": True}
    if comp.get("ok"):
        _set_status(proj_dir, "paper_compiled")
    out = {
        "ok": (not args.compile or bool(comp.get("ok"))),
        "project_slug": proj_dir.name,
        "phases_completed": len(phases_out),
        "skipped_cached": skipped_cached,
        "paper": paper_info,
        "compile": _slim_compile(comp),
    }
    record_run(proj_dir, "run-all", ok=out["ok"], summary=out)
    print(json.dumps(out, indent=2))
    return 0 if out["ok"] else 1


def cmd_ui(args: argparse.Namespace) -> int:
    from research_foundry.config_loader import PACKAGE_ROOT
    import importlib.util

    ui_path = PACKAGE_ROOT / "foundry_ui.py"
    spec = importlib.util.spec_from_file_location("foundry_ui", ui_path)
    if spec is None or spec.loader is None:
        print(json.dumps({"ok": False, "error": f"UI entrypoint missing at {ui_path}"}))
        return 1
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    mod.serve_ui(host=args.host, port=args.port, open_browser=not args.no_browser)
    return 0


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        prog="research_foundry",
        description="100% Free STEM Research Gap Hunter, Multi-Day Methodology Architect & Conference Paper Engine.",
    )
    sub = parser.add_subparsers(dest="command", required=True)

    p_niche = sub.add_parser("hunt-niche", help="Hunt novel gaps in a STEM niche and generate methodology + paper.")
    p_niche.add_argument("--topic", required=True, help="Specific research niche/subtopic query.")
    p_niche.add_argument("--niche", default="ai_ml", help="ai_ml | bio_compbio | systems_sec_robotics | general_stem")
    p_niche.add_argument("--venue", default="", help="neurips | ieee | acm | nature_imrad")
    p_niche.add_argument("--horizon", default="7-14 days", help="Target compute/experiment horizon.")
    p_niche.add_argument("--per-source", type=int, default=8)
    p_niche.add_argument("--from-year", type=int, default=2020)
    p_niche.add_argument("--gap-index", type=int, default=0)
    p_niche.add_argument("--author", default="Vivek (Research Foundry)")
    p_niche.add_argument("--compile", action="store_true", help="Compile generated LaTeX to PDF via Tectonic.")
    p_niche.set_defaults(func=cmd_hunt_niche)

    p_paper = sub.add_parser("hunt-paper", help="Dissect a specific STEM paper (DOI/arXiv/URL/title/PDF) and find gaps.")
    p_paper.add_argument("--paper", required=True, help="DOI, arXiv ID/URL, paper title, or local PDF path.")
    p_paper.add_argument("--niche", default="ai_ml")
    p_paper.add_argument("--venue", default="")
    p_paper.add_argument("--horizon", default="7-14 days")
    p_paper.add_argument("--gap-index", type=int, default=0)
    p_paper.add_argument("--author", default="Vivek (Research Foundry)")
    p_paper.add_argument("--no-pdf", action="store_true")
    p_paper.add_argument("--compile", action="store_true")
    p_paper.set_defaults(func=cmd_hunt_paper)

    p_ds = sub.add_parser("hunt-datasets", help="Search popular open, niche, and request-access datasets.")
    p_ds.add_argument("--query", required=True)
    p_ds.add_argument("--niche", default="ai_ml")
    p_ds.add_argument("--per-source", type=int, default=5)
    p_ds.set_defaults(func=cmd_hunt_datasets)

    p_meth = sub.add_parser("design-methodology", help="Rebuild methodology for a gap index inside a project.")
    p_meth.add_argument("--project-dir", default=None, help="Path or slug of project (or use --latest).")
    p_meth.add_argument("--latest", action="store_true", help="Use the most recently created project.")
    p_meth.add_argument("--gap-index", type=int, default=0)
    p_meth.add_argument("--venue", default=None)
    p_meth.add_argument("--horizon", default="7-14 days")
    p_meth.set_defaults(func=cmd_design_methodology)

    p_draft = sub.add_parser("draft-paper", help="Generate conference LaTeX + verified BibTeX + Markdown paper.")
    p_draft.add_argument("--project-dir", default=None, help="Path or slug of project (or use --latest).")
    p_draft.add_argument("--latest", action="store_true", help="Use the most recently created project.")
    p_draft.add_argument("--venue", default=None)
    p_draft.add_argument("--author", default="Vivek (Research Foundry)")
    p_draft.add_argument("--compile", action="store_true")
    p_draft.set_defaults(func=cmd_draft_paper)

    p_comp = sub.add_parser("compile", help="Verify citations and compile paper/main.tex -> paper/main.pdf via Tectonic.")
    p_comp.add_argument("--project-dir", default=None, help="Path or slug of project (or use --latest).")
    p_comp.add_argument("--latest", action="store_true", help="Use the most recently created project.")
    p_comp.set_defaults(func=cmd_compile)

    p_list = sub.add_parser("list-projects", help="List generated projects in projects/registry.json.")
    p_list.add_argument("--niche", default=None)
    p_list.set_defaults(func=cmd_list_projects)

    p_env = sub.add_parser("check-env", help="Check Tectonic compiler and available free LLM backends.")
    p_env.set_defaults(func=cmd_check_env)

    p_rp = sub.add_parser("run-phase", help="Execute a specific research phase (0-5) for a project.")
    p_rp.add_argument("--project-dir", default=None, help="Path or slug of project (or use --latest).")
    p_rp.add_argument("--latest", action="store_true", help="Use the most recently created project.")
    p_rp.add_argument("--phase", type=int, required=True, choices=[0, 1, 2, 3, 4, 5])
    p_rp.add_argument("--smoke-test", action="store_true")
    p_rp.set_defaults(func=cmd_run_phase)

    p_ra = sub.add_parser("run-all", help="Execute Phases 0-5 end-to-end and optionally re-draft & compile PDF.")
    p_ra.add_argument("--project-dir", default=None, help="Path or slug of project (or use --latest).")
    p_ra.add_argument("--latest", action="store_true", help="Use the most recently created project.")
    p_ra.add_argument("--venue", default=None)
    p_ra.add_argument("--author", default="Vivek (Research Foundry)")
    p_ra.add_argument("--smoke-test", action="store_true")
    p_ra.add_argument("--skip-completed", action="store_true", help="Skip phases already marked completed in results/checkpoints.")
    p_ra.add_argument("--compile", action="store_true")
    p_ra.set_defaults(func=cmd_run_all)

    p_ui = sub.add_parser("ui", help="Launch the Research Foundry local web Command Center.")
    p_ui.add_argument("--host", default="127.0.0.1")
    p_ui.add_argument("--port", type=int, default=8766)
    p_ui.add_argument("--no-browser", action="store_true")
    p_ui.set_defaults(func=cmd_ui)

    return parser


def _force_utf8_stdio() -> None:
    """Windows pipes default to cp1252, which crashes on titles containing e.g. U+2010; force UTF-8."""
    for stream in (sys.stdout, sys.stderr):
        reconfigure = getattr(stream, "reconfigure", None)
        if reconfigure is not None:
            try:
                reconfigure(encoding="utf-8", errors="replace")
            except Exception:
                pass


def main(argv: list[str] | None = None) -> int:
    _force_utf8_stdio()
    parser = build_parser()
    args = parser.parse_args(argv)
    return int(args.func(args))


if __name__ == "__main__":
    sys.exit(main())
