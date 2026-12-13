# Research Foundry

A **100% free, zero-paid-API-key** STEM research discovery, multi-day/week methodology architecture, and conference paper generation & compilation pipeline built natively for **Antigravity**, **Claude Code (WAT)**, and standalone **Python 3.13 CLI**.

## Capabilities

1. **Repeatable Niche Gap Hunting (`hunt-niche`)**:
   - Queries **OpenAlex**, **Semantic Scholar**, **arXiv**, **Crossref**, **Europe PMC**, **NCBI PubMed**, **DBLP**, and **bioRxiv/medRxiv**.
   - Computes **Method × Dataset sparsity matrices**, rising concepts, and empirical limitation banks.
   - Deduplicates against `projects/registry.json` so you can generate fresh, non-overlapping research projects repeatedly.
2. **Seed-Paper Dissection & Forward-Citation Gap Closure (`hunt-paper`)**:
   - Accepts a **DOI, arXiv ID/URL, Semantic Scholar URL, PubMed ID, title, or local PDF**.
   - Extracts full-text sections (arXiv HTML / Europe PMC JATS XML / local & OA PDF via `pypdf`), backward references, and forward citations.
   - Runs a **citation-closure audit** (`STILL_OPEN` vs `PARTIALLY_ADDRESSED`) to uncover unclosed assumptions and build conference-grade extensions.
3. **Big + Niche + Request-Access Dataset Discovery (`hunt-datasets`)**:
   - Searches **popular open hubs** (HuggingFace, OpenML, Zenodo, Figshare, Harvard Dataverse, Data.gov, GitHub) AND **niche scientific repositories** (PhysioNet, NCBI GEO, NCI GDC/TCGA, RCSB PDB, ClinicalTrials.gov, NASA Earthdata CMR, Dryad, NIST NVD/CVE) + a curated **Request-Access / DUA Registry** (MIMIC-IV, dbGaP Controlled, UK Biobank, ADNI, IEEE DataPort, CRAWDAD) with open-proxy pilot fallbacks.
4. **Embedded Scientific Skills & Multi-Page Methodology Architect**:
   - Generates 10-section `methodology/METHODOLOGY.md`, `methodology/AGENT_RUNBOOK.md`, `methodology/execution_plan.json`, and runnable `experiments/` scaffolding (`run_phase.py` + `stats_eval.py` with leakage assertions, bootstrap 95% CIs, paired Wilcoxon, and Holm-Bonferroni correction).
   - Enforces embedded anti-cliché critiques across **AI/ML**, **Bioinformatics/Healthcare**, **Systems/Security/Robotics**, and **General STEM**.
5. **Conference Paper Composer & Automatic Tectonic PDF Compiler**:
   - Supports **NeurIPS/ICLR (`neurips`)**, **IEEE Conference (`ieee`)**, **ACM SIGCONF (`acm`)**, and **Nature/PLOS IMRaD (`nature_imrad`)**.
   - Generates `paper/main.tex`, 100% API-verified `paper/references.bib`, TikZ pipeline figures, and `paper/PAPER.md`, then runs a citation linter and compiles `paper/main.pdf` locally via **Tectonic 0.17.0**.

## Quickstart

### Option 1: Localhost Web Command Center (`http://127.0.0.1:8766`)
```powershell
python -m research_foundry ui
# or: python C:\Users\vivek\.gemini\antigravity\scratch\research-foundry\foundry_ui.py
```

### Option 2: PowerShell CLI (works from any directory)
```powershell
# 1. Check local Tectonic & optional free local LLM backends
python -m research_foundry check-env

# 2. Generate a novel project in a niche (with automatic PDF compilation)
python -m research_foundry hunt-niche --topic "calibrated conformal uncertainty under clinical EHR drift" --niche bio_compbio --venue nature_imrad --compile

# 3. Dissect a specific STEM paper (e.g. arXiv ID, DOI, or local PDF)
python -m research_foundry hunt-paper --paper "2310.06825" --niche ai_ml --venue neurips --compile

# 4. Search popular + niche + request-access datasets directly
python -m research_foundry hunt-datasets --query "sepsis icu time series" --niche bio_compbio

# 5. Execute Phases 0-5 and re-compile paper PDF
python -m research_foundry run-all --latest --venue ieee --compile

# 6. Re-draft & re-compile the most recent project (or pass a specific slug/path) in any format
python -m research_foundry draft-paper --latest --venue acm --compile
python -m research_foundry draft-paper --project-dir projects\<actual-slug> --venue ieee --compile
```

## Web UI notes

- Serve: `python -m research_foundry ui` (http://127.0.0.1:8766). The server only answers loopback `Host` headers and rejects cross-site POSTs.
- Rebuild the frontend after editing `research_foundry/frontend/src`: `cd research_foundry/frontend && npm install && npm run build` (outputs to `research_foundry/web/dist`).
- Niche and venue choices come from `config/` via `/api/config`, so the UI can't offer values the backend doesn't have.
- `RESEARCH_FOUNDRY_PROJECTS_DIR` moves the projects folder (handy for trying things without touching real projects).
- Design system rules (one hue, eased gradients, slashed zeros, non-wrapping buttons, 40px hit areas, focus rings, no sideways scroll, transform/opacity-only motion) are listed at the top of `frontend/src/styles/theme.css`. Set `SITE_URL` at build time to override the absolute social-preview URL (Vercel builds fill it in automatically).

## Pipeline honesty notes

- Phases 1-5 currently run on a **generated grouped-shift benchmark** (`mode: benchmark_proxy_smoke`), not on the discovered datasets. They validate the pipeline (leakage-proof splits, negative control, statistics), not your hypothesis. The proposed method down-weights the generator's known spurious columns, so it wins by construction. Metrics, the UI and the paper banner all say so.
- Default is **10 seeds**. A paired Wilcoxon test with 5 seeds cannot return p < 0.05 (minimum 0.0625), so nothing could ever be significant. `stats_core.py` is the single source of truth and is copied into each project as `experiments/stats_eval.py`.
- Projects created before this change keep their old `stats_eval.py` and 5-seed results until you re-run all phases (the UI offers a one-click re-run).
