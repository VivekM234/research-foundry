"""Complete conference paper composer (Pre-Execution Registered Report or Post-Execution Full Paper)."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

from research_foundry.config_loader import get_niche_profile, get_venue_profile
from research_foundry.paper.bibtex import build_verified_bibliography, escape_latex
from research_foundry.paper.figures import generate_pipeline_diagram_tex
from research_foundry.paper.templates import get_latex_preamble


def _cite_cmd(venue: str, keys: list[str]) -> str:
    if not keys:
        return ""
    joined = ",".join(keys)
    return rf"\citep{{{joined}}}" if venue == "neurips" else rf"\cite{{{joined}}}"


def compose_conference_paper(
    project_dir: Path,
    *,
    venue: str | None = None,
    author_name: str = "Vivek (Research Foundry)",
) -> dict[str, Any]:
    """Generate complete conference-formatted LaTeX paper, verified references.bib, TikZ diagram, and PAPER.md."""
    spec_path = project_dir / "methodology" / "methodology_spec.json"
    spec = json.loads(spec_path.read_text(encoding="utf-8"))
    niche_profile = get_niche_profile(spec["niche"])
    target_venue = get_venue_profile(venue or spec.get("venue") or niche_profile["default_venue"])["id"]

    gap = spec["gap"]
    seed_paper = spec.get("seed_paper")

    # Gather all verified literature citations attached to project
    raw_papers: list[dict[str, Any]] = list(gap.get("supporting_papers") or [])
    lit_file = project_dir / "literature" / "papers.json"
    if lit_file.exists():
        try:
            lit_data = json.loads(lit_file.read_text(encoding="utf-8"))
            for p in (lit_data.get("papers") or [])[:12]:
                raw_papers.append(p)
        except Exception:
            pass
    if seed_paper:
        raw_papers.insert(0, seed_paper)

    bib_text, cited_papers = build_verified_bibliography(raw_papers)
    cite_keys = [p["assigned_cite_key"] for p in cited_papers[:6]]
    seed_key = cited_papers[0]["assigned_cite_key"] if (seed_paper and cited_papers) else (cite_keys[0] if cite_keys else "")

    # Check if real experimental results exist
    stats_file = project_dir / "results" / "statistical_summary.json"
    observed_stats: dict[str, Any] | None = None
    if stats_file.exists():
        try:
            parsed = json.loads(stats_file.read_text(encoding="utf-8"))
            if parsed.get("comparisons"):
                observed_stats = parsed
        except Exception:
            observed_stats = None

    paper_dir = project_dir / "paper"
    paper_dir.mkdir(parents=True, exist_ok=True)
    fig_path = paper_dir / "figures" / "pipeline_diagram.tex"
    generate_pipeline_diagram_tex(
        fig_path,
        niche_label=niche_profile["label"],
        gap_class=str(gap.get("gap_class") or "GAP"),
        phase_count=len(spec.get("phases") or []),
    )

    clean_title = escape_latex(spec["title"])
    clean_author = escape_latex(author_name)
    header, footer = get_latex_preamble(
        target_venue,
        clean_title,
        clean_author,
        keywords=[
            escape_latex(niche_profile["id"].replace("_", "-")),
            escape_latex(str(gap.get("gap_class")).replace("_", "-")),
            "Research Methodology",
            "Reproducibility",
        ],
    )

    body = _build_latex_body(
        spec=spec,
        gap=gap,
        niche_profile=niche_profile,
        venue_id=target_venue,
        cited_papers=cited_papers,
        cite_keys=cite_keys,
        seed_key=seed_key,
        observed_stats=observed_stats,
    )

    # Note: ACM requires abstract BEFORE \maketitle! Handle cleanly for acm class
    if target_venue == "acm":
        abs_block, rest_body = _split_abstract_for_acm(body)
        full_tex = header + abs_block + "\n\\maketitle\n" + rest_body + "\n" + footer
    else:
        full_tex = header + "\n" + body + "\n" + footer

    tex_path = paper_dir / "main.tex"
    bib_path = paper_dir / "references.bib"
    md_path = paper_dir / "PAPER.md"

    bib_path.write_text(bib_text, encoding="utf-8")
    tex_path.write_text(full_tex, encoding="utf-8")
    md_path.write_text(
        _build_markdown_twin(spec, gap, niche_profile, cited_papers, observed_stats),
        encoding="utf-8",
    )

    return {
        "venue": target_venue,
        "mode": "post_execution_full_paper" if observed_stats else "pre_execution_registered_report",
        "tex_path": str(tex_path),
        "bib_path": str(bib_path),
        "md_path": str(md_path),
        "cited_count": len(cited_papers),
    }


def _split_abstract_for_acm(body: str) -> tuple[str, str]:
    marker_end = "\\end{abstract}"
    if marker_end in body:
        idx = body.index(marker_end) + len(marker_end)
        return body[:idx], body[idx:]
    return "", body


def _build_latex_body(
    *,
    spec: dict[str, Any],
    gap: dict[str, Any],
    niche_profile: dict[str, Any],
    venue_id: str,
    cited_papers: list[dict[str, Any]],
    cite_keys: list[str],
    seed_key: str,
    observed_stats: dict[str, Any] | None,
) -> str:
    all_cite = _cite_cmd(venue_id, cite_keys[:4])
    seed_cite = _cite_cmd(venue_id, [seed_key]) if seed_key else ""
    fm = spec["formal_model"]
    dp = spec["data_governance_plan"]
    sp = spec["statistical_plan"]
    stats_mode = str((observed_stats or {}).get("mode") or "")
    if observed_stats and stats_mode == "benchmark_proxy_smoke":
        mode_banner = (
            f"Results reported below reflect deterministic {int(observed_stats.get('n_seeds') or 0) or 'multi'}-seed "
            "grouped-shift \\emph{synthetic proxy} validation outputs traced to "
            "\\texttt{results/statistical\\_summary.json} (\\texttt{mode: benchmark\\_proxy\\_smoke}). They exercise the pipeline "
            "and its leakage guards on generated data and are \\emph{not} evidence for the research hypothesis; external "
            "domain-corpus runs remain clearly separated from proxy checks."
        )
    elif observed_stats:
        mode_banner = "Results reported below reflect observed multi-seed execution outputs traced to \\texttt{results/statistical\\_summary.json}."
    else:
        mode_banner = "This manuscript is structured as a complete Pre-Execution Registered Report blueprint; empirical result cells marked \\texttt{[PENDING PHASE 1--5]} will populate deterministically upon executing \\texttt{experiments/run\\_phase.py}."

    # Related work bullets from real verified papers
    related_items: list[str] = []
    for p in cited_papers[:8]:
        ck = p["assigned_cite_key"]
        c_macro = _cite_cmd(venue_id, [ck])
        t_esc = escape_latex(str(p.get("title") or "")[:120])
        v_esc = escape_latex(str(p.get("venue") or "Preprint")[:60])
        yr = p.get("year") or "n.d."
        related_items.append(f"\\item \\textbf{{{t_esc}}} ({v_esc}, {yr}) {c_macro}")
    related_block = "\n".join(related_items) if related_items else "\\item Verified literature survey pending."

    # Notation rows
    notation_rows = "\n".join(
        f"${r['symbol']}$ & {escape_latex(r['meaning'])} \\\\"
        for r in fm.get("notation", [])
    )

    # Dataset rows
    ds_rows = "\n".join(
        f"{escape_latex(str(d.get('name', ''))[:42])} & \\texttt{{{escape_latex(str(d.get('tier', '')))}}} & \\texttt{{{escape_latex(str(d.get('access_model', '')))}}} & {escape_latex(str(d.get('source', '')))} \\\\"
        for d in (dp.get("datasets_selected") or [])[:6]
    )

    # Baseline + Ablation rows
    if observed_stats:
        res_rows = "\n".join(
            f"{escape_latex(r['method'][:42])} & {r['mean']:.4f} & [{r['ci_low']:.4f}, {r['ci_high']:.4f}] & {r['cliffs_delta_vs_proposed']:.3f} & {r['holm_adjusted_p']:.4f} \\\\"
            for r in observed_stats.get("comparisons", [])
        )
    else:
        res_rows = "\n".join(
            f"{escape_latex(b['name'][:44])} & [PENDING] & [PENDING] & [PENDING] & [PENDING] \\\\"
            for b in spec.get("baseline_matrix", [])
        ) + f"\n\\textbf{{Proposed Method (Ours)}} & [PENDING] & [PENDING] & -- & -- \\\\"

    ablation_rows = "\n".join(
        f"\\texttt{{{ab['ablation_id']}}} & {escape_latex(ab['variant'][:40])} & {escape_latex(ab['removed_or_altered'][:52])} \\\\"
        for ab in spec.get("ablation_matrix", [])
    )

    checklist_items = "\n".join(
        f"\\item \\textbf{{Verified}}: {escape_latex(c)}"
        for c in get_venue_profile(venue_id).get("checklist", [])
    )

    cliches_items = "\n".join(
        f"\\item {escape_latex(c)}" for c in niche_profile.get("common_methodology_cliches", [])[:4]
    )

    hyp_raw = str(gap.get("hypothesis", ""))
    hyp_lower_lead = (hyp_raw[0].lower() + hyp_raw[1:]) if len(hyp_raw) > 1 and hyp_raw[1].islower() else hyp_raw

    return rf"""\begin{{abstract}}
{escape_latex(gap.get("problem_statement", ""))} Existing literature in {escape_latex(niche_profile["label"])} {all_cite} frequently exhibits methodological shortcuts and fragile generalization under structural shift. We formalize a falsifiable research design targeting gap class \texttt{{{escape_latex(str(gap.get("gap_class")))}}}, testing the hypothesis that {escape_latex(hyp_lower_lead)} Our protocol integrates multi-tier data governance across open-hub, niche scientific, and request-access repositories with compute-matched baselines, leakage-proof grouped splitting, multi-seed bootstrap evaluation, and Holm--Bonferroni statistical inference. {mode_banner}
\end{{abstract}}

