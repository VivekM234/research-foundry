# Embedded Scientific Integrity & Anti-Replication Rules

When designing research projects, hunting gaps, writing methodologies, or drafting conference papers in this workspace:

1. **Gap Taxonomy Grounding**: Every research gap must map cleanly to one of the 8 formal STEM archetypes (`ASSUMPTION_VIOLATION`, `METHOD_DATASET_SPARSITY`, `CONFOUNDER_AND_LEAKAGE_COLLAPSE`, `SCALE_AND_PARETO_WALL`, `CROSS_REGIME_TRANSFER_FAILURE`, `UNRESOLVED_SEED_LIMITATION`, `METRIC_OBJECTIVE_MISALIGNMENT`, `MULTIMODAL_CROSS_DOMAIN_SYNTHESIS`) and declare explicit falsifiable hypotheses ($H_1$ and $H_0$).
2. **Anti-Cliché Check**: Explicitly refuse methodologies that simply replicate standard pipelines (e.g., random row splits on patient/sequence data, non-adaptive threat tests, single-seed evaluation, or uncalibrated point accuracy).
3. **Evidence Traceability**: Never invent DOIs, arXiv IDs, authors, or metric numbers. Cite exclusively from `literature/papers.json` / `paper/references.bib` and report empirical values strictly from `results/statistical_summary.json`.
4. **Tectonic Compilation Gate**: Every generated paper must pass `verify_citations` (zero missing keys) and compile cleanly to `paper/main.pdf` via `tectonic`.
