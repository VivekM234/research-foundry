"""Unit and compilation tests for Research Foundry."""

from __future__ import annotations

import json
import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parent.parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from research_foundry.connectors.openalex import reconstruct_abstract
from research_foundry.models import DatasetRecord, GapCandidate, PaperRecord
from research_foundry.paper.bibtex import build_verified_bibliography, escape_latex, verify_citations
from research_foundry.paper.compiler import compile_paper, find_tectonic
from research_foundry.paper.composer import compose_conference_paper
from research_foundry.registry import ProjectRegistry
from research_foundry.scientific.landscape_analyzer import analyze_landscape, synthesize_niche_gaps
from research_foundry.scientific.methodology_architect import (
    build_methodology_spec,
    render_methodology_markdown,
    write_experiment_scaffold,
)
from research_foundry.scientific.novelty_critic import audit_gap_candidate
from research_foundry.scientific.paper_dissector import dissect_seed_paper


def test_reconstruct_abstract() -> None:
    inv = {"Robust": [0], "models": [1], "fail": [2], "under": [3], "shift.": [4]}
    assert reconstruct_abstract(inv) == "Robust models fail under shift."


def test_bibtex_escape_and_verify() -> None:
    escaped = escape_latex("100% accuracy & R_2 #1")
    assert r"\%" in escaped and r"\&" in escaped and r"\_" in escaped

    papers = [
        {
            "title": "Conformal Uncertainty Under Temporal EHR Shift",
            "authors": ["Alice Smith", "Bob Jones"],
            "year": 2024,
            "venue": "NeurIPS",
            "doi": "10.1000/test1",
            "url": "https://doi.org/10.1000/test1",
        },
        {
            "title": "Conformal Uncertainty Under Temporal EHR Shift",  # duplicate title
            "authors": ["Alice Smith"],
            "year": 2024,
        },
    ]
    bib_text, annotated = build_verified_bibliography(papers)
    assert len(annotated) == 1
    key = annotated[0]["assigned_cite_key"]
    ok_res = verify_citations(rf"Prior work~\citep{{{key}}} fails.", bib_text)
    assert ok_res["ok"] is True

    bad_res = verify_citations(r"Hallucinated~\cite{fake2099paper}.", bib_text)
    assert bad_res["ok"] is False
    assert "fake2099paper" in bad_res["missing_keys"]


def test_novelty_critic_flags_weak_design() -> None:
    weak = GapCandidate(
        gap_id="G1",
        title="Simply combining transformer with standard dataset",
        gap_class="ASSUMPTION_VIOLATION",
        niche="ai_ml",
        problem_statement="Testing on a single dataset with no ablation.",
        hypothesis="It helps.",
        null_hypothesis="",
        why_existing_methods_fail="Unknown",
        supporting_papers=[],
        recommended_datasets=[],
        baselines_to_beat=["MLP"],
    )
    audit = audit_gap_candidate(weak)
    assert audit["passed"] is False
    assert len(audit["findings"]) >= 3


