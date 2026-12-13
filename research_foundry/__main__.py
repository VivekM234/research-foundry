"""Allow `python -m research_foundry ...` execution."""

from research_foundry.cli import main

if __name__ == "__main__":
    raise SystemExit(main())
