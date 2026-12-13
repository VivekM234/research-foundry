# Research Project Action Plan — Cross-Cohort & Distribution-Shift Robustness in Microbiology Under Realistic Resource Budgets

**Slug:** `20261212_232012_bio_compbio_cross-cohort-distribution-shift-robu`  
**Gap ID & Class:** `GAP-02` (`CROSS_REGIME_TRANSFER_FAILURE`)  
**Target Venue:** `IEEE` · **Estimated Horizon:** `7-14 days`  
**Scores:** Overall `0.899` · Novelty `0.89` · Feasibility `0.9` · Rigor `0.91`

---

## Anti-Replication & Scientific Rigor Guardrails
> Enforces zero-overlap cohort splitting and worst-group + calibration evaluation rather than mean macro scores.

## Stage 1 — Gap Discovery & Critique (Initial Hunt Saved)
- [x] Literature triangulation saved in `literature/papers.json`
- [x] Candidate gaps & novelty audit saved in `literature/gaps.json`
- [ ] Review selected gap (`GAP-02`) and confirm or switch candidates in the **Gap** tab.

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
- Classical statistical / domain heuristic baseline
- Pooled SOTA backbone (standard split & ERM)
- IRM / GroupDRO invariance baseline
- Test-time adaptation without structural anchor
- [ ] Run proxy benchmark verification (Phases 0–5) to validate leakage & Holm-Bonferroni statistics harness.
- [ ] Execute `methodology/AGENT_RUNBOOK.md` on the real acquired datasets (compute-matched, >=10 paired seeds).
- [ ] Run `python experiments/stats_eval.py` to refresh `results/statistical_summary.json`.

## Stage 4 — Final Conference Paper & Submission Gate
- [ ] Re-draft & compile PDF via `python -m research_foundry draft-paper --project-dir 20261212_232012_bio_compbio_cross-cohort-distribution-shift-robu --compile`
- [ ] Confirm zero `[PENDING]` cells and verify `paper/main.pdf` + `paper/references.bib`.
