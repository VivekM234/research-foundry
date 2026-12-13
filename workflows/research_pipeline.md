# SOP: End-to-End STEM Niche & Seed-Paper Research Pipeline

1. **Gap Discovery**:
   - Niche mode: `python -m research_foundry hunt-niche --topic "<topic>" --niche <niche> --venue <venue> --compile`
   - Seed-paper mode: `python -m research_foundry hunt-paper --paper "<paper>" --niche <niche> --venue <venue> --compile`
2. **Critique & Deepen**:
   - Audit `projects/<slug>/literature/gaps.json` and `projects/<slug>/methodology/METHODOLOGY.md` using `.agents/rules/scientific-rigor.md`.
3. **Execute Multi-Day Study**:
   - Follow `projects/<slug>/methodology/AGENT_RUNBOOK.md` Phases 0 through 5 with checkpointing.
4. **Statistical Verification & Final Publication**:
   - Execute `python projects/<slug>/experiments/stats_eval.py` -> regenerate & compile via `python -m research_foundry draft-paper --project-dir projects/<slug> --compile`.
