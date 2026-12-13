"""Unified multi-source literature search, deduplication, citation-graph traversal, and full-text enrichment."""

from __future__ import annotations

import concurrent.futures
import re
from pathlib import Path
from typing import Any

from research_foundry.config_loader import get_niche_profile
from research_foundry.connectors import (
    arxiv,
    biorxiv,
    crossref,
    dblp,
    europepmc_pubmed,
    openalex,
    pdf_extractor,
    semanticscholar,
)
from research_foundry.models import PaperRecord

# Lightweight scientific entity/method/dataset extractors for landscape matrices
METHOD_PATTERNS = [
    "transformer", "graph neural network", "gnn", "diffusion", "reinforcement learning", "rl",
    "contrastive learning", "federated learning", "causal inference", "conformal prediction",
    "conformal inference", "online learning", "adversarial training", "quantile regression",
    "bayesian", "monte carlo", "foundation model", "llm", "lora", "distillation",
    "mechanistic interpretability", "sparse autoencoder", "vae", "autoencoder", "xgboost",
    "random forest", "cox proportional", "survival analysis", "single-cell", "spatial transcriptomics",
    "alphafold", "molecular dynamics", "docking", "static analysis", "fuzzing", "symbolic execution",
    "formal verification", "differential privacy", "zero-knowledge", "model predictive control",
    "slam", "sim-to-real", "domain randomization", "physics-informed", "pinn", "neural operator",
    "rag", "retrieval-augmented", "multi-agent", "pruning", "quantization",
]

DATASET_CUE_PATTERNS = [
    "mimic-iii", "mimic-iv", "eicu", "tcga", "uk biobank", "physionet", "imagenet", "cifar",
    "glue", "superglue", "mmlu", "gsm8k", "humaneval", "swe-bench", "openml", "pdb",
    "alphafolddb", "uniprot", "geo", "gse", "adni", "openneuro", "nvd", "cve", "kitti",
    "nuscenes", "waymo", "librispeech", "common voice", "ogb", "molnet", "qm9", "chembL",
    "chembl", "clinicaltrials", "mnist", "shapenet", "habitat", "metaworld", "mujoco",
]


def enrich_paper_signals(paper: PaperRecord) -> PaperRecord:
    """Extract detected methods, datasets, and limitation cues from abstract + full-text sections."""
    corpus = " ".join(
        [paper.title, paper.abstract, paper.tldr, " ".join(paper.full_text_sections.values())]
    ).lower()
    method_hits = [(len(re.findall(rf"\b{re.escape(m)}\b", corpus)), m) for m in METHOD_PATTERNS]
    methods = [m for cnt, m in sorted(method_hits, key=lambda x: (-x[0], x[1])) if cnt > 0]
    ds_hits = [(len(re.findall(rf"\b{re.escape(d)}\b", corpus)), d) for d in DATASET_CUE_PATTERNS]
    datasets = [d for cnt, d in sorted(ds_hits, key=lambda x: (-x[0], x[1])) if cnt > 0]
    paper.methods_detected = list(dict.fromkeys([*methods, *paper.methods_detected]))
    paper.datasets_detected = list(dict.fromkeys([*datasets, *paper.datasets_detected]))
    lim_source = " ".join(
        [
            paper.abstract,
            paper.full_text_sections.get("limitations", ""),
            paper.full_text_sections.get("conclusion", ""),
            paper.full_text_sections.get("discussion", ""),
        ]
    )
    extracted = pdf_extractor.extract_limitation_sentences(lim_source, max_items=8)
    if extracted:
        paper.limitations_extracted = extracted
    return paper


def _merge_records(existing: PaperRecord, incoming: PaperRecord) -> PaperRecord:
    if len(incoming.abstract) > len(existing.abstract):
        existing.abstract = incoming.abstract
    if not existing.doi and incoming.doi:
        existing.doi = incoming.doi
    if not existing.arxiv_id and incoming.arxiv_id:
        existing.arxiv_id = incoming.arxiv_id
    if not existing.pmid and incoming.pmid:
        existing.pmid = incoming.pmid
    if not existing.pmcid and incoming.pmcid:
        existing.pmcid = incoming.pmcid
    if not existing.pdf_url and incoming.pdf_url:
        existing.pdf_url = incoming.pdf_url
    if not existing.venue and incoming.venue:
        existing.venue = incoming.venue
    if not existing.tldr and incoming.tldr:
        existing.tldr = incoming.tldr
    if len(incoming.authors) > len(existing.authors):
        existing.authors = incoming.authors
    existing.citation_count = max(existing.citation_count, incoming.citation_count)
    existing.influential_citation_count = max(
        existing.influential_citation_count, incoming.influential_citation_count
    )
    existing.reference_count = max(existing.reference_count, incoming.reference_count)
    existing.concepts = sorted(set(existing.concepts) | set(incoming.concepts))[:12]
    existing.raw_ids.update({k: v for k, v in incoming.raw_ids.items() if v})
    if incoming.source and incoming.source not in existing.source:
        existing.source = f"{existing.source}+{incoming.source}"
    return existing


