"""Unified dataset hunter spanning big/popular open portals, niche repositories, and request-access (DUA/IRB) sources."""

from __future__ import annotations

import concurrent.futures
import json
import re
import urllib.parse
import xml.etree.ElementTree as ET
from typing import Any

from research_foundry.config_loader import get_dataset_catalog, get_niche_profile
from research_foundry.http_client import fetch_json, fetch_text
from research_foundry.models import DatasetRecord


def _score_relevance(text: str, query: str) -> float:
    q_terms = {t for t in re.findall(r"[a-z0-9]{3,}", query.lower()) if t not in {"data", "dataset", "for", "with"}}
    if not q_terms:
        return 0.5
    hay = text.lower()
    hits = sum(1 for t in q_terms if t in hay)
    return round(min(1.0, hits / max(1, len(q_terms))), 3)


def _broaden_query(query: str) -> str:
    tokens = [
        t for t in re.findall(r"[a-zA-Z0-9\-]{4,}", query)
        if t.lower() not in {"using", "under", "across", "based", "towards", "toward", "study", "analysis", "novel"}
    ]
    return " ".join(tokens[:2]) if len(tokens) > 2 else query


def _search_huggingface(query: str, limit: int = 6) -> list[DatasetRecord]:
    params = urllib.parse.urlencode({"search": query, "limit": limit, "sort": "downloads", "direction": -1})
    items = fetch_json(f"https://huggingface.co/api/datasets?{params}")
    if (not items or not isinstance(items, list)) and _broaden_query(query) != query:
        params2 = urllib.parse.urlencode({"search": _broaden_query(query), "limit": limit, "sort": "downloads", "direction": -1})
        items = fetch_json(f"https://huggingface.co/api/datasets?{params2}")
    out: list[DatasetRecord] = []
    for item in items if isinstance(items, list) else []:
        ds_id = str(item.get("id") or "")
        if not ds_id:
            continue
        gated = bool(item.get("gated"))
        desc = str(item.get("description") or "")[:360]
        tags = [str(t) for t in (item.get("tags") or [])[:6]]
        out.append(
            DatasetRecord(
                uid=f"hf:{ds_id}",
                name=ds_id,
                source="huggingface",
                tier="request_access" if gated else "big_open",
                access_model="free_registration" if gated else "api_free",
                url=f"https://huggingface.co/datasets/{ds_id}",
                description=desc or f"Tags: {', '.join(tags)}",
                license_name=next((t.replace("license:", "") for t in tags if t.startswith("license:")), ""),
                size_hint=f"{item.get('downloads', 0)} downloads",
                request_procedure=(
                    "Accept dataset access terms on HuggingFace Hub and supply free HF token."
                    if gated
                    else "Instant load via HuggingFace datasets library or Parquet API."
                ),
                typical_approval_time="Instant to 24h" if gated else "Instant",
                download_command=f"python -c \"from datasets import load_dataset; ds = load_dataset('{ds_id}')\"",
                relevance_score=_score_relevance(f"{ds_id} {desc} {' '.join(tags)}", query),
            )
        )
    return out


def _search_openml(query: str, limit: int = 6) -> list[DatasetRecord]:
    # Search by first strong keyword token because OpenML data_name uses substring matching
    tokens = [t for t in re.findall(r"[a-zA-Z0-9]{3,}", query) if len(t) >= 4]
    term = tokens[0] if tokens else query.split()[0]
    url = f"https://www.openml.org/api/v1/json/data/list/limit/{limit}/data_name/{urllib.parse.quote(term)}"
    try:
        data = fetch_json(url)
    except Exception:
        return []
    rows = ((data.get("data") or {}).get("dataset")) or []
    out: list[DatasetRecord] = []
    for r in rows[:limit]:
        did = str(r.get("did") or "")
        name = str(r.get("name") or "")
        if not did or not name:
            continue
        out.append(
            DatasetRecord(
                uid=f"openml:{did}",
                name=name,
                source="openml",
                tier="big_open",
                access_model="api_free",
                url=f"https://www.openml.org/d/{did}",
                description=f"OpenML tabular/benchmark dataset (status={r.get('status', '')}, format={r.get('format', '')}).",
                download_command=f"python -c \"from sklearn.datasets import fetch_openml; d = fetch_openml(data_id={did}, as_frame=True)\"",
                relevance_score=_score_relevance(name, query),
            )
        )
    return out


