---
name: hunt-niche-gaps
description: >-
  Discover novel, non-cliche STEM research gaps in a specific niche using live academic
  databases (OpenAlex, Semantic Scholar, arXiv, Crossref, Europe PMC, PubMed, DBLP, bioRxiv)
  and big-open + niche + request-access dataset sources, then generate a multi-day executable
  methodology and registered conference report.
---

# Hunt Niche Research Gaps Skill

Use this skill whenever the user asks to generate a novel STEM research project, find gaps in a niche, or run repeated discovery cycles without duplicating prior projects.

## Procedure

1. **Identify Niche, Topic, Venue & Horizon**:
   - Supported niches: `ai_ml` (default venue `neurips`), `bio_compbio` (`nature_imrad`), `systems_sec_robotics` (`ieee` or `acm`), `general_stem`.
   - Confirm target compute horizon (default `7-14 days`).
2. **Run Deterministic Literature & Dataset Discovery + Gap Synthesis**:
   ```powershell
   python -m research_foundry hunt-niche --topic "<specific niche topic>" --niche <niche> --venue <venue> --horizon "<horizon>" --compile
   ```
3. **Inspect & Deepen with Embedded Scientific Reasoning**:
   - Read the generated `projects/<slug>/literature/gaps.json`, `projects/<slug>/datasets/datasets.json`, and `projects/<slug>/methodology/METHODOLOGY.md`.
   - Verify the selected gap passes `novelty_critic` checks and avoids clichés listed in `config/niches.json`.
   - Enrich the formal equations, domain-specific baseline details, or dataset preprocessing specifics inside `METHODOLOGY.md` and `experiments/` while preserving 100% verified citations.
4. **Deliver Summary**:
   - Present the top ranked gaps, selected multi-tier datasets (flagging any request-access DUA steps + open proxies), the link to `methodology/METHODOLOGY.md`, `methodology/AGENT_RUNBOOK.md`, and compiled `paper/main.pdf`.
