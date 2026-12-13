"""Research Foundry Localhost Web Command Center (`http://127.0.0.1:8766`)."""

from __future__ import annotations

import argparse
import json
import mimetypes
import os
import subprocess
import sys
import threading
import time
import urllib.parse
import webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any

from research_foundry.config_loader import PROJECTS_DIR as _CFG_PROJECTS_DIR
from research_foundry.config_loader import load_json_config
from research_foundry.paper.compiler import find_tectonic
from research_foundry.run_store import (
    ensure_project_plan_md,
    list_project_artifacts,
    load_plan_state,
    load_run_history,
    record_run,
    save_plan_state,
)
from research_foundry.scientific.llm_adapter import detect_available_backends

ROOT_DIR = Path(__file__).resolve().parent
PROJECTS_DIR = _CFG_PROJECTS_DIR
REGISTRY_FILE = PROJECTS_DIR / "registry.json"
WEB_DIR = ROOT_DIR / "research_foundry" / "web"
WEB_DIST = WEB_DIR / "dist"
WEB_INDEX = WEB_DIR / "index.html"
DEFAULT_HOST = "127.0.0.1"
DEFAULT_PORT = 8766

JOB_STATE: dict[str, Any] = {
    "running": False,
    "action": "",
    "command": "",
    "logs": "Ready. Select a project or launch a new Niche / Seed-Paper hunt.\n",
    "returncode": None,
    "started_at": None,
    "finished_at": None,
}
JOB_LOCK = threading.Lock()
ACTIVE_PROC: subprocess.Popen[str] | None = None
MAX_LOG_CHARS = 400_000  # keep memory bounded on long runs
STATUS_LOG_TAIL = 60_000  # chars of log returned per /api/status poll
MAX_BODY_BYTES = 64 * 1024
ALLOWED_ACTIONS = {
    "check-env", "list-projects", "hunt-niche", "hunt-paper", "hunt-datasets",
    "design-methodology", "draft-paper", "run-phase", "run-all", "stats-eval",
}


def get_config() -> dict[str, Any]:
    """Niches and venues straight from config/ so the UI can never offer a value the backend silently remaps."""
    niches = load_json_config("niches.json").get("niches", {})
    venues = load_json_config("venues.json").get("venues", {})
    return {
        "niches": [{"value": k, "label": v.get("label", k), "default_venue": v.get("default_venue", "")} for k, v in niches.items()],
        "venues": [{"value": k, "label": v.get("label") or v.get("name") or k} for k, v in venues.items()],
    }


def _validate_choice(value: str, valid: set[str], what: str) -> str:
    if value and value not in valid:
        raise ValueError(f"Unknown {what} '{value}'. Valid: {', '.join(sorted(valid))}")
    return value


def _read_json_safe(path: Path, default: Any = None) -> Any:
    if not path.exists():
        return default
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except Exception:
        return default


def _read_text_safe(path: Path, max_chars: int = 80000) -> str:
    if not path.exists():
        return ""
    try:
        return path.read_text(encoding="utf-8", errors="replace")[:max_chars]
    except Exception:
        return ""


def _phase_statuses(proj_dir: Path) -> list[dict[str, Any]]:
    statuses: list[dict[str, Any]] = []
    plan = _read_json_safe(proj_dir / "methodology" / "execution_plan.json", {}) or {}
    phases = plan.get("phases") or []
    for idx in range(6):
        ckpt = _read_json_safe(proj_dir / "results" / "checkpoints" / f"phase{idx}" / "status.json", None)
        ph_meta = phases[idx] if idx < len(phases) else {}
        statuses.append(
            {
                "phase": idx,
                "phase_id": ph_meta.get("phase_id", f"PHASE-{idx}"),
                "name": ph_meta.get("name", f"Phase {idx}"),
                "duration": ph_meta.get("duration_estimate", ""),
                "gate": ph_meta.get("acceptance_gate", ""),
                "status": ckpt.get("status", "pending") if ckpt else "pending",
                "updated_at": ckpt.get("updated_at", "") if ckpt else "",
            }
        )
    return statuses


