"""Statistical rigor module: bootstrap CIs, paired Wilcoxon, Holm-Bonferroni correction, ECE, and leakage guards.

This file is the single source of truth. It is copied verbatim into every project as
``experiments/stats_eval.py`` so each project stays runnable stand-alone (numpy + scipy only).
"""

from __future__ import annotations

import argparse
import json
from pathlib import Path
from typing import Any

import numpy as np
from scipy import stats

ALPHA = 0.05


def assert_disjoint_groups(train_groups: list[Any], val_groups: list[Any], test_groups: list[Any]) -> None:
    s_tr, s_va, s_te = set(train_groups), set(val_groups), set(test_groups)
    overlap = (s_tr & s_va) | (s_tr & s_te) | (s_va & s_te)
    if overlap:
        raise AssertionError(f"Split leakage detected across {len(overlap)} group identifiers!")


def expected_calibration_error(y_true: np.ndarray, y_prob: np.ndarray, n_bins: int = 10) -> float:
    bins = np.linspace(0.0, 1.0, n_bins + 1)
    ece = 0.0
    n = len(y_true)
    if n == 0:
        return 0.0
    for i in range(n_bins):
        mask = (y_prob >= bins[i]) & (y_prob <= bins[i + 1] if i == n_bins - 1 else y_prob < bins[i + 1])
        if np.any(mask):
            acc = float(np.mean(y_true[mask]))
            conf = float(np.mean(y_prob[mask]))
            ece += (np.sum(mask) / n) * abs(acc - conf)
    return float(ece)


def bootstrap_ci(values: list[float], n_boot: int = 2000, alpha: float = ALPHA, seed: int = 42) -> dict[str, float]:
    arr = np.asarray(values, dtype=float)
    if len(arr) == 0:
        return {"mean": 0.0, "std": 0.0, "ci_low": 0.0, "ci_high": 0.0}
    if len(arr) == 1:
        v = float(arr[0])
        return {"mean": v, "std": 0.0, "ci_low": v, "ci_high": v}
    rng = np.random.default_rng(seed)
    boots = rng.choice(arr, size=(n_boot, len(arr)), replace=True).mean(axis=1)
    return {
        "mean": float(np.mean(arr)),
        "std": float(np.std(arr, ddof=1)),
        "ci_low": float(np.quantile(boots, alpha / 2)),
        "ci_high": float(np.quantile(boots, 1 - alpha / 2)),
    }


def holm_bonferroni(p_values: list[float]) -> list[float]:
    m = len(p_values)
    if m == 0:
        return []
    indexed = sorted(enumerate(p_values), key=lambda x: x[1])
    adjusted = [0.0] * m
    running_max = 0.0
    for rank, (orig_idx, p) in enumerate(indexed):
        adj = min(1.0, (m - rank) * p)
        running_max = max(running_max, adj)
        adjusted[orig_idx] = round(running_max, 6)
    return adjusted


def cliffs_delta(x: list[float], y: list[float]) -> float:
    nx, ny = len(x), len(y)
    if nx == 0 or ny == 0:
        return 0.0
    gt = sum(1 for a in x for b in y if a > b)
    lt = sum(1 for a in x for b in y if a < b)
    return float((gt - lt) / (nx * ny))


def min_achievable_wilcoxon_p(n_pairs: int) -> float:
    """Smallest two-sided p a paired Wilcoxon test can return with ``n_pairs`` untied pairs: 2 / 2**n.

    With 5 seeds this is 0.0625 > 0.05, so *no* result can ever be significant, regardless of effect size.
    """
    if n_pairs < 1:
        return 1.0
    return min(1.0, 2.0 / (2.0**n_pairs))


def _paired_p(proposed: list[float], other: list[float]) -> float:
    diffs = np.asarray(proposed, dtype=float) - np.asarray(other, dtype=float)
    if not np.any(diffs != 0):
        return 1.0
    try:
        return float(stats.wilcoxon(proposed, other, zero_method="zsplit").pvalue)
    except Exception:
        return 1.0


def summarize_results(metrics_path: Path, alpha: float = ALPHA) -> dict[str, Any]:
    raw = json.loads(metrics_path.read_text(encoding="utf-8"))
    methods: dict[str, list[float]] = raw.get("seed_scores", {})
    proposed_name = raw.get("proposed_method", "proposed")
    proposed_vals = methods.get(proposed_name, [])
    n_seeds = len(proposed_vals)
    floor_p = min_achievable_wilcoxon_p(n_seeds)
    underpowered = floor_p >= alpha

    rows: list[dict[str, Any]] = []
    raw_pvals: list[float] = []
    comp_names: list[str] = []

    for name, vals in methods.items():
        ci = bootstrap_ci(vals)
        pval, delta, diff = 1.0, 0.0, 0.0
        if name != proposed_name and len(vals) == n_seeds and n_seeds >= 2:
            pval = _paired_p(proposed_vals, vals)
            delta = cliffs_delta(proposed_vals, vals)
            diff = float(np.mean(proposed_vals) - np.mean(vals))
            raw_pvals.append(pval)
            comp_names.append(name)
        rows.append(
            {
                "method": name,
                "n": len(vals),
                **{k: round(v, 4) for k, v in ci.items()},
                "mean_diff_vs_proposed": round(diff, 4),
                "cliffs_delta_vs_proposed": round(delta, 4),
                "raw_p": round(pval, 6),
            }
        )

    adj_map = dict(zip(comp_names, holm_bonferroni(raw_pvals)))
    for row in rows:
        is_comparison = row["method"] in adj_map
        row["holm_adjusted_p"] = adj_map.get(row["method"], 1.0)
        row["is_comparison"] = is_comparison
        row["significant_holm"] = bool(is_comparison and row["holm_adjusted_p"] < alpha)

    warnings: list[str] = []
    if underpowered:
        warnings.append(
            f"Only {n_seeds} paired seeds: the smallest p a Wilcoxon signed-rank test can reach is {floor_p:.4f} "
            f"(>= alpha {alpha}), so no comparison can be significant. Use >= 6 seeds (>= 8 recommended)."
        )

    return {
        "mode": raw.get("mode", "unknown"),
        "primary_metric": raw.get("primary_metric", "score"),
        "proposed_method": proposed_name,
        "data_source": raw.get("data_source", "unknown"),
        "caveats": raw.get("caveats", []),
        "n_seeds": n_seeds,
        "alpha": alpha,
        "min_achievable_p": round(floor_p, 6),
        "underpowered": underpowered,
        "warnings": warnings,
        "comparisons": rows,
    }


def main() -> int:
    parser = argparse.ArgumentParser(description="Compute statistical summaries and Holm-Bonferroni corrected tests.")
    parser.add_argument("--results-dir", default="results")
    parser.add_argument("--out", default="results/statistical_summary.json")
    args = parser.parse_args()
    metrics_file = Path(args.results_dir) / "metrics.json"
    if not metrics_file.exists():
        print(json.dumps({"ok": False, "error": f"Missing {metrics_file}"}))
        return 1
    summary = summarize_results(metrics_file)
    Path(args.out).write_text(json.dumps(summary, indent=2), encoding="utf-8")
    print(json.dumps({"ok": True, "out": args.out, "mode": summary["mode"], "warnings": summary["warnings"]}, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
