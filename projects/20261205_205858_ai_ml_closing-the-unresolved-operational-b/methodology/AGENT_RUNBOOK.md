# Agentic Execution Runbook: Closing the Unresolved Operational Bottleneck in 'Adaptive Conformal Inference Under Distribution Shif...' via Structural Regularization & Stress Testing

This runbook decomposes the methodology into deterministic phases that Antigravity or Claude Code can execute sequentially.

## Global Invariants
1. Never fabricate empirical metrics. Only write real measured values into `results/metrics.json`.
2. Enforce Phase-0 grouped/temporal split checks before any training.
3. Checkpoint every seed under `results/checkpoints/` so multi-day runs resume cleanly.
4. Mark pre-execution numbers vs observed runs explicitly in `results/metrics.json` (`mode: 'observed'` vs `'smoke_test'`).

## Execution Phases
### PHASE-0: Data Acquisition, DUA Submission & Leakage-Proof Ingestion
- Duration: Days 1-2 (plus async DUA approval if request-access datasets apply)
- Gate: Zero entity overlap across splits (assert len(train_groups & test_groups) == 0) + manifest JSON written.
- Command: `python experiments/run_phase.py --phase 0 --project-dir .`

### PHASE-1: Faithful Baseline & Seed Paper Reproduction
- Duration: Days 2-4
- Gate: All baseline runs complete across 5 seeds with reproducible metrics JSON and zero NaN/diverged runs.
- Command: `python experiments/run_phase.py --phase 1 --seeds 11 23 37 53 71`

### PHASE-2: Core Proposed Method Implementation & Compute-Matched Tuning
- Duration: Days 4-7
- Gate: Training converges deterministically; negative-control leakage probe collapses as expected; checkpoints verified.
- Command: `python experiments/run_phase.py --phase 2 --seeds 11 23 37 53 71`

### PHASE-3: Multi-Regime OOD, Niche Cohort & Adaptive Stress Sweeps
- Duration: Days 7-10
- Gate: Full stress-curve & external-cohort JSON tables generated for all baselines and proposed method.
- Command: `python experiments/run_phase.py --phase 3`

### PHASE-4: Component-Wise Ablation & Mechanistic Error Decomposition
- Duration: Days 10-12
- Gate: Every architectural/loss component's marginal delta (with 95% CI) recorded cleanly.
- Command: `python experiments/run_phase.py --phase 4`

### PHASE-5: Statistical Significance, Artifact Packaging & Conference Paper Compilation
- Duration: Days 12-14
- Gate: Zero unresolved LaTeX citations, 100% metrics trace back to `results/statistical_summary.json`, and `paper/main.pdf` compiles cleanly.
- Command: `python experiments/stats_eval.py --results-dir results --out results/statistical_summary.json`
