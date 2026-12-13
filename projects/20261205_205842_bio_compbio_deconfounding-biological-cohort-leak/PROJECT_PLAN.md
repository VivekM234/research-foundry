# Research Project Action Plan — Deconfounding Biological & Cohort Leakage in Conformal Uncertainty Clinical Ehr Drift via Multi-Site & Request-Access Validation

**Slug:** `20261205_205842_bio_compbio_deconfounding-biological-cohort-leak`  
**Gap ID & Class:** `GAP-03` (`CONFOUNDER_AND_LEAKAGE_COLLAPSE`)  
**Target Venue:** `NATURE_IMRAD` · **Estimated Horizon:** `5-10 days`  
**Scores:** Overall `0.907` · Novelty `0.91` · Feasibility `0.9` · Rigor `0.91`

---

## Anti-Replication & Scientific Rigor Guardrails
> Explicitly embeds a negative-control confounding check and grouped/temporal split invariant.

## Stage 1 — Gap Discovery & Critique (Initial Hunt Saved)
- [x] Literature triangulation saved in `literature/papers.json`
- [x] Candidate gaps & novelty audit saved in `literature/gaps.json`
- [ ] Review selected gap (`GAP-03`) and confirm or switch candidates in the **Gap** tab.

## Stage 2 — Datasets & Split Integrity
- [request_access] **PhysioNet MIMIC-IV & MIMIC-IV-ED / Waveform** — Create free PhysioNet account -> complete CITI 'Data or Specimens Only Research' training -> submit credentialing verification -> sign PhysioNet Data Use Agreement (DUA).
- [niche_open] **OpenNeuro (BIDS Brain & Neurophysiology Archive)** — Public BIDS datasets downloadable directly via S3/HTTPS/DataLad with zero registration.
- [request_access] **NCI Genomic Data Commons (TCGA / TARGET) Controlled & Open Access** — Open-tier gene expression, somatic aggregate counts, and clinical metadata are instant-access via GDC API. Raw germline BAM/FASTQ requires dbGaP Authorized Access + eRA Commons + IRB/SO sign-off.
- [request_access] **UK Biobank Research Analysis Platform** — Register institutional researcher profile -> submit project scope & ethics/material transfer agreement -> pay/apply for tier access (student fee waivers available).
- [request_access] **Alzheimer's Disease Neuroimaging Initiative (ADNI)** — Complete online LONI IDA data access application + accept ADNI Data Use Agreement detailing scientific objective.
- [big_open] **HuggingFace Hub (Open & Gated Datasets)** — Instant API/parquet download for open datasets; click-through license/research-purpose request form for gated datasets (free HuggingFace token).
- [request_access] **FM-AD (Foundation Medicine Adult Cancer Clinical Dataset (FM-AD))** — Open tier via GDC API; controlled raw sequencing via dbGaP Authorized Access + eRA Commons.
- [big_open] **Clinical and Fetal MRI Maturation Features with Machine Learning for Neurodevelopmental Outcome Prediction in Fetal Ventriculomegaly: An Exploratory Single-Centre Cohort Study** — Direct HTTP/API download.
- [ ] Acquire Big-Open + Niche-Open datasets (or file DUA requests for restricted cohorts).
- [ ] Verify zero overlap across splits (`datasets/splits/split_audit.json`).

## Stage 3 — Multi-Day Experimental Execution (Phases 0–5)
Run Phases 0–5 incrementally (`--skip-completed` caches finished phases so nothing runs twice unnecessarily):
- Required Baselines:
- Leakage-prone standard random-split reproduction (diagnostic baseline)
- Grouped-split unadjusted SOTA model
- Propensity / linear residual deconfounding baseline
- Domain-adversarial baseline
- [ ] Run proxy benchmark verification (Phases 0–5) to validate leakage & Holm-Bonferroni statistics harness.
- [ ] Execute `methodology/AGENT_RUNBOOK.md` on the real acquired datasets (compute-matched, >=10 paired seeds).
- [ ] Run `python experiments/stats_eval.py` to refresh `results/statistical_summary.json`.

## Stage 4 — Final Conference Paper & Submission Gate
- [ ] Re-draft & compile PDF via `python -m research_foundry draft-paper --project-dir 20261205_205842_bio_compbio_deconfounding-biological-cohort-leak --compile`
- [ ] Confirm zero `[PENDING]` cells and verify `paper/main.pdf` + `paper/references.bib`.