def get_projects() -> list[dict[str, Any]]:
    projects: list[dict[str, Any]] = []
    reg_data = _read_json_safe(REGISTRY_FILE, {})
    if isinstance(reg_data, list):
        projects = reg_data
    elif isinstance(reg_data, dict):
        projects = list(reg_data.get("projects") or [])

    known_slugs = {str(p.get("slug") or "") for p in projects}
    if PROJECTS_DIR.exists():
        for p in sorted(PROJECTS_DIR.iterdir(), reverse=True):
            if p.is_dir() and p.name not in known_slugs:
                projects.append({"slug": p.name, "project_dir": str(p), "title": p.name, "niche": "unknown"})

    enriched: list[dict[str, Any]] = []
    for p in reversed(projects):
        slug = str(p.get("slug") or "")
        proj_dir = Path(p.get("project_dir") or (PROJECTS_DIR / slug))
        if not proj_dir.exists():
            continue
        spec = _read_json_safe(proj_dir / "methodology" / "methodology_spec.json", {}) or {}
        gap = spec.get("gap") or {}
        has_pdf = (proj_dir / "paper" / "main.pdf").exists()
        has_stats = (proj_dir / "results" / "statistical_summary.json").exists()
        enriched.append(
            {
                "slug": slug,
                "title": p.get("title") or spec.get("title") or slug,
                "niche": p.get("niche") or spec.get("niche") or "ai_ml",
                "venue": p.get("venue") or spec.get("venue") or "neurips",
                "gap_class": p.get("gap_class") or gap.get("gap_class") or "",
                "overall_score": gap.get("overall_score", 0.0),
                "compute_horizon": spec.get("compute_horizon", "7-14 days"),
                "status": p.get("status", "methodology_ready"),
                "has_pdf": has_pdf,
                "has_stats": has_stats,
                "updated_at": p.get("updated_at", ""),
                "phases": _phase_statuses(proj_dir),
            }
        )
    enriched.sort(key=lambda x: x["slug"], reverse=True)
    return enriched


def get_project_detail(slug: str) -> dict[str, Any]:
    proj_dir = (PROJECTS_DIR / slug).resolve()
    if not proj_dir.exists() or not proj_dir.is_relative_to(PROJECTS_DIR.resolve()):
        raise FileNotFoundError(f"Unknown project: {slug}")

    gaps_json = _read_json_safe(proj_dir / "literature" / "gaps.json", {}) or {}
    papers_json = _read_json_safe(proj_dir / "literature" / "papers.json", {}) or {}
    ds_json = _read_json_safe(proj_dir / "datasets" / "datasets.json", {}) or {}
    spec_json = _read_json_safe(proj_dir / "methodology" / "methodology_spec.json", {}) or {}
    seed_json = _read_json_safe(proj_dir / "literature" / "seed_dissection.json", None)
    stats_json = _read_json_safe(proj_dir / "results" / "statistical_summary.json", None)
    p3_json = _read_json_safe(proj_dir / "results" / "phase3_stress_ood.json", None)
    p4_json = _read_json_safe(proj_dir / "results" / "phase4_ablations.json", None)
    manifest_json = _read_json_safe(proj_dir / "datasets" / "manifest.json", None)
    split_audit = _read_json_safe(proj_dir / "datasets" / "splits" / "split_audit.json", None)

    metrics_json = _read_json_safe(proj_dir / "results" / "metrics.json", None)
    datasets = ds_json.get("datasets") or []
    paper_dir = proj_dir / "paper"
    ensure_project_plan_md(proj_dir)
    return {
        "slug": slug,
        "project_dir": str(proj_dir),
        "spec": spec_json,
        "gaps": gaps_json.get("gaps") or [],
        "selected_gap_id": gaps_json.get("selected_gap_id", ""),
        "gap_audits": gaps_json.get("audits") or [],
        "seed_dissection": seed_json,
        "literature": {
            "query": papers_json.get("query", ""),
            "total_unique": papers_json.get("total_unique", len(papers_json.get("papers") or [])),
            "sources": papers_json.get("sources") or {},
            "landscape": papers_json.get("landscape") or {},
            "papers": (papers_json.get("papers") or [])[:40],
        },
        "datasets": {
            "sources": ds_json.get("sources") or {},
            "big_open": [d for d in datasets if d.get("tier") == "big_open"],
            "niche_open": [d for d in datasets if d.get("tier") == "niche_open"],
            "request_access": [d for d in datasets if d.get("tier") == "request_access"],
            "manifest": manifest_json,
            "split_audit": split_audit,
        },
        "methodology_md": _read_text_safe(proj_dir / "methodology" / "METHODOLOGY.md"),
        "agent_runbook_md": _read_text_safe(proj_dir / "methodology" / "AGENT_RUNBOOK.md"),
        "project_plan_md": _read_text_safe(proj_dir / "PROJECT_PLAN.md"),
        "plan_state": load_plan_state(proj_dir),
        "run_history": load_run_history(proj_dir),
        "artifacts": list_project_artifacts(proj_dir),
        "phases": _phase_statuses(proj_dir),
        "results": {
            "statistical_summary": stats_json,
            "phase3_stress_ood": p3_json,
            "phase4_ablations": p4_json,
            "metrics": metrics_json,
        },
        "paper": {
            "venue": spec_json.get("venue", "neurips"),
            "has_pdf": (paper_dir / "main.pdf").exists(),
            "has_tex": (paper_dir / "main.tex").exists(),
            "has_bib": (paper_dir / "references.bib").exists(),
            "has_md": (paper_dir / "PAPER.md").exists(),
            "tex_preview": _read_text_safe(paper_dir / "main.tex", 45000),
            "bib_preview": _read_text_safe(paper_dir / "references.bib", 25000),
        },
    }


