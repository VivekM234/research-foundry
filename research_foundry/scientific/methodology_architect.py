"""Multi-page, agent-executable Methodology Architect and Python experiment scaffold generator."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

from research_foundry.config_loader import get_niche_profile, get_venue_profile
from research_foundry.models import GapCandidate, MethodologyPhase, MethodologySpec
from research_foundry.scientific.novelty_critic import audit_methodology


def build_methodology_spec(
    project_slug: str,
    gap: GapCandidate,
    *,
    venue: str | None = None,
    compute_horizon: str = "7-14 days",
    seed_paper: dict[str, Any] | None = None,
) -> MethodologySpec:
    """Build a rigorous, multi-day/week executable MethodologySpec for a selected GapCandidate."""
    niche_profile = get_niche_profile(gap.niche)
    venue_profile = get_venue_profile(venue or niche_profile["default_venue"])

    formal_model = _build_formal_model(gap, niche_profile, seed_paper)
    data_plan = _build_data_governance_plan(gap, niche_profile)
    baselines = _build_baseline_matrix(gap, niche_profile, seed_paper)
    ablations = _build_ablation_matrix(gap, niche_profile)
    stats_plan = _build_statistical_plan(niche_profile)
    phases = _build_phases(gap, niche_profile, data_plan, baselines, ablations, compute_horizon, seed_paper)
    risks = _build_risk_matrix(niche_profile, data_plan)

    spec = MethodologySpec(
        project_slug=project_slug,
        title=gap.title,
        niche=niche_profile["id"],
        venue=venue_profile["id"],
        compute_horizon=compute_horizon,
        gap=gap.to_dict(),
        seed_paper=seed_paper,
        formal_model=formal_model,
        data_governance_plan=data_plan,
        baseline_matrix=baselines,
        ablation_matrix=ablations,
        statistical_plan=stats_plan,
        phases=phases,
        risks_and_controls=risks,
    )
    spec.novelty_audit = audit_methodology(spec)
    return spec


def _build_formal_model(
    gap: GapCandidate,
    niche_profile: dict[str, Any],
    seed_paper: dict[str, Any] | None,
) -> dict[str, Any]:
    nid = niche_profile["id"]
    if nid == "bio_compbio":
        notation = [
            {"symbol": "x_i \\in \\mathbb{R}^d", "meaning": "Input clinical/omics/molecular representation for subject or sample i"},
            {"symbol": "g_i \\in \\mathcal{G}", "meaning": "Grouping key (patient ID, clinical site, sequence homology cluster) enforcing zero split leakage"},
            {"symbol": "c_i \\in \\mathcal{C}", "meaning": "Measured nuisance/batch/demographic confounders (site, age, assay batch)"},
            {"symbol": "y_i \\in \\mathcal{Y}", "meaning": "Primary biological or clinical endpoint label"},
            {"symbol": "\\mathcal{L}_{\\text{task}} + \\lambda_{\\text{inv}}\\mathcal{L}_{\\text{inv}} + \\lambda_{\\text{cal}}\\mathcal{L}_{\\text{cal}}", "meaning": "Joint risk, cross-cohort invariance, and calibration objective"},
        ]
        objective = (
            "\\min_{\\theta, \\phi} \\; \\max_{e \\in \\mathcal{E}_{\\text{train}}} "
            "\\mathbb{E}_{(x,y,c)\\sim P_e}[\\ell(f_\\theta(z_\\phi(x)), y)] "
            "+ \\lambda_{\\text{inv}} \\,\\mathcal{I}(z_\\phi(X); C \\mid Y) "
            "+ \\lambda_{\\text{cal}} \\,\\text{ECE}_{\\alpha}(f_\\theta)"
        )
    elif nid == "systems_sec_robotics":
        notation = [
            {"symbol": "\\tau = (s_t, a_t)_{t=0}^T", "meaning": "System execution trace, control trajectory, or adversarial interaction episode"},
            {"symbol": "\\mathcal{A}(\\epsilon, B)", "meaning": "Adaptive adversary or fault-injection budget bounded by perturbation radius $\\epsilon$ and cost $B$"},
            {"symbol": "L_{p99}(\\theta)", "meaning": "99th-percentile tail latency or recovery settling time under contention"},
            {"symbol": "R_{\\text{rob}}(\\theta)", "meaning": "Worst-case adversarial/fault risk over adaptive perturbations $\\delta \\in \\mathcal{A}$"},
            {"symbol": "\\mathcal{J}(\\theta)", "meaning": "Lagrangian tradeoff between worst-case safety/accuracy and tail resource overhead"},
        ]
        objective = (
            "\\min_{\\theta} \\; \\mathbb{E}_{\\tau \\sim \\mathcal{D}} \\left[ "
            "\\max_{\\delta \\in \\mathcal{A}(\\epsilon, B)} \\ell(f_\\theta(\\tau \\oplus \\delta), y_\\tau) \\right] "
            "+ \\lambda_{\\text{lat}} \\max(0, L_{p99}(\\theta) - \\tau_{\\max}) "
            "+ \\lambda_{\\text{mem}} \\,\\text{Overhead}(\\theta)"
        )
    else:
        notation = [
            {"symbol": "(x_i, y_i) \\sim P_e", "meaning": "Input-target pair sampled from environment/regime $e \\in \\mathcal{E}$"},
            {"symbol": "z_i = g_\\phi(x_i)", "meaning": "Deconfounded structural latent representation capturing causal/invariant features"},
            {"symbol": "u_i = h_\\psi(z_i)", "meaning": "Predictive uncertainty & conformal nonconformity score"},
            {"symbol": "\\mathcal{E}_{\\text{test}} \\cap \\mathcal{E}_{\\text{train}} = \\emptyset", "meaning": "Disjoint external/OOD validation regimes (unseen shifts, sites, or parameters)"},
            {"symbol": "\\mathcal{C}_{1-\\alpha}(x)", "meaning": "Distribution-free finite-sample prediction set with target coverage $1 - \\alpha$"},
        ]
        objective = (
            "\\min_{\\theta, \\phi, \\psi} \\; \\mathbb{E}_{e \\in \\mathcal{E}_{\\text{train}}} "
            "[\\mathcal{L}_{\\text{task}}(f_\\theta(g_\\phi(x)), y)] "
            "+ \\lambda_{\\text{inv}} \\,\\mathcal{D}_{\\text{inv}}(\\{P_e(g_\\phi(X)|Y)\\}) "
            "+ \\lambda_{\\text{risk}} \\,\\mathcal{L}_{\\text{cal}}(h_\\psi(g_\\phi(x)), y)"
        )

    seed_note = (
        f"Directly anchors and generalizes the formulation of seed paper '{seed_paper.get('title', '')}'."
        if seed_paper
        else f"Directly addresses gap archetype {gap.gap_class} without naive backbone concatenation."
    )
    return {
        "summary": gap.proposed_method_concept,
        "seed_anchoring": seed_note,
        "objective_latex": objective,
        "notation": notation,
        "pseudocode": [
            "Input: Big-open pretraining corpus D_open, niche/external corpus D_niche, grouped split map G, seeds S={1..5}.",
            "Step 1 (Leakage Gate): Verify hash(G_train) disjoint from hash(G_val) and hash(G_test); abort if non-empty.",
            "Step 2 (Representation Anchor): Train deconfounded encoder g_phi + task head f_theta under regime-invariance penalty.",
            "Step 3 (Adaptive Calibration): Fit finite-sample conformal/temperature calibrator h_psi on held-out calibration split.",
            "Step 4 (Stress & Perturbation Sweep): Evaluate across shift intensity alpha in [0.0, 0.25, 0.5, 0.75, 1.0] and missingness/adversarial budget.",
            "Step 5 (Statistical Audit): Compute 10-seed mean, stratified bootstrap 95% CI, paired Wilcoxon p-value vs compute-matched baselines, and Holm-Bonferroni correction.",
        ],
    }


def _build_data_governance_plan(gap: GapCandidate, niche_profile: dict[str, Any]) -> dict[str, Any]:
    datasets = gap.recommended_datasets or []
    open_ds = [d for d in datasets if d.get("tier") in ("big_open", "niche_open")]
    req_ds = [d for d in datasets if d.get("tier") == "request_access"]

    dua_workflow = []
    for d in req_ds:
        dua_workflow.append(
            {
                "dataset": d.get("name"),
                "url": d.get("url"),
                "access_model": d.get("access_model"),
                "procedure": d.get("request_procedure"),
                "approval_time": d.get("typical_approval_time"),
                "open_proxy": d.get("open_proxy_alternative") or "Open-tier pilot cohort for Phases 0-2 verification.",
            }
        )

    return {
        "datasets_selected": datasets,
        "open_dataset_count": len(open_ds),
        "request_access_count": len(req_ds),
        "dua_and_request_protocol": dua_workflow,
        "leakage_guards": [
            "Group-aware train/val/test partitioning by patient/entity/site/cluster/temporal boundary (never uniform random row split).",
            "Automated pre-run SHA-256 fingerprint intersection check asserting zero entity/sequence overlap across splits.",
            "Fit all scalers, imputers, PCA/batch-correction transforms, and conformal thresholds strictly on training/calibration folds only.",
            "Mandatory negative-control label/confounder permutation test verifying model drops to chance when true signal is permuted.",
        ],
        "niche_rigor_rules": niche_profile["rigor_requirements"],
    }


def _build_baseline_matrix(
    gap: GapCandidate,
    niche_profile: dict[str, Any],
    seed_paper: dict[str, Any] | None,
) -> list[dict[str, Any]]:
    matrix: list[dict[str, Any]] = []
    for idx, b in enumerate(gap.baselines_to_beat, start=1):
        role = (
            "Primary Literature Anchor"
            if idx == 1
            else ("Compute-Matched SOTA Competitor" if idx == 2 else "Mechanism/Calibration Baseline")
        )
        matrix.append(
            {
                "baseline_id": f"BASE-{idx:02d}",
                "name": b,
                "role": role,
                "tuning_parity": "Identical HPO budget (max 20 Optuna/grid trials on validation split only)",
                "seed_policy": "Evaluated over identical 5 random seeds as proposed method",
            }
        )
    if seed_paper and not any("seed" in m["name"].lower() for m in matrix):
        matrix.insert(
            0,
            {
                "baseline_id": "BASE-00",
                "name": f"Verbatim Seed Reproduction: {seed_paper.get('title', '')[:70]}",
                "role": "Seed Fidelity Baseline",
                "tuning_parity": "Exact published hyperparameters first, then compute-matched retuning",
                "seed_policy": "10 seeds (>= 6 required for a paired Wilcoxon test to be able to reach p < 0.05)",
            },
        )
    return matrix


def _build_ablation_matrix(gap: GapCandidate, niche_profile: dict[str, Any]) -> list[dict[str, Any]]:
    return [
        {
            "ablation_id": "ABL-01",
            "variant": "Full Proposed Method",
            "removed_or_altered": "None (reference configuration)",
            "hypothesis_tested": "Full joint mechanism achieves target primary + calibration + OOD gains",
        },
        {
            "ablation_id": "ABL-02",
            "variant": "w/o Structural Invariance Penalty (lambda_inv = 0)",
            "removed_or_altered": "Removes deconfounding / environment invariance regularizer",
            "hypothesis_tested": "Isolates causal invariance contribution vs raw backbone capacity under OOD/cross-cohort shift",
        },
        {
            "ablation_id": "ABL-03",
            "variant": "w/o Uncertainty / Conformal Calibration Head",
            "removed_or_altered": "Replaces calibrated uncertainty wrapper with uncalibrated point logits",
            "hypothesis_tested": "Quantifies ECE, Brier, and decision-curve utility gains",
        },
        {
            "ablation_id": "ABL-04",
            "variant": "w/o Niche External/Multi-Tier Training Data (Big-Open Only)",
            "removed_or_altered": "Restricts training strictly to big-open corpus",
            "hypothesis_tested": "Measures marginal value of niche/request-access domain grounding",
        },
        {
            "ablation_id": "ABL-05",
            "variant": "Negative Control (Permuted Primary Targets / Confounder-Only)",
            "removed_or_altered": "Retains confounder covariates while permuting true signal",
            "hypothesis_tested": "Falsifies shortcut learning or split leakage (must collapse near random baseline)",
        },
    ]


def _build_statistical_plan(niche_profile: dict[str, Any]) -> dict[str, Any]:
    return {
        "random_seeds": [11, 23, 37, 53, 71, 83, 97, 101, 113, 127],
        "confidence_interval_method": "Stratified non-parametric bootstrap (B = 2,000 resamples, 95% two-sided CI)",
        "hypothesis_tests": [
            "Two-sided paired Wilcoxon signed-rank test across paired folds/seeds (proposed vs strongest baseline)",
            "Holm-Bonferroni step-down correction across all pairwise baseline & dataset comparisons (family-wise alpha = 0.05)",
            "Effect size reporting: Cliff's delta + relative error reduction (%) alongside raw p-values",
        ],
        "primary_and_secondary_metrics": niche_profile["core_metrics"],
        "failure_and_null_result_protocol": (
            "If null hypothesis H0 is not rejected (corrected p >= 0.05) on external/niche regimes, report exact failure "
            "regimes, diagnostic error buckets, and boundary conditions transparently rather than cherry-picking subsets."
        ),
    }


def _short(text: str, limit: int = 50) -> str:
    s = str(text or "").strip()
    if len(s) <= limit:
        return s
    cut = s[:limit].rsplit(" ", 1)[0].rstrip(",;:")
    return (cut or s[:limit]) + "..."


def _build_phases(
    gap: GapCandidate,
    niche_profile: dict[str, Any],
    data_plan: dict[str, Any],
    baselines: list[dict[str, Any]],
    ablations: list[dict[str, Any]],
    compute_horizon: str,
    seed_paper: dict[str, Any] | None,
) -> list[MethodologyPhase]:
    ds_names = ", ".join(_short(d.get("name", ""), 50) for d in (gap.recommended_datasets or [])[:3]) or "selected datasets"
    return [
        MethodologyPhase(
            phase_id="PHASE-0",
            name="Data Acquisition, DUA Submission & Leakage-Proof Ingestion",
            duration_estimate="Days 1-2 (plus async DUA approval if request-access datasets apply)",
            objective=(
                f"Download big-open & niche-open corpora ({ds_names}), submit any credentialed request-access DUA "
                f"applications in parallel using open proxies for immediate smoke tests, and pass deterministic leakage gates."
            ),
            prerequisites=["Clean Python 3.13 environment", "Disk budget verified", "Seed & niche config locked"],
            steps=[
                "Fetch open datasets via official APIs/scripts into `datasets/raw/` with SHA-256 manifest logging.",
                "If request-access datasets are included, initiate DUA/registration immediately and wire open proxy path so Phases 1-2 never block.",
                "Implement grouped/temporal/sequence-clustered split generator ensuring zero entity overlap across train/val/test.",
                "Run `python experiments/run_phase.py --phase 0` to verify split checksums, missingness statistics, and class/group balance.",
            ],
            commands_or_scripts=["python experiments/run_phase.py --phase 0 --project-dir ."],
            acceptance_gate="Zero entity overlap across splits (assert len(train_groups & test_groups) == 0) + manifest JSON written.",
            expected_artifacts=["datasets/manifest.json", "datasets/splits/split_audit.json"],
            failure_recovery="If primary request-access approval is pending, execute Phases 1-2 on documented open proxy cohort and log pending external transfer.",
        ),
        MethodologyPhase(
            phase_id="PHASE-1",
            name="Faithful Baseline & Seed Paper Reproduction",
            duration_estimate="Days 2-4",
            objective=(
                f"Implement and verify {', '.join(_short(b['name'], 48) for b in baselines[:3])} on identical grouped splits "
                f"and matched hyperparameter budgets across all 10 seeds."
            ),
            prerequisites=["PHASE-0 passed"],
            steps=[
                "Implement classical/domain baseline + SOTA/seed baseline inside `experiments/baselines/`.",
                "Verify seed baseline reproduces expected ballpark performance on in-distribution validation split.",
                "Log compute time (wall-clock, peak RAM/VRAM), point metrics, ECE calibration, and multi-seed variance.",
            ],
            commands_or_scripts=["python experiments/run_phase.py --phase 1 --seeds 11 23 37 53 71"],
            acceptance_gate="All baseline runs complete across 10 seeds with reproducible metrics JSON and zero NaN/diverged runs.",
            expected_artifacts=["results/phase1_baselines.json", "results/checkpoints/phase1/"],
            failure_recovery="Reduce batch size / enable gradient accumulation or mixed precision; tune LR on validation fold only.",
        ),
        MethodologyPhase(
            phase_id="PHASE-2",
            name="Core Proposed Method Implementation & Compute-Matched Tuning",
            duration_estimate="Days 4-7",
            objective=(
                f"Implement the proposed {gap.gap_class} architecture ({gap.proposed_method_concept[:100]}...) "
                f"with checkpoint/resume support and bounded HPO strictly matching baseline tuning budgets."
            ),
            prerequisites=["PHASE-1 passed"],
            steps=[
                "Implement modular structural encoder, invariance/deconfounding objective, and conformal calibration head.",
                "Execute bounded validation-only hyperparameter sweep (<=20 trials) for invariance and calibration weights.",
                "Train full 10-seed ensemble with periodic checkpoints so multi-day runs survive interruptions cleanly.",
            ],
            commands_or_scripts=["python experiments/run_phase.py --phase 2 --seeds 11 23 37 53 71"],
            acceptance_gate="Training converges deterministically; negative-control leakage probe collapses as expected; checkpoints verified.",
            expected_artifacts=["results/phase2_proposed.json", "results/checkpoints/phase2/"],
            failure_recovery="Inspect loss component magnitudes; apply gradient clipping and cosine warmup if invariance term destabilizes.",
        ),
        MethodologyPhase(
            phase_id="PHASE-3",
            name="Multi-Regime OOD, Niche Cohort & Adaptive Stress Sweeps",
            duration_estimate="Days 7-10",
            objective=(
                "Evaluate generalization across unseen niche datasets, external/request-access cohorts, and progressive "
                "perturbation / missing-modality / adaptive-adversary stress sweeps."
            ),
            prerequisites=["PHASE-2 passed"],
            steps=[
                "Run zero-shot and few-shot transfer evaluation on niche_open / request_access external cohorts.",
                "Execute stress intensity sweep alpha in {0.0, 0.25, 0.50, 0.75, 1.0} (distribution shift, noise, dropout, or adaptive attack).",
                "Profile Pareto frontier (task performance vs p99 latency / memory / FLOPs / sample size).",
            ],
            commands_or_scripts=["python experiments/run_phase.py --phase 3"],
            acceptance_gate="Full stress-curve & external-cohort JSON tables generated for all baselines and proposed method.",
            expected_artifacts=["results/phase3_stress_ood.json", "paper/figures/ood_stress_curve.csv"],
            failure_recovery="If external DUA access is still pending, execute leave-one-subset-out + synthetic structural shift and tag DUA pending.",
        ),
        MethodologyPhase(
            phase_id="PHASE-4",
            name="Component-Wise Ablation & Mechanistic Error Decomposition",
            duration_estimate="Days 10-12",
            objective=f"Execute all {len(ablations)} ablation variants and mechanistic diagnostics to prove causal attribution of gains.",
            prerequisites=["PHASE-3 passed"],
            steps=[
                "Run ABL-01 through ABL-05 across identical seeds and splits.",
                "Perform subgroup error decomposition (worst-decile failure buckets, calibration reliability bins).",
                "Verify negative-control ABL-05 does not retain spurious predictive accuracy.",
            ],
            commands_or_scripts=["python experiments/run_phase.py --phase 4"],
            acceptance_gate="Every architectural/loss component's marginal delta (with 95% CI) recorded cleanly.",
            expected_artifacts=["results/phase4_ablations.json", "paper/figures/ablation_table.csv"],
            failure_recovery="If any component yields neutral/negative delta, simplify architecture or document honest null effect.",
        ),
        MethodologyPhase(
            phase_id="PHASE-5",
            name="Statistical Significance, Artifact Packaging & Conference Paper Compilation",
            duration_estimate="Days 12-14",
            objective="Run Holm-Bonferroni & Wilcoxon statistical evaluation, synthesize publication tables/figures, draft paper, and compile PDF via Tectonic.",
            prerequisites=["PHASE-4 passed"],
            steps=[
                "Run `python experiments/stats_eval.py` to compute paired Wilcoxon p-values, Holm-Bonferroni adjusted q-values, Cliff's delta, and bootstrap CIs.",
                "Update `results/metrics.json` as the single source of truth for all paper numbers.",
                "Generate conference paper (`research_foundry draft-paper`) and compile to verified PDF via Tectonic.",
            ],
            commands_or_scripts=[
                "python experiments/stats_eval.py --results-dir results --out results/statistical_summary.json",
                "python -m research_foundry draft-paper --project-dir . --compile",
            ],
            acceptance_gate="Zero unresolved LaTeX citations, 100% metrics trace back to `results/statistical_summary.json`, and `paper/main.pdf` compiles cleanly.",
            expected_artifacts=["results/statistical_summary.json", "paper/main.tex", "paper/references.bib", "paper/main.pdf"],
            failure_recovery="Run `research_foundry compile --project-dir .` to inspect Tectonic diagnostics and citation linter.",
        ),
    ]


def _build_risk_matrix(niche_profile: dict[str, Any], data_plan: dict[str, Any]) -> list[dict[str, str]]:
    return [
        {
            "risk": "Implicit data or entity leakage inflates baseline/proposed scores",
            "severity": "Critical",
            "mitigation": "Enforce Phase-0 SHA-256 group overlap assertions and ABL-05 negative-control permutation probe.",
        },
        {
            "risk": "Request-access (DUA/IRB) dataset approval delays execution timeline",
            "severity": "High",
            "mitigation": "Dual-tier design: submit DUA in Phase 0 while developing/validating full pipeline on open proxy cohorts.",
        },
        {
            "risk": "Unfair hyperparameter tuning favoring proposed method over baselines",
            "severity": "High",
            "mitigation": "Lock identical max HPO trial count and validation-only selection criteria across all models.",
        },
        {
            "risk": "Null result where H0 cannot be rejected under strict OOD shift",
            "severity": "Medium",
            "mitigation": "Pre-registered failure analysis protocol converts negative results into rigorous boundary-characterization findings.",
        },
    ]


def render_methodology_markdown(spec: MethodologySpec) -> str:
    """Render a comprehensive, multi-page (8-15 page equivalent) Markdown methodology document."""
    gap = spec.gap
    fm = spec.formal_model
    dp = spec.data_governance_plan
    sp = spec.statistical_plan
    niche_profile = get_niche_profile(spec.niche)
    venue_profile = get_venue_profile(spec.venue)

    lines: list[str] = [
        f"# Full Research Methodology: {spec.title}",
        "",
        f"- **Project Slug**: `{spec.project_slug}`",
        f"- **STEM Niche**: {niche_profile['label']} (`{spec.niche}`)",
        f"- **Target Venue Format**: {venue_profile['name']} (`{spec.venue}`)",
        f"- **Gap Archetype**: `{gap.get('gap_class')}`",
        f"- **Estimated Compute & Execution Horizon**: {spec.compute_horizon}",
        f"- **Anti-Cliché Novelty Audit**: {'PASSED' if spec.novelty_audit.get('passed') else 'NEEDS REVIEW'} (Score: {spec.novelty_audit.get('audit_score')})",
        "",
        "---",
        "",
        "## 1. Executive Problem Statement & Falsifiable Hypotheses",
        "",
        "### 1.1 Empirical Gap Diagnosis",
        gap.get("problem_statement", ""),
        "",
        "### 1.2 Why Existing Approaches Fail",
        gap.get("why_existing_methods_fail", ""),
        "",
        "### 1.3 Seed Paper & Literature Grounding",
    ]
    if spec.seed_paper:
        lines.extend(
            [
                f"- **Primary Seed Paper**: {spec.seed_paper.get('title')} ({spec.seed_paper.get('year') or 'n.d.'}) — `{spec.seed_paper.get('doi') or spec.seed_paper.get('arxiv_id') or spec.seed_paper.get('url')}`",
                f"- **Anchoring Strategy**: {fm.get('seed_anchoring', '')}",
            ]
        )
    for ref in gap.get("supporting_papers", [])[:6]:
        lines.append(
            f"- `{ref.get('bibtex_key')}`: **{ref.get('title')}** ({ref.get('year') or 'n.d.'}, {ref.get('venue') or 'Preprint'}, citations={ref.get('citation_count', 0)}) — {ref.get('url') or ref.get('doi')}"
        )

    lines.extend(
        [
            "",
            "### 1.4 Pre-Registered Hypotheses",
            f"- **Primary Hypothesis ($H_1$)**: {gap.get('hypothesis')}",
            f"- **Null Hypothesis ($H_0$)**: {gap.get('null_hypothesis')}",
            "",
            "---",
            "",
            "## 2. Formal Mathematical Formulation & Algorithmic Architecture",
            "",
            "### 2.1 Core Methodological Concept",
            fm.get("summary", ""),
            "",
            "### 2.2 Optimization Objective",
            "$$",
            fm.get("objective_latex", ""),
            "$$",
            "",
            "### 2.3 Formal Symbol & Variable Glossary",
            "| Symbol | Definition & Role |",
            "| :--- | :--- |",
        ]
    )
    for row in fm.get("notation", []):
        lines.append(f"| `${row['symbol']}$` | {row['meaning']} |")

    lines.extend(["", "### 2.4 Algorithmic Execution Pseudocode", "```text"])
    lines.extend(fm.get("pseudocode", []))
    lines.extend(
        [
            "```",
            "",
            "---",
            "",
            "## 3. Embedded Scientific Integrity & Anti-Replication Audit",
            "",
            f"**Mitigation Mandate**: {gap.get('anti_replication_mitigation')}",
            "",
            "This methodology explicitly neutralizes the following domain-specific pitfalls:",
        ]
    )
    for cliche in niche_profile.get("common_methodology_cliches", []):
        lines.append(f"- **Avoided Pitfall**: {cliche}")

    lines.extend(
        [
            "",
            "---",
            "",
            "## 4. Multi-Tier Data Acquisition, Request-Access Governance & Leakage Controls",
            "",
            "### 4.1 Selected Big-Open, Niche-Open & Request-Access Corpora",
            "| Dataset / Repository | Tier | Access Model | Source | URL / Identifier |",
            "| :--- | :--- | :--- | :--- | :--- |",
        ]
    )
    for d in dp.get("datasets_selected", []):
        lines.append(
            f"| {d.get('name', '')[:60]} | `{d.get('tier')}` | `{d.get('access_model')}` | {d.get('source')} | {d.get('url')} |"
        )

    if dp.get("dua_and_request_protocol"):
        lines.extend(["", "### 4.2 Credentialed / Request-Access (DUA/IRB) Protocol & Open Proxies"])
        for dua in dp["dua_and_request_protocol"]:
            lines.extend(
                [
                    f"- **{dua['dataset']}** (`{dua['access_model']}` — {dua['approval_time']})",
                    f"  - Request Procedure: {dua['procedure']}",
                    f"  - Open Proxy for Unblocked Pilot (Phases 0–2): {dua['open_proxy']}",
                ]
            )

    lines.extend(["", "### 4.3 Mandatory Leakage Prevention & Splitting Guards"])
    for guard in dp.get("leakage_guards", []):
        lines.append(f"- {guard}")

    lines.extend(
        [
            "",
            "---",
            "",
            "## 5. Comparative Baseline Matrix (Compute & Tuning Parity)",
            "",
            "| ID | Baseline Method | Experimental Role | Tuning Parity | Seed Policy |",
            "| :--- | :--- | :--- | :--- | :--- |",
        ]
    )
    for b in spec.baseline_matrix:
        lines.append(f"| `{b['baseline_id']}` | {b['name']} | {b['role']} | {b['tuning_parity']} | {b['seed_policy']} |")

    lines.extend(
        [
            "",
            "---",
            "",
            "## 6. Multi-Day / Multi-Week Experimental Protocol (Phases 0–5)",
            "",
        ]
    )
    for ph in spec.phases:
        lines.extend(
            [
                f"### {ph.phase_id}: {ph.name} ({ph.duration_estimate})",
                f"- **Objective**: {ph.objective}",
                f"- **Prerequisites**: {', '.join(ph.prerequisites)}",
                "- **Detailed Steps**:",
            ]
        )
        for st in ph.steps:
            lines.append(f"  1. {st}")
        lines.append("- **Commands / Entrypoints**:")
        for cmd in ph.commands_or_scripts:
            lines.append(f"  - `{cmd}`")
        lines.extend(
            [
                f"- **Acceptance Gate**: {ph.acceptance_gate}",
                f"- **Expected Artifacts**: {', '.join(f'`{a}`' for a in ph.expected_artifacts)}",
                f"- **Failure Recovery**: {ph.failure_recovery}",
                "",
            ]
        )

    lines.extend(
        [
            "---",
            "",
            "## 7. Component-Wise Ablation & Mechanistic Attribution Matrix",
            "",
            "| Ablation ID | Variant | Component Removed / Modified | Scientific Hypothesis Tested |",
            "| :--- | :--- | :--- | :--- |",
        ]
    )
    for ab in spec.ablation_matrix:
        lines.append(f"| `{ab['ablation_id']}` | {ab['variant']} | {ab['removed_or_altered']} | {ab['hypothesis_tested']} |")

    lines.extend(
        [
            "",
            "---",
            "",
            "## 8. Pre-Registered Statistical Analysis Plan",
            "",
            f"- **Fixed Evaluation Seeds**: `{sp.get('random_seeds')}`",
            f"- **Confidence Intervals**: {sp.get('confidence_interval_method')}",
            "- **Primary & Secondary Evaluation Metrics**:",
        ]
    )
    for m in sp.get("primary_and_secondary_metrics", []):
        lines.append(f"  - {m}")
    lines.append("- **Inference & Multiple-Testing Correction**:")
    for ht in sp.get("hypothesis_tests", []):
        lines.append(f"  - {ht}")
    lines.extend(
        [
            f"- **Negative-Result & Boundary Protocol**: {sp.get('failure_and_null_result_protocol')}",
            "",
            "---",
            "",
            "## 9. Threats to Validity & Operational Risk Mitigation",
            "",
            "| Risk | Severity | Control / Mitigation |",
            "| :--- | :--- | :--- |",
        ]
    )
    for r in spec.risks_and_controls:
        lines.append(f"| {r['risk']} | {r['severity']} | {r['mitigation']} |")

    lines.extend(
        [
            "",
            "---",
            "",
            "## 10. Venue Reproducibility Checklist",
            "",
        ]
    )
    for item in venue_profile.get("checklist", []):
        lines.append(f"- [ ] {item}")
    lines.append("")
    return "\n".join(lines)


def write_experiment_scaffold(project_dir: Path, spec: MethodologySpec) -> dict[str, str]:
    """Create executable agent runbook, JSON execution plan, and Python experiment/stats scripts inside project_dir."""
    meth_dir = project_dir / "methodology"
    exp_dir = project_dir / "experiments"
    res_dir = project_dir / "results"
    meth_dir.mkdir(parents=True, exist_ok=True)
    exp_dir.mkdir(parents=True, exist_ok=True)
    (res_dir / "checkpoints").mkdir(parents=True, exist_ok=True)

    spec_path = meth_dir / "methodology_spec.json"
    spec_path.write_text(json.dumps(spec.to_dict(), indent=2, ensure_ascii=False), encoding="utf-8")

    md_path = meth_dir / "METHODOLOGY.md"
    md_path.write_text(render_methodology_markdown(spec), encoding="utf-8")

    plan = {
        "project_slug": spec.project_slug,
        "title": spec.title,
        "niche": spec.niche,
        "venue": spec.venue,
        "compute_horizon": spec.compute_horizon,
        "phases": [p.to_dict() for p in spec.phases],
    }
    plan_path = meth_dir / "execution_plan.json"
    plan_path.write_text(json.dumps(plan, indent=2, ensure_ascii=False), encoding="utf-8")

    runbook_lines = [
        f"# Agentic Execution Runbook: {spec.title}",
        "",
        "This runbook decomposes the methodology into deterministic phases that Antigravity or Claude Code can execute sequentially.",
        "",
        "## Global Invariants",
        "1. Never fabricate empirical metrics. Only write real measured values into `results/metrics.json`.",
        "2. Enforce Phase-0 grouped/temporal split checks before any training.",
        "3. Checkpoint every seed under `results/checkpoints/` so multi-day runs resume cleanly.",
        "4. Mark pre-execution numbers vs observed runs explicitly in `results/metrics.json` (`mode: 'observed'` vs `'smoke_test'`).",
        "",
        "## Execution Phases",
    ]
    for ph in spec.phases:
        runbook_lines.extend(
            [
                f"### {ph.phase_id}: {ph.name}",
                f"- Duration: {ph.duration_estimate}",
                f"- Gate: {ph.acceptance_gate}",
                f"- Command: `{ph.commands_or_scripts[0] if ph.commands_or_scripts else ''}`",
                "",
            ]
        )
    runbook_path = meth_dir / "AGENT_RUNBOOK.md"
    runbook_path.write_text("\n".join(runbook_lines), encoding="utf-8")

    stats_eval_code = (Path(__file__).resolve().parent.parent / "stats_core.py").read_text(encoding="utf-8")
    (exp_dir / "stats_eval.py").write_text(stats_eval_code, encoding="utf-8")

    run_phase_code = '''"""Resumable multi-phase experiment orchestrator for this research project."""

from __future__ import annotations

import argparse
import json
from pathlib import Path

from research_foundry.phase_executor import run_project_phase


def main() -> int:
    parser = argparse.ArgumentParser(description="Run a methodology phase with checkpointing and leakage checks.")
    parser.add_argument("--phase", type=int, required=True, choices=[0, 1, 2, 3, 4, 5])
    parser.add_argument("--project-dir", default=".")
    parser.add_argument("--seeds", type=int, nargs="+", default=[11, 23, 37, 53, 71])
    parser.add_argument("--smoke-test", action="store_true", help="Verify split guards and metrics pipeline schema only.")
    args = parser.parse_args()

    proj = Path(args.project_dir).resolve()
    payload = run_project_phase(proj, args.phase, seeds=args.seeds, smoke_test=args.smoke_test)
    print(json.dumps(payload, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
'''
    (exp_dir / "run_phase.py").write_text(run_phase_code, encoding="utf-8")

    return {
        "methodology_md": str(md_path),
        "methodology_spec": str(spec_path),
        "execution_plan": str(plan_path),
        "agent_runbook": str(runbook_path),
        "stats_eval": str(exp_dir / "stats_eval.py"),
        "run_phase": str(exp_dir / "run_phase.py"),
    }
