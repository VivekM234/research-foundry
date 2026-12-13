"""Resilient, zero-key-friendly cached HTTP client with per-host rate limiting and Windows TLS support."""

from __future__ import annotations

import hashlib
import json
import os
import shutil
import ssl
import subprocess
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path
from typing import Any

from research_foundry.config_loader import TMP_DIR, load_dotenv

try:
    import certifi  # type: ignore
except ImportError:  # pragma: no cover
    certifi = None


USER_AGENT = "ResearchFoundry/0.1 (mailto:research-foundry@example.org)"

# Minimum seconds between requests per host to respect free public academic APIs
_HOST_MIN_INTERVAL: dict[str, float] = {
    "api.semanticscholar.org": 1.1,
    "eutils.ncbi.nlm.nih.gov": 0.4,
    "export.arxiv.org": 1.0,
    "api.openalex.org": 0.15,
    "api.crossref.org": 0.15,
    "services.nvd.nist.gov": 1.2,
}

_LAST_REQUEST_AT: dict[str, float] = {}


def _ssl_context() -> ssl.SSLContext:
    env_ca = os.environ.get("SSL_CERT_FILE") or os.environ.get("REQUESTS_CA_BUNDLE")
    if env_ca and Path(env_ca).exists():
        return ssl.create_default_context(cafile=env_ca)
    if certifi is not None:
        return ssl.create_default_context(cafile=certifi.where())
    return ssl.create_default_context()


def _cache_file(cache_dir: Path, method: str, url: str, body: bytes | None) -> Path:
    h = hashlib.sha256()
    h.update(method.encode("utf-8"))
    h.update(b"|")
    h.update(url.encode("utf-8"))
    if body:
        h.update(b"|")
        h.update(body)
    return cache_dir / f"{h.hexdigest()}.json"


def _rate_limit(url: str) -> None:
    host = urllib.parse.urlparse(url).netloc.lower()
    min_gap = _HOST_MIN_INTERVAL.get(host, 0.1)
    last = _LAST_REQUEST_AT.get(host, 0.0)
    elapsed = time.monotonic() - last
    if elapsed < min_gap:
        time.sleep(min_gap - elapsed)
    _LAST_REQUEST_AT[host] = time.monotonic()


def _curl_fallback(
    url: str,
    headers: dict[str, str],
    method: str,
    data: bytes | None,
    timeout: int,
) -> tuple[int, str]:
    """Use Windows Schannel via curl.exe when Python's OpenSSL lacks an intermediate AIA cert (e.g. dblp.org)."""
    curl_bin = shutil.which("curl.exe") or shutil.which("curl")
    if not curl_bin:
        raise RuntimeError("curl fallback requested but curl executable was not found.")
    cmd = [curl_bin, "-sS", "-L", "--max-time", str(timeout), "-X", method, "-w", "\n__RF_STATUS__:%{http_code}"]
    for k, v in headers.items():
        cmd.extend(["-H", f"{k}: {v}"])
    if data is not None:
        cmd.extend(["--data-binary", data.decode("utf-8", errors="replace")])
    cmd.append(url)
    proc = subprocess.run(cmd, capture_output=True, text=True, encoding="utf-8", errors="replace", check=False)
    if proc.returncode != 0:
        raise RuntimeError(f"curl failed ({proc.returncode}): {proc.stderr.strip()}")
    marker = "\n__RF_STATUS__:"
    if marker in proc.stdout:
        body_text, _, status_str = proc.stdout.rpartition(marker)
        status = int(status_str.strip() or "200")
    else:
        body_text = proc.stdout
        status = 200
    return status, body_text