def _safe_project_slug(raw_slug: str) -> str:
    slug = raw_slug.strip()
    if not slug or slug == "--latest":
        return "--latest"
    proj = (PROJECTS_DIR / slug).resolve()
    if not proj.exists() or not proj.is_relative_to(PROJECTS_DIR.resolve()):
        raise ValueError(f"Project not found: {slug}")
    return slug


def build_argv(payload: dict[str, Any]) -> list[str]:
    action = str(payload.get("action") or "").strip()
    py = sys.executable
    if action not in ALLOWED_ACTIONS:
        raise ValueError(f"Unknown action: {action}")
    cfg = get_config()
    valid_niches = {n["value"] for n in cfg["niches"]}
    valid_venues = {v["value"] for v in cfg["venues"]}
    for key, valid, what in (("niche", valid_niches, "niche"), ("venue", valid_venues, "venue")):
        _validate_choice(str(payload.get(key) or "").strip(), valid, what)
    if payload.get("phase") is not None and not 0 <= int(payload["phase"]) <= 5:
        raise ValueError("Phase must be between 0 and 5.")

    if action == "check-env":
        return [py, "-m", "research_foundry", "check-env"]

    if action == "list-projects":
        return [py, "-m", "research_foundry", "list-projects"]

    if action == "hunt-niche":
        topic = str(payload.get("topic") or "").strip()
        if not topic:
            raise ValueError("Please enter a specific STEM research topic.")
        cmd = [
            py, "-m", "research_foundry", "hunt-niche",
            "--topic", topic,
            "--niche", str(payload.get("niche") or "ai_ml"),
            "--venue", str(payload.get("venue") or ""),
            "--horizon", str(payload.get("horizon") or "7-14 days").strip(),
        ]
        if payload.get("compile", True):
            cmd.append("--compile")
        return cmd

    if action == "hunt-paper":
        paper = str(payload.get("paper") or "").strip()
        if not paper:
            raise ValueError("Please enter a DOI, arXiv ID/URL, paper title, or local PDF path.")
        cmd = [
            py, "-m", "research_foundry", "hunt-paper",
            "--paper", paper,
            "--niche", str(payload.get("niche") or "ai_ml"),
            "--venue", str(payload.get("venue") or ""),
            "--horizon", str(payload.get("horizon") or "7-14 days").strip(),
        ]
        if payload.get("compile", True):
            cmd.append("--compile")
        return cmd

    if action == "hunt-datasets":
        query = str(payload.get("query") or "").strip()
        if not query:
            raise ValueError("Please enter a dataset search query.")
        return [
            py, "-m", "research_foundry", "hunt-datasets",
            "--query", query,
            "--niche", str(payload.get("niche") or "ai_ml"),
        ]

    if action == "design-methodology":
        slug = _safe_project_slug(str(payload.get("project") or "--latest"))
        cmd = [py, "-m", "research_foundry", "design-methodology"]
        cmd.extend(["--latest"] if slug == "--latest" else ["--project-dir", slug])
        cmd.extend(["--gap-index", str(int(payload.get("gap_index", 0)))])
        if payload.get("venue"):
            cmd.extend(["--venue", str(payload["venue"])])
        if payload.get("horizon"):
            cmd.extend(["--horizon", str(payload["horizon"])])
        return cmd

    if action == "draft-paper":
        slug = _safe_project_slug(str(payload.get("project") or "--latest"))
        cmd = [py, "-m", "research_foundry", "draft-paper"]
        cmd.extend(["--latest"] if slug == "--latest" else ["--project-dir", slug])
        if payload.get("venue"):
            cmd.extend(["--venue", str(payload["venue"])])
        if payload.get("author"):
            cmd.extend(["--author", str(payload["author"]).strip()])
        if payload.get("compile", True):
            cmd.append("--compile")
        return cmd

    if action == "run-phase":
        slug = _safe_project_slug(str(payload.get("project") or "--latest"))
        phase = int(payload.get("phase", 0))
        cmd = [py, "-m", "research_foundry", "run-phase"]
        cmd.extend(["--latest"] if slug == "--latest" else ["--project-dir", slug])
        cmd.extend(["--phase", str(phase)])
        if payload.get("smoke_test"):
            cmd.append("--smoke-test")
        return cmd

    if action == "run-all":
        slug = _safe_project_slug(str(payload.get("project") or "--latest"))
        cmd = [py, "-m", "research_foundry", "run-all"]
        cmd.extend(["--latest"] if slug == "--latest" else ["--project-dir", slug])
        if payload.get("venue"):
            cmd.extend(["--venue", str(payload["venue"])])
        if payload.get("skip_completed", True):
            cmd.append("--skip-completed")
        if payload.get("compile", True):
            cmd.append("--compile")
        return cmd

    if action == "stats-eval":
        slug = _safe_project_slug(str(payload.get("project") or "--latest"))
        cmd = [py, "-m", "research_foundry", "run-phase"]
        cmd.extend(["--latest"] if slug == "--latest" else ["--project-dir", slug])
        cmd.extend(["--phase", "5"])
        return cmd

    raise ValueError(f"Unknown action: {action}")


