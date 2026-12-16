#!/usr/bin/env python3
"""译幕 YIMU · 本地语音识别 + 本地翻译服务（SenseVoice-Small ONNX + NLLB-200 CT2）

所有能力都只监听 127.0.0.1，音频与文本都不离开本机：
    GET  /health                         健康检查（扩展用它做本地模型自动发现）
    GET  /v1/models                      OpenAI 风格的模型列表
    POST /v1/audio/transcriptions        上传音频（multipart 的 file 字段，或直接发 WAV 二进制）
                                         → {"text": "..."}
    POST /v1/translate                   本地离线翻译（NLLB-200-distilled-600M int8 / CTranslate2）
                                         请求 JSON：{"texts": ["..."], "source": "auto", "target": "zh-CN"}
                                         响应 JSON：{"translations": ["..."], "source": "en", "target": "zh-CN"}

语音识别默认使用 SenseVoice-Small；翻译使用 NLLB-200 蒸馏 600M（英文/中文/日文/韩文等 14 种语言互译）。
"""
from __future__ import annotations

import argparse
import io
import json
import os
import re
import shutil
import socket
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
DEFAULT_TRANSLATE_DIR = ROOT / "models" / "nllb-200"
DEFAULT_PORT = 8765
SERVER_NAME = "yimu-local-stt"
SERVER_VERSION = "1.1.1"
MAX_BODY_BYTES = 30 * 1024 * 1024
MAX_JSON_BYTES = 2 * 1024 * 1024
MAX_TRANSLATE_TEXTS = 64
MAX_TRANSLATE_ITEM_CHARS = 2000
MAX_TRANSLATE_TOTAL_CHARS = 12000
TARGET_RATE = 16000
MODEL_ID = "sensevoice"
TRANSLATE_MODEL_ID = "nllb"
TRANSLATE_MODEL_NAME = "NLLB-200-distilled-600M-int8"

TAG_RE = re.compile(r"<\|[^|>]*\|>")
BOUNDARY_RE = re.compile(r'boundary=(?:"([^"]+)"|([^;]+))', re.I)

# ---------------------------------------------------------------------------
# 语言映射：扩展使用的语言码 <-> NLLB（Flores-200）语言码
# ---------------------------------------------------------------------------
EXT_LANGS = {
    "zh-cn": "zh-CN",
    "zh-tw": "zh-TW",
    "en": "en",
    "ja": "ja",
    "ko": "ko",
    "es": "es",
    "fr": "fr",
    "de": "de",
    "ru": "ru",
    "pt": "pt",
    "it": "it",
    "ar": "ar",
    "th": "th",
    "vi": "vi",
}
LANG_ALIASES = {
    "zh": "zh-CN",
    "zh-hans": "zh-CN",
    "zh-sg": "zh-CN",
    "zh-cn": "zh-CN",
    "zh-hant": "zh-TW",
    "zh-tw": "zh-TW",
    "zh-hk": "zh-TW",
    "pt-br": "pt",
    "pt-pt": "pt",
    "jp": "ja",
    "kr": "ko",
    "eng": "en",
    "zho": "zh-CN",
}
NLLB_LANG = {
    "zh-CN": "zho_Hans",
    "zh-TW": "zho_Hant",
    "en": "eng_Latn",
    "ja": "jpn_Jpan",
    "ko": "kor_Hang",
    "es": "spa_Latn",
    "fr": "fra_Latn",
    "de": "deu_Latn",
    "ru": "rus_Cyrl",
    "pt": "por_Latn",
    "it": "ita_Latn",
    "ar": "arb_Arab",
    "th": "tha_Thai",
    "vi": "vie_Latn",
}
NLLB_TO_EXT = {v: k for k, v in NLLB_LANG.items()}

# 各目标语言的句末标点与分句连接符
SENTENCE_END = {
    "zh-CN": "。",
    "zh-TW": "。",
    "ja": "。",
    "th": "",
    "ar": ".",
}
CLAUSE_JOIN = {"zh-CN": "，", "zh-TW": "，", "ja": "、"}