def deduplicate_papers(papers: list[PaperRecord]) -> list[PaperRecord]:
    by_key: dict[str, PaperRecord] = {}
    for p in papers:
        if not p.title:
            continue
        k = p.canonical_key()
        if k in by_key:
            _merge_records(by_key[k], p)
        else:
            by_key[k] = p
    merged = list(by_key.values())
    for p in merged:
        enrich_paper_signals(p)
    return merged


def search_literature(
    query: str,
    *,
    niche: str = "ai_ml",
    sources: list[str] | None = None,
    per_source_limit: int = 10,
    from_year: int | None = None,
) -> dict[str, Any]:
    """Query multiple academic databases concurrently and return deduplicated, enriched papers + source diagnostics."""
    profile = get_niche_profile(niche)
    active_sources = sources or profile["paper_sources"]
    arxiv_cats = profile.get("arxiv_categories") or []

    def _run_source(src: str) -> tuple[str, list[PaperRecord], str]:
        try:
            if src == "openalex":
                return src, openalex.search_works(query, limit=per_source_limit, from_year=from_year), ""
            if src == "semanticscholar":
                return src, semanticscholar.search_papers(query, limit=per_source_limit), ""
            if src == "arxiv":
                return src, arxiv.search_arxiv(query, categories=arxiv_cats, max_results=per_source_limit), ""
            if src == "crossref":
                return src, crossref.search_crossref(query, rows=per_source_limit), ""
            if src == "europepmc":
                return src, europepmc_pubmed.search_europepmc(query, limit=per_source_limit), ""
            if src == "pubmed":
                return src, europepmc_pubmed.search_pubmed(query, limit=per_source_limit), ""
            if src == "dblp":
                return src, dblp.search_dblp(query, limit=per_source_limit), ""
            if src in ("biorxiv", "biorxiv/medrxiv"):
                return src, biorxiv.search_biorxiv_medrxiv(query, limit=per_source_limit), ""
            return src, [], f"unknown source: {src}"
        except Exception as exc:
            return src, [], str(exc)

    raw_papers: list[PaperRecord] = []
    source_stats: dict[str, dict[str, Any]] = {}
    with concurrent.futures.ThreadPoolExecutor(max_workers=min(6, len(active_sources) or 1)) as pool:
        futs = [pool.submit(_run_source, s) for s in active_sources]
        for fut in concurrent.futures.as_completed(futs):
            src, papers, err = fut.result()
            source_stats[src] = {"count": len(papers), "ok": err == "", "error": err}
            raw_papers.extend(papers)

    deduped = deduplicate_papers(raw_papers)
    q_terms = {t for t in re.findall(r"[a-z0-9]{4,}", query.lower())}
    if q_terms and len(deduped) > 4:
        filtered = [
            p
            for p in deduped
            if any(t in f"{p.title} {p.abstract}".lower() for t in q_terms)
        ]
        if len(filtered) >= 3:
            deduped = filtered
    deduped.sort(
        key=lambda p: (
            sum(1 for t in q_terms if t in f"{p.title} {p.abstract}".lower()),
            p.citation_count + 3 * p.influential_citation_count,
            p.year or 0,
        ),
        reverse=True,
    )
    return {
        "query": query,
        "niche": profile["id"],
        "total_raw": len(raw_papers),
        "total_unique": len(deduped),
        "sources": source_stats,
        "papers": deduped,
    }