def _search_zenodo(query: str, limit: int = 6) -> list[DatasetRecord]:
    params = urllib.parse.urlencode({"q": query, "type": "dataset", "size": limit, "sort": "mostrecent"})
    data = fetch_json(f"https://zenodo.org/api/records?{params}")
    hits = (data.get("hits") or {}).get("hits") or []
    out: list[DatasetRecord] = []
    for h in hits:
        meta = h.get("metadata") or {}
        title = str(meta.get("title") or "").strip()
        rec_id = str(h.get("id") or "")
        access_right = str(meta.get("access_right") or "open")
        desc = re.sub(r"<[^>]+>", " ", str(meta.get("description") or ""))
        desc = re.sub(r"\s+", " ", desc).strip()[:360]
        is_req = access_right in ("restricted", "embargoed")
        out.append(
            DatasetRecord(
                uid=f"zenodo:{rec_id}",
                name=title,
                source="zenodo",
                tier="request_access" if is_req else "big_open",
                access_model="free_registration" if is_req else "instant_download",
                url=str((h.get("links") or {}).get("html") or f"https://zenodo.org/records/{rec_id}"),
                description=desc,
                license_name=str((meta.get("license") or {}).get("id") or ""),
                request_procedure="Request restricted record access via Zenodo custodian form." if is_req else "Direct HTTP/API download.",
                relevance_score=_score_relevance(f"{title} {desc}", query),
            )
        )
    return out


def _search_figshare(query: str, limit: int = 5) -> list[DatasetRecord]:
    data = fetch_json(
        "https://api.figshare.com/v2/articles/search",
        method="POST",
        json_body={"search_for": query, "item_type": 3, "page_size": limit},
    )
    out: list[DatasetRecord] = []
    for item in data if isinstance(data, list) else []:
        aid = str(item.get("id") or "")
        title = str(item.get("title") or "").strip()
        if not title:
            continue
        out.append(
            DatasetRecord(
                uid=f"figshare:{aid}",
                name=title,
                source="figshare",
                tier="big_open",
                access_model="instant_download",
                url=str(item.get("url_public_html") or f"https://figshare.com/articles/dataset/{aid}"),
                description=f"Figshare dataset published {item.get('published_date', '')}.",
                relevance_score=_score_relevance(title, query),
            )
        )
    return out


def _search_harvard_dataverse(query: str, limit: int = 5) -> list[DatasetRecord]:
    params = urllib.parse.urlencode({"q": query, "type": "dataset", "per_page": limit})
    data = fetch_json(f"https://dataverse.harvard.edu/api/search?{params}")
    items = (data.get("data") or {}).get("items") or []
    out: list[DatasetRecord] = []
    for item in items:
        name = str(item.get("name") or "").strip()
        if not name:
            continue
        desc = str(item.get("description") or "")[:340]
        gid = str(item.get("global_id") or "")
        out.append(
            DatasetRecord(
                uid=f"dataverse:{gid or name[:24]}",
                name=name,
                source="harvard_dataverse",
                tier="big_open",
                access_model="instant_download",
                url=str(item.get("url") or f"https://doi.org/{gid.replace('doi:', '')}"),
                description=desc,
                relevance_score=_score_relevance(f"{name} {desc}", query),
            )
        )
    return out


def _search_datagov(query: str, limit: int = 5) -> list[DatasetRecord]:
    url = f"https://catalog.data.gov/dataset?q={urllib.parse.quote(query)}"
    html = fetch_text(url, timeout=20)
    matches = re.findall(r'<h3 class="dataset-heading">\s*<a href="(/dataset/[^"]+)">([^<]+)</a>', html)
    if not matches and _broaden_query(query) != query:
        html = fetch_text(f"https://catalog.data.gov/dataset?q={urllib.parse.quote(_broaden_query(query))}", timeout=20)
        matches = re.findall(r'<h3 class="dataset-heading">\s*<a href="(/dataset/[^"]+)">([^<]+)</a>', html)
    out: list[DatasetRecord] = []
    for path, raw_title in matches[:limit]:
        title = re.sub(r"\s+", " ", raw_title).strip()
        slug = path.rsplit("/", 1)[-1]
        out.append(
            DatasetRecord(
                uid=f"datagov:{slug}",
                name=title,
                source="datagov",
                tier="big_open",
                access_model="instant_download",
                url=f"https://catalog.data.gov{path}",
                description="US Federal Open Data catalog dataset.",
                relevance_score=_score_relevance(title, query),
            )
        )
    return out