def fetch_text(
    url: str,
    *,
    headers: dict[str, str] | None = None,
    method: str = "GET",
    data: bytes | None = None,
    timeout: int = 25,
    retries: int = 3,
    cache_ttl_sec: int = 86400,
    use_cache: bool = True,
    cache_dir: Path | None = None,
) -> str:
    """Fetch URL text with disk caching, backoff on 429/503, and TLS AIA curl fallback."""
    load_dotenv()
    target_cache = cache_dir or (TMP_DIR / "http_cache")
    if use_cache and cache_ttl_sec > 0:
        target_cache.mkdir(parents=True, exist_ok=True)
        cfile = _cache_file(target_cache, method, url, data)
        if cfile.exists():
            try:
                cached = json.loads(cfile.read_text(encoding="utf-8"))
                if time.time() - cached.get("ts", 0) <= cache_ttl_sec:
                    return str(cached["body"])
            except Exception:
                pass

    req_headers = {"User-Agent": USER_AGENT, **(headers or {})}
    email = os.environ.get("OPENALEX_EMAIL", "").strip()
    if email and "openalex.org" in url:
        req_headers["User-Agent"] = f"ResearchFoundry/0.1 (mailto:{email})"

    ctx = _ssl_context()
    last_exc: Exception | None = None

    for attempt in range(retries):
        _rate_limit(url)
        try:
            req = urllib.request.Request(url, data=data, headers=req_headers, method=method)
            with urllib.request.urlopen(req, timeout=timeout, context=ctx) as resp:
                text = resp.read().decode("utf-8", errors="replace")
                if use_cache and cache_ttl_sec > 0:
                    cfile = _cache_file(target_cache, method, url, data)
                    cfile.write_text(json.dumps({"ts": time.time(), "url": url, "body": text}), encoding="utf-8")
                return text
        except urllib.error.HTTPError as exc:
            last_exc = exc
            if exc.code in (429, 500, 502, 503, 504) and attempt + 1 < retries:
                retry_after = exc.headers.get("Retry-After") if exc.headers else None
                delay = float(retry_after) if (retry_after and retry_after.isdigit()) else (1.5 * (2**attempt))
                time.sleep(min(delay, 12.0))
                continue
            raise
        except urllib.error.URLError as exc:
            last_exc = exc
            reason_str = str(exc.reason)
            if "CERTIFICATE_VERIFY_FAILED" in reason_str:
                status, text = _curl_fallback(url, req_headers, method, data, timeout)
                if status >= 400:
                    raise RuntimeError(f"HTTP {status} from {url} via curl fallback")
                if use_cache and cache_ttl_sec > 0:
                    cfile = _cache_file(target_cache, method, url, data)
                    cfile.write_text(json.dumps({"ts": time.time(), "url": url, "body": text}), encoding="utf-8")
                return text
            if attempt + 1 < retries:
                time.sleep(1.2 * (2**attempt))
                continue
            raise
        except Exception as exc:
            last_exc = exc
            if attempt + 1 < retries:
                time.sleep(1.0 * (2**attempt))
                continue
            raise

    assert last_exc is not None
    raise last_exc


def fetch_json(
    url: str,
    *,
    headers: dict[str, str] | None = None,
    method: str = "GET",
    json_body: dict[str, Any] | None = None,
    timeout: int = 25,
    retries: int = 3,
    cache_ttl_sec: int = 86400,
    use_cache: bool = True,
) -> Any:
    req_headers = {"Accept": "application/json", **(headers or {})}
    raw_data: bytes | None = None
    if json_body is not None:
        raw_data = json.dumps(json_body).encode("utf-8")
        req_headers["Content-Type"] = "application/json"
    text = fetch_text(
        url,
        headers=req_headers,
        method=method,
        data=raw_data,
        timeout=timeout,
        retries=retries,
        cache_ttl_sec=cache_ttl_sec,
        use_cache=use_cache,
    )
    return json.loads(text)


def fetch_bytes(url: str, *, timeout: int = 35) -> bytes:
    """Download binary payload (such as an open-access PDF) with polite user-agent."""
    _rate_limit(url)
    req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
    with urllib.request.urlopen(req, timeout=timeout, context=_ssl_context()) as resp:
        return resp.read()
