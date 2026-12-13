# Research Project Action Plan — Closing the Unresolved Operational Bottleneck in 'Adaptive Conformal Inference Under Distribution Shif...' via Structural Regularization & Stress Testing

**Slug:** `20261205_205858_ai_ml_closing-the-unresolved-operational-b`  
**Gap ID & Class:** `SEED-GAP-01` (`UNRESOLVED_SEED_LIMITATION`)  
**Target Venue:** `IEEE` · **Estimated Horizon:** `7-14 days`  
**Scores:** Overall `0.879` · Novelty `0.9` · Feasibility `0.84` · Rigor `0.89`

---

## Anti-Replication & Scientific Rigor Guardrails
> Requires faithful reproduction of the seed paper first on original metrics before claiming superiority on the new stress regime.

## Stage 1 — Gap Discovery & Critique (Initial Hunt Saved)
- [x] Literature triangulation saved in `literature/papers.json`
- [x] Candidate gaps & novelty audit saved in `literature/gaps.json`
- [ ] Review selected gap (`SEED-GAP-01`) and confirm or switch candidates in the **Gap** tab.

## Stage 2 — Datasets & Split Integrity
- [niche_open] **OpenNeuro (BIDS Brain & Neurophysiology Archive)** — Public BIDS datasets downloadable directly via S3/HTTPS/DataLad with zero registration.
- [niche_open] **NIST National Vulnerability Database (NVD) & CISA KEV** — Open REST API v2.0 + JSON feeds; optional free NVD API key increases burst rate limit.
- [niche_open] **CERN Open Data Portal (CMS / ATLAS / LHCb)** — Public REST API & HTTP/XRootD downloads of multi-terabyte physics collision & simulation datasets.
- [niche_open] **The Materials Project (MPContribs / Crystal Structures)** — Register free academic/personal account -> obtain free MP API key -> query 150k+ DFT-computed materials.
- [request_access] **PhysioNet MIMIC-IV & MIMIC-IV-ED / Waveform** — Create free PhysioNet account -> complete CITI 'Data or Specimens Only Research' training -> submit credentialing verification -> sign PhysioNet Data Use Agreement (DUA).
- [request_access] **NCI Genomic Data Commons (TCGA / TARGET) Controlled & Open Access** — Open-tier gene expression, somatic aggregate counts, and clinical metadata are instant-access via GDC API. Raw germline BAM/FASTQ requires dbGaP Authorized Access + eRA Commons + IRB/SO sign-off.
- [request_access] **Alzheimer's Disease Neuroimaging Initiative (ADNI)** — Complete online LONI IDA data access application + accept ADNI Data Use Agreement detailing scientific objective.
- [big_open] **HuggingFace Hub (Open & Gated Datasets)** — Instant API/parquet download for open datasets; click-through license/research-purpose request form for gated datasets (free HuggingFace token).
- [ ] Acquire Big-Open + Niche-Open datasets (or file DUA requests for restricted cohorts).
- [ ] Verify zero overlap across splits (`datasets/splits/split_audit.json`).

## Stage 3 — Multi-Day Experimental Execution (Phases 0–5)
Run Phases 0–5 incrementally (`--skip-completed` caches finished phases so nothing runs twice unnecessarily):
- Required Baselines:
- Exact reproduction of Seed Paper (gibbs2021adaptive)
- Strongest citing follow-up baseline (angelopoulos2023conformal)
- Classical / domain-standard non-neural or linear baseline
- Ablated intervention without uncertainty/structural regularizer
- [ ] Run proxy benchmark verification (Phases 0–5) to validate leakage & Holm-Bonferroni statistics harness.
- [ ] Execute `methodology/AGENT_RUNBOOK.md` on the real acquired datasets (compute-matched, >=10 paired seeds).
- [ ] Run `python experiments/stats_eval.py` to refresh `results/statistical_summary.json`.

## Stage 4 — Final Conference Paper & Submission Gate
- [ ] Re-draft & compile PDF via `python -m research_foundry draft-paper --project-dir 20261205_205858_ai_ml_closing-the-unresolved-operational-b --compile`
- [ ] Confirm zero `[PENDING]` cells and verify `paper/main.pdf` + `paper/references.bib`.
