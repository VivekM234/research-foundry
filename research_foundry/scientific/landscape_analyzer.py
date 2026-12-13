"""Empirical citation-landscape analyzer and novel research-gap synthesizer."""

from __future__ import annotations

import re
from collections import Counter, defaultdict
from typing import Any

from research_foundry.config_loader import get_niche_profile
from research_foundry.models import DatasetRecord, GapCandidate, PaperRecord
from research_foundry.registry import compute_gap_signature
from research_foundry.scientific.gap_taxonomy import GAP_ARCHETYPES


def analyze_landscape(papers: list[PaperRecord], niche: str = "ai_ml") -> dict[str, Any]:
    """Compute concept trends, Method x Dataset sparsity matrix, and aggregated limitation cues."""
    profile = get_niche_profile(niche)
    concept_counts: Counter[str] = Counter()
    recent_concepts: Counter[str] = Counter()
    older_concepts: Counter[str] = Counter()
    method_counts: Counter[str] = Counter()
    dataset_counts: Counter[str] = Counter()
    cooccurrence: dict[str, Counter[str]] = defaultdict(Counter)
    limitations_bank: list[dict[str, Any]] = []
    venues: Counter[str] = Counter()

    years = [p.year for p in papers if p.year]
    cutoff_recent = (max(years) - 1) if years else 2024

    for p in papers:
        if p.venue:
            venues[p.venue] += 1
        for c in p.concepts:
            cl = c.strip()
            if not cl:
                continue
            concept_counts[cl] += 1
            if p.year and p.year >= cutoff_recent:
                recent_concepts[cl] += 1
            else:
                older_concepts[cl] += 1
        for m in p.methods_detected:
            method_counts[m] += 1
        for d in p.datasets_detected:
            dataset_counts[d] += 1
        for m in p.methods_detected:
            for d in p.datasets_detected:
                cooccurrence[m][d] += 1
        for lim in p.limitations_extracted:
            limitations_bank.append(
                {
                    "text": lim,
                    "paper_uid": p.uid,
                    "title": p.title,
                    "year": p.year,
                    "doi": p.doi,
                    "url": p.url,
                    "citations": p.citation_count,
                }
            )

    # Identify sparse cells between top methods and datasets (method_x_dataset gaps)
    top_methods = [m for m, _ in method_counts.most_common(8)]
    top_datasets = [d for d, _ in dataset_counts.most_common(8)]
    sparse_pairs: list[dict[str, Any]] = []
    for m in top_methods:
        for d in top_datasets:
            cnt = cooccurrence[m][d]
            if cnt == 0:
                sparse_pairs.append(
                    {
                        "method": m,
                        "dataset": d,
                        "joint_papers": 0,
                        "method_total": method_counts[m],
                        "dataset_total": dataset_counts[d],
                    }
                )
    sparse_pairs.sort(key=lambda x: x["method_total"] + x["dataset_total"], reverse=True)

    # Rising under-crowded concepts (present in recent papers with fewer older saturated papers)
    rising_concepts: list[dict[str, Any]] = []
    for c, rec in recent_concepts.most_common(20):
        old = older_concepts.get(c, 0)
        rising_concepts.append({"concept": c, "recent": rec, "older": old, "momentum": round((rec + 1) / (old + 1), 2)})
    rising_concepts.sort(key=lambda x: (x["momentum"], x["recent"]), reverse=True)

    return {
        "niche": profile["id"],
        "paper_count": len(papers),
        "year_range": [min(years), max(years)] if years else [],
        "top_venues": venues.most_common(10),
        "top_concepts": concept_counts.most_common(12),
        "rising_concepts": rising_concepts[:10],
        "top_methods": method_counts.most_common(10),
        "top_datasets": dataset_counts.most_common(10),
        "sparse_method_dataset_pairs": sparse_pairs[:12],
        "limitations_bank": limitations_bank[:25],
    }


