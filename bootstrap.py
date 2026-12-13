import ctypes
from contextlib import nullcontext
import hashlib
from importlib.metadata import PackageNotFoundError, version
import json
import logging
import os
from pathlib import Path
import secrets
import shutil
import subprocess
import sys
import tempfile
from threading import Thread
import time
from urllib.error import URLError
from urllib.request import Request, urlopen
import webbrowser
from zipfile import ZipFile

from speech import cuda_driver_ready

LOG = logging.getLogger("arena")
NODE_VERSION = "24.22.3"
NODE_NAME = f"node-v{NODE_VERSION}-win-x64"
NODE_SHA256 = "e612af99f626ab415ea225af6bce5c971feb448cb5cae250bb1c3fa50c5f7d9f"
CUDA_INDEX = "https://download.pytorch.org/whl/cu128"
LOCAL_MODEL_MISSING = 42


def pip(*args):
    subprocess.run([sys.executable, "-m", "pip", "--disable-pip-version-check", "install",
                    "--retries", "1", "--timeout", "10", *args], check=True)


def has_version(name, wanted):
    try:
        return version(name) == wanted
    except PackageNotFoundError:
        return False


def install_vc_runtime():
    try:
        ctypes.WinDLL("msvcp140.dll")
        ctypes.WinDLL("vcruntime140_1.dll")
        return
    except OSError:
        print("Đang cài Microsoft Visual C++ Runtime cho VieNeu. Windows có thể yêu cầu xác nhận.", flush=True)
    script = """
$ErrorActionPreference = 'Stop'
$file = Join-Path $env:TEMP ('arena-vc-' + [Guid]::NewGuid() + '.exe')
try {
    Invoke-WebRequest -UseBasicParsing 'https://aka.ms/vc14/vc_redist.x64.exe' -OutFile $file
    $sig = Get-AuthenticodeSignature -LiteralPath $file
    if ($sig.Status -ne 'Valid' -or $sig.SignerCertificate.Subject -notmatch 'CN=Microsoft Corporation') {
        throw 'Invalid Microsoft Visual C++ Runtime signature'
    }
    $setup = Start-Process -FilePath $file -ArgumentList '/install','/quiet','/norestart' -Wait -PassThru -Verb RunAs
    if ($setup.ExitCode -notin 0,3010) { throw ('Visual C++ Runtime setup exit code ' + $setup.ExitCode) }
} finally {
    Remove-Item -LiteralPath $file -ErrorAction SilentlyContinue
}
"""
    subprocess.run(["powershell.exe", "-NoProfile", "-Command", script], check=True)


def install_node(root):
    dest = root / NODE_NAME
    node = dest / "node.exe"
    if node.is_file():
        return node
    print("Đang tải Node.js...", flush=True)
    with tempfile.TemporaryDirectory(dir=root) as temp:
        stage = Path(temp)
        archive = stage / "node.zip"
        url = f"https://nodejs.org/dist/v{NODE_VERSION}/{NODE_NAME}.zip"
        with urlopen(url, timeout=90) as response, archive.open("wb") as output:
            shutil.copyfileobj(response, output)
        with archive.open("rb") as handle:
            if hashlib.file_digest(handle, "sha256").hexdigest() != NODE_SHA256:
                raise RuntimeError("Tệp Node.js không khớp mã kiểm tra SHA256.")
        with ZipFile(archive) as bundle:
            bundle.extractall(stage)
        (stage / NODE_NAME).replace(dest)
    return node


def dependency_key(app):
    files = ("package.json", "package-lock.json")
    return hashlib.sha256(b"\0".join((app / name).read_bytes() for name in files)).hexdigest()[:16]


def install_game_packages(root, app, node):
    npm = node.parent / "node_modules" / "npm" / "bin" / "npm-cli.js"
    key = dependency_key(app)
    folder = root / "dependencies" / key
    modules = folder / "node_modules"

    def ready(path):
        return all((path / name / "package.json").is_file()
                   for name in ("express", "socket.io", "cors", "tiktok-live-connector"))

    if (modules / ".arena-ready").is_file() and ready(modules):
        return modules

    folder.mkdir(parents=True, exist_ok=True)
    for name in ("package.json", "package-lock.json"):
        shutil.copyfile(app / name, folder / name)

    # Earlier launchers installed into each game version. Reuse an exact lock match.
    for previous in root.glob("game-*"):
        old = previous / "node_modules"
        if not (old / ".arena-ready").is_file() or not ready(old):
            continue
        try:
            if dependency_key(previous) == key and not modules.exists():
                with tempfile.TemporaryDirectory(dir=folder) as temp:
                    candidate = Path(temp) / "node_modules"
                    shutil.copytree(old, candidate)
                    candidate.replace(modules)
                return modules
        except OSError:
            LOG.debug("Không thể dùng lại thư viện trong %s.", previous, exc_info=True)

    print("Đang chuẩn bị thư viện Đấu Trường Sinh Tử...", flush=True)
    args = [str(node), str(npm), "ci", "--ignore-scripts", "--no-audit", "--no-fund",
            "--cache", str(root / "npm-cache")]
    offline = subprocess.run([*args, "--offline"], cwd=folder, stdout=subprocess.PIPE,
                             stderr=subprocess.STDOUT, text=True, errors="replace")
    if offline.returncode:
        LOG.debug("Thư viện npm chưa đủ trong bộ nhớ đệm: %s", offline.stdout)
        subprocess.run([*args, "--prefer-offline", "--fetch-retries=1", "--fetch-timeout=12000"],
                       cwd=folder, check=True)
    (modules / ".arena-ready").touch()
    return modules


