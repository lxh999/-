#!/usr/bin/env python3
"""译幕 YIMU · 本地语音识别服务（SenseVoice-Small ONNX / sherpa-onnx）

把本地语音转文字包装成 OpenAI 兼容接口，供「译幕」浏览器扩展的 AI 听译直接调用：
    GET  /health                         健康检查（扩展用它做本地模型自动发现）
    GET  /v1/models                      OpenAI 风格的模型列表
    POST /v1/audio/transcriptions        上传音频（multipart 的 file 字段，或直接发 WAV 二进制）
                                         → {"text": "..."}

音频默认只监听 127.0.0.1，数据不出本机。翻译仍由扩展当前的翻译引擎完成（免费 MyMemory 或 AI 大模型）。
"""
from __future__ import annotations

import argparse
import io
import json
import os
import re
import shutil
import subprocess
import sys
import threading
import time
import wave
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlparse

ROOT = Path(__file__).resolve().parent
DEFAULT_MODEL_DIR = ROOT / "models" / "sense-voice"
DEFAULT_PORT = 8765
SERVER_NAME = "yimu-local-stt"
SERVER_VERSION = "1.0.0"
MAX_BODY_BYTES = 30 * 1024 * 1024
TARGET_RATE = 16000
MODEL_ID = "sensevoice"

TAG_RE = re.compile(r"<\|[^|>]*\|>")
BOUNDARY_RE = re.compile(r'boundary=(?:"([^"]+)"|([^;]+))', re.I)


class AudioError(ValueError):
    pass


def log(*args, **kwargs):
    print(*args, flush=True, **kwargs)


def parse_multipart(content_type: str, body: bytes) -> dict:
    """Minimal multipart/form-data parser returning {field: {filename, data}}."""
    match = BOUNDARY_RE.search(content_type or "")
    if not match:
        raise AudioError("multipart 请求缺少 boundary")
    boundary = (match.group(1) or match.group(2) or "").strip().encode("latin-1")
    if not boundary:
        raise AudioError("multipart boundary 为空")
    delimiter = b"--" + boundary
    fields: dict = {}
    for raw_part in body.split(delimiter)[1:]:
        if raw_part.startswith(b"--"):
            break
        part = raw_part
        if part.startswith(b"\r\n"):
            part = part[2:]
        elif part.startswith(b"\n"):
            part = part[1:]
        head, sep, data = part.partition(b"\r\n\r\n")
        if not sep:
            head, sep, data = part.partition(b"\n\n")
            if not sep:
                continue
            if data.endswith(b"\n"):
                data = data[:-1]
        elif data.endswith(b"\r\n"):
            data = data[:-2]
        headers = head.decode("utf-8", "replace")
        name_match = re.search(r'name="([^"]*)"', headers)
        if not name_match:
            continue
        file_match = re.search(r'filename="([^"]*)"', headers)
        fields[name_match.group(1)] = {
            "filename": file_match.group(1) if file_match else "",
            "data": data,
        }
    return fields


def resample_linear(samples, src_rate: int, dst_rate: int):
    import numpy as np

    if src_rate == dst_rate or samples.size == 0:
        return samples
    duration = samples.size / float(src_rate)
    out_len = max(1, int(round(duration * dst_rate)))
    src_x = np.linspace(0.0, duration, num=samples.size, endpoint=False)
    dst_x = np.linspace(0.0, duration, num=out_len, endpoint=False)
    return np.interp(dst_x, src_x, samples).astype(np.float32)


def decode_wav(data: bytes):
    import numpy as np

    with wave.open(io.BytesIO(data), "rb") as wf:
        channels = wf.getnchannels()
        width = wf.getsampwidth()
        rate = wf.getframerate()
        frames = wf.getnframes()
        raw = wf.readframes(frames)
    if width == 2:
        samples = np.frombuffer(raw, dtype="<i2").astype(np.float32) / 32768.0
    elif width == 1:
        samples = (np.frombuffer(raw, dtype=np.uint8).astype(np.float32) - 128.0) / 128.0
    elif width == 4:
        samples = np.frombuffer(raw, dtype="<i4").astype(np.float32) / 2147483648.0
    else:
        raise AudioError(f"不支持的 WAV 位深：{width * 8} bit")
    if channels > 1:
        samples = samples.reshape(-1, channels).mean(axis=1)
    samples = resample_linear(samples.astype(np.float32, copy=False), rate, TARGET_RATE)
    return samples.astype(np.float32, copy=False)