SENT_BREAK_RE = re.compile(r'([.!?。！？]+)(["\'”’」』）)\]]*)\s*')
CLAUSE_BREAK_RE = re.compile(r"[,，;；:：]\s*")
TRAILING_PUNCT_RE = re.compile(r"[\s,，;；.。、:：!?！？]+$")
CJK_RE = re.compile(r"[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff]")
KANA_RE = re.compile(r"[\u3040-\u30ff]")
HANGUL_RE = re.compile(r"[\uac00-\ud7af]")
ARABIC_RE = re.compile(r"[\u0600-\u06ff]")
THAI_RE = re.compile(r"[\u0e00-\u0e7f]")
CYRILLIC_RE = re.compile(r"[\u0400-\u04ff]")
VIETNAMESE_RE = re.compile(
    r"[ăâđêôơưĂÂĐÊÔƠƯ]|[ạảấầẩẫậắằẳẵặẹẻẽếềểễệỉịọỏốồổỗộớờởỡợụủứừửữựỳỵỷỹ]"
)
LATIN_STOPWORDS = {
    "en": {"the", "and", "is", "are", "you", "to", "of", "in", "it", "that", "this", "with", "for", "on", "was", "have", "what", "not"},
    "fr": {"le", "la", "les", "des", "est", "et", "un", "une", "que", "qui", "pour", "dans", "pas", "vous", "nous", "avec", "sur", "ce"},
    "de": {"der", "die", "das", "und", "ist", "nicht", "ich", "sie", "mit", "ein", "eine", "zu", "den", "von", "auf", "sich", "dem", "wir"},
    "es": {"el", "la", "los", "las", "que", "de", "en", "y", "es", "un", "una", "por", "con", "para", "no", "se", "del", "como", "pero"},
    "pt": {"o", "a", "os", "as", "que", "de", "em", "e", "é", "um", "uma", "para", "com", "não", "por", "se", "do", "da", "mas"},
    "it": {"il", "lo", "la", "i", "gli", "le", "che", "di", "e", "è", "un", "una", "per", "con", "non", "si", "del", "della", "ma"},
}


class AudioError(ValueError):
    pass


class TranslateError(ValueError):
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


def normalize_ext_lang(value: str | None) -> str:
    """把传入的语言码规整成扩展语言码（如 zh-CN / en / ja）；auto 返回空串。"""
    raw = str(value or "").strip()
    if not raw or raw.lower() in ("auto", "autodetect", "detect"):
        return ""
    key = raw.replace("_", "-").lower()
    if key in LANG_ALIASES:
        return LANG_ALIASES[key]
    if key in EXT_LANGS:
        return EXT_LANGS[key]
    for nllb_value, ext in NLLB_TO_EXT.items():
        if raw.lower() == nllb_value.lower():
            return ext
    raise TranslateError(f"不支持的语言：{raw}")


def detect_language(text: str) -> str:
    """轻量级语种判断，返回扩展语言码（en / zh-CN / ja / ko / ...）。"""
    sample = str(text or "")[:600]
    if not sample.strip():
        return "en"
    if KANA_RE.search(sample):
        return "ja"
    if HANGUL_RE.search(sample):
        return "ko"
    if CJK_RE.search(sample):
        return "zh-CN"
    if ARABIC_RE.search(sample):
        return "ar"
    if THAI_RE.search(sample):
        return "th"
    if CYRILLIC_RE.search(sample):
        return "ru"
    if VIETNAMESE_RE.search(sample):
        return "vi"
    lowered = " " + re.sub(r"[^a-zà-ÿ0-9'’]+", " ", sample.lower()) + " "
    scores = {}
    for lang, words in LATIN_STOPWORDS.items():
        scores[lang] = sum(1 for word in words if f" {word} " in lowered)
        if lang == "en":
            scores[lang] += 0.5
    best = max(scores, key=scores.get)
    return best if scores[best] > 0 else "en"


