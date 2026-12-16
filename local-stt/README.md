# 译幕本地语音识别 + 本地翻译（SenseVoice-Small + NLLB-200）

一个只监听 `127.0.0.1:8765` 的本机服务，同时提供两种离线能力，让「译幕」扩展的 **AI 听译** 与 **极速翻译** 都无需 API Key、不消耗云端额度：

- **语音识别**：SenseVoice-Small int8（sherpa-onnx），OpenAI 兼容 `/v1/audio/transcriptions`；
- **本地翻译**：NLLB-200 distilled 600M int8（CTranslate2），`POST /v1/translate` 批量翻译，支持扩展的全部 14 种语言与简繁中文互译。

音频与待翻译文字都只在本机处理。扩展的「极速引擎」会自动发现该服务：本机翻译可用时，文本、划词、整页、字幕翻译、实时跟译、AI 听译全部优先走本机；本机服务未启动时才回退 MyMemory / Google 公共接口。使用「AI 引擎」（自己的 OpenAI 兼容接口）时翻译仍走你配置的云端模型。

## 选型

| 能力 | 项目 | 说明 |
| --- | --- | --- |
| 语音识别 | [SenseVoice-Small](https://github.com/QwenAudio/SenseVoice)（阿里 FunAudioLLM，234M 参数，MIT） | sherpa-onnx int8 ONNX（`models/sense-voice/model.int8.onnx` ≈ 228 MB）；中文（含粤语）、英、日、韩自动检测；默认开启 ITN（标点、数字规整）；实测 4 线程 CPU 5.6s 音频约 0.10s（约 58× 实时），常驻约 600 MB |
| 本地翻译 | [NLLB-200 distilled 600M](https://huggingface.co/facebook/nllb-200-distilled-600M)（Meta，CC-BY-NC-4.0）转 [CTranslate2 int8](https://huggingface.co/JustFrederik/nllb-200-distilled-600M-ct2-int8) | `models/nllb-200/model.bin` ≈ 622 MB；14 种语言（英/简繁中/日/韩/法/德/西/俄/葡/意/阿/泰/越）互译；自动语种判断（按字符与常见词）、长句自动分句后拼回、中文全角标点整理；实测单句约 0.1–0.3s、批量 5 条约 0.44s，常驻约 0.7 GB |
| 速度/依赖 | — | CPU 即可（8 线程翻译、4 线程识别）；可选 `--translate-device cuda`（需系统 cuBLAS/cuDNN，失败自动回退 CPU） |

> 本地 NLLB 是 600M 小模型，译文偏直译，俚语/双关/长难句不如在线大模型自然；如更在意译文质量，可在扩展设置里改用「AI 引擎」+ DeepSeek / OpenAI 等。**NLLB-200 权重为 CC-BY-NC-4.0（仅限非商业用途）**，商业使用请替换为许可兼容的模型，详见 `models/nllb-200/NOTICE.txt`。

## 安装（Windows，1 分钟）

1. 确认已安装 Python 3.9+（`python --version` 或 `py -3 --version`）。
2. 双击 `local-stt\setup.bat`：自动创建 `.venv`，安装 `sherpa-onnx`、`ctranslate2`、`sentencepiece`、`numpy`、`pyyaml`，并检查两个模型（模型缺失时才下载：约 228 MB + 622 MB）。
   - **离线安装**：分享包的 `wheels\` 目录附带 Windows x64、Python 3.12 / 3.13 的全部依赖 wheel，脚本会优先离线安装；其他 Python 版本或缺少 `wheels\` 时自动改为在线安装（默认清华 PyPI 镜像，再回退 pypi.org）。
   - 模型默认从 `hf-mirror.com` 下载（可用环境变量 `HF_ENDPOINT` 覆盖；大文件从 `huggingface.co` 往往更快，可设 `HF_ENDPOINT=https://huggingface.co` 并使用 `HTTPS_PROXY` 代理），也可手动从 `models/nllb-200/NOTICE.txt` 里的地址下载。
   - 手动方式：`python -m venv .venv` → `.venv\Scripts\pip install -r requirements.txt` → `.venv\Scripts\python download_model.py`（分享包内模型已存在时只会检查并直接通过；`--only stt` / `--only translate` 可只下载其中一个）。

## 启动

- 双击 `local-stt\start.bat`（如果文件夹里叫 `语音识别start.bat`，双击效果相同），或：`.venv\Scripts\python server.py`。
- 看到「译幕 · 本地语音识别与翻译服务已启动」并列出「语音识别：SenseVoiceSmall-int8…」「本地翻译：NLLB-200-distilled-600M-int8…」即可，**保持窗口开启**。
- 默认监听 `127.0.0.1:8765`；换端口：`server.py --port 9000`（扩展自动发现与本地翻译固定使用 8765；换端口后需在扩展设置里手动填写 STT 地址，本地翻译不会自动生效）。
- 可选参数：`--no-translate`（只启动语音识别）、`--translate-threads 8`、`--translate-device cpu|cuda`、`--translate-model-dir`、`--quiet`。

启动后无需在扩展里做任何配置：

1. 扩展弹窗右上角保持「极速引擎」即可。设置页会显示「本机翻译已就绪：NLLB-200-distilled-600M（127.0.0.1）· 极速翻译优先使用本机模型，不消耗云端额度」。
2. 打开视频页 → 选择「AI 听译」：模式卡片显示「本地模型已就绪」，按钮可直接点击；听译的识别与翻译都在本机完成。
3. 「设置 → 语音识别」处同时显示「已检测到本地语音识别（SenseVoiceSmall-int8）」；点「填入本地模型」可把 STT 地址/模型写入表单（显式保存后即便本地服务未运行也能看到配置）。

## 接口

- `GET /health` → `{ "ok": true, "version": "1.1.0", "engine": "sensevoice", "modelName": "SenseVoiceSmall-int8", "translate": true, "translateModel": "nllb", "translateModelName": "NLLB-200-distilled-600M-int8", "capabilities": ["stt", "translate"], ... }`
- `GET /v1/models`
- `POST /v1/audio/transcriptions`（OpenAI 兼容）
  - `multipart/form-data`：`file`（WAV 16k，可带 `model`、`language`、`response_format`，其余字段忽略）
  - 或直接把 WAV 作为请求体发送
  - 返回 `{ "text": "...", "language": "zh", "duration": 3.6, "elapsed": 0.12 }`
- `POST /v1/translate`
  - 请求 JSON：`{ "texts": ["..."], "source": "auto", "target": "zh-CN" }`（也接受单个 `"text"`；`source` 可为 `auto` 或扩展语言码 `en`/`ja`/`zh-CN` 等；`target` 必填）
  - 限制：一次最多 64 条、单条 ≤ 2000 字符、合计 ≤ 12000 字符；同语种直接返回原文
  - 返回 JSON：`{ "translations": ["..."], "source": "en", "target": "zh-CN", "model": "NLLB-200-distilled-600M-int8", "elapsed": 0.44 }`
- 音频不是 WAV 时（webm / mp3 等）会尝试调用系统中的 `ffmpeg` 解码；扩展端始终发送 16 kHz 单声道 WAV，因此不需要 ffmpeg。

手动验证：

```powershell
curl.exe -X POST "http://127.0.0.1:8765/v1/audio/transcriptions" -F "file=@models/sense-voice/test_zh.wav"
# → {"text":"开饭时间早上9点至下午5点。", ...}

curl.exe -X POST "http://127.0.0.1:8765/v1/translate" -H "Content-Type: application/json" --data-binary "{\"texts\":[\"Hello world.\"],\"target\":\"zh-CN\"}"
# → {"translations":["你好，世界。"], "source":"en", ...}
```

## 隐私

- 默认只绑定 `127.0.0.1`，音频与文字都不出本机；模型推理全部在本地 CPU 完成。
- 若把 `--host` 改为 `0.0.0.0`，局域网内其他设备也能调用，请自行评估风险。

## 常见问题

- **扩展里一直显示「未检测到本地服务」**：确认 `start.bat` 窗口仍在运行、端口未被占用；在浏览器打开 `http://127.0.0.1:8765/health` 应返回 JSON。
- **设置页提示「本地服务版本较旧（未加载翻译模型）」**：当前运行的是 1.0.x 旧版（只有语音识别）。关闭旧窗口，重新双击 `start.bat` 启动 1.1.0；`/health` 里应出现 `"translate": true`。
- **启动报缺少 sherpa_onnx / ctranslate2 / 模型文件**：重新运行 `setup.bat`。
- **翻译质量不理想**：本地 NLLB 是直译型小模型。可以在扩展设置里切到「AI 引擎」使用在线大模型，或把 `--translate-model-dir` 指向你自行转换的更大 NLLB（如 1.3B）CT2 int8 目录。
- **想换更准的语音模型**：把 `--model-file` 指向其他 sherpa-onnx SenseVoice 模型（fp32 的 `model.onnx`）；或部署 Qwen3-ASR-0.6B / Fun-ASR-Nano 的 OpenAI 兼容服务后在扩展设置里填写对应地址。
