"""Typed domain models for papers, gaps, datasets, methodologies, and generated projects."""

from __future__ import annotations

from dataclasses import asdict, dataclass, field
from typing import Any


@dataclass
class PaperRecord:
    """Normalized academic paper across OpenAlex, Semantic Scholar, arXiv, Crossref, Europe PMC, PubMed, DBLP, bioRxiv."""

    uid: str
    title: str
    authors: list[str] = field(default_factory=list)
    year: int | None = None
    venue: str = ""
    source: str = ""
    doi: str = ""
    arxiv_id: str = ""
    pmid: str = ""
    pmcid: str = ""
    url: str = ""
    pdf_url: str = ""
    abstract: str = ""
    tldr: str = ""
    citation_count: int = 0
    influential_citation_count: int = 0
    reference_count: int = 0
    concepts: list[str] = field(default_factory=list)
    methods_detected: list[str] = field(default_factory=list)
    datasets_detected: list[str] = field(default_factory=list)
    limitations_extracted: list[str] = field(default_factory=list)
    full_text_sections: dict[str, str] = field(default_factory=dict)
    raw_ids: dict[str, str] = field(default_factory=dict)

    def canonical_key(self) -> str:
        if self.doi:
            return f"doi:{self.doi.lower().strip()}"
        if self.arxiv_id:
            return f"arxiv:{self.arxiv_id.lower().split('v')[0].strip()}"
        if self.pmid:
            return f"pmid:{self.pmid.strip()}"
        norm_title = "".join(ch for ch in self.title.lower() if ch.isalnum())
        return f"title:{norm_title[:100]}"

    def bibtex_key(self) -> str:
        first_author = "anon"
        if self.authors:
            last = self.authors[0].strip().split()[-1]
            first_author = "".join(ch for ch in last.lower() if ch.isalnum()) or "anon"
        yr = str(self.year or "nd")
        words = [
            "".join(ch for ch in w.lower() if ch.isalnum())
            for w in self.title.split()
            if len(w) > 3 and w.lower() not in {"with", "from", "that", "this", "using", "toward", "towards"}
        ]
        slug = words[0] if words else "paper"
        return f"{first_author}{yr}{slug}"

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)


@dataclass
class DatasetRecord:
    """Normalized dataset entry spanning popular open hubs, niche scientific repositories, and request-access sources."""

    uid: str
    name: str
    source: str
    tier: str  # big_open | niche_open | request_access
    access_model: str  # instant_download | api_free | free_registration | credentialed_dua | irb_controlled
    url: str
    description: str = ""
    domains: list[str] = field(default_factory=list)
    license_name: str = ""
    size_hint: str = ""
    request_procedure: str = ""
    typical_approval_time: str = ""
    open_proxy_alternative: str = ""
    download_command: str = ""
    relevance_score: float = 0.0

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)


@dataclass
class GapCandidate:
    """A structured, falsifiable STEM research gap grounded in retrieved literature and anti-cliché diagnostics."""

    gap_id: str
    title: str
    gap_class: str  # From gap_taxonomy.py (8 formal scientific gap archetypes)
    niche: str
    problem_statement: str
    hypothesis: str
    null_hypothesis: str
    why_existing_methods_fail: str
    supporting_papers: list[dict[str, Any]] = field(default_factory=list)
    unsolved_assumptions: list[str] = field(default_factory=list)
    recommended_datasets: list[dict[str, Any]] = field(default_factory=list)
    proposed_method_concept: str = ""
    baselines_to_beat: list[str] = field(default_factory=list)
    novelty_score: float = 0.0
    feasibility_score: float = 0.0
    rigor_score: float = 0.0
    overall_score: float = 0.0
    cliche_flags: list[str] = field(default_factory=list)
    anti_replication_mitigation: str = ""
    estimated_compute_days: str = "5-10 days"
    signature: str = ""

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)


@dataclass
class MethodologyPhase:
    """Single multi-day/hour phase in an agent-executable research methodology."""

    phase_id: str
    name: str
    duration_estimate: str
    objective: str
    prerequisites: list[str] = field(default_factory=list)
    steps: list[str] = field(default_factory=list)
    commands_or_scripts: list[str] = field(default_factory=list)
    acceptance_gate: str = ""
    expected_artifacts: list[str] = field(default_factory=list)
    failure_recovery: str = ""

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)


@dataclass
class MethodologySpec:
    """Full multi-page, agent-executable methodology specification."""

    project_slug: str
    title: str
    niche: str
    venue: str
    compute_horizon: str
    gap: dict[str, Any]
    seed_paper: dict[str, Any] | None = None
    formal_model: dict[str, Any] = field(default_factory=dict)
    data_governance_plan: dict[str, Any] = field(default_factory=dict)
    baseline_matrix: list[dict[str, Any]] = field(default_factory=list)
    ablation_matrix: list[dict[str, Any]] = field(default_factory=list)
    statistical_plan: dict[str, Any] = field(default_factory=dict)
    phases: list[MethodologyPhase] = field(default_factory=list)
    risks_and_controls: list[dict[str, str]] = field(default_factory=list)
    novelty_audit: dict[str, Any] = field(default_factory=dict)

    def to_dict(self) -> dict[str, Any]:
        d = asdict(self)
        return d