def resolve_seed_paper(identifier_or_path: str, *, download_pdf: bool = True) -> dict[str, Any]:
    """Resolve a specific STEM paper (DOI, arXiv, URL, title, or local PDF) + full text + forward/backward citation graph."""
    ident = identifier_or_path.strip()
    local_path = Path(ident)
    seed: PaperRecord | None = None
    ref_oa_ids: list[str] = []

    if local_path.exists() and local_path.is_file() and local_path.suffix.lower() == ".pdf":
        full_text = pdf_extractor.extract_text_from_pdf_file(local_path, max_pages=26)
        sections = pdf_extractor.split_sections(full_text)
        first_lines = [ln.strip() for ln in full_text.splitlines() if len(ln.strip()) > 12][:6]
        guessed_title = first_lines[0] if first_lines else local_path.stem
        doi_match = re.search(r"\b(10\.\d{4,9}/[-._;()/:A-Za-z0-9]+)", full_text[:4000])
        arxiv_match = re.search(r"arXiv:(\d{4}\.\d{4,5}(?:v\d+)?)", full_text[:3000])
        seed = PaperRecord(
            uid=f"local:{local_path.stem}",
            title=guessed_title[:220],
            source="local_pdf",
            doi=doi_match.group(1).rstrip(".,)") if doi_match else "",
            arxiv_id=arxiv_match.group(1) if arxiv_match else "",
            url=str(local_path.resolve()),
            abstract=sections.get("abstract", "")[:2500],
            full_text_sections=sections,
        )
        lookup_hint = seed.doi or (f"arXiv:{seed.arxiv_id}" if seed.arxiv_id else guessed_title)
        try:
            oa_hit, ref_oa_ids = openalex.resolve_work(lookup_hint)
            if oa_hit:
                _merge_records(seed, oa_hit)
        except Exception:
            pass
    else:
        # Try arXiv direct if arXiv ID/URL
        if "arxiv.org" in ident or re.match(r"^(?:arXiv:)?\d{4}\.\d{4,5}(?:v\d+)?$", ident, re.IGNORECASE):
            clean_ax = re.sub(r"^arXiv:", "", ident, flags=re.IGNORECASE)
            try:
                seed = arxiv.lookup_arxiv(clean_ax)
            except Exception:
                seed = None
        # Resolve via OpenAlex for citation graph + OA URLs
        try:
            oa_hit, ref_oa_ids = openalex.resolve_work(ident)
            if oa_hit:
                seed = _merge_records(seed, oa_hit) if seed else oa_hit
        except Exception:
            pass
        # Enrich via Semantic Scholar (TLDR, influential citations)
        try:
            s2_hit = semanticscholar.lookup_paper(seed.doi or seed.arxiv_id or ident if seed else ident)
            if s2_hit:
                seed = _merge_records(seed, s2_hit) if seed else s2_hit
        except Exception:
            pass
        # Fallback Crossref if DOI
        if seed is None and ("doi.org/" in ident or re.match(r"^10\.\d{4,9}/", ident)):
            seed = crossref.lookup_doi(ident)

    if seed is None:
        raise ValueError(f"Could not resolve seed paper from identifier: {identifier_or_path}")

    # Full-text enrichment from arXiv HTML, Europe PMC XML, or OA PDF
    if not seed.full_text_sections:
        if seed.arxiv_id:
            try:
                sec = arxiv.fetch_arxiv_html_sections(seed.arxiv_id)
                if sec:
                    seed.full_text_sections.update(sec)
            except Exception:
                pass
        if not seed.full_text_sections and seed.pmcid:
            try:
                sec = europepmc_pubmed.fetch_epmc_fulltext_sections(seed.pmcid)
                if sec:
                    seed.full_text_sections.update(sec)
            except Exception:
                pass
        if not seed.full_text_sections and download_pdf and seed.pdf_url:
            try:
                raw_txt = pdf_extractor.download_and_extract_pdf(seed.pdf_url, max_pages=18)
                if raw_txt:
                    seed.full_text_sections.update(pdf_extractor.split_sections(raw_txt))
            except Exception:
                pass

    enrich_paper_signals(seed)

    # Fetch forward citations (papers building on / critiquing seed) & backward references
    citing_papers: list[PaperRecord] = []
    referenced_papers: list[PaperRecord] = []

    oa_id = seed.raw_ids.get("openalex_id", "")
    s2_id = seed.raw_ids.get("s2_id", "")
    if oa_id:
        try:
            citing_papers.extend(openalex.fetch_citing_works(oa_id, limit=18))
        except Exception:
            pass
        if ref_oa_ids:
            try:
                referenced_papers.extend(openalex.fetch_works_by_ids(ref_oa_ids, limit=20))
            except Exception:
                pass
    if not citing_papers and s2_id:
        try:
            citing_papers.extend(semanticscholar.fetch_citations(s2_id, limit=15))
        except Exception:
            pass
    if not referenced_papers and s2_id:
        try:
            referenced_papers.extend(semanticscholar.fetch_references(s2_id, limit=15))
        except Exception:
            pass

    citing_deduped = deduplicate_papers(citing_papers)
    refs_deduped = deduplicate_papers(referenced_papers)
    return {
        "seed": seed,
        "citing_papers": citing_deduped,
        "referenced_papers": refs_deduped,
    }
