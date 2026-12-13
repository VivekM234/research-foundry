---
name: hunt-paper-gaps
description: >-
  Dissect a specific STEM research paper (DOI, arXiv ID/URL, title, PubMed ID, or local PDF),
  analyze its full text, assumptions, limitations, backward references, and forward citations
  to identify unclosed research gaps and synthesize a multi-day extension methodology.
---

# Hunt Seed-Paper Gaps Skill

Use this skill when the user provides a specific STEM research paper (arXiv link/ID, DOI, title, or PDF path) and asks to find research gaps or build a follow-up project.

## Procedure

1. **Resolve & Dissect the Seed Paper**:
   ```powershell
   python -m research_foundry hunt-paper --paper "<DOI_or_arXiv_or_PDF_path>" --niche <niche> --venue <venue> --horizon "7-14 days" --compile
   ```
2. **Inspect Citation-Closure Audit**:
   - Read `projects/<slug>/literature/seed_dissection.json` and `projects/<slug>/literature/gaps.json`.
   - Inspect `extracted_assumptions`, `extracted_limitations`, and `citation_closure_audit` (`STILL_OPEN` vs `PARTIALLY_ADDRESSED` across citing papers).
3. **Verify Baseline Fidelity & Extension Rigor**:
   - Confirm Phase 1 includes verbatim reproduction of the seed paper before claiming superiority in Phases 2–4.
   - Refine domain-specific mathematical extensions inside `methodology/METHODOLOGY.md` and `paper/main.tex`, then re-compile via `python -m research_foundry compile --project-dir projects/<slug>`.
