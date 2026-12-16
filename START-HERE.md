# 译幕 YIMU · 分享包使用说明

这个压缩包里是一套可以直接使用的 Chrome / Edge 浏览器扩展「译幕 YIMU」：

- **文本翻译**：划词翻译、整页翻译、弹窗文本快译；**实时跟译**可像网页翻译一样覆盖原文地实时翻译直播聊天（Twitch / YouTube 聊天）与快速滚动的弹幕、评论；
- **视频字幕翻译**：把视频自带的字幕（HTML5 字幕轨、YouTube / Bilibili 字幕）实时翻译后叠加在画面底部；
- **AI 听译**：没有字幕的视频（如 Twitch 直播、生肉视频）也能用——捕获当前标签页声音，在本机识别成文字，再翻译成中文字幕；随包附带免费的本地语音识别模型，不需要任何 API Key。

---

## 一、安装浏览器扩展（必做，约 2 分钟）

需要 **Chrome 或 Edge 116 及以上版本**（Windows / macOS / Linux 均可）。

1. 先把整个压缩包**解压**到任意文件夹（例如 `D:\yimu`），不要在压缩软件里直接双击。
2. 打开浏览器的扩展管理页：
   - Chrome：地址栏输入 `chrome://extensions/`
   - Edge：地址栏输入 `edge://extensions/`
3. 打开「开发者模式」开关（Chrome 在右上角，Edge 在左侧栏）。
4. 点击「**加载已解压的扩展程序**」，选择下面任意一个目录（必须是含 `manifest.json` 的那一层）：
   - 推荐：压缩包里的 `dist/` 文件夹；
   - 或把 `release/yimu-ai-translator-v1.0.2.zip` 解压出来的文件夹。
5. 建议把「译幕」固定到工具栏：点浏览器右上角的拼图图标 → 找到「译幕」→ 点图钉。
6. 打开任意网页，点工具栏的「译幕」图标（或按 `Alt + Shift + Y`，macOS 为 `Command + Shift + Y`）即可使用。

> 只用文本翻译、划词翻译、整页翻译、实时跟译（直播聊天 / 弹幕），或者只看**自带字幕**的视频（「字幕翻译」模式），到这里就完成了，不需要启动任何本地服务，也不需要填写任何 Key。

### 实时跟译直播聊天 / 弹幕（可选，30 秒）

看 Twitch 直播或 YouTube 直播时，右侧聊天刷得很快：

1. 打开直播页面，点工具栏的「译幕」图标 → 停在「**文本**」页签。
2. 点击最下方「**实时跟译**」卡片右侧的播放按钮。
3. 聊天消息出现后会被中文字幕**直接覆盖原文**（用户名、徽章、按钮保持不动）；新消息会很快被翻译，往上滚动时历史消息也会自动补译。弹窗卡片会显示「Twitch 聊天 · 已译 N 条」。
4. 再点一次按钮即可停止并恢复原文；在其它普通网页上也能用（新出现的文字会自动翻译并覆盖原文，滚动时懒加载可见文字）。

> 提示：整页翻译和实时跟译不能同时开启；想更快可以切到「AI 引擎」，一批聊天消息只发一次请求。

---

## 二、开启 AI 听译（本地语音识别，Windows）

看没有字幕的视频时需要「AI 听译」。随包已经带了语音识别模型，**音频只在本机处理、完全离线识别**，不要 Key；翻译仍用扩展当前引擎（默认免费的「极速引擎」即可）。

**前提**：Windows 10 / 11（x64），本机装有 Python 3.9 或更高版本。

- 检查方法：按 `Win + R` 输入 `cmd` 回车，在窗口里输入 `python --version`（或 `py -3 --version`），能看到 `Python 3.x.x` 即可。
- 没装 Python 的话，到 <https://www.python.org/downloads/> 下载安装，安装第一页勾选 **Add python.exe to PATH**。

**步骤**（只需做一次安装，之后每次使用启动服务即可）：

