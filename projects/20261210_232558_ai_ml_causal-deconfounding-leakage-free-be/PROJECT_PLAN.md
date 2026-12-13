# Research Project Action Plan — Causal Deconfounding & Leakage-Free Benchmarking for Biomolecules And Modeling Under Adversarial Shift

**Slug:** `20261210_232558_ai_ml_causal-deconfounding-leakage-free-be`  
**Gap ID & Class:** `GAP-03` (`CONFOUNDER_AND_LEAKAGE_COLLAPSE`)  
**Target Venue:** `IEEE` · **Estimated Horizon:** `5-10 days`  
**Scores:** Overall `0.907` · Novelty `0.91` · Feasibility `0.9` · Rigor `0.91`

---

## Anti-Replication & Scientific Rigor Guardrails
> Explicitly embeds a negative-control confounding check and grouped/temporal split invariant.

## Stage 1 — Gap Discovery & Critique (Initial Hunt Saved)
- [x] Literature triangulation saved in `literature/papers.json`
- [x] Candidate gaps & novelty audit saved in `literature/gaps.json`
- [ ] Review selected gap (`GAP-03`) and confirm or switch candidates in the **Gap** tab.

## Stage 2 — Datasets & Split Integrity
- [niche_open] **CISA KEV CVE-2026-136858: JetBrains TeamCity Authorization Bypass Through User-Controlled Key Vulnerabilit** — https://nvd.nist.gov/vuln/detail/CVE-2026-136858
- [niche_open] **CISA KEV CVE-2026-147577: Fortinet FortiAnalyzer and FortiManager Improper Authentication Vulnerability** — https://nvd.nist.gov/vuln/detail/CVE-2026-147577
- [niche_open] **CISA KEV CVE-2026-105519: Microsoft Windows Improper Resolution of Path Equivalence Vulnerability** — https://nvd.nist.gov/vuln/detail/CVE-2026-105519
- [niche_open] **CISA KEV CVE-2026-23871: Meta Platforms WhatsApp Improper Input Validation Vulnerability** — https://nvd.nist.gov/vuln/detail/CVE-2026-23871
- [niche_open] **CISA KEV CVE-2026-52910: Linux Kernel BPF Reuseport Race Condition Vulnerability** — https://nvd.nist.gov/vuln/detail/CVE-2026-52910
- [niche_open] **CISA KEV CVE-2026-145717: F5 BIG-IP APM Improper Neutralization of Directives in Dynamically Evaluated Cod** — https://nvd.nist.gov/vuln/detail/CVE-2026-145717
- [niche_open] **CISA KEV CVE-2026-144435: F5 AI Guardrails and Red Team Server-Side Request Forgery Vulnerability** — https://nvd.nist.gov/vuln/detail/CVE-2026-144435
- [niche_open] **CISA KEV CVE-2026-131530: Cisco Secure Email Gateway Improper Neutralization of Directives in Dynamically ** — https://nvd.nist.gov/vuln/detail/CVE-2026-131530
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
- [ ] Re-draft & compile PDF via `python -m research_foundry draft-paper --project-dir 20261210_232558_ai_ml_causal-deconfounding-leakage-free-be --compile`
- [ ] Confirm zero `[PENDING]` cells and verify `paper/main.pdf` + `paper/references.bib`.
