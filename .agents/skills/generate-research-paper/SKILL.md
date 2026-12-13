---
name: generate-research-paper
description: >-
  Compose and compile a full, publication-formatted STEM conference or journal paper
  (IEEE, NeurIPS/ICLR, ACM SIGCONF, Nature/PLOS IMRaD) with verified BibTeX and Tectonic PDF output.
---

# Conference Paper Authoring & Compilation Skill

Use this skill when generating, updating, or compiling a research paper from a Research Foundry project.

## Steps

1. Verify whether `projects/<slug>/results/statistical_summary.json` exists (`post_execution_full_paper` mode) or not (`pre_execution_registered_report` mode).
2. Generate LaTeX, verified BibTeX, TikZ diagram, and Markdown twin, then compile via Tectonic:
   ```powershell
   python -m research_foundry draft-paper --project-dir projects/<slug> --venue <ieee|neurips|acm|nature_imrad> --compile
   ```
3. Deepen prose, domain equations, and discussion directly in `paper/main.tex` if desired—ensuring every `\cite{...}` key exists in `paper/references.bib` and every metric matches `results/statistical_summary.json`.
4. Re-run citation check and Tectonic compilation:
   ```powershell
   python -m research_foundry compile --project-dir projects/<slug>
   ```
5. Inspect `paper/main.pdf` page count and return clickable links to `paper/main.tex`, `paper/references.bib`, and `paper/main.pdf`.