def _select_datasets_for_gap(datasets: list[DatasetRecord], keywords: list[str]) -> list[dict[str, Any]]:
    picked: list[dict[str, Any]] = []
    seen_tiers: set[str] = set()
    # Ensure diversity across big_open, niche_open, and request_access when available
    for tier in ("big_open", "niche_open", "request_access"):
        candidates = [d for d in datasets if d.tier == tier]
        if candidates:
            candidates.sort(
                key=lambda d: d.relevance_score + 0.1 * sum(1 for k in keywords if k in (d.name + " " + d.description).lower()),
                reverse=True,
            )
            chosen = candidates[0]
            picked.append(chosen.to_dict())
            seen_tiers.add(tier)
    for d in datasets:
        if len(picked) >= 4:
            break
        if d.uid not in {x["uid"] for x in picked}:
            picked.append(d.to_dict())
    return picked


def _support_refs(papers: list[PaperRecord], terms: list[str], limit: int = 5) -> list[dict[str, Any]]:
    scored: list[tuple[int, int, PaperRecord]] = []
    for p in papers:
        hay = f"{p.title} {p.abstract}".lower()
        hits = sum(1 for t in terms if t and t.lower() in hay)
        scored.append((hits, p.citation_count, p))
    scored.sort(key=lambda x: (x[0], x[1]), reverse=True)
    out: list[dict[str, Any]] = []
    for _, _, p in scored[:limit]:
        out.append(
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
        )
    return out