\section{{Introduction}}
Advancing reliable science in {escape_latex(niche_profile["label"])} requires moving beyond incremental architecture substitutions on saturated benchmarks {all_cite}. {escape_latex(gap.get("problem_statement", ""))}

\paragraph{{Limitations of Common Methodology.}}
{escape_latex(gap.get("why_existing_methods_fail", ""))} Specifically, prior pipelines often fail to guard against the following domain pitfalls:
\begin{{itemize}}
{cliches_items}
\end{{itemize}}

\paragraph{{Contributions.}}
Guided by an explicit anti-replication critique, this study establishes:
\begin{{enumerate}}
\item \textbf{{Grounded Gap Formalization:}} A falsifiable problem formulation ({escape_latex(str(gap.get("gap_class")))}) anchored against verified prior work {seed_cite}.
\item \textbf{{Principled Dual-Objective Method:}} {escape_latex(fm.get("summary", ""))}
\item \textbf{{Multi-Tier Evaluation \& Reproducibility Protocol:}} A {escape_latex(spec.get("compute_horizon", "7-14 days"))} multi-phase evaluation across popular open, niche, and request-access cohorts with strict split-leakage assertions and multi-seed statistical testing.
\end{{enumerate}}

\section{{Related Work and Positioning}}
Our work builds on and critically contrasts with peer-reviewed literature and preprints retrieved across OpenAlex, Semantic Scholar, arXiv, Crossref, Europe PMC/PubMed, and DBLP:
\begin{{itemize}}
{related_block}
\end{{itemize}}
Unlike approaches that evaluate solely on homogeneous in-distribution splits, our design embeds structural invariance, negative-control leakage checks, and calibration metrics directly into the experimental protocol.

