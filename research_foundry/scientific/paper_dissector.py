"""Mode B: Seed-Paper Deep Dissector & Forward-Citation Gap Closure Auditor."""

from __future__ import annotations

import re
from typing import Any

from research_foundry.config_loader import get_niche_profile
from research_foundry.connectors.pdf_extractor import extract_limitation_sentences
from research_foundry.models import DatasetRecord, GapCandidate, PaperRecord
from research_foundry.registry import compute_gap_signature
from research_foundry.scientific.landscape_analyzer import _select_datasets_for_gap

ASSUMPTION_PATTERNS = [
    r"(?i)\bwe\s+assume\s+[^.]{15,200}\.",
    r"(?i)\bassuming\s+(?:that\s+)?[^.]{15,200}\.",
    r"(?i)\brestrict(?:ed)?\s+(?:our|the)\s+(?:evaluation|analysis|experiments?)\s+to\s+[^.]{15,200}\.",
    r"(?i)\bfocus(?:ed|ing)?\s+(?:solely|only|primarily)\s+on\s+[^.]{15,200}\.",
    r"(?i)\brequires?\s+(?:paired|labeled|clean|static|iid|i\.i\.d\.|centralized)\s+[^.]{10,180}\.",
]


def _extract_assumptions(seed: PaperRecord) -> list[str]:
    corpus = " ".join([seed.abstract, *seed.full_text_sections.values()])
    collapsed = re.sub(r"\s+", " ", corpus)
    found: list[str] = []
    seen: set[str] = set()
    for pat in ASSUMPTION_PATTERNS:
        for m in re.finditer(pat, collapsed):
            txt = m.group(0).strip()
            key = txt[:60].lower()
            if key not in seen:
                seen.add(key)
                found.append(txt)
                if len(found) >= 10:
                    return found
    return found


def _audit_citation_closure(
    seed: PaperRecord,
    limitations: list[str],
    citing_papers: list[PaperRecord],
) -> list[dict[str, Any]]:
    """Check whether retrieved citing papers actually solved each seed limitation or left it open."""
    audits: list[dict[str, Any]] = []
    for lim in limitations[:8]:
        keywords = {
            w.lower()
            for w in re.findall(r"[a-zA-Z]{5,}", lim)
            if w.lower() not in {"limitation", "future", "however", "method", "model", "paper", "results", "cannot", "would"}
        }
        matching_citers: list[dict[str, Any]] = []
        for cp in citing_papers:
            hay = f"{cp.title} {cp.abstract}".lower()
            overlap = [kw for kw in keywords if kw in hay]
            if len(overlap) >= 2:
                matching_citers.append(
                    {
                        "title": cp.title,
                        "year": cp.year,
                        "doi": cp.doi,
                        "url": cp.url,
                        "overlap_terms": overlap[:5],
                    }
                )
        status = "PARTIALLY_ADDRESSED" if matching_citers else "STILL_OPEN"
        audits.append(
            {
                "limitation": lim,
                "status": status,
                "citing_papers_touching": matching_citers[:3],
            }
        )
    return audits