def synthesize_niche_gaps(
    topic: str,
    papers: list[PaperRecord],
    datasets: list[DatasetRecord],
    landscape: dict[str, Any],
    *,
    niche: str = "ai_ml",
    existing_signatures: set[str] | None = None,
    max_gaps: int = 5,
) -> list[GapCandidate]:
    """Synthesize distinct, non-cliché, falsifiable research gaps from the literature landscape."""
    profile = get_niche_profile(niche)
    existing = existing_signatures or set()
    top_methods = [m for m, _ in landscape.get("top_methods", [])]
    top_datasets = [d for d, _ in landscape.get("top_datasets", [])]
    sparse_pairs = landscape.get("sparse_method_dataset_pairs", [])
    lim_bank = landscape.get("limitations_bank", [])
    rising = [r["concept"] for r in landscape.get("rising_concepts", [])]

    anchor_method = top_methods[0] if top_methods else "representation learning"
    secondary_method = top_methods[1] if len(top_methods) > 1 else "conformal uncertainty quantification"
    anchor_concept = rising[0] if rising else topic

    candidates: list[GapCandidate] = []

    # Candidate 1: Method-Regime Sparsity or Assumption Violation
    if sparse_pairs:
        sp = sparse_pairs[0]
        m_name, d_name = sp["method"], sp["dataset"]
        gap_cls = "METHOD_DATASET_SPARSITY"
        title = f"Structural Invariance & Calibrated Generalization of {m_name.title()} on Under-Evaluated {d_name.upper()} Shift Regimes"
        problem = (
            f"Literature analysis of {len(papers)} works on '{topic}' reveals {sp['method_total']} papers advancing "
            f"{m_name} and {sp['dataset_total']} studies benchmarking on {d_name}, yet 0 retrieved studies evaluate "
            f"{m_name} under {d_name}-specific structural shift and confounding."
        )
        terms = [topic, m_name, d_name]
    else:
        gap_cls = "ASSUMPTION_VIOLATION"
        title = f"Breaking Stationarity & Independence Assumptions in {topic.title()} via Stress-Tested {secondary_method.title()}"
        problem = (
            f"Across {len(papers)} retrieved studies in {profile['label']}, dominant {anchor_method} formulations "
            f"implicitly assume stationary, clean, and non-confounded sampling, causing uncalibrated collapse under real niche shift."
        )
        terms = [topic, anchor_method, anchor_concept]

    candidates.append(
        _build_candidate(
            idx=1,
            gap_class=gap_cls,
            niche=profile["id"],
            title=title,
            problem=problem,
            hypothesis=(
                f"Enforcing explicit structural invariance + calibrated uncertainty over {anchor_method} reduces "
                f"out-of-regime error and Expected Calibration Error (ECE) by >=15% relative to standard baselines without hurting in-distribution utility."
            ),
            null_hypothesis=(
                f"Explicit structural invariance + calibration yields no statistically significant improvement (p >= 0.05) "
                f"over compute-matched {anchor_method} baselines under grouped OOD splits."
            ),
            why_fail=(
                f"Existing pipelines optimize average in-distribution proxy objectives and suffer from: {profile['common_methodology_cliches'][0][0].lower() + profile['common_methodology_cliches'][0][1:]}."
            ),
            papers=papers,
            datasets=datasets,
            terms=terms,
            proposed_method=(
                f"A dual-objective structural decomposition combining {anchor_method} with residual confounder/shift "
                f"regularization and finite-sample conformal calibration across big-open and niche datasets."
            ),
            baselines=[
                f"Standard empirical risk / classical baseline ({secondary_method})",
                f"Published SOTA {anchor_method} baseline (reproduced with matched compute)",
                "Domain-adapted / post-hoc temperature-scaled baseline",
                "Ablated variant removing structural invariance penalty",
            ],
            anti_rep=(
                "Strictly prohibits single-split accuracy reporting or naive X+Y concatenation; mandates 10-seed "
                "paired testing, grouped split verification, and OOD intensity sweeps."
            ),
            existing=existing,
            compute_days="6-10 days",
        )
    )

    # Candidate 2: Literature-Extracted Limitation Target
    if lim_bank:
        lim = lim_bank[0]
        gap_cls2 = "CROSS_REGIME_TRANSFER_FAILURE"
        lim_snippet = lim["text"][:220]
        title2 = f"Resolving Unaddressed Generalization Bottlenecks in {topic.title()}: Cross-Cohort & Regime Extrapolation"
        problem2 = (
            f"Empirical limitation mining across retrieved abstracts/full-texts explicitly surfaces unresolved constraints "
            f"(e.g., {lim['title'][:70]} ({lim.get('year') or 'n.d.'}): \"{lim_snippet}\"). Existing works leave cross-regime "
            f"transfer and tail failure modes unverified."
        )
    else:
        gap_cls2 = "CROSS_REGIME_TRANSFER_FAILURE"
        title2 = f"Cross-Cohort & Distribution-Shift Robustness in {topic.title()} Under Realistic Resource Budgets"
        problem2 = (
            f"Current {topic} evaluations concentrate on homogeneous benchmark splits, leaving cross-cohort/external "
            f"transfer and tail reliability uncharacterized across niche repositories."
        )
    candidates.append(
        _build_candidate(
            idx=2,
            gap_class=gap_cls2,
            niche=profile["id"],
            title=title2,
            problem=problem2,
            hypothesis=(
                f"A regime-aware adaptation protocol trained on big-open source corpora and stress-tested on disjoint niche "
                f"cohorts reduces worst-subgroup degradation by >=20% compared to pooled empirical training."
            ),
            null_hypothesis="Regime-aware adaptation performs equivalently to standard pooled fine-tuning on worst-subgroup OOD metrics.",
            why_fail=(
                f"Pooled optimization overfits source cohort artifacts and risks: {(profile['common_methodology_cliches'][1] if len(profile['common_methodology_cliches']) > 1 else profile['common_methodology_cliches'][0])[0].lower() + (profile['common_methodology_cliches'][1] if len(profile['common_methodology_cliches']) > 1 else profile['common_methodology_cliches'][0])[1:]}."
            ),
            papers=papers,
            datasets=datasets,
            terms=[topic, anchor_concept, "generalization", "shift"],
            proposed_method=(
                "Leave-one-cohort-out invariant representation learning paired with subgroup-stratified risk minimization "
                "and adaptive test-time calibration."
            ),
            baselines=[
                "Classical statistical / domain heuristic baseline",
                "Pooled SOTA backbone (standard split & ERM)",
                "IRM / GroupDRO invariance baseline",
                "Test-time adaptation without structural anchor",
            ],
            anti_rep="Enforces zero-overlap cohort splitting and worst-group + calibration evaluation rather than mean macro scores.",
            existing=existing,
            compute_days="7-14 days",
        )
    )

    # Candidate 3: Confounder & Leakage / Adversarial Validity
    if profile["id"] == "bio_compbio":
        title3 = f"Deconfounding Biological & Cohort Leakage in {topic.title()} via Multi-Site & Request-Access Validation"
        problem3 = (
            "Random sample splitting and unmodeled batch/site/demographic covariates inflate apparent predictive signal "
            "in biomedical/omics pipelines while collapsing on independent hospital or GEO cohorts."
        )
    elif profile["id"] == "systems_sec_robotics":
        title3 = f"Adaptive-Adversary & Tail-Latency Resilience in {topic.title()} Under Realistic Fault & Workload Traces"
        problem3 = (
            "Prior evaluations test static threat/fault profiles and mean throughput while ignoring adaptive adversaries "
            "and p99/p99.9 latency explosions under contention."
        )
    else:
        title3 = f"Causal Deconfounding & Leakage-Free Benchmarking for {topic.title()} Under Adversarial Shift"
        problem3 = (
            "Benchmark shortcuts and implicit temporal/feature leakage yield fragile models that underperform under "
            "causal interventions and counterfactual stress probes."
        )
    candidates.append(
        _build_candidate(
            idx=3,
            gap_class="CONFOUNDER_AND_LEAKAGE_COLLAPSE",
            niche=profile["id"],
            title=title3,
            problem=problem3,
            hypothesis=(
                "Explicitly auditing and removing spurious/confounder pathways preserves >=95% of true task signal under "
                "interventional/adaptive stress while exposing >=25% collapse in naive SOTA baselines."
            ),
            null_hypothesis="Confounder-invariant modeling shows no robustness advantage over standard SOTA under interventional stress tests.",
            why_fail="Standard validation treats correlated artifacts as valid predictors and lacks negative-control confound checks.",
            papers=papers,
            datasets=datasets,
            terms=[topic, "bias", "confound", "leakage", "adversarial", "robust"],
            proposed_method=(
                "Counterfactual/residualized invariance training combined with automated leakage-audit gates, "
                "negative-control permutation baselines, and multi-tier open + request-access confirmatory validation."
            ),
            baselines=[
                "Leakage-prone standard random-split reproduction (diagnostic baseline)",
                "Grouped-split unadjusted SOTA model",
                "Propensity / linear residual deconfounding baseline",
                "Domain-adversarial baseline",
            ],
            anti_rep="Explicitly embeds a negative-control confounding check and grouped/temporal split invariant.",
            existing=existing,
            compute_days="5-10 days",
        )
    )

    # Candidate 4: Metric-Objective Misalignment + Pareto Scaling
    candidates.append(
        _build_candidate(
            idx=4,
            gap_class="METRIC_OBJECTIVE_MISALIGNMENT",
            niche=profile["id"],
            title=f"Decision-Aligned & Uncertainty-Bounded Optimization for {topic.title()} Under Compute/Operational Constraints",
            problem=(
                f"Existing {topic} pipelines train with generic surrogate losses disconnected from operational decision cost, "
                f"tail risk, or physical/budget constraints, yielding poor utility on Pareto frontiers."
            ),
            hypothesis=(
                "Directly optimizing a differentiable decision-utility + risk-bounded surrogate improves operational net benefit "
                "and uncertainty coverage while matching or reducing inference cost."
            ),
            null_hypothesis="Decision-aligned optimization achieves identical Pareto frontier and risk coverage as post-hoc thresholding.",
            why_fail="Surrogate cross-entropy/MSE optimization ignores asymmetric error costs and budget constraints.",
            papers=papers,
            datasets=datasets,
            terms=[topic, "uncertainty", "calibration", "pareto", "cost", "latency"],
            proposed_method=(
                "Risk-constrained Lagrangian training objective with finite-sample conformal wrappers and multi-fidelity "
                "budgeted inference."
            ),
            baselines=[
                "Standard surrogate-trained model + post-hoc thresholding",
                "Conformalized baseline without cost-aware training",
                "Unconstrained heavyweight SOTA oracle",
            ],
            anti_rep="Evaluates full Pareto frontier across cost/latency/risk rather than a single fixed threshold.",
            existing=existing,
            compute_days="4-8 days",
        )
    )

    # Candidate 5: Multimodal / Big-Open + Niche Synthesis
    candidates.append(
        _build_candidate(
            idx=5,
            gap_class="MULTIMODAL_CROSS_DOMAIN_SYNTHESIS",
            niche=profile["id"],
            title=f"Missing-Modality Resilient Cross-Source Synthesis for {topic.title()} Combining Popular & Niche Corpora",
            problem=(
                "Large open hubs and specialized niche scientific repositories capture complementary signals for "
                f"{topic}, yet current pipelines assume complete aligned modalities and break when niche modalities are sparse."
            ),
            hypothesis=(
                "Cross-modal contrastive alignment with reliability-gated fusion maintains calibrated predictions even under "
                "50% missing niche modality dropout."
            ),
            null_hypothesis="Reliability-gated fusion provides no gain over imputation + late fusion under modality dropout.",
            why_fail="Naive early/late fusion degrades below unimodal baselines when one modality is noisy or partially missing.",
            papers=papers,
            datasets=datasets,
            terms=[topic, "multimodal", "fusion", "missing", anchor_concept],
            proposed_method=(
                "Dual-tier pretraining on big-open benchmarks followed by reliability-weighted cross-attention fine-tuning "
                "on niche/request-access corpora with explicit missingness masks."
            ),
            baselines=[
                "Best unimodal baseline (big-open only / niche only)",
                "Mean/kNN imputation + concatenation fusion",
                "Standard cross-attention without reliability gating",
            ],
            anti_rep="Requires progressive modality-dropout sweeps (0% to 75%) and unimodal upper/lower bound verification.",
            existing=existing,
            compute_days="8-14 days",
        )
    )

    candidates.sort(key=lambda c: c.overall_score, reverse=True)
    return candidates[:max_gaps]


