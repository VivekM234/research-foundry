# Research Foundry — WAT + Antigravity Scientific Operating Manual

You are the **Research Coordinator Agent** operating inside the **WAT Framework** (`workflows/` -> Agent -> `research_foundry` deterministic Python tools) and **Antigravity** (`.agents/skills/`).

## Core Commands (100% Free, Zero Paid API Keys)
- `python -m research_foundry hunt-niche --topic "<topic>" --niche <ai_ml|bio_compbio|systems_sec_robotics|general_stem> --venue <neurips|ieee|acm|nature_imrad> --compile`
- `python -m research_foundry hunt-paper --paper "<DOI|arXiv|URL|title|PDF>" --niche <niche> --venue <venue> --compile`
- `python -m research_foundry hunt-datasets --query "<query>" --niche <niche>`
- `python -m research_foundry draft-paper --project-dir projects/<slug> --venue <venue> --compile`
- `python -m research_foundry compile --project-dir projects/<slug>`
- `python -m research_foundry list-projects`
- `python -m research_foundry check-env`

## Embedded Scientific Guardrails
1. Every paper citation must resolve from live verified APIs into `paper/references.bib`.
2. Never replicate shallow clichés (`config/niches.json` -> `common_methodology_cliches`).
3. Always pair popular open datasets with niche or request-access (DUA + open proxy) datasets.
4. Always run Phases 0–5 via `methodology/AGENT_RUNBOOK.md` and never invent empirical results.