def test_landscape_registry_dedup_and_scaffold(tmp_path: Path) -> None:
    papers = [
        PaperRecord(
            uid="p1",
            title="Federated Graph Learning Under Hospital Shift",
            authors=["Jane Doe"],
            year=2025,
            venue="ICML",
            doi="10.1000/fg1",
            abstract="We assume stationary client distributions. Limitations include cross-site batch shift.",
            citation_count=42,
            concepts=["Federated Learning", "Graph Neural Network"],
            methods_detected=["federated learning", "graph neural network"],
            datasets_detected=["mimic-iv"],
            limitations_extracted=["Limitations include cross-site batch shift."],
        ),
        PaperRecord(
            uid="p2",
            title="Conformal Risk Control for Clinical Prediction",
            authors=["John Roe"],
            year=2024,
            venue="Nature Methods",
            doi="10.1000/cr2",
            abstract="Evaluated on single-hospital cohort only.",
            citation_count=25,
            concepts=["Conformal Prediction", "Clinical EHR"],
            methods_detected=["conformal prediction"],
            datasets_detected=["eicu"],
        ),
    ]
    datasets = [
        DatasetRecord(
            uid="hf:test",
            name="Open Clinical Benchmark",
            source="huggingface",
            tier="big_open",
            access_model="api_free",
            url="https://huggingface.co/datasets/test",
            relevance_score=0.9,
        ),
        DatasetRecord(
            uid="geo:GSE1",
            name="GSE1 Multi-Site Cohort",
            source="ncbi_geo",
            tier="niche_open",
            access_model="api_free",
            url="https://www.ncbi.nlm.nih.gov/geo/query/acc.cgi?acc=GSE1",
            relevance_score=0.85,
        ),
        DatasetRecord(
            uid="catalog:physionet_mimic_iv",
            name="PhysioNet MIMIC-IV",
            source="curated_registry",
            tier="request_access",
            access_model="credentialed_dua",
            url="https://physionet.org/content/mimiciv/",
            request_procedure="CITI + DUA",
            typical_approval_time="3-10 days",
            open_proxy_alternative="MIMIC-IV Demo",
            relevance_score=0.88,
        ),
    ]

    reg = ProjectRegistry(root=tmp_path / "projects")
    landscape = analyze_landscape(papers, niche="bio_compbio")
    gaps1 = synthesize_niche_gaps("clinical shift", papers, datasets, landscape, niche="bio_compbio")
    assert len(gaps1) == 5

    top_gap = gaps1[0]
    slug, proj_dir = reg.create_project_dir("bio_compbio", top_gap.title)
    reg.register_project({"slug": slug, "niche": "bio_compbio", "title": top_gap.title, "gap_signature": top_gap.signature})

    # Re-running with registry signatures penalizes the already-generated gap
    gaps2 = synthesize_niche_gaps(
        "clinical shift",
        papers,
        datasets,
        landscape,
        niche="bio_compbio",
        existing_signatures=reg.existing_signatures("bio_compbio"),
    )
    assert gaps2[0].signature != top_gap.signature

    spec = build_methodology_spec(slug, top_gap, venue="neurips", compute_horizon="7-14 days")
    md_text = render_methodology_markdown(spec)
    assert len(md_text.splitlines()) > 120
    assert "PHASE-0" in md_text and "PHASE-5" in md_text

    paths = write_experiment_scaffold(proj_dir, spec)
    assert Path(paths["methodology_md"]).exists()
    assert Path(paths["stats_eval"]).exists()

    # Verify stats_eval module works cleanly on observed sample metrics
    metrics_file = proj_dir / "results" / "metrics.json"
    metrics_file.write_text(
        json.dumps(
            {
                "mode": "observed",
                "primary_metric": "AUROC",
                "proposed_method": "Ours",
                "seed_scores": {
                    "Baseline-A": [0.78, 0.77, 0.79, 0.78, 0.77],
                    "Ours": [0.85, 0.86, 0.84, 0.85, 0.86],
                },
            }
        ),
        encoding="utf-8",
    )
    sys.path.insert(0, str(proj_dir / "experiments"))
    import stats_eval  # type: ignore

    summary = stats_eval.summarize_results(metrics_file)
    (proj_dir / "results" / "statistical_summary.json").write_text(json.dumps(summary, indent=2), encoding="utf-8")
    with pytest.raises(AssertionError):
        stats_eval.assert_disjoint_groups(["P1", "P2"], ["P3"], ["P2"])

    paper_info = compose_conference_paper(proj_dir, venue="neurips")
    assert paper_info["mode"] == "post_execution_full_paper"

    if find_tectonic():
        comp = compile_paper(proj_dir)
        assert comp["ok"] is True, f"Tectonic failed: {comp}"
        assert comp["page_count"] >= 2


