"""Optional 100% free local/CLI synthesis adapter (defaults cleanly to deterministic + Antigravity native mode)."""

from __future__ import annotations

import json
import os
import shutil
import subprocess
import urllib.request
from typing import Any

from research_foundry.config_loader import load_dotenv


def detect_available_backends() -> dict[str, Any]:
    load_dotenv()
    available: dict[str, Any] = {
        "antigravity_native": True,
        "deterministic": True,
        "ollama": False,
        "lmstudio": False,
        "claude_cli": bool(shutil.which("claude")),
        "gemini_api": bool(os.environ.get("GEMINI_API_KEY", "").strip()),
    }
    ollama_host = os.environ.get("OLLAMA_HOST", "http://localhost:11434").rstrip("/")
    try:
        with urllib.request.urlopen(f"{ollama_host}/api/tags", timeout=1.5) as resp:
            data = json.loads(resp.read().decode("utf-8"))
            models = [m.get("name") for m in data.get("models", []) if m.get("name")]
            if models:
                available["ollama"] = models
    except Exception:
        pass
    lm_host = os.environ.get("LMSTUDIO_HOST", "http://localhost:1234/v1").rstrip("/")
    try:
        with urllib.request.urlopen(f"{lm_host}/models", timeout=1.5) as resp:
            data = json.loads(resp.read().decode("utf-8"))
            models = [m.get("id") for m in data.get("data", []) if m.get("id")]
            if models:
                available["lmstudio"] = models
    except Exception:
        pass
    return available


def synthesize_optional_llm(prompt: str, *, backend: str = "none", model: str = "") -> str | None:
    """Optionally refine prose via local free Ollama / LM Studio / Claude CLI if explicitly requested."""
    load_dotenv()
    mode = (backend or "none").strip().lower()
    if mode in ("none", "deterministic", "antigravity", "auto"):
        return None
    if mode == "ollama":
        host = os.environ.get("OLLAMA_HOST", "http://localhost:11434").rstrip("/")
        mdl = model or os.environ.get("OLLAMA_MODEL", "").strip()
        if not mdl:
            avail = detect_available_backends().get("ollama")
            if isinstance(avail, list) and avail:
                mdl = avail[0]
        if not mdl:
            return None
        payload = json.dumps({"model": mdl, "prompt": prompt, "stream": False}).encode("utf-8")
        req = urllib.request.Request(f"{host}/api/generate", data=payload, headers={"Content-Type": "application/json"})
        with urllib.request.urlopen(req, timeout=120) as resp:
            return str(json.loads(resp.read().decode("utf-8")).get("response") or "").strip() or None
    if mode == "lmstudio":
        host = os.environ.get("LMSTUDIO_HOST", "http://localhost:1234/v1").rstrip("/")
        avail = detect_available_backends().get("lmstudio")
        mdl = model or (avail[0] if isinstance(avail, list) and avail else "local-model")
        payload = json.dumps(
            {"model": mdl, "messages": [{"role": "user", "content": prompt}], "temperature": 0.2}
        ).encode("utf-8")
        req = urllib.request.Request(f"{host}/chat/completions", data=payload, headers={"Content-Type": "application/json"})
        with urllib.request.urlopen(req, timeout=120) as resp:
            data = json.loads(resp.read().decode("utf-8"))
            return str(data["choices"][0]["message"]["content"]).strip() or None
    if mode == "claude_cli":
        claude_bin = shutil.which("claude")
        if not claude_bin:
            return None
        proc = subprocess.run([claude_bin, "-p", prompt], capture_output=True, text=True, timeout=180, check=False)
        return proc.stdout.strip() if proc.returncode == 0 and proc.stdout.strip() else None
    return None
