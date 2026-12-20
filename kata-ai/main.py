"""AI Kata Analyzer — standalone FastAPI service inside the Bunkai Explorer stack.

Runs in its own Docker container (``bunkai-explorer-kata-ai``) on the shared
``bunkai-network``. Endpoints (also proxied by Nginx/Vite/gateway under /ai-kata):

  GET  /ai-kata/health        — service/model status
  GET  /ai-kata/model-info    — quality autoencoder + reference bank cards
  POST /ai-kata/analyze       — raw video bytes in request body
       query: filename, sample_fps, start_sec, end_sec, max_seconds, max_width, kata

The analysis runs in a worker thread under a semaphore so requests do not block
the async event loop; viewpoint compensation for awkward camera angles is done
inside the pipeline using MediaPipe 3D landmarks.
"""
from __future__ import annotations

import asyncio
import json
import tempfile
from pathlib import Path
from typing import Optional

from fastapi import FastAPI, HTTPException, Query, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.config import BANK_CARD_PATH, BANK_V2_PATH, MODEL_CARD_PATH, MODEL_PATH
from app.pipeline import KataAnalyzer

app = FastAPI(
    title="AI Kata Analyzer — Bunkai Explorer",
    description="Pose-based Shotokan kata assessment for all 26 katas with viewpoint compensation, kime and movement diagnostics.",
    version="0.3.0",
)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

_analyzer: Optional[KataAnalyzer] = None
_load_error: Optional[str] = None
_analysis_lock: Optional[asyncio.Semaphore] = None
MAX_UPLOAD_BYTES = 600 * 1024 * 1024


def _models_exist() -> bool:
    return all(p.exists() for p in (MODEL_PATH, BANK_V2_PATH))


def _get_analyzer() -> KataAnalyzer:
    global _analyzer, _load_error
    if _analyzer is not None:
        return _analyzer
    try:
        _analyzer = KataAnalyzer(MODEL_PATH, BANK_V2_PATH)
        _load_error = None
        return _analyzer
    except Exception as exc:  # noqa: BLE001
        _load_error = str(exc)
        raise HTTPException(status_code=503, detail=f"Kata model/reference bank not loaded: {exc}") from exc


def _get_semaphore() -> asyncio.Semaphore:
    global _analysis_lock
    if _analysis_lock is None:
        _analysis_lock = asyncio.Semaphore(1)
    return _analysis_lock


def _health_payload():
    ok = _models_exist()
    loaded = _analyzer is not None
    if ok and not loaded:
        try:
            _get_analyzer()
            loaded = True
        except HTTPException:
            loaded = False
    return {
        "status": "ok" if loaded else "degraded",
        "model_loaded": bool(loaded),
        "model_files": [MODEL_PATH.name, BANK_V2_PATH.name],
        "num_katas": 26,
        "error": _load_error,
        "container": "bunkai-explorer-kata-ai",
        "service": "kata-ai",
        "base_path": "/ai-kata",
    }


@app.get("/health")
def root_health():
    return _health_payload()


@app.get("/ai-kata/health")
def health():
    return _health_payload()


@app.get("/ai-kata/model-info")
def model_info():
    out = {}
    for key, path in (("quality_autoencoder", MODEL_CARD_PATH), ("reference_bank_v2", BANK_CARD_PATH)):
        if Path(path).exists():
            out[key] = json.loads(Path(path).read_text(encoding="utf-8"))
    if not out:
        raise HTTPException(status_code=404, detail="Model cards not found")
    return out


@app.post("/ai-kata/analyze")
async def analyze(
    request: Request,
    filename: str = Query("clip.mp4"),
    sample_fps: float = Query(10.0, ge=4.0, le=30.0),
    start_sec: float = Query(0.0, ge=0.0),
    end_sec: Optional[float] = Query(None, ge=0.0),
    max_seconds: float = Query(120.0, ge=1.0, le=600.0),
    max_width: int = Query(640, ge=320, le=1280),
    kata: Optional[str] = Query(None, description="Optional expected kata name; auto-recognized if omitted"),
):
    analyzer = _get_analyzer()
    suffix = Path(filename).suffix.lower()
    if suffix not in {".mp4", ".mov", ".mkv", ".avi", ".webm", ".m4v"}:
        suffix = ".mp4"

    tmp_path = None
    try:
        with tempfile.NamedTemporaryFile(delete=False, suffix=suffix) as fh:
            tmp_path = Path(fh.name)
            total = 0
            async for chunk in request.stream():
                if not chunk:
                    continue
                total += len(chunk)
                if total > MAX_UPLOAD_BYTES:
                    raise HTTPException(status_code=413, detail="Video body is too large")
                fh.write(chunk)
        if total < 1024:
            raise HTTPException(status_code=400, detail="Empty or too small video body")

        effective_end = end_sec
        if effective_end is None:
            effective_end = start_sec + max_seconds

        async with _get_semaphore():
            result = await asyncio.to_thread(
                analyzer.analyze_video,
                tmp_path,
                sample_fps=sample_fps,
                start_sec=start_sec,
                end_sec=effective_end,
                max_width=max_width,
                kata=kata,
            )
        result["video"]["original_filename"] = filename
        return result
    except HTTPException:
        raise
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    except RuntimeError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except Exception as exc:  # noqa: BLE001
        raise HTTPException(status_code=500, detail=f"Analysis failed: {exc}") from exc
    finally:
        if tmp_path is not None:
            try:
                tmp_path.unlink(missing_ok=True)
            except Exception:  # noqa: BLE001
                pass


@app.get("/")
def root():
    return JSONResponse({
        "service": "kata-ai",
        "container": "bunkai-explorer-kata-ai",
        "endpoints": ["/ai-kata/health", "/ai-kata/model-info", "/ai-kata/analyze"],
    })