def test_seed_paper_dissection() -> None:
    seed = PaperRecord(
        uid="seed1",
        title="Adaptive Conformal Inference Under Distribution Shift",
        authors=["Isaac Gibbs", "Emmanuel Candes"],
        year=2021,
        venue="NeurIPS",
        doi="10.48550/arXiv.2106.00170",
        abstract="We assume exchangeable calibration windows locally and restrict evaluation to synthetic volatility series.",
        citation_count=400,
        methods_detected=["conformal prediction"],
        datasets_detected=["mimic-iv"],
    )
    citing = [
        PaperRecord(
            uid="c1",
            title="Online Adaptive Prediction Intervals",
            authors=["A. Researcher"],
            year=2023,
            venue="ICML",
            abstract="Improves step size selection on financial time series.",
        )
    ]
    ds = [
        DatasetRecord(
            uid="hf:ts",
            name="HF TimeSeries",
            source="huggingface",
            tier="big_open",
            access_model="api_free",
            url="https://huggingface.co/datasets/ts",
            relevance_score=0.9,
        ),
        DatasetRecord(
            uid="pn:phys",
            name="PhysioNet Demo",
            source="physionet",
            tier="niche_open",
            access_model="instant_download",
            url="https://physionet.org/",
            relevance_score=0.8,
        ),
    ]
    res = dissect_seed_paper(seed, citing, [], ds, niche="ai_ml")
    assert len(res["gaps"]) == 3
    assert len(res["extracted_assumptions"]) >= 1


def test_cli_project_resolution_and_placeholder_guard() -> None:
    from research_foundry.cli import _resolve_project_dir, main

    with pytest.raises(ValueError, match="Recent projects"):
        _resolve_project_dir("projects/<slug>", latest=False)

    rc = main(["draft-paper", "--project-dir", "projects/<slug>", "--venue", "acm"])
    assert rc == 2


def test_ui_build_argv_and_phase_executor(tmp_path: Path) -> None:
    import foundry_ui
    from research_foundry.phase_executor import run_project_phase

    # UI build_argv validation & exact flags
    with pytest.raises(ValueError):
        foundry_ui.build_argv({"action": "hunt-niche", "topic": "   "})

    draft_cmd = foundry_ui.build_argv({"action": "draft-paper", "project": "--latest", "venue": "ieee", "compile": True})
    assert "--latest" in draft_cmd and "--venue" in draft_cmd and "--compile" in draft_cmd

    phase_cmd = foundry_ui.build_argv({"action": "run-phase", "project": "--latest", "phase": 3})
    assert "run-phase" in phase_cmd and "--phase" in phase_cmd and "3" in phase_cmd

    # Full 6-phase executor on temporary project
    gap = GapCandidate(
        gap_id="GAP-T",
        title="Test Invariance Under Shift",
        gap_class="ASSUMPTION_VIOLATION",
        niche="ai_ml",
        problem_statement="Test problem statement for phase executor.",
        hypothesis="Invariant method reduces OOD error.",
        null_hypothesis="No difference.",
        why_existing_methods_fail="Static assumptions.",
        supporting_papers=[],
        recommended_datasets=[],
        baselines_to_beat=["Baseline A", "Baseline B", "Baseline C"],
    )
    reg = ProjectRegistry(root=tmp_path / "projects")
    slug, proj_dir = reg.create_project_dir("ai_ml", gap.title)
    spec = build_methodology_spec(slug, gap, venue="neurips")
    write_experiment_scaffold(proj_dir, spec)
    (proj_dir / "datasets" / "datasets.json").write_text(json.dumps({"datasets": []}), encoding="utf-8")

    for p in range(6):
        res = run_project_phase(proj_dir, p, seeds=[11, 23, 37])
        assert res["phase_id"] == f"PHASE-{p}"

    assert (proj_dir / "datasets" / "splits" / "split_audit.json").exists()
    assert (proj_dir / "results" / "phase3_stress_ood.json").exists()
    summary = json.loads((proj_dir / "results" / "statistical_summary.json").read_text(encoding="utf-8"))
    assert summary["mode"] == "benchmark_proxy_smoke"
    assert len(summary["comparisons"]) == 3