def _search_github(query: str, limit: int = 5) -> list[DatasetRecord]:
    params = urllib.parse.urlencode({"q": f"{query} dataset benchmark", "sort": "stars", "per_page": limit})
    data = fetch_json(f"https://api.github.com/search/repositories?{params}")
    items = data.get("items") or []
    if not items and _broaden_query(query) != query:
        params2 = urllib.parse.urlencode({"q": f"{_broaden_query(query)} dataset", "sort": "stars", "per_page": limit})
        data = fetch_json(f"https://api.github.com/search/repositories?{params2}")
        items = data.get("items") or []
    out: list[DatasetRecord] = []
    for item in items:
        full_name = str(item.get("full_name") or "")
        desc = str(item.get("description") or "")[:320]
        out.append(
            DatasetRecord(
                uid=f"github:{full_name}",
                name=full_name,
                source="github",
                tier="big_open",
                access_model="instant_download",
                url=str(item.get("html_url") or ""),
                description=f"{desc} (stars={item.get('stargazers_count', 0)})",
                license_name=str((item.get("license") or {}).get("spdx_id") or ""),
                download_command=f"git clone {item.get('clone_url', '')}",
                relevance_score=_score_relevance(f"{full_name} {desc}", query),
            )
        )
    return out


def _search_ncbi_geo(query: str, limit: int = 5) -> list[DatasetRecord]:
    es_params = urllib.parse.urlencode({"db": "gds", "term": f"{query} AND gse[ETYP]", "retmax": limit, "retmode": "json"})
    es = fetch_json(f"https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi?{es_params}")
    ids = (es.get("esearchresult") or {}).get("idlist") or []
    if not ids and _broaden_query(query) != query:
        es_params2 = urllib.parse.urlencode({"db": "gds", "term": f"{_broaden_query(query)} AND gse[ETYP]", "retmax": limit, "retmode": "json"})
        es = fetch_json(f"https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi?{es_params2}")
        ids = (es.get("esearchresult") or {}).get("idlist") or []
    if not ids:
        return []
    sum_params = urllib.parse.urlencode({"db": "gds", "id": ",".join(ids), "retmode": "json"})
    sm = fetch_json(f"https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esummary.fcgi?{sum_params}")
    res = sm.get("result") or {}
    out: list[DatasetRecord] = []
    for uid in ids:
        row = res.get(uid) or {}
        acc = str(row.get("accession") or "")
        title = str(row.get("title") or "").strip()
        if not acc or not title:
            continue
        summary = str(row.get("summary") or "")[:320]
        n_samples = row.get("n_samples", "")
        out.append(
            DatasetRecord(
                uid=f"geo:{acc}",
                name=f"{acc}: {title}",
                source="ncbi_geo",
                tier="niche_open",
                access_model="api_free",
                url=f"https://www.ncbi.nlm.nih.gov/geo/query/acc.cgi?acc={acc}",
                description=summary,
                size_hint=f"{n_samples} samples ({row.get('taxon', '')})" if n_samples else "",
                download_command=f"curl -O https://ftp.ncbi.nlm.nih.gov/geo/series/{acc[:-3]}nnn/{acc}/matrix/{acc}_series_matrix.txt.gz",
                relevance_score=_score_relevance(f"{title} {summary}", query),
            )
        )
    return out


