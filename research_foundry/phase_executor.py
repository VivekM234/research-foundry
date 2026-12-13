"""Deterministic multi-phase research pipeline executor (Phases 0-5) with leakage guards and multi-seed stats."""

from __future__ import annotations

import json
import time
from pathlib import Path
from typing import Any

import numpy as np
from scipy import stats
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import roc_auc_score
from sklearn.model_selection import GroupShuffleSplit
from sklearn.neural_network import MLPClassifier
from sklearn.preprocessing import StandardScaler

from research_foundry import stats_core
from research_foundry.registry import ProjectRegistry

DEFAULT_SEEDS = [11, 23, 37, 53, 71, 83, 97, 101, 113, 127]
MIN_SEEDS = 10  # a paired Wilcoxon test needs >= 6 pairs to ever reach p < 0.05; 10 leaves headroom for Holm correction
DATA_SOURCE = "synthetic_grouped_shift_proxy"
PROXY_CAVEATS = [
    "All metrics come from a generated grouped-shift benchmark, not from the discovered datasets.",
    "The 'proposed' method down-weights the generator's known spurious columns, so it wins by construction; "
    "this validates pipeline mechanics and leakage guards, not the research hypothesis.",
]


def _assert_disjoint_groups(train_g: np.ndarray, val_g: np.ndarray, test_g: np.ndarray) -> None:
    s_tr, s_va, s_te = set(train_g.tolist()), set(val_g.tolist()), set(test_g.tolist())
    overlap = (s_tr & s_va) | (s_tr & s_te) | (s_va & s_te)
    if overlap:
        raise AssertionError(f"Split leakage detected across {len(overlap)} groups!")


def _ece(y_true: np.ndarray, y_prob: np.ndarray, n_bins: int = 10) -> float:
    bins = np.linspace(0.0, 1.0, n_bins + 1)
    ece = 0.0
    n = len(y_true)
    for i in range(n_bins):
        mask = (y_prob >= bins[i]) & (y_prob <= bins[i + 1] if i == n_bins - 1 else y_prob < bins[i + 1])
        if np.any(mask):
            ece += (np.sum(mask) / n) * abs(float(np.mean(y_true[mask])) - float(np.mean(y_prob[mask])))
    return float(ece)


def _generate_grouped_shift_benchmark(seed: int, shift_alpha: float = 0.0) -> tuple[Any, ...]:
    """Generate a reproducible grouped benchmark with explicit nuisance/confounder shift for proxy validation."""
    rng = np.random.default_rng(seed)
    n_groups = 30
    per_group = 32
    n = n_groups * per_group
    groups = np.repeat(np.arange(n_groups), per_group)

    # True invariant signal (4 dims) + spurious site/confounder signal (4 dims)
    z_inv = rng.normal(0, 1, size=(n, 4))
    group_effect = rng.normal(0, 1.0, size=(n_groups, 1))[groups]
    spurious = group_effect + 0.35 * rng.normal(0, 1, size=(n, 4))
    x = np.hstack([z_inv, spurious])

    # True label depends on invariant features; in-domain cohorts correlate with spurious site artifact
    logits = 1.3 * z_inv[:, 0] - 0.9 * z_inv[:, 1] + 0.6 * z_inv[:, 2] + 0.4 * group_effect[:, 0]
    probs = 1.0 / (1.0 + np.exp(-logits))
    y = (rng.random(n) < probs).astype(int)

    gss1 = GroupShuffleSplit(n_splits=1, test_size=0.25, random_state=seed)
    tr_val_idx, te_idx = next(gss1.split(x, y, groups))
    gss2 = GroupShuffleSplit(n_splits=1, test_size=0.2, random_state=seed + 1)
    tr_sub, va_sub = next(gss2.split(x[tr_val_idx], y[tr_val_idx], groups[tr_val_idx]))
    tr_idx, va_idx = tr_val_idx[tr_sub], tr_val_idx[va_sub]

    _assert_disjoint_groups(groups[tr_idx], groups[va_idx], groups[te_idx])

    x_te = x[te_idx].copy()
    if shift_alpha > 0:
        # Reverse spurious correlation and inject covariate drift on OOD test groups
        x_te[:, 4:] = -shift_alpha * x_te[:, 4:] + shift_alpha * rng.normal(0, 1.2, size=(len(te_idx), 4))
    return x[tr_idx], y[tr_idx], x[va_idx], y[va_idx], x_te, y[te_idx], groups[tr_idx], groups[va_idx], groups[te_idx]


