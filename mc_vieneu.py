"""Synthesize and play one line at a time on the machine running the game."""
import io
import json
import logging
import time
import wave
from collections import OrderedDict
from hmac import compare_digest
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from threading import Event, Lock
from uuid import UUID

from speech import VOICES

LOG = logging.getLogger("arena.mc")


def player(path, cancel=None):
    import winsound
    if cancel is None:
        winsound.PlaySound(path.read_bytes(), winsound.SND_MEMORY | winsound.SND_NODEFAULT)
        return "1"
    with wave.open(str(path), "rb") as wav:
        duration = wav.getnframes() / wav.getframerate()
    if cancel.is_set():
        return "0"
    winsound.PlaySound(str(path), winsound.SND_FILENAME | winsound.SND_ASYNC | winsound.SND_NODEFAULT)
    try:
        return "partial" if cancel.wait(duration + 0.08) else "1"
    finally:
        winsound.PlaySound(None, 0)


def with_volume(data, volume):
    if volume == 100:
        return data
    import soundfile
    audio, rate = soundfile.read(io.BytesIO(data), dtype="float32")
    wav = io.BytesIO()
    soundfile.write(wav, audio * (volume / 100), rate, format="WAV", subtype="PCM_16")
    return wav.getvalue()


def create_service(engine, output, token, play=player):
    cache = OrderedDict()
    stop_signals = OrderedDict()
    stop_lock = Lock()
    audio_lock = Lock()

    def stop_signal(request_id):
        with stop_lock:
            signal = stop_signals.get(request_id)
            if signal is None:
                signal = Event()
                stop_signals[request_id] = signal
            stop_signals.move_to_end(request_id)
            if len(stop_signals) > 64:
                stop_signals.popitem(last=False)
            return signal

    class Handler(BaseHTTPRequestHandler):
        def do_POST(self):
            if self.path not in ("/speak", "/cancel"):
                self.send_error(404)
                return
            if not compare_digest(self.headers.get("X-Arena-MC-Token", "").encode("utf-8"), token.encode("ascii")):
                self.send_error(403)
                return

            try:
                size = int(self.headers.get("Content-Length", "0"))
                if not 0 < size <= 4096:
                    raise ValueError("invalid length")
                payload = json.loads(self.rfile.read(size))
                request_id = UUID(payload["id"])
                if self.path == "/speak":
                    voice, text = payload["voice"], payload["text"]
                    volume, expires = payload.get("volume", 100), payload.get("expires", 0)
                    if type(volume) is not int or not 0 <= volume <= 100 or type(expires) is not int:
                        raise ValueError("invalid volume or expiration")
                    if not isinstance(voice, str) or voice not in VOICES or not isinstance(text, str) or not 0 < len(text) <= 240:
                        raise ValueError("invalid voice or text")
            except (AttributeError, ValueError, TypeError, KeyError):
                self.send_error(400)
                return

            signal = stop_signal(request_id)
            if self.path == "/cancel":
                signal.set()
                self.send_response(204)
                self.end_headers()
                return

            def fresh():
                return not signal.is_set() and (not expires or time.time() * 1000 < expires)

            played = "0"
            try:
                with audio_lock:
                    if volume and fresh():
                        key = (voice, text)
                        if key not in cache:
                            engine.render(text, voice, output)
                            cache[key] = output.read_bytes()
                            if len(cache) > 24:
                                cache.popitem(last=False)
                        else:
                            cache.move_to_end(key)
                        if fresh():
                            output.write_bytes(with_volume(cache[key], volume))
                            LOG.info("%s: %s", voice, text)
                            played = play(output, signal)
            except Exception:
                LOG.exception("Lỗi tổng hợp hoặc phát âm thanh VieNeu.")
                self.send_error(500)
                return
            self.send_response(204)
            self.send_header("X-Arena-Backend", engine.backend)
            self.send_header("X-Arena-Played", played)
            self.end_headers()

        def log_message(self, format, *args):
            LOG.debug(format, *args)

    return ThreadingHTTPServer(("127.0.0.1", 0), Handler)