def split_segments(text: str, split_long: int = 70):
    """把文本切成句子 / 长句内的分句，返回 [(segment_text, sep_after)]。

    sep_after 为 'clause'（后面接逗号等）、'end'（句末标点）或 ''（文本结尾）。
    NLLB 蒸馏模型对很长的句子容易提前截断，所以超过 split_long 的句子再按逗号
    切成分句分别翻译后拼回，保证译文完整。
    """
    cleaned = re.sub(r"\s+", " ", str(text or "")).strip()
    if not cleaned:
        return []
    segments = []
    pos = 0
    length = len(cleaned)
    while pos < length:
        match = SENT_BREAK_RE.search(cleaned, pos)
        sent_end = match.start() if match else length
        sentence = cleaned[pos:sent_end].strip()
        end_punct = match.group(1) if match else ""
        after = match.end() if match else length
        if sentence:
            added = False
            if len(sentence) > split_long:
                clauses = []
                clause_pos = 0
                for cm in CLAUSE_BREAK_RE.finditer(sentence):
                    clause = sentence[clause_pos:cm.start()].strip()
                    if clause:
                        clauses.append(clause)
                    clause_pos = cm.end()
                tail = sentence[clause_pos:].strip()
                if tail:
                    clauses.append(tail)
                if len(clauses) > 1:
                    for index, clause in enumerate(clauses):
                        if index < len(clauses) - 1:
                            segments.append((clause, "clause"))
                        else:
                            segments.append((clause, "end" if end_punct else ""))
                    added = True
            if not added:
                segments.append((sentence, "end" if end_punct else ""))
        if after <= pos:
            break
        pos = after
        if not match:
            break
    return segments


def tidy_translation(text: str, target: str) -> str:
    """整理译文：去掉模型带出的多余空格，中文/日文目标统一全角标点。"""
    out = str(text or "").strip()
    if not out:
        return out
    if target in ("zh-CN", "zh-TW"):
        out = re.sub(r"\s+(?=[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff])", "", out)
        out = re.sub(r"(?<=[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff])\s+", "", out)
        out = out.replace(",", "，").replace(";", "；").replace(":", "：").replace("?", "？").replace("!", "！")
        out = re.sub(r"\.(?=\s|$)", "。", out)
    elif target == "ja":
        out = re.sub(
            r"\s+(?=[\u3040-\u30ff\u4e00-\u9fff])|(?<=[\u3040-\u30ff\u4e00-\u9fff])\s+", "", out
        )
        out = out.replace(",", "、").replace("?", "？").replace("!", "！")
        out = re.sub(r"\.(?=\s|$)", "。", out)
    out = re.sub(r"[ \t]+", " ", out)
    return out.strip()


