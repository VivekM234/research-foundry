# Research Project Action Plan — Breaking Stationarity & Independence Assumptions in Biomolecules via Stress-Tested Diffusion

**Slug:** `20261210_233901_ai_ml_breaking-stationarity-independence-a`  
**Gap ID & Class:** `GAP-01` (`ASSUMPTION_VIOLATION`)  
**Target Venue:** `IEEE` · **Estimated Horizon:** `6-10 days`  
**Scores:** Overall `0.903` · Novelty `0.9` · Feasibility `0.9` · Rigor `0.91`

---

## Anti-Replication & Scientific Rigor Guardrails
> Strictly prohibits single-split accuracy reporting or naive X+Y concatenation; mandates 5-seed paired testing, grouped split verification, and OOD intensity sweeps.

## Stage 1 — Gap Discovery & Critique (Initial Hunt Saved)
- [x] Literature triangulation saved in `literature/papers.json`
- [x] Candidate gaps & novelty audit saved in `literature/gaps.json`
- [ ] Review selected gap (`GAP-01`) and confirm or switch candidates in the **Gap** tab.

## Stage 2 — Datasets & Split Integrity
- [big_open] **toward Chemical-Group-Independent
pK<sub>a</sub> Estimation for Pharmaceutical Ingredients
and Biomolecules** — https://acs.figshare.com/articles/dataset/toward_Chemical-Group-Independent_pK_sub_a_sub_Estimation_for_Pharmaceutical_Ingredients_and_Biomolecules/35058591
- [request_access] **PDAC classical and basal-like subtype inputs: a curated registry** — Request restricted record access via Zenodo custodian form.
- [big_open] **Raw data for Ion mobility mass spectrometry imaging for in situ characterisation of phytohormone changes within Pseudomonas syringae-infected Arabidopsis thaliana** — Direct HTTP/API download.
- [niche_open] **OpenNeuro (BIDS Brain & Neurophysiology Archive)** — Public BIDS datasets downloadable directly via S3/HTTPS/DataLad with zero registration.
- [niche_open] **NIST National Vulnerability Database (NVD) & CISA KEV** — Open REST API v2.0 + JSON feeds; optional free NVD API key increases burst rate limit.
- [niche_open] **CERN Open Data Portal (CMS / ATLAS / LHCb)** — Public REST API & HTTP/XRootD downloads of multi-terabyte physics collision & simulation datasets.
- [niche_open] **The Materials Project (MPContribs / Crystal Structures)** — Register free academic/personal account -> obtain free MP API key -> query 150k+ DFT-computed materials.
- [request_access] **PhysioNet MIMIC-IV & MIMIC-IV-ED / Waveform** — Create free PhysioNet account -> complete CITI 'Data or Specimens Only Research' training -> submit credentialing verification -> sign PhysioNet Data Use Agreement (DUA).
- [ ] Acquire Big-Open + Niche-Open datasets (or file DUA requests for restricted cohorts).
- [ ] Verify zero overlap across splits (`datasets/splits/split_audit.json`).

## Stage 3 — Multi-Day Experimental Execution (Phases 0–5)
Run Phases 0–5 incrementally (`--skip-completed` caches finished phases so nothing runs twice unnecessarily):
- Required Baselines:
- Standard empirical risk / classical baseline (diffusion)
- Published SOTA molecular dynamics baseline (reproduced with matched compute)
- Domain-adapted / post-hoc temperature-scaled baseline
- Ablated variant removing structural invariance penalty
- [ ] Run proxy benchmark verification (Phases 0–5) to validate leakage & Holm-Bonferroni statistics harness.
- [ ] Execute `methodology/AGENT_RUNBOOK.md` on the real acquired datasets (compute-matched, >=10 paired seeds).
- [ ] Run `python experiments/stats_eval.py` to refresh `results/statistical_summary.json`.

## Stage 4 — Final Conference Paper & Submission Gate
- [ ] Re-draft & compile PDF via `python -m research_foundry draft-paper --project-dir 20261210_233901_ai_ml_breaking-stationarity-independence-a --compile`
- [ ] Confirm zero `[PENDING]` cells and verify `paper/main.pdf` + `paper/references.bib`.