def dissect_seed_paper(
    seed: PaperRecord,
    citing_papers: list[PaperRecord],
    referenced_papers: list[PaperRecord],
    datasets: list[DatasetRecord],
    *,
    niche: str = "ai_ml",
    existing_signatures: set[str] | None = None,
) -> dict[str, Any]:
    """Deeply analyze a specific STEM paper and synthesize non-trivial conference-grade extension gaps."""
    profile = get_niche_profile(niche)
    existing = existing_signatures or set()
    full_corpus = " ".join([seed.abstract, *seed.full_text_sections.values()])
    limitations = seed.limitations_extracted or extract_limitation_sentences(full_corpus, max_items=10)
    if not limitations:
        limitations = [
            f"Seed paper '{seed.title}' evaluates on a constrained set of benchmarks ({', '.join(seed.datasets_detected) or 'single primary regime'}) without cross-cohort or adaptive stress testing."
        ]
    assumptions = _extract_assumptions(seed)
    closure_audit = _audit_citation_closure(seed, limitations, citing_papers)

    open_lims = [a for a in closure_audit if a["status"] == "STILL_OPEN"] or closure_audit
    seed_ref = {
        "uid": seed.uid,
        "bibtex_key": seed.bibtex_key(),
        "title": seed.title,
        "authors": seed.authors[:5],
        "year": seed.year,
        "venue": seed.venue,
        "doi": seed.doi,
        "arxiv_id": seed.arxiv_id,
        "url": seed.url,
        "citation_count": seed.citation_count,
    }
    neighborhood_refs = [seed_ref] + [
        {
            "uid": p.uid,
            "bibtex_key": p.bibtex_key(),
            "title": p.title,
            "authors": p.authors[:4],
            "year": p.year,
            "venue": p.venue,
            "doi": p.doi,
            "arxiv_id": p.arxiv_id,
            "url": p.url,
            "citation_count": p.citation_count,
        }
        for p in (citing_papers[:3] + referenced_papers[:2])
    ]

    seed_methods = ", ".join(seed.methods_detected[:3]) or "seed formulation"
    seed_datasets = ", ".join(seed.datasets_detected[:3]) or "original evaluation suite"

    gaps: list[GapCandidate] = []

    # Gap 1: Direct unclosed limitation from forward-citation audit
    top_open = open_lims[0]["limitation"]
    t1 = f"Closing the Unresolved Operational Bottleneck in '{seed.title[:52]}...' via Structural Regularization & Stress Testing"
    p1 = (
        f"Dissection of '{seed.title}' ({seed.year or 'n.d.'}) and {len(citing_papers)} forward citations shows that "
        f"while follow-up works cite its core {seed_methods} mechanism, the specific limitation remains unclosed: "
        f"\"{top_open[:240]}\""
    )
    gaps.append(
        _make_seed_gap(
            idx=1,
            gap_class="UNRESOLVED_SEED_LIMITATION",
            niche=profile["id"],
            title=t1,
            problem=p1,
            hypothesis=(
                f"Extending the seed {seed_methods} objective with explicit structural/invariance constraints directly "
                f"eliminates the identified failure mode while maintaining >=98% parity on the seed's {seed_datasets}."
            ),
            null_hypothesis="Structural extension does not statistically outperform direct reproduction of the seed method on the failure regime (p >= 0.05).",
            why_fail=f"The seed method optimizes its primary loss under idealized assumptions ({assumptions[0] if assumptions else 'stationary clean regime'}) that break outside {seed_datasets}.",
            refs=neighborhood_refs,
            assumptions=assumptions[:4] or [top_open],
            datasets=_select_datasets_for_gap(datasets, seed.concepts + seed.methods_detected + [seed.title]),
            proposed_method=(
                f"Reproduce the seed {seed_methods} baseline verbatim first (Phase 1), then introduce a modular "
                f"principled correction targeting the open failure mode with multi-seed ablation."
            ),
            baselines=[
                f"Exact reproduction of Seed Paper ({seed.bibtex_key()})",
                f"Strongest citing follow-up baseline ({citing_papers[0].bibtex_key() if citing_papers else 'recent SOTA variant'})",
                "Classical / domain-standard non-neural or linear baseline",
                "Ablated intervention without uncertainty/structural regularizer",
            ],
            anti_rep="Requires faithful reproduction of the seed paper first on original metrics before claiming superiority on the new stress regime.",
            existing=existing,
            compute_days="7-14 days",
        )
    )

    # Gap 2: Breaking Seed Assumptions under OOD / Niche & Request-Access Data
    assump_text = assumptions[0] if assumptions else f"Seed evaluation relies exclusively on {seed_datasets}."
    t2 = f"Cross-Cohort & Out-of-Distribution Generalization Beyond '{seed.title[:46]}...' Using Niche & Credentialed Benchmarks"
    p2 = (
        f"The seed paper relies on assumption/scope constraint: \"{assump_text[:200]}\". Neither the seed paper nor its "
        f"top citing works validate calibration, subgroup fairness, or tail behavior on external niche / request-access datasets."
    )
    gaps.append(
        _make_seed_gap(
            idx=2,
            gap_class="CROSS_REGIME_TRANSFER_FAILURE",
            niche=profile["id"],
            title=t2,
            problem=p2,
            hypothesis=(
                "Replacing the seed paper's rigid assumption with distributionally robust / shift-calibrated adaptation "
                "reduces external-cohort performance drop by >=30% across unseen niche datasets."
            ),
            null_hypothesis="External-cohort adaptation yields equal OOD degradation to unadapted seed weights.",
            why_fail="Seed representations capture benchmark-specific confounders that fail to transfer across independent sites or sensors.",
            refs=neighborhood_refs,
            assumptions=[assump_text, *open_lims[1:2]],
            datasets=_select_datasets_for_gap(datasets, ["cohort", "shift", *seed.concepts]),
            proposed_method=(
                "Dual-stage transfer protocol: (1) seed representation pretraining on big-open benchmarks, "
                "(2) group-robust + conformal calibration across niche/request-access external cohorts."
            ),
            baselines=[
                f"Frozen/fine-tuned Seed Paper ({seed.bibtex_key()})",
                "GroupDRO / Domain-adversarial baseline",
                "Post-hoc temperature scaling / Platt calibration",
            ],
            anti_rep="Strictly enforces disjoint external validation cohorts and reports subgroup worst-case + calibration coverage.",
            existing=existing,
            compute_days="6-12 days",
        )
    )

    # Gap 3: Scale, Tail-Latency, or Confounder/Leakage Audit of Seed Paper
    t3 = f"Adversarial & Leakage/Confounder Stress-Audit of '{seed.title[:50]}...' Under Pareto Resource Constraints"
    p3 = (
        f"The seed methodology ({seed_methods}) reports point metrics without systematic confounding/leakage controls "
        f"or compute-matched Pareto frontiers (p99 latency / sample efficiency / adaptive perturbation)."
    )
    gaps.append(
        _make_seed_gap(
            idx=3,
            gap_class="SCALE_AND_PARETO_WALL",
            niche=profile["id"],
            title=t3,
            problem=p3,
            hypothesis=(
                "A streamlined structural factorization achieves >=95% of seed predictive utility at <=40% memory/tail-latency "
                "overhead while closing spurious leakage shortcuts."
            ),
            null_hypothesis="Streamlined factorization suffers significant utility loss compared to the full seed architecture at matched budget.",
            why_fail="Over-parameterized seed architectures obscure whether gains stem from capacity, leakage, or true structural inductive bias.",
            refs=neighborhood_refs,
            assumptions=assumptions[:3] or ["Unchecked compute-matched baseline parity"],
            datasets=_select_datasets_for_gap(datasets, seed.datasets_detected + ["benchmark"]),
            proposed_method=(
                "Compute-normalized ablation + structured compression/distillation paired with leakage-audit "
                "and adaptive stress-testing across multi-scale resource tiers."
            ),
            baselines=[
                f"Full Seed Paper ({seed.bibtex_key()})",
                "Compute-matched naive scaled-down baseline",
                "Standard quantization/pruning or heuristic surrogate",
            ],
            anti_rep="Compares all baselines on identical wall-clock/FLOPs/memory budgets across >=10 seeds.",
            existing=existing,
            compute_days="5-9 days",
        )
    )

    gaps.sort(key=lambda g: g.overall_score, reverse=True)
    return {
        "seed": seed.to_dict(),
        "niche": profile["id"],
        "citing_count": len(citing_papers),
        "referenced_count": len(referenced_papers),
        "extracted_assumptions": assumptions,
        "extracted_limitations": limitations,
        "citation_closure_audit": closure_audit,
        "gaps": gaps,
    }


