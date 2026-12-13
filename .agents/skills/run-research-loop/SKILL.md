---
name: run-research-loop
description: >-
  Execute a generated Research Foundry methodology autonomously phase-by-phase (Phases 0-5)
  with checkpointing, leakage gates, multi-seed runs, and verified statistical aggregation.
---

# Autonomous Research Execution Loop Skill

Use this skill when executing a generated project's `methodology/AGENT_RUNBOOK.md`.

## Steps

1. Read `projects/<slug>/methodology/AGENT_RUNBOOK.md` and `projects/<slug>/methodology/execution_plan.json`.
2. **Phase 0**: Download open datasets (and verify DUA/proxy status), implement domain split logic inside `experiments/`, and assert zero group/entity leakage.
3. **Phases 1–4**: Implement and run the baseline matrix, proposed model, OOD/stress sweeps, and all 5 ablations across fixed seeds `[11, 23, 37, 53, 71]` with checkpoints under `results/checkpoints/`.
4. **Phase 5**: Write observed multi-seed arrays into `results/metrics.json` (`mode: "observed"`), run:
   ```powershell
   python projects/<slug>/experiments/stats_eval.py --results-dir projects/<slug>/results --out projects/<slug>/results/statistical_summary.json
   python -m research_foundry draft-paper --project-dir projects/<slug> --compile
   ```
5. Never alter or fabricate numbers in `statistical_summary.json`. Report null or negative findings faithfully.