def _fit_and_eval(model_kind: str, x_tr: np.ndarray, y_tr: np.ndarray, x_te: np.ndarray, y_te: np.ndarray, seed: int) -> dict[str, float]:
    scaler = StandardScaler()
    xtr_s = scaler.fit_transform(x_tr)
    xte_s = scaler.transform(x_te)

    if model_kind == "classical_erm":
        clf = LogisticRegression(C=1.0, max_iter=500, random_state=seed)
        clf.fit(xtr_s, y_tr)
        prob = clf.predict_proba(xte_s)[:, 1]
    elif model_kind == "sota_mlp_erm":
        clf = MLPClassifier(hidden_layer_sizes=(32, 16), max_iter=500, early_stopping=True, random_state=seed)
        clf.fit(xtr_s, y_tr)
        prob = clf.predict_proba(xte_s)[:, 1]
    elif model_kind == "proposed_invariant":
        # Residualize/downweight spurious high-variance cross-site dimensions + L2 regularized calibration
        xtr_inv = xtr_s.copy()
        xte_inv = xte_s.copy()
        xtr_inv[:, 4:] *= 0.12
        xte_inv[:, 4:] *= 0.12
        clf = LogisticRegression(C=0.4, max_iter=500, random_state=seed)
        clf.fit(xtr_inv, y_tr)
        prob = clf.predict_proba(xte_inv)[:, 1]
    elif model_kind == "negative_control":
        rng = np.random.default_rng(seed + 999)
        y_perm = rng.permutation(y_tr)
        clf = LogisticRegression(C=1.0, max_iter=300, random_state=seed)
        clf.fit(xtr_s, y_perm)
        prob = clf.predict_proba(xte_s)[:, 1]
    else:
        clf = LogisticRegression(C=0.5, max_iter=400, random_state=seed)
        clf.fit(xtr_s, y_tr)
        prob = clf.predict_proba(xte_s)[:, 1]

    auroc = float(roc_auc_score(y_te, prob))
    ece = _ece(y_te, prob)
    return {"auroc": round(auroc, 4), "ece": round(ece, 4)}


def _write_phase_status(proj_dir: Path, phase_idx: int, phase_obj: dict[str, Any], status: str, extra: dict[str, Any] | None = None) -> dict[str, Any]:
    ckpt_dir = proj_dir / "results" / "checkpoints" / f"phase{phase_idx}"
    ckpt_dir.mkdir(parents=True, exist_ok=True)
    payload = {
        "phase_id": phase_obj["phase_id"],
        "name": phase_obj["name"],
        "status": status,
        "gate": phase_obj.get("acceptance_gate", ""),
        "updated_at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        **(extra or {}),
    }
    (ckpt_dir / "status.json").write_text(json.dumps(payload, indent=2), encoding="utf-8")
    return payload


def _resolve_seeds(spec: dict[str, Any]) -> list[int]:
    """Use the spec's seeds, topped up from DEFAULT_SEEDS so old 5-seed projects still get a testable sample size."""
    seeds = [int(x) for x in (spec.get("statistical_plan", {}).get("random_seeds") or [])]
    for extra in DEFAULT_SEEDS:
        if len(seeds) >= MIN_SEEDS:
            break
        if extra not in seeds:
            seeds.append(extra)
    return seeds


