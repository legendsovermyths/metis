"""Minimal Vertex AI Gemini client, same endpoint and auth as prod (VERTEX_AI_SERVICE_ACCOUNT in service/.env)."""
import json
import os
import re
import threading
import time
from pathlib import Path

import requests
from google.auth.transport.requests import Request
from google.oauth2 import service_account

MODEL = os.environ.get("LAB_MODEL", "gemini-4-neon")
VERTEX_BASE = "https://aiplatform.googleapis.com"
SCOPE = "https://www.googleapis.com/auth/cloud-platform"
ENV_PATH = Path(__file__).resolve().parents[2] / "service" / ".env"
CALLS_DIR = Path(__file__).resolve().parent / "out" / "calls"

_lock = threading.Lock()
_creds = None
_project = None


def _env(key):
    for line in ENV_PATH.read_text().splitlines():
        if line.startswith(f"{key}="):
            v = line.split("=", 1)[1].strip()
            if len(v) >= 2 and v[0] == v[-1] and v[0] in "'\"":
                v = v[1:-1]
            return v
    raise RuntimeError(f"{key} not found in {ENV_PATH}")


def _token():
    global _creds, _project
    with _lock:
        if _creds is None:
            sa = json.loads(_env("VERTEX_AI_SERVICE_ACCOUNT"))
            _project = sa["project_id"]
            _creds = service_account.Credentials.from_service_account_info(sa, scopes=[SCOPE])
        if not _creds.valid:
            _creds.refresh(Request())
        return _creds.token


def _text(resp):
    parts = resp["candidates"][0]["content"]["parts"]
    texts = [p["text"] for p in parts if p.get("text") and not p.get("thought")]
    if not texts:
        raise RuntimeError(f"no text in response: {json.dumps(resp)[:500]}")
    return "".join(texts)


def _parse(raw):
    try:
        return json.loads(raw)
    except json.JSONDecodeError:
        m = re.search(r"\{.*\}", raw, re.S)
        if m:
            return json.loads(m.group(0))
        raise


def ask_json(system, user, name, model=None):
    model = model or MODEL
    body = {
        "systemInstruction": {"parts": [{"text": system}]},
        "contents": [{"role": "user", "parts": [{"text": user}]}],
        "generationConfig": {"responseMimeType": "application/json", "maxOutputTokens": 65535},
    }
    last = ""
    for attempt in range(4):
        if attempt:
            time.sleep(10 * attempt)
        token = _token()
        url = (f"{VERTEX_BASE}/v1/projects/{_project}/locations/global/"
               f"publishers/google/models/{model}:generateContent")
        start = time.time()
        try:
            r = requests.post(url, json=body, timeout=900,
                              headers={"Authorization": f"Bearer {token}"})
        except requests.RequestException as e:
            last = str(e)
            continue
        if r.status_code != 200:
            last = f"{r.status_code}: {r.text[:500]}"
            if r.status_code in (408, 429, 500, 502, 503, 504):
                continue
            raise RuntimeError(last)
        resp = r.json()
        raw = _text(resp)
        CALLS_DIR.mkdir(parents=True, exist_ok=True)
        (CALLS_DIR / f"{name}.json").write_text(json.dumps(
            {"model": model, "seconds": round(time.time() - start, 1),
             "usage": resp.get("usageMetadata"), "system": system, "user": user, "raw": raw},
            indent=1))
        try:
            return _parse(raw)
        except json.JSONDecodeError as e:
            last = f"bad json: {e}"
    raise RuntimeError(f"LLM call {name} failed: {last}")
