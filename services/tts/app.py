"""
Dịch vụ cầu nối FastAPI cho VieNeu-TTS chạy cục bộ (mặc định http://127.0.0.1:8000).
Cung cấp 3 endpoint chuẩn của Cartoon Studio:
  - GET  /health
  - GET  /voices
  - POST /synthesize  { text, voice, speed, return_format } -> audio/wav hoặc JSON

Cách chạy trực tiếp:
  python -m uvicorn services.tts.app:app --host 127.0.0.1 --port 8000
"""

from __future__ import annotations

import base64
import io
import json
import logging
import os
import sys
import threading
import wave
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Any, Optional

os.environ.setdefault("HF_HUB_OFFLINE", "1")

import numpy as np
from fastapi import FastAPI, HTTPException, Response
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

log = logging.getLogger("rendervid.vieneu_bridge")
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s %(levelname)s %(name)s: %(message)s",
)

PROJECT_ROOT = Path(__file__).resolve().parents[2]
DEFAULT_LOCAL_VOICES_DIR = PROJECT_ROOT / "local-voices"

LEGACY_VOICE_HINTS: dict[str, tuple[str, ...]] = {
    "nam-mien-bac": ("Thiện Minh", "Hải Đăng", "Quang Sơn"),
    "nu-mien-bac": ("Mai Anh", "Ngọc Huyền", "Trúc Ly"),
    "nam-mien-nam": ("Quang Sơn", "Thiện Minh", "Hải Đăng"),
    "nu-mien-nam": ("Thùy Dung", "Ngọc Trân", "Mai Anh"),
}


class SynthesizeRequest(BaseModel):
    text: str = Field(..., min_length=1, max_length=5000)
    voice: str = Field(default="default")
    speed: float = Field(default=1.0, ge=0.6, le=1.6)
    return_format: Optional[str] = Field(default="wav")  # "wav" | "json"