def _persist_job_log(argv: list[str], action: str, rc: int | None, logs: str, elapsed: float) -> None:
    """Save UI-triggered terminal logs to projects/<slug>/results/logs/ and attach to run_history."""
    slug = ""
    if "--project-dir" in argv:
        idx = argv.index("--project-dir")
        if idx + 1 < len(argv):
            slug = argv[idx + 1]
    if not slug:
        # Check if CLI output emitted project_slug (e.g. hunt-niche / hunt-paper / --latest)
        for line in reversed(logs.splitlines()):
            if '"project_slug"' in line:
                parts = line.split('"project_slug"')[-1].split('"')
                if len(parts) >= 2 and parts[1].strip():
                    slug = parts[1].strip()
                    break
    if not slug:
        return
    proj_dir = (PROJECTS_DIR / slug).resolve()
    if not proj_dir.exists() or not proj_dir.is_relative_to(PROJECTS_DIR.resolve()):
        return

    res_dir = proj_dir / "results"
    logs_dir = res_dir / "logs"
    logs_dir.mkdir(parents=True, exist_ok=True)
    log_name = f"{time.strftime('%Y%m%d_%H%M%S')}_{action}.log"
    (logs_dir / log_name).write_text(logs, encoding="utf-8", errors="replace")
    log_rel = f"results/logs/{log_name}"

    history = load_run_history(proj_dir)
    if rc == 0 and history and history[0].get("action") == action and not history[0].get("log_file"):
        history[0]["log_file"] = log_rel
        history[0]["command"] = " ".join(argv)
        history[0]["elapsed"] = round(elapsed, 1)
        (res_dir / "run_history.json").write_text(json.dumps(history, indent=2, ensure_ascii=False), encoding="utf-8")
    elif rc != 0:
        record_run(
            proj_dir,
            action,
            command=" ".join(argv),
            ok=False,
            returncode=rc,
            elapsed=elapsed,
            raw_log=logs,
        )


