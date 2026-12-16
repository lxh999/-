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
  function toSttLanguage(code) {
    const lang = LANGUAGES.find((l) => l.code === code);
    return lang ? lang.stt : "";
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
  function sameLanguage(sourceLang, targetLang) {
    return sourceLang !== "auto" && sourceLang === targetLang;
  }
  function isMostlyTargetScript(text, targetLang) {
    const chars = String(text || "").replace(/\s+/g, "");
    if (!chars) return false;
    const total = chars.length;
    if (targetLang === "zh-CN" || targetLang === "zh-TW") {
      const cjk = chars.match(/[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff]/g);
      return Boolean(cjk && cjk.length / total > 0.45);
    }
    if (targetLang === "ja") {
      const kana = chars.match(/[\u3040-\u30ff\u31f0-\u31ff]/g);
      const cjk = chars.match(/[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff]/g);
      return Boolean(kana && kana.length > 0 && (kana.length + (cjk ? cjk.length : 0)) / total > 0.4);
    }
    if (targetLang === "ko") {
      const hangul = chars.match(/[\uac00-\ud7af\u1100-\u11ff\u3130-\u318f]/g);
      return Boolean(hangul && hangul.length / total > 0.45);
    }
    return false;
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
  function cleanTranscript(raw) {
    let text = String(raw || "");
    text = text.replace(/[♪♫♩♬]+/g, " ").replace(/\[(?:music|applause|laughter|silence|blank_audio|inaudible|音乐|掌声|笑声|静音|无声|听不清)\]/gi, " ").replace(/\((?:music|applause|laughter|silence|音乐|掌声|笑声)\)/gi, " ").replace(/\s+/g, " ").trim();
    if (!text) return "";
    if (/^[\[\(（【]?\s*(?:music|applause|laughter|silence|blank[_\s]?audio|inaudible|音乐|掌声|笑声|静音|无声|听不清)\s*[\]\)）】]?$/i.test(
      text
    )) {
      return "";
    }
    return text;
  }
  async function transcribeAudio(settings, blob, options = {}) {
    const s = normalizeSettings(settings);
    const config = getSttConfig(s);
    if (!config.ok) {
      throw new AiError(`\u8BED\u97F3\u8BC6\u522B\u5C1A\u672A\u914D\u7F6E\uFF1A\u7F3A\u5C11${config.missing.join("\u3001")}\uFF0C\u8BF7\u5230\u8BBE\u7F6E\u4E2D\u8865\u5168`, {
        code: "stt_config",
        fatal: true
      });
    }
    const form = new FormData();
    const filename = options.filename || "audio.webm";
    form.append("file", blob, filename);
    form.append("model", config.model);
    form.append("response_format", "json");
    const language = toSttLanguage(s.sourceLang);
    if (language) form.append("language", language);
    const headers = {};
    if (config.apiKey) headers.Authorization = `Bearer ${config.apiKey}`;
    const { data } = await request(
      config.endpoint,
      { method: "POST", headers, body: form },
      { timeoutMs: options.timeoutMs || 45e3, signal: options.signal, who: "\u8BED\u97F3\u8BC6\u522B\u670D\u52A1" }
    );
    let text = "";
    if (data && typeof data.text === "string") text = data.text;
    else if (data && Array.isArray(data.segments)) text = data.segments.map((seg) => seg && seg.text || "").join("");
    else if (data && typeof data.transcription === "string") text = data.transcription;
    return cleanTranscript(text);
  }

  // src/offscreen/offscreen.js
  var CHUNK_MS = 3600;
  var VOICE_DB_THRESHOLD = -52;
  var MIN_BLOB_SIZE = 1200;
  var MAX_QUEUE = 2;
  var MAX_CONSECUTIVE_ERRORS = 2;
  var SILENCE_WARNING_AFTER = 3;
  var NO_VOICE_WARNING = "\u8FDE\u7EED\u51E0\u6BB5\u6CA1\u6709\u68C0\u6D4B\u5230\u4EBA\u58F0\uFF1A\u8BF7\u786E\u8BA4\u89C6\u9891\u672A\u9759\u97F3\uFF0C\u5E76\u4E14\u6B63\u5728\u64AD\u653E\u5BF9\u767D\u6216\u65C1\u767D\u3002";
  var MIME_CANDIDATES = [
    ["audio/webm;codecs=opus", "webm"],
    ["audio/webm", "webm"],
    ["audio/ogg;codecs=opus", "ogg"],
    ["audio/mp4", "mp4"]
  ];
  var session = null;
  function notifyBg(payload, timeoutMs = 4e3) {
    try {
      const sent = chrome.runtime.sendMessage(payload).catch(() => void 0);
      return Promise.race([
        sent,
        new Promise((resolve) => setTimeout(resolve, timeoutMs))
      ]);
    } catch {
      return Promise.resolve(void 0);
    }
  }
  function reportStatus(sess, phase, extra = {}) {
    if (!sess || sess.stopped) return Promise.resolve();
    return notifyBg({
      type: "OFFSCREEN_STATUS",
      tabId: sess.tabId,
      phase,
      count: sess.count,
      error: extra.error || ""
    });
  }
  function pickMimeType() {
    if (typeof MediaRecorder === "undefined") return { mimeType: "audio/webm", ext: "webm" };
    for (const [mimeType, ext] of MIME_CANDIDATES) {
      if (MediaRecorder.isTypeSupported(mimeType)) return { mimeType, ext };
    }
    return { mimeType: "audio/webm", ext: "webm" };
  }
  function friendlyCaptureError(error) {
    const name = error && error.name;
    const raw = String(error && error.message || "");
    if (name === "NotAllowedError" || /not been invoked|permission/i.test(raw)) {
      return "\u6CA1\u6709\u83B7\u5F97\u6807\u7B7E\u9875\u97F3\u9891\u6355\u83B7\u6743\u9650\u3002\u8BF7\u70B9\u51FB\u5DE5\u5177\u680F\u7684\u8BD1\u5E55\u56FE\u6807\u91CD\u65B0\u5F00\u542F\uFF08\u5982\u679C\u4ECD\u5931\u8D25\uFF0C\u8BF7\u5237\u65B0\u9875\u9762\u540E\u518D\u8BD5\uFF09";
    }
    if (name === "NotFoundError") {
      return "\u5F53\u524D\u6807\u7B7E\u9875\u6CA1\u6709\u53EF\u6355\u83B7\u7684\u97F3\u9891\uFF0C\u8BF7\u786E\u8BA4\u89C6\u9891\u6B63\u5728\u64AD\u653E\u4E14\u672A\u9759\u97F3";
    }
    if (name === "NotReadableError" || /could not start audio source|in use/i.test(raw)) {
      return "\u6807\u7B7E\u9875\u97F3\u9891\u6682\u65F6\u65E0\u6CD5\u8BFB\u53D6\uFF0C\u8BF7\u5173\u95ED\u5176\u4ED6\u6B63\u5728\u5F55\u97F3\u6216\u6355\u83B7\u8BE5\u6807\u7B7E\u9875\u7684\u7A0B\u5E8F\u540E\u91CD\u8BD5";
    }
    return raw || "\u65E0\u6CD5\u6355\u83B7\u6807\u7B7E\u9875\u97F3\u9891";
  }
  function captureSegment(sess, durationMs) {
    if (!sess.active || sess.stopped || session !== sess) return Promise.resolve(null);
    return new Promise((resolve) => {
      let recorder;
      try {
        recorder = new MediaRecorder(sess.stream, {
          mimeType: sess.mimeType,
          audioBitsPerSecond: 48e3
        });
      } catch {
        resolve(null);
        return;
      }
      const chunks = [];
      let settled = false;
      let peakDb = -100;
      let sampleTimer = null;
      let stopTimer = null;
      let fallbackTimer = null;
      let timeDomain = null;
      const finish = () => {
        if (settled) return;
        settled = true;
        clearInterval(sampleTimer);
        clearTimeout(stopTimer);
        clearTimeout(fallbackTimer);
        if (sess.currentRecorder === recorder) sess.currentRecorder = null;
        if (sess.cancelSegment === cancel) sess.cancelSegment = null;
        if (!sess.active || sess.stopped) {
          resolve(null);
          return;
        }
        const blob = chunks.length ? new Blob(chunks, { type: sess.mimeType }) : null;
        resolve({ blob, peakDb });
      };
      const cancel = () => {
        if (settled) return;
        clearInterval(sampleTimer);
        clearTimeout(stopTimer);
        try {
          if (recorder.state !== "inactive") recorder.stop();
          else finish();
        } catch {
          finish();
        }
        fallbackTimer = setTimeout(finish, 260);
      };
      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size) chunks.push(event.data);
      };
      recorder.onerror = () => finish();
      recorder.onstop = () => finish();
      sess.currentRecorder = recorder;
      sess.cancelSegment = cancel;
      try {
        timeDomain = new Float32Array(sess.analyser.fftSize);
      } catch {
        timeDomain = null;
      }
      const sample = () => {
        if (!timeDomain) return;
        try {
          sess.analyser.getFloatTimeDomainData(timeDomain);
          let sum = 0;
          for (let i = 0; i < timeDomain.length; i += 1) sum += timeDomain[i] * timeDomain[i];
          const rms = Math.sqrt(sum / timeDomain.length);
          const db = 20 * Math.log10(Math.max(rms, 1e-7));
          if (db > peakDb) peakDb = db;
        } catch {
        }
      };
      try {
        recorder.start();
      } catch {
        finish();
        return;
      }
      sampleTimer = setInterval(sample, 100);
      sample();
      stopTimer = setTimeout(() => {
        sample();
        try {
          if (recorder.state !== "inactive") {
            recorder.stop();
            fallbackTimer = setTimeout(finish, 800);
          } else {
            finish();
          }
        } catch {
          finish();
        }
      }, durationMs);
    });
  }
  async function runLoop(sess) {
    while (session === sess && sess.active && !sess.stopped) {
      const segment = await captureSegment(sess, CHUNK_MS);
      if (session !== sess || !sess.active || sess.stopped) break;
      const hasData = Boolean(segment && segment.blob && segment.blob.size >= MIN_BLOB_SIZE);
      if (!hasData) {
        sess.silentStreak += 1;
        const warning = sess.silentStreak >= SILENCE_WARNING_AFTER ? NO_VOICE_WARNING : "";
        reportStatus(sess, "listening", { error: warning });
        await new Promise((resolve) => setTimeout(resolve, 70));
        continue;
      }
      sess.queue.push(segment);
      while (sess.queue.length > MAX_QUEUE) sess.queue.shift();
      pumpQueue(sess);
      await new Promise((resolve) => setTimeout(resolve, 70));
    }
  }
  function pumpQueue(sess) {
    if (sess.processing || sess.stopped || !sess.active) return;
    sess.processing = true;
    (async () => {
      try {
        while (sess.active && !sess.stopped && sess.queue.length) {
          const segment = sess.queue.shift();
          await processSegment(sess, segment);
        }
      } catch (error) {
        if (!isAbortError(error) && sess.active) {
          await failSession(sess, error && error.message || "\u542C\u8BD1\u5904\u7406\u51FA\u73B0\u5F02\u5E38");
        }
      } finally {
        sess.processing = false;
        if (sess.active && !sess.stopped && sess.queue.length && session === sess) pumpQueue(sess);
      }
    })();
  }
  function buildContext(sess) {
    return sess.contextLines.map((line) => `\u539F\u6587\uFF1A${line.original}
\u8BD1\u6587\uFF1A${line.translation}`).join("\n").slice(-600);
  }
  var WAV_RATE = 16e3;
  function encodeWavMono16(samples, sampleRate) {
    const buffer = new ArrayBuffer(44 + samples.length * 2);
    const view = new DataView(buffer);
    const writeText = (offset2, text) => {
      for (let i = 0; i < text.length; i += 1) view.setUint8(offset2 + i, text.charCodeAt(i));
    };
    writeText(0, "RIFF");
    view.setUint32(4, 36 + samples.length * 2, true);
    writeText(8, "WAVE");
    writeText(12, "fmt ");
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, 1, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * 2, true);
    view.setUint16(32, 2, true);
    view.setUint16(34, 16, true);
    writeText(36, "data");
    view.setUint32(40, samples.length * 2, true);
    let offset = 44;
    for (let i = 0; i < samples.length; i += 1) {
      const clamped = Math.max(-1, Math.min(1, samples[i] || 0));
      view.setInt16(offset, clamped < 0 ? clamped * 32768 : clamped * 32767, true);
      offset += 2;
    }
    return buffer;
  }
  async function convertToWav16k(blob) {
    const OfflineCtx = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    if (!OfflineCtx || typeof blob.arrayBuffer !== "function") return null;
    const raw = await blob.arrayBuffer();
    const ctx = new OfflineCtx(1, 1, WAV_RATE);
    const decoded = await ctx.decodeAudioData(raw);
    const channels = Math.max(1, decoded.numberOfChannels || 1);
    const length = decoded.length;
    if (!length) return null;
    let mono;
    if (channels === 1) {
      mono = decoded.getChannelData(0);
    } else {
      mono = new Float32Array(length);
      for (let c = 0; c < channels; c += 1) {
        const data = decoded.getChannelData(c);
        for (let i = 0; i < length; i += 1) mono[i] += data[i] / channels;
      }
    }
    let samples = mono;
    if (decoded.sampleRate && decoded.sampleRate !== WAV_RATE) {
      const ratio = decoded.sampleRate / WAV_RATE;
      const outLength = Math.max(1, Math.floor(length / ratio));
      const resampled = new Float32Array(outLength);
      for (let i = 0; i < outLength; i += 1) {
        const pos = i * ratio;
        const i0 = Math.floor(pos);
        const i1 = Math.min(length - 1, i0 + 1);
        const frac = pos - i0;
        resampled[i] = mono[i0] * (1 - frac) + mono[i1] * frac;
      }
      samples = resampled;
    }
    let peak = 0;
    for (let i = 0; i < samples.length; i += 1) {
      const value = Math.abs(samples[i] || 0);
      if (value > peak) peak = value;
    }
    const samplePeakDb = 20 * Math.log10(Math.max(peak, 1e-7));
    return { wav: new Blob([encodeWavMono16(samples, WAV_RATE)], { type: "audio/wav" }), samplePeakDb };
  }
  function isEchoTranslation(original, translation, targetLang) {
    const norm = (value) => String(value || "").replace(/\s+/g, " ").trim().toLowerCase();
    const source = norm(original);
    const target = norm(translation);
    if (!source || source !== target) return false;
    return !isMostlyTargetScript(original, targetLang);
  }
  async function processSegment(sess, segment) {
    const blob = segment && segment.blob ? segment.blob : segment;
    const analyserPeakDb = segment && typeof segment.peakDb === "number" ? segment.peakDb : null;
    const seq = sess.seq += 1;
    let upload = blob;
    let uploadName = `audio.${sess.ext}`;
    let samplePeakDb = null;
    try {
      const decoded = await convertToWav16k(blob);
      if (decoded && decoded.wav && decoded.wav.size > 44) {
        upload = decoded.wav;
        uploadName = "audio.wav";
        samplePeakDb = decoded.samplePeakDb;
      }
    } catch {
    }
    if (!sess.active || sess.stopped || session !== sess) return;
    const effectivePeak = samplePeakDb !== null ? samplePeakDb : analyserPeakDb !== null ? analyserPeakDb : 0;
    if (effectivePeak <= VOICE_DB_THRESHOLD) {
      sess.silentStreak += 1;
      const warning = sess.silentStreak >= SILENCE_WARNING_AFTER ? NO_VOICE_WARNING : "";
      await reportStatus(sess, "listening", { error: warning });
      return;
    }
    sess.silentStreak = 0;
    await reportStatus(sess, "processing");
    let original;
    try {
      original = await transcribeAudio(sess.settings, upload, {
        filename: uploadName,
        signal: sess.abortCtrl.signal,
        timeoutMs: 45e3
      });
    } catch (error) {
      if (isAbortError(error) || !sess.active || sess.stopped) return;
      await handlePipelineError(sess, error);
      return;
    }
    if (!sess.active || sess.stopped || session !== sess) return;
    sess.consecutiveErrors = 0;
    if (!original) {
      await reportStatus(sess, "listening");
      return;
    }
    let translation = original;
    let degraded = false;
    let fatalTranslateError = "";
    const needTranslation = !sameLanguage(sess.settings.sourceLang, sess.settings.targetLang);
    if (needTranslation) {
      try {
        const result = await translateTexts(sess.settings, [original], {
          domain: "live",
          context: buildContext(sess),
          signal: sess.abortCtrl.signal,
          concurrency: 1
        });
        translation = String(result && result[0] || "").trim();
      } catch (error) {
        if (isAbortError(error) || !sess.active || sess.stopped) return;
        degraded = true;
        translation = original;
        const detail = error && error.message || "\u672A\u77E5\u9519\u8BEF";
        if (error && error.fatal) fatalTranslateError = `\u5B57\u5E55\u7FFB\u8BD1\u5931\u8D25\uFF1A${detail}`;
        else console.warn("[\u8BD1\u5E55] \u5B9E\u65F6\u5B57\u5E55\u7FFB\u8BD1\u6682\u65F6\u4E0D\u53EF\u7528\uFF0C\u5148\u663E\u793A\u539F\u6587\uFF1A", detail);
      }
      if (!degraded && isEchoTranslation(original, translation, sess.settings.targetLang)) {
        degraded = true;
        console.warn("[\u8BD1\u5E55] \u5B9E\u65F6\u5B57\u5E55\u8BD1\u6587\u4E0E\u539F\u6587\u76F8\u540C\uFF0C\u6309\u672A\u7FFB\u8BD1\u5904\u7406\uFF1A", original);
      }
    }
    if (!sess.active || sess.stopped || session !== sess) return;
    if (!translation) {
      await reportStatus(sess, "listening");
      return;
    }
    sess.count += 1;
    await notifyBg({
      type: "OFFSCREEN_SUBTITLE",
      tabId: sess.tabId,
      seq,
      original,
      translation,
      degraded
    });
    if (!degraded) {
      sess.contextLines.push({ original, translation });
      if (sess.contextLines.length > 2) sess.contextLines.shift();
    }
    if (fatalTranslateError) {
      await failSession(sess, fatalTranslateError);
      return;
    }
    await reportStatus(sess, "listening");
  }
  async function handlePipelineError(sess, error) {
    if (isAbortError(error) || !sess.active || sess.stopped) return;
    sess.consecutiveErrors += 1;
    const fatal = Boolean(error && error.fatal);
    const message = `\u8BED\u97F3\u8BC6\u522B\u5931\u8D25\uFF1A${error && error.message || "\u672A\u77E5\u9519\u8BEF"}`;
    if (fatal || sess.consecutiveErrors >= MAX_CONSECUTIVE_ERRORS) {
      await failSession(sess, fatal ? message : `${message}\uFF08\u8FDE\u7EED\u5931\u8D25\uFF0C\u5DF2\u505C\u6B62\u542C\u8BD1\uFF09`);
      return;
    }
    await reportStatus(sess, "error", { error: message });
  }
  async function failSession(sess, message) {
    const snapshot = {
      tabId: sess.tabId,
      phase: "error",
      error: message
    };
    await stopSession(sess, { reason: "error", error: message, notify: true });
    void snapshot;
  }
  async function stopSession(sess, { reason = "user", error = "", notify = false } = {}) {
    if (!sess || sess.stopped) return;
    sess.stopped = true;
    sess.active = false;
    if (session === sess) session = null;
    try {
      sess.abortCtrl.abort();
    } catch {
    }
    try {
      if (sess.cancelSegment) sess.cancelSegment();
    } catch {
    }
    try {
      sess.queue.length = 0;
    } catch {
    }
    try {
      if (sess.currentRecorder && sess.currentRecorder.state !== "inactive") sess.currentRecorder.stop();
    } catch {
    }
    try {
      sess.source.disconnect();
      sess.gain.disconnect();
      sess.analyser.disconnect();
    } catch {
    }
    try {
      for (const track of sess.stream.getTracks()) {
        track.onended = null;
        track.stop();
      }
    } catch {
    }
    try {
      await sess.audioContext.close();
    } catch {
    }
    if (notify) {
      await notifyBg({ type: "OFFSCREEN_STOPPED", tabId: sess.tabId, reason, error });
    }
  }
  async function handleStart(message) {
    if (session) await stopSession(session, { reason: "restart", notify: false });
    const settings = normalizeSettings(message.settings);
    const tabId = message.tabId;
    const streamId = message.streamId;
    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          mandatory: {
            chromeMediaSource: "tab",
            chromeMediaSourceId: streamId
          }
        },
        video: false
      });
    } catch (error) {
      throw new Error(friendlyCaptureError(error));
    }
    try {
      const audioContext = new AudioContext({ latencyHint: "interactive" });
      if (audioContext.state === "suspended") {
        await Promise.race([
          audioContext.resume().catch(() => void 0),
          new Promise((resolve) => setTimeout(resolve, 350))
        ]);
      }
      const source = audioContext.createMediaStreamSource(stream);
      const gain = audioContext.createGain();
      gain.gain.value = 1;
      const analyser = audioContext.createAnalyser();
      analyser.fftSize = 2048;
      analyser.smoothingTimeConstant = 0.2;
      source.connect(analyser);
      source.connect(gain);
      gain.connect(audioContext.destination);
      const { mimeType, ext } = pickMimeType();
      const sess = {
        tabId,
        settings,
        stream,
        audioContext,
        source,
        gain,
        analyser,
        mimeType,
        ext,
        active: true,
        stopped: false,
        queue: [],
        processing: false,
        currentRecorder: null,
        cancelSegment: null,
        abortCtrl: new AbortController(),
        seq: 0,
        count: 0,
        consecutiveErrors: 0,
        silentStreak: 0,
        contextLines: []
      };
      session = sess;
      const audioTrack = stream.getAudioTracks()[0];
      if (audioTrack) {
        audioTrack.onended = () => {
          if (session === sess) {
            stopSession(sess, { reason: "track_ended", notify: true }).catch(() => void 0);
          }
        };
      }
      reportStatus(sess, "listening");
      runLoop(sess).catch((error) => {
        if (!isAbortError(error) && sess.active) {
          failSession(sess, error && error.message || "\u542C\u8BD1\u5FAA\u73AF\u51FA\u73B0\u5F02\u5E38").catch(() => void 0);
        }
      });
      return { ok: true, audioState: audioContext.state };
    } catch (error) {
      try {
        for (const track of stream.getTracks()) track.stop();
      } catch {
      }
      throw new Error(error && error.message || "\u65E0\u6CD5\u521D\u59CB\u5316\u97F3\u9891\u5904\u7406");
    }
  }
  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (!message || message.target !== "offscreen") return void 0;
    if (message.type === "OFFSCREEN_START") {
      handleStart(message).then((result) => sendResponse(result)).catch((error) => sendResponse({ ok: false, error: error && error.message || "\u5F00\u542F\u542C\u8BD1\u5931\u8D25" }));
      return true;
    }
    if (message.type === "OFFSCREEN_STOP") {
      const current = session;
      if (!current) {
        sendResponse({ ok: true });
        return void 0;
      }
      stopSession(current, { reason: "user", notify: false }).then(() => sendResponse({ ok: true })).catch(() => sendResponse({ ok: true }));
      return true;
    }
    return void 0;
  });
})();
