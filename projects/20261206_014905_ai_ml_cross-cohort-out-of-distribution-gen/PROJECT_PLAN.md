# Research Project Action Plan — Cross-Cohort & Out-of-Distribution Generalization Beyond 'Adaptive Conformal Inference Under Distributio...' Using Niche & Credentialed Benchmarks

**Slug:** `20261206_014905_ai_ml_cross-cohort-out-of-distribution-gen`  
**Gap ID & Class:** `SEED-GAP-02` (`CROSS_REGIME_TRANSFER_FAILURE`)  
**Target Venue:** `NEURIPS` · **Estimated Horizon:** `6-12 days`  
**Scores:** Overall `0.871` · Novelty `0.88` · Feasibility `0.84` · Rigor `0.89`

---

## Anti-Replication & Scientific Rigor Guardrails
> Strictly enforces disjoint external validation cohorts and reports subgroup worst-case + calibration coverage.

## Stage 1 — Gap Discovery & Critique (Initial Hunt Saved)
- [x] Literature triangulation saved in `literature/papers.json`
- [x] Candidate gaps & novelty audit saved in `literature/gaps.json`
- [ ] Review selected gap (`SEED-GAP-02`) and confirm or switch candidates in the **Gap** tab.

## Stage 2 — Datasets & Split Integrity
- [big_open] **imxinchengyou/CacheVerifier** — git clone https://github.com/imxinchengyou/CacheVerifier.git
- [niche_open] **OpenNeuro (BIDS Brain & Neurophysiology Archive)** — Public BIDS datasets downloadable directly via S3/HTTPS/DataLad with zero registration.
- [niche_open] **NIST National Vulnerability Database (NVD) & CISA KEV** — Open REST API v2.0 + JSON feeds; optional free NVD API key increases burst rate limit.
- [niche_open] **CERN Open Data Portal (CMS / ATLAS / LHCb)** — Public REST API & HTTP/XRootD downloads of multi-terabyte physics collision & simulation datasets.
- [niche_open] **The Materials Project (MPContribs / Crystal Structures)** — Register free academic/personal account -> obtain free MP API key -> query 150k+ DFT-computed materials.
- [request_access] **PhysioNet MIMIC-IV & MIMIC-IV-ED / Waveform** — Create free PhysioNet account -> complete CITI 'Data or Specimens Only Research' training -> submit credentialing verification -> sign PhysioNet Data Use Agreement (DUA).
- [request_access] **NCI Genomic Data Commons (TCGA / TARGET) Controlled & Open Access** — Open-tier gene expression, somatic aggregate counts, and clinical metadata are instant-access via GDC API. Raw germline BAM/FASTQ requires dbGaP Authorized Access + eRA Commons + IRB/SO sign-off.
- [request_access] **Alzheimer's Disease Neuroimaging Initiative (ADNI)** — Complete online LONI IDA data access application + accept ADNI Data Use Agreement detailing scientific objective.
- [ ] Acquire Big-Open + Niche-Open datasets (or file DUA requests for restricted cohorts).
- [ ] Verify zero overlap across splits (`datasets/splits/split_audit.json`).

## Stage 3 — Multi-Day Experimental Execution (Phases 0–5)
Run Phases 0–5 incrementally (`--skip-completed` caches finished phases so nothing runs twice unnecessarily):
- Required Baselines:
- Frozen/fine-tuned Seed Paper (gibbs2021adaptive)
- GroupDRO / Domain-adversarial baseline
- Post-hoc temperature scaling / Platt calibration
- [ ] Run proxy benchmark verification (Phases 0–5) to validate leakage & Holm-Bonferroni statistics harness.
- [ ] Execute `methodology/AGENT_RUNBOOK.md` on the real acquired datasets (compute-matched, >=10 paired seeds).
- [ ] Run `python experiments/stats_eval.py` to refresh `results/statistical_summary.json`.

## Stage 4 — Final Conference Paper & Submission Gate
- [ ] Re-draft & compile PDF via `python -m research_foundry draft-paper --project-dir 20261206_014905_ai_ml_cross-cohort-out-of-distribution-gen --compile`
- [ ] Confirm zero `[PENDING]` cells and verify `paper/main.pdf` + `paper/references.bib`.
