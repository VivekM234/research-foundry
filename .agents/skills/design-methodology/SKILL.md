---
name: design-methodology
description: >-
  Design or upgrade an exhaustive, multi-page, agent-executable STEM research methodology
  with mathematical formalization, DUA/open dataset governance, leakage checks, 6-phase
  multi-day schedule, component ablations, and pre-registered statistical testing.
---

# Design Multi-Day Methodology Skill

Use this skill when creating or upgrading a project's methodology so an agentic workflow can execute it over several days or weeks cleanly.

## Steps

1. Run or swap gap index if needed:
   ```powershell
   python -m research_foundry design-methodology --project-dir projects/<slug> --gap-index <idx> --venue <venue> --horizon "<horizon>"
   ```
2. Audit `projects/<slug>/methodology/METHODOLOGY.md` and `projects/<slug>/methodology/AGENT_RUNBOOK.md`:
   - Confirm Phase 0 enforces group-disjoint split assertions (`assert_disjoint_groups`) and initiates any request-access DUA workflows with open proxy fallbacks.
   - Confirm Phase 3 spans OOD/cross-cohort/adaptive stress sweeps.
   - Confirm Phase 4 includes negative-control permutation checks (`ABL-05`).
   - Confirm Phase 5 computes 5-seed bootstrap 95% CIs, paired Wilcoxon tests, and Holm-Bonferroni corrections.
3. Smoke-test Phase 0 & stats pipeline before long runs:
   ```powershell
   python projects/<slug>/experiments/run_phase.py --phase 0 --project-dir projects/<slug> --smoke-test
   ```