# ---------------------------------------------------------------------------
# Regression tests for the pipeline/UI audit
# ---------------------------------------------------------------------------


def _write_metrics(path: Path, n_seeds: int) -> None:
    base = [0.70 + 0.005 * i for i in range(n_seeds)]
    path.write_text(
        json.dumps(
            {
                "mode": "benchmark_proxy_smoke",
                "primary_metric": "AUROC",
                "proposed_method": "Ours",
                "seed_scores": {"Base": base, "Ours": [v + 0.08 for v in base]},
            }
        ),
        encoding="utf-8",
    )


def test_stats_five_seeds_cannot_be_significant_ten_can(tmp_path: Path) -> None:
    from research_foundry import stats_core

    assert stats_core.min_achievable_wilcoxon_p(5) == pytest.approx(0.0625)
    assert stats_core.min_achievable_wilcoxon_p(10) < 0.01

    five = tmp_path / "m5.json"
    _write_metrics(five, 5)
    s5 = stats_core.summarize_results(five)
    assert s5["underpowered"] is True and s5["warnings"]
    assert not any(r["significant_holm"] for r in s5["comparisons"])  # perfect win, still unreachable

    ten = tmp_path / "m10.json"
    _write_metrics(ten, 10)
    s10 = stats_core.summarize_results(ten)
    assert s10["underpowered"] is False
    base_row = next(r for r in s10["comparisons"] if r["method"] == "Base")
    assert base_row["significant_holm"] is True and base_row["mean_diff_vs_proposed"] == pytest.approx(0.08)


def test_scaffolded_stats_eval_is_the_canonical_module(tmp_path: Path) -> None:
    gap = GapCandidate(
        gap_id="G", title="Canonical stats copy", gap_class="ASSUMPTION_VIOLATION", niche="ai_ml",
        problem_statement="p", hypothesis="h", null_hypothesis="n", why_existing_methods_fail="w",
        supporting_papers=[], recommended_datasets=[], baselines_to_beat=["A", "B", "C"],
    )
    reg = ProjectRegistry(root=tmp_path / "projects")
    slug, proj_dir = reg.create_project_dir("ai_ml", gap.title)
    write_experiment_scaffold(proj_dir, build_methodology_spec(slug, gap, venue="neurips"))
    canon = (ROOT / "research_foundry" / "stats_core.py").read_text(encoding="utf-8")
    assert (proj_dir / "experiments" / "stats_eval.py").read_text(encoding="utf-8") == canon
    spec = json.loads((proj_dir / "methodology" / "methodology_spec.json").read_text(encoding="utf-8"))
    assert len(spec["statistical_plan"]["random_seeds"]) >= 10


def _scaffold_project(tmp_path: Path) -> Path:
    gap = GapCandidate(
        gap_id="G", title="Executor audit", gap_class="ASSUMPTION_VIOLATION", niche="ai_ml",
        problem_statement="p", hypothesis="h", null_hypothesis="n", why_existing_methods_fail="w",
        supporting_papers=[], recommended_datasets=[], baselines_to_beat=["A", "B", "C"],
    )
    reg = ProjectRegistry(root=tmp_path / "projects")
    slug, proj_dir = reg.create_project_dir("ai_ml", gap.title)
    write_experiment_scaffold(proj_dir, build_methodology_spec(slug, gap, venue="neurips"))
    (proj_dir / "datasets" / "datasets.json").write_text(json.dumps({"datasets": []}), encoding="utf-8")
    return proj_dir