def _search_gdc_tcga(query: str, limit: int = 5) -> list[DatasetRecord]:
    data = fetch_json("https://api.gdc.cancer.gov/projects?size=40&format=JSON")
    hits = ((data.get("data") or {}).get("hits")) or []
    q_terms = set(re.findall(r"[a-z0-9]{3,}", query.lower()))
    scored: list[tuple[float, dict[str, Any]]] = []
    for h in hits:
        txt = f"{h.get('project_id', '')} {h.get('name', '')} {' '.join(h.get('primary_site') or [])}".lower()
        score = sum(1 for t in q_terms if t in txt)
        if score > 0 or "tcga" in q_terms or "cancer" in q_terms or "genomic" in q_terms:
            scored.append((float(score) + 0.1, h))
    scored.sort(key=lambda x: x[0], reverse=True)
    out: list[DatasetRecord] = []
    for _, h in scored[:limit]:
        pid = str(h.get("project_id") or "")
        name = str(h.get("name") or pid)
        out.append(
            DatasetRecord(
                uid=f"gdc:{pid}",
                name=f"{pid} ({name})",
                source="gdc_tcga",
                tier="request_access",
                access_model="irb_controlled",
                url=f"https://portal.gdc.cancer.gov/projects/{pid}",
                description=f"NCI GDC cohort covering {', '.join(h.get('primary_site') or [])}. Open gene counts/clinical metadata + dbGaP controlled BAM/VCF.",
                request_procedure="Open tier via GDC API; controlled raw sequencing via dbGaP Authorized Access + eRA Commons.",
                typical_approval_time="Instant (Open tier); 2-4 weeks (Controlled tier)",
                open_proxy_alternative=f"GDC Open-Access RNA-seq STAR-Counts & MAFs for {pid}",
                relevance_score=_score_relevance(f"{pid} {name}", query),
            )
        )
    return out


def _search_rcsb_pdb(query: str, limit: int = 5) -> list[DatasetRecord]:
    payload = {
        "query": {"type": "terminal", "service": "full_text", "parameters": {"value": query}},
        "return_type": "entry",
        "request_options": {"paginate": {"start": 0, "rows": limit}},
    }
    try:
        raw = fetch_text(
            "https://search.rcsb.org/rcsbsearch/v2/query",
            headers={"Accept": "application/json", "Content-Type": "application/json"},
            method="POST",
            data=json.dumps(payload).encode("utf-8"),
        )
        if not raw.strip():
            return []
        data = json.loads(raw)
    except Exception:
        return []
    out: list[DatasetRecord] = []
    for r in data.get("result_set") or []:
        pdb_id = str(r.get("identifier") or "")
        if not pdb_id:
            continue
        out.append(
            DatasetRecord(
                uid=f"pdb:{pdb_id}",
                name=f"RCSB PDB Structure {pdb_id}",
                source="rcsb_pdb",
                tier="niche_open",
                access_model="instant_download",
                url=f"https://www.rcsb.org/structure/{pdb_id}",
                description=f"Experimentally determined 3D macromolecular structure (score={round(float(r.get('score', 0)), 3)}).",
                download_command=f"curl -O https://files.rcsb.org/download/{pdb_id}.cif",
                relevance_score=0.75,
            )
        )
    return out


def _search_clinicaltrials(query: str, limit: int = 5) -> list[DatasetRecord]:
    params = urllib.parse.urlencode({"query.term": query, "pageSize": limit})
    data = fetch_json(f"https://clinicaltrials.gov/api/v2/studies?{params}")
    out: list[DatasetRecord] = []
    for st in data.get("studies") or []:
        proto = st.get("protocolSection") or {}
        ident = proto.get("identificationModule") or {}
        nct = str(ident.get("nctId") or "")
        title = str(ident.get("briefTitle") or "")
        summary = str((proto.get("descriptionModule") or {}).get("briefSummary") or "")[:300]
        if nct and title:
            out.append(
                DatasetRecord(
                    uid=f"ct:{nct}",
                    name=f"{nct}: {title}",
                    source="clinicaltrials",
                    tier="niche_open",
                    access_model="api_free",
                    url=f"https://clinicaltrials.gov/study/{nct}",
                    description=summary,
                    relevance_score=_score_relevance(f"{title} {summary}", query),
                )
            )
    return out


def _search_nasa_cmr(query: str, limit: int = 5) -> list[DatasetRecord]:
    params = urllib.parse.urlencode({"keyword": query, "page_size": limit})
    data = fetch_json(f"https://cmr.earthdata.nasa.gov/search/collections.json?{params}")
    entries = (data.get("feed") or {}).get("entry") or []
    out: list[DatasetRecord] = []
    for e in entries:
        cid = str(e.get("id") or "")
        title = str(e.get("title") or "").strip()
        summary = str(e.get("summary") or "")[:320]
        if title:
            out.append(
                DatasetRecord(
                    uid=f"nasa:{cid}",
                    name=title,
                    source="nasa_cmr",
                    tier="niche_open",
                    access_model="free_registration",
                    url=f"https://search.earthdata.nasa.gov/search?q={urllib.parse.quote(cid or title)}",
                    description=summary,
                    request_procedure="Free NASA Earthdata Login account grants instant programmatic access.",
                    typical_approval_time="Instant",
                    relevance_score=_score_relevance(f"{title} {summary}", query),
                )
            )
    return out