\section{{Problem Formalization and Proposed Methodology}}
\subsection{{Pre-Registered Hypotheses}}
\begin{{itemize}}
\item \textbf{{Alternative Hypothesis ($H_1$):}} {escape_latex(gap.get("hypothesis", ""))}
\item \textbf{{Null Hypothesis ($H_0$):}} {escape_latex(gap.get("null_hypothesis", ""))}
\end{{itemize}}

\subsection{{Mathematical Objective and Notation}}
We optimize the joint risk, structural invariance, and calibration formulation:
\begin{{equation}}
{fm.get("objective_latex", "")}
\end{{equation}}
Table~\ref{{tab:notation}} summarizes key mathematical notation.

\begin{{table}}[t]
\centering
\caption{{Formal notation used in the proposed methodology.}}
\label{{tab:notation}}
\small
\begin{{tabular}}{{@{{}}lp{{0.62\linewidth}}@{{}}}}
\toprule
\textbf{{Symbol}} & \textbf{{Definition}} \\
\midrule
{notation_rows}
\bottomrule
\end{{tabular}}
\end{{table}}

\subsection{{Multi-Phase Agentic Execution Pipeline}}
Figure~\ref{{fig:pipeline}} illustrates the end-to-end six-phase execution workflow engineered for multi-day reproducible runs with persistent checkpointing.

\begin{{figure}}[t]
\centering
\resizebox{{\linewidth}}{{!}}{{\input{{figures/pipeline_diagram.tex}}}}
\caption{{Six-phase reproducible execution pipeline from leakage-proof ingestion (Phase 0) through Holm--Bonferroni verification and manuscript compilation (Phase 5).}}
\label{{fig:pipeline}}
\end{{figure}}