def decode_with_ffmpeg(data: bytes):
    import numpy as np

    exe = shutil.which("ffmpeg")
    if not exe:
        return None
    try:
        proc = subprocess.run(
            [exe, "-hide_banner", "-loglevel", "error", "-i", "pipe:0", "-f", "f32le", "-ac", "1", "-ar", str(TARGET_RATE), "pipe:1"],
            input=data,
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            timeout=40,
            check=False,
        )
    except Exception as exc:  # noqa: BLE001
        raise AudioError(f"ffmpeg 解码失败：{exc}") from exc
    if proc.returncode != 0 or not proc.stdout:
        detail = (proc.stderr or b"").decode("utf-8", "replace").strip().splitlines()
        raise AudioError("音频解码失败" + (f"：{detail[-1]}" if detail else ""))
    return np.frombuffer(proc.stdout, dtype="<f4").astype(np.float32)


def decode_audio(data: bytes):
    """Return 16 kHz mono float32 samples from WAV (or webm/mp3/... when ffmpeg is installed)."""
    if not data:
        raise AudioError("音频内容为空")
    if data[:4] == b"RIFF" and data[8:12] == b"WAVE":
        try:
            return decode_wav(data)
        except AudioError:
            raise
        except Exception as exc:  # noqa: BLE001
            fallback = decode_with_ffmpeg(data)
            if fallback is None:
                raise AudioError(f"WAV 解析失败：{exc}") from exc
            return fallback
    decoded = decode_with_ffmpeg(data)
    if decoded is not None:
        return decoded
    raise AudioError("仅支持 WAV（推荐 16 kHz 单声道）；如发送 webm/mp3 请先安装 ffmpeg 并加入 PATH")


def clean_text(text: str) -> str:
    cleaned = TAG_RE.sub("", text or "")
    cleaned = re.sub(r"\s+", " ", cleaned).strip()
    return cleaned


class Recognizer:
    def __init__(self, args):
        model_dir = Path(args.model_dir).resolve()
        model_file = Path(args.model_file).resolve() if args.model_file else None
        if model_file is None:
            candidates = [model_dir / "model.int8.onnx", model_dir / "model.onnx"]
            model_file = next((p for p in candidates if p.exists()), None)
        tokens = Path(args.tokens).resolve() if args.tokens else model_dir / "tokens.txt"
        if not model_file or not model_file.exists():
            raise FileNotFoundError(
                f"未找到语音模型文件（{model_dir}）。请先在 local-stt 目录运行 setup.bat / python download_model.py 下载模型。"
            )
        if not tokens.exists():
            raise FileNotFoundError(f"未找到 tokens.txt（{tokens}）")
        try:
            import numpy  # noqa: F401
            import sherpa_onnx
            from sherpa_onnx import OfflineRecognizer
        except Exception as exc:  # noqa: BLE001
            raise RuntimeError("缺少 Python 依赖 sherpa-onnx / numpy，请先运行 setup.bat 或 pip install -r requirements.txt") from exc

        self.language = args.language or ""
        kwargs = dict(
            model=str(model_file),
            tokens=str(tokens),
            num_threads=max(1, int(args.threads)),
            provider=args.provider,
            language=self.language,
            use_itn=not args.no_itn,
        )
        try:
            self.recognizer = OfflineRecognizer.from_sense_voice(**kwargs)
        except Exception as exc:  # noqa: BLE001
            if args.provider != "cpu":
                log(f"[warn] provider={args.provider} 初始化失败（{exc}），回退到 CPU")
                kwargs["provider"] = "cpu"
                self.recognizer = OfflineRecognizer.from_sense_voice(**kwargs)
                args.provider = "cpu"
            else:
                raise
        self.lock = threading.Lock()
        self.provider = args.provider
        self.threads = int(args.threads)
        self.model_path = str(model_file)
        self.model_name = "SenseVoiceSmall-int8" if "int8" in model_file.name else "SenseVoiceSmall"

    def warmup(self):
        import numpy as np

        try:
            self.decode(np.zeros(int(TARGET_RATE * 0.3), dtype=np.float32))
        except Exception:  # noqa: BLE001
            pass

    def decode(self, samples):
        with self.lock:
            stream = self.recognizer.create_stream()
            stream.accept_waveform(TARGET_RATE, samples)
            self.recognizer.decode_stream(stream)
            result = stream.result
            text = clean_text(getattr(result, "text", "") or "")
            raw_lang = str(getattr(result, "lang", "") or "")
            match = re.search(r"<\|([^|>]+)\|>", raw_lang)
            lang = (match.group(1) if match else raw_lang).strip()
            return text, lang