def _search_dryad(query: str, limit: int = 5) -> list[DatasetRecord]:
    params = urllib.parse.urlencode({"q": query, "per_page": limit})
    data = fetch_json(f"https://datadryad.org/api/v2/search?{params}")
    items = ((data.get("_embedded") or {}).get("stash:datasets")) or []
    out: list[DatasetRecord] = []
    for item in items:
        title = str(item.get("title") or "").strip()
        ident = str(item.get("identifier") or "")
        abstract = str(item.get("abstract") or "")[:320]
        if title:
            out.append(
                DatasetRecord(
                    uid=f"dryad:{ident}",
                    name=title,
                    source="dryad",
                    tier="niche_open",
                    access_model="instant_download",
                    url=f"https://datadryad.org/stash/dataset/{urllib.parse.quote(ident)}" if ident else "https://datadryad.org",
                    description=abstract,
                    license_name=str(item.get("license") or "CC0"),
                    relevance_score=_score_relevance(f"{title} {abstract}", query),
                )
            )
    return out


def _search_nvd_cve(query: str, limit: int = 5) -> list[DatasetRecord]:
    params = urllib.parse.urlencode({"keywordSearch": query, "resultsPerPage": limit})
    data = fetch_json(f"https://services.nvd.nist.gov/rest/json/cves/2.0?{params}")
    vulns = data.get("vulnerabilities") or []
    out: list[DatasetRecord] = []
    for v in vulns:
        cve = v.get("cve") or {}
        cid = str(cve.get("id") or "")
        descs = cve.get("descriptions") or []
        desc = next((d.get("value", "") for d in descs if d.get("lang") == "en"), "")[:300]
        if cid:
            out.append(
                DatasetRecord(
                    uid=f"nvd:{cid}",
                    name=f"NVD Vulnerability Record {cid}",
                    source="nvd_cve",
                    tier="niche_open",
                    access_model="api_free",
                    url=f"https://nvd.nist.gov/vuln/detail/{cid}",
                    description=desc,
                    relevance_score=_score_relevance(f"{cid} {desc}", query),
                )
            )
    try:
        kev = fetch_json("https://www.cisa.gov/sites/default/files/feeds/known_exploited_vulnerabilities.json")
        q_tokens = set(re.findall(r"[a-z0-9]{3,}", query.lower()))
        for item in (kev.get("vulnerabilities") or []):
            blob = f"{item.get('vendorProject','')} {item.get('product','')} {item.get('shortDescription','')}".lower()
            if any(t in blob for t in q_tokens):
                cve_id = str(item.get("cveID") or "")
                out.append(
                    DatasetRecord(
                        uid=f"cisa_kev:{cve_id}",
                        name=f"CISA KEV {cve_id}: {item.get('vulnerabilityName', '')[:80]}",
                        source="nvd_cve",
                        tier="niche_open",
                        access_model="instant_download",
                        url=f"https://nvd.nist.gov/vuln/detail/{cve_id}",
                        description=str(item.get("shortDescription") or "")[:300],
                        relevance_score=_score_relevance(blob, query),
                    )
                )
                if len(out) >= limit * 2:
                    break
    except Exception:
        pass
    return out[: limit * 2]


def _search_physionet(query: str, limit: int = 5) -> list[DatasetRecord]:
    """Query PhysioNet public search page to retrieve both open and credentialed datasets."""
    url = f"https://physionet.org/content/?topic={urllib.parse.quote(query)}"
    html = fetch_text(url, timeout=20)
    matches = re.findall(r'href="(/content/([a-z0-9\-]+)/[^"]*)"[^>]*>([^<]{5,120})</a>', html, re.IGNORECASE)
    out: list[DatasetRecord] = []
    seen: set[str] = set()
    for path, slug, title in matches:
        if slug in seen or slug in ("about", "news"):
            continue
        seen.add(slug)
        clean_title = re.sub(r"\s+", " ", title).strip()
        is_cred = any(k in slug for k in ("mimic", "eicu", "hirid", "pic", "n2c2"))
        out.append(
            DatasetRecord(
                uid=f"physionet:{slug}",
                name=clean_title,
                source="physionet",
                tier="request_access" if is_cred else "niche_open",
                access_model="credentialed_dua" if is_cred else "instant_download",
                url=f"https://physionet.org/content/{slug}/",
                description="PhysioNet physiological/clinical research database.",
                request_procedure=(
                    "PhysioNet credentialing + CITI training + DUA" if is_cred else "Direct open download on PhysioNet."
                ),
                typical_approval_time="3-10 business days" if is_cred else "Instant",
                relevance_score=_score_relevance(f"{slug} {clean_title}", query),
            )
        )
        if len(out) >= limit:
            break
    return out