1. 双击 `local-stt\setup.bat`。
   - 它会自动创建 `.venv` 虚拟环境并安装 `sherpa-onnx`、`numpy`。
   - 压缩包内 `local-stt\wheels\` 已附带 Windows x64、Python 3.12 / 3.13 的离线安装包，这两个版本的 Python **无需联网**；其他版本会自动从清华镜像 / PyPI 在线安装。
   - 模型（约 228 MB）已随包附带，**不需要再下载**（只有模型文件缺失时才会联网下载）。
   - 看到 `Setup complete` 后按任意键关闭窗口。
2. 双击 `local-stt\start.bat`（如果你看到的是 `语音识别start.bat`，双击它效果相同）。
   - 看到「**译幕 · 本地语音识别服务已启动**」后，**保持这个黑窗口开着**（关掉窗口就等于停止服务）。
3. 在浏览器里打开一个正在播放声音的视频页面（Twitch 直播、YouTube、B 站等都可以），点工具栏的「译幕」图标 → 切换到「**视频**」页签 → 选择「**AI 听译**」。
   - 模式卡片会显示「本地模型已就绪」，点击「开启 AI 听译」。
   - 弹窗右上角保持「极速引擎（免费）」即可，翻译引擎不用改。
4. 浏览器会提示“共享此标签页的音频”（或弹出共享确认框），请点击允许/共享——这是扩展在捕获当前标签页的声音用于听写。
   - 如果页面/弹窗提示无法捕获或权限不足，请重新点击工具栏的「译幕」图标（或按 `Alt + Shift + Y`）打开弹窗，再点一次「开启 AI 听译」。浏览器要求由用户的点击手势来授权捕获。
   - 听译期间不要静音、不要切走标签页；视频画面下方的字幕就是识别 + 翻译后的实时中文字幕（保留最近两条）。
5. 停止时再点一次弹窗里的「停止 AI 听译」；全部用完后关掉 `start.bat` 的黑窗口即可。

**使用小贴士**

- 第一句字幕通常要等几秒：声音按约 3.6 秒一段送去识别和翻译，字幕延迟约 2–6 秒。
- 免费翻译接口额度用尽或暂时不可用时，AI 听译不会中断：字幕会先显示原文并标注「翻译暂不可用」，页面与弹窗会给出提示，恢复后自动继续翻译。
- 视频本身有字幕（YouTube CC、B 站字幕等）时，优先用「**字幕翻译**」，不需要启动本地服务，字幕更新更快。
- 如果 `local-stt` 一直显示未检测到：确认 `start.bat` 窗口还开着，并在浏览器打开 <http://127.0.0.1:8765/health> 能否看到一段 JSON；端口被占用时可改端口启动（`server.py --port 9000`），但扩展自动探测固定为 8765，换端口后需要在扩展「设置 → 语音识别」里手动填写地址。
- 本地服务默认只监听 `127.0.0.1`，音频不会离开本机；免费翻译引擎会把待翻译的文字发往 MyMemory / Google 公共翻译接口（一个不可用时自动尝试另一个），如果介意可在扩展「设置」里改用自己配置的 AI 引擎。
- 本地服务脚本（`setup.bat` / `start.bat`）面向 Windows；macOS / Linux 用户可以手动安装依赖后运行服务：`python3 -m venv local-stt/.venv && local-stt/.venv/bin/pip install -r local-stt/requirements.txt`，再 `local-stt/.venv/bin/python local-stt/server.py`（模型与 `wheels/` 仅适配 Windows，其他平台需联网安装依赖）。

---

## 三、压缩包里有什么

| 路径 | 说明 |
| --- | --- |
| `START-HERE.md` | 本说明（第一次使用先看这里） |
| `dist/` | 构建好的浏览器扩展，可直接「加载已解压的扩展程序」 |
| `release/yimu-ai-translator-v1.0.2.zip` | 仅扩展本体的安装包，可以单独发给只需要插件的人 |
| `local-stt/` | 本地语音识别服务：`setup.bat`、`start.bat`、`server.py`、模型（`models/sense-voice/`）与离线 Python 安装包（`wheels/`） |
| `src/`、`scripts/` | 扩展源码、构建与打包脚本（`scripts/package-share.mjs` 可重新生成本分享包） |
| `tests/` | 单元测试与浏览器端 E2E（36 个单测、24 个 E2E） |
| `docs/screenshots/` | 界面截图 |
| `README.md` | 完整项目文档：功能、配置 AI 引擎、权限、已知限制与排障 |

**未包含**（这样换一台电脑更可靠，也避免压缩包白白变大）：

- `node_modules/`：仅开发/重新构建扩展时需要，运行 `npm install` 可恢复；
- `local-stt/.venv/`：虚拟环境与具体电脑的 Python 路径绑定，请用 `local-stt\setup.bat` 在本机重新生成；
- `.workbuddy/`、`tests/tmp/`：本机工作记录与测试临时目录。

---

## 四、想改代码 / 自己重新打包（可选）

需要 Node.js 18+（推荐 22）和 npm；开发构建还需要 [Playwright](https://playwright.dev/) 使用的本机 Edge 或 Chrome（E2E 默认读取 `C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe`，其他路径请修改 `tests/e2e.mjs` 顶部）。

```bash
npm install
npm run build          # 生成 dist/
npm run package        # 生成扩展 zip：release/yimu-ai-translator-v1.0.2.zip
npm run package:share  # 重新构建并生成完整分享包：release/yimu-ai-translator-v1.0.2-full.zip
npm test               # 36 个单元测试
npm run test:e2e       # 24 个浏览器端 E2E（无头 Edge + 本地 mock 服务）
```

更详细的说明（功能、AI 引擎配置、快捷键、权限、已知限制）请阅读根目录的 [`README.md`](README.md) 与 [`local-stt/README.md`](local-stt/README.md)。
