"""Statistical rigor module: bootstrap CIs, paired Wilcoxon, Holm-Bonferroni correction, ECE, and leakage guards."""

from __future__ import annotations

import argparse
import json
from pathlib import Path
from typing import Any

import numpy as np
from scipy import stats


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


def bootstrap_ci(values: list[float], n_boot: int = 2000, alpha: float = 0.05, seed: int = 42) -> dict[str, float]:
    arr = np.asarray(values, dtype=float)
    rng = np.random.default_rng(seed)
    if len(arr) == 0:
        return {"mean": 0.0, "std": 0.0, "ci_low": 0.0, "ci_high": 0.0}
    if len(arr) == 1:
        v = float(arr[0])
        return {"mean": v, "std": 0.0, "ci_low": v, "ci_high": v}
    boots = np.array([np.mean(rng.choice(arr, size=len(arr), replace=True)) for _ in range(n_boot)])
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


def summarize_results(metrics_path: Path) -> dict[str, Any]:
    raw = json.loads(metrics_path.read_text(encoding="utf-8"))
    methods: dict[str, list[float]] = raw.get("seed_scores", {})
    proposed_name = raw.get("proposed_method", "proposed")
    proposed_vals = methods.get(proposed_name, [])

    table_rows: list[dict[str, Any]] = []
    raw_pvals: list[float] = []
    comp_names: list[str] = []

    for name, vals in methods.items():
        stats_dict = bootstrap_ci(vals)
        pval = 1.0
        delta = 0.0
        if name != proposed_name and len(vals) == len(proposed_vals) and len(vals) >= 2:
            try:
                _, pval = stats.wilcoxon(proposed_vals, vals, zero_method="zsplit")
            except Exception:
                pval = 1.0
            delta = cliffs_delta(proposed_vals, vals)
            raw_pvals.append(float(pval))
            comp_names.append(name)
        table_rows.append(
            {
                "method": name,
                **{k: round(v, 4) for k, v in stats_dict.items()},
                "cliffs_delta_vs_proposed": round(delta, 4),
                "raw_p": round(float(pval), 6),
            }
        )

    adj_p = holm_bonferroni(raw_pvals)
    adj_map = dict(zip(comp_names, adj_p))
    for row in table_rows:
        row["holm_adjusted_p"] = adj_map.get(row["method"], 1.0)

    return {
        "mode": raw.get("mode", "unknown"),
        "primary_metric": raw.get("primary_metric", "score"),
        "proposed_method": proposed_name,
        "comparisons": table_rows,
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
    print(json.dumps({"ok": True, "out": args.out, "mode": summary["mode"]}, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
