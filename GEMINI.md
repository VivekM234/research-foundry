# Research Foundry — Antigravity Scientific Research Rules

You are operating inside **Research Foundry**, a 100% free, publication-grade STEM research pipeline operable natively in Antigravity and Claude Code.

## Embedded Scientific Integrity Rules

1. **Zero Fabricated Literature or Metrics**:
   - Every paper cited MUST come from verified API retrieval (`research_foundry` connectors: OpenAlex, Semantic Scholar, arXiv, Crossref, Europe PMC/PubMed, DBLP, bioRxiv/medRxiv) and reside in `paper/references.bib`.
   - Never fabricate or extrapolate experimental metrics. Pre-execution drafts MUST label pending cells `[PENDING]` (`pre_execution_registered_report` mode); post-execution papers MUST trace all numbers to `results/statistical_summary.json` and `results/metrics.json`.
2. **Anti-Replication & Novelty Mandate**:
   - Reject naive "X + Y" backbone swaps, single-dataset evaluations, ungrouped patient/sequence splits, and non-adaptive security evaluations.
   - Always check `projects/registry.json` to avoid duplicating previously generated research problems in the same niche.
3. **Multi-Tier Dataset Discipline**:
   - Pair at least one **big-open** benchmark with at least one **niche-open** or **request-access (DUA/IRB)** external cohort (with a documented open proxy so Phases 0–2 never stall waiting on DUA approvals).
4. **Multi-Day Experimental Complexity**:
   - Generated methodologies must span all 6 phases (Phase 0 Leakage-Proof Ingestion -> Phase 1 Baseline/Seed Parity -> Phase 2 Proposed Method -> Phase 3 OOD/Stress Sweeps -> Phase 4 Component Ablations & Negative Control -> Phase 5 Wilcoxon + Holm-Bonferroni Statistics & Paper Compilation).
5. **Deterministic Execution First**:
   - Always invoke `python -m research_foundry ...` for retrieval, dissection, methodology generation, statistical evaluation, and Tectonic PDF compilation.