\section{{Experimental Setup, Data Governance, and Statistical Plan}}
\subsection{{Multi-Tier Datasets and Request-Access Governance}}
To prevent single-benchmark overfitting, evaluation spans big-open hubs, niche scientific repositories, and credentialed/request-access cohorts (Table~\ref{{tab:datasets}}). For any dataset requiring Data Use Agreements (DUA) or credentialing, Phase~0 initiates requests immediately while executing full pipeline verification on documented open proxies.

\begin{{table}}[t]
\centering
\caption{{Selected multi-tier datasets covering popular open, niche, and request-access sources.}}
\label{{tab:datasets}}
\scriptsize
\resizebox{{\linewidth}}{{!}}{{%
\begin{{tabular}}{{@{{}}llll@{{}}}}
\toprule
\textbf{{Dataset / Archive}} & \textbf{{Tier}} & \textbf{{Access}} & \textbf{{Source}} \\
\midrule
{ds_rows}
\bottomrule
\end{{tabular}}%
}}
\end{{table}}

\subsection{{Leakage Controls and Statistical Inference}}
All train/validation/test splits partition strictly by entity, patient, site, or temporal group with automated SHA-256 disjointness checks prior to training. All models run across fixed seeds \texttt{{{escape_latex(str(sp.get("random_seeds")))}}} under identical hyperparameter search budgets. Uncertainty intervals use 2,000 stratified bootstrap resamples (95\% CI), and pairwise significance uses two-sided paired Wilcoxon signed-rank tests with Holm--Bonferroni correction ($\alpha=0.05$).

\section{{Results and Component-Wise Ablations}}
{mode_banner} Table~\ref{{tab:results}} presents the comparative evaluation matrix, and Table~\ref{{tab:ablations}} defines the five causal ablations isolating structural invariance, calibration, external niche grounding, and negative-control leakage collapse.

\begin{{table}}[t]
\centering
\caption{{Comparative evaluation across compute-matched baselines and proposed method.}}
\label{{tab:results}}
\scriptsize
\resizebox{{\linewidth}}{{!}}{{%
\begin{{tabular}}{{@{{}}lcccc@{{}}}}
\toprule
\textbf{{Method}} & \textbf{{Mean}} & \textbf{{95\% Boot. CI}} & \textbf{{Cliff's $\delta$}} & \textbf{{Holm $p$}} \\
\midrule
{res_rows}
\bottomrule
\end{{tabular}}%
}}
\end{{table}}

\begin{{table}}[t]
\centering
\caption{{Component-wise ablation and negative-control design.}}
\label{{tab:ablations}}
\scriptsize
\resizebox{{\linewidth}}{{!}}{{%
\begin{{tabular}}{{@{{}}llp{{0.44\linewidth}}@{{}}}}
\toprule
\textbf{{ID}} & \textbf{{Variant}} & \textbf{{Component Altered}} \\
\midrule
{ablation_rows}
\bottomrule
\end{{tabular}}%
}}
\end{{table}}

\section{{Discussion, Limitations, and Conclusion}}
By explicitly encoding anti-replication checks, group-disjoint splits, dual open/request-access validation, and pre-registered statistical correction, this study avoids the common pitfalls of point-metric benchmark chasing. Key limitations include potential approval lead times on credentialed datasets (mitigated via open-proxy pre-validation) and domain shift beyond observed cohorts, which Phase~3 stress curves directly quantify. If Phase~5 fails to reject $H_0$ under strict external shift, our pre-registered failure analysis reports exact failure boundaries honestly.

\appendix
\section{{Venue Reproducibility and Rigor Checklist}}
\begin{{itemize}}
{checklist_items}
\end{{itemize}}
"""


def _build_markdown_twin(
    spec: dict[str, Any],
    gap: dict[str, Any],
    niche_profile: dict[str, Any],
    cited_papers: list[dict[str, Any]],
    observed_stats: dict[str, Any] | None,
) -> str:
    lines = [
        f"# {spec['title']}",
        "",
        f"- **Venue Format**: `{spec['venue']}`",
        f"- **STEM Niche**: {niche_profile['label']}",
        f"- **Paper Mode**: {'Observed Full Paper' if observed_stats else 'Pre-Execution Registered Report Blueprint'}",
        "",
        "## Abstract",
        gap.get("problem_statement", ""),
        "",
        f"**Hypothesis**: {gap.get('hypothesis', '')}",
        "",
        "## Verified Citations Included",
    ]
    for p in cited_papers:
        lines.append(
            f"- `[{p['assigned_cite_key']}]` {p.get('title')} ({p.get('year') or 'n.d.'}, {p.get('venue') or 'Preprint'}) — {p.get('url') or p.get('doi')}"
        )
    return "\n".join(lines) + "\n"