def run_command_async(argv: list[str], action: str) -> bool:
    """Atomically claim the single job slot and start the job. Returns False if one is already running."""
    with JOB_LOCK:
        if JOB_STATE["running"]:
            return False
        JOB_STATE["running"] = True
        JOB_STATE["action"] = action
        JOB_STATE["command"] = " ".join(argv)
        JOB_STATE["logs"] = f"$ {' '.join(argv)}\n" + ("-" * 68) + "\n"
        JOB_STATE["returncode"] = None
        JOB_STATE["started_at"] = time.time()
        JOB_STATE["finished_at"] = None

    def worker() -> None:
        global ACTIVE_PROC
        try:
            env = {**os.environ, "PYTHONUNBUFFERED": "1", "PYTHONUTF8": "1", "PYTHONIOENCODING": "utf-8"}
            proc = subprocess.Popen(
                argv,
                cwd=str(ROOT_DIR),
                env=env,
                stdout=subprocess.PIPE,
                stderr=subprocess.STDOUT,
                text=True,
                bufsize=1,
                encoding="utf-8",
                errors="replace",
            )
            with JOB_LOCK:
                ACTIVE_PROC = proc
            assert proc.stdout is not None
            for line in proc.stdout:
                with JOB_LOCK:
                    logs = JOB_STATE["logs"] + line
                    JOB_STATE["logs"] = logs[-MAX_LOG_CHARS:] if len(logs) > MAX_LOG_CHARS else logs
            proc.wait()
            with JOB_LOCK:
                JOB_STATE["returncode"] = proc.returncode
                JOB_STATE["logs"] += f"\n[Process exited with code {proc.returncode}]\n"
        except Exception as exc:
            with JOB_LOCK:
                JOB_STATE["returncode"] = -1
                JOB_STATE["logs"] += f"\n[Error]: {exc}\n"
        finally:
            with JOB_LOCK:
                ACTIVE_PROC = None
                JOB_STATE["running"] = False
                JOB_STATE["finished_at"] = time.time()
                final_rc = JOB_STATE["returncode"]
                final_logs = JOB_STATE["logs"]
                elapsed = (JOB_STATE["finished_at"] - JOB_STATE["started_at"]) if JOB_STATE.get("started_at") else 0.0
            try:
                _persist_job_log(argv, action, final_rc, final_logs, elapsed)
            except Exception:
                pass

    threading.Thread(target=worker, daemon=True).start()
    return True


def stop_active_job() -> bool:
    with JOB_LOCK:
        proc = ACTIVE_PROC
    if proc is None:
        return False
    try:
        if os.name == "nt":  # also kill child processes (e.g. tectonic) that terminate() would orphan
            subprocess.run(["taskkill", "/F", "/T", "/PID", str(proc.pid)], capture_output=True, check=False)
        else:
            proc.terminate()
        with JOB_LOCK:
            JOB_STATE["logs"] += "\n[Job terminated by user]\n"
        return True
    except Exception:
        return False


class ReusableThreadingHTTPServer(ThreadingHTTPServer):
    # On Windows, SO_REUSEADDR lets a second server bind an occupied port and get shadowed by the old PID.
    allow_reuse_address = os.name != "nt"


