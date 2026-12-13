# Research Project Action Plan — Breaking Stationarity & Independence Assumptions in Adversarial Robustness In Edge Robotics via Stress-Tested Foundation Model

**Slug:** `20261206_145649_systems_sec_robotics_breaking-stationarity-independence-a`  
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
- [big_open] **RobustBench/robustbench** — git clone https://github.com/RobustBench/robustbench.git
- [big_open] **Wwangb/AdvT-shirt-1K** — git clone https://github.com/Wwangb/AdvT-shirt-1K.git
- [big_open] **pralab/RAID** — git clone https://github.com/pralab/RAID.git
- [big_open] **AdvSV/AdvSV.github.io** — git clone https://github.com/AdvSV/AdvSV.github.io.git
- [big_open] **stindardlogic/adversarial-robustness-dpo-100k** — Instant load via HuggingFace datasets library or Parquet API.
- [big_open] **sabaridsnfuji/repro-a-coin-flip-for-safety-llm-judges-fail-to-reliably-measure-adversarial-robustness** — Instant load via HuggingFace datasets library or Parquet API.
- [big_open] **scale-safety-research/synth_docs_honly_and_claude_situational_adversarial_robustness** — Instant load via HuggingFace datasets library or Parquet API.
- [big_open] **mathaiml5/adversarial-vision-transformers-robustness** — Instant load via HuggingFace datasets library or Parquet API.
- [ ] Acquire Big-Open + Niche-Open datasets (or file DUA requests for restricted cohorts).
- [ ] Verify zero overlap across splits (`datasets/splits/split_audit.json`).

## Stage 3 — Multi-Day Experimental Execution (Phases 0–5)
Run Phases 0–5 incrementally (`--skip-completed` caches finished phases so nothing runs twice unnecessarily):
- Required Baselines:
- Standard empirical risk / classical baseline (foundation model)
- Published SOTA reinforcement learning baseline (reproduced with matched compute)
- Domain-adapted / post-hoc temperature-scaled baseline
- Ablated variant removing structural invariance penalty
- [ ] Run proxy benchmark verification (Phases 0–5) to validate leakage & Holm-Bonferroni statistics harness.
- [ ] Execute `methodology/AGENT_RUNBOOK.md` on the real acquired datasets (compute-matched, >=10 paired seeds).
- [ ] Run `python experiments/stats_eval.py` to refresh `results/statistical_summary.json`.

## Stage 4 — Final Conference Paper & Submission Gate
- [ ] Re-draft & compile PDF via `python -m research_foundry draft-paper --project-dir 20261206_145649_systems_sec_robotics_breaking-stationarity-independence-a --compile`
- [ ] Confirm zero `[PENDING]` cells and verify `paper/main.pdf` + `paper/references.bib`.
