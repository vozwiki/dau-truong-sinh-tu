import gc
import json
import logging
import re
import shutil
import subprocess
import sys
from pathlib import Path

VOICE_CATALOG = json.loads(Path(__file__).with_name("voices.json").read_text(encoding="utf-8"))
VOICES = frozenset(item["id"] for item in VOICE_CATALOG["presets"])
DEFAULT_VOICES = tuple(VOICE_CATALOG["defaults"][gender] for gender in ("male", "female"))


def startup_voices(settings_path):
    try:
        settings = json.loads(settings_path.read_text(encoding="utf-8"))
        if not isinstance(settings, dict):
            return DEFAULT_VOICES
    except (OSError, ValueError):
        return DEFAULT_VOICES
    selected = []
    for gender, key, default in zip(("male", "female"), ("mcMaleVoice", "mcFemaleVoice"), DEFAULT_VOICES):
        requested = settings.get(key)
        matching = any(item["id"] == requested and item["gender"] == gender for item in VOICE_CATALOG["presets"])
        selected.append(requested if matching else default)
    return tuple(selected)


LOG = logging.getLogger(__name__)


def cuda_driver_ready():
    candidates = [shutil.which("nvidia-smi")]
    if sys.platform == "win32":
        import os
        for key, suffix in (
            ("SystemRoot", "System32/nvidia-smi.exe"),
            ("ProgramFiles", "NVIDIA Corporation/NVSMI/nvidia-smi.exe"),
        ):
            if os.environ.get(key):
                candidates.append(Path(os.environ[key]) / suffix)
    for command in filter(None, candidates):
        try:
            out = subprocess.check_output([str(command)], text=True, timeout=8)
            version = re.search(r"CUDA Version:\s*(\d+)\.(\d+)", out)
            if version and tuple(map(int, version.groups())) >= (12, 8):
                return True
        except (OSError, subprocess.SubprocessError):
            continue
    return False


def cuda_usable():
    try:
        import torch
        if torch.version.cuda and torch.cuda.is_available():
            value = torch.ones(1, device="cuda")
            return (value + value).item() == 2
    except Exception:
        LOG.info("Kiểm tra CUDA chưa thành công.", exc_info=True)
    return False


class Speech:
    def __init__(self, prefer_cuda=False):
        self.prefer_cuda = prefer_cuda
        self.engine = None
        self.backend = ""

    def _load(self, gpu):
        from vieneu import Vieneu
        self.engine = Vieneu(
            mode="v3turbo",
            backend="pytorch" if gpu else "onnx",
            device="cuda" if gpu else "cpu",
            precision="fp32",
        )
        available = {voice_id for _, voice_id in self.engine.list_preset_voices()}
        missing = VOICES - available
        if missing:
            raise RuntimeError(f"VieNeu thiếu giọng Turbo: {', '.join(sorted(missing))}")
        self.backend = "NVIDIA CUDA" if gpu else "CPU ONNX"

    def start(self, samples, voices=DEFAULT_VOICES):
        if self.prefer_cuda:
            try:
                self._load(True)
                self._test(samples, voices)
                return
            except Exception:
                LOG.exception("VieNeu CUDA gặp lỗi. Đang chuyển sang CPU ONNX.")
            self._release_gpu()
        self._load(False)
        self._test(samples, voices)

    def _test(self, samples, voices):
        for voice, path in zip(voices, samples):
            self._render(f"Xin chào, {voice} đã sẵn sàng bình luận.", voice, path)

    def _render(self, line, voice, path):
        import numpy as np
        audio = self.engine.infer(line, voice=voice)
        if not len(audio) or not np.all(np.isfinite(audio)) or not np.any(np.abs(audio) > 0.001):
            raise RuntimeError(f"Âm thanh thử của {voice} không hợp lệ.")
        self.engine.save(audio, str(path))

    def _release_gpu(self):
        if self.engine is not None:
            self.engine.close()
        self.engine = None
        gc.collect()
        try:
            import torch
            torch.cuda.empty_cache()
        except Exception:
            LOG.debug("Không dọn được bộ đệm CUDA.", exc_info=True)

    def render(self, line, voice, path):
        try:
            self._render(line, voice, path)
            return
        except Exception:
            if self.backend != "NVIDIA CUDA":
                raise
            LOG.exception("VieNeu CUDA gặp lỗi trong trận. Đang chuyển sang CPU ONNX.")
        self._release_gpu()
        self._load(False)
        self._render(line, voice, path)