class LocalTranslator:
    """NLLB-200 distilled 600M（CTranslate2 int8）本地离线翻译。"""

    def __init__(self, args):
        model_dir = Path(args.translate_model_dir).resolve()
        model_file = model_dir / "model.bin"
        sp_file = model_dir / "sentencepiece.bpe.model"
        if not model_file.exists() or not sp_file.exists():
            raise FileNotFoundError(
                f"未找到本地翻译模型（{model_dir}）。请先运行 setup.bat / python download_model.py 下载 NLLB-200 模型，"
                "或加 --no-translate 仅启用语音识别。"
            )
        try:
            import ctranslate2
            import sentencepiece as spm
        except Exception as exc:  # noqa: BLE001
            raise RuntimeError(
                "缺少 Python 依赖 ctranslate2 / sentencepiece，请先运行 setup.bat 或 pip install -r requirements.txt"
            ) from exc

        self.model_dir = str(model_dir)
        self.sp = spm.SentencePieceProcessor(model_file=str(sp_file))
        self.threads = max(1, int(args.translate_threads))
        device = str(args.translate_device or "cpu").lower()
        try:
            self.ct2 = ctranslate2.Translator(
                self.model_dir, device=device, compute_type="int8", intra_threads=self.threads, inter_threads=1
            )
        except Exception as exc:  # noqa: BLE001
            if device != "cpu":
                log(f"[warn] 翻译模型 {device} 初始化失败（{exc}），回退到 CPU")
                device = "cpu"
                self.ct2 = ctranslate2.Translator(
                    self.model_dir, device="cpu", compute_type="int8", intra_threads=self.threads, inter_threads=1
                )
            else:
                raise
        self.device = device
        self.model_name = TRANSLATE_MODEL_NAME
        self.lock = threading.Lock()

    def warmup(self):
        try:
            self.translate(["Hello."], "auto", "zh-CN")
        except Exception:  # noqa: BLE001
            pass

    def _translate_segments(self, items, target_nllb: str):
        """items: [(segment_text, src_nllb)]，返回等长译文列表。"""
        outputs = [""] * len(items)
        pending = []
        for index, (segment, src_nllb) in enumerate(items):
            if not src_nllb or src_nllb == target_nllb:
                continue
            tokens = [src_nllb] + self.sp.encode(segment, out_type=str) + ["</s>"]
            pending.append((index, tokens))
        if not pending:
            return outputs
        chunk_size = 24
        for start in range(0, len(pending), chunk_size):
            chunk = pending[start:start + chunk_size]
            batch = [tokens for _, tokens in chunk]
            with self.lock:
                results = self.ct2.translate_batch(
                    batch,
                    target_prefix=[[target_nllb]] * len(batch),
                    beam_size=2,
                    max_decoding_length=256,
                    disable_unk=True,
                    no_repeat_ngram_size=3,
                    repetition_penalty=1.05,
                )
            for (index, _), result in zip(chunk, results):
                hypothesis = list(result.hypotheses[0]) if result.hypotheses else []
                if hypothesis and hypothesis[0] == target_nllb:
                    hypothesis = hypothesis[1:]
                outputs[index] = self.sp.decode(hypothesis).strip()
        return outputs

    def translate(self, texts, source="auto", target="zh-CN"):
        """翻译一组文本，返回 (translations, detected_source)。"""
        target_ext = normalize_ext_lang(target)
        if not target_ext:
            raise TranslateError("缺少目标语言（target）")
        target_nllb = NLLB_LANG[target_ext]
        source_raw = str(source or "").strip()
        if source_raw.lower() in ("", "auto", "autodetect", "detect"):
            source_fixed_ext = ""
        else:
            source_fixed_ext = normalize_ext_lang(source_raw)
        source_fixed_nllb = NLLB_LANG[source_fixed_ext] if source_fixed_ext else ""

        plans = []  # 每条原始文本的翻译计划
        flat = []   # (segment_text, src_nllb)
        detected_source = source_fixed_ext
        for raw in texts:
            text = str(raw if raw is not None else "").strip()
            if not text:
                plans.append(None)
                continue
            ext = source_fixed_ext or detect_language(text)
            if not detected_source:
                detected_source = ext
            src_nllb = NLLB_LANG[ext]
            if src_nllb == target_nllb:
                plans.append(("same", text))
                continue
            plan = []
            for segment, sep_after in split_segments(text):
                flat.append((segment, src_nllb))
                plan.append((sep_after, len(flat) - 1))
            plans.append(("split", plan))

        translated_flat = self._translate_segments(flat, target_nllb)

        sentence_end = SENTENCE_END.get(target_ext, ".")
        clause_join = CLAUSE_JOIN.get(target_ext, ", ")
        results = []
        for plan in plans:
            if plan is None:
                results.append("")
                continue
            if plan[0] == "same":
                results.append(plan[1])
                continue
            parts = []
            segments = plan[1]
            for index, (sep_after, flat_index) in enumerate(segments):
                original_segment = flat[flat_index][0]
                piece = translated_flat[flat_index] or ""
                piece = tidy_translation(TRAILING_PUNCT_RE.sub("", piece.strip()).strip(), target_ext)
                piece = TRAILING_PUNCT_RE.sub("", piece).strip()
                if not piece:
                    piece = TRAILING_PUNCT_RE.sub("", original_segment).strip()
                parts.append(piece)
                if index < len(segments) - 1:
                    parts.append(clause_join if sep_after == "clause" else sentence_end)
                elif sep_after == "end":
                    parts.append(sentence_end)
            results.append("".join(parts).strip())
        return results, (detected_source or "en")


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
        translator = getattr(ctx, "translator", None)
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
                    "translate": bool(translator),
                    "translateModel": TRANSLATE_MODEL_ID if translator else "",
                    "translateModelName": translator.model_name if translator else "",
                    "capabilities": ["stt", "translate"] if translator else ["stt"],
                    "uptimeSec": int(time.time() - self.server.started_at),
                },
            )
            return
        if path in ("/v1/models", "/models"):
            data = [
                {"id": MODEL_ID, "object": "model", "created": 0, "owned_by": "yimu-local"},
                {"id": ctx.model_name, "object": "model", "created": 0, "owned_by": "yimu-local"},
            ]
            if translator:
                data.append({"id": TRANSLATE_MODEL_ID, "object": "model", "created": 0, "owned_by": "yimu-local"})
            self._json(200, {"object": "list", "data": data})
            return
        if path == "/":
            endpoints = ["GET /health", "GET /v1/models", "POST /v1/audio/transcriptions"]
            if translator:
                endpoints.append("POST /v1/translate")
            self._json(
                200,
                {
                    "name": SERVER_NAME,
                    "version": SERVER_VERSION,
                    "endpoints": endpoints,
                    "model": ctx.model_name,
                    "translateModel": translator.model_name if translator else "",
                },
            )
            return
        self._error(404, f"未知路径：{path}", "not_found")

    def _handle_translate(self, length: int):
        translator = getattr(self.ctx, "translator", None)
        if translator is None:
            self._error(503, "本地翻译模型未加载；请确认已下载 NLLB 模型并重启服务", "server_error")
            return
        if length <= 0:
            self._error(400, "请求体为空")
            return
        if length > MAX_JSON_BYTES:
            self._error(413, f"请求体过大（上限 {MAX_JSON_BYTES // 1024} KB）")
            return
        body = self.rfile.read(length)
        try:
            try:
                payload = json.loads(body.decode("utf-8"))
            except Exception as exc:  # noqa: BLE001
                raise TranslateError("请求体不是合法的 JSON") from exc
            if not isinstance(payload, dict):
                raise TranslateError("请求体应为 JSON 对象")
            texts_raw = payload.get("texts")
            if texts_raw is None and "text" in payload:
                texts_raw = [payload.get("text")]
            if not isinstance(texts_raw, list):
                raise TranslateError("缺少 texts 数组")
            if len(texts_raw) > MAX_TRANSLATE_TEXTS:
                raise TranslateError(f"一次最多翻译 {MAX_TRANSLATE_TEXTS} 条文本")
            texts = [str(item if item is not None else "") for item in texts_raw]
            if any(len(text) > MAX_TRANSLATE_ITEM_CHARS for text in texts):
                raise TranslateError(f"单条文本过长（上限 {MAX_TRANSLATE_ITEM_CHARS} 字符）")
            total = sum(len(text) for text in texts)
            if total > MAX_TRANSLATE_TOTAL_CHARS:
                raise TranslateError(f"本次请求文本过长（总上限 {MAX_TRANSLATE_TOTAL_CHARS} 字符）")
            source = payload.get("source", payload.get("sourceLang", "auto"))
            target = payload.get("target", payload.get("targetLang", "zh-CN"))
            if not target:
                raise TranslateError("缺少目标语言（target）")
            started = time.time()
            translations, detected = translator.translate(texts, source, target)
            elapsed = time.time() - started
            if not getattr(self.server, "quiet", False) and any(text.strip() for text in texts):
                preview = (translations[0] if translations else "")[:48]
                log(f"[MT] {len(texts)} 条 {source}->{target} ({elapsed:.2f}s) | {preview}")
            self._json(
                200,
                {
                    "translations": translations,
                    "source": detected,
                    "target": target,
                    "model": translator.model_name,
                    "elapsed": round(elapsed, 3),
                },
            )
        except TranslateError as exc:
            self._error(400, str(exc))
        except Exception as exc:  # noqa: BLE001
            log(f"[error] 翻译失败：{exc!r}")
            self._error(500, f"本地翻译失败：{exc}", "server_error")

    def do_POST(self):  # noqa: N802
        path = urlparse(self.path).path.rstrip("/") or "/"
        length_header = self.headers.get("Content-Length")
        try:
            length = int(length_header or "0")
        except ValueError:
            self._error(400, "Content-Length 无效")
            return
        if path in ("/v1/translate", "/translate"):
            self._handle_translate(length)
            return
        if path not in ("/v1/audio/transcriptions", "/audio/transcriptions"):
            self._error(404, f"未知路径：{path}", "not_found")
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
    # On Windows SO_REUSEADDR lets a second process silently bind the same port next to a
    # running server, splitting requests between two model instances. Only reuse on POSIX.
    allow_reuse_address = os.name != "nt"

    def __init__(self, addr, handler, ctx: Recognizer, quiet: bool = False):
        super().__init__(addr, handler)
        self.ctx = ctx
        self.quiet = quiet
        self.started_at = time.time()

    def server_bind(self):
        if os.name == "nt" and hasattr(socket, "SO_EXCLUSIVEADDRUSE"):
            try:
                self.socket.setsockopt(socket.SOL_SOCKET, socket.SO_EXCLUSIVEADDRUSE, 1)
            except OSError:
                pass
        super().server_bind()


