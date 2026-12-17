(() => {
  // src/shared/config.js
  var DEFAULT_SETTINGS = Object.freeze({
    engine: "free",
    baseUrl: "https://api.openai.com/v1",
    apiKey: "",
    chatModel: "gpt-4o-mini",
    sttBaseUrl: "",
    sttApiKey: "",
    sttModel: "whisper-1",
    sourceLang: "auto",
    targetLang: "zh-CN",
    selectionEnabled: true,
    bilingual: true,
    subtitleSize: "md",
    subtitleTheme: "cinema"
  });
  var LANGUAGES = Object.freeze([
    { code: "auto", label: "\u81EA\u52A8\u68C0\u6D4B", stt: "" },
    { code: "zh-CN", label: "\u7B80\u4F53\u4E2D\u6587", stt: "zh" },
    { code: "zh-TW", label: "\u7E41\u9AD4\u4E2D\u6587", stt: "zh" },
    { code: "en", label: "English", stt: "en" },
    { code: "ja", label: "\u65E5\u672C\u8A9E", stt: "ja" },
    { code: "ko", label: "\uD55C\uAD6D\uC5B4", stt: "ko" },
    { code: "es", label: "Espa\xF1ol", stt: "es" },
    { code: "fr", label: "Fran\xE7ais", stt: "fr" },
    { code: "de", label: "Deutsch", stt: "de" },
    { code: "ru", label: "\u0420\u0443\u0441\u0441\u043A\u0438\u0439", stt: "ru" },
    { code: "pt", label: "Portugu\xEAs", stt: "pt" },
    { code: "it", label: "Italiano", stt: "it" },
    { code: "ar", label: "\u0627\u0644\u0639\u0631\u0628\u064A\u0629", stt: "ar" },
    { code: "th", label: "\u0E44\u0E17\u0E22", stt: "th" },
    { code: "vi", label: "Ti\u1EBFng Vi\u1EC7t", stt: "vi" }
  ]);
  var TARGET_LANGUAGES = Object.freeze(LANGUAGES.filter((l) => l.code !== "auto"));
  var SUBTITLE_SIZES = Object.freeze(["sm", "md", "lg"]);
  var SUBTITLE_THEMES = Object.freeze(["cinema", "outline", "paper"]);
  var LOCAL_STT = Object.freeze({
    baseUrl: "http://127.0.0.1:8765/v1",
    healthUrl: "http://127.0.0.1:8765/health",
    model: "sensevoice",
    label: "\u672C\u5730\u6A21\u578B\uFF08SenseVoice\uFF09"
  });
  var LOCAL_TRANSLATE = Object.freeze({
    endpoint: "http://127.0.0.1:8765/v1/translate",
    healthUrl: "http://127.0.0.1:8765/health",
    model: "nllb",
    modelName: "NLLB-200",
    label: "\u672C\u673A\u7FFB\u8BD1\u6A21\u578B\uFF08NLLB-200\uFF09"
  });
  var PROVIDERS = Object.freeze([
    {
      id: "openai",
      name: "OpenAI",
      baseUrl: "https://api.openai.com/v1",
      chatModel: "gpt-4o-mini",
      sttModel: "whisper-1",
      note: "\u7FFB\u8BD1\u4E0E\u542C\u8BD1\u5F00\u7BB1\u5373\u7528"
    },
    {
      id: "deepseek",
      name: "DeepSeek",
      baseUrl: "https://api.deepseek.com/v1",
      chatModel: "deepseek-chat",
      sttModel: "",
      note: "\u7FFB\u8BD1\u6027\u4EF7\u6BD4\u9AD8\uFF1B\u542C\u8BD1\u9700\u53E6\u914D\u8BED\u97F3\u8BC6\u522B"
    },
    {
      id: "groq",
      name: "Groq",
      baseUrl: "https://api.groq.com/openai/v1",
      chatModel: "llama-3.3-70b-versatile",
      sttModel: "whisper-large-v3-turbo",
      note: "\u54CD\u5E94\u5FEB\uFF0C\u542C\u8BD1\u5EF6\u8FDF\u4F4E"
    },
    {
      id: "custom",
      name: "\u81EA\u5B9A\u4E49",
      baseUrl: "",
      chatModel: "",
      sttModel: "",
      note: "\u4EFB\u610F OpenAI \u517C\u5BB9\u63A5\u53E3"
    }
  ]);
  var FREE_LANG_MAP = Object.freeze({
    "zh-CN": "zh-CN",
    "zh-TW": "zh-TW",
    en: "en",
    ja: "ja",
    ko: "ko",
    es: "es",
    fr: "fr",
    de: "de",
    ru: "ru",
    pt: "pt-BR",
    it: "it",
    ar: "ar",
    th: "th",
    vi: "vi"
  });
  function normalizeBaseUrl(value) {
    let url = String(value == null ? "" : value).trim();
    if (!url) return "";
    if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(url)) url = `https://${url}`;
    url = url.replace(/\/+$/, "");
    return url;
  }
  function isHttpUrl(value) {
    try {
      const url = new URL(String(value || ""));
      return url.protocol === "http:" || url.protocol === "https:";
    } catch {
      return false;
    }
  }
  function isLocalUrl(value) {
    try {
      const url = new URL(String(value || ""));
      return ["localhost", "127.0.0.1", "0.0.0.0", "[::1]", "::1"].includes(url.hostname);
    } catch {
      return false;
    }
  }
  function resolveEndpoint(baseUrl, kind) {
    const base = normalizeBaseUrl(baseUrl);
    if (!base) return "";
    if (kind === "chat") {
      return /\/chat\/completions$/i.test(base) ? base : `${base}/chat/completions`;
    }
    if (kind === "stt") {
      return /\/audio\/transcriptions$/i.test(base) ? base : `${base}/audio/transcriptions`;
    }
    return base;
  }
  function pickString(value, fallback) {
    return typeof value === "string" ? value.trim() : fallback;
  }
  function pickBool(value, fallback) {
    return typeof value === "boolean" ? value : fallback;
  }
  function normalizeSettings(raw) {
    const input = raw && typeof raw === "object" ? raw : {};
    const merged = { ...DEFAULT_SETTINGS, ...input };
    const engine = merged.engine === "ai" ? "ai" : "free";
    const sourceLang = LANGUAGES.some((l) => l.code === merged.sourceLang) ? merged.sourceLang : DEFAULT_SETTINGS.sourceLang;
    const targetLang = TARGET_LANGUAGES.some((l) => l.code === merged.targetLang) ? merged.targetLang : DEFAULT_SETTINGS.targetLang;
    const subtitleSize = SUBTITLE_SIZES.includes(merged.subtitleSize) ? merged.subtitleSize : DEFAULT_SETTINGS.subtitleSize;
    const subtitleTheme = SUBTITLE_THEMES.includes(merged.subtitleTheme) ? merged.subtitleTheme : DEFAULT_SETTINGS.subtitleTheme;
    return {
      engine,
      baseUrl: normalizeBaseUrl(merged.baseUrl) || DEFAULT_SETTINGS.baseUrl,
      apiKey: pickString(input.apiKey, DEFAULT_SETTINGS.apiKey),
      chatModel: pickString(input.chatModel, DEFAULT_SETTINGS.chatModel),
      sttBaseUrl: normalizeBaseUrl(input.sttBaseUrl !== void 0 ? input.sttBaseUrl : DEFAULT_SETTINGS.sttBaseUrl),
      sttApiKey: pickString(input.sttApiKey, DEFAULT_SETTINGS.sttApiKey),
      sttModel: input.sttModel === void 0 ? DEFAULT_SETTINGS.sttModel : String(input.sttModel).trim(),
      sourceLang,
      targetLang,
      selectionEnabled: pickBool(input.selectionEnabled, DEFAULT_SETTINGS.selectionEnabled),
      bilingual: pickBool(input.bilingual, DEFAULT_SETTINGS.bilingual),
      subtitleSize,
      subtitleTheme
    };
  }
  function languageLabel(code) {
    const lang = LANGUAGES.find((l) => l.code === code);
    return lang ? lang.label : code;
  }
  function getAiConfig(settings) {
    const s = normalizeSettings(settings);
    const endpoint = resolveEndpoint(s.baseUrl, "chat");
    const apiKey = s.apiKey.trim();
    const model = s.chatModel.trim();
    const missing = [];
    if (!endpoint || !isHttpUrl(endpoint)) missing.push("\u63A5\u53E3\u5730\u5740");
    if (!model) missing.push("\u6587\u672C\u6A21\u578B");
    if (!apiKey && !isLocalUrl(endpoint)) missing.push("API Key");
    return { ok: missing.length === 0, endpoint, apiKey, model, missing };
  }
  function getSttConfig(settings) {
    const s = normalizeSettings(settings);
    const rawBase = s.sttBaseUrl || s.baseUrl;
    const endpoint = resolveEndpoint(rawBase, "stt");
    const apiKey = (s.sttApiKey || s.apiKey || "").trim();
    const model = (s.sttModel || "").trim();
    const missing = [];
    if (!endpoint || !isHttpUrl(endpoint)) missing.push("\u63A5\u53E3\u5730\u5740");
    if (!model) missing.push("\u8BED\u97F3\u8BC6\u522B\u6A21\u578B");
    if (!apiKey && !isLocalUrl(endpoint)) missing.push("API Key");
    return { ok: missing.length === 0, endpoint, apiKey, model, missing, source: s };
  }

  // src/shared/ai.js
  var AI_CHUNK_ITEMS = 24;
  var AI_CHUNK_CHARS = 3200;
  var FREE_CHUNK_CHARS = 450;
  var DOMAIN_GUIDES = {
    text: "\u8FD9\u662F\u7528\u6237\u8F93\u5165\u7684\u666E\u901A\u6587\u672C\uFF0C\u8BF7\u8FFD\u6C42\u51C6\u786E\u3001\u81EA\u7136\u3001\u901A\u987A\u3002",
    selection: "\u8FD9\u662F\u7528\u6237\u5728\u7F51\u9875\u4E0A\u9009\u4E2D\u7684\u6587\u672C\uFF0C\u53EF\u80FD\u662F\u53E5\u5B50\u3001\u6BB5\u843D\u3001\u6807\u9898\u6216\u83DC\u5355\u9879\uFF0C\u8BF7\u51C6\u786E\u3001\u81EA\u7136\u5730\u7FFB\u8BD1\u3002",
    page: "\u8FD9\u662F\u7F51\u9875\u6B63\u6587\u7684\u4E00\u4E2A\u6BB5\u843D\u6216\u754C\u9762\u6587\u6848\uFF0C\u8BF7\u4FDD\u6301\u672F\u8BED\u4E00\u81F4\u3001\u884C\u6587\u81EA\u7136\uFF1B\u6807\u9898\u548C\u6309\u94AE\u5C3D\u91CF\u7B80\u6D01\u3002",
    subtitle: "\u8FD9\u662F\u89C6\u9891\u5B57\u5E55\uFF0C\u53EF\u80FD\u662F\u4E00\u53E5\u53F0\u8BCD\u6216\u65C1\u767D\u3002\u8BF7\u8BD1\u5F97\u7B80\u77ED\u3001\u53E3\u8BED\u5316\u3001\u7B26\u5408\u8BED\u5883\uFF0C\u9002\u5408\u89C2\u4F17\u4E00\u773C\u8BFB\u5B8C\uFF1B\u4E0D\u8981\u6DFB\u52A0\u5F15\u53F7\u3001\u6CE8\u91CA\u3001\u8BF4\u8BDD\u4EBA\u6807\u7B7E\u6216\u539F\u6587\u3002",
    live: "\u8FD9\u662F\u89C6\u9891\u5B9E\u65F6\u8BED\u97F3\u7684\u8BC6\u522B\u8F6C\u5199\uFF0C\u53EF\u80FD\u5305\u542B\u53E3\u8BED\u788E\u7247\u3001\u540C\u97F3\u9519\u8BCD\u548C\u65AD\u53E5\u95EE\u9898\u3002\u8BF7\u7ED3\u5408\u524D\u6587\u8BED\u5883\u987A\u8BD1\u6210\u81EA\u7136\u53E3\u8BED\uFF0C\u53E5\u5B50\u7B80\u77ED\uFF1B\u5982\u9047\u7EAF\u4E71\u7801\u6216\u4E0E\u8BB2\u8BDD\u65E0\u5173\u7684\u566A\u58F0\uFF0C\u8F93\u51FA\u7A7A\u5B57\u7B26\u4E32\u3002",
    stream: "\u8FD9\u662F\u76F4\u64AD\u804A\u5929\u3001\u5F39\u5E55\u6216\u8BC4\u8BBA\u533A\u91CC\u5FEB\u901F\u6EDA\u52A8\u7684\u77ED\u6D88\u606F\uFF0C\u53E3\u8BED\u5316\u3001\u788E\u7247\u591A\u3002\u8BF7\u8BD1\u5F97\u7B80\u77ED\u81EA\u7136\u3001\u7B26\u5408\u804A\u5929\u8BED\u5883\uFF1B\u4FDD\u7559 @\u7528\u6237\u540D\u3001\u8868\u60C5\u7B26\u53F7\u3001\u6570\u5B57\u548C\u94FE\u63A5\u539F\u6837\uFF0C\u4E0D\u8981\u5408\u5E76\u4E0D\u540C\u6761\u76EE\uFF0C\u4E5F\u4E0D\u8981\u6DFB\u52A0\u89E3\u91CA\u3002"
  };
  var AiError = class extends Error {
    constructor(message, { status = 0, code = "ai_error", fatal = false, cause } = {}) {
      super(message, cause ? { cause } : void 0);
      this.name = "AiError";
      this.status = status;
      this.code = code;
      this.fatal = fatal;
    }
  };
  function isAbortError(error) {
    return Boolean(error && (error.name === "AbortError" || error.code === "aborted"));
  }
  function abortError() {
    return new DOMException("The operation was aborted.", "AbortError");
  }
  var NAMED_ENTITIES = {
    amp: "&",
    lt: "<",
    gt: ">",
    quot: '"',
    apos: "'",
    nbsp: " "
  };
  function decodeEntities(text) {
    return String(text == null ? "" : text).replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, code) => {
      if (code[0] === "#") {
        const point = code[1].toLowerCase() === "x" ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
        if (Number.isFinite(point) && point > 0 && point <= 1114111) {
          try {
            return String.fromCodePoint(point);
          } catch {
            return match;
          }
        }
        return match;
      }
      const named = NAMED_ENTITIES[code.toLowerCase()];
      return named !== void 0 ? named : match;
    });
  }
  function describeHttpError(status, bodyText, who) {
    let detail = "";
    try {
      const parsed = JSON.parse(bodyText);
      detail = parsed && parsed.error && (typeof parsed.error === "string" ? parsed.error : parsed.error.message) || parsed && parsed.message || "";
    } catch {
      detail = String(bodyText || "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, 120);
    }
    let base;
    if (status === 400) base = "\u8BF7\u6C42\u53C2\u6570\u6709\u8BEF\uFF08400\uFF09";
    else if (status === 401) base = "API Key \u65E0\u6548\u6216\u5DF2\u8FC7\u671F\uFF08401\uFF09";
    else if (status === 402) base = "\u8D26\u6237\u4F59\u989D\u4E0D\u8DB3\uFF08402\uFF09";
    else if (status === 403) base = "\u6CA1\u6709\u8BBF\u95EE\u6743\u9650\uFF08403\uFF09";
    else if (status === 404) base = "\u63A5\u53E3\u5730\u5740\u6216\u6A21\u578B\u540D\u79F0\u6709\u8BEF\uFF08404\uFF09";
    else if (status === 408) base = "\u8BF7\u6C42\u8D85\u65F6\uFF08408\uFF09";
    else if (status === 413) base = "\u97F3\u9891\u6587\u4EF6\u8FC7\u5927\uFF08413\uFF09";
    else if (status === 429) base = "\u8BF7\u6C42\u8FC7\u4E8E\u9891\u7E41\u6216\u989D\u5EA6\u4E0D\u8DB3\uFF08429\uFF09";
    else if (status >= 500) base = `\u670D\u52A1\u6682\u65F6\u4E0D\u53EF\u7528\uFF08${status}\uFF09`;
    else base = `\u8BF7\u6C42\u5931\u8D25\uFF08${status}\uFF09`;
    const prefix = who ? `${who}\uFF1A` : "";
    const suffix = detail ? ` \xB7 ${String(detail).replace(/\s+/g, " ").slice(0, 150)}` : "";
    return `${prefix}${base}${suffix}`;
  }
  var FATAL_STATUS = /* @__PURE__ */ new Set([400, 401, 402, 403, 404, 405, 406, 413, 414, 415, 422]);
  async function request(url, options = {}, { timeoutMs = 3e4, signal, who = "AI \u670D\u52A1" } = {}) {
    if (!url) throw new AiError("\u7F3A\u5C11\u8BF7\u6C42\u5730\u5740\uFF0C\u8BF7\u68C0\u67E5\u8BBE\u7F6E", { code: "config", fatal: true });
    const controller = new AbortController();
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, timeoutMs);
    const onAbort = () => controller.abort();
    if (signal) {
      if (signal.aborted) {
        clearTimeout(timer);
        throw abortError();
      }
      signal.addEventListener("abort", onAbort, { once: true });
    }
    try {
      let response;
      let text;
      try {
        response = await fetch(url, { ...options, signal: controller.signal });
        text = await response.text();
      } catch (error) {
        if (signal && signal.aborted) throw abortError();
        if (timedOut) throw new AiError(`${who}\u8BF7\u6C42\u8D85\u65F6\uFF0C\u8BF7\u68C0\u67E5\u7F51\u7EDC\u540E\u91CD\u8BD5`, { code: "timeout" });
        throw new AiError(`\u65E0\u6CD5\u8FDE\u63A5${who}\uFF0C\u8BF7\u68C0\u67E5\u7F51\u7EDC\u4E0E Base URL`, { code: "network" });
      }
      if (!response.ok) {
        throw new AiError(describeHttpError(response.status, text, who), {
          status: response.status,
          code: response.status === 429 ? "rate_limit" : `http_${response.status}`,
          fatal: FATAL_STATUS.has(response.status)
        });
      }
      let data;
      try {
        data = JSON.parse(text);
      } catch {
        throw new AiError(`${who}\u8FD4\u56DE\u4E86\u65E0\u6CD5\u89E3\u6790\u7684\u5185\u5BB9\uFF0C\u8BF7\u786E\u8BA4\u63A5\u53E3\u517C\u5BB9 OpenAI \u683C\u5F0F`, { code: "bad_json" });
      }
      return { data, text, status: response.status };
    } finally {
      clearTimeout(timer);
      if (signal) signal.removeEventListener("abort", onAbort);
    }
  }
  function stripCodeFences(content) {
    return String(content || "").trim().replace(/^```(?:json|JSON)?\s*/i, "").replace(/\s*```$/i, "").trim();
  }
  function extractMessageContent(data) {
    const message = data && data.choices && data.choices[0] && data.choices[0].message;
    if (message) {
      const content = message.content;
      if (typeof content === "string") return content;
      if (Array.isArray(content)) {
        return content.map((part) => typeof part === "string" ? part : part && typeof part.text === "string" ? part.text : "").join("");
      }
    }
    if (data && data.error) {
      const detail = typeof data.error === "string" ? data.error : data.error.message || "";
      throw new AiError(`AI \u670D\u52A1\u8FD4\u56DE\u9519\u8BEF${detail ? `\uFF1A${String(detail).slice(0, 160)}` : ""}`, { code: "api_error" });
    }
    return "";
  }
  async function chatCompletion(settings, system, user, options = {}) {
    const config = getAiConfig(settings);
    if (!config.ok) {
      throw new AiError(`AI \u7FFB\u8BD1\u5C1A\u672A\u914D\u7F6E\u5B8C\u6574\uFF1A\u7F3A\u5C11${config.missing.join("\u3001")}\uFF0C\u8BF7\u5230\u8BBE\u7F6E\u4E2D\u8865\u5168`, {
        code: "config",
        fatal: true
      });
    }
    const headers = { "Content-Type": "application/json" };
    if (config.apiKey) headers.Authorization = `Bearer ${config.apiKey}`;
    const { data } = await request(
      config.endpoint,
      {
        method: "POST",
        headers,
        body: JSON.stringify({
          model: config.model,
          temperature: options.temperature === void 0 ? 0.2 : options.temperature,
          stream: false,
          messages: [
            { role: "system", content: system },
            { role: "user", content: user }
          ]
        })
      },
      { timeoutMs: options.timeoutMs || 3e4, signal: options.signal, who: "AI \u7FFB\u8BD1\u670D\u52A1" }
    );
    const content = extractMessageContent(data);
    if (!String(content || "").trim()) {
      throw new AiError("AI \u8FD4\u56DE\u4E86\u7A7A\u5185\u5BB9\uFF0C\u8BF7\u68C0\u67E5\u6A21\u578B\u540D\u79F0\u6216\u7A0D\u540E\u91CD\u8BD5", { code: "empty_response" });
    }
    return content.trim();
  }
  function buildTranslationMessages(settings, texts, { domain = "text", context = "" } = {}) {
    const s = normalizeSettings(settings);
    const guide = DOMAIN_GUIDES[domain] || DOMAIN_GUIDES.text;
    const target = `${languageLabel(s.targetLang)}\uFF08${s.targetLang}\uFF09`;
    const system = [
      `\u4F60\u662F\u201C\u8BD1\u5E55\u201D\u7FFB\u8BD1\u5F15\u64CE\uFF0C\u64C5\u957F\u628A\u4EFB\u610F\u8BED\u8A00\u7FFB\u8BD1\u6210${target}\u3002`,
      guide,
      "\u901A\u7528\u89C4\u5219\uFF1A\u4FDD\u6301\u539F\u610F\u3001\u8BED\u6C14\u548C\u672F\u8BED\u4E00\u81F4\uFF1B\u4FDD\u7559\u6570\u5B57\u3001URL\u3001\u4EE3\u7801\u3001\u5360\u4F4D\u7B26\u4E0E\u4E13\u6709\u540D\u8BCD\uFF1B\u4E0D\u8981\u5408\u5E76\u6216\u62C6\u5206\u6761\u76EE\uFF1B\u4E0D\u8981\u628A\u8BD1\u6587\u7FFB\u8BD1\u56DE\u539F\u6587\u3002",
      '\u4F60\u53EA\u80FD\u8F93\u51FA\u4E00\u4E2A JSON \u5BF9\u8C61\uFF0C\u683C\u5F0F\u4E3A {"translations": ["\u8BD1\u65871", "\u8BD1\u65872"]}\uFF0C\u4E0D\u8981\u8F93\u51FA Markdown \u4EE3\u7801\u5757\u6216\u4EFB\u4F55\u989D\u5916\u8BF4\u660E\u3002translations \u6570\u7EC4\u7684\u957F\u5EA6\u5FC5\u987B\u4E0E\u8F93\u5165 texts \u5B8C\u5168\u4E00\u81F4\uFF0C\u987A\u5E8F\u4E00\u4E00\u5BF9\u5E94\u3002'
    ].join("\n");
    const payload = { texts };
    if (context) payload.context = String(context).slice(-600);
    const user = `\u8BF7\u7FFB\u8BD1\u4EE5\u4E0B JSON \u4E2D\u7684 texts\uFF1A
${JSON.stringify(payload)}`;
    return [
      { role: "system", content: system },
      { role: "user", content: user }
    ];
  }
  function cleanPlainSingle(raw) {
    let text = stripCodeFences(raw).trim();
    if (text.length >= 2 && text.startsWith('"') && text.endsWith('"')) {
      try {
        const parsed = JSON.parse(text);
        if (typeof parsed === "string") text = parsed;
      } catch {
        text = text.slice(1, -1);
      }
    }
    return text.trim();
  }
  function parseTranslationsPayload(content, expectedCount) {
    const raw = stripCodeFences(content);
    let parsed;
    let parseOk = false;
    try {
      parsed = JSON.parse(raw);
      parseOk = true;
    } catch {
      const objectStart = raw.indexOf("{");
      const objectEnd = raw.lastIndexOf("}");
      if (objectStart >= 0 && objectEnd > objectStart) {
        try {
          parsed = JSON.parse(raw.slice(objectStart, objectEnd + 1));
          parseOk = true;
        } catch {
          parseOk = false;
        }
      }
      if (!parseOk) {
        const arrayStart = raw.indexOf("[");
        const arrayEnd = raw.lastIndexOf("]");
        if (arrayStart >= 0 && arrayEnd > arrayStart) {
          try {
            parsed = JSON.parse(raw.slice(arrayStart, arrayEnd + 1));
            parseOk = true;
          } catch {
            parseOk = false;
          }
        }
      }
    }
    let list = null;
    if (parseOk) {
      if (Array.isArray(parsed)) list = parsed;
      else if (parsed && Array.isArray(parsed.translations)) list = parsed.translations;
    }
    if (!list) {
      const looksLikeBrokenJson = /^[\[{]/.test(raw);
      if (expectedCount === 1 && !looksLikeBrokenJson) {
        return [cleanPlainSingle(raw)];
      }
      throw new AiError("AI \u8FD4\u56DE\u7684\u7FFB\u8BD1\u683C\u5F0F\u4E0D\u7B26\u5408\u9884\u671F", { code: "bad_format" });
    }
    if (list.length !== expectedCount) {
      throw new AiError(`AI \u8FD4\u56DE\u4E86 ${list.length} \u6761\u8BD1\u6587\uFF0C\u9884\u671F ${expectedCount} \u6761`, { code: "bad_format" });
    }
    return list.map((item) => {
      if (typeof item === "string") return item.trim();
      if (item == null) return "";
      if (typeof item === "object") {
        if (typeof item.translation === "string") return item.translation.trim();
        if (typeof item.text === "string") return item.text.trim();
      }
      return String(item).trim();
    });
  }
  function chunkItems(items, maxItems, maxChars) {
    const chunks = [];
    let current = [];
    let chars = 0;
    for (let i = 0; i < items.length; i += 1) {
      const item = items[i];
      const length = item.text.length;
      if (current.length && (current.length >= maxItems || chars + length > maxChars)) {
        chunks.push(current);
        current = [];
        chars = 0;
      }
      current.push({ index: i, text: item.text });
      chars += length;
    }
    if (current.length) chunks.push(current);
    return chunks;
  }
  async function mapLimit(items, limit, worker) {
    const list = Array.from(items);
    const results = new Array(list.length);
    let nextIndex = 0;
    let firstError = null;
    const run = async () => {
      while (true) {
        if (firstError) return;
        const index = nextIndex;
        nextIndex += 1;
        if (index >= list.length) return;
        try {
          results[index] = await worker(list[index], index);
        } catch (error) {
          if (!firstError) firstError = error;
          return;
        }
      }
    };
    const runners = [];
    for (let i = 0; i < Math.min(Math.max(1, limit), list.length); i += 1) runners.push(run());
    await Promise.all(runners);
    if (firstError) throw firstError;
    return results;
  }
  async function translateSingleDirect(settings, text, options) {
    const s = normalizeSettings(settings);
    const guide = DOMAIN_GUIDES[options.domain] || DOMAIN_GUIDES.text;
    const system = [
      `\u4F60\u662F\u4E13\u4E1A\u7FFB\u8BD1\u3002\u628A\u7528\u6237\u53D1\u6765\u7684\u6587\u672C\u7FFB\u8BD1\u6210${languageLabel(s.targetLang)}\u3002`,
      guide,
      "\u53EA\u8F93\u51FA\u8BD1\u6587\u672C\u8EAB\uFF0C\u4E0D\u8981\u8F93\u51FA\u89E3\u91CA\u3001\u5F15\u53F7\u3001\u524D\u7F00\u3001Markdown \u6216 JSON\u3002"
    ].join("\n");
    const user = options.context ? `\u524D\u6587\u8BED\u5883\uFF08\u4EC5\u4F9B\u53C2\u8003\uFF0C\u4E0D\u8981\u7FFB\u8BD1\uFF09\uFF1A${String(options.context).slice(-400)}

\u5F85\u7FFB\u8BD1\u6587\u672C\uFF1A
${text}` : text;
    const content = await chatCompletion(s, system, user, { ...options, timeoutMs: options.timeoutMs || 3e4 });
    return cleanPlainSingle(content);
  }
  async function translateChunkWithAI(settings, entries, options) {
    const messages = buildTranslationMessages(
      settings,
      entries.map((entry) => entry.text),
      options
    );
    try {
      const content = await chatCompletion(settings, messages[0].content, messages[1].content, {
        ...options,
        timeoutMs: options.timeoutMs || 3e4
      });
      return parseTranslationsPayload(content, entries.length);
    } catch (error) {
      if (!error || error.code !== "bad_format") throw error;
      if (entries.length > 1) {
        const mid = Math.ceil(entries.length / 2);
        const left = await translateChunkWithAI(settings, entries.slice(0, mid), options);
        const right = await translateChunkWithAI(settings, entries.slice(mid), options);
        return [...left, ...right];
      }
      const direct = await translateSingleDirect(settings, entries[0].text, options);
      if (!direct) throw error;
      return [direct];
    }
  }
  async function translateWithAI(settings, texts, options = {}) {
    const entries = texts.map((text, index) => ({ index, text }));
    const chunks = chunkItems(entries, AI_CHUNK_ITEMS, AI_CHUNK_CHARS);
    const concurrency = options.concurrency || 2;
    const chunkResults = await mapLimit(chunks, concurrency, (chunk) => translateChunkWithAI(settings, chunk, options));
    const output = new Array(texts.length);
    chunks.forEach((chunk, chunkIndex) => {
      const translated = chunkResults[chunkIndex];
      chunk.forEach((entry, entryIndex) => {
        output[entry.index] = translated[entryIndex];
      });
    });
    return output;
  }
  function chunkForFree(text, max = FREE_CHUNK_CHARS) {
    const source = String(text == null ? "" : text);
    const chunks = [];
    const length = source.length;
    let i = 0;
    while (i < length) {
      let start = i;
      while (start < length && /\s/.test(source[start])) start += 1;
      if (start >= length) break;
      let end = Math.min(start + max, length);
      if (end < length) {
        const windowText = source.slice(start, end);
        let cut = -1;
        const minCut = Math.floor(max * 0.45);
        for (let k = windowText.length - 1; k >= minCut; k -= 1) {
          const ch = windowText[k];
          if (/[.!?。！？；;,]/.test(ch)) {
            cut = k + 1;
            break;
          }
          if (ch === "\n" || ch === "\r") {
            cut = k;
            break;
          }
        }
        if (cut > 0) {
          end = start + cut;
        } else {
          const space = windowText.lastIndexOf(" ");
          if (space > max * 0.4) end = start + space;
        }
      }
      let afterEnd = end;
      while (afterEnd < length && /\s/.test(source[afterEnd])) afterEnd += 1;
      const chunk = source.slice(start, end).trim();
      if (chunk) chunks.push({ text: chunk, after: source.slice(end, afterEnd) });
      i = afterEnd;
    }
    return chunks;
  }
  function freeErrorMessage(status, data) {
    const detail = String(data && (data.responseDetails || data.responseData && data.responseData.translatedText) || "");
    const combined = `${detail} ${status}`;
    if (status === 429 || /quota|too many|available free translations|limit/i.test(combined)) {
      return {
        message: "\u514D\u8D39\u7FFB\u8BD1\u989D\u5EA6\u5DF2\u7528\u5B8C\u6216\u8BF7\u6C42\u8FC7\u4E8E\u9891\u7E41\uFF0C\u8BF7\u7A0D\u540E\u518D\u8BD5\uFF0C\u6216\u5728\u8BBE\u7F6E\u4E2D\u5207\u6362\u5230 AI \u5F15\u64CE",
        code: "free_quota",
        fatal: false
      };
    }
    if (/invalid language pair|not supported|language/i.test(detail)) {
      return { message: "\u514D\u8D39\u5F15\u64CE\u6682\u4E0D\u652F\u6301\u8BE5\u8BED\u8A00\u7EC4\u5408\uFF0C\u8BF7\u5207\u6362\u8BED\u8A00\u6216\u6539\u7528 AI \u5F15\u64CE", code: "free_language", fatal: false };
    }
    return {
      message: "\u514D\u8D39\u7FFB\u8BD1\u670D\u52A1\u6682\u65F6\u4E0D\u53EF\u7528\uFF0C\u8BF7\u7A0D\u540E\u91CD\u8BD5\uFF0C\u6216\u5728\u8BBE\u7F6E\u4E2D\u5207\u6362\u5230 AI \u5F15\u64CE",
      code: "free_error",
      fatal: false
    };
  }
  async function translateMyMemoryChunk(settings, text, options = {}) {
    const s = normalizeSettings(settings);
    const source = s.sourceLang === "auto" ? "Autodetect" : FREE_LANG_MAP[s.sourceLang] || s.sourceLang;
    const target = FREE_LANG_MAP[s.targetLang] || s.targetLang;
    const params = new URLSearchParams({ q: text, langpair: `${source}|${target}` });
    const url = `https://api.mymemory.translated.net/get?${params.toString()}`;
    let data;
    try {
      const response = await request(url, { method: "GET" }, { timeoutMs: 18e3, signal: options.signal, who: "\u514D\u8D39\u7FFB\u8BD1\u670D\u52A1" });
      data = response.data;
    } catch (error) {
      if (isAbortError(error)) throw error;
      if (error && (error.status === 429 || error.code === "http_429" && error.status !== 401)) {
        const friendly = freeErrorMessage(429, null);
        throw new AiError(friendly.message, { status: 429, code: friendly.code, fatal: false });
      }
      throw error;
    }
    const status = Number(data && data.responseStatus);
    const raw = data && data.responseData ? data.responseData.translatedText : null;
    if (status !== 200 || typeof raw !== "string") {
      const friendly = freeErrorMessage(status || 502, data);
      throw new AiError(friendly.message, { status: status || 502, code: friendly.code, fatal: friendly.fatal });
    }
    const translated = decodeEntities(raw).trim();
    if (!translated || /MYMEMORY WARNING|USED ALL AVAILABLE FREE TRANSLATIONS|QUERY LENGTH LIMIT EXCEEDED|PLEASE SELECT TWO DISTINCT LANGUAGES|INVALID LANGUAGE PAIR/i.test(
      translated
    )) {
      const friendly = freeErrorMessage(429, { responseDetails: translated });
      throw new AiError(friendly.message, { status: 429, code: friendly.code, fatal: false });
    }
    return translated;
  }
  function joinFreeTranslations(translations, chunks, targetLang) {
    if (translations.length === 1) return translations[0];
    const tight = ["zh-CN", "zh-TW", "ja", "th"].includes(targetLang);
    let output = "";
    translations.forEach((translated, index) => {
      output += translated;
      if (index < translations.length - 1) {
        const after = chunks[index].after || "";
        if (after.includes("\n")) output += "\n";
        else if (!tight && after) output += " ";
      }
    });
    return output;
  }
  async function translateGoogleChunk(settings, text, options = {}) {
    const s = normalizeSettings(settings);
    const source = s.sourceLang === "auto" ? "auto" : FREE_LANG_MAP[s.sourceLang] || s.sourceLang;
    const target = FREE_LANG_MAP[s.targetLang] || s.targetLang;
    const params = new URLSearchParams({ client: "gtx", sl: source, tl: target, dt: "t", q: text });
    const url = `https://translate.googleapis.com/translate_a/single?${params.toString()}`;
    let data;
    try {
      const response = await request(url, { method: "GET" }, { timeoutMs: 12e3, signal: options.signal, who: "\u514D\u8D39\u7FFB\u8BD1\u670D\u52A1" });
      data = response.data;
    } catch (error) {
      if (isAbortError(error)) throw error;
      if (error && (error.status === 429 || error.status === 403)) {
        const friendly = freeErrorMessage(429, null);
        throw new AiError(friendly.message, { status: error.status, code: friendly.code, fatal: false });
      }
      if (error && error.status === 400) {
        throw new AiError("\u514D\u8D39\u5F15\u64CE\u6682\u4E0D\u652F\u6301\u8BE5\u8BED\u8A00\u7EC4\u5408\uFF0C\u8BF7\u5207\u6362\u8BED\u8A00\u6216\u6539\u7528 AI \u5F15\u64CE", {
          status: 400,
          code: "free_language",
          fatal: false
        });
      }
      throw error;
    }
    const segments = Array.isArray(data) && Array.isArray(data[0]) ? data[0] : null;
    if (!segments) {
      throw new AiError("\u514D\u8D39\u7FFB\u8BD1\u670D\u52A1\u8FD4\u56DE\u4E86\u65E0\u6CD5\u89E3\u6790\u7684\u5185\u5BB9\uFF0C\u8BF7\u7A0D\u540E\u91CD\u8BD5\uFF0C\u6216\u5728\u8BBE\u7F6E\u4E2D\u5207\u6362\u5230 AI \u5F15\u64CE", {
        status: 502,
        code: "free_error",
        fatal: false
      });
    }
    const translated = decodeEntities(
      segments.map((part) => Array.isArray(part) && typeof part[0] === "string" ? part[0] : "").join("")
    ).trim();
    if (!translated) {
      throw new AiError("\u514D\u8D39\u7FFB\u8BD1\u670D\u52A1\u8FD4\u56DE\u4E86\u7A7A\u7ED3\u679C\uFF0C\u8BF7\u7A0D\u540E\u91CD\u8BD5\uFF0C\u6216\u5728\u8BBE\u7F6E\u4E2D\u5207\u6362\u5230 AI \u5F15\u64CE", {
        status: 502,
        code: "free_error",
        fatal: false
      });
    }
    return translated;
  }
  var FREE_QUOTA_COOLDOWN_MS = 10 * 60 * 1e3;
  var FREE_ERROR_COOLDOWN_MS = 20 * 1e3;
  var FREE_GOOGLE_QUOTA_COOLDOWN_MS = 60 * 1e3;
  var FREE_PROVIDERS = [
    {
      id: "mymemory",
      label: "MyMemory",
      translate: translateMyMemoryChunk,
      quotaCooldownMs: FREE_QUOTA_COOLDOWN_MS,
      errorCooldownMs: FREE_ERROR_COOLDOWN_MS
    },
    {
      id: "google",
      label: "Google",
      translate: translateGoogleChunk,
      quotaCooldownMs: FREE_GOOGLE_QUOTA_COOLDOWN_MS,
      errorCooldownMs: FREE_ERROR_COOLDOWN_MS
    }
  ];
  var freeProviderHealth = /* @__PURE__ */ new Map();
  var lastFreeFailure = null;
  function isFreeProviderReady(provider, now = Date.now()) {
    const entry = freeProviderHealth.get(provider.id);
    return !entry || entry.until <= now;
  }
  function markFreeProviderFailure(provider, error) {
    const code = error && error.code;
    if (code === "free_language") return;
    const ms = code === "free_quota" ? provider.quotaCooldownMs : provider.errorCooldownMs;
    if (!ms) return;
    freeProviderHealth.set(provider.id, { until: Date.now() + ms, error });
  }
  function markFreeProviderSuccess(provider) {
    freeProviderHealth.delete(provider.id);
    lastFreeFailure = null;
  }
  function aggregateFreeError(errors, triedLabels) {
    const last = errors[errors.length - 1];
    const codes = errors.map((error) => error && error.code);
    const details = Array.from(new Set(errors.map((error) => error && error.message || "\u672A\u77E5\u9519\u8BEF"))).join("\uFF1B");
    const message = `\u514D\u8D39\u7FFB\u8BD1\u6682\u4E0D\u53EF\u7528\uFF08\u5DF2\u5C1D\u8BD5 ${triedLabels.join("\u3001")}\uFF09\uFF1A${details}`;
    return new AiError(message, {
      status: last && last.status || 0,
      code: codes.includes("free_quota") ? "free_quota" : last && last.code || "free_error",
      fatal: false
    });
  }
  async function translateFreeChunk(settings, text, options = {}) {
    const now = Date.now();
    const ready = FREE_PROVIDERS.filter((provider) => isFreeProviderReady(provider, now));
    if (!ready.length) {
      if (lastFreeFailure) throw lastFreeFailure;
      const friendly = freeErrorMessage(429, null);
      throw new AiError(friendly.message, { status: 429, code: friendly.code, fatal: false });
    }
    const errors = [];
    const tried = [];
    for (const provider of ready) {
      try {
        const translated = await provider.translate(settings, text, options);
        markFreeProviderSuccess(provider);
        return translated;
      } catch (error) {
        if (isAbortError(error)) throw error;
        markFreeProviderFailure(provider, error);
        errors.push(error);
        tried.push(provider.label);
      }
    }
    const wrapped = aggregateFreeError(errors, tried);
    lastFreeFailure = wrapped;
    throw wrapped;
  }
  async function translateWithFree(settings, text, options = {}) {
    const chunks = chunkForFree(text);
    if (!chunks.length) return "";
    const translatedChunks = [];
    for (let i = 0; i < chunks.length; i += 1) {
      const translated = await translateFreeChunk(settings, chunks[i].text, options);
      translatedChunks.push(translated);
    }
    return joinFreeTranslations(translatedChunks, chunks, settings.targetLang);
  }
  var LOCAL_TRANSLATE_TIMEOUT_MS = 2e4;
  var LOCAL_TRANSLATE_COOLDOWN_MS = 4e3;
  var LOCAL_TRANSLATE_OLD_COOLDOWN_MS = 15e3;
  var LOCAL_TRANSLATE_BATCH_ITEMS = 40;
  var LOCAL_TRANSLATE_BATCH_CHARS = 3600;
  var localTranslateState = { downUntil: 0, lastError: null };
  function failLocalTranslate(error) {
    const status = error && error.status;
    let cooldownMs = LOCAL_TRANSLATE_COOLDOWN_MS;
    let friendly;
    if (status === 404) {
      cooldownMs = LOCAL_TRANSLATE_OLD_COOLDOWN_MS;
      friendly = new AiError("\u672C\u673A\u7FFB\u8BD1\u670D\u52A1\u7248\u672C\u8FC7\u65E7\uFF08\u7F3A\u5C11 /v1/translate\uFF09\uFF0C\u8BF7\u91CD\u542F local-stt\uFF08\u5173\u95ED\u539F\u7A97\u53E3\u540E\u91CD\u65B0\u8FD0\u884C start.bat\uFF09", {
        status: 404,
        code: "local_old",
        fatal: false
      });
    } else if (status === 503) {
      friendly = new AiError("\u672C\u673A\u7FFB\u8BD1\u6A21\u578B\u672A\u52A0\u8F7D\uFF0C\u8BF7\u91CD\u542F local-stt\uFF08start.bat\uFF09\u6216\u68C0\u67E5\u7FFB\u8BD1\u6A21\u578B\u6587\u4EF6", {
        status: 503,
        code: "local_unavailable",
        fatal: false
      });
    } else if (error && (error.code === "network" || error.code === "timeout")) {
      friendly = new AiError("\u672C\u673A\u7FFB\u8BD1\u670D\u52A1\u672A\u542F\u52A8\u6216\u65E0\u6CD5\u8FDE\u63A5\uFF08\u8BF7\u53CC\u51FB local-stt/start.bat \u542F\u52A8\uFF09", {
        status: 0,
        code: "local_unavailable",
        fatal: false
      });
    } else {
      friendly = new AiError(`\u672C\u673A\u7FFB\u8BD1\u5931\u8D25\uFF1A${error && error.message || "\u672A\u77E5\u9519\u8BEF"}`, {
        status: status || 0,
        code: "local_translate",
        fatal: false
      });
    }
    localTranslateState.downUntil = Date.now() + cooldownMs;
    localTranslateState.lastError = friendly;
    return friendly;
  }
  async function translateTextsWithLocal(s, strings, options = {}) {
    if (localTranslateState.downUntil > Date.now()) {
      throw localTranslateState.lastError || new AiError("\u672C\u673A\u7FFB\u8BD1\u670D\u52A1\u6682\u4E0D\u53EF\u7528", { code: "local_unavailable", fatal: false });
    }
    const perString = strings.map((text) => text.trim() ? chunkForFree(text) : []);
    const flatTexts = [];
    perString.forEach((chunks) => chunks.forEach((chunk) => flatTexts.push(chunk.text)));
    if (!flatTexts.length) return strings.map(() => "");
    const translatedFlat = new Array(flatTexts.length).fill("");
    let cursor = 0;
    try {
      while (cursor < flatTexts.length) {
        const batchIndexes = [];
        let chars = 0;
        while (cursor < flatTexts.length && batchIndexes.length < LOCAL_TRANSLATE_BATCH_ITEMS) {
          const length = flatTexts[cursor].length;
          if (batchIndexes.length && chars + length > LOCAL_TRANSLATE_BATCH_CHARS) break;
          batchIndexes.push(cursor);
          chars += length;
          cursor += 1;
        }
        const batchTexts = batchIndexes.map((index) => flatTexts[index]);
        let data;
        try {
          const response = await request(
            LOCAL_TRANSLATE.endpoint,
            {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                texts: batchTexts,
                source: s.sourceLang === "auto" ? "auto" : s.sourceLang,
                target: s.targetLang
              })
            },
            { timeoutMs: LOCAL_TRANSLATE_TIMEOUT_MS, signal: options.signal, who: "\u672C\u673A\u7FFB\u8BD1\u670D\u52A1" }
          );
          data = response.data;
        } catch (error) {
          if (isAbortError(error)) throw error;
          throw failLocalTranslate(error);
        }
        const translations = data && Array.isArray(data.translations) ? data.translations : null;
        if (!translations || translations.length !== batchTexts.length) {
          throw failLocalTranslate(new AiError("\u672C\u673A\u7FFB\u8BD1\u670D\u52A1\u8FD4\u56DE\u683C\u5F0F\u6709\u8BEF", { status: 502, code: "local_bad_response" }));
        }
        batchIndexes.forEach((flatIndex, position) => {
          const value = translations[position];
          translatedFlat[flatIndex] = typeof value === "string" ? value : "";
        });
      }
    } catch (error) {
      if (isAbortError(error)) throw error;
      if (error && error.code && String(error.code).startsWith("local_")) throw error;
      throw failLocalTranslate(error);
    }
    localTranslateState.downUntil = 0;
    localTranslateState.lastError = null;
    const outputs = [];
    let flatPos = 0;
    perString.forEach((chunks) => {
      if (!chunks.length) {
        outputs.push("");
        return;
      }
      const translatedChunks = translatedFlat.slice(flatPos, flatPos + chunks.length);
      flatPos += chunks.length;
      outputs.push(joinFreeTranslations(translatedChunks, chunks, s.targetLang));
    });
    return outputs;
  }
  function combineLocalCloudError(localError, cloudError) {
    const base = cloudError && cloudError.message || "\u7FFB\u8BD1\u670D\u52A1\u6682\u4E0D\u53EF\u7528";
    const local = localError && localError.message || "";
    return new AiError(`${base}\uFF1B${local}\uFF08\u8FD0\u884C local-stt/start.bat \u53EF\u542F\u7528\u672C\u673A\u7FFB\u8BD1\uFF0C\u4E0D\u518D\u53D7\u989D\u5EA6\u9650\u5236\uFF09`, {
      status: cloudError && cloudError.status || 0,
      code: cloudError && cloudError.code || "free_or_local",
      fatal: false
    });
  }
  async function translateTexts(settings, texts, options = {}) {
    if (!Array.isArray(texts)) throw new AiError("\u7FFB\u8BD1\u5185\u5BB9\u683C\u5F0F\u6709\u8BEF", { code: "bad_input" });
    if (!texts.length) return [];
    const s = normalizeSettings(settings);
    const strings = texts.map((text) => String(text == null ? "" : text));
    const optionsSafe = {
      domain: options.domain || "text",
      context: options.context || "",
      signal: options.signal,
      concurrency: options.concurrency
    };
    const finalize = (values) => values.map((translated, index) => {
      const value = typeof translated === "string" ? translated.trim() : "";
      if (value) return value;
      if (optionsSafe.domain === "live") return "";
      return strings[index];
    });
    if (s.engine === "ai") {
      const raw2 = await translateWithAI(s, strings, optionsSafe);
      return finalize(raw2);
    }
    let localError = null;
    try {
      const localResult = await translateTextsWithLocal(s, strings, optionsSafe);
      return finalize(localResult);
    } catch (error) {
      if (isAbortError(error)) throw error;
      localError = error;
    }
    let raw;
    try {
      raw = await mapLimit(
        strings,
        optionsSafe.concurrency || 3,
        (text) => text.trim() ? translateWithFree(s, text, optionsSafe) : ""
      );
    } catch (error) {
      if (isAbortError(error)) throw error;
      throw combineLocalCloudError(localError, error);
    }
    return finalize(raw);
  }
  async function testConnection(settings, options = {}) {
    const s = normalizeSettings(settings);
    const started = Date.now();
    try {
      const result = await translateTexts(s, ["Hello, nice to meet you."], {
        domain: "text",
        signal: options.signal
      });
      return {
        ok: true,
        sample: result[0],
        ms: Date.now() - started,
        engine: s.engine,
        model: s.engine === "ai" ? s.chatModel : "MyMemory"
      };
    } catch (error) {
      return {
        ok: false,
        error: error && error.message ? error.message : "\u8FDE\u63A5\u5931\u8D25",
        code: error && error.code ? error.code : "error",
        ms: Date.now() - started,
        engine: s.engine,
        model: s.engine === "ai" ? s.chatModel : "MyMemory"
      };
    }
  }

  // src/popup/popup.js
  var $ = (id) => document.getElementById(id);
  var VIEWS = ["text", "video", "settings"];
  var POLL_MS = 480;
  function idlePage() {
    return { active: false, total: 0, done: 0, failed: 0, error: "", code: "", translated: 0 };
  }
  function idleStream() {
    return { active: false, site: "generic", label: "", total: 0, done: 0, failed: 0, pending: 0, rows: 0, error: "", code: "" };
  }
  function idleNative() {
    return { active: false, videos: 0, detected: false, segments: 0, startedAt: 0, hint: "", hintCode: "" };
  }
  function idleLive() {
    return { active: false, tabId: null, phase: "", count: 0, error: "", degraded: false, startedAt: 0 };
  }
  function idleContentLive() {
    return { active: false, count: 0, phase: "", error: "" };
  }
  function normalizePageState(raw) {
    const base = idlePage();
    if (!raw || typeof raw !== "object") return base;
    return {
      active: Boolean(raw.active),
      total: Number(raw.total) || 0,
      done: Number(raw.done) || 0,
      failed: Number(raw.failed) || 0,
      error: String(raw.error || ""),
      code: String(raw.code || ""),
      translated: Number(raw.translated) || 0
    };
  }
  function normalizeStreamState(raw) {
    const base = idleStream();
    if (!raw || typeof raw !== "object") return base;
    return {
      active: Boolean(raw.active),
      site: String(raw.site || "generic"),
      label: String(raw.label || ""),
      total: Number(raw.total) || 0,
      done: Number(raw.done) || 0,
      failed: Number(raw.failed) || 0,
      pending: Number(raw.pending) || 0,
      rows: Number(raw.rows) || 0,
      error: String(raw.error || ""),
      code: String(raw.code || "")
    };
  }
  function normalizeNative(raw) {
    const base = idleNative();
    if (!raw || typeof raw !== "object") return base;
    return {
      active: Boolean(raw.active),
      videos: Number(raw.videos) || 0,
      detected: Boolean(raw.detected),
      segments: Number(raw.segments) || 0,
      startedAt: Number(raw.startedAt) || 0,
      hint: String(raw.hint || ""),
      hintCode: String(raw.hintCode || "")
    };
  }
  function normalizeContentLive(raw) {
    const base = idleContentLive();
    if (!raw || typeof raw !== "object") return base;
    return {
      active: Boolean(raw.active),
      count: Number(raw.count) || 0,
      phase: String(raw.phase || ""),
      error: String(raw.error || "")
    };
  }
  function loadVideoMode() {
    try {
      return localStorage.getItem("yimu.videoMode") === "live" ? "live" : "captions";
    } catch {
      return "captions";
    }
  }
  function saveVideoMode(mode) {
    try {
      localStorage.setItem("yimu.videoMode", mode);
    } catch {
    }
  }
  var state = {
    settings: normalizeSettings(null),
    tabId: null,
    tabUrl: "",
    tabTitle: "",
    siteLabel: "\u5F53\u524D\u9875\u9762",
    injectable: false,
    contentReady: false,
    contentError: "",
    contentVersion: "",
    manifestVersion: "",
    contentStale: false,
    ensuring: null,
    view: "",
    videoMode: loadVideoMode(),
    page: idlePage(),
    pageBusy: false,
    stream: idleStream(),
    streamBusy: false,
    native: idleNative(),
    contentLive: idleContentLive(),
    live: idleLive(),
    videoError: "",
    captionBusy: false,
    liveBusy: false,
    toolsNote: null,
    text: { translating: false, seq: 0, last: null, speaking: false, utterance: null, pendingEngine: "free" },
    formInitialized: false,
    formDirty: false,
    formEngine: "free",
    formPreset: "openai",
    test: { seq: 0, running: false },
    pollBusy: false,
    localStt: { ok: false, checked: false },
    localSttCheckedAt: 0
  };
  var toastTimer = null;
  var toastHideTimer = null;
  function showToast(text) {
    const toast = $("toast");
    if (!toast) return;
    clearTimeout(toastTimer);
    clearTimeout(toastHideTimer);
    toast.textContent = text;
    toast.hidden = false;
    requestAnimationFrame(() => toast.classList.add("is-visible"));
    toastTimer = setTimeout(() => {
      toast.classList.remove("is-visible");
      toastHideTimer = setTimeout(() => {
        toast.hidden = true;
      }, 220);
    }, 1900);
  }
  function setIcon(button, symbolId) {
    const use = button && button.querySelector("use");
    if (use) use.setAttribute("href", `#${symbolId}`);
  }
  function engineName(engine) {
    return engine === "ai" ? "AI \u5927\u6A21\u578B" : "\u6781\u901F\u5F15\u64CE";
  }
  function targetLabel() {
    return languageLabel(state.settings.targetLang);
  }
  async function sendBg(message) {
    try {
      const response = await chrome.runtime.sendMessage(message);
      return response || { ok: false, error: "\u6269\u5C55\u540E\u53F0\u6CA1\u6709\u54CD\u5E94\uFF0C\u8BF7\u91CD\u8BD5" };
    } catch (error) {
      const invalidated = /context invalidated/i.test(String(error && error.message || ""));
      return { ok: false, error: invalidated ? "\u6269\u5C55\u5DF2\u66F4\u65B0\uFF0C\u8BF7\u5173\u95ED\u5E76\u91CD\u65B0\u6253\u5F00\u5F39\u7A97" : "\u65E0\u6CD5\u8FDE\u63A5\u6269\u5C55\u540E\u53F0\uFF0C\u8BF7\u91CD\u8BD5" };
    }
  }
  function computeInjectable(url) {
    try {
      const parsed = new URL(url);
      if (!/^https?:$/.test(parsed.protocol)) return false;
      if (/(^|\.)chromewebstore\.google\.com$/i.test(parsed.hostname)) return false;
      if (parsed.hostname === "chrome.google.com" && /\/webstore/i.test(parsed.pathname)) return false;
      if (/\.pdf$/i.test(parsed.pathname)) return false;
      return true;
    } catch {
      return false;
    }
  }
  function siteLabelFromUrl(url) {
    try {
      const parsed = new URL(url);
      if (!/^https?:$/.test(parsed.protocol)) return "\u6D4F\u89C8\u5668\u5185\u7F6E\u9875";
      return parsed.hostname.replace(/^www\./i, "");
    } catch {
      return "\u5F53\u524D\u9875\u9762";
    }
  }
  async function ensureContent(force = false) {
    if (state.contentReady && !force) return true;
    if (!state.injectable) {
      state.contentError = "\u5F53\u524D\u9875\u9762\u4E0D\u652F\u6301\u7FFB\u8BD1\uFF08\u4EC5\u652F\u6301\u666E\u901A http / https \u7F51\u9875\uFF09";
      return false;
    }
    if (state.ensuring) return state.ensuring;
    state.ensuring = (async () => {
      try {
        const res = await sendBg({ type: "ENSURE_CONTENT", tabId: state.tabId });
        if (res && res.ok) {
          state.contentReady = true;
          state.contentError = "";
          await refreshContentVersion();
          return true;
        }
        state.contentError = res && res.error || "\u5F53\u524D\u9875\u9762\u4E0D\u652F\u6301\u7FFB\u8BD1";
        return false;
      } catch {
        state.contentError = "\u5F53\u524D\u9875\u9762\u4E0D\u652F\u6301\u7FFB\u8BD1";
        return false;
      } finally {
        state.ensuring = null;
      }
    })();
    return state.ensuring;
  }
  async function refreshContentVersion() {
    if (!state.contentReady || state.tabId === null) {
      state.contentStale = false;
      renderUpdateBanner();
      return;
    }
    let version = "";
    try {
      const ping = await chrome.tabs.sendMessage(state.tabId, { type: "PING" });
      version = ping && ping.version ? String(ping.version) : "";
    } catch {
      version = "";
    }
    state.contentVersion = version;
    let manifestVersion = "";
    try {
      manifestVersion = chrome.runtime.getManifest().version;
    } catch {
      manifestVersion = "";
    }
    state.manifestVersion = manifestVersion;
    state.contentStale = Boolean(manifestVersion && version !== manifestVersion);
    renderUpdateBanner();
  }
  function renderUpdateBanner() {
    const banner = $("updateBanner");
    if (!banner) return;
    const stale = Boolean(state.contentStale && state.injectable && state.contentReady);
    banner.hidden = !stale;
    if (stale) {
      const text = $("updateBannerText");
      if (text) {
        const current = state.manifestVersion || "\u6700\u65B0\u7248\u672C";
        const pageVersion = state.contentVersion ? `v${state.contentVersion}` : "\u65E7\u7248\u672C";
        text.textContent = `\u6269\u5C55\u5DF2\u66F4\u65B0\u5230 v${current}\uFF0C\u5F53\u524D\u9875\u9762\u4ECD\u8FD0\u884C${pageVersion}\u7684\u9875\u9762\u811A\u672C\uFF0C\u542C\u8BD1\u5B57\u5E55\u4E0E\u7FFB\u8BD1\u53EF\u80FD\u663E\u793A\u4E0D\u5168\u3002\u8BF7\u5237\u65B0\u9875\u9762\u540E\u518D\u4F7F\u7528\u3002`;
      }
    }
  }
  async function sendToTab(message) {
    if (state.tabId === null) return { ok: false, error: "\u6CA1\u6709\u53EF\u7528\u7684\u6807\u7B7E\u9875" };
    if (!state.injectable) return { ok: false, error: state.contentError || "\u5F53\u524D\u9875\u9762\u4E0D\u652F\u6301\u7FFB\u8BD1" };
    if (!state.contentReady) {
      const ok = await ensureContent();
      if (!ok) return { ok: false, error: state.contentError || "\u5F53\u524D\u9875\u9762\u4E0D\u652F\u6301\u7FFB\u8BD1" };
    }
    try {
      const response = await chrome.tabs.sendMessage(state.tabId, message);
      return response || { ok: false, error: "\u9875\u9762\u6CA1\u6709\u54CD\u5E94\uFF0C\u8BF7\u5237\u65B0\u540E\u91CD\u8BD5" };
    } catch (error) {
      const lost = /Receiving end does not exist|Could not establish connection/i.test(
        String(error && error.message || "")
      );
      if (lost) {
        state.contentReady = false;
        const ok = await ensureContent(true);
        if (ok) {
          try {
            const retry = await chrome.tabs.sendMessage(state.tabId, message);
            return retry || { ok: false, error: "\u9875\u9762\u6CA1\u6709\u54CD\u5E94\uFF0C\u8BF7\u5237\u65B0\u540E\u91CD\u8BD5" };
          } catch {
          }
        }
      }
      return { ok: false, error: state.contentError || "\u65E0\u6CD5\u8FDE\u63A5\u5F53\u524D\u9875\u9762\uFF0C\u8BF7\u5237\u65B0\u9875\u9762\u540E\u91CD\u8BD5" };
    }
  }
  function applyVideoState(payload) {
    if (!payload || typeof payload !== "object") return;
    if (payload.native) state.native = normalizeNative(payload.native);
    if (payload.live) state.contentLive = normalizeContentLive(payload.live);
  }
  function isLiveThisTab() {
    return Boolean(state.live.active && state.live.tabId === state.tabId);
  }
  async function refreshPageState() {
    if (!state.contentReady) return;
    const res = await sendToTab({ type: "PAGE_GET_STATE" });
    if (res && res.ok && res.state) {
      state.page = normalizePageState(res.state);
    }
  }
  async function refreshStreamState() {
    if (!state.contentReady) return;
    const res = await sendToTab({ type: "STREAM_GET_STATE" });
    if (res && res.ok && res.state) {
      state.stream = normalizeStreamState(res.state);
    }
  }
  async function refreshVideoState() {
    if (!state.contentReady) return;
    const res = await sendToTab({ type: "GET_VIDEO_STATE" });
    if (res && res.ok && res.state) applyVideoState(res.state);
  }
  async function refreshLiveState() {
    const res = await sendBg({ type: "GET_LIVE_STATE" });
    if (res && res.ok) {
      state.live = res.live && res.live.active ? { ...idleLive(), ...res.live, degraded: Boolean(res.live.degraded) } : idleLive();
      if (isLiveThisTab() && state.videoMode !== "live") {
        state.videoMode = "live";
        saveVideoMode("live");
      }
    }
    updateTabDot();
  }
  function updateTabDot() {
    const dot = $("tabLiveDot");
    if (!dot) return;
    dot.hidden = !(state.native.active || isLiveThisTab() || Boolean(state.live.active));
  }
  function setView(view) {
    if (!VIEWS.includes(view)) return;
    const changed = state.view !== view;
    state.view = view;
    const index = VIEWS.indexOf(view);
    $("tabs").dataset.active = String(index);
    document.querySelectorAll(".tab").forEach((button) => {
      const active = button.dataset.view === view;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-selected", active ? "true" : "false");
    });
    document.querySelectorAll(".view").forEach((section) => {
      const active = section.dataset.view === view;
      section.classList.toggle("is-active", active);
      if (active && changed) section.scrollTop = 0;
    });
    if (view === "settings") {
      if (!state.formInitialized) {
        fillSettingsForm(state.settings);
        state.formInitialized = true;
      }
      updateSettingsFormState();
      refreshLocalStt().then((changed2) => {
        if (changed2) renderVideoChrome();
      });
    } else if (view === "video") {
      renderVideoPrefs();
      renderVideoChrome();
      refreshLocalStt().then((changed2) => {
        if (changed2) renderVideoChrome();
      });
      refreshVideoState().then(() => {
        renderVideoChrome();
        updateTabDot();
      });
      refreshLiveState().then(() => renderVideoChrome());
    } else {
      renderTextTools();
      if (state.contentReady) {
        refreshStreamState().then(() => renderTextTools()).catch(() => void 0);
      }
    }
  }
  function openSettings(section) {
    const firstOpen = state.view !== "settings";
    setView("settings");
    if (section === "stt" || section === "ai") {
      setTimeout(() => {
        const anchor = section === "stt" ? $("sttSection") : $("aiPanel");
        if (anchor && !anchor.hidden) {
          anchor.scrollIntoView({ block: "start", behavior: firstOpen ? "auto" : "smooth" });
        }
      }, 60);
    }
  }
  function renderEngineIndicators() {
    const pill = $("enginePill");
    const ai = state.settings.engine === "ai";
    pill.dataset.engine = ai ? "ai" : "free";
    $("enginePillText").textContent = ai ? "AI \u5F15\u64CE" : "\u6781\u901F\u5F15\u64CE";
    pill.title = ai ? `\u5F53\u524D\uFF1AAI \u5927\u6A21\u578B${state.settings.chatModel ? `\uFF08${state.settings.chatModel}\uFF09` : ""} \xB7 \u70B9\u51FB\u66F4\u6362` : "\u5F53\u524D\uFF1A\u6781\u901F\u7FFB\u8BD1\uFF08\u672C\u673A\u6A21\u578B\u4F18\u5148\u3001\u96F6\u989D\u5EA6\uFF1B\u672C\u673A\u672A\u542F\u52A8\u65F6\u81EA\u52A8\u56DE\u9000 MyMemory / Google \u516C\u5171\u63A5\u53E3\uFF1BAI \u542C\u8BD1\u9700\u53E6\u914D\u8BED\u97F3\u8BC6\u522B\uFF09\xB7 \u70B9\u51FB\u66F4\u6362";
  }
  function fillLanguageSelects() {
    const sourceSel = $("sourceLang");
    const targetSel = $("targetLang");
    sourceSel.replaceChildren(...LANGUAGES.map((lang) => new Option(lang.label, lang.code)));
    targetSel.replaceChildren(...TARGET_LANGUAGES.map((lang) => new Option(lang.label, lang.code)));
  }
  async function loadSettings() {
    try {
      const stored = await chrome.storage.local.get("settings");
      state.settings = normalizeSettings(stored && stored.settings);
    } catch {
      state.settings = normalizeSettings(null);
    }
  }
  async function persistLanguageChange() {
    const sourceLang = $("sourceLang").value;
    const targetLang = $("targetLang").value;
    state.settings = normalizeSettings({ ...state.settings, sourceLang, targetLang });
    try {
      await chrome.storage.local.set({ settings: state.settings });
    } catch {
      showToast("\u8BED\u8A00\u504F\u597D\u4FDD\u5B58\u5931\u8D25");
    }
    if (sourceLang !== "auto" && sourceLang === targetLang) {
      showToast("\u6E90\u8BED\u8A00\u548C\u76EE\u6807\u8BED\u8A00\u76F8\u540C\uFF0C\u8BD1\u6587\u5C06\u4E0E\u539F\u6587\u4E00\u81F4");
    }
    renderTextTools();
    renderVideoChrome();
  }
  function handleSwapLanguages() {
    const oldSource = $("sourceLang").value;
    const oldTarget = $("targetLang").value;
    let newSource = oldTarget;
    let newTarget;
    if (oldSource === "auto") newTarget = oldTarget === "zh-CN" ? "en" : "zh-CN";
    else newTarget = oldSource;
    if (newSource === newTarget) newTarget = newSource === "zh-CN" ? "en" : "zh-CN";
    $("sourceLang").value = newSource;
    $("targetLang").value = newTarget;
    persistLanguageChange();
  }
  function renderCharCount() {
    const input = $("textInput");
    const length = input.value.length;
    $("charCount").textContent = `${length} / 3000`;
    $("clearText").hidden = length === 0;
  }
  function renderTranslateButton() {
    const button = $("translateBtn");
    const empty = $("textInput").value.trim().length === 0;
    button.classList.toggle("is-loading", state.text.translating);
    button.disabled = state.text.translating || empty;
    button.querySelector(".btn-label").textContent = state.text.translating ? "\u7FFB\u8BD1\u4E2D" : "\u7FFB\u8BD1";
  }
  function resetSpeakButton() {
    const button = $("speakResultBtn");
    button.classList.remove("is-active");
    button.title = "\u6717\u8BFB\u8BD1\u6587";
    button.setAttribute("aria-label", "\u6717\u8BFB\u8BD1\u6587");
    setIcon(button, "i-volume");
  }
  function resetCopyButton() {
    const button = $("copyResultBtn");
    button.classList.remove("is-done");
    button.title = "\u590D\u5236\u8BD1\u6587";
    button.setAttribute("aria-label", "\u590D\u5236\u8BD1\u6587");
    setIcon(button, "i-copy");
  }
  function stopTextSpeaking() {
    if (!state.text.speaking && !state.text.utterance) return;
    state.text.speaking = false;
    state.text.utterance = null;
    try {
      window.speechSynthesis.cancel();
    } catch {
    }
    resetSpeakButton();
  }
  function resetTextResult() {
    stopTextSpeaking();
    state.text.seq += 1;
    state.text.translating = false;
    state.text.last = null;
    $("resultCard").hidden = true;
    $("emptyResult").hidden = false;
    $("resultText").replaceChildren();
    $("resultText").classList.remove("is-error");
    $("resultMeta").textContent = "";
    $("copyResultBtn").disabled = true;
    $("speakResultBtn").disabled = true;
    resetCopyButton();
    resetSpeakButton();
    renderTranslateButton();
  }
  function showTextLoading() {
    const engine = state.settings.engine;
    state.text.last = null;
    state.text.pendingEngine = engine;
    $("emptyResult").hidden = true;
    $("resultCard").hidden = false;
    $("resultLang").textContent = targetLabel();
    const resultText = $("resultText");
    resultText.classList.remove("is-error");
    resultText.innerHTML = '<div class="sk-lines" aria-label="\u6B63\u5728\u7FFB\u8BD1"><i></i><i></i><i></i></div>';
    $("resultMeta").textContent = `${engineName(engine)} \u6B63\u5728\u7FFB\u8BD1\u2026`;
    $("copyResultBtn").disabled = true;
    $("speakResultBtn").disabled = true;
    resetCopyButton();
    resetSpeakButton();
  }
  function showTextSuccess(data) {
    const resultText = $("resultText");
    resultText.classList.remove("is-error");
    resultText.textContent = data.translation;
    const metaParts = [engineName(data.engine)];
    if (data.engine === "ai" && data.model) metaParts.push(data.model);
    metaParts.push(`${(data.ms / 1e3).toFixed(2)}s`);
    $("resultMeta").textContent = metaParts.join(" \xB7 ");
    $("copyResultBtn").disabled = false;
    $("speakResultBtn").disabled = !("speechSynthesis" in window);
    resetCopyButton();
    resetSpeakButton();
  }
  function showTextError(error) {
    const engine = state.settings.engine;
    const box = document.createElement("div");
    box.className = "error-box";
    const title = document.createElement("strong");
    title.textContent = "\u7FFB\u8BD1\u6CA1\u6709\u6210\u529F";
    const message = document.createElement("div");
    message.textContent = error && error.message || "\u8BF7\u6C42\u5931\u8D25\uFF0C\u8BF7\u7A0D\u540E\u91CD\u8BD5";
    const tip = document.createElement("small");
    tip.textContent = engine === "ai" ? "\u8BF7\u5230\u300C\u8BBE\u7F6E\u300D\u68C0\u67E5 API Key\u3001Base URL \u4E0E\u6587\u672C\u6A21\u578B\u662F\u5426\u6B63\u786E\u3002" : "\u514D\u8D39\u63A5\u53E3\u53EF\u80FD\u89E6\u53D1\u4E86\u989D\u5EA6\u6216\u9891\u7387\u9650\u5236\uFF0C\u53EF\u5728\u300C\u8BBE\u7F6E\u300D\u4E2D\u5207\u6362\u5230 AI \u5F15\u64CE\u3002";
    box.append(title, message, tip);
    if (engine === "ai") {
      const link = document.createElement("button");
      link.type = "button";
      link.className = "link-btn";
      link.dataset.action = "open-settings";
      link.textContent = "\u6253\u5F00\u5F15\u64CE\u8BBE\u7F6E \u2192";
      box.append(document.createElement("br"), link);
    }
    const resultText = $("resultText");
    resultText.classList.add("is-error");
    resultText.replaceChildren(box);
    $("resultMeta").textContent = "";
    $("copyResultBtn").disabled = true;
    $("speakResultBtn").disabled = true;
    resetCopyButton();
    resetSpeakButton();
  }
  async function handleTranslate() {
    const input = $("textInput");
    const text = input.value.trim();
    if (!text || state.text.translating) return;
    stopTextSpeaking();
    state.text.translating = true;
    const seq = state.text.seq += 1;
    const started = performance.now();
    renderTranslateButton();
    showTextLoading();
    try {
      const res = await sendBg({ type: "TRANSLATE_TEXTS", texts: [text], domain: "text" });
      if (seq !== state.text.seq) return;
      if (!res || !res.ok) throw new Error(res && res.error || "\u7FFB\u8BD1\u5931\u8D25\uFF0C\u8BF7\u7A0D\u540E\u91CD\u8BD5");
      const translation = String(res.translations && res.translations[0] || "").trim();
      if (!translation) throw new Error("\u6CA1\u6709\u83B7\u5F97\u8BD1\u6587\uFF0C\u8BF7\u7A0D\u540E\u91CD\u8BD5");
      const data = {
        source: text,
        translation,
        engine: state.settings.engine,
        model: state.settings.engine === "ai" ? state.settings.chatModel : "",
        lang: state.settings.targetLang,
        ms: Math.max(1, Math.round(performance.now() - started))
      };
      state.text.last = data;
      showTextSuccess(data);
    } catch (error) {
      if (seq !== state.text.seq) return;
      showTextError(error);
    } finally {
      if (seq === state.text.seq) {
        state.text.translating = false;
        renderTranslateButton();
      }
    }
  }
  async function handleCopyResult() {
    const translation = state.text.last && state.text.last.translation;
    if (!translation) return;
    const button = $("copyResultBtn");
    let ok = false;
    try {
      await navigator.clipboard.writeText(translation);
      ok = true;
    } catch {
      ok = false;
    }
    setIcon(button, ok ? "i-check" : "i-close");
    button.classList.toggle("is-done", ok);
    button.title = ok ? "\u5DF2\u590D\u5236" : "\u590D\u5236\u5931\u8D25";
    clearTimeout(handleCopyResult.timer);
    handleCopyResult.timer = setTimeout(resetCopyButton, 1500);
    if (!ok) showToast("\u590D\u5236\u5931\u8D25\uFF0C\u8BF7\u624B\u52A8\u9009\u4E2D\u8BD1\u6587\u590D\u5236");
  }
  function handleSpeakResult() {
    if (!("speechSynthesis" in window)) {
      showToast("\u5F53\u524D\u6D4F\u89C8\u5668\u4E0D\u652F\u6301\u8BED\u97F3\u6717\u8BFB");
      return;
    }
    const button = $("speakResultBtn");
    if (state.text.speaking) {
      stopTextSpeaking();
      return;
    }
    const data = state.text.last;
    if (!data) return;
    const synth = window.speechSynthesis;
    try {
      synth.cancel();
      const utterance = new SpeechSynthesisUtterance(data.translation);
      utterance.lang = data.lang;
      utterance.rate = 1.04;
      utterance.pitch = 1;
      try {
        const voices = synth.getVoices();
        const norm = data.lang.toLowerCase();
        const exact = voices.find((voice) => voice.lang && voice.lang.toLowerCase().replace("_", "-") === norm);
        const prefix = voices.find((voice) => voice.lang && voice.lang.toLowerCase().startsWith(norm.split("-")[0]));
        if (exact || prefix) utterance.voice = exact || prefix;
      } catch {
      }
      const reset = () => {
        if (state.text.utterance !== utterance) return;
        state.text.speaking = false;
        state.text.utterance = null;
        resetSpeakButton();
      };
      utterance.onend = reset;
      utterance.onerror = reset;
      state.text.utterance = utterance;
      state.text.speaking = true;
      setIcon(button, "i-speaker-stop");
      button.classList.add("is-active");
      button.title = "\u505C\u6B62\u6717\u8BFB";
      button.setAttribute("aria-label", "\u505C\u6B62\u6717\u8BFB");
      synth.speak(utterance);
    } catch {
      state.text.speaking = false;
      state.text.utterance = null;
      resetSpeakButton();
      showToast("\u6717\u8BFB\u542F\u52A8\u5931\u8D25");
    }
  }
  function setToolsNote(text, tone = "error") {
    state.toolsNote = text ? { text, tone } : null;
    renderToolsNote();
  }
  function renderToolsNote() {
    const note = $("toolsNote");
    if (!state.toolsNote) {
      note.hidden = true;
      note.textContent = "";
      return;
    }
    note.hidden = false;
    note.className = `tools-note${state.toolsNote.tone === "info" ? " is-info" : ""}`;
    note.textContent = state.toolsNote.text;
  }
  function renderTextTools() {
    const settings = state.settings;
    const selCard = $("selectionCard");
    const selToggle = $("selectionToggle");
    const selSub = $("selectionSub");
    selToggle.classList.toggle("is-on", settings.selectionEnabled);
    selToggle.setAttribute("aria-checked", settings.selectionEnabled ? "true" : "false");
    selToggle.disabled = !state.contentReady;
    selCard.classList.toggle("is-disabled", !state.contentReady);
    if (!state.contentReady) selSub.textContent = state.ensuring ? "\u6B63\u5728\u8FDE\u63A5\u5F53\u524D\u9875\u9762\u2026" : state.contentError || "\u5F53\u524D\u9875\u9762\u4E0D\u53EF\u7528";
    else selSub.textContent = settings.selectionEnabled ? "\u9009\u4E2D\u6587\u5B57\uFF0C\u6C14\u6CE1\u4E00\u70B9\u5373\u8BD1" : "\u5212\u8BCD\u7FFB\u8BD1\u5DF2\u5173\u95ED";
    const card = $("pageCard");
    const sub = $("pageCardSub");
    const action = $("pageToggle");
    const progress = $("pageProgress");
    const bar = $("pageProgressBar");
    const page = state.page;
    card.classList.remove("is-active", "has-error", "is-disabled");
    let subText = `\u4E00\u952E\u8BD1\u6210${targetLabel()}`;
    let icon = "i-play";
    let actionLabel = "\u7FFB\u8BD1\u5F53\u524D\u9875\u9762";
    let actionDisabled = false;
    let showProgress = false;
    let progressPct = 0;
    if (!state.contentReady) {
      card.classList.add("is-disabled");
      actionDisabled = true;
      subText = state.ensuring ? "\u6B63\u5728\u8FDE\u63A5\u5F53\u524D\u9875\u9762\u2026" : state.contentError || "\u5F53\u524D\u9875\u9762\u4E0D\u652F\u6301\u6574\u9875\u7FFB\u8BD1";
    } else if (state.pageBusy) {
      card.classList.add("is-active");
      actionDisabled = true;
      icon = "i-wave";
      actionLabel = "\u6B63\u5728\u5904\u7406";
      showProgress = true;
      progressPct = 8;
      subText = page.active ? "\u6B63\u5728\u8FD8\u539F\u539F\u6587\u2026" : "\u6B63\u5728\u626B\u63CF\u9875\u9762\u6B63\u6587\u2026";
    } else if (page.active) {
      card.classList.add("is-active");
      icon = "i-stop";
      actionLabel = "\u663E\u793A\u539F\u6587\u5E76\u505C\u6B62\u6574\u9875\u7FFB\u8BD1";
      showProgress = true;
      const pct = page.total > 0 ? Math.round(page.done / page.total * 100) : 6;
      if (page.error) {
        card.classList.add("has-error");
        progressPct = page.total > 0 ? pct : 100;
        subText = `\u7FFB\u8BD1\u4E2D\u65AD\uFF1A${page.error}`;
        actionLabel = "\u663E\u793A\u539F\u6587\uFF08\u4FEE\u590D\u540E\u53EF\u518D\u6B21\u70B9\u51FB\u7FFB\u8BD1\uFF09";
      } else if (page.total === 0) {
        progressPct = 8;
        subText = "\u6B63\u5728\u626B\u63CF\u9875\u9762\u6B63\u6587\u2026";
      } else if (page.done < page.total) {
        progressPct = Math.max(5, pct);
        subText = `\u7FFB\u8BD1\u4E2D ${page.done} / ${page.total} \u6BB5\u2026`;
      } else {
        progressPct = 100;
        const extra = page.failed > 0 ? `\uFF0C${page.failed} \u6BB5\u672A\u8BD1` : "";
        subText = `\u5DF2\u7FFB\u8BD1 ${page.translated || page.done} \u6BB5${extra}`;
      }
    }
    sub.textContent = subText;
    action.disabled = actionDisabled;
    action.title = actionLabel;
    action.setAttribute("aria-label", actionLabel);
    setIcon(action, icon);
    progress.hidden = !showProgress;
    bar.style.width = `${Math.min(100, Math.max(0, progressPct))}%`;
    const streamCard = $("streamCard");
    const streamSub = $("streamCardSub");
    const streamAction = $("streamToggle");
    const stream = state.stream;
    streamCard.classList.remove("is-active", "has-error", "is-disabled");
    let streamText = "\u76F4\u64AD\u804A\u5929\u3001\u5F39\u5E55\u51FA\u73B0\u5373\u8BD1\uFF0C\u8986\u76D6\u539F\u6587";
    let streamIcon = "i-play";
    let streamLabel = "\u5F00\u542F\u5B9E\u65F6\u8DDF\u8BD1";
    let streamDisabled = false;
    if (!state.contentReady) {
      streamCard.classList.add("is-disabled");
      streamDisabled = true;
      streamText = state.ensuring ? "\u6B63\u5728\u8FDE\u63A5\u5F53\u524D\u9875\u9762\u2026" : state.contentError || "\u5F53\u524D\u9875\u9762\u4E0D\u652F\u6301\u5B9E\u65F6\u8DDF\u8BD1";
    } else if (state.streamBusy) {
      streamCard.classList.add("is-active");
      streamDisabled = true;
      streamIcon = "i-wave";
      streamLabel = "\u6B63\u5728\u5904\u7406";
      streamText = stream.active ? "\u6B63\u5728\u6062\u590D\u539F\u6587\u2026" : "\u6B63\u5728\u5F00\u542F\u5B9E\u65F6\u8DDF\u8BD1\u2026";
    } else if (stream.active) {
      streamCard.classList.add("is-active");
      streamIcon = "i-stop";
      streamLabel = "\u505C\u6B62\u5B9E\u65F6\u8DDF\u8BD1\u5E76\u6062\u590D\u539F\u6587";
      if (stream.error) {
        streamCard.classList.add("has-error");
        streamText = `\u5B9E\u65F6\u8DDF\u8BD1\u5DF2\u6682\u505C\uFF1A${stream.error}`;
        streamLabel = "\u6062\u590D\u539F\u6587\u5E76\u505C\u6B62";
      } else if (stream.done > 0) {
        const queue = stream.pending > 0 ? ` \xB7 \u961F\u5217 ${stream.pending}` : "";
        streamText = `${stream.label || "\u5B9E\u65F6\u8DDF\u8BD1"} \xB7 \u5DF2\u8BD1 ${stream.done} \u6761${queue}`;
      } else if (stream.pending > 0 || stream.total > 0) {
        streamText = `\u6B63\u5728\u7FFB\u8BD1 ${stream.pending || stream.total} \u6761\u2026`;
      } else if (stream.site === "twitch" || stream.site === "youtube") {
        streamText = `${stream.label} \xB7 \u7B49\u5F85\u804A\u5929\u6D88\u606F\u51FA\u73B0\u2026`;
      } else {
        streamText = "\u5DF2\u5F00\u542F \xB7 \u65B0\u51FA\u73B0\u7684\u6587\u5B57\u4F1A\u81EA\u52A8\u7FFB\u8BD1\u5E76\u8986\u76D6\u539F\u6587";
      }
    } else {
      let host = "";
      try {
        host = new URL(state.tabUrl || "").hostname;
      } catch {
        host = "";
      }
      if (/(^|\.)twitch\.tv$/i.test(host)) streamText = "Twitch \u804A\u5929\u8FB9\u51FA\u73B0\u8FB9\u8BD1\uFF0C\u8986\u76D6\u539F\u6587";
      else if (/(^|\.)youtube\.com$/i.test(host)) streamText = "YouTube \u76F4\u64AD\u804A\u5929\u8FB9\u51FA\u73B0\u8FB9\u8BD1\uFF0C\u8986\u76D6\u539F\u6587";
    }
    streamSub.textContent = streamText;
    streamAction.disabled = streamDisabled;
    streamAction.title = streamLabel;
    streamAction.setAttribute("aria-label", streamLabel);
    setIcon(streamAction, streamIcon);
    renderToolsNote();
  }
  async function toggleSelectionSetting() {
    if (!state.contentReady) return;
    state.settings = normalizeSettings({
      ...state.settings,
      selectionEnabled: !state.settings.selectionEnabled
    });
    try {
      await chrome.storage.local.set({ settings: state.settings });
    } catch {
      showToast("\u8BBE\u7F6E\u4FDD\u5B58\u5931\u8D25");
    }
    renderTextTools();
  }
  async function togglePageTranslation() {
    if (state.pageBusy) return;
    if (!state.contentReady) {
      const ok = await ensureContent();
      renderTextTools();
      if (!ok) return;
    }
    if (state.page.active) {
      state.pageBusy = true;
      state.toolsNote = null;
      renderTextTools();
      const res2 = await sendToTab({ type: "PAGE_TRANSLATE_STOP" });
      state.pageBusy = false;
      if (res2 && res2.ok && res2.state) {
        state.page = normalizePageState(res2.state);
        if (!state.contentReady) state.page = idlePage();
      } else {
        state.pageBusy = false;
        setToolsNote(res2 && res2.error || "\u8FD8\u539F\u539F\u6587\u5931\u8D25\uFF0C\u8BF7\u5237\u65B0\u9875\u9762\u540E\u91CD\u8BD5");
      }
      renderTextTools();
      return;
    }
    state.pageBusy = true;
    state.toolsNote = null;
    renderTextTools();
    const res = await sendToTab({ type: "PAGE_TRANSLATE_START" });
    state.pageBusy = false;
    if (res && res.ok && res.state) {
      state.page = normalizePageState(res.state);
      if (res.state.empty) {
        state.page.active = false;
        setToolsNote("\u8FD9\u4E2A\u9875\u9762\u6CA1\u6709\u627E\u5230\u53EF\u7FFB\u8BD1\u7684\u6B63\u6587\u5185\u5BB9\u3002", "info");
      } else if (state.page.error) {
        setToolsNote(state.page.error);
      }
    } else {
      state.page = idlePage();
      setToolsNote(res && res.error || "\u6574\u9875\u7FFB\u8BD1\u5F00\u542F\u5931\u8D25\uFF0C\u8BF7\u7A0D\u540E\u91CD\u8BD5");
    }
    renderTextTools();
  }
  async function toggleStreamTranslation() {
    if (state.streamBusy) return;
    if (!state.contentReady) {
      const ok = await ensureContent();
      renderTextTools();
      if (!ok) return;
    }
    if (state.stream.active) {
      state.streamBusy = true;
      state.toolsNote = null;
      renderTextTools();
      const res2 = await sendToTab({ type: "STREAM_TRANSLATE_STOP" });
      state.streamBusy = false;
      if (res2 && res2.ok && res2.state) {
        state.stream = normalizeStreamState(res2.state);
        if (!state.contentReady) state.stream = idleStream();
      } else {
        setToolsNote(res2 && res2.error || "\u6062\u590D\u539F\u6587\u5931\u8D25\uFF0C\u8BF7\u5237\u65B0\u9875\u9762\u540E\u91CD\u8BD5");
      }
      renderTextTools();
      return;
    }
    state.streamBusy = true;
    state.toolsNote = null;
    renderTextTools();
    const res = await sendToTab({ type: "STREAM_TRANSLATE_START" });
    state.streamBusy = false;
    if (res && res.ok && res.state) {
      state.stream = normalizeStreamState(res.state);
      if (state.stream.error) setToolsNote(state.stream.error);
      else if (state.stream.site === "generic" && state.stream.total === 0) {
        setToolsNote("\u5B9E\u65F6\u8DDF\u8BD1\u5DF2\u5F00\u542F\uFF1A\u9875\u9762\u65B0\u51FA\u73B0\u7684\u6587\u5B57\u4F1A\u81EA\u52A8\u7FFB\u8BD1\u5E76\u8986\u76D6\u539F\u6587\u3002", "info");
      }
    } else {
      setToolsNote(res && res.error || "\u5B9E\u65F6\u8DDF\u8BD1\u5F00\u542F\u5931\u8D25\uFF0C\u8BF7\u7A0D\u540E\u91CD\u8BD5");
    }
    renderTextTools();
  }
  function renderVideoPrefs() {
    const settings = state.settings;
    const bilingual = $("prefBilingual");
    bilingual.classList.toggle("is-on", settings.bilingual);
    bilingual.setAttribute("aria-checked", settings.bilingual ? "true" : "false");
    document.querySelectorAll("#sizeSeg button").forEach((button) => {
      button.setAttribute("aria-pressed", button.dataset.size === settings.subtitleSize ? "true" : "false");
    });
    document.querySelectorAll("#themeSeg button").forEach((button) => {
      button.setAttribute("aria-pressed", button.dataset.theme === settings.subtitleTheme ? "true" : "false");
    });
  }
  async function persistSubtitlePrefs(patch) {
    state.settings = normalizeSettings({ ...state.settings, ...patch });
    try {
      await chrome.storage.local.set({ settings: state.settings });
    } catch {
      showToast("\u5B57\u5E55\u504F\u597D\u4FDD\u5B58\u5931\u8D25");
    }
    renderVideoPrefs();
  }
  function renderVideoChrome() {
    const mode = state.videoMode;
    const liveThis = isLiveThisTab();
    const activeThis = state.native.active || liveThis;
    const stt = getSttConfig(state.settings);
    const sttOk = stt.ok;
    const busy = state.captionBusy || state.liveBusy;
    $("siteChip").textContent = state.siteLabel || "\u5F53\u524D\u9875\u9762";
    const localOk = Boolean(state.localStt && state.localStt.ok);
    const sttReady = sttOk || localOk;
    const lockModes = activeThis || busy;
    $("modeGrid").classList.toggle("is-locked", activeThis);
    document.querySelectorAll(".mode-card").forEach((card) => {
      const selected = card.dataset.mode === mode;
      const isLive = card.dataset.mode === "live";
      card.classList.toggle("is-selected", selected);
      card.classList.toggle("is-needs-setup", isLive && !sttReady);
      card.setAttribute("aria-checked", selected ? "true" : "false");
      card.disabled = lockModes;
      let hint = "";
      if (activeThis) hint = "\u8BF7\u5148\u505C\u6B62\u5F53\u524D\u5B57\u5E55\uFF0C\u518D\u5207\u6362\u6A21\u5F0F";
      else if (isLive && !sttReady) hint = "AI \u542C\u8BD1\u9700\u8981\u5148\u914D\u7F6E\u8BED\u97F3\u8BC6\u522B\uFF08STT\uFF09\uFF0C\u6216\u542F\u52A8\u672C\u5730\u6A21\u578B local-stt";
      card.title = hint;
    });
    const liveSub = $("liveModeSub");
    if (liveSub) {
      liveSub.innerHTML = sttReady ? localOk && !sttOk ? "\u672C\u5730\u6A21\u578B\u5DF2\u5C31\u7EEA<br />\u70B9\u5F00\u5373\u53EF\u542C\u8BD1" : "\u6355\u83B7\u6807\u7B7E\u9875\u58F0\u97F3<br />\u8FB9\u8BF4\u8FB9\u8BD1" : "\u9700\u5148\u914D\u7F6E\u8BED\u97F3\u8BC6\u522B<br />\u624D\u80FD\u5F00\u542F\u542C\u8BD1";
    }
    $("sttBanner").hidden = !(mode === "live" && !sttReady && !liveThis);
    const button = $("captionBtn");
    const label = $("captionBtnText");
    let btnText = "";
    let icon = "i-cc";
    let isStop = false;
    let isLoading = false;
    let disabled = false;
    if (mode === "captions") {
      if (state.captionBusy) {
        isLoading = true;
        icon = "i-wave";
        btnText = state.native.active ? "\u6B63\u5728\u505C\u6B62\u5B9E\u65F6\u5B57\u5E55\u2026" : "\u6B63\u5728\u5F00\u542F\u5B9E\u65F6\u5B57\u5E55\u2026";
        disabled = true;
      } else if (state.native.active) {
        isStop = true;
        icon = "i-stop";
        btnText = "\u505C\u6B62\u5B9E\u65F6\u5B57\u5E55";
      } else {
        icon = "i-cc";
        btnText = "\u5F00\u542F\u5B9E\u65F6\u5B57\u5E55";
        disabled = !state.contentReady;
      }
    } else {
      if (state.liveBusy) {
        isLoading = true;
        icon = "i-wave";
        btnText = liveThis ? "\u6B63\u5728\u505C\u6B62 AI \u542C\u8BD1\u2026" : "\u6B63\u5728\u5F00\u542F AI \u542C\u8BD1\u2026";
        disabled = true;
      } else if (liveThis) {
        isStop = true;
        icon = "i-stop";
        btnText = "\u505C\u6B62 AI \u542C\u8BD1";
      } else {
        icon = "i-wave";
        btnText = "\u5F00\u542F AI \u542C\u8BD1";
        disabled = !sttReady || !state.contentReady;
      }
    }
    button.classList.toggle("is-stop", isStop);
    button.classList.toggle("is-loading", isLoading);
    button.disabled = disabled;
    label.textContent = btnText;
    setIcon($("captionBtnIcon"), icon);
    button.title = "";
    if (mode === "live" && !sttReady && !liveThis) {
      button.title = `\u8BED\u97F3\u8BC6\u522B\u5C1A\u672A\u914D\u7F6E\uFF1A\u7F3A\u5C11${stt.missing.join("\u3001")}\uFF1B\u4E5F\u53EF\u542F\u52A8\u672C\u5730\u6A21\u578B\u514D Key \u4F7F\u7528`;
    }
    const bar = $("sessionBar");
    bar.hidden = !activeThis;
    bar.classList.remove("is-warn", "is-error");
    if (activeThis) {
      const title = $("sessionTitle");
      const desc = $("sessionDesc");
      if (mode === "captions" && state.native.active) {
        const native = state.native;
        title.textContent = "\u5B57\u5E55\u7FFB\u8BD1\u8FDB\u884C\u4E2D";
        if (native.segments > 0) {
          desc.textContent = `\u5DF2\u7FFB\u8BD1 ${native.segments} \u6761\u5B57\u5E55 \xB7 \u81EA\u52A8\u8DDF\u968F\u89C6\u9891\u66F4\u65B0`;
        } else if (native.hint && native.startedAt && Date.now() - native.startedAt > 1200) {
          desc.textContent = native.hint;
          bar.classList.add("is-warn");
        } else if (native.startedAt && Date.now() - native.startedAt > 5200) {
          desc.textContent = "\u8FD8\u6CA1\u7B49\u5230\u5B57\u5E55\uFF1A\u786E\u8BA4\u64AD\u653E\u5668\u5DF2\u6253\u5F00 CC\uFF0C\u6216\u6539\u7528 AI \u542C\u8BD1";
          bar.classList.add("is-warn");
        } else {
          desc.textContent = "\u6B63\u5728\u7B49\u5F85\u89C6\u9891\u5B57\u5E55\u51FA\u73B0\u2026";
        }
      } else if (liveThis) {
        const count = Number(state.live.count) || 0;
        const phase = state.live.phase || "";
        const error = state.live.error || "";
        const degraded = Boolean(state.live.degraded);
        const updatedAt = Number(state.live.updatedAt) || 0;
        const stale = updatedAt > 0 && count > 0 && Date.now() - updatedAt > 12e3;
        if (count > 0) title.textContent = `\u5B9E\u65F6\u542C\u8BD1\u4E2D \xB7 \u5DF2\u751F\u6210 ${count} \u6761`;
        else if (phase === "processing") title.textContent = "\u6B63\u5728\u8BC6\u522B\u8FD9\u4E00\u6BB5\u8BED\u97F3\u2026";
        else if (phase === "starting") title.textContent = "\u6B63\u5728\u5F00\u542F AI \u542C\u8BD1\u2026";
        else title.textContent = "\u6B63\u5728\u8046\u542C\u6807\u7B7E\u9875\u58F0\u97F3\u2026";
        if (error) {
          desc.textContent = error;
          bar.classList.add("is-warn");
        } else if (stale) {
          desc.textContent = "\u5B57\u5E55\u5DF2\u8D85\u8FC7 12 \u79D2\u6CA1\u6709\u66F4\u65B0\uFF1A\u53EF\u70B9\u300C\u505C\u6B62 AI \u542C\u8BD1\u300D\u540E\u91CD\u65B0\u5F00\u542F\uFF0C\u6216\u5237\u65B0\u9875\u9762\u540E\u518D\u8BD5";
          bar.classList.add("is-warn");
        } else if (degraded && count > 0) {
          desc.textContent = "\u7FFB\u8BD1\u670D\u52A1\u6682\u65F6\u4E0D\u53EF\u7528\uFF0C\u6B63\u5728\u663E\u793A\u539F\u6587\uFF08\u6062\u590D\u540E\u81EA\u52A8\u7EE7\u7EED\u7FFB\u8BD1\uFF09";
          bar.classList.add("is-warn");
        } else if (count > 0) {
          desc.textContent = phase === "processing" ? "\u4E0B\u4E00\u53E5\u5B57\u5E55\u8BC6\u522B\u4E0E\u7FFB\u8BD1\u4E2D\u2026" : "\u53EF\u5207\u5230\u5176\u4ED6\u9875\u7B7E\uFF0C\u5B57\u5E55\u4F1A\u7EE7\u7EED\u663E\u793A\u5728\u89C6\u9891\u4E0B\u65B9";
        } else if (phase === "processing") {
          desc.textContent = "\u8BC6\u522B\u4E0E\u7FFB\u8BD1\u5B8C\u6210\u540E\uFF0C\u5B57\u5E55\u4F1A\u76F4\u63A5\u51FA\u73B0\u5728\u89C6\u9891\u4E0B\u65B9";
        } else {
          desc.textContent = "\u6B63\u5728\u76D1\u542C\u5BF9\u767D\u4E0E\u65C1\u767D\uFF0C\u6709\u58F0\u97F3\u540E\u7EA6 4\u20136 \u79D2\u5185\u51FA\u5B57\u5E55";
        }
      }
    }
    let note = "";
    let tone = "error";
    if (state.videoError) {
      note = state.videoError;
    } else if (mode === "live" && !sttReady && !liveThis) {
      note = "";
    } else if (!state.contentReady && state.ensuring) {
      note = "";
    } else if (!state.contentReady) {
      note = state.contentError || "\u5F53\u524D\u9875\u9762\u4E0D\u652F\u6301\u5B9E\u65F6\u5B57\u5E55\uFF0C\u8BF7\u6253\u5F00\u89C6\u9891\u7F51\u9875\u540E\u518D\u8BD5\u3002";
      tone = "info";
    } else if (mode === "live" && !activeThis && state.contentLive.error) {
      note = `\u4E0A\u6B21\u542C\u8BD1\u5DF2\u4E2D\u65AD\uFF1A${state.contentLive.error}`;
    } else if (mode === "live" && !liveThis && state.live.active) {
      note = "\u53E6\u4E00\u4E2A\u6807\u7B7E\u9875\u6B63\u5728\u8FDB\u884C AI \u542C\u8BD1\uFF1B\u5728\u8FD9\u91CC\u5F00\u542F\u4F1A\u5207\u6362\u5230\u5F53\u524D\u6807\u7B7E\u9875\u3002";
      tone = "info";
    }
    const message = $("videoMessage");
    message.hidden = !note;
    message.className = `video-message${tone === "info" ? " is-info" : ""}`;
    message.textContent = note;
    updateTabDot();
  }
  async function handleCaptionClick() {
    const mode = state.videoMode;
    if (mode === "captions") {
      if (state.captionBusy) return;
      state.videoError = "";
      if (state.native.active) {
        state.captionBusy = true;
        renderVideoChrome();
        const res = await sendToTab({ type: "CAPTIONS_STOP" });
        state.captionBusy = false;
        if (res && res.ok && res.state) applyVideoState(res.state);
        else state.videoError = res && res.error || "\u505C\u6B62\u5B57\u5E55\u5931\u8D25\uFF0C\u8BF7\u5237\u65B0\u9875\u9762\u540E\u91CD\u8BD5";
      } else {
        if (!state.contentReady) {
          const ok = await ensureContent();
          if (!ok) {
            state.videoError = state.contentError || "\u5F53\u524D\u9875\u9762\u4E0D\u652F\u6301\u5B9E\u65F6\u5B57\u5E55";
            renderVideoChrome();
            return;
          }
        }
        state.captionBusy = true;
        renderVideoChrome();
        const res = await sendToTab({ type: "CAPTIONS_START" });
        state.captionBusy = false;
        if (res && res.state) applyVideoState(res.state);
        if (res && res.ok) {
          showToast(res.videos ? `\u68C0\u6D4B\u5230 ${res.videos} \u4E2A\u89C6\u9891\uFF0C\u5F00\u59CB\u751F\u6210\u5B57\u5E55` : "\u5DF2\u5F00\u542F\u5B9E\u65F6\u5B57\u5E55");
        } else {
          state.videoError = res && res.error || "\u5F00\u542F\u5931\u8D25\uFF0C\u8BF7\u7A0D\u540E\u91CD\u8BD5";
        }
      }
      renderVideoChrome();
      return;
    }
    if (state.liveBusy) return;
    state.videoError = "";
    if (isLiveThisTab()) {
      state.liveBusy = true;
      renderVideoChrome();
      const res = await sendBg({ type: "STOP_LIVE" });
      state.liveBusy = false;
      if (!res || !res.ok) state.videoError = res && res.error || "\u505C\u6B62\u542C\u8BD1\u5931\u8D25\uFF0C\u8BF7\u91CD\u8BD5";
      await refreshLiveState();
      await refreshVideoState();
      renderVideoChrome();
      return;
    }
    const stt = getSttConfig(state.settings);
    const localReady = Boolean(state.localStt && state.localStt.ok);
    if (!stt.ok && !localReady) {
      openSettings("stt");
      return;
    }
    if (!state.contentReady) {
      const ok = await ensureContent();
      if (!ok) {
        state.videoError = state.contentError || "\u5F53\u524D\u9875\u9762\u4E0D\u652F\u6301\u5B9E\u65F6\u5B57\u5E55";
        renderVideoChrome();
        return;
      }
    }
    state.liveBusy = true;
    renderVideoChrome();
    try {
      const res = await sendBg({ type: "START_LIVE", tabId: state.tabId });
      if (!res || !res.ok) {
        const raw = res && res.error || "\u5F00\u542F AI \u542C\u8BD1\u5931\u8D25";
        throw new Error(
          /invoked|activeTab|permission/i.test(raw) ? "\u6D4F\u89C8\u5668\u6CA1\u6709\u6388\u4E88\u5F53\u524D\u6807\u7B7E\u9875\u7684\u97F3\u9891\u6355\u83B7\u6743\u9650\uFF0C\u8BF7\u70B9\u51FB\u5DE5\u5177\u680F\u7684\u8BD1\u5E55\u56FE\u6807\uFF08\u6216\u6309 Alt+Shift+Y\uFF09\u91CD\u65B0\u5F00\u542F" : raw
        );
      }
      state.videoMode = "live";
      saveVideoMode("live");
      await refreshLiveState();
      await refreshVideoState();
      if (isLiveThisTab()) showToast("AI \u542C\u8BD1\u5DF2\u5F00\u542F\uFF0C\u5B57\u5E55\u4F1A\u663E\u793A\u5728\u89C6\u9891\u4E0B\u65B9");
    } catch (error) {
      state.videoError = error && error.message || "\u5F00\u542F AI \u542C\u8BD1\u5931\u8D25";
      await refreshLiveState();
      await refreshVideoState();
    }
    state.liveBusy = false;
    renderVideoChrome();
  }
  function detectPreset(baseUrl) {
    const normalized = normalizeBaseUrl(baseUrl);
    const match = PROVIDERS.find((provider) => provider.id !== "custom" && provider.baseUrl === normalized);
    return match ? match.id : "custom";
  }
  function hideTestResult() {
    const box = $("testResult");
    box.hidden = true;
    box.replaceChildren();
  }
  function setTestResult(kind, title, detail) {
    const box = $("testResult");
    box.className = `test-result${kind === "error" ? " is-error" : ""}`;
    const strong = document.createElement("strong");
    strong.textContent = title;
    const span = document.createElement("span");
    span.textContent = detail || "";
    box.replaceChildren(strong, span);
    box.hidden = false;
  }
  function setKeyVisibility(visible) {
    $("aiApiKey").type = visible ? "text" : "password";
    $("aiKeyToggle").textContent = visible ? "\u9690\u85CF" : "\u663E\u793A";
    $("aiKeyToggle").setAttribute("aria-label", visible ? "\u9690\u85CF API Key" : "\u663E\u793A API Key");
    $("sttApiKey").type = visible ? "text" : "password";
    $("sttKeyToggle").textContent = visible ? "\u9690\u85CF" : "\u663E\u793A";
    $("sttKeyToggle").setAttribute("aria-label", visible ? "\u9690\u85CF\u8BED\u97F3\u8BC6\u522B API Key" : "\u663E\u793A\u8BED\u97F3\u8BC6\u522B API Key");
  }
  function readSettingsForm() {
    return normalizeSettings({
      ...state.settings,
      engine: state.formEngine,
      baseUrl: $("aiBaseUrl").value,
      apiKey: $("aiApiKey").value,
      chatModel: $("aiChatModel").value,
      sttBaseUrl: $("sttBaseUrl").value,
      sttApiKey: $("sttApiKey").value,
      sttModel: $("sttModel").value
    });
  }
  function fillSettingsForm(settings) {
    state.formEngine = settings.engine;
    $("aiBaseUrl").value = settings.baseUrl;
    $("aiApiKey").value = settings.apiKey;
    $("aiChatModel").value = settings.chatModel;
    $("sttBaseUrl").value = settings.sttBaseUrl;
    $("sttApiKey").value = settings.sttApiKey;
    $("sttModel").value = settings.sttModel;
    state.formPreset = detectPreset(settings.baseUrl);
    setKeyVisibility(false);
    state.formDirty = false;
    hideTestResult();
    updateSettingsFormState();
  }
  function updateSettingsFormState() {
    const engine = state.formEngine;
    [$("engineFree"), $("engineAi")].forEach((card) => {
      const selected = card.dataset.engine === engine;
      card.classList.toggle("is-selected", selected);
      card.setAttribute("aria-pressed", selected ? "true" : "false");
    });
    $("freeNote").hidden = engine !== "free";
    $("aiPanel").hidden = engine !== "ai";
    document.querySelectorAll("#presetRow .preset-chip").forEach((chip) => {
      chip.classList.toggle("is-active", chip.dataset.preset === state.formPreset);
    });
    const preset = PROVIDERS.find((provider) => provider.id === state.formPreset);
    $("presetNote").textContent = preset && preset.id !== "custom" ? `${preset.name}\uFF1A${preset.note}\u3002\u53EF\u7EE7\u7EED\u624B\u52A8\u4FEE\u6539\uFF0C\u4FDD\u5B58\u540E\u751F\u6548\u3002` : "\u81EA\u5B9A\u4E49\uFF1A\u586B\u5199\u4EFB\u610F OpenAI \u517C\u5BB9\u63A5\u53E3\u7684 Base URL\u3001\u5BC6\u94A5\u4E0E\u6A21\u578B\u540D\u3002";
    const aiMode = engine === "ai";
    $("sttBaseUrl").placeholder = aiMode ? "\u7559\u7A7A\u6CBF\u7528\u4E0A\u65B9 Base URL" : "https://api.groq.com/openai/v1";
    $("sttApiKey").placeholder = aiMode ? "\u7559\u7A7A\u6CBF\u7528\u4E0A\u65B9 API Key" : "gsk_\u2026\uFF08\u6216 OpenAI Key\uFF09";
    $("sttModel").placeholder = aiMode ? "\u5982 whisper-1 / whisper-large-v3-turbo" : "\u5982 whisper-large-v3-turbo";
    renderSttStatus();
    updateLocalSttUi();
  }
  function renderSttStatus() {
    const stt = getSttConfig(readSettingsForm());
    const status = $("sttStatus");
    const local = state.localStt;
    if (stt.ok) {
      status.textContent = "\u542C\u8BD1\u5DF2\u5C31\u7EEA";
      status.classList.add("is-ok");
    } else if (local && local.ok) {
      status.textContent = `\u672C\u5730\u6A21\u578B\u5DF2\u5C31\u7EEA\uFF08${local.modelName || "SenseVoice"}\uFF09`;
      status.classList.add("is-ok");
    } else {
      status.textContent = `\u542C\u8BD1\u672A\u914D\u7F6E\uFF1A\u7F3A${stt.missing.join("\u3001")}`;
      status.classList.remove("is-ok");
    }
  }
  function updateLocalSttUi() {
    const row = $("localSttRow");
    const text = $("localSttText");
    if (!row || !text) return;
    const local = state.localStt || {};
    row.classList.toggle("is-ok", Boolean(local.ok));
    if (local.ok) {
      const name = local.modelName || "SenseVoice";
      text.textContent = `\u5DF2\u68C0\u6D4B\u5230\u672C\u5730\u8BED\u97F3\u8BC6\u522B\uFF1A${name}\uFF08127.0.0.1\uFF0C\u65E0\u9700 Key\uFF09\u3002AI \u542C\u8BD1\u4F1A\u81EA\u52A8\u4F7F\u7528\u672C\u5730\u6A21\u578B\u3002`;
    } else if (local.checked) {
      text.textContent = "\u672A\u68C0\u6D4B\u5230\u672C\u5730\u670D\u52A1\uFF08\u53EF\u9009\uFF09\uFF1A\u8FD0\u884C local-stt/start.bat \u540E\uFF0CAI \u542C\u8BD1\u53EF\u514D Key \u79BB\u7EBF\u8F6C\u5199\u3002";
    } else {
      text.textContent = "\u6B63\u5728\u68C0\u6D4B\u672C\u5730\u670D\u52A1\u2026";
    }
    const useBtn = $("useLocalSttBtn");
    if (useBtn) useBtn.hidden = !local.ok;
    const trRow = $("localTranslateRow");
    const trText = $("localTranslateText");
    if (trRow && trText) {
      const ready = Boolean(local.ok && local.translate);
      trRow.classList.toggle("is-ok", ready);
      trRow.classList.toggle("is-warn", Boolean(local.ok && !local.translate));
      if (ready) {
        const model = local.translateModelName ? local.translateModelName.replace(/-int8$/i, "") : "NLLB-200";
        trText.textContent = `\u672C\u673A\u7FFB\u8BD1\u5DF2\u5C31\u7EEA\uFF1A${model}\uFF08127.0.0.1\uFF09\xB7 \u6781\u901F\u7FFB\u8BD1\u4F18\u5148\u4F7F\u7528\u672C\u673A\u6A21\u578B\uFF0C\u4E0D\u6D88\u8017\u4E91\u7AEF\u989D\u5EA6\u3002`;
      } else if (local.ok && !local.translate) {
        trText.textContent = "\u672C\u5730\u670D\u52A1\u7248\u672C\u8F83\u65E7\uFF08\u672A\u52A0\u8F7D\u7FFB\u8BD1\u6A21\u578B\uFF09\uFF1A\u8BF7\u5173\u95ED\u540E\u91CD\u65B0\u8FD0\u884C local-stt/start.bat\uFF0C\u7FFB\u8BD1\u5373\u53EF\u6539\u8D70\u672C\u673A\u3002";
      } else if (local.checked) {
        trText.textContent = "\u672A\u68C0\u6D4B\u5230\u672C\u673A\u7FFB\u8BD1\u670D\u52A1\uFF1A\u8FD0\u884C local-stt/start.bat \u540E\uFF0C\u7FFB\u8BD1\u4E0E\u542C\u8BD1\u90FD\u8D70\u672C\u673A\uFF0C\u79BB\u7EBF\u4E14\u4E0D\u9650\u989D\u5EA6\u3002";
      } else {
        trText.textContent = "\u6B63\u5728\u68C0\u6D4B\u672C\u673A\u7FFB\u8BD1\u670D\u52A1\u2026";
      }
    }
  }
  async function refreshLocalStt(force = false) {
    state.localSttCheckedAt = Date.now();
    const res = await sendBg({ type: "DETECT_LOCAL_STT", force: Boolean(force) });
    const raw = res && res.ok && res.local ? res.local : { ok: false, error: "\u672A\u68C0\u6D4B\u5230\u672C\u5730\u670D\u52A1" };
    const next = { ...raw, checked: true };
    const prev = state.localStt || {};
    const changed = Boolean(prev.ok) !== Boolean(next.ok) || (prev.modelName || "") !== (next.modelName || "") || Boolean(prev.translate) !== Boolean(next.translate);
    state.localStt = next;
    updateLocalSttUi();
    if (state.formInitialized) renderSttStatus();
    return changed;
  }
  function markFormDirty() {
    state.formDirty = true;
    hideTestResult();
  }
  function handlePresetClick(presetId) {
    const preset = PROVIDERS.find((provider) => provider.id === presetId);
    if (!preset) return;
    state.formPreset = presetId;
    if (presetId === "custom") {
      $("aiBaseUrl").value = "";
      $("aiChatModel").value = "";
      $("aiBaseUrl").focus();
    } else {
      $("aiBaseUrl").value = preset.baseUrl;
      $("aiChatModel").value = preset.chatModel;
      $("sttBaseUrl").value = "";
      $("sttApiKey").value = "";
      $("sttModel").value = preset.sttModel || "";
    }
    markFormDirty();
    updateSettingsFormState();
  }
  async function handleTestConnection() {
    if (state.test.running) return;
    const form = readSettingsForm();
    const seq = state.test.seq += 1;
    state.test.running = true;
    const button = $("testBtn");
    button.disabled = true;
    button.textContent = "\u6D4B\u8BD5\u4E2D\u2026";
    setTestResult("info", "\u6B63\u5728\u6D4B\u8BD5\u7FFB\u8BD1\u8FDE\u63A5\u2026", "\u4F7F\u7528\u5F53\u524D\u8868\u5355\u5185\u5BB9\uFF0C\u4E0D\u4F1A\u81EA\u52A8\u4FDD\u5B58\u3002");
    try {
      const result = await testConnection(form);
      if (seq !== state.test.seq) return;
      if (result.ok) {
        setTestResult(
          "ok",
          `\u8FDE\u63A5\u6210\u529F \xB7 ${(result.ms / 1e3).toFixed(2)}s`,
          `\u793A\u4F8B\u8BD1\u6587\uFF1A${result.sample}`
        );
      } else {
        setTestResult(
          "error",
          `\u8FDE\u63A5\u5931\u8D25 \xB7 ${(result.ms / 1e3).toFixed(2)}s`,
          result.error || "\u8BF7\u68C0\u67E5\u63A5\u53E3\u914D\u7F6E"
        );
      }
    } catch (error) {
      if (seq === state.test.seq) {
        setTestResult("error", "\u6D4B\u8BD5\u5931\u8D25", error && error.message || "\u672A\u77E5\u9519\u8BEF");
      }
    } finally {
      if (seq === state.test.seq) {
        state.test.running = false;
        button.disabled = false;
        button.textContent = "\u6D4B\u8BD5\u7FFB\u8BD1\u8FDE\u63A5";
      }
    }
  }
  async function handleSaveSettings() {
    const form = readSettingsForm();
    if (form.engine === "ai") {
      const ai = getAiConfig(form);
      if (!ai.ok) {
        setTestResult("error", "\u8FD8\u5DEE\u4E00\u6B65\uFF1AAI \u914D\u7F6E\u4E0D\u5B8C\u6574", `\u8BF7\u8865\u5168\uFF1A${ai.missing.join("\u3001")}`);
        if (ai.missing.includes("\u63A5\u53E3\u5730\u5740")) $("aiBaseUrl").focus();
        else if (ai.missing.includes("\u6587\u672C\u6A21\u578B")) $("aiChatModel").focus();
        else if (ai.missing.includes("API Key")) $("aiApiKey").focus();
        return;
      }
    }
    state.settings = normalizeSettings({
      ...form,
      sourceLang: state.settings.sourceLang,
      targetLang: state.settings.targetLang,
      selectionEnabled: state.settings.selectionEnabled,
      bilingual: state.settings.bilingual,
      subtitleSize: state.settings.subtitleSize,
      subtitleTheme: state.settings.subtitleTheme
    });
    try {
      await chrome.storage.local.set({ settings: state.settings });
    } catch {
      setTestResult("error", "\u4FDD\u5B58\u5931\u8D25", "\u65E0\u6CD5\u5199\u5165\u6D4F\u89C8\u5668\u5B58\u50A8\uFF0C\u8BF7\u91CD\u8BD5\u3002");
      return;
    }
    state.formDirty = false;
    fillSettingsForm(state.settings);
    renderEngineIndicators();
    renderTextTools();
    renderVideoPrefs();
    renderVideoChrome();
    setTestResult(
      "ok",
      "\u8BBE\u7F6E\u5DF2\u4FDD\u5B58",
      state.settings.engine === "ai" ? `\u5F53\u524D\u5F15\u64CE\uFF1AAI \u5927\u6A21\u578B \xB7 ${state.settings.chatModel}` : "\u5F53\u524D\u5F15\u64CE\uFF1A\u6781\u901F\u7FFB\u8BD1 \xB7 \u672C\u673A\u4F18\u5148\uFF0C\u65E0\u9700\u5BC6\u94A5"
    );
    showToast("\u8BBE\u7F6E\u5DF2\u4FDD\u5B58");
  }
  function bindEvents() {
    document.querySelectorAll(".tab").forEach((button) => {
      button.addEventListener("click", () => setView(button.dataset.view));
    });
    $("enginePill").addEventListener("click", () => setView("settings"));
    $("sourceLang").addEventListener("change", persistLanguageChange);
    $("targetLang").addEventListener("change", persistLanguageChange);
    $("swapLang").addEventListener("click", handleSwapLanguages);
    $("textInput").addEventListener("input", () => {
      renderCharCount();
      renderTranslateButton();
    });
    $("textInput").addEventListener("keydown", (event) => {
      if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
        event.preventDefault();
        handleTranslate();
      }
    });
    $("clearText").addEventListener("click", () => {
      $("textInput").value = "";
      renderCharCount();
      resetTextResult();
      $("textInput").focus();
    });
    $("translateBtn").addEventListener("click", handleTranslate);
    $("copyResultBtn").addEventListener("click", handleCopyResult);
    $("speakResultBtn").addEventListener("click", handleSpeakResult);
    $("resultText").addEventListener("click", (event) => {
      const link = event.target.closest && event.target.closest('[data-action="open-settings"]');
      if (link) openSettings();
    });
    $("selectionToggle").addEventListener("click", toggleSelectionSetting);
    $("pageToggle").addEventListener("click", togglePageTranslation);
    $("streamToggle").addEventListener("click", toggleStreamTranslation);
    document.querySelectorAll(".mode-card").forEach((card) => {
      card.addEventListener("click", () => {
        if (state.native.active || isLiveThisTab() || state.captionBusy || state.liveBusy) return;
        state.videoMode = card.dataset.mode === "live" ? "live" : "captions";
        saveVideoMode(state.videoMode);
        state.videoError = "";
        renderVideoChrome();
      });
    });
    $("captionBtn").addEventListener("click", handleCaptionClick);
    $("gotoSttBtn").addEventListener("click", () => openSettings("stt"));
    $("updateReloadBtn").addEventListener("click", async () => {
      if (state.tabId === null) return;
      try {
        await chrome.tabs.reload(state.tabId);
        showToast("\u5DF2\u5237\u65B0\u9875\u9762\uFF0C\u6B63\u5728\u91CD\u65B0\u8FDE\u63A5");
      } catch {
        showToast("\u5237\u65B0\u5931\u8D25\uFF0C\u8BF7\u624B\u52A8\u5237\u65B0\u5F53\u524D\u9875\u9762");
        return;
      }
      state.contentReady = false;
      state.contentStale = false;
      state.contentVersion = "";
      renderUpdateBanner();
      setTimeout(() => {
        ensureContent(true).then(() => renderVideoChrome()).catch(() => void 0);
      }, 900);
    });
    $("useLocalSttBtn").addEventListener("click", () => {
      if (!(state.localStt && state.localStt.ok)) return;
      $("sttBaseUrl").value = LOCAL_STT.baseUrl;
      $("sttApiKey").value = "";
      $("sttModel").value = LOCAL_STT.model;
      markFormDirty();
      updateSettingsFormState();
      showToast("\u5DF2\u586B\u5165\u672C\u5730\u6A21\u578B\uFF0C\u70B9\u51FB\u300C\u4FDD\u5B58\u8BBE\u7F6E\u300D\u540E\u751F\u6548");
    });
    $("prefBilingual").addEventListener("click", () => {
      persistSubtitlePrefs({ bilingual: !state.settings.bilingual });
    });
    $("sizeSeg").addEventListener("click", (event) => {
      const button = event.target.closest("button[data-size]");
      if (button) persistSubtitlePrefs({ subtitleSize: button.dataset.size });
    });
    $("themeSeg").addEventListener("click", (event) => {
      const button = event.target.closest("button[data-theme]");
      if (button) persistSubtitlePrefs({ subtitleTheme: button.dataset.theme });
    });
    [$("engineFree"), $("engineAi")].forEach((card) => {
      card.addEventListener("click", () => {
        if (state.formEngine === card.dataset.engine) return;
        state.formEngine = card.dataset.engine === "ai" ? "ai" : "free";
        markFormDirty();
        updateSettingsFormState();
      });
    });
    $("presetRow").addEventListener("click", (event) => {
      const chip = event.target.closest(".preset-chip");
      if (chip) handlePresetClick(chip.dataset.preset);
    });
    const formInputs = ["aiBaseUrl", "aiApiKey", "aiChatModel", "sttBaseUrl", "sttApiKey", "sttModel"];
    formInputs.forEach((id) => {
      $(id).addEventListener("input", () => {
        markFormDirty();
        if (id === "aiBaseUrl") {
          state.formPreset = detectPreset($("aiBaseUrl").value);
        }
        updateSettingsFormState();
      });
    });
    $("aiKeyToggle").addEventListener("click", () => {
      setKeyVisibility($("aiApiKey").type === "password");
    });
    $("sttKeyToggle").addEventListener("click", () => {
      setKeyVisibility($("sttApiKey").type === "password");
    });
    $("testBtn").addEventListener("click", handleTestConnection);
    $("saveBtn").addEventListener("click", handleSaveSettings);
  }
  async function pollOnce() {
    if (state.pollBusy) return;
    state.pollBusy = true;
    try {
      await checkActiveTab();
      if (state.view === "text" && (state.page.active || state.stream.active)) {
        if (state.page.active) await refreshPageState();
        if (state.stream.active) await refreshStreamState();
        renderTextTools();
      }
      if (Date.now() - (state.localSttCheckedAt || 0) > 2500) {
        const localChanged = await refreshLocalStt();
        if (localChanged) renderVideoChrome();
      }
      await refreshLiveState();
      renderUpdateBanner();
      if (state.view === "video") {
        await refreshVideoState();
        renderVideoChrome();
      } else {
        updateTabDot();
        if (state.native.active) {
          renderVideoChrome();
        }
      }
    } catch {
    } finally {
      state.pollBusy = false;
    }
  }
  function startPolling() {
    setInterval(pollOnce, POLL_MS);
  }
  async function initTab() {
    try {
      const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
      const tab = tabs && tabs[0];
      if (!tab) return;
      state.tabId = Number.isInteger(tab.id) ? tab.id : null;
      state.tabUrl = tab.url || tab.pendingUrl || "";
      state.tabTitle = tab.title || "";
      state.injectable = computeInjectable(state.tabUrl);
      state.siteLabel = siteLabelFromUrl(state.tabUrl);
      $("siteChip").textContent = state.siteLabel;
    } catch {
      state.injectable = false;
      state.siteLabel = "\u5F53\u524D\u9875\u9762";
    }
  }
  var tabCheckAt = 0;
  var tabSyncPromise = null;
  async function syncActiveTab() {
    if (tabSyncPromise) return tabSyncPromise;
    tabSyncPromise = (async () => {
      state.contentReady = false;
      state.contentError = "";
      state.contentVersion = "";
      state.manifestVersion = "";
      state.contentStale = false;
      state.page = idlePage();
      state.stream = idleStream();
      state.native = idleNative();
      state.contentLive = idleContentLive();
      state.videoError = "";
      state.toolsNote = null;
      state.live = idleLive();
      await initTab();
      renderUpdateBanner();
      renderTextTools();
      renderVideoChrome();
      updateTabDot();
      if (state.injectable) await ensureContent();
      if (state.contentReady) {
        await refreshVideoState().catch(() => void 0);
        await refreshPageState().catch(() => void 0);
        await refreshStreamState().catch(() => void 0);
      }
      await refreshLiveState().catch(() => void 0);
      if (isLiveThisTab()) {
        state.videoMode = "live";
        saveVideoMode("live");
      }
      renderVideoChrome();
      renderTextTools();
      renderVideoPrefs();
      updateTabDot();
    })().finally(() => {
      tabSyncPromise = null;
    });
    return tabSyncPromise;
  }
  async function checkActiveTab() {
    if (document.hidden) return;
    const now = Date.now();
    if (now - tabCheckAt < 800) return;
    tabCheckAt = now;
    let tabs;
    try {
      tabs = await chrome.tabs.query({ active: true, currentWindow: true });
    } catch {
      return;
    }
    const tab = tabs && tabs[0];
    if (!tab) return;
    const url = tab.url || tab.pendingUrl || "";
    if (tab.id === state.tabId && url === state.tabUrl) return;
    await syncActiveTab();
  }
  async function init() {
    fillLanguageSelects();
    bindEvents();
    await loadSettings();
    refreshLocalStt(true).then((changed) => {
      if (changed) renderVideoChrome();
    }).catch(() => void 0);
    $("sourceLang").value = state.settings.sourceLang;
    $("targetLang").value = state.settings.targetLang;
    renderEngineIndicators();
    renderVideoPrefs();
    renderCharCount();
    renderTranslateButton();
    fillSettingsForm(state.settings);
    state.formInitialized = true;
    await initTab();
    renderTextTools();
    if (state.injectable) {
      await ensureContent();
    }
    if (state.contentReady) {
      await refreshVideoState();
    }
    await refreshLiveState();
    if (isLiveThisTab()) {
      state.videoMode = "live";
      saveVideoMode("live");
    }
    setView("text");
    renderVideoChrome();
    renderTextTools();
    renderVideoPrefs();
    renderEngineIndicators();
    updateTabDot();
    if (state.contentReady) {
      refreshPageState().then(renderTextTools).catch(() => void 0);
      refreshStreamState().then(renderTextTools).catch(() => void 0);
    }
    startPolling();
  }
  init().catch((error) => {
    console.warn("[\u8BD1\u5E55] popup init failed", error);
    const fallback = document.querySelector(".view.is-active");
    if (fallback) {
      const tip = document.createElement("p");
      tip.className = "privacy-line";
      tip.textContent = "\u5F39\u7A97\u521D\u59CB\u5316\u51FA\u73B0\u5F02\u5E38\uFF0C\u8BF7\u5173\u95ED\u540E\u91CD\u65B0\u6253\u5F00\u3002";
      fallback.append(tip);
    }
  });
})();
