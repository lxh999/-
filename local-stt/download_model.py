#!/usr/bin/env python3
"""下载 SenseVoice-Small 的 int8 ONNX 模型与 tokens（供 sherpa-onnx 使用）。

默认优先走 hf-mirror.com，可用环境变量 HF_ENDPOINT 覆盖；失败时自动尝试 huggingface.co。
"""
from __future__ import annotations

import os
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent
MODEL_DIR = ROOT / "models" / "sense-voice"
REPO = "csukuangfj/sherpa-onnx-sense-voice-zh-en-ja-ko-yue-2024-07-17"
FILES = [
    ("model.int8.onnx", 239_233_841),
    ("tokens.txt", 315_894),
    ("test_zh.wav", 178_988),
    ("test_en.wav", 228_908),
]
ENDPOINTS = []
for candidate in (os.environ.get("HF_ENDPOINT"), "https://hf-mirror.com", "https://huggingface.co"):
    if candidate and candidate.rstrip("/") not in ENDPOINTS:
        ENDPOINTS.append(candidate.rstrip("/"))


def human(n: float) -> str:
    return f"{n / (1024 * 1024):.1f} MB" if n >= 1024 * 1024 else f"{n / 1024:.0f} KB"


def download(url: str, dest: Path, expected: int, label: str) -> bool:
    tmp = dest.with_name(dest.name + ".part")
    req = urllib.request.Request(url, headers={"User-Agent": "yimu-local-stt/1.0"})
    started = time.time()
    last_report = 0.0
    try:
        with urllib.request.urlopen(req, timeout=40) as resp, open(tmp, "wb") as out:
            total = int(resp.headers.get("Content-Length") or 0)
            done = 0
            while True:
                chunk = resp.read(1024 * 256)
                if not chunk:
                    break
                out.write(chunk)
                done += len(chunk)
                now = time.time()
                if now - last_report > 1.5:
                    last_report = now
                    pct = f"{done * 100 / total:5.1f}%" if total else human(done)
                    speed = done / max(now - started, 1e-6) / (1024 * 1024)
                    print(f"  {label}: {pct}  {speed:.1f} MB/s", flush=True)
    except (urllib.error.URLError, TimeoutError, OSError) as exc:
        print(f"  {label}: 下载失败（{exc}）", flush=True)
        try:
            tmp.unlink(missing_ok=True)
        except OSError:
            pass
        return False
    size = tmp.stat().st_size
    if expected and size < int(expected * 0.98):
        print(f"  {label}: 文件不完整（{human(size)} / {human(expected)}）", flush=True)
        tmp.unlink(missing_ok=True)
        return False
    os.replace(tmp, dest)
    secs = max(time.time() - started, 1e-6)
    print(f"  {label}: 完成 {human(size)}，用时 {secs:.1f}s", flush=True)
    return True


def main() -> int:
    MODEL_DIR.mkdir(parents=True, exist_ok=True)
    pending = []
    for name, expected in FILES:
        dest = MODEL_DIR / name
        if dest.exists() and dest.stat().st_size >= int(expected * 0.98):
            print(f"已存在：{name}（{human(dest.stat().st_size)}）")
        else:
            pending.append((name, expected))
    if not pending:
        print(f"模型已就绪：{MODEL_DIR}")
        return 0
    print(f"下载 SenseVoice-Small int8 模型到 {MODEL_DIR}（约 228 MB）")
    for name, expected in pending:
        ok = False
        for endpoint in ENDPOINTS:
            url = f"{endpoint}/{REPO}/resolve/main/{name}"
            print(f"尝试 {endpoint} …", flush=True)
            if download(url, MODEL_DIR / name, expected, name):
                ok = True
                break
        if not ok:
            print(f"下载 {name} 失败：请检查网络后重试，或手动从以下地址下载并放到 {MODEL_DIR}：")
            for endpoint in ENDPOINTS:
                print(f"  {endpoint}/{REPO}/resolve/main/{name}")
            return 1
    print(f"完成。接下来运行 start.bat（或 python server.py）启动本地语音识别。")
    return 0


if __name__ == "__main__":
    sys.exit(main())