def service_reachable(url):
    try:
        with urlopen(Request(url, method="HEAD"), timeout=2):
            return True
    except OSError:
        return False


def install_speech_packages():
    if not has_version("vieneu", "3.8.5"):
        print("Đang cài VieNeu. Lần cài đầu cần Internet.", flush=True)
        try:
            pip("vieneu==3.8.5")
        except subprocess.CalledProcessError:
            LOG.exception("Chưa cài được VieNeu. Game sẽ mở với MC tắt.")
            return "disabled"

    if not cuda_driver_ready():
        return "cpu"
    cuda_wheels = all(has_version(pkg, "2.8.0+cu128") for pkg in ("torch", "torchaudio"))
    transformers = has_version("transformers", "4.57.6")
    if cuda_wheels and transformers:
        return "cuda"
    if os.environ.get("HF_HUB_OFFLINE") == "1" or not service_reachable(CUDA_INDEX + "/torch/"):
        return "cpu"
    try:
        if not cuda_wheels:
            print("Đang tải PyTorch CUDA cho NVIDIA. Lần đầu có thể mất vài phút.", flush=True)
            pip("--index-url", CUDA_INDEX, "torch==2.8.0+cu128", "torchaudio==2.8.0+cu128")
        if not transformers:
            pip("transformers==4.57.6", "safetensors")
        return "cuda"
    except subprocess.CalledProcessError:
        LOG.exception("Cài CUDA chưa thành công. Đang chuyển sang CPU ONNX.")
        return "cpu"


def health_status(port):
    try:
        with urlopen(f"http://127.0.0.1:{port}/health", timeout=0.6) as response:
            status = json.load(response)
            return status if isinstance(status, dict) and status.get("app") == "arena-live" else {}
    except (OSError, URLError, ValueError):
        return {}


def payload_key(payload):
    return hashlib.sha256(payload.read_bytes()).hexdigest()[:16]


def run_game(root, app, node, mode, model_access):
    from mc_vieneu import create_service, player
    from speech import Speech, cuda_usable, startup_voices

    engine = None
    if mode != "disabled":
        if model_access == "local":
            os.environ["HF_HUB_OFFLINE"] = "1"
            os.environ["TRANSFORMERS_OFFLINE"] = "1"
        print("Đang nạp mô hình VieNeu trên máy..." if model_access == "local" else
              "Đang tải mô hình VieNeu. Bước này cần Internet.", flush=True)
        voices = startup_voices(root / "settings.json")
        samples = [root / "test-mc-nam.wav", root / "test-mc-nu.wav"]
        speech = Speech(prefer_cuda=mode == "cuda" and cuda_usable())
        try:
            speech.start(samples, voices)
            engine = speech
        except Exception:
            if model_access == "local":
                LOG.warning("Chưa nạp được mô hình VieNeu cục bộ.", exc_info=True)
                return LOCAL_MODEL_MISSING
            LOG.exception("Không nạp được mô hình VieNeu. Game sẽ mở với MC tắt.")

        if engine is not None:
            # The live process only uses the completed local cache, including for new names.
            import huggingface_hub.constants as hub
            hub.HF_HUB_OFFLINE = True
            os.environ["HF_HUB_OFFLINE"] = "1"
            os.environ["TRANSFORMERS_OFFLINE"] = "1"
            try:
                for path in samples:
                    player(path)
            except (OSError, RuntimeError):
                LOG.exception("Không phát được âm thanh thử. Kiểm tra thiết bị loa trên Windows.")
            print(f"{voices[0]} và {voices[1]} đã sẵn sàng · {engine.backend} · Offline", flush=True)

    if engine is None:
        print("MC chưa có mô hình trên máy. Hãy kết nối Internet rồi mở lại START_GAME.bat.", flush=True)
    run_id, token = secrets.token_hex(16), secrets.token_hex(32)
    env = dict(os.environ, PORT="3000", HOST="127.0.0.1",
               ARENA_RUN_ID=run_id, ARENA_BUILD=app.name.removeprefix("game-"),
               ARENA_MC_TOKEN=token, ARENA_SETTINGS=str(root / "settings.json"))
    service_context = create_service(engine, root / "commentary.wav", token) if engine else nullcontext()
    with service_context as service:
        if service:
            env["ARENA_MC_URL"] = f"http://127.0.0.1:{service.server_port}/speak"
            env["ARENA_MC_BACKEND"] = engine.backend
            Thread(target=service.serve_forever, daemon=True).start()
        else:
            env.pop("ARENA_MC_URL", None)
            env.pop("ARENA_MC_BACKEND", None)
        try:
            with subprocess.Popen([str(node), "server.js"], cwd=app, env=env) as game:
                try:
                    for _ in range(60):
                        if game.poll() is not None:
                            raise RuntimeError("Máy chủ game đã dừng.")
                        if health_status(3000).get("runId") == run_id:
                            webbrowser.open(f"http://127.0.0.1:3000/?build={app.name.removeprefix('game-')}")
                            print("Đấu Trường Sinh Tử đang chạy tại http://127.0.0.1:3000", flush=True)
                            print("OBS: http://127.0.0.1:3000/overlay · Thu MC qua Desktop Audio.", flush=True)
                            return game.wait()
                        time.sleep(0.35)
                    raise RuntimeError("Không kết nối được máy chủ Đấu Trường Sinh Tử ở cổng 3000.")
                finally:
                    if game.poll() is None:
                        game.terminate()
        finally:
            if service:
                service.shutdown()


