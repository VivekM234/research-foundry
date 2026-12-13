"""Adversarial scientific novelty critic: rejects naive methodology replication and enforces conference rigor."""

from __future__ import annotations

import re
from typing import Any

from research_foundry.config_loader import get_niche_profile
from research_foundry.models import GapCandidate, MethodologySpec
from research_foundry.scientific.gap_taxonomy import ANTI_CLICHE_PATTERNS


def audit_gap_candidate(gap: GapCandidate) -> dict[str, Any]:
    """Audit a proposed gap for anti-cliché novelty, falsifiability, dataset diversity, and baseline rigor."""
    profile = get_niche_profile(gap.niche)
    findings: list[str] = []
    upgrades: list[str] = []
    score = 1.0

    combined = f"{gap.title} {gap.problem_statement} {gap.proposed_method_concept}".lower()
    for pat_name, pat in ANTI_CLICHE_PATTERNS:
        if re.search(pat, combined):
            findings.append(f"Matched anti-cliche warning pattern: {pat_name}")
            score -= 0.15

    if len(gap.supporting_papers) < 2:
        findings.append("Fewer than 2 grounded literature references attached.")
        score -= 0.15
        upgrades.append("Attach >=3 verified OpenAlex/Semantic Scholar/Crossref citations.")

    tiers = {d.get("tier") for d in gap.recommended_datasets}
    if len(gap.recommended_datasets) < 2:
        findings.append("Fewer than 2 datasets selected (risks single-benchmark overfitting).")
        score -= 0.12
        upgrades.append("Add both a big-open benchmark and a niche or request-access external validation dataset.")
    elif "big_open" in tiers and ("niche_open" not in tiers and "request_access" not in tiers):
        findings.append("Only big-open datasets selected; lacks niche/external generalization challenge.")
        score -= 0.08
        upgrades.append("Include at least one niche_open or request_access external dataset.")

    if len(gap.baselines_to_beat) < 3:
        findings.append("Baseline list has fewer than 3 distinct competitors (weak comparative design).")
        score -= 0.12
        upgrades.append("Include classical, direct SOTA, and ablated baseline variants.")

    if not gap.null_hypothesis or len(gap.null_hypothesis) < 20:
        findings.append("Missing explicit falsifiable null hypothesis (H0).")
        score -= 0.10

    score = round(max(0.0, min(1.0, score)), 3)
    return {
        "gap_id": gap.gap_id,
        "niche": profile["id"],
        "passed": score >= 0.72,
        "audit_score": score,
        "findings": findings,
        "required_upgrades": upgrades,
        "checked_against_cliches": profile["common_methodology_cliches"],
    }


def audit_methodology(spec: MethodologySpec) -> dict[str, Any]:
    """Verify a multi-page methodology meets multi-day/week complexity and statistical rigor standards."""
    findings: list[str] = []
    score = 1.0

    if len(spec.phases) < 5:
        findings.append("Fewer than 5 experimental phases; insufficient multi-day iterative validation.")
        score -= 0.20
    if len(spec.baseline_matrix) < 3:
        findings.append("Baseline matrix has <3 distinct baseline families.")
        score -= 0.15
    if len(spec.ablation_matrix) < 4:
        findings.append("Ablation matrix has <4 structural ablations; cannot isolate causal mechanism.")
        score -= 0.15
    if not spec.statistical_plan.get("hypothesis_tests"):
        findings.append("Missing formal statistical hypothesis tests and multiple-testing correction.")
        score -= 0.15
    if not spec.data_governance_plan.get("leakage_guards"):
        findings.append("Missing automated split leakage guards.")
        score -= 0.15

    score = round(max(0.0, min(1.0, score)), 3)
    return {
        "project_slug": spec.project_slug,
        "passed": score >= 0.75,
        "audit_score": score,
        "findings": findings,
        "phase_count": len(spec.phases),
        "baseline_count": len(spec.baseline_matrix),
        "ablation_count": len(spec.ablation_matrix),
    }