class Handler(BaseHTTPRequestHandler):
    server_version = f"{SERVER_NAME}/{SERVER_VERSION}"
    protocol_version = "HTTP/1.1"

    # --- helpers -------------------------------------------------------
    def _cors(self):
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Headers", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")

    def _json(self, status: int, payload: dict):
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self._cors()
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def _error(self, status: int, message: str, err_type: str = "invalid_request_error"):
        self._json(status, {"error": {"message": message, "type": err_type}})

    def log_message(self, fmt, *args):  # noqa: A003
        if not getattr(self.server, "quiet", False):
            path = urlparse(self.path).path
            if path == "/health":
                return
            super().log_message(fmt, *args)

    @property
    def ctx(self):
        return self.server.ctx

    # --- routes --------------------------------------------------------
    def do_OPTIONS(self):  # noqa: N802
        self.send_response(204)
        self._cors()
        self.send_header("Content-Length", "0")
        self.end_headers()

    def do_GET(self):  # noqa: N802
        path = urlparse(self.path).path.rstrip("/") or "/"
        ctx = self.ctx
        if path == "/health":
            self._json(
                200,
                {
                    "ok": True,
                    "status": "ok",
                    "name": SERVER_NAME,
                    "version": SERVER_VERSION,
                    "engine": "sensevoice",
                    "model": MODEL_ID,
                    "modelName": ctx.model_name,
                    "provider": ctx.provider,
                    "threads": ctx.threads,
                    "language": ctx.language or "auto",
                    "uptimeSec": int(time.time() - self.server.started_at),
                },
            )
            return
        if path in ("/v1/models", "/models"):
            self._json(
                200,
                {
                    "object": "list",
                    "data": [
                        {"id": MODEL_ID, "object": "model", "created": 0, "owned_by": "yimu-local"},
                        {"id": ctx.model_name, "object": "model", "created": 0, "owned_by": "yimu-local"},
                    ],
                },
            )
            return
        if path == "/":
            self._json(
                200,
                {
                    "name": SERVER_NAME,
                    "version": SERVER_VERSION,
                    "endpoints": ["GET /health", "GET /v1/models", "POST /v1/audio/transcriptions"],
                    "model": ctx.model_name,
                },
            )
            return
        self._error(404, f"未知路径：{path}", "not_found")

    def do_POST(self):  # noqa: N802
        path = urlparse(self.path).path.rstrip("/") or "/"
        if path not in ("/v1/audio/transcriptions", "/audio/transcriptions"):
            self._error(404, f"未知路径：{path}", "not_found")
            return
        length_header = self.headers.get("Content-Length")
        try:
            length = int(length_header or "0")
        except ValueError:
            self._error(400, "Content-Length 无效")
            return
        if length <= 0:
            self._error(400, "请求体为空，请上传音频文件")
            return
        if length > MAX_BODY_BYTES:
            self._error(413, f"音频文件过大（上限 {MAX_BODY_BYTES // (1024 * 1024)} MB）")
            return
        body = self.rfile.read(length)
        content_type = self.headers.get("Content-Type", "")
        try:
            if "multipart/form-data" in content_type.lower():
                fields = parse_multipart(content_type, body)
                file_part = fields.get("file") or fields.get("audio") or fields.get("upload")
                if not file_part or not file_part["data"]:
                    raise AudioError("multipart 请求中缺少 file 字段")
                audio = file_part["data"]
            else:
                # Raw audio body (e.g. curl --data-binary @clip.wav)
                audio = body
            started = time.time()
            samples = decode_audio(audio)
            duration = samples.size / float(TARGET_RATE)
            if duration < 0.08:
                self._json(200, {"text": ""})
                return
            decode_started = time.time()
            text, lang = self.ctx.decode(samples)
            decode_time = time.time() - decode_started
            total_time = time.time() - started
            if text and not getattr(self.server, "quiet", False):
                rtf = decode_time / max(duration, 1e-6)
                log(f"[STT] {duration:.1f}s 音频 → {decode_time:.2f}s (RTF {rtf:.2f}) [{lang or 'auto'}] {text[:60]}")
            self._json(200, {"text": text, "language": lang, "duration": round(duration, 2), "elapsed": round(total_time, 3)})
        except AudioError as exc:
            self._error(400, str(exc))
        except Exception as exc:  # noqa: BLE001
            log(f"[error] 识别失败：{exc!r}")
            self._error(500, f"语音识别失败：{exc}", "server_error")