class _VieNeuBridge:
    def __init__(self) -> None:
        self.tts: Any = None
        self.backend: str = "uninitialized"
        self.mode: str = os.environ.get("VIENEU_MODE", "v3turbo")
        self.sample_rate: int = 48000
        self.error: Optional[str] = None
        self.local_voice_params: dict[str, dict[str, Any]] = {}
        self._infer_lock = threading.Lock()
        self._load_lock = threading.Lock()

    def _resolve_local_voices_dir(self) -> Path:
        raw = os.environ.get("LOCAL_VOICES_DIR", "").strip()
        if raw:
            p = Path(raw)
            return p if p.is_absolute() else (PROJECT_ROOT / p).resolve()
        return DEFAULT_LOCAL_VOICES_DIR

    def _register_local_voices(self, tts: Any) -> int:
        voices_dir = self._resolve_local_voices_dir()
        if not voices_dir.exists() or not voices_dir.is_dir():
            return 0

        enrolled = 0
        config_path = voices_dir / "voices.json"
        if config_path.exists():
            try:
                entries = json.loads(config_path.read_text(encoding="utf-8"))
                if isinstance(entries, list):
                    for item in entries:
                        if not isinstance(item, dict):
                            continue
                        name = str(item.get("name", "")).strip()
                        rel_file = str(item.get("file", "")).strip()
                        if not name or not rel_file:
                            continue
                        wav_path = (voices_dir / rel_file).resolve()
                        if not wav_path.exists():
                            continue
                        tts.add_voice(
                            name=name,
                            ref_audio=wav_path,
                            description=str(item.get("description", "Giọng local")),
                            gender=str(item.get("gender", "")),
                            save=False,
                        )
                        params: dict[str, Any] = {}
                        for k in ("temperature", "top_k", "top_p", "silence_p"):
                            if k in item and item[k] is not None:
                                params[k] = item[k]
                        if params:
                            self.local_voice_params[name] = params
                        enrolled += 1
            except Exception as exc:
                log.warning("Không thể đọc cấu hình %s: %s", config_path, exc)

        # Tự nạp thêm các file .wav đặt trực tiếp trong thư mục local-voices/ (nếu chưa có trong voices.json)
        presets: dict[str, Any] = getattr(tts, "_preset_voices", {}) or {}
        for wav_path in sorted(voices_dir.glob("*.wav")):
            stem = wav_path.stem.strip()
            if not stem or stem.startswith("ref_") or stem in presets:
                continue
            try:
                tts.add_voice(
                    name=stem,
                    ref_audio=wav_path,
                    description="Giọng local từ thư mục riêng",
                    save=False,
                )
                enrolled += 1
            except Exception as exc:
                log.warning("Bỏ qua giọng local %s: %s", wav_path.name, exc)

        if enrolled > 0:
            log.info("Đã nạp %d giọng local từ %s", enrolled, voices_dir)
        return enrolled

    def ensure_loaded(self) -> Any:
        if self.tts is not None:
            return self.tts
        with self._load_lock:
            if self.tts is not None:
                return self.tts

            repo_raw = os.environ.get("VIENEU_REPO_DIR", "").strip()
            if repo_raw:
                repo_dir = Path(repo_raw)
                src_dir = repo_dir / "src"
                if src_dir.exists() and str(src_dir) not in sys.path:
                    sys.path.insert(0, str(src_dir))

            try:
                from vieneu import Vieneu

                backend = os.environ.get("VIENEU_BACKEND", "auto")
                device = os.environ.get("VIENEU_DEVICE", "auto")
                log.info("Đang nạp VieNeu-TTS (mode=%s, backend=%s, device=%s)...", self.mode, backend, device)
                kwargs: dict[str, Any] = {}
                if self.mode in ("v3turbo", "v3nano"):
                    kwargs["backend"] = backend
                    kwargs["device"] = device
                tts = Vieneu(mode=self.mode, **kwargs)
                self._register_local_voices(tts)
                self.tts = tts
                self.backend = getattr(self.tts, "backend", self.mode)
                self.sample_rate = int(getattr(self.tts, "sample_rate", 48000))
                self.error = None
                log.info(
                    "VieNeu-TTS sẵn sàng: backend=%s, sample_rate=%d, voices=%d",
                    self.backend,
                    self.sample_rate,
                    len(getattr(self.tts, "_preset_voices", {})),
                )
                return self.tts
            except Exception as exc:
                self.error = str(exc)
                log.exception("Không thể nạp VieNeu-TTS")
                raise

    def resolve_voice(self, requested: str) -> Optional[str]:
        tts = self.ensure_loaded()
        presets: dict[str, Any] = getattr(tts, "_preset_voices", {}) or {}
        if not presets:
            return None

        cleaned = (requested or "").strip()
        if not cleaned or cleaned == "default":
            default_v = getattr(tts, "_default_voice", None)
            if default_v and default_v in presets:
                return default_v
            return next(iter(presets))

        if cleaned in presets:
            return cleaned

        resolver = getattr(tts, "resolve_voice_name", None)
        if callable(resolver):
            resolved = resolver(cleaned)
            if resolved:
                return resolved

        for candidate in LEGACY_VOICE_HINTS.get(cleaned, ()):
            if candidate in presets:
                return candidate

        lowered = cleaned.lower()
        for name in presets:
            if name.lower() == lowered:
                return name

        return getattr(tts, "_default_voice", None) or next(iter(presets))

    def list_voices(self) -> list[dict[str, str]]:
        tts = self.ensure_loaded()
        presets: dict[str, Any] = getattr(tts, "_preset_voices", {}) or {}
        default_v = getattr(tts, "_default_voice", None) or (next(iter(presets)) if presets else "")
        items: list[dict[str, str]] = [
            {
                "id": "default",
                "name": "default",
                "label": f"Mặc định ({default_v})" if default_v else "Giọng mặc định",
            }
        ]
        for name, meta in presets.items():
            desc = meta.get("description", "") if isinstance(meta, dict) else ""
            label = f"{name} — {desc}" if desc else name
            items.append({"id": name, "name": name, "label": label})
        return items

    def synthesize_wav_bytes(self, text: str, voice: str, speed: float) -> tuple[bytes, int, int]:
        tts = self.ensure_loaded()
        resolved_voice = self.resolve_voice(voice)
        infer_kwargs: dict[str, Any] = {"voice": resolved_voice}
        if resolved_voice and resolved_voice in self.local_voice_params:
            infer_kwargs.update(self.local_voice_params[resolved_voice])
        with self._infer_lock:
            wav = tts.infer(text, **infer_kwargs)

        audio = np.asarray(wav, dtype=np.float32).reshape(-1)
        if audio.size == 0:
            raise RuntimeError("VieNeu-TTS trả về audio rỗng.")

        if abs(speed - 1.0) > 0.02:
            try:
                import librosa

                audio = librosa.effects.time_stretch(audio, rate=float(speed))
            except Exception as exc:
                log.warning("Bỏ qua điều chỉnh tốc độ (speed=%.2f): %s", speed, exc)

        pcm16 = (np.clip(audio, -1.0, 1.0) * 32767.0).astype("<i2")
        buf = io.BytesIO()
        with wave.open(buf, "wb") as wf:
            wf.setnchannels(1)
            wf.setsampwidth(2)
            wf.setframerate(self.sample_rate)
            wf.writeframes(pcm16.tobytes())

        wav_bytes = buf.getvalue()
        duration_ms = max(100, round((len(pcm16) / max(1, self.sample_rate)) * 1000))
        return wav_bytes, duration_ms, self.sample_rate