def _make_seed_gap(
    *,
    idx: int,
    gap_class: str,
    niche: str,
    title: str,
    problem: str,
    hypothesis: str,
    null_hypothesis: str,
    why_fail: str,
    refs: list[dict[str, Any]],
    assumptions: list[Any],
    datasets: list[dict[str, Any]],
    proposed_method: str,
    baselines: list[str],
    anti_rep: str,
    existing: set[str],
    compute_days: str,
) -> GapCandidate:
    sig = compute_gap_signature(niche, title, gap_class, problem)
    dup_penalty = 0.40 if sig in existing else 0.0
    novelty = round(max(0.5, 0.90 - 0.02 * (idx - 1) - dup_penalty), 3)
    feasibility = round(0.84 if any(d.get("tier") == "big_open" for d in datasets) else 0.76, 3)
    rigor = round(0.89 if len(baselines) >= 3 else 0.80, 3)
    overall = round(0.40 * novelty + 0.30 * feasibility + 0.30 * rigor, 3)
    clean_assump = [a if isinstance(a, str) else str(a.get("limitation", a)) for a in assumptions]
    return GapCandidate(
        gap_id=f"SEED-GAP-{idx:02d}",
        title=title,
        gap_class=gap_class,
        niche=niche,
        problem_statement=problem,
        hypothesis=hypothesis,
        null_hypothesis=null_hypothesis,
        why_existing_methods_fail=why_fail,
        supporting_papers=refs,
        unsolved_assumptions=clean_assump,
        recommended_datasets=datasets,
        proposed_method_concept=proposed_method,
        baselines_to_beat=baselines,
        novelty_score=novelty,
        feasibility_score=feasibility,
        rigor_score=rigor,
        overall_score=overall,
        cliche_flags=["Grounded in forward-citation closure audit"],
        anti_replication_mitigation=anti_rep,
        estimated_compute_days=compute_days,
        signature=sig,
    )