def _match_curated_catalog(query: str, niche: str) -> list[DatasetRecord]:
    out: list[DatasetRecord] = []
    q_lower = query.lower()
    for row in get_dataset_catalog():
        domains = row.get("domains") or []
        keywords = row.get("keywords") or []
        kw_hits = sum(1 for kw in keywords if kw in q_lower)
        domain_bonus = 0.25 if niche in domains else 0.0
        if kw_hits > 0 or niche in domains:
            score = min(1.0, round(domain_bonus + 0.2 * kw_hits + _score_relevance(row.get("name", ""), query), 3))
            out.append(
                DatasetRecord(
                    uid=f"catalog:{row['id']}",
                    name=row["name"],
                    source="curated_registry",
                    tier=row["tier"],
                    access_model=row["access_model"],
                    url=row["access_url"],
                    description=row.get("citation_note", ""),
                    domains=domains,
                    request_procedure=row.get("request_procedure", ""),
                    typical_approval_time=row.get("typical_approval_time", ""),
                    open_proxy_alternative=row.get("open_proxy_alternative", ""),
                    relevance_score=score,
                )
            )
    return out


def hunt_datasets(
    query: str,
    *,
    niche: str = "ai_ml",
    sources: list[str] | None = None,
    per_source_limit: int = 5,
) -> dict[str, Any]:
    """Discover both popular/big open datasets and niche + request-access datasets across STEM repositories."""
    profile = get_niche_profile(niche)
    active_sources = sources or profile["dataset_sources"]

    dispatch = {
        "huggingface": _search_huggingface,
        "openml": _search_openml,
        "zenodo": _search_zenodo,
        "figshare": _search_figshare,
        "harvard_dataverse": _search_harvard_dataverse,
        "datagov": _search_datagov,
        "github": _search_github,
        "ncbi_geo": _search_ncbi_geo,
        "gdc_tcga": _search_gdc_tcga,
        "rcsb_pdb": _search_rcsb_pdb,
        "clinicaltrials": _search_clinicaltrials,
        "nasa_cmr": _search_nasa_cmr,
        "dryad": _search_dryad,
        "nvd_cve": _search_nvd_cve,
        "physionet": _search_physionet,
    }

    def _run(src: str) -> tuple[str, list[DatasetRecord], str]:
        fn = dispatch.get(src)
        if not fn:
            return src, [], f"unknown dataset source: {src}"
        try:
            return src, fn(query, per_source_limit), ""
        except Exception as exc:
            return src, [], str(exc)

    records: list[DatasetRecord] = _match_curated_catalog(query, profile["id"])
    source_stats: dict[str, dict[str, Any]] = {}
    with concurrent.futures.ThreadPoolExecutor(max_workers=min(6, len(active_sources) or 1)) as pool:
        futs = [pool.submit(_run, s) for s in active_sources]
        for fut in concurrent.futures.as_completed(futs):
            src, ds_list, err = fut.result()
            source_stats[src] = {"count": len(ds_list), "ok": err == "", "error": err}
            records.extend(ds_list)

    # Deduplicate by uid and sort so we get strong mix of big_open, niche_open, and request_access
    dedup: dict[str, DatasetRecord] = {}
    for d in records:
        if d.uid not in dedup:
            dedup[d.uid] = d
    all_ds = sorted(dedup.values(), key=lambda d: (d.relevance_score, d.tier == "niche_open"), reverse=True)

    return {
        "query": query,
        "niche": profile["id"],
        "sources": source_stats,
        "datasets": all_ds,
        "by_tier": {
            "big_open": [d for d in all_ds if d.tier == "big_open"],
            "niche_open": [d for d in all_ds if d.tier == "niche_open"],
            "request_access": [d for d in all_ds if d.tier == "request_access"],
        },
    }
