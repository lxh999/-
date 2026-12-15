# 译幕本地语音识别（SenseVoice-Small ONNX · sherpa-onnx）

把本地语音转文字做成一个 **OpenAI 兼容接口**，让「译幕」扩展的 **AI 听译** 无需任何 API Key、完全离线地工作。
转写在本机完成；翻译仍由扩展当前的翻译引擎负责（免费极速引擎（MyMemory / Google 自动回退）或你配置的 AI 大模型）。

## 选型

| 项目 | 说明 |
| --- | --- |
| 模型 | [SenseVoice-Small](https://github.com/QwenAudio/SenseVoice)（阿里 FunAudioLLM，234M 参数，MIT 许可） |
| 推理 | [sherpa-onnx](https://github.com/k2-fsa/sherpa-onnx) 的 int8 ONNX 模型（`model.int8.onnx` ≈ 228 MB） |
| 语言 | 中文（含粤语）、英语、日语、韩语，自动检测语种；默认开启 ITN（标点、数字规整） |
| 速度 | 实测 RTX 机器 4 线程 CPU：5.6s 音频解码约 0.10s（约 58× 实时），常驻内存约 600 MB；无需 GPU |
| 对比 | 中文准确率明显高于同体积 Whisper small；比自回归 Whisper 快一个数量级。追求更高精度可改用 Qwen3-ASR-0.6B / Fun-ASR-Nano（本服务接口不变，另行部署为 OpenAI 兼容 STT 后在扩展设置中填写即可） |

## 安装（Windows，30 秒）

1. 确认已安装 Python 3.9+（`python --version` 或 `py -3 --version`）。
2. 双击 `local-stt\setup.bat`：自动创建 `.venv`、安装 `sherpa-onnx` 与 `numpy`，并检查模型（模型缺失时才下载 228 MB 到 `models\sense-voice\`）。
   - **离线安装**：分享包的 `wheels\` 目录附带 Windows x64、Python 3.12 / 3.13 的 `sherpa-onnx`、`sherpa-onnx-core`、`numpy` 安装包，脚本会优先离线安装；其他 Python 版本或缺少 `wheels\` 时自动改为在线安装（默认清华 PyPI 镜像，再回退 pypi.org）。
   - 模型默认从 `hf-mirror.com` 下载，可用环境变量 `HF_ENDPOINT` 覆盖。
   - 手动方式：`python -m venv .venv` → `.venv\Scripts\pip install -r requirements.txt` → `.venv\Scripts\python download_model.py`（分享包内模型已存在时第三步只会检查并直接通过）。

## 启动

- 双击 `local-stt\start.bat`（如果你的文件夹里叫 `语音识别start.bat`，双击它效果相同），或：`.venv\Scripts\python server.py`。
- 看到「译幕 · 本地语音识别服务已启动」即可，**保持窗口开启**。
- 默认监听 `127.0.0.1:8765`；换端口：`server.py --port 9000`（扩展自动发现只认 8765，换端口时需在扩展设置里手动填写 STT 地址）。

启动后无需在扩展里做任何配置：

1. 扩展弹窗右上角保持「极速引擎」（免费，用于翻译）。
2. 打开视频页 → 选择「AI 听译」：会自动检测到本地模型，模型卡片显示「本地模型已就绪」，按钮可直接点击。
3. 也可以在「设置 → 语音识别」看到「已检测到本地语音识别（SenseVoice）」；点「填入本地模型」会把地址与模型写入表单以便显式保存。

## 接口

- `GET /health` → `{ "ok": true, "engine": "sensevoice", "model": "sensevoice", "modelName": "SenseVoiceSmall-int8", ... }`
- `GET /v1/models`
- `POST /v1/audio/transcriptions`（OpenAI 兼容）
  - `multipart/form-data`：`file`（WAV 16k，可带 `model`、`language`、`response_format`，其余字段忽略）
  - 或直接把 WAV 作为请求体发送
  - 返回 `{ "text": "...", "language": "zh", "duration": 3.6, "elapsed": 0.12 }`
- 音频不是 WAV 时（webm / mp3 等）会尝试调用系统中的 `ffmpeg` 解码；扩展端始终发送 16 kHz 单声道 WAV，因此不需要 ffmpeg。

手动验证：

```powershell
curl.exe -X POST "http://127.0.0.1:8765/v1/audio/transcriptions" -F "file=@models/sense-voice/test_zh.wav"
# → {"text":"开饭时间早上9点至下午5点。", ...}
```

## 隐私

- 默认只绑定 `127.0.0.1`，音频不出本机；模型推理全部在本地 CPU 完成。
- 若把 `--host` 改为 `0.0.0.0`，局域网内其他设备也能调用，请自行评估风险。

## 常见问题

- **扩展里一直显示「未检测到本地语音识别」**：确认 `start.bat` 窗口仍在运行、端口未被占用；在浏览器打开 `http://127.0.0.1:8765/health` 应返回 JSON。
- **启动报缺少 sherpa_onnx / 模型文件**：重新运行 `setup.bat`。
- **首次识别稍慢**：服务启动时会预热一次；之后每段约 0.1–0.3 秒。
- **想换更准的模型**：把 `--model-file` 指向其他 sherpa-onnx SenseVoice 模型（fp32 的 `model.onnx`）即可；或部署 Qwen3-ASR-0.6B / Fun-ASR-Nano 的 OpenAI 兼容服务后，在扩展设置中把「语音识别 Base URL / 模型」改成对应地址。