def test_phase_executor_validation_stale_results_and_provenance(tmp_path: Path) -> None:
    from research_foundry.phase_executor import run_project_phase

    proj_dir = _scaffold_project(tmp_path)
    for bad in (-1, 6, 99):
        with pytest.raises(ValueError):
            run_project_phase(proj_dir, bad)

    # Phase 5 must refuse to aggregate stale Phase 1/2 outputs from a different seed set.
    run_project_phase(proj_dir, 1, seeds=[11, 23, 37])
    run_project_phase(proj_dir, 2, seeds=[11, 23, 37])
    res = run_project_phase(proj_dir, 5)  # default seeds (>= 10)
    summary = res["statistical_summary"]
    assert summary["n_seeds"] >= 10 and summary["underpowered"] is False
    metrics = json.loads((proj_dir / "results" / "metrics.json").read_text(encoding="utf-8"))
    assert metrics["data_source"] == "synthetic_grouped_shift_proxy" and metrics["caveats"]
    assert all(len(v) == summary["n_seeds"] for v in metrics["seed_scores"].values())
    # Negative control must collapse toward chance, proving the split does not leak.
    p4 = run_project_phase(proj_dir, 4)["ablations"]["ABL-05 Negative Control"]
    assert 0.35 < sum(p4) / len(p4) < 0.65


def test_stats_eval_modules_do_not_collide_across_projects(tmp_path: Path) -> None:
    """Phase 5 used `import stats_eval`, which Python caches: a second project silently reused the first one's copy."""
    from research_foundry.phase_executor import run_project_phase

    a = _scaffold_project(tmp_path / "a")
    b = _scaffold_project(tmp_path / "b")
    (b / "experiments" / "stats_eval.py").write_text("raise RuntimeError('project-local copy must not be imported')", encoding="utf-8")
    run_project_phase(a, 5, seeds=[11, 23, 37, 53, 71, 83])
    run_project_phase(b, 5, seeds=[11, 23, 37, 53, 71, 83])  # would raise if the project-local file were imported
    assert (b / "results" / "statistical_summary.json").exists()


def test_bibtex_normalizes_unicode_punctuation() -> None:
    from research_foundry.paper.bibtex import clean_bib_field, escape_latex

    assert clean_bib_field("Sang‐Wook Kang") == "Sang-Wook Kang"
    assert escape_latex("a–b “quoted”") == "a--b ``quoted''"


def test_cli_survives_non_ascii_output_on_cp1252_pipes() -> None:
    """The UI launches the CLI through a pipe; Windows defaults that to cp1252, which crashed on U+2010."""
    import subprocess

    code = "import sys; from research_foundry.cli import _force_utf8_stdio; _force_utf8_stdio(); print('Sang\\u2010Wook')"
    env = {**__import__('os').environ, "PYTHONIOENCODING": "cp1252", "PYTHONUTF8": "0"}
    proc = subprocess.run([sys.executable, "-c", code], cwd=ROOT, env=env, capture_output=True)
    assert proc.returncode == 0, proc.stderr.decode(errors="replace")


@pytest.fixture()
def live_server():
    import threading
    import foundry_ui

    srv = foundry_ui.ReusableThreadingHTTPServer(("127.0.0.1", 0), foundry_ui.FoundryHandler)
    t = threading.Thread(target=srv.serve_forever, daemon=True)
    t.start()
    yield srv.server_address[1]
    srv.shutdown()


def _http(port: int, method: str, path: str, body: bytes | None = None, headers: dict[str, str] | None = None) -> tuple[int, dict]:
    import http.client

    conn = http.client.HTTPConnection("127.0.0.1", port, timeout=10)
    conn.request(method, path, body=body, headers=headers or {})
    resp = conn.getresponse()
    raw = resp.read()
    conn.close()
    try:
        return resp.status, json.loads(raw)
    except Exception:
        return resp.status, {}


