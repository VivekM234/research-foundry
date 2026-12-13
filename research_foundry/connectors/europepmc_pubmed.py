"""Europe PMC + NCBI PubMed E-utilities connector with open-access PMC full-text XML section parser."""

from __future__ import annotations

import os
import re
import urllib.parse
import xml.etree.ElementTree as ET
from typing import Any

from research_foundry.config_loader import load_dotenv
from research_foundry.http_client import fetch_json, fetch_text
from research_foundry.models import PaperRecord

EPMC_BASE = "https://www.ebi.ac.uk/europepmc/webservices/rest"
NCBI_BASE = "https://eutils.ncbi.nlm.nih.gov/entrez/eutils"


def _clean(text: str | None) -> str:
    return re.sub(r"\s+", " ", text or "").strip()


def _parse_epmc_item(item: dict[str, Any]) -> PaperRecord:
    pmid = str(item.get("pmid") or "")
    pmcid = str(item.get("pmcid") or "")
    doi = str(item.get("doi") or "")
    authors_raw = str(item.get("authorString") or "")
    authors = [a.strip() for a in authors_raw.split(",") if a.strip()][:12]
    year_str = str(item.get("pubYear") or "")
    year = int(year_str) if year_str.isdigit() else None
    is_oa = str(item.get("isOpenAccess") or "").upper() == "Y"
    pdf_url = f"https://europepmc.org/backend/ptpmcrender.fcgi?accid={pmcid}&blobtype=pdf" if (pmcid and is_oa) else ""
    url = (
        f"https://europepmc.org/article/MED/{pmid}"
        if pmid
        else (f"https://doi.org/{doi}" if doi else f"https://europepmc.org/article/PPR/{item.get('id', '')}")
    )
    return PaperRecord(
        uid=f"epmc:{pmcid or pmid or item.get('id', '')}",
        title=_clean(item.get("title")),
        authors=authors,
        year=year,
        venue=str(item.get("journalTitle") or item.get("bookOrReportDetails", {}).get("publisher") or ""),
        source="europepmc",
        doi=doi,
        pmid=pmid,
        pmcid=pmcid,
        url=url,
        pdf_url=pdf_url,
        abstract=_clean(re.sub(r"<[^>]+>", " ", str(item.get("abstractText") or ""))),
        citation_count=int(item.get("citedByCount") or 0),
        raw_ids={"epmc_id": str(item.get("id") or ""), "epmc_src": str(item.get("source") or "")},
    )


def search_europepmc(query: str, *, limit: int = 12) -> list[PaperRecord]:
    params = urllib.parse.urlencode(
        {
            "query": query,
            "resultType": "core",
            "format": "json",
            "pageSize": max(1, min(limit, 25)),
        }
    )
    data = fetch_json(f"{EPMC_BASE}/search?{params}")
    results = (data.get("resultList") or {}).get("result") or []
    return [_parse_epmc_item(r) for r in results if r.get("title")]


def fetch_epmc_fulltext_sections(pmcid: str) -> dict[str, str]:
    """Fetch open-access JATS full-text XML from Europe PMC and extract key scientific sections."""
    clean_id = pmcid.strip().upper()
    if not clean_id.startswith("PMC"):
        clean_id = f"PMC{clean_id}"
    try:
        xml_text = fetch_text(f"{EPMC_BASE}/{urllib.parse.quote(clean_id)}/fullTextXML", timeout=25)
    except Exception:
        return {}
    try:
        root = ET.fromstring(xml_text)
    except ET.ParseError:
        return {}
    sections: dict[str, str] = {}
    for sec in root.findall(".//body/sec"):
        title_el = sec.find("title")
        heading = _clean("".join(title_el.itertext())) if title_el is not None else "Section"
        body = _clean(" ".join("".join(p.itertext()) for p in sec.findall(".//p")))
        if heading and body:
            sections[heading[:80]] = body[:7000]
    return sections


def search_pubmed(query: str, *, limit: int = 10) -> list[PaperRecord]:
    load_dotenv()
    api_key = os.environ.get("NCBI_API_KEY", "").strip()
    esearch_params: dict[str, Any] = {
        "db": "pubmed",
        "term": query,
        "retmax": max(1, min(limit, 25)),
        "retmode": "json",
        "sort": "relevance",
    }
    if api_key:
        esearch_params["api_key"] = api_key
    esearch = fetch_json(f"{NCBI_BASE}/esearch.fcgi?{urllib.parse.urlencode(esearch_params)}")
    id_list = (esearch.get("esearchresult") or {}).get("idlist") or []
    if not id_list:
        return []
    efetch_params: dict[str, Any] = {"db": "pubmed", "id": ",".join(id_list), "retmode": "xml"}
    if api_key:
        efetch_params["api_key"] = api_key
    xml_text = fetch_text(f"{NCBI_BASE}/efetch.fcgi?{urllib.parse.urlencode(efetch_params)}")
    root = ET.fromstring(xml_text)
    papers: list[PaperRecord] = []
    for article in root.findall(".//PubmedArticle"):
        pmid = _clean(article.findtext(".//MedlineCitation/PMID"))
        title = _clean("".join(article.find(".//ArticleTitle").itertext())) if article.find(".//ArticleTitle") is not None else ""
        abstract = _clean(" ".join("".join(ab.itertext()) for ab in article.findall(".//Abstract/AbstractText")))
        venue = _clean(article.findtext(".//Journal/Title"))
        year_text = _clean(article.findtext(".//Journal/JournalIssue/PubDate/Year"))
        year = int(year_text) if year_text.isdigit() else None
        authors: list[str] = []
        for au in article.findall(".//AuthorList/Author")[:12]:
            fore = _clean(au.findtext("ForeName"))
            last = _clean(au.findtext("LastName"))
            full = f"{fore} {last}".strip()
            if full:
                authors.append(full)
        doi = ""
        pmcid = ""
        for aid in article.findall(".//PubmedData/ArticleIdList/ArticleId"):
            kind = aid.attrib.get("IdType", "")
            if kind == "doi" and not doi:
                doi = _clean(aid.text)
            elif kind == "pmc" and not pmcid:
                pmcid = _clean(aid.text)
        if title:
            papers.append(
                PaperRecord(
                    uid=f"pmid:{pmid}",
                    title=title,
                    authors=authors,
                    year=year,
                    venue=venue,
                    source="pubmed",
                    doi=doi,
                    pmid=pmid,
                    pmcid=pmcid,
                    url=f"https://pubmed.ncbi.nlm.nih.gov/{pmid}/",
                    abstract=abstract,
                )
            )
    return papers
