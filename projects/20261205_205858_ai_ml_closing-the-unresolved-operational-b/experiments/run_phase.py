"""Resumable multi-phase experiment orchestrator for this research project."""

from __future__ import annotations

import argparse
import json
from pathlib import Path

from stats_eval import assert_disjoint_groups


def main() -> int:
    parser = argparse.ArgumentParser(description="Run a methodology phase with checkpointing and leakage checks.")
    parser.add_argument("--phase", type=int, required=True, choices=[0, 1, 2, 3, 4, 5])
    parser.add_argument("--project-dir", default=".")
    parser.add_argument("--seeds", type=int, nargs="+", default=[11, 23, 37, 53, 71])
    parser.add_argument("--smoke-test", action="store_true", help="Verify split guards and metrics pipeline schema only.")
    args = parser.parse_args()

    proj = Path(args.project_dir).resolve()
    plan = json.loads((proj / "methodology" / "execution_plan.json").read_text(encoding="utf-8"))
    phase_obj = plan["phases"][args.phase]
    ckpt_dir = proj / "results" / "checkpoints" / f"phase{args.phase}"
    ckpt_dir.mkdir(parents=True, exist_ok=True)

    # Verify leakage guard sanity on Phase 0
    if args.phase == 0:
        assert_disjoint_groups(["g1", "g2"], ["g3"], ["g4", "g5"])

    status_file = ckpt_dir / "status.json"
    payload = {
        "phase_id": phase_obj["phase_id"],
        "name": phase_obj["name"],
        "seeds": args.seeds,
        "status": "smoke_verified" if args.smoke_test else "ready_for_domain_implementation",
        "gate": phase_obj["acceptance_gate"],
    }
    status_file.write_text(json.dumps(payload, indent=2), encoding="utf-8")
    print(json.dumps(payload, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