def _build_candidate(
    *,
    idx: int,
    gap_class: str,
    niche: str,
    title: str,
    problem: str,
    hypothesis: str,
    null_hypothesis: str,
    why_fail: str,
    papers: list[PaperRecord],
    datasets: list[DatasetRecord],
    terms: list[str],
    proposed_method: str,
    baselines: list[str],
    anti_rep: str,
    existing: set[str],
    compute_days: str,
) -> GapCandidate:
    arch = GAP_ARCHETYPES[gap_class]
    sig = compute_gap_signature(niche, title, gap_class, problem)
    dup_penalty = 0.45 if sig in existing else 0.0
    title_tokens = {w for w in re.findall(r"[a-z0-9]{5,}", title.lower())}
    tok_overlap = sum(1 for t in title_tokens if f"tok:{t}" in existing)
    if tok_overlap >= 4:
        dup_penalty = max(dup_penalty, 0.2)

    support = _support_refs(papers, terms, limit=5)
    rec_ds = _select_datasets_for_gap(datasets, terms)
    tiers_present = {d.get("tier") for d in rec_ds}

    novelty = min(0.98, round(0.72 + arch.novelty_bonus + (0.04 if len(support) >= 4 else 0.0) - dup_penalty, 3))
    feasibility = min(0.95, round(0.70 + (0.12 if "big_open" in tiers_present else 0.0) + (0.08 if "niche_open" in tiers_present else 0.0), 3))
    rigor = min(0.97, round(0.80 + (0.06 if len(baselines) >= 4 else 0.0) + (0.05 if "request_access" in tiers_present else 0.0), 3))
    overall = round(0.40 * novelty + 0.30 * feasibility + 0.30 * rigor, 3)

    return GapCandidate(
        gap_id=f"GAP-{idx:02d}",
        title=title,
        gap_class=gap_class,
        niche=niche,
        problem_statement=problem,
        hypothesis=hypothesis,
        null_hypothesis=null_hypothesis,
        why_existing_methods_fail=why_fail,
        supporting_papers=support,
        unsolved_assumptions=[arch.required_evidence, arch.falsification_pattern],
        recommended_datasets=rec_ds,
        proposed_method_concept=proposed_method,
        baselines_to_beat=baselines,
        novelty_score=novelty,
        feasibility_score=feasibility,
        rigor_score=rigor,
        overall_score=overall,
        cliche_flags=["Deduped against prior project registry" if dup_penalty == 0 else "Overlaps prior project signature"],
        anti_replication_mitigation=anti_rep,
        estimated_compute_days=compute_days,
        signature=sig,
    )
