#!/usr/bin/env python3
"""下载译幕本地模型：SenseVoice-Small（语音识别，约 228 MB）与 NLLB-200 distilled 600M int8（本地翻译，约 622 MB）。

默认优先走 hf-mirror.com，可用环境变量 HF_ENDPOINT 覆盖，失败时自动尝试 huggingface.co。
支持通过 HTTPS_PROXY / HTTP_PROXY 环境变量走代理下载。
"""
from __future__ import annotations

import argparse
import os
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent
MODEL_GROUPS = [
    {
        "id": "stt",
        "label": "SenseVoice-Small 语音识别模型",
        "dir": ROOT / "models" / "sense-voice",
        "repo": "csukuangfj/sherpa-onnx-sense-voice-zh-en-ja-ko-yue-2024-07-17",
        "about": "约 228 MB",
        "files": [
            ("model.int8.onnx", 239_233_841),
            ("tokens.txt", 315_894),
            ("test_zh.wav", 178_988),
            ("test_en.wav", 228_908),
        ],
    },
    {
        "id": "translate",
        "label": "NLLB-200 本地翻译模型（distilled 600M int8）",
        "dir": ROOT / "models" / "nllb-200",
        "repo": "JustFrederik/nllb-200-distilled-600M-ct2-int8",
        "about": "约 622 MB",
        "files": [
            ("model.bin", 622_595_991),
            ("sentencepiece.bpe.model", 4_852_054),
            ("shared_vocabulary.txt", 2_568_098),
            ("config.json", 159),
        ],
    },
]


def build_endpoints():
    endpoints = []
    for candidate in (os.environ.get("HF_ENDPOINT"), "https://hf-mirror.com", "https://huggingface.co"):
        if candidate and candidate.rstrip("/") not in endpoints:
            endpoints.append(candidate.rstrip("/"))
    return endpoints


ENDPOINTS = build_endpoints()


def human(n: float) -> str:
    return f"{n / (1024 * 1024):.1f} MB" if n >= 1024 * 1024 else f"{n / 1024:.0f} KB"


def ensure_proxy_from_env():
    # urllib 默认读取环境代理；这里把常见的小写变量补成大写，确保生效。
    for key in ("HTTPS_PROXY", "https_proxy", "HTTP_PROXY", "http_proxy"):
        value = os.environ.get(key)
        if value:
            os.environ.setdefault(key.upper(), value)


def download(url: str, dest: Path, expected: int, label: str) -> bool:
    tmp = dest.with_name(dest.name + ".part")
    req = urllib.request.Request(url, headers={"User-Agent": "yimu-local-stt/1.1"})
    started = time.time()
    last_report = 0.0
    try:
        with urllib.request.urlopen(req, timeout=60) as resp, open(tmp, "wb") as out:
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


def main(argv=None) -> int:
    parser = argparse.ArgumentParser(description="下载译幕本地模型（语音识别 + 本地翻译）")
    parser.add_argument("--only", choices=[group["id"] for group in MODEL_GROUPS], help="只下载指定模型（默认全部）")
    args = parser.parse_args(argv)
    ensure_proxy_from_env()

    groups = [group for group in MODEL_GROUPS if not args.only or group["id"] == args.only]
    for group in groups:
        target_dir = group["dir"]
        target_dir.mkdir(parents=True, exist_ok=True)
        pending = []
        for name, expected in group["files"]:
            dest = target_dir / name
            if dest.exists() and dest.stat().st_size >= int(expected * 0.98):
                print(f"已存在：{name}（{human(dest.stat().st_size)}）")
            else:
                pending.append((name, expected))
        if not pending:
            print(f"{group['label']} 已就绪：{target_dir}")
            continue
        print(f"下载 {group['label']} 到 {target_dir}（{group['about']}）")
        failed = False
        for name, expected in pending:
            ok = False
            for endpoint in ENDPOINTS:
                url = f"{endpoint}/{group['repo']}/resolve/main/{name}"
                print(f"尝试 {endpoint} …", flush=True)
                if download(url, target_dir / name, expected, name):
                    ok = True
                    break
            if not ok:
                print(f"下载 {name} 失败：请检查网络后重试，或手动从以下地址下载并放到 {target_dir}：")
                for endpoint in ENDPOINTS:
                    print(f"  {endpoint}/{group['repo']}/resolve/main/{name}")
                failed = True
                break
        if failed:
            return 1
    print("全部本地模型已就绪。接下来运行 start.bat（或 python server.py）启动本地语音识别与翻译服务。")
    return 0


if __name__ == "__main__":
    sys.exit(main())