class FoundryHandler(BaseHTTPRequestHandler):
    def _send_bytes(self, body: bytes, content_type: str, code: int = 200, extra_headers: dict[str, str] | None = None) -> None:
        headers = {"Cache-Control": "no-store", "X-Content-Type-Options": "nosniff", **(extra_headers or {})}
        try:
            self.send_response(code)
            self.send_header("Content-Type", content_type)
            self.send_header("Content-Length", str(len(body)))
            for k, v in headers.items():
                self.send_header(k, v)
            self.end_headers()
            self.wfile.write(body)
        except (BrokenPipeError, ConnectionResetError, ConnectionAbortedError):
            pass  # browser cancelled the request (common for PDF viewers); nothing to do

    def _host_ok(self) -> bool:
        """Reject DNS-rebinding: only answer requests addressed to this machine's loopback."""
        host = (self.headers.get("Host") or "").rsplit(":", 1)[0].strip("[]").lower()
        return host in {"127.0.0.1", "localhost", "::1"}

    def _origin_ok(self) -> bool:
        """Reject cross-site POSTs: any web page could otherwise launch pipeline jobs on this machine."""
        origin = self.headers.get("Origin")
        if not origin:
            return True
        netloc = urllib.parse.urlparse(origin).netloc.rsplit(":", 1)[0].strip("[]").lower()
        return netloc in {"127.0.0.1", "localhost", "::1"}

    def _send_json(self, obj: Any, code: int = 200) -> None:
        self._send_bytes(json.dumps(obj, ensure_ascii=False).encode("utf-8"), "application/json; charset=utf-8", code)

    def do_GET(self) -> None:
        if not self._host_ok():
            self._send_json({"error": "Forbidden host"}, 403)
            return
        parsed = urllib.parse.urlparse(self.path)
        path = parsed.path
        qs = urllib.parse.parse_qs(parsed.query)

        if path == "/":
            dist_index = WEB_DIST / "index.html"
            target = dist_index if dist_index.exists() else WEB_INDEX
            html = target.read_bytes() if target.exists() else b"<h1>Missing web UI</h1>"
            self._send_bytes(html, "text/html; charset=utf-8")
            return

        if path.startswith("/assets/") or path.startswith("/art/"):
            rel = path.lstrip("/")
            candidate = (WEB_DIST / rel).resolve()
            if candidate.is_relative_to(WEB_DIST.resolve()) and candidate.is_file():
                ctype, _ = mimetypes.guess_type(str(candidate))
                if candidate.suffix.lower() == ".js":
                    ctype = "application/javascript; charset=utf-8"
                elif candidate.suffix.lower() == ".css":
                    ctype = "text/css; charset=utf-8"
                elif candidate.suffix.lower() == ".woff2":
                    ctype = "font/woff2"
                elif candidate.suffix.lower() == ".svg":
                    ctype = "image/svg+xml"
                # Vite hashes asset filenames, so they can be cached forever; keep index.html uncached.
                self._send_bytes(
                    candidate.read_bytes(),
                    ctype or "application/octet-stream",
                    200,
                    {"Cache-Control": "public, max-age=31536000, immutable"},
                )
                return
            self.send_error(404)
            return

        if path == "/api/health":
            self._send_json(
                {
                    "ok": True,
                    "cloud": False,
                    "db_connected": False,
                    "local_disk": True,
                    "tectonic": find_tectonic(),
                    "backends": detect_available_backends(),
                    "project_count": len(get_projects()),
                }
            )
            return

        if path == "/api/auth":
            prof_path = PROJECTS_DIR / ".local_profile.json"
            user = _read_json_safe(prof_path, None)
            self._send_json({"ok": True, "local": True, "user": user})
            return

        if path == "/api/config":
            self._send_json(get_config())
            return

        if path == "/api/projects":
            self._send_json(get_projects())
            return

        if path == "/api/project":
            slug = (qs.get("slug") or [""])[0]
            try:
                self._send_json(get_project_detail(slug))
            except FileNotFoundError as exc:
                self._send_json({"error": str(exc)}, 404)
            return

        if path == "/api/file":
            slug = (qs.get("slug") or [""])[0]
            rel = (qs.get("path") or [""])[0]
            download = (qs.get("download") or ["0"])[0] == "1"
            try:
                proj_dir = (PROJECTS_DIR / slug).resolve()
                if not proj_dir.is_relative_to(PROJECTS_DIR.resolve()):
                    raise PermissionError("Invalid project slug")
                target = (proj_dir / rel).resolve()
                if not target.is_relative_to(proj_dir) or not target.is_file():
                    raise FileNotFoundError(f"File not found: {rel}")
                ctype, _ = mimetypes.guess_type(str(target))
                if target.suffix.lower() == ".pdf":
                    ctype = "application/pdf"
                elif target.suffix.lower() in (".tex", ".bib", ".md", ".json", ".py", ".csv", ".log"):
                    ctype = "text/plain; charset=utf-8"
                headers = {}
                if download:
                    headers["Content-Disposition"] = f'attachment; filename="{target.name}"'
                self._send_bytes(target.read_bytes(), ctype or "application/octet-stream", 200, headers)
            except PermissionError as exc:
                self._send_json({"error": str(exc)}, 403)
            except FileNotFoundError as exc:
                self._send_json({"error": str(exc)}, 404)
            return

        if path == "/api/status":
            with JOB_LOCK:
                state = dict(JOB_STATE)
            logs = state["logs"]
            state["log_truncated"] = len(logs) > STATUS_LOG_TAIL
            state["logs"] = logs[-STATUS_LOG_TAIL:]
            started = state.get("started_at")
            end = state.get("finished_at") or time.time()
            state["elapsed"] = round(end - started, 1) if started else 0.0
            self._send_json(state)
            return

        if path.startswith("/api/"):
            self._send_json({"error": f"Unknown endpoint: {path}"}, 404)
            return
        self.send_error(404)

    def do_POST(self) -> None:
        if not self._host_ok() or not self._origin_ok():
            self._send_json({"error": "Forbidden origin"}, 403)
            return
        # Requiring a JSON content type forces a CORS preflight for cross-site pages, which we never grant.
        req_path = self.path.split("?")[0]
        if "application/json" not in (self.headers.get("Content-Type") or "").lower() and req_path in {"/api/run", "/api/plan", "/api/auth"}:
            self._send_json({"error": "Content-Type must be application/json"}, 415)
            return
        parsed = urllib.parse.urlparse(self.path)
        if parsed.path == "/api/stop":
            stopped = stop_active_job()
            self._send_json({"ok": True, "stopped": stopped})
            return

        if parsed.path == "/api/auth":
            try:
                length = int(self.headers.get("Content-Length", 0))
                if length > MAX_BODY_BYTES:
                    raise ValueError("Request body too large.")
                payload = json.loads(self.rfile.read(length).decode("utf-8") or "{}")
                action = str(payload.get("action") or "").strip()
                prof_path = PROJECTS_DIR / ".local_profile.json"
                if action == "logout":
                    if prof_path.exists():
                        prof_path.unlink()
                    self._send_json({"ok": True, "user": None})
                    return
                existing = _read_json_safe(prof_path, {}) or {}
                email = str(payload.get("email") or existing.get("email") or "local@research.foundry").strip()
                user = {
                    "id": "local-disk",
                    "email": email,
                    "display_name": str(payload.get("display_name") or existing.get("display_name") or email.split("@")[0]).strip(),
                    "default_niche": str(payload.get("default_niche") or existing.get("default_niche") or "ai_ml"),
                    "default_venue": str(payload.get("default_venue") or existing.get("default_venue") or "neurips"),
                }
                PROJECTS_DIR.mkdir(parents=True, exist_ok=True)
                prof_path.write_text(json.dumps(user, indent=2), encoding="utf-8")
                self._send_json({"ok": True, "user": user})
            except Exception as exc:
                self._send_json({"error": str(exc)}, 400)
            return

        if parsed.path == "/api/plan":
            try:
                length = int(self.headers.get("Content-Length", 0))
                if length > MAX_BODY_BYTES:
                    raise ValueError("Request body too large.")
                payload = json.loads(self.rfile.read(length).decode("utf-8") or "{}")
                if not isinstance(payload, dict):
                    raise ValueError("Request body must be a JSON object.")
                slug = _safe_project_slug(str(payload.get("project") or ""))
                if not slug or slug == "--latest":
                    raise ValueError("A specific project slug is required.")
                proj_dir = (PROJECTS_DIR / slug).resolve()
                saved = save_plan_state(
                    proj_dir,
                    list(payload.get("completed_tasks") or []),
                    str(payload.get("notes") or ""),
                )
                self._send_json({"ok": True, "plan_state": saved})
            except Exception as exc:
                self._send_json({"error": str(exc)}, 400)
            return

        if parsed.path == "/api/run":
            try:
                length = int(self.headers.get("Content-Length", 0))
                if length > MAX_BODY_BYTES:
                    raise ValueError("Request body too large.")
                payload = json.loads(self.rfile.read(length).decode("utf-8") or "{}")
                if not isinstance(payload, dict):
                    raise ValueError("Request body must be a JSON object.")
                argv = build_argv(payload)
                action = str(payload.get("action") or "")
                if not run_command_async(argv, action):
                    self._send_json({"error": "A job is already running. Stop it or wait for completion."}, 409)
                    return
                self._send_json({"ok": True, "action": action, "command": " ".join(argv)})
            except Exception as exc:
                self._send_json({"error": str(exc)}, 400)
            return

        self.send_error(404)

    def log_message(self, format: str, *args: Any) -> None:
        return


def serve_ui(*, host: str = DEFAULT_HOST, port: int = DEFAULT_PORT, open_browser: bool = True) -> None:
    url = f"http://{host}:{port}"
    print(f"Research Foundry Command Center running at {url}")
    print("Press Ctrl+C to stop the server.")
    if open_browser:
        threading.Timer(0.6, lambda: webbrowser.open(url)).start()
    ReusableThreadingHTTPServer((host, port), FoundryHandler).serve_forever()


def main() -> int:
    parser = argparse.ArgumentParser(description="Launch the Research Foundry local web Command Center.")
    parser.add_argument("--host", default=DEFAULT_HOST)
    parser.add_argument("--port", type=int, default=DEFAULT_PORT)
    parser.add_argument("--no-browser", action="store_true")
    args = parser.parse_args()
    serve_ui(host=args.host, port=args.port, open_browser=not args.no_browser)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