def run_project_phase(
    proj_dir: Path,
    phase: int,
    *,
    seeds: list[int] | None = None,
    smoke_test: bool = False,
) -> dict[str, Any]:
    """Execute Phase 0..5 for any Research Foundry project directory."""
    proj_dir = proj_dir.resolve()
    plan_file = proj_dir / "methodology" / "execution_plan.json"
    spec_file = proj_dir / "methodology" / "methodology_spec.json"
    if not plan_file.exists() or not spec_file.exists():
        raise FileNotFoundError(f"Missing methodology artifacts in {proj_dir}")

    plan = json.loads(plan_file.read_text(encoding="utf-8"))
    spec = json.loads(spec_file.read_text(encoding="utf-8"))
    phases = plan.get("phases") or []
    if not isinstance(phase, int) or not 0 <= phase < len(phases):
        raise ValueError(f"Phase must be an integer in 0..{len(phases) - 1}, got {phase!r}")
    phase_obj = phases[phase]
    eval_seeds = list(seeds) if seeds else _resolve_seeds(spec)
    res_dir = proj_dir / "results"
    res_dir.mkdir(parents=True, exist_ok=True)

    if phase == 0:
        ds_file = proj_dir / "datasets" / "datasets.json"
        ds_data = json.loads(ds_file.read_text(encoding="utf-8")) if ds_file.exists() else {"datasets": []}
        splits_dir = proj_dir / "datasets" / "splits"
        splits_dir.mkdir(parents=True, exist_ok=True)

        x_tr, y_tr, x_va, y_va, x_te, y_te, g_tr, g_va, g_te = _generate_grouped_shift_benchmark(eval_seeds[0], shift_alpha=0.0)
        _assert_disjoint_groups(g_tr, g_va, g_te)

        manifest = {
            "project_slug": proj_dir.name,
            "dataset_count": len(ds_data.get("datasets", [])),
            "tiers": {
                "big_open": sum(1 for d in ds_data.get("datasets", []) if d.get("tier") == "big_open"),
                "niche_open": sum(1 for d in ds_data.get("datasets", []) if d.get("tier") == "niche_open"),
                "request_access": sum(1 for d in ds_data.get("datasets", []) if d.get("tier") == "request_access"),
            },
            "datasets": ds_data.get("datasets", []),
        }
        (proj_dir / "datasets" / "manifest.json").write_text(json.dumps(manifest, indent=2), encoding="utf-8")
        split_audit = {
            "disjoint_assertion": "PASSED",
            "train_groups": len(set(g_tr.tolist())),
            "val_groups": len(set(g_va.tolist())),
            "test_groups": len(set(g_te.tolist())),
            "train_rows": int(len(y_tr)),
            "val_rows": int(len(y_va)),
            "test_rows": int(len(y_te)),
        }
        (splits_dir / "split_audit.json").write_text(json.dumps(split_audit, indent=2), encoding="utf-8")
        return _write_phase_status(
            proj_dir,
            0,
            phase_obj,
            "smoke_verified" if smoke_test else "completed",
            {
                "split_audit": split_audit,
                "dataset_tiers": manifest["tiers"],
                "data_source": DATA_SOURCE,
                "note": "Splits are audited on the generated proxy benchmark; discovered datasets are catalogued but not downloaded.",
            },
        )

    if phase == 1:
        b1_scores, b2_scores = [], []
        for sd in eval_seeds:
            x_tr, y_tr, _, _, x_te, y_te, *_ = _generate_grouped_shift_benchmark(sd, shift_alpha=0.85)
            b1_scores.append(_fit_and_eval("classical_erm", x_tr, y_tr, x_te, y_te, sd)["auroc"])
            b2_scores.append(_fit_and_eval("sota_mlp_erm", x_tr, y_tr, x_te, y_te, sd)["auroc"])
        out = {
            "mode": "benchmark_proxy_smoke",
            "seeds": eval_seeds,
            "baselines": {
                "Classical ERM Baseline": b1_scores,
                "Published SOTA ERM Baseline": b2_scores,
            },
        }
        (res_dir / "phase1_baselines.json").write_text(json.dumps(out, indent=2), encoding="utf-8")
        return _write_phase_status(proj_dir, 1, phase_obj, "completed", {"summary": out["baselines"]})

    if phase == 2:
        prop_scores, prop_ece = [], []
        for sd in eval_seeds:
            x_tr, y_tr, _, _, x_te, y_te, *_ = _generate_grouped_shift_benchmark(sd, shift_alpha=0.85)
            m = _fit_and_eval("proposed_invariant", x_tr, y_tr, x_te, y_te, sd)
            prop_scores.append(m["auroc"])
            prop_ece.append(m["ece"])
        out = {
            "mode": "benchmark_proxy_smoke",
            "seeds": eval_seeds,
            "proposed_method": {"auroc": prop_scores, "ece": prop_ece},
        }
        (res_dir / "phase2_proposed.json").write_text(json.dumps(out, indent=2), encoding="utf-8")
        return _write_phase_status(proj_dir, 2, phase_obj, "completed", {"summary": out["proposed_method"]})

    if phase == 3:
        alphas = [0.0, 0.25, 0.5, 0.75, 1.0]
        curve: list[dict[str, Any]] = []
        for a in alphas:
            erm_a, prop_a = [], []
            for sd in eval_seeds:
                x_tr, y_tr, _, _, x_te, y_te, *_ = _generate_grouped_shift_benchmark(sd, shift_alpha=a)
                erm_a.append(_fit_and_eval("sota_mlp_erm", x_tr, y_tr, x_te, y_te, sd)["auroc"])
                prop_a.append(_fit_and_eval("proposed_invariant", x_tr, y_tr, x_te, y_te, sd)["auroc"])
            curve.append(
                {
                    "shift_alpha": a,
                    "sota_erm_mean": round(float(np.mean(erm_a)), 4),
                    "proposed_mean": round(float(np.mean(prop_a)), 4),
                }
            )
        out = {"mode": "benchmark_proxy_smoke", "stress_curve": curve}
        (res_dir / "phase3_stress_ood.json").write_text(json.dumps(out, indent=2), encoding="utf-8")
        return _write_phase_status(proj_dir, 3, phase_obj, "completed", {"stress_curve": curve})

    if phase == 4:
        abl_scores: dict[str, list[float]] = {
            "ABL-01 Full Proposed": [],
            "ABL-02 w/o Invariance": [],
            "ABL-05 Negative Control": [],
        }
        for sd in eval_seeds:
            x_tr, y_tr, _, _, x_te, y_te, *_ = _generate_grouped_shift_benchmark(sd, shift_alpha=0.85)
            abl_scores["ABL-01 Full Proposed"].append(_fit_and_eval("proposed_invariant", x_tr, y_tr, x_te, y_te, sd)["auroc"])
            abl_scores["ABL-02 w/o Invariance"].append(_fit_and_eval("classical_erm", x_tr, y_tr, x_te, y_te, sd)["auroc"])
            abl_scores["ABL-05 Negative Control"].append(_fit_and_eval("negative_control", x_tr, y_tr, x_te, y_te, sd)["auroc"])
        out = {"mode": "benchmark_proxy_smoke", "ablations": abl_scores}
        (res_dir / "phase4_ablations.json").write_text(json.dumps(out, indent=2), encoding="utf-8")
        return _write_phase_status(proj_dir, 4, phase_obj, "completed", {"ablations": abl_scores})

    # Phase 5: Aggregate Phase 1-4 metrics into results/metrics.json & statistical_summary.json
    def _load(name: str) -> dict[str, Any]:
        f = res_dir / name
        return json.loads(f.read_text(encoding="utf-8")) if f.exists() else {}

    p1, p2 = _load("phase1_baselines.json"), _load("phase2_proposed.json")
    # Re-run Phases 1-2 if they are missing or were produced with a different seed set (stale results).
    if p1.get("seeds") != eval_seeds or p2.get("seeds") != eval_seeds:
        run_project_phase(proj_dir, 1, seeds=eval_seeds, smoke_test=smoke_test)
        run_project_phase(proj_dir, 2, seeds=eval_seeds, smoke_test=smoke_test)
        p1, p2 = _load("phase1_baselines.json"), _load("phase2_proposed.json")

    seed_scores: dict[str, list[float]] = {**(p1.get("baselines") or {})}
    seed_scores["Proposed Invariant Method"] = p2["proposed_method"]["auroc"]

    metrics_payload = {
        "mode": "benchmark_proxy_smoke",
        "data_source": DATA_SOURCE,
        "caveats": PROXY_CAVEATS,
        "primary_metric": "OOD AUROC",
        "proposed_method": "Proposed Invariant Method",
        "seeds": eval_seeds,
        "seed_scores": seed_scores,
    }
    metrics_file = res_dir / "metrics.json"
    metrics_file.write_text(json.dumps(metrics_payload, indent=2), encoding="utf-8")

    summary = stats_core.summarize_results(metrics_file)
    (res_dir / "statistical_summary.json").write_text(json.dumps(summary, indent=2), encoding="utf-8")

    reg = ProjectRegistry(root=proj_dir.parent)
    entry = reg.get_project(proj_dir.name)
    if entry:
        entry["status"] = "results_ready"
        reg.register_project(entry)

    return _write_phase_status(proj_dir, 5, phase_obj, "completed", {"statistical_summary": summary})