class Server(ThreadingHTTPServer):
    daemon_threads = True
    allow_reuse_address = True

    def __init__(self, addr, handler, ctx: Recognizer, quiet: bool = False):
        super().__init__(addr, handler)
        self.ctx = ctx
        self.quiet = quiet
        self.started_at = time.time()


def main(argv=None):
    parser = argparse.ArgumentParser(description="译幕本地语音识别服务（SenseVoice-Small ONNX）")
    parser.add_argument("--host", default=os.environ.get("YIMU_STT_HOST", "127.0.0.1"), help="监听地址（默认仅本机 127.0.0.1）")
    parser.add_argument("--port", type=int, default=int(os.environ.get("YIMU_STT_PORT", str(DEFAULT_PORT))), help=f"监听端口（默认 {DEFAULT_PORT}）")
    parser.add_argument("--model-dir", default=str(DEFAULT_MODEL_DIR), help="模型目录（包含 model.int8.onnx 与 tokens.txt）")
    parser.add_argument("--model-file", default="", help="指定 ONNX 模型文件（可选）")
    parser.add_argument("--tokens", default="", help="指定 tokens.txt（可选）")
    parser.add_argument("--threads", type=int, default=min(4, os.cpu_count() or 2), help="推理线程数（默认 4）")
    parser.add_argument("--provider", default="cpu", help="推理设备：cpu / cuda（需要对应的 sherpa-onnx 构建）")
    parser.add_argument("--language", default="", help="识别语言：留空自动检测，或 zh / en / ja / ko / yue")
    parser.add_argument("--no-itn", action="store_true", help="关闭逆文本归一化（标点与数字规整）")
    parser.add_argument("--quiet", action="store_true", help="减少日志输出")
    args = parser.parse_args(argv)

    try:
        matrix = __import__("sherpa_onnx")
        _ = matrix
    except Exception as exc:  # noqa: BLE001
        log(f"无法导入 sherpa_onnx：{exc}\n请先运行 setup.bat（或 pip install -r requirements.txt）")
        return 2

    try:
        ctx = Recognizer(args)
    except Exception as exc:  # noqa: BLE001
        log(f"启动失败：{exc}")
        return 2

    started = time.time()
    ctx.warmup()
    warm = time.time() - started

    server = Server((args.host, args.port), Handler, ctx, quiet=args.quiet)
    shown_host = "127.0.0.1" if args.host in ("0.0.0.0", "::") else args.host
    base_url = f"http://{shown_host}:{args.port}/v1"
    log("译幕 · 本地语音识别服务已启动")
    log(f"  模型：{ctx.model_name}（{os.path.basename(ctx.model_path)}，{ctx.provider}，{ctx.threads} 线程，语言 {ctx.language or 'auto'}）")
    log(f"  预热：{warm:.2f}s")
    log(f"  OpenAI 兼容接口：{base_url}/audio/transcriptions")
    log(f"  健康检查：http://{shown_host}:{args.port}/health  · 扩展会自动发现，无需填写 API Key")
    log("  按 Ctrl+C 停止；保持此窗口开启，扩展才能使用本地模型。")
    try:
        server.serve_forever(poll_interval=0.3)
    except KeyboardInterrupt:
        log("\n正在停止…")
    finally:
        server.server_close()
    return 0


if __name__ == "__main__":
    sys.exit(main())