def prepare(root, payload):
    install_vc_runtime()
    node = install_node(root)
    key = payload_key(payload)
    app = root / f"game-{key}"
    if not app.is_dir():
        with tempfile.TemporaryDirectory(dir=root) as temp:
            stage = Path(temp) / "app"
            with ZipFile(payload) as archive:
                archive.extractall(stage)
            stage.replace(app)
    python = root / "venv" / "Scripts" / "python.exe"
    if not python.is_file():
        subprocess.run([sys.executable, "-m", "venv", str(root / "venv")], check=True)
    return subprocess.call([str(python), str(app / "bootstrap.py"), str(root), str(app), str(node)])


def setup(root, app, node):
    modules = install_game_packages(root, app, node)
    mode = install_speech_packages()
    env = dict(os.environ, NODE_PATH=str(modules))
    command = [sys.executable, __file__, str(root), str(app), str(node)]
    result = subprocess.call([*command, mode, "local"], env=env)
    if result != LOCAL_MODEL_MISSING:
        return result
    if env.get("HF_HUB_OFFLINE") == "1" or not service_reachable("https://huggingface.co"):
        return subprocess.call([*command, "disabled", "local"], env=env)
    env.pop("HF_HUB_OFFLINE", None)
    env.pop("TRANSFORMERS_OFFLINE", None)
    return subprocess.call([*command, mode, "download"], env=env)


def main():
    root = Path(sys.argv[1]).resolve()
    root.mkdir(parents=True, exist_ok=True)
    os.environ["HF_HOME"] = str(root / "models")
    os.environ.setdefault("HF_HUB_DISABLE_SYMLINKS_WARNING", "1")
    logging.basicConfig(
        level=logging.INFO,
        format="%(asctime)s %(levelname)s %(message)s",
        handlers=[logging.StreamHandler(), logging.FileHandler(root / "arena.log", encoding="utf-8")],
    )
    logging.getLogger("httpx").setLevel(logging.WARNING)
    logging.getLogger("httpx2").setLevel(logging.WARNING)
    if len(sys.argv) == 6:
        return run_game(root, Path(sys.argv[2]), Path(sys.argv[3]), sys.argv[4], sys.argv[5])
    if len(sys.argv) == 4:
        return setup(root, Path(sys.argv[2]), Path(sys.argv[3]))

    kernel = ctypes.WinDLL("kernel32", use_last_error=True)
    kernel.CreateMutexW.argtypes = (ctypes.c_void_p, ctypes.c_int, ctypes.c_wchar_p)
    kernel.CreateMutexW.restype = ctypes.c_void_p
    kernel.CloseHandle.argtypes = (ctypes.c_void_p,)
    mutex = kernel.CreateMutexW(None, False, r"Local\ArenaLiveVietHoaVieNeu")
    error = ctypes.get_last_error()
    if not mutex:
        raise ctypes.WinError(error)
    try:
        payload = Path(sys.argv[2])
        if error == 183:
            status = health_status(3000)
            if not status:
                print("Đấu Trường Sinh Tử đang khởi động trong cửa sổ khác.", flush=True)
            elif status.get("build") != payload_key(payload):
                print("Bản Đấu Trường Sinh Tử khác đang chạy. Đóng cửa sổ START_GAME cũ rồi mở lại bản mới.", flush=True)
                return 1
            else:
                webbrowser.open(f"http://127.0.0.1:3000/?build={status['build']}")
            return 0
        return prepare(root, payload)
    finally:
        kernel.CloseHandle(mutex)


if __name__ == "__main__":
    try:
        sys.exit(main())
    except KeyboardInterrupt:
        sys.exit(0)
    except Exception:
        LOG.exception("Đấu Trường Sinh Tử gặp lỗi khi khởi động.")
        sys.exit(1)
