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
function withLocalStt(settings) {
  const s = normalizeSettings(settings);
  return { ...s, sttBaseUrl: LOCAL_STT.baseUrl, sttApiKey: "", sttModel: LOCAL_STT.model };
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
  const ready2 = FREE_PROVIDERS.filter((provider) => isFreeProviderReady(provider, now));
  if (!ready2.length) {
    if (lastFreeFailure) throw lastFreeFailure;
    const friendly = freeErrorMessage(429, null);
    throw new AiError(friendly.message, { status: 429, code: friendly.code, fatal: false });
  }
  const errors = [];
  const tried = [];
  for (const provider of ready2) {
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

// src/background/index.js
var SETTINGS_KEY = "settings";
var LIVE_KEY = "liveSession";
var OFFSCREEN_URL = "offscreen.html";
var OFFSCREEN_REASONS = ["USER_MEDIA", "AUDIO_PLAYBACK"];
var MAX_CACHE_ENTRIES = 600;
var state = {
  settings: null,
  live: null,
  cache: /* @__PURE__ */ new Map(),
  offscreenCreating: null
};
var markReady;
var ready = new Promise((resolve) => {
  markReady = resolve;
});
var sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
async function init() {
  try {
    const [local, session] = await Promise.all([
      chrome.storage.local.get(SETTINGS_KEY),
      chrome.storage.session.get(LIVE_KEY)
    ]);
    state.settings = normalizeSettings(local[SETTINGS_KEY]);
    if (!local[SETTINGS_KEY]) {
      await chrome.storage.local.set({ [SETTINGS_KEY]: state.settings });
    }
    const restored = session[LIVE_KEY];
    state.live = restored && restored.active ? restored : null;
  } catch (error) {
    console.warn("[\u8BD1\u5E55] background init failed", error);
    state.settings = normalizeSettings(null);
  } finally {
    markReady();
  }
}
init();
chrome.storage.onChanged.addListener((changes, areaName) => {
  if (areaName === "local" && changes[SETTINGS_KEY]) {
    state.settings = normalizeSettings(changes[SETTINGS_KEY].newValue);
    state.cache.clear();
    localSttCache.at = 0;
  }
});
async function getSettings() {
  await ready;
  if (state.settings) return state.settings;
  const stored = await chrome.storage.local.get(SETTINGS_KEY);
  state.settings = normalizeSettings(stored[SETTINGS_KEY]);
  return state.settings;
}
async function saveLive(live) {
  state.live = live && live.active ? live : null;
  try {
    await chrome.storage.session.set({ [LIVE_KEY]: state.live });
  } catch (error) {
    console.warn("[\u8BD1\u5E55] failed to persist live state", error);
  }
}
var liveChain = Promise.resolve();
function withLive(fn) {
  const run = liveChain.then(fn, fn);
  liveChain = run.then(
    () => void 0,
    () => void 0
  );
  return run;
}
function makeCacheKey(settings, text, domain, context) {
  const provider = settings.engine === "ai" ? `ai:${settings.baseUrl}:${settings.chatModel}` : "free";
  return [provider, settings.sourceLang, settings.targetLang, domain, context || "", text].join("");
}
function cacheGet(key) {
  if (!state.cache.has(key)) return void 0;
  const value = state.cache.get(key);
  state.cache.delete(key);
  state.cache.set(key, value);
  return value;
}
function cacheSet(key, value) {
  if (state.cache.has(key)) state.cache.delete(key);
  state.cache.set(key, value);
  while (state.cache.size > MAX_CACHE_ENTRIES) {
    state.cache.delete(state.cache.keys().next().value);
  }
}
async function handleTranslate(message) {
  const settings = await getSettings();
  const texts = Array.isArray(message.texts) ? message.texts.slice(0, 160).map((text) => String(text == null ? "" : text)) : [];
  if (!texts.length) return { ok: true, translations: [] };
  const domain = ["text", "selection", "page", "subtitle", "live", "stream"].includes(message.domain) ? message.domain : "text";
  const context = String(message.context || "").slice(-600);
  const results = new Array(texts.length);
  const missing = [];
  texts.forEach((text, index) => {
    const key = makeCacheKey(settings, text, domain, context);
    const cached = cacheGet(key);
    if (cached !== void 0) results[index] = cached;
    else missing.push(index);
  });
  if (missing.length) {
    try {
      const started = Date.now();
      const translated = await translateTexts(
        settings,
        missing.map((index) => texts[index]),
        { domain, context, concurrency: domain === "live" ? 1 : domain === "stream" ? 4 : 3 }
      );
      missing.forEach((index, offset) => {
        const value = translated[offset];
        results[index] = value;
        cacheSet(makeCacheKey(settings, texts[index], domain, context), value);
      });
      if (domain !== "live") {
        console.info(`[\u8BD1\u5E55] translated ${missing.length} segment(s) via ${settings.engine} in ${Date.now() - started}ms`);
      }
    } catch (error) {
      return {
        ok: false,
        error: error && error.message || "\u7FFB\u8BD1\u5931\u8D25\uFF0C\u8BF7\u7A0D\u540E\u91CD\u8BD5",
        code: error && error.code || "error",
        fatal: Boolean(error && error.fatal),
        status: error && error.status || 0
      };
    }
  }
  return { ok: true, translations: results };
}
async function pingContent(tabId) {
  try {
    const response = await chrome.tabs.sendMessage(tabId, { type: "PING" });
    return Boolean(response && response.ok);
  } catch {
    return false;
  }
}
async function ensureContent(tabId) {
  if (!Number.isInteger(tabId)) throw new Error("\u7F3A\u5C11\u6807\u7B7E\u9875\u4FE1\u606F");
  if (await pingContent(tabId)) return true;
  try {
    await chrome.scripting.executeScript({ target: { tabId }, files: ["content.js"] });
  } catch {
    throw new Error("\u5F53\u524D\u9875\u9762\u4E0D\u652F\u6301\u7FFB\u8BD1\uFF08\u6D4F\u89C8\u5668\u5185\u7F6E\u9875\u9762\u3001\u6269\u5C55\u5546\u5E97\u6216 PDF \u9605\u8BFB\u5668\u65E0\u6CD5\u6CE8\u5165\u811A\u672C\uFF09");
  }
  for (let attempt = 0; attempt < 8; attempt += 1) {
    await sleep(50);
    if (await pingContent(tabId)) return true;
  }
  throw new Error("\u811A\u672C\u672A\u80FD\u6CE8\u5165\u5F53\u524D\u9875\u9762\uFF0C\u8BF7\u5237\u65B0\u9875\u9762\u540E\u91CD\u8BD5");
}
async function notifyTab(tabId, message) {
  if (!Number.isInteger(tabId)) return;
  try {
    await chrome.tabs.sendMessage(tabId, message);
  } catch {
  }
}
async function hasOffscreenDocument() {
  try {
    const contexts = await chrome.runtime.getContexts({
      contextTypes: ["OFFSCREEN_DOCUMENT"],
      documentUrls: [chrome.runtime.getURL(OFFSCREEN_URL)]
    });
    return contexts.length > 0;
  } catch {
    return false;
  }
}
async function ensureOffscreenDocument() {
  if (await hasOffscreenDocument()) return;
  if (state.offscreenCreating) {
    await state.offscreenCreating;
    return;
  }
  state.offscreenCreating = chrome.offscreen.createDocument({
    url: OFFSCREEN_URL,
    reasons: OFFSCREEN_REASONS,
    justification: "\u6355\u83B7\u5F53\u524D\u6807\u7B7E\u9875\u58F0\u97F3\u5E76\u5728\u672C\u5730\u56DE\u653E\uFF0C\u540C\u65F6\u5206\u6BB5\u8BC6\u522B\u8BED\u97F3\u4EE5\u751F\u6210\u5B9E\u65F6\u7FFB\u8BD1\u5B57\u5E55\u3002"
  }).catch((error) => {
    if (!/single offscreen document/i.test(String(error && error.message))) throw error;
  }).finally(() => {
    state.offscreenCreating = null;
  });
  await state.offscreenCreating;
}
async function closeOffscreenDocument() {
  try {
    if (await hasOffscreenDocument()) await chrome.offscreen.closeDocument();
  } catch {
  }
}
async function sendToOffscreen(message, timeoutMs = 5e3) {
  const timeout = new Promise((_, reject) => {
    setTimeout(() => reject(new Error("\u540E\u53F0\u97F3\u9891\u6A21\u5757\u54CD\u5E94\u8D85\u65F6")), timeoutMs);
  });
  return Promise.race([
    chrome.runtime.sendMessage({ target: "offscreen", ...message }),
    timeout
  ]);
}
async function stopLiveInternal({ reason = "user", notify = true, error = "" } = {}) {
  const live = await withLive(async () => {
    const current = state.live;
    if (current) await saveLive(null);
    return current;
  });
  try {
    await sendToOffscreen({ type: "OFFSCREEN_STOP" }, 2500);
  } catch {
  }
  await closeOffscreenDocument();
  if (live && notify) {
    await notifyTab(live.tabId, { type: "LIVE_STOPPED", reason, error: error || "" });
  }
  return { ok: true };
}
var localSttCache = { at: 0, value: null };
async function detectLocalStt(force = false) {
  if (!force && localSttCache.value && Date.now() - localSttCache.at < 2500) return localSttCache.value;
  let value;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 1300);
    let data = null;
    try {
      const response = await fetch(LOCAL_STT.healthUrl, { method: "GET", signal: controller.signal, cache: "no-store" });
      if (response.ok) data = await response.json().catch(() => null);
    } finally {
      clearTimeout(timer);
    }
    if (data && (data.ok === true || data.status === "ok") && data.engine === "sensevoice") {
      value = {
        ok: true,
        engine: "sensevoice",
        model: LOCAL_STT.model,
        modelName: data.modelName || "SenseVoiceSmall",
        name: data.name || "yimu-local-stt",
        version: data.version || "",
        baseUrl: LOCAL_STT.baseUrl,
        endpoint: `${LOCAL_STT.baseUrl}/audio/transcriptions`,
        provider: data.provider || "cpu",
        translate: Boolean(data.translate),
        translateModel: data.translateModel || "",
        translateModelName: data.translateModelName || ""
      };
    } else {
      value = { ok: false, error: "\u672C\u5730\u8BED\u97F3\u8BC6\u522B\u670D\u52A1\u672A\u8FD4\u56DE\u6709\u6548\u54CD\u5E94" };
    }
  } catch {
    value = { ok: false, error: "\u672A\u68C0\u6D4B\u5230\u672C\u5730\u8BED\u97F3\u8BC6\u522B\u670D\u52A1" };
  }
  localSttCache.at = Date.now();
  localSttCache.value = value;
  return value;
}
async function handleStartLive(message) {
  const tabId = Number(message.tabId);
  if (!Number.isInteger(tabId)) {
    return { ok: false, error: "\u7F3A\u5C11\u6807\u7B7E\u9875\u4FE1\u606F\uFF0C\u8BF7\u5173\u95ED\u5F39\u7A97\u540E\u91CD\u8BD5" };
  }
  const storedSettings = await getSettings();
  let settings = storedSettings;
  if (!getSttConfig(settings).ok) {
    const local = await detectLocalStt(true);
    if (local.ok) {
      settings = withLocalStt(storedSettings);
      console.info("[\u8BD1\u5E55] local speech recognition ready, using", LOCAL_STT.baseUrl, local.modelName);
    }
  }
  const stt = getSttConfig(settings);
  if (!stt.ok) {
    return {
      ok: false,
      code: "stt_config",
      error: `AI \u542C\u8BD1\u5C1A\u672A\u5C31\u7EEA\uFF1A\u7F3A\u5C11${stt.missing.join("\u3001")}\u3002\u53EF\u5728\u8BBE\u7F6E\u4E2D\u914D\u7F6E\u8BED\u97F3\u8BC6\u522B\uFF0C\u6216\u5148\u8FD0\u884C local-stt/start.bat \u542F\u52A8\u672C\u5730\u6A21\u578B\uFF08\u514D Key\uFF09\u3002`
    };
  }
  if (state.live && state.live.active) {
    await stopLiveInternal({ reason: "restart", notify: true });
  }
  try {
    await ensureContent(tabId);
  } catch (error) {
    return { ok: false, error: error.message };
  }
  await notifyTab(tabId, { type: "LIVE_PREPARE" });
  await withLive(
    () => saveLive({
      tabId,
      active: true,
      phase: "starting",
      startedAt: Date.now(),
      updatedAt: Date.now(),
      count: 0,
      error: "",
      degraded: false
    })
  );
  try {
    const streamId = await new Promise((resolve, reject) => {
      try {
        chrome.tabCapture.getMediaStreamId({ targetTabId: tabId }, (id) => {
          const lastError = chrome.runtime.lastError;
          if (lastError) reject(new Error(lastError.message || "\u65E0\u6CD5\u83B7\u53D6\u6807\u7B7E\u9875\u97F3\u9891\u6D41"));
          else if (!id) reject(new Error("\u65E0\u6CD5\u83B7\u53D6\u6807\u7B7E\u9875\u97F3\u9891\u6D41"));
          else resolve(id);
        });
      } catch (error) {
        reject(error);
      }
    });
    await ensureOffscreenDocument();
    const response = await sendToOffscreen(
      { type: "OFFSCREEN_START", tabId, streamId, settings },
      9e3
    );
    if (!response || !response.ok) throw new Error(response && response.error || "\u5F00\u542F\u542C\u8BD1\u5931\u8D25");
  } catch (error) {
    const raw = error && error.message || "\u5F00\u542F\u542C\u8BD1\u5931\u8D25";
    const message2 = /invoked|activeTab|permission/i.test(raw) ? "\u6D4F\u89C8\u5668\u8FD8\u6CA1\u6709\u6388\u4E88\u5F53\u524D\u6807\u7B7E\u9875\u7684\u6355\u83B7\u6743\u9650\u3002\u8BF7\u70B9\u51FB\u5DE5\u5177\u680F\u7684\u8BD1\u5E55\u56FE\u6807\uFF08\u6216\u6309 Alt+Shift+Y\uFF09\u91CD\u65B0\u5F00\u542F" : raw;
    await withLive(() => saveLive(null));
    await closeOffscreenDocument();
    await notifyTab(tabId, {
      type: "LIVE_STOPPED",
      reason: "error",
      error: message2
    });
    return { ok: false, error: message2 };
  }
  await withLive(async () => {
    const current = state.live;
    if (current && current.tabId === tabId && current.phase === "starting") {
      await saveLive({ ...current, phase: "listening", updatedAt: Date.now() });
    }
  });
  return { ok: true };
}
async function handleOffscreenStatus(message) {
  return withLive(async () => {
    const live = state.live;
    if (!live || live.tabId !== message.tabId) return { ok: true };
    const hadError = Boolean(live.error);
    const next = {
      ...live,
      phase: typeof message.phase === "string" ? message.phase : live.phase,
      error: typeof message.error === "string" ? message.error : live.error || "",
      updatedAt: Date.now()
    };
    if (Number.isInteger(message.count)) next.count = Math.max(Number(next.count) || 0, message.count);
    await saveLive(next);
    if (next.error || hadError) {
      await notifyTab(next.tabId, { type: "LIVE_STATUS", phase: next.phase, error: next.error });
    }
    return { ok: true };
  });
}
async function handleOffscreenSubtitle(message) {
  return withLive(async () => {
    const live = state.live;
    if (!live || live.tabId !== message.tabId) return { ok: true };
    const now = Date.now();
    const next = {
      ...live,
      phase: "listening",
      count: (Number(live.count) || 0) + 1,
      error: "",
      degraded: Boolean(message.degraded),
      updatedAt: now,
      lastSubtitleAt: now
    };
    await saveLive(next);
    await notifyTab(next.tabId, {
      type: "LIVE_SUBTITLE",
      seq: message.seq,
      original: message.original,
      translation: message.translation,
      degraded: Boolean(message.degraded)
    });
    return { ok: true };
  });
}
async function handleOffscreenStopped(message) {
  return withLive(async () => {
    const live = state.live;
    if (!live || live.tabId !== message.tabId) {
      await closeOffscreenDocument();
      return { ok: true };
    }
    await saveLive(null);
    await closeOffscreenDocument();
    await notifyTab(live.tabId, {
      type: "LIVE_STOPPED",
      reason: message.reason || "stopped",
      error: message.error || ""
    });
    return { ok: true };
  });
}
var HANDLERS = {
  ENSURE_CONTENT: async (message) => {
    await ensureContent(Number(message.tabId));
    return { ok: true };
  },
  TRANSLATE_TEXTS: handleTranslate,
  DETECT_LOCAL_STT: async (message) => {
    const local = await detectLocalStt(Boolean(message && message.force));
    return { ok: true, local };
  },
  START_LIVE: handleStartLive,
  STOP_LIVE: async () => stopLiveInternal({ reason: "user", notify: true }),
  GET_LIVE_STATE: async () => {
    await ready;
    return { ok: true, live: state.live };
  },
  CONTENT_HELLO: async (message, sender) => {
    await ready;
    const tabId = sender && sender.tab && sender.tab.id;
    if (Number.isInteger(tabId) && state.live && state.live.tabId === tabId) {
      return { ok: true, live: state.live };
    }
    return { ok: true, live: null };
  },
  OFFSCREEN_STATUS: handleOffscreenStatus,
  OFFSCREEN_SUBTITLE: handleOffscreenSubtitle,
  OFFSCREEN_STOPPED: handleOffscreenStopped
};
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (!message || typeof message !== "object" || message.target === "offscreen") return void 0;
  const handler = HANDLERS[message.type];
  if (!handler) return void 0;
  Promise.resolve(handler(message, sender)).then((response) => sendResponse(response)).catch((error) => {
    console.warn("[\u8BD1\u5E55] handler failed", message.type, error);
    sendResponse({ ok: false, error: error && error.message || "\u64CD\u4F5C\u5931\u8D25" });
  });
  return true;
});
function setupContextMenu() {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: "yimu-translate-selection",
      title: "\u7528\u8BD1\u5E55\u7FFB\u8BD1\u6240\u9009\u6587\u672C",
      contexts: ["selection"]
    });
  });
}
function setupSidePanel() {
  if (!chrome.sidePanel || typeof chrome.sidePanel.setPanelBehavior !== "function") return;
  try {
    chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch((error) => console.warn("[\u8BD1\u5E55] side panel behavior setup failed", error));
  } catch (error) {
    console.warn("[\u8BD1\u5E55] side panel API unavailable", error);
  }
}
chrome.runtime.onInstalled.addListener(() => {
  setupContextMenu();
  setupSidePanel();
});
setupSidePanel();
chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId !== "yimu-translate-selection" || !tab || !Number.isInteger(tab.id)) return;
  const text = String(info.selectionText || "").trim().slice(0, 2e3);
  if (!text) return;
  try {
    await ensureContent(tab.id);
    await chrome.tabs.sendMessage(tab.id, { type: "SHOW_SELECTION_CARD", text });
  } catch {
  }
});
chrome.tabs.onRemoved.addListener(async (tabId) => {
  await ready;
  if (state.live && state.live.tabId === tabId) {
    await stopLiveInternal({ reason: "tab_closed", notify: false });
  }
});