BRIDGE = _VieNeuBridge()


@asynccontextmanager
async def _lifespan(_app: FastAPI):
    # Nạp model trong luồng nền để cổng 8000 mở ngay lập tức (<1s)
    threading.Thread(target=BRIDGE.ensure_loaded, daemon=True, name="vieneu-loader").start()
    yield


app = FastAPI(
    title="Cartoon Studio VieNeu-TTS Bridge",
    version="3.0.0",
    lifespan=_lifespan,
)

# Cho phép trình duyệt Cartoon Studio (localhost hoặc AI Studio preview) gọi trực tiếp dịch vụ local
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
def health() -> dict[str, Any]:
    return {
        "status": "ok" if BRIDGE.tts is not None else ("error" if BRIDGE.error else "loading"),
        "ready": BRIDGE.tts is not None,
        "engine": "vieneu-tts",
        "mode": BRIDGE.mode,
        "backend": BRIDGE.backend,
        "sample_rate": BRIDGE.sample_rate,
        "error": BRIDGE.error,
    }


@app.get("/voices")
def list_voices() -> dict[str, Any]:
    return {
        "engine": "vieneu-tts",
        "voices": BRIDGE.list_voices(),
    }


@app.post("/synthesize")
def synthesize(req: SynthesizeRequest) -> Any:
    try:
        wav_bytes, duration_ms, sample_rate = BRIDGE.synthesize_wav_bytes(
            text=req.text,
            voice=req.voice,
            speed=req.speed,
        )
    except Exception as exc:
        if BRIDGE.error:
            raise HTTPException(status_code=503, detail=f"VieNeu-TTS chưa sẵn sàng: {BRIDGE.error}") from exc
        log.exception("Lỗi tổng hợp giọng nói VieNeu-TTS")
        raise HTTPException(status_code=500, detail=f"Lỗi tổng hợp giọng nói: {exc}") from exc

    if (req.return_format or "wav").lower() == "json":
        return {
            "audio_base64": base64.b64encode(wav_bytes).decode("ascii"),
            "duration_ms": duration_ms,
            "sample_rate": sample_rate,
            "voice": req.voice,
        }

    return Response(
        content=wav_bytes,
        media_type="audio/wav",
        headers={
            "X-Audio-Duration-Ms": str(duration_ms),
            "X-Sample-Rate": str(sample_rate),
        },
    )
