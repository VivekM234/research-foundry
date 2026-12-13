"""Resumable multi-phase experiment orchestrator for this research project."""

from __future__ import annotations

import argparse
import json
from pathlib import Path

from research_foundry.phase_executor import run_project_phase


def main() -> int:
    parser = argparse.ArgumentParser(description="Run a methodology phase with checkpointing and leakage checks.")
    parser.add_argument("--phase", type=int, required=True, choices=[0, 1, 2, 3, 4, 5])
    parser.add_argument("--project-dir", default=".")
    parser.add_argument("--seeds", type=int, nargs="+", default=[11, 23, 37, 53, 71])
    parser.add_argument("--smoke-test", action="store_true", help="Verify split guards and metrics pipeline schema only.")
    args = parser.parse_args()

    proj = Path(args.project_dir).resolve()
    payload = run_project_phase(proj, args.phase, seeds=args.seeds, smoke_test=args.smoke_test)
    print(json.dumps(payload, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