def test_ui_server_rejects_cross_site_and_bad_requests(live_server: int) -> None:
    port = live_server
    json_h = {"Content-Type": "application/json"}
    ok_body = json.dumps({"action": "check-env"}).encode()

    assert _http(port, "GET", "/api/config")[0] == 200
    assert _http(port, "GET", "/api/projects", headers={"Host": "evil.example.com"})[0] == 403  # DNS rebinding
    assert _http(port, "POST", "/api/run", ok_body, {**json_h, "Origin": "https://evil.example.com"})[0] == 403
    assert _http(port, "POST", "/api/run", ok_body, {"Content-Type": "text/plain"})[0] == 415
    assert _http(port, "POST", "/api/run", b"{not json", json_h)[0] == 400
    assert _http(port, "POST", "/api/run", b'{"action":"rm -rf"}', json_h)[0] == 400
    code, body = _http(port, "POST", "/api/run", json.dumps({"action": "hunt-niche", "topic": "x", "venue": "nature_mi"}).encode(), json_h)
    assert code == 400 and "venue" in body["error"]
    assert _http(port, "GET", "/api/file?slug=..&path=foundry_ui.py")[0] == 403


def test_ui_config_matches_backend_config() -> None:
    import foundry_ui
    from research_foundry.config_loader import get_niche_profile, get_venue_profile

    cfg = foundry_ui.get_config()
    assert {n["value"] for n in cfg["niches"]} == {"ai_ml", "bio_compbio", "systems_sec_robotics", "general_stem"}
    for v in cfg["venues"]:
        assert get_venue_profile(v["value"])["id"] == v["value"]  # no silent remapping to another venue
    for n in cfg["niches"]:
        assert get_niche_profile(n["value"])["id"] == n["value"]


def test_job_slot_is_claimed_atomically() -> None:
    import foundry_ui

    with foundry_ui.JOB_LOCK:
        foundry_ui.JOB_STATE["running"] = True
    try:
        assert foundry_ui.run_command_async([sys.executable, "-c", "pass"], "noop") is False
    finally:
        with foundry_ui.JOB_LOCK:
            foundry_ui.JOB_STATE["running"] = False


def test_run_store_and_skip_completed_cache(tmp_path: Path) -> None:
    import foundry_ui
    from research_foundry import cli
    from research_foundry.phase_executor import run_project_phase
    from research_foundry.run_store import (
        ensure_project_plan_md,
        list_project_artifacts,
        load_plan_state,
        load_run_history,
        record_run,
        save_plan_state,
    )

    proj_dir = _scaffold_project(tmp_path)
    plan_file = ensure_project_plan_md(proj_dir)
    assert plan_file.exists() and "Stage 1" in plan_file.read_text(encoding="utf-8")

    save_plan_state(proj_dir, ["stage1_review_gap"], "Cohort DUA sent")
    state = load_plan_state(proj_dir)
    assert state["completed_tasks"] == ["stage1_review_gap"] and state["notes"] == "Cohort DUA sent"

    run_project_phase(proj_dir, 0)
    cached = cli._phase_already_cached(proj_dir, 0)
    assert cached is not None and cached["status"] == "completed"
    assert cli._phase_already_cached(proj_dir, 1) is None

    entry = record_run(proj_dir, "run-phase", ok=True, summary={"phase": 0}, raw_log='{"ok": true}')
    hist = load_run_history(proj_dir)
    assert hist[0]["id"] == entry["id"] and hist[0]["log_file"].startswith("results/logs/")
    assert any(a["path"] == "PROJECT_PLAN.md" for a in list_project_artifacts(proj_dir))

    argv_cached = foundry_ui.build_argv({"action": "run-all", "project": "--latest"})
    argv_force = foundry_ui.build_argv({"action": "run-all", "project": "--latest", "skip_completed": False})
    assert "--skip-completed" in argv_cached
    assert "--skip-completed" not in argv_force


def test_ui_plan_endpoint_validation(live_server: int) -> None:
    port = live_server
    json_h = {"Content-Type": "application/json"}
    assert _http(port, "POST", "/api/plan", b"{}", {**json_h, "Origin": "https://evil.example.com"})[0] == 403
    assert _http(port, "POST", "/api/plan", b"{}", {"Content-Type": "text/plain"})[0] == 415
    assert _http(port, "POST", "/api/plan", b'{"project":".."}', json_h)[0] == 400

