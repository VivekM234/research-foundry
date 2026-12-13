# Research Project Action Plan — Breaking Stationarity & Independence Assumptions in Biomolecules via Stress-Tested Conformal Uncertainty Quantification

**Slug:** `20261211_005602_bio_compbio_breaking-stationarity-independence-a`  
**Gap ID & Class:** `GAP-01` (`ASSUMPTION_VIOLATION`)  
**Target Venue:** `NEURIPS` · **Estimated Horizon:** `6-10 days`  
**Scores:** Overall `0.903` · Novelty `0.9` · Feasibility `0.9` · Rigor `0.91`

---

## Anti-Replication & Scientific Rigor Guardrails
> Strictly prohibits single-split accuracy reporting or naive X+Y concatenation; mandates 5-seed paired testing, grouped split verification, and OOD intensity sweeps.

## Stage 1 — Gap Discovery & Critique (Initial Hunt Saved)
- [x] Literature triangulation saved in `literature/papers.json`
- [x] Candidate gaps & novelty audit saved in `literature/gaps.json`
- [ ] Review selected gap (`GAP-01`) and confirm or switch candidates in the **Gap** tab.

## Stage 2 — Datasets & Split Integrity
- [niche_open] **GSE324510: Uncovering essential RNA components of fusion oncoprotein condensates using bicon-seq [CUT&Run]** — curl -O https://ftp.ncbi.nlm.nih.gov/geo/series/GSE324nnn/GSE324510/matrix/GSE324510_series_matrix.txt.gz
- [niche_open] **GSE324509: Uncovering essential RNA components of fusion oncoprotein condensates using bicon-seq [ATAC-seq]** — curl -O https://ftp.ncbi.nlm.nih.gov/geo/series/GSE324nnn/GSE324509/matrix/GSE324509_series_matrix.txt.gz
- [niche_open] **GSE304449: Uncovering essential RNA components of fusion oncoprotein condensates using bicon-seq [bicon_seq_2]** — curl -O https://ftp.ncbi.nlm.nih.gov/geo/series/GSE304nnn/GSE304449/matrix/GSE304449_series_matrix.txt.gz
- [niche_open] **GSE304306: Uncovering essential RNA components of fusion oncoprotein condensates using bicon-seq [rna_seq]** — curl -O https://ftp.ncbi.nlm.nih.gov/geo/series/GSE304nnn/GSE304306/matrix/GSE304306_series_matrix.txt.gz
- [niche_open] **GSE304304: Uncovering essential RNA components of fusion oncoprotein condensates using bicon-seq [bicon_seq_1]** — curl -O https://ftp.ncbi.nlm.nih.gov/geo/series/GSE304nnn/GSE304304/matrix/GSE304304_series_matrix.txt.gz
- [niche_open] **Data from: The importance of phytoplankton biomolecule availability for secondary production** — https://datadryad.org/stash/dataset/doi%3A10.5061/dryad.v6p45
- [niche_open] **Data from: Describing complex structure-function relationships in biomolecules at equilibrium** — https://datadryad.org/stash/dataset/doi%3A10.5061/dryad.rr4xgxd5b
- [niche_open] **Data from: Pushing Raman spectroscopy over the edge: purported signatures of organic molecules in fossil animals are instrumental artefacts** — https://datadryad.org/stash/dataset/doi%3A10.5061/dryad.280gb5mp0
- [ ] Acquire Big-Open + Niche-Open datasets (or file DUA requests for restricted cohorts).
- [ ] Verify zero overlap across splits (`datasets/splits/split_audit.json`).

## Stage 3 — Multi-Day Experimental Execution (Phases 0–5)
Run Phases 0–5 incrementally (`--skip-completed` caches finished phases so nothing runs twice unnecessarily):
- Required Baselines:
- Standard empirical risk / classical baseline (conformal uncertainty quantification)
- Published SOTA representation learning baseline (reproduced with matched compute)
- Domain-adapted / post-hoc temperature-scaled baseline
- Ablated variant removing structural invariance penalty
- [ ] Run proxy benchmark verification (Phases 0–5) to validate leakage & Holm-Bonferroni statistics harness.
- [ ] Execute `methodology/AGENT_RUNBOOK.md` on the real acquired datasets (compute-matched, >=10 paired seeds).
- [ ] Run `python experiments/stats_eval.py` to refresh `results/statistical_summary.json`.

## Stage 4 — Final Conference Paper & Submission Gate
- [ ] Re-draft & compile PDF via `python -m research_foundry draft-paper --project-dir 20261211_005602_bio_compbio_breaking-stationarity-independence-a --compile`
- [ ] Confirm zero `[PENDING]` cells and verify `paper/main.pdf` + `paper/references.bib`.
