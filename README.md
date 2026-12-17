# 译幕 YIMU · AI 实时翻译（Chrome / Edge 扩展）

一个针对 Chromium 浏览器（Manifest V3）的 AI 实时翻译扩展：既能划词/整页翻译网页文本、像网页翻译一样覆盖原文地实时跟译直播聊天与弹幕，也能在播放视频时于画面下方直接生成实时翻译字幕。随项目提供的 `local-stt/` 本地服务同时提供**本地语音识别**（SenseVoice，零 Key、离线转写）与**本地翻译**（NLLB-200，14 种语言互译）：启动后「极速引擎」的文本、字幕、实时跟译与 AI 听译全部优先走本机，不消耗任何云端额度。

| 文本翻译 | 划词卡片 | 视频字幕（原生字幕轨翻译） | AI 听译（本地模型，无字幕视频） |
| --- | --- | --- | --- |
| ![popup](docs/screenshots/popup-text-result.png) | ![selection](docs/screenshots/selection-card.png) | ![captions](docs/screenshots/video-captions.png) | ![live](docs/screenshots/video-live-subtitles.png) |

## 直接下载

- **完整分享包（推荐）**：[`yimu-ai-translator-v1.0.5-full.zip`](https://github.com/lxh999/-/releases/download/v1.0.5/yimu-ai-translator-v1.0.5-full.zip)（约 813 MB）——含可直接加载的扩展、本地语音识别与本地翻译模型（约 850 MB）、离线安装包、源码、测试和文档。首次使用请按 [`START-HERE.md`](START-HERE.md) 操作。
- **仅扩展本体**：[`yimu-ai-translator-v1.0.5.zip`](https://github.com/lxh999/-/releases/download/v1.0.5/yimu-ai-translator-v1.0.5.zip)（约 212 KB）。
- 全部版本与更新记录见 [Releases](https://github.com/lxh999/-/releases)。

> 本仓库保存源码与文档（不含约 850 MB 的本地模型、离线 wheel 与打包产物）；模型、离线依赖包和完整分享包都在上面的 Release 附件里。从仓库克隆源码后如需本地听译与本地翻译，请按 `local-stt/README.md` 运行 `setup.bat`（或下载完整分享包），再执行 `npm install` 恢复依赖。

## 功能一览

**文本（第一个页签）**
- 文本快译：最多 3000 字，源语言自动检测（或手动指定 14 种语言），`Ctrl/⌘ + Enter` 触发；结果可一键复制、朗读。
- 划词翻译：在网页中选中至少 2 个字符的文本，弹出气泡；点击后在选区旁展开翻译卡片（含原文、译文、复制、朗读），`Esc` 关闭。可在侧边面板中开关；右键菜单也有「用译幕翻译所选文本」。
- 整页翻译：逐段替换页面正文（保留行内链接、代码块、输入框 placeholder、动态加载的新段落），显示进度，可随时「还原原页面」且不破坏页面原有交互。
- 实时跟译（直播聊天 / 弹幕）：像谷歌网页翻译一样直接覆盖原文，适合 Twitch 聊天、YouTube 直播聊天、弹幕与评论区等快速滚动内容。开启后只翻译当前可见区域的消息和之后新出现的文字，向上滚动时懒加载历史消息；针对 Twitch / YouTube 只翻译消息正文，用户名、徽章、时间、按钮等聊天界面保持原样；虚拟列表复用节点（`textContent` 替换或 `characterData` 修改）也会自动重译。速度上采用 65ms 微批（每批最多 12 条、约 700 字符）+ 两路并发：AI 引擎一批一次请求；极速引擎优先交给本机 NLLB 模型（一批一次本机请求，通常 0.2–0.5 秒），本机未启动时才回退 MyMemory / Google 公共接口，短句还会命中后台缓存。再次点击按钮恢复原文。

| 实时跟译（Twitch 聊天，覆盖原文） | 侧边面板实时跟译状态 |
| --- | --- |
| ![stream](docs/screenshots/twitch-chat-live.png) | ![stream popup](docs/screenshots/popup-stream-active.png) |

**视频（第二个页签）**
- **字幕翻译**：读取视频自带的字幕轨（HTML5 `<track>`）或网页字幕节点（YouTube 播放器字幕、Bilibili 播放器字幕），把每一句实时翻译后叠加显示在视频底部。只对“已有字幕的视频”有效；像 Twitch 直播这类默认没有自动字幕的站点，或日程页/资料页里只有静音预览片段的页面，请改用「AI 听译」（Twitch 日程页会直接提示并引导，静音预览页等待几秒后会给出具体原因）。
- **AI 听译**：当视频没有字幕时，捕获当前标签页声音，按约 3.6 秒一段送入语音识别（STT），再翻译并滚动显示双语字幕（保留最近两条）。通过音量阈值跳过静音段；识别或翻译临时失败时自动降级显示原文/上一句。语音识别可用云端 API，也可用项目自带的本地 SenseVoice 模型；翻译在极速引擎下会优先交给本机 NLLB 模型（见下文「本地语音识别与本地翻译」）。
- 字幕外观：双语/仅译文切换、三档字号（小/中/大）、三种主题（影院毛玻璃 / 经典描边 / 纸感卡片），立即生效并持久化。
- 字幕锚定：自动贴在当前正在播放的视频矩形底边；容器全屏时跟随全屏容器，原生 `<video>` 全屏时进入浏览器顶层层（Popover API），退出全屏自动还原。
- 两种模式互斥；AI 听译运行时会隐藏原生字幕轨/网页字幕避免重叠，停止后自动恢复。

**设置（第三个页签）**
- 极速引擎（默认）：**本机优先、零额度、无需 Key**。启动项目自带的 `local-stt` 后，文本、划词、整页、字幕翻译、实时跟译与 AI 听译的翻译步骤全部优先交给本机 NLLB-200 模型（内容只在本机处理）；只有本机服务未启动或调用失败时，才自动回退到 MyMemory / Google 公共翻译接口（有每日额度限制）。**它不包含语音识别**：AI 听译还需要语音识别——可以用本机 SenseVoice（随 `local-stt` 提供，自动发现）或在下方配置云端 STT 服务。设置页会显示「本机翻译已就绪：NLLB-200-distilled-600M（127.0.0.1）」；若本机服务版本较旧会提示重启 `start.bat`。
- AI 引擎：任意 OpenAI 兼容接口，内置 OpenAI / DeepSeek / Groq 预设，也可自定义 Base URL 与模型。
  - 翻译走 `/chat/completions`（批量 JSON 输出，解析失败自动二分重试或回退逐句直译）。
  - 听译走 `/audio/transcriptions`（multipart 上传音频分段，`whisper-1` 等模型）。
  - STT 可独立配置地址/Key/模型（例如翻译用 DeepSeek、听译用 Groq 或本地服务）；留空则回退使用 AI 引擎配置。
  - 本机地址（`localhost` / `127.0.0.1` / `::1`）允许不填 API Key；扩展会自动探测本机 `127.0.0.1:8765` 上的本地 SenseVoice 服务，检测到后即使不填 STT 也能直接开启 AI 听译。
- 「测试连接」可验证配置并返回一句示例译文。

## 本地语音识别与本地翻译（零 Key · 离线 · 不限额度）

项目自带 `local-stt/`，一个进程同时提供两项本地能力，全部只监听 `127.0.0.1:8765`，**音频与文字都不离开本机**：

| 能力 | 模型 | 说明 |
| --- | --- | --- |
| 语音识别（AI 听译） | SenseVoice-Small int8（sherpa-onnx，约 228 MB） | 中文（含粤语）、英、日、韩自动识别；`/v1/audio/transcriptions` 兼容 OpenAI 接口 |
| 本地翻译（极速引擎） | NLLB-200 distilled 600M int8（CTranslate2，约 622 MB） | 14 种语言与简繁中文互译（英/日/韩/法/德/西/俄/葡/意/阿/泰/越）；`POST /v1/translate` 批量接口，自动语种判断、分句翻译、全角标点整理 |

- 实测速度（CPU）：5.6 秒中文语音识别 0.09–0.13 秒；单句翻译约 0.1–0.3 秒，整页 24 段批量翻译约 1.2 秒，实时跟译一批 7 条约 0.3 秒；常驻内存约 1.3 GB，无需 GPU（可选 `--translate-device cuda`）。
- 翻译质量：本地 NLLB 是 600M 的离线小模型，偏向直译，对网络俚语、双关和长难句不如在线大模型；优点是**零额度、零网络、响应快、隐私好**。如果更在意译文自然度，可在设置中切到「AI 引擎」填写自己的 OpenAI 兼容接口，两者随时可切换。
- 许可证：SenseVoice MIT；sherpa-onnx Apache-2.0；CTranslate2 MIT；NLLB-200 distilled 600M 为 CC-BY-NC-4.0（仅限非商业用途，见 `local-stt/models/nllb-200/NOTICE.txt`）。
- 依赖：`sherpa-onnx` + `ctranslate2` + `sentencepiece` + `numpy` + `pyyaml`（本工作区已安装在 `local-stt/.venv`；分享包附带 Windows x64 Python 3.12 / 3.13 离线 wheel）。

**使用步骤**

1. 双击 `local-stt/start.bat`（或 `local-stt\.venv\Scripts\python local-stt\server.py`），看到「译幕 · 本地语音识别与翻译服务已启动」并列出「语音识别：…」「本地翻译：…」，保持窗口开启。
2. 侧边面板右上角保持「极速引擎」即可：设置页显示「本机翻译已就绪：NLLB-200-distilled-600M（127.0.0.1）」；视频页「AI 听译」卡片显示「本地模型已就绪」（无需在 STT 表单里填任何内容）。
3. 文本 / 划词 / 整页 / 字幕翻译 / 实时跟译 / AI 听译全部自动使用本机模型，无需 Key，也不会再出现「免费翻译额度已用完」。
4. 新电脑部署：运行 `local-stt\setup.bat`。它会创建 `.venv` 并安装依赖（分享包内 `wheels\` 附带离线安装包，优先离线安装；其他版本自动从清华镜像 / PyPI 在线安装），并检查两个模型（分享包已带，不会重复下载；缺少时才从 `hf-mirror.com` / huggingface.co 下载约 228 MB + 622 MB）。

**其他可选模型（同样可用，接口不变）**

- 追求更高中文语音精度：Qwen3-ASR-0.6B（Apache-2.0，支持 30 语种与 22 种中文方言）、Fun-ASR-Nano（800M）或 Fun-ASR-MLT-Nano；部署为 OpenAI 兼容 STT 服务后在扩展设置填写地址即可。
- Whisper 系：whisper.cpp / faster-whisper 的 OpenAI 兼容服务（如 Speaches、whisper-server），适合已有现成部署的场景；同体积下中文准确率一般低于 SenseVoice。
- 更高翻译质量：在扩展设置里使用「AI 引擎」+ DeepSeek / OpenAI 等（云端）；本地服务本身只负责 STT 与 NMT。
- 更多细节、API 与排障见 [`local-stt/README.md`](local-stt/README.md)。

| 视频页（检测到本地模型，按钮可用） | 设置页（本机翻译 + 本地语音识别均已就绪） |
| --- | --- |
| ![local video](docs/screenshots/popup-video-local.png) | ![local settings](docs/screenshots/popup-settings-local-translate.png) |

## 安装

**方式 A：直接加载已打包产物（推荐）**

1. 解压 `release/yimu-ai-translator-v1.0.5.zip` 到任意固定目录（或直接使用仓库里的 `dist/` 目录）。
2. 打开 `chrome://extensions/`（Edge 为 `edge://extensions/`），打开右上角「开发者模式」。
3. 点击「加载已解压的扩展程序」，选择解压后的目录（含 `manifest.json` 的那一层）。
4. 建议在扩展菜单里把「译幕」固定到工具栏，并刷新已经打开的网页使内容脚本生效。

> 需要 Chrome / Edge 116 及以上版本（使用了 Offscreen Document 与 Popover API）。
>
> 可选：如需离线/免 Key 的 AI 听译与本地翻译（不消耗公共额度），使用项目自带的 `local-stt/`（见上文「本地语音识别与本地翻译」）；本工作区已安装好依赖与模型，`release/yimu-ai-translator-v1.0.5.zip` 只包含扩展本体。

**方式 B：从源码构建**

```bash
npm install
npm run icons     # 重新生成图标（可选）
npm run build     # 输出 dist/
npm run package   # 构建并生成 release/yimu-ai-translator-v1.0.5.zip
```

**方式 C：分享给他人（完整项目包）**

```bash
npm run package:share   # 先重新构建扩展与安装 zip，再打包完整分享包
```

生成 `release/yimu-ai-translator-v1.0.5-full.zip`（约 813 MB）：一个压缩文件里同时包含可直接加载的 `dist/`、仅扩展的安装包 `release/yimu-ai-translator-v1.0.5.zip`、`local-stt/`（服务脚本、228 MB SenseVoice 语音模型、622 MB NLLB 翻译模型以及 Windows x64 Python 3.12/3.13 的离线 wheel）、源码、测试、界面截图、本 README 和面向使用者的 [`START-HERE.md`](START-HERE.md) 快速上手说明。为了方便在不同电脑上使用，包内不包含 `node_modules/`（`npm install` 恢复）、`local-stt/.venv/`（对方运行 `local-stt\setup.bat` 自动生成）和 `.workbuddy/`。收到压缩包的人按 `START-HERE.md` 操作即可：加载 `dist/` 安装扩展；运行 `local-stt\setup.bat` 安装依赖（包内已带模型与离线 wheel，Python 3.12/3.13 无需联网），再双击 `start.bat` 即可启用本地听译与本地翻译。

## 配置 AI（可选）

1. 点工具栏的「译幕」图标（或按 `Alt + Shift + Y` / macOS `Command + Shift + Y`），在浏览器右侧打开侧边面板（面板会跟随当前标签页，可拖动边缘调整宽度；不再创建原生 popup 窗口，避免 Windows 11 任务视图/Alt+Tab 残留「译幕 YIMU」幽灵窗口）。
2. 进入「设置」页签，选择「免费引擎」或「AI 引擎」。
3. AI 引擎示例：
   - OpenAI：Base URL `https://api.openai.com/v1`，模型 `gpt-4o-mini`，听译模型 `whisper-1`。
   - DeepSeek：Base URL `https://api.deepseek.com/v1`，模型 `deepseek-chat`；DeepSeek 不提供语音识别，侧边面板会提示补充听译（STT）配置。
   - Groq：Base URL `https://api.groq.com/openai/v1`，翻译模型 `llama-3.3-70b-versatile`，听译模型 `whisper-large-v3-turbo`。
   - 本地服务（Ollama / LM Studio / faster-whisper 等）：填对应的 `http://localhost:xxxx/v1` 地址即可，本地地址免 Key。
4. 点击「测试连接」确认成功后「保存设置」。

API Key 只保存在本机 `chrome.storage.local`，请求由扩展后台直接发往你填写的服务地址；扩展没有自建服务器，也不会上传其他数据。极速引擎在本机 `local-stt` 服务运行时只调用 `127.0.0.1:8765`，文本不会发往任何外部服务器；只有本机服务未启动时，才会把待翻译文本发往 MyMemory / Google 公共翻译接口（一个不可用时自动尝试另一个）。

## 使用说明

### 文本翻译
- 侧边面板「文本」页签输入内容 → 选择源语言/目标语言 → 点击「翻译」（或 `Ctrl/⌘ + Enter`）。
- 网页中划词：选中文本出现小气泡 → 点击气泡展开译文卡片。可在「工具」区关闭划词开关。
- 整页翻译：点击「整页翻译」卡片，进度条与已译段数实时更新；再次点击（或「还原原页面」）恢复原文。
- 实时跟译（聊天 / 弹幕）：打开直播或聊天页面（如 Twitch 直播、YouTube 直播），点扩展图标 →「文本」→「实时跟译」。聊天消息会在出现后迅速被译文覆盖，侧边面板卡片显示「已译 N 条」；向上滚动会自动补译历史消息。再点一次按钮停止并恢复原文。整页翻译与实时跟译互斥，侧边面板会提示先停止其中一个。

### 视频字幕翻译（视频本身有字幕）
1. 打开视频页面并开始播放（YouTube 请确保播放器开启了 CC 字幕；扩展也会尝试自动点开）。
2. 点击工具栏图标 → 「视频」页签 → 选择「字幕翻译」→ 点击底部主按钮。
3. 视频底部出现翻译字幕；可随时切换双语/字号/主题，再点一次主按钮停止并清理覆盖层。
4. 若页面检测不到视频或字幕，侧边面板与页面会给出提示（例如视频未播放、没有可用的字幕轨）。
5. **Twitch 等直播站点**：Twitch 默认不提供自动字幕（只有主播自己发送 CC 时播放器才有 CC 按钮），`twitch.tv/<频道>/schedule` 这类日程页没有正在播放的直播。观看 Twitch 直播/回放请打开实际的播放页（如 `https://www.twitch.tv/<频道>` 或 VOD 页面），并使用「AI 听译」。误在日程/列表页点「字幕翻译」时扩展会立即提示原因；在只有静音预览视频的页面，约 5 秒后会说明“检测到的是静音/暂停的预览视频”并引导改用 AI 听译。

### AI 听译（视频没有字幕，或字幕不可用）
0. 选一种语音识别来源（二选一即可）：
   - **本地模型（推荐，零 Key）**：双击 `local-stt/start.bat` 启动服务（同时提供 SenseVoice 语音识别与 NLLB 本地翻译），扩展自动检测到，无需在设置里填任何内容；此后的听译过程中，语音识别与翻译都在本机完成，不消耗云端额度。
   - **云端 STT**：在「设置 → 语音识别 · 用于 AI 听译」填写 OpenAI 兼容的 `/audio/transcriptions` 地址、Key 与模型（如 Groq 的 `whisper-large-v3-turbo` 或 OpenAI 的 `whisper-1`）。翻译仍由极速引擎的本机模型完成（除非切到 AI 引擎）。
1. 停留在正在播放声音的视频页，打开侧边面板 →「视频」→「AI 听译」→ 点击主按钮（本地模型就绪时模式卡片会显示「本地模型已就绪」）。
2. 浏览器顶部会出现“共享此标签页的音频”提示条，这是正常的标签页音频捕获；请不要静音或切走标签页。
3. 每段语音约 3.6 秒识别 + 翻译后显示字幕，首句通常需要数秒延迟；底部状态栏会显示“实时听译中 · 已生成 N 条”。再次点击按钮停止。
4. 若连续几次识别失败或遇到致命错误（如 Key 无效、额度用尽），听译会自动停止并在页面/侧边面板提示原因。听译期间音频会先在浏览器内转成 16 kHz 单声道 WAV 再上传，本地模型与各家云端 STT 都直接支持。

> 说明：Chrome 要求扩展在用户手势下才能捕获标签页音频。如果提示标签页无法捕获或权限不足，请点击工具栏的扩展图标（或按 `Alt+Shift+Y`）重新打开侧边面板后再试；`chrome://`、扩展商店、本地文件等页面不支持捕获。

## 权限说明

| 权限 | 用途 |
| --- | --- |
| `storage` | 保存设置、当前听译会话状态 |
| `activeTab` / `scripting` | 用户操作时向当前标签页注入内容脚本 |
| `tabCapture` | 仅在你点击「AI 听译」时捕获当前标签页音频用于语音识别 |
| `offscreen` | 在后台文档中处理音频分段与录音 |
| `contextMenus` | 右键菜单「用译幕翻译所选文本」 |
| `host_permissions` (`http/https`) | 内容脚本注入页面、后台代发翻译请求（避免页面 CORS/CSP 限制），以及探测/调用本机 `127.0.0.1:8765` 上的本地语音识别与翻译服务 |

## 项目结构

```
START-HERE.md             给分享包接收者的快速上手说明（安装扩展、启动本地语音识别）
src/
  manifest.json           MV3 清单
  shared/config.js        默认设置、语言、服务商预设、配置校验与规范化
  shared/ai.js            翻译/听译请求层：AI 批量翻译与解析回退、免费分块翻译、STT、错误映射
  background/index.js     Service Worker：消息路由、翻译缓存、内容脚本注入、offscreen 管理与 tabCapture
  offscreen/              听译音频管线：getUserMedia → 音量检测 → 3.6s 分段录制 → STT → 翻译 → 回传
  content/                页面内容脚本：overlay 覆盖层（Shadow DOM）、划词、整页翻译、实时跟译（stream-translator.js）、视频字幕控制器
  popup/                  侧边面板 UI（自适应宽度 240px+，默认 360px 宽；文本 / 视频 / 设置三个页签）
scripts/                  构建与打包脚本（esbuild 打包、图标生成、扩展 zip、package-share.mjs 完整分享包）
local-stt/                本地语音识别 + 本地翻译伴随服务（SenseVoice STT + NLLB-200 翻译）
  server.py               HTTP 服务（/health、/v1/models、/v1/audio/transcriptions、/v1/translate）
  download_model.py       下载语音识别与翻译模型（hf-mirror 优先）
  setup.bat / start.bat   Windows 一键安装 / 启动（另附同名副本 `语音识别start.bat`）
  wheels/                 离线 Python 安装包（Windows x64：sherpa-onnx / sherpa-onnx-core / ctranslate2 / sentencepiece / pyyaml / numpy，Python 3.12 与 3.13）
  models/sense-voice/     语音识别模型（SenseVoice-Small int8）
  models/nllb-200/        本地翻译模型（NLLB-200 distilled 600M int8 CT2，含 NOTICE 许可说明）
tests/                    Node 单元测试与基于系统 Edge 的浏览器端 E2E
docs/screenshots/         E2E 过程中截取的界面截图
release/                  打包好的扩展 zip（yimu-ai-translator-v1.0.5.zip）与完整分享包（...-full.zip）
```

## 测试

```bash
npm test            # 40 个单元测试：配置校验、AI 请求与解析、免费引擎分块与多源回退、本机翻译优先/回退/冷却/旧版提示、并发与顺序、STT、错误映射、字幕提示决策表等
npm run test:e2e    # 24 个浏览器端 E2E（Playwright-core 驱动系统 Edge，内置本地 mock 服务）
```

E2E 覆盖：侧边面板文本翻译/复制、划词气泡与卡片、整页翻译与还原、实时跟译（Twitch 聊天初始可见消息、用户名/界面文案不被翻译、消息突发微批与耗时、滚动懒加载、虚拟列表节点复用重译、停止后恢复原文；以及通用页面的实时跟译）、设置校验/预设/测试连接/保存、YouTube 网页字幕翻译与原生恢复、HTML5 视频字幕轨翻译与字幕锚定、双语/字号/主题、容器全屏与视频原生全屏、静音预览视频的专用提示、AI 听译覆盖层消息流（含翻译降级提示）、侧边面板实时听译状态与翻译降级警示、STT 未配置提示、本地模型就绪后极速引擎可直接开启听译并显示「本机翻译已就绪」及一键填表，以及通过合成音频流驱动真实 `offscreen.js` 完成「录音 → 转 16 kHz WAV → STT → 翻译 → 字幕回传」的完整管线——包括翻译接口持续返回 429 时听译不中断、继续输出“原文 + 翻译暂不可用”降级字幕的场景。E2E 对本地模型探测做了桩（`noLocal` / `mockLocal`），因此无论本机是否运行 `local-stt`，结果都一致。

字幕提示逻辑（`describeCaptionHint` / `unsupportedTwitchPageMessage`）是纯函数，单测覆盖 YouTube CC、Twitch 无自动字幕、静音/暂停预览、无字幕轨、等待 cue 五类分支；Twitch 域名分支因本环境无法访问 twitch.tv 仅做了纯函数单测，浏览器内用静音预览页（`tests/fixtures/preview-mock.html`）验证了页面提示与侧边面板状态栏的联动。

本地模型的真实链路另行实测（不依赖 mock）：

- 语音识别：`server.py` 用真实 16 kHz 语音 WAV 识别出中文/英文文本（单段 0.09–0.15 秒）；扩展的 `transcribeAudio()` 以真实 multipart 调通 `127.0.0.1:8765` 并拿到识别结果。
- 本地翻译：`POST /v1/translate` 实测英文 5 条（含长句）0.44 秒、中文→英文 0.31 秒、日文→中文 0.15 秒；`npm test` 的 4 个新用例覆盖“极速引擎优先调用本机且不发云端请求”“长文分块与顺序”“本机失败回退 MyMemory 并在冷却期跳过本机”“旧版本地服务 404 的提示与长冷却”。
- 真实浏览器（系统 Edge 无头 + 本机 `local-stt` 运行中，不依赖任何云端翻译）：侧边面板文本「Hello world, how are you today?」0.28 秒在本机译出「你好，世界，你今天怎么样。」；整页翻译 24 段约 1.2 秒全部由本机完成并可一键还原；Twitch 聊天实时跟译 7 条约 0.3 秒全部覆盖为中文；设置页显示「本机翻译已就绪：NLLB-200-distilled-600M（127.0.0.1）」。以上流程均未访问 MyMemory / Google。

E2E 默认使用 `C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe`，在其他环境运行时请修改 `tests/e2e.mjs` 顶部的浏览器路径。

## 已知限制

- 极速引擎翻译**优先调用本机 `local-stt` 的 NLLB 模型**（零额度、离线）。本机服务未运行时才会回退 MyMemory / Google 公共接口，受每日额度与速率限制；批量长文会自动分块，一个接口额度用尽或暂时不可用时会自动回退到另一个。本机与云端都不可用时，文本/字幕会明确提示（并说明可启动 `local-stt/start.bat`）；**AI 听译不会因此中断**，而是先显示原文并在字幕上标注「翻译暂不可用」，页面与侧边面板提示“翻译服务暂时不可用”，后续分段会自动重试翻译；只有语音识别连续失败，或翻译遇到配置类致命错误（如 API Key 无效、余额不足）时才会停止听译并提示原因。
- 本地翻译模型（NLLB-200 distilled 600M）体积约 622 MB、常驻内存约 1.3 GB，质量偏向直译，网络俚语、双关、长难句的译文会比较生硬（例如 “stream” 在聊天里偶尔会被直译成“电流/流域”）；这是 600M 小模型的固有限制。在意自然度可切到「AI 引擎」使用在线大模型。模型许可为 CC-BY-NC-4.0（非商业），商业使用请替换为许可兼容的模型（见 `local-stt/models/nllb-200/NOTICE.txt`）。
- AI 听译按约 3.6 秒分段，字幕存在固有延迟（通常 2–6 秒，取决于 STT 与翻译模型速度）；无法像人工字幕那样整句切分。静音或音量过低时会跳过分段。
- AI 听译捕获的是标签页正在播放的音频，因此仅对能正常发声的 `http/https` 页面有效；`chrome://`、扩展商店、本地 `file://` 页面无法注入内容脚本。
- 网页字幕翻译依赖站点字幕 DOM 结构（已适配 YouTube 与 Bilibili 播放器类名）；站点改版后可能需要更新选择器。HTML5 `<track>` 字幕轨支持较完整。
- 实时跟译会替换页面文字节点的内容：对 Twitch / YouTube 直播聊天按消息正文精准匹配，其它页面使用通用模式（跳过按钮、输入框、导航、作者名/时间等）。聊天内容为短句，AI 引擎下一批一次请求即可完成；免费引擎受公共接口延迟影响，通常比 AI 引擎慢一些，但已通过 4 路并发与缓存尽量压低延迟。表情图片、徽章本身不会被翻译（属于图片）；翻页后由页面脚本写回的新文字会自动重新翻译。Twitch 的 CC 由 Twitch 播放器自行绘制，未做站点适配，且本环境无法访问 Twitch 实站，因此 Twitch 直播/回放推荐使用「AI 听译」（站点无关，适用于标准 `<video>` 播放器）。
- 在 Twitch 日程/列表页（如 `twitch.tv/<频道>/schedule`）点「字幕翻译」会被立即拒绝并提示改用 AI 听译；在只有静音/暂停预览视频的页面，约 5 秒后会提示“检测到的是静音/暂停的预览视频”而不是一直显示笼统的“还没等到字幕”。
- 自动化测试环境无法完成需要真实用户手势的标签页音频捕获，因此「真实视频 + 真实浏览器标签页音频」的 AI 听译链路未在无头浏览器中实跑；但录音分段、WAV 转换、本地 SenseVoice 转写、免费翻译与字幕回传已用真实语音音频流驱动真实 `offscreen.js` 实测通过，捕获入口（后台 `tabCapture.getMediaStreamId` + offscreen `getUserMedia` 约束）按官方文档实现。首次在真实浏览器中使用时如遇到权限类报错，请重新点击工具栏图标或按 `Alt+Shift+Y` 后重试。
- 本地模型需要保持 `local-stt` 服务窗口开启；关闭后扩展会回到「未检测到本地服务」状态：翻译回退到 MyMemory / Google 公共接口（受额度限制），AI 听译需要重新启动服务（或自行配置云端 STT）。扩展自动发现固定探测 `127.0.0.1:8765`，若改端口（`--port`），请在设置里手动填写 STT 地址（本机翻译接口目前固定为 `127.0.0.1:8765/v1/translate`）。
- 如果本机运行的是旧版 `local-stt`（1.0.x，只有 `/audio/transcriptions` 没有 `/v1/translate`），设置页会提示「本地服务版本较旧」，翻译会暂时回退公共接口；关闭旧窗口重新运行 `start.bat` 即可。
