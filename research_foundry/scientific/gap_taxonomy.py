"""Embedded scientific gap taxonomy and anti-replication discovery heuristics."""

from __future__ import annotations

from dataclasses import dataclass


@dataclass(frozen=True)
class GapArchetype:
    code: str
    name: str
    scientific_rationale: str
    required_evidence: str
    falsification_pattern: str
    novelty_bonus: float


GAP_ARCHETYPES: dict[str, GapArchetype] = {
    "ASSUMPTION_VIOLATION": GapArchetype(
        code="ASSUMPTION_VIOLATION",
        name="Core Structural Assumption Violation",
        scientific_rationale=(
            "Dominant literature relies on simplifying assumptions (i.i.d. samples, stationary noise, "
            "homoscedasticity, non-adaptive adversaries, or isolated equilibria) that break systematically "
            "in realistic niche operating regimes."
        ),
        required_evidence="Identify the exact implicit/explicit assumption across top cited works and regime where it fails.",
        falsification_pattern="Controlled stress sweep varying assumption violation strength alpha in [0, alpha_max].",
        novelty_bonus=0.14,
    ),
    "METHOD_DATASET_SPARSITY": GapArchetype(
        code="METHOD_DATASET_SPARSITY",
        name="Method-Regime Co-Occurrence Sparsity",
        scientific_rationale=(
            "A principled algorithmic family resolves a structural bottleneck in adjacent problems, while "
            "a high-value niche dataset/modality continues relying on legacy heuristics lacking that structural property."
        ),
        required_evidence="Empirical Method x Dataset matrix demonstrating zero/sparse joint evaluation despite shared formal structure.",
        falsification_pattern="Head-to-head compute-matched comparison against domain heuristics plus ablation of structural mechanism.",
        novelty_bonus=0.10,
    ),
    "CONFOUNDER_AND_LEAKAGE_COLLAPSE": GapArchetype(
        code="CONFOUNDER_AND_LEAKAGE_COLLAPSE",
        name="Confounder Exploitation & Split Leakage Diagnosis",
        scientific_rationale=(
            "Reported benchmark gains overestimate genuine capability due to patient/sequence/temporal leakage "
            "or spurious batch/site/artifact correlations."
        ),
        required_evidence="Compare naive random-split vs grouped/external-site performance and invariance diagnostics.",
        falsification_pattern="Deconfounded grouped validation, adversarial batch invariance test, and subgroup equity audit.",
        novelty_bonus=0.15,
    ),
    "SCALE_AND_PARETO_WALL": GapArchetype(
        code="SCALE_AND_PARETO_WALL",
        name="Computational Pareto & Tail-Latency Wall",
        scientific_rationale=(
            "Existing SOTA solutions optimize average quality while incurring prohibitive memory, sample, or "
            "p99 tail-latency overhead that blocks real deployment."
        ),
        required_evidence="Demonstrate super-linear cost/latency scaling or missing Pareto frontier characterization.",
        falsification_pattern="Multi-scale Pareto curves (accuracy/utility vs FLOPs, RAM, p99 latency) across hardware constraints.",
        novelty_bonus=0.11,
    ),
    "CROSS_REGIME_TRANSFER_FAILURE": GapArchetype(
        code="CROSS_REGIME_TRANSFER_FAILURE",
        name="Out-of-Distribution / Cross-Cohort Collapse",
        scientific_rationale=(
            "Methods validated on single static benchmarks fail under temporal drift, sim-to-real mismatch, "
            "cross-hospital covariate shift, or unseen physical boundary conditions."
        ),
        required_evidence="Contrast in-distribution benchmark metrics with unmeasured external-cohort/OOD shift regimes.",
        falsification_pattern="Leave-one-domain-out & progressive shift-intensity evaluation with calibration coverage.",
        novelty_bonus=0.13,
    ),
    "UNRESOLVED_SEED_LIMITATION": GapArchetype(
        code="UNRESOLVED_SEED_LIMITATION",
        name="Unclosed Seed-Paper Limitation in Citation Graph",
        scientific_rationale=(
            "A foundational paper explicitly acknowledged a critical flaw or boundary condition, and forward "
            "citations cite the result without empirically resolving or falsifying that specific flaw."
        ),
        required_evidence="Direct limitation passage from seed paper + forward-citation scan verifying open gap.",
        falsification_pattern="Direct reproduction of seed baseline followed by targeted structural intervention & controlled ablation.",
        novelty_bonus=0.16,
    ),
    "METRIC_OBJECTIVE_MISALIGNMENT": GapArchetype(
        code="METRIC_OBJECTIVE_MISALIGNMENT",
        name="Training-Objective vs Deployment-Utility Misalignment",
        scientific_rationale=(
            "Standard training losses optimize surrogate metrics (cross-entropy, MSE, AUROC) misaligned with "
            "downstream decision thresholds, tail risk, physical invariants, or calibrated uncertainty."
        ),
        required_evidence="Show mismatch between reported proxy scores and operational/physical/clinical decision utility.",
        falsification_pattern="Decision-curve / conformal risk / physical conservation residual comparison against proxy-trained baselines.",
        novelty_bonus=0.12,
    ),
    "MULTIMODAL_CROSS_DOMAIN_SYNTHESIS": GapArchetype(
        code="MULTIMODAL_CROSS_DOMAIN_SYNTHESIS",
        name="Calibrated Cross-Modal Evidence Integration",
        scientific_rationale=(
            "Disjoint public and niche data modalities hold complementary signal, yet existing pipelines either "
            "concatenate raw features naively or fail under missing modalities."
        ),
        required_evidence="Identify separate big-open and niche corpora never integrated under missing-modality stress tests.",
        falsification_pattern="Modality-dropout robustness sweep + uncertainty-weighted fusion vs unimodal/naive fusion baselines.",
        novelty_bonus=0.11,
    ),
}

ANTI_CLICHE_PATTERNS: list[tuple[str, str]] = [
    (
        "naive_xy_mashup",
        r"\b(?:simply\s+combin|apply(?:ing)?\s+\w+\s+to\s+\w+\s+dataset|replace\s+backbone\s+with)\b",
    ),
    (
        "single_metric_myopia",
        r"\bonly\s+(?:accuracy|f1|auroc)\b",
    ),
    (
        "no_ood_or_ablation",
        r"\bsingle\s+dataset\b|\bno\s+ablation\b",
    ),
]