def main(argv=None):
    parser = argparse.ArgumentParser(description="译幕本地语音识别 + 本地翻译服务（SenseVoice-Small + NLLB-200）")
    parser.add_argument("--host", default=os.environ.get("YIMU_STT_HOST", "127.0.0.1"), help="监听地址（默认仅本机 127.0.0.1）")
    parser.add_argument("--port", type=int, default=int(os.environ.get("YIMU_STT_PORT", str(DEFAULT_PORT))), help=f"监听端口（默认 {DEFAULT_PORT}）")
    parser.add_argument("--model-dir", default=str(DEFAULT_MODEL_DIR), help="语音识别模型目录（包含 model.int8.onnx 与 tokens.txt）")
    parser.add_argument("--model-file", default="", help="指定语音识别 ONNX 模型文件（可选）")
    parser.add_argument("--tokens", default="", help="指定 tokens.txt（可选）")
    parser.add_argument("--threads", type=int, default=min(4, os.cpu_count() or 2), help="语音识别推理线程数（默认 4）")
    parser.add_argument("--provider", default="cpu", help="语音识别推理设备：cpu / cuda（需要对应的 sherpa-onnx 构建）")
    parser.add_argument("--language", default="", help="识别语言：留空自动检测，或 zh / en / ja / ko / yue")
    parser.add_argument("--no-itn", action="store_true", help="关闭逆文本归一化（标点与数字规整）")
    parser.add_argument("--translate-model-dir", default=str(DEFAULT_TRANSLATE_DIR), help="本地翻译模型目录（NLLB-200 CT2，包含 model.bin 与 sentencepiece.bpe.model）")
    parser.add_argument("--translate-threads", type=int, default=min(8, os.cpu_count() or 2), help="翻译推理线程数（默认不超过 8）")
    parser.add_argument("--translate-device", default="cpu", help="翻译设备：cpu / cuda（cuda 需要系统安装 cuBLAS/cuDNN，失败会自动回退 CPU）")
    parser.add_argument("--no-translate", action="store_true", help="不加载翻译模型，仅提供语音识别")
    parser.add_argument("--quiet", action="store_true", help="减少日志输出")
    args = parser.parse_args(argv)

    try:
        import sherpa_onnx  # noqa: F401
    except Exception as exc:  # noqa: BLE001
        log(f"无法导入 sherpa_onnx：{exc}\n请先运行 setup.bat（或 pip install -r requirements.txt）")
        return 2

    try:
        ctx = Recognizer(args)
    except Exception as exc:  # noqa: BLE001
        log(f"启动失败：{exc}")
        return 2

    translator = None
    translate_note = ""
    if not args.no_translate:
        try:
            translator = LocalTranslator(args)
        except FileNotFoundError as exc:
            translate_note = f"未加载本地翻译模型：{exc}"
            log(f"[warn] {translate_note}")
        except Exception as exc:  # noqa: BLE001
            log(f"启动失败（翻译模型）：{exc}")
            return 2
    ctx.translator = translator

    started = time.time()
    ctx.warmup()
    if translator is not None:
        translator.warmup()
    warm = time.time() - started

    try:
        server = Server((args.host, args.port), Handler, ctx, quiet=args.quiet)
    except OSError as exc:
        log(f"无法监听 {args.host}:{args.port}：{exc}")
        log("本地服务可能已经在运行，无需重复启动。")
        log("请直接使用已运行的窗口；如需重启，请先关闭旧的服务窗口后再运行 start.bat。")
        return 3
    shown_host = "127.0.0.1" if args.host in ("0.0.0.0", "::") else args.host
    base_url = f"http://{shown_host}:{args.port}/v1"
    log("译幕 · 本地语音识别与翻译服务已启动")
    log(f"  语音识别：{ctx.model_name}（{os.path.basename(ctx.model_path)}，{ctx.provider}，{ctx.threads} 线程，语言 {ctx.language or 'auto'}）")
    if translator is not None:
        log(f"  本地翻译：{translator.model_name}（{translator.device}，{translator.threads} 线程，14 种语言）")
    else:
        log("  本地翻译：未启用（仅语音识别可用）")
    log(f"  预热：{warm:.2f}s")
    log(f"  语音识别接口：{base_url}/audio/transcriptions")
    if translator is not None:
        log(f"  本地翻译接口：{base_url}/translate")
    log(f"  健康检查：http://{shown_host}:{args.port}/health  · 扩展会自动发现，无需填写 API Key")
    log("  所有音频与文本只在本机处理（127.0.0.1），不消耗任何云端额度。")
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
