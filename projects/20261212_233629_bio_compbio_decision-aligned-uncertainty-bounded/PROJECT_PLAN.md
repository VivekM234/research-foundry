# Research Project Action Plan — Decision-Aligned & Uncertainty-Bounded Optimization for Microbiology Under Compute/Operational Constraints

**Slug:** `20261212_233629_bio_compbio_decision-aligned-uncertainty-bounded`  
**Gap ID & Class:** `GAP-04` (`METRIC_OBJECTIVE_MISALIGNMENT`)  
**Target Venue:** `IEEE` · **Estimated Horizon:** `4-8 days`  
**Scores:** Overall `0.877` · Novelty `0.88` · Feasibility `0.9` · Rigor `0.85`

---

## Anti-Replication & Scientific Rigor Guardrails
> Evaluates full Pareto frontier across cost/latency/risk rather than a single fixed threshold.

## Stage 1 — Gap Discovery & Critique (Initial Hunt Saved)
- [x] Literature triangulation saved in `literature/papers.json`
- [x] Candidate gaps & novelty audit saved in `literature/gaps.json`
- [ ] Review selected gap (`GAP-04`) and confirm or switch candidates in the **Gap** tab.

## Stage 2 — Datasets & Split Integrity
- [niche_open] **U-Behavior: A method to promote spaced and interleaved retrieval practice in challenging undergraduate microbiology and biomedical sciences courses** — https://datadryad.org/stash/dataset/doi%3A10.5061/dryad.cnp5hqck8
- [big_open] **xingqiang/microbiology-opensource-filtered** — Instant load via HuggingFace datasets library or Parquet API.
- [big_open] **xingqiang/microbiology-textbook-qa** — Instant load via HuggingFace datasets library or Parquet API.
- [big_open] **xingqiang/microbiology-qa-dataset** — Instant load via HuggingFace datasets library or Parquet API.
- [big_open] **xingqiang/microbiology-qa-complete** — Instant load via HuggingFace datasets library or Parquet API.
- [big_open] **xingqiang/microbiology-llm-qa** — Instant load via HuggingFace datasets library or Parquet API.
- [niche_open] **RCSB PDB Structure 7PF7** — curl -O https://files.rcsb.org/download/7PF7.cif
- [niche_open] **RCSB PDB Structure 7PF8** — curl -O https://files.rcsb.org/download/7PF8.cif
- [ ] Acquire Big-Open + Niche-Open datasets (or file DUA requests for restricted cohorts).
- [ ] Verify zero overlap across splits (`datasets/splits/split_audit.json`).

## Stage 3 — Multi-Day Experimental Execution (Phases 0–5)
Run Phases 0–5 incrementally (`--skip-completed` caches finished phases so nothing runs twice unnecessarily):
- Required Baselines:
- Standard surrogate-trained model + post-hoc thresholding
- Conformalized baseline without cost-aware training
- Unconstrained heavyweight SOTA oracle
- [ ] Run proxy benchmark verification (Phases 0–5) to validate leakage & Holm-Bonferroni statistics harness.
- [ ] Execute `methodology/AGENT_RUNBOOK.md` on the real acquired datasets (compute-matched, >=10 paired seeds).
- [ ] Run `python experiments/stats_eval.py` to refresh `results/statistical_summary.json`.

## Stage 4 — Final Conference Paper & Submission Gate
- [ ] Re-draft & compile PDF via `python -m research_foundry draft-paper --project-dir 20261212_233629_bio_compbio_decision-aligned-uncertainty-bounded --compile`
- [ ] Confirm zero `[PENDING]` cells and verify `paper/main.pdf` + `paper/references.bib`.
