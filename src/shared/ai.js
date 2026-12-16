import {
  FREE_LANG_MAP,
  LOCAL_TRANSLATE,
  getAiConfig,
  getSttConfig,
  languageLabel,
  normalizeSettings,
  resolveEndpoint,
  sameLanguage,
  toSttLanguage,
} from './config.js';

const AI_CHUNK_ITEMS = 24;
const AI_CHUNK_CHARS = 3200;
const FREE_CHUNK_CHARS = 450;

const DOMAIN_GUIDES = {
  text: '这是用户输入的普通文本，请追求准确、自然、通顺。',
  selection: '这是用户在网页上选中的文本，可能是句子、段落、标题或菜单项，请准确、自然地翻译。',
  page: '这是网页正文的一个段落或界面文案，请保持术语一致、行文自然；标题和按钮尽量简洁。',
  subtitle:
    '这是视频字幕，可能是一句台词或旁白。请译得简短、口语化、符合语境，适合观众一眼读完；不要添加引号、注释、说话人标签或原文。',
  live:
    '这是视频实时语音的识别转写，可能包含口语碎片、同音错词和断句问题。请结合前文语境顺译成自然口语，句子简短；如遇纯乱码或与讲话无关的噪声，输出空字符串。',
  stream:
    '这是直播聊天、弹幕或评论区里快速滚动的短消息，口语化、碎片多。请译得简短自然、符合聊天语境；保留 @用户名、表情符号、数字和链接原样，不要合并不同条目，也不要添加解释。',
};

export class AiError extends Error {
  constructor(message, { status = 0, code = 'ai_error', fatal = false, cause } = {}) {
    super(message, cause ? { cause } : undefined);
    this.name = 'AiError';
    this.status = status;
    this.code = code;
    this.fatal = fatal;
  }
}

export function isAbortError(error) {
  return Boolean(error && (error.name === 'AbortError' || error.code === 'aborted'));
}

function abortError() {
  return new DOMException('The operation was aborted.', 'AbortError');
}

const NAMED_ENTITIES = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
};

export function decodeEntities(text) {
  return String(text == null ? '' : text).replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, code) => {
    if (code[0] === '#') {
      const point = code[1].toLowerCase() === 'x' ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
      if (Number.isFinite(point) && point > 0 && point <= 0x10ffff) {
        try {
          return String.fromCodePoint(point);
        } catch {
          return match;
        }
      }
      return match;
    }
    const named = NAMED_ENTITIES[code.toLowerCase()];
    return named !== undefined ? named : match;
  });
}

function describeHttpError(status, bodyText, who) {
  let detail = '';
  try {
    const parsed = JSON.parse(bodyText);
    detail =
      (parsed && parsed.error && (typeof parsed.error === 'string' ? parsed.error : parsed.error.message)) ||
      (parsed && parsed.message) ||
      '';
  } catch {
    detail = String(bodyText || '')
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 120);
  }
  let base;
  if (status === 400) base = '请求参数有误（400）';
  else if (status === 401) base = 'API Key 无效或已过期（401）';
  else if (status === 402) base = '账户余额不足（402）';
  else if (status === 403) base = '没有访问权限（403）';
  else if (status === 404) base = '接口地址或模型名称有误（404）';
  else if (status === 408) base = '请求超时（408）';
  else if (status === 413) base = '音频文件过大（413）';
  else if (status === 429) base = '请求过于频繁或额度不足（429）';
  else if (status >= 500) base = `服务暂时不可用（${status}）`;
  else base = `请求失败（${status}）`;
  const prefix = who ? `${who}：` : '';
  const suffix = detail ? ` · ${String(detail).replace(/\s+/g, ' ').slice(0, 150)}` : '';
  return `${prefix}${base}${suffix}`;
}

const FATAL_STATUS = new Set([400, 401, 402, 403, 404, 405, 406, 413, 414, 415, 422]);

async function request(url, options = {}, { timeoutMs = 30000, signal, who = 'AI 服务' } = {}) {
  if (!url) throw new AiError('缺少请求地址，请检查设置', { code: 'config', fatal: true });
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
    signal.addEventListener('abort', onAbort, { once: true });
  }

  try {
    let response;
    let text;
    try {
      response = await fetch(url, { ...options, signal: controller.signal });
      text = await response.text();
    } catch (error) {
      if (signal && signal.aborted) throw abortError();
      if (timedOut) throw new AiError(`${who}请求超时，请检查网络后重试`, { code: 'timeout' });
      throw new AiError(`无法连接${who}，请检查网络与 Base URL`, { code: 'network' });
    }

    if (!response.ok) {
      throw new AiError(describeHttpError(response.status, text, who), {
        status: response.status,
        code: response.status === 429 ? 'rate_limit' : `http_${response.status}`,
        fatal: FATAL_STATUS.has(response.status),
      });
    }

    let data;
    try {
      data = JSON.parse(text);
    } catch {
      throw new AiError(`${who}返回了无法解析的内容，请确认接口兼容 OpenAI 格式`, { code: 'bad_json' });
    }
    return { data, text, status: response.status };
  } finally {
    clearTimeout(timer);
    if (signal) signal.removeEventListener('abort', onAbort);
  }
}

export function stripCodeFences(content) {
  return String(content || '')
    .trim()
    .replace(/^```(?:json|JSON)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
}

function extractMessageContent(data) {
  const message = data && data.choices && data.choices[0] && data.choices[0].message;
  if (message) {
    const content = message.content;
    if (typeof content === 'string') return content;
    if (Array.isArray(content)) {
      return content
        .map((part) => (typeof part === 'string' ? part : part && typeof part.text === 'string' ? part.text : ''))
        .join('');
    }
  }
  if (data && data.error) {
    const detail = typeof data.error === 'string' ? data.error : data.error.message || '';
    throw new AiError(`AI 服务返回错误${detail ? `：${String(detail).slice(0, 160)}` : ''}`, { code: 'api_error' });
  }
  return '';
}

async function chatCompletion(settings, system, user, options = {}) {
  const config = getAiConfig(settings);
  if (!config.ok) {
    throw new AiError(`AI 翻译尚未配置完整：缺少${config.missing.join('、')}，请到设置中补全`, {
      code: 'config',
      fatal: true,
    });
  }
  const headers = { 'Content-Type': 'application/json' };
  if (config.apiKey) headers.Authorization = `Bearer ${config.apiKey}`;
  const { data } = await request(
    config.endpoint,
    {
      method: 'POST',
      headers,
      body: JSON.stringify({
        model: config.model,
        temperature: options.temperature === undefined ? 0.2 : options.temperature,
        stream: false,
        messages: [
          { role: 'system', content: system },
          { role: 'user', content: user },
        ],
      }),
    },
    { timeoutMs: options.timeoutMs || 30000, signal: options.signal, who: 'AI 翻译服务' },
  );
  const content = extractMessageContent(data);
  if (!String(content || '').trim()) {
    throw new AiError('AI 返回了空内容，请检查模型名称或稍后重试', { code: 'empty_response' });
  }
  return content.trim();
}

export function buildTranslationMessages(settings, texts, { domain = 'text', context = '' } = {}) {
  const s = normalizeSettings(settings);
  const guide = DOMAIN_GUIDES[domain] || DOMAIN_GUIDES.text;
  const target = `${languageLabel(s.targetLang)}（${s.targetLang}）`;
  const system = [
    `你是“译幕”翻译引擎，擅长把任意语言翻译成${target}。`,
    guide,
    '通用规则：保持原意、语气和术语一致；保留数字、URL、代码、占位符与专有名词；不要合并或拆分条目；不要把译文翻译回原文。',
    '你只能输出一个 JSON 对象，格式为 {"translations": ["译文1", "译文2"]}，不要输出 Markdown 代码块或任何额外说明。translations 数组的长度必须与输入 texts 完全一致，顺序一一对应。',
  ].join('\n');
  const payload = { texts };
  if (context) payload.context = String(context).slice(-600);
  const user = `请翻译以下 JSON 中的 texts：\n${JSON.stringify(payload)}`;
  return [
    { role: 'system', content: system },
    { role: 'user', content: user },
  ];
}

function cleanPlainSingle(raw) {
  let text = stripCodeFences(raw).trim();
  if (text.length >= 2 && text.startsWith('"') && text.endsWith('"')) {
    try {
      const parsed = JSON.parse(text);
      if (typeof parsed === 'string') text = parsed;
    } catch {
      text = text.slice(1, -1);
    }
  }
  return text.trim();
}

export function parseTranslationsPayload(content, expectedCount) {
  const raw = stripCodeFences(content);
  let parsed;
  let parseOk = false;
  try {
    parsed = JSON.parse(raw);
    parseOk = true;
  } catch {
    const objectStart = raw.indexOf('{');
    const objectEnd = raw.lastIndexOf('}');
    if (objectStart >= 0 && objectEnd > objectStart) {
      try {
        parsed = JSON.parse(raw.slice(objectStart, objectEnd + 1));
        parseOk = true;
      } catch {
        parseOk = false;
      }
    }
    if (!parseOk) {
      const arrayStart = raw.indexOf('[');
      const arrayEnd = raw.lastIndexOf(']');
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
    throw new AiError('AI 返回的翻译格式不符合预期', { code: 'bad_format' });
  }

  if (list.length !== expectedCount) {
    throw new AiError(`AI 返回了 ${list.length} 条译文，预期 ${expectedCount} 条`, { code: 'bad_format' });
  }

  return list.map((item) => {
    if (typeof item === 'string') return item.trim();
    if (item == null) return '';
    if (typeof item === 'object') {
      if (typeof item.translation === 'string') return item.translation.trim();
      if (typeof item.text === 'string') return item.text.trim();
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

export async function mapLimit(items, limit, worker) {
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
    `你是专业翻译。把用户发来的文本翻译成${languageLabel(s.targetLang)}。`,
    guide,
    '只输出译文本身，不要输出解释、引号、前缀、Markdown 或 JSON。',
  ].join('\n');
  const user = options.context
    ? `前文语境（仅供参考，不要翻译）：${String(options.context).slice(-400)}\n\n待翻译文本：\n${text}`
    : text;
  const content = await chatCompletion(s, system, user, { ...options, timeoutMs: options.timeoutMs || 30000 });
  return cleanPlainSingle(content);
}

async function translateChunkWithAI(settings, entries, options) {
  const messages = buildTranslationMessages(
    settings,
    entries.map((entry) => entry.text),
    options,
  );
  try {
    const content = await chatCompletion(settings, messages[0].content, messages[1].content, {
      ...options,
      timeoutMs: options.timeoutMs || 30000,
    });
    return parseTranslationsPayload(content, entries.length);
  } catch (error) {
    if (!error || error.code !== 'bad_format') throw error;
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

/**
 * Split long text into <= max-char chunks at natural boundaries.
 * Each chunk keeps the whitespace that followed it in the source ("after")
 * so translations can be rejoined without losing paragraph breaks.
 */
export function chunkForFree(text, max = FREE_CHUNK_CHARS) {
  const source = String(text == null ? '' : text);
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
        if (ch === '\n' || ch === '\r') {
          // Keep the newline for the "after" separator so paragraph breaks survive rejoining.
          cut = k;
          break;
        }
      }
      if (cut > 0) {
        end = start + cut;
      } else {
        const space = windowText.lastIndexOf(' ');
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
  const detail = String((data && (data.responseDetails || (data.responseData && data.responseData.translatedText))) || '');
  const combined = `${detail} ${status}`;
  if (status === 429 || /quota|too many|available free translations|limit/i.test(combined)) {
    return {
      message: '免费翻译额度已用完或请求过于频繁，请稍后再试，或在设置中切换到 AI 引擎',
      code: 'free_quota',
      fatal: false,
    };
  }
  if (/invalid language pair|not supported|language/i.test(detail)) {
    return { message: '免费引擎暂不支持该语言组合，请切换语言或改用 AI 引擎', code: 'free_language', fatal: false };
  }
  return {
    message: '免费翻译服务暂时不可用，请稍后重试，或在设置中切换到 AI 引擎',
    code: 'free_error',
    fatal: false,
  };
}

async function translateMyMemoryChunk(settings, text, options = {}) {
  const s = normalizeSettings(settings);
  const source = s.sourceLang === 'auto' ? 'Autodetect' : FREE_LANG_MAP[s.sourceLang] || s.sourceLang;
  const target = FREE_LANG_MAP[s.targetLang] || s.targetLang;
  const params = new URLSearchParams({ q: text, langpair: `${source}|${target}` });
  const url = `https://api.mymemory.translated.net/get?${params.toString()}`;
  let data;
  try {
    const response = await request(url, { method: 'GET' }, { timeoutMs: 18000, signal: options.signal, who: '免费翻译服务' });
    data = response.data;
  } catch (error) {
    if (isAbortError(error)) throw error;
    if (error && (error.status === 429 || (error.code === 'http_429' && error.status !== 401))) {
      const friendly = freeErrorMessage(429, null);
      throw new AiError(friendly.message, { status: 429, code: friendly.code, fatal: false });
    }
    throw error;
  }

  const status = Number(data && data.responseStatus);
  const raw = data && data.responseData ? data.responseData.translatedText : null;
  if (status !== 200 || typeof raw !== 'string') {
    const friendly = freeErrorMessage(status || 502, data);
    throw new AiError(friendly.message, { status: status || 502, code: friendly.code, fatal: friendly.fatal });
  }
  const translated = decodeEntities(raw).trim();
  if (
    !translated ||
    /MYMEMORY WARNING|USED ALL AVAILABLE FREE TRANSLATIONS|QUERY LENGTH LIMIT EXCEEDED|PLEASE SELECT TWO DISTINCT LANGUAGES|INVALID LANGUAGE PAIR/i.test(
      translated,
    )
  ) {
    const friendly = freeErrorMessage(429, { responseDetails: translated });
    throw new AiError(friendly.message, { status: 429, code: friendly.code, fatal: false });
  }
  return translated;
}

function joinFreeTranslations(translations, chunks, targetLang) {
  if (translations.length === 1) return translations[0];
  const tight = ['zh-CN', 'zh-TW', 'ja', 'th'].includes(targetLang);
  let output = '';
  translations.forEach((translated, index) => {
    output += translated;
    if (index < translations.length - 1) {
      const after = chunks[index].after || '';
      if (after.includes('\n')) output += '\n';
      else if (!tight && after) output += ' ';
    }
  });
  return output;
}

/** Translate one chunk through Google's public translate endpoint (fallback free provider). */
async function translateGoogleChunk(settings, text, options = {}) {
  const s = normalizeSettings(settings);
  const source = s.sourceLang === 'auto' ? 'auto' : FREE_LANG_MAP[s.sourceLang] || s.sourceLang;
  const target = FREE_LANG_MAP[s.targetLang] || s.targetLang;
  const params = new URLSearchParams({ client: 'gtx', sl: source, tl: target, dt: 't', q: text });
  const url = `https://translate.googleapis.com/translate_a/single?${params.toString()}`;
  let data;
  try {
    const response = await request(url, { method: 'GET' }, { timeoutMs: 12000, signal: options.signal, who: '免费翻译服务' });
    data = response.data;
  } catch (error) {
    if (isAbortError(error)) throw error;
    if (error && (error.status === 429 || error.status === 403)) {
      const friendly = freeErrorMessage(429, null);
      throw new AiError(friendly.message, { status: error.status, code: friendly.code, fatal: false });
    }
    if (error && error.status === 400) {
      throw new AiError('免费引擎暂不支持该语言组合，请切换语言或改用 AI 引擎', {
        status: 400,
        code: 'free_language',
        fatal: false,
      });
    }
    throw error;
  }
  const segments = Array.isArray(data) && Array.isArray(data[0]) ? data[0] : null;
  if (!segments) {
    throw new AiError('免费翻译服务返回了无法解析的内容，请稍后重试，或在设置中切换到 AI 引擎', {
      status: 502,
      code: 'free_error',
      fatal: false,
    });
  }
  const translated = decodeEntities(
    segments.map((part) => (Array.isArray(part) && typeof part[0] === 'string' ? part[0] : '')).join(''),
  ).trim();
  if (!translated) {
    throw new AiError('免费翻译服务返回了空结果，请稍后重试，或在设置中切换到 AI 引擎', {
      status: 502,
      code: 'free_error',
      fatal: false,
    });
  }
  return translated;
}

const FREE_QUOTA_COOLDOWN_MS = 10 * 60 * 1000;
const FREE_ERROR_COOLDOWN_MS = 20 * 1000;
const FREE_GOOGLE_QUOTA_COOLDOWN_MS = 60 * 1000;

const FREE_PROVIDERS = [
  {
    id: 'mymemory',
    label: 'MyMemory',
    translate: translateMyMemoryChunk,
    quotaCooldownMs: FREE_QUOTA_COOLDOWN_MS,
    errorCooldownMs: FREE_ERROR_COOLDOWN_MS,
  },
  {
    id: 'google',
    label: 'Google',
    translate: translateGoogleChunk,
    quotaCooldownMs: FREE_GOOGLE_QUOTA_COOLDOWN_MS,
    errorCooldownMs: FREE_ERROR_COOLDOWN_MS,
  },
];

/** provider id -> { until, error } — a failed provider is skipped for a short cooldown. */
const freeProviderHealth = new Map();
let lastFreeFailure = null;

function resetFreeProviderHealth() {
  freeProviderHealth.clear();
  lastFreeFailure = null;
}

function isFreeProviderReady(provider, now = Date.now()) {
  const entry = freeProviderHealth.get(provider.id);
  return !entry || entry.until <= now;
}

function markFreeProviderFailure(provider, error) {
  const code = error && error.code;
  if (code === 'free_language') return;
  const ms = code === 'free_quota' ? provider.quotaCooldownMs : provider.errorCooldownMs;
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
  const details = Array.from(new Set(errors.map((error) => (error && error.message) || '未知错误'))).join('；');
  const message = `免费翻译暂不可用（已尝试 ${triedLabels.join('、')}）：${details}`;
  return new AiError(message, {
    status: (last && last.status) || 0,
    code: codes.includes('free_quota') ? 'free_quota' : (last && last.code) || 'free_error',
    fatal: false,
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
  if (!chunks.length) return '';
  const translatedChunks = [];
  for (let i = 0; i < chunks.length; i += 1) {
    const translated = await translateFreeChunk(settings, chunks[i].text, options);
    translatedChunks.push(translated);
  }
  return joinFreeTranslations(translatedChunks, chunks, settings.targetLang);
}

/* -------------------------------------------------------------------------- */
/*  Local offline translation (NLLB-200 via local-stt /v1/translate)           */
/*  免费引擎优先走本机，不消耗任何云端额度；本机不可用时才回退 MyMemory/Google        */
/* -------------------------------------------------------------------------- */

const LOCAL_TRANSLATE_TIMEOUT_MS = 20000;
const LOCAL_TRANSLATE_COOLDOWN_MS = 4000;
const LOCAL_TRANSLATE_OLD_COOLDOWN_MS = 15000;
const LOCAL_TRANSLATE_BATCH_ITEMS = 40;
const LOCAL_TRANSLATE_BATCH_CHARS = 3600;

const localTranslateState = { downUntil: 0, lastError: null };

function resetLocalTranslateState() {
  localTranslateState.downUntil = 0;
  localTranslateState.lastError = null;
}

function failLocalTranslate(error) {
  const status = error && error.status;
  let cooldownMs = LOCAL_TRANSLATE_COOLDOWN_MS;
  let friendly;
  if (status === 404) {
    cooldownMs = LOCAL_TRANSLATE_OLD_COOLDOWN_MS;
    friendly = new AiError('本机翻译服务版本过旧（缺少 /v1/translate），请重启 local-stt（关闭原窗口后重新运行 start.bat）', {
      status: 404,
      code: 'local_old',
      fatal: false,
    });
  } else if (status === 503) {
    friendly = new AiError('本机翻译模型未加载，请重启 local-stt（start.bat）或检查翻译模型文件', {
      status: 503,
      code: 'local_unavailable',
      fatal: false,
    });
  } else if (error && (error.code === 'network' || error.code === 'timeout')) {
    friendly = new AiError('本机翻译服务未启动或无法连接（请双击 local-stt/start.bat 启动）', {
      status: 0,
      code: 'local_unavailable',
      fatal: false,
    });
  } else {
    friendly = new AiError(`本机翻译失败：${(error && error.message) || '未知错误'}`, {
      status: status || 0,
      code: 'local_translate',
      fatal: false,
    });
  }
  localTranslateState.downUntil = Date.now() + cooldownMs;
  localTranslateState.lastError = friendly;
  return friendly;
}

/**
 * Translate the whole batch with the local NLLB service.
 * Long texts are split into chunks (same chunkForFree rules as the cloud path)
 * and sent together so a page / chat burst only costs one or two localhost calls.
 */
async function translateTextsWithLocal(s, strings, options = {}) {
  if (localTranslateState.downUntil > Date.now()) {
    throw (
      localTranslateState.lastError ||
      new AiError('本机翻译服务暂不可用', { code: 'local_unavailable', fatal: false })
    );
  }
  const perString = strings.map((text) => (text.trim() ? chunkForFree(text) : []));
  const flatTexts = [];
  perString.forEach((chunks) => chunks.forEach((chunk) => flatTexts.push(chunk.text)));
  if (!flatTexts.length) return strings.map(() => '');

  const translatedFlat = new Array(flatTexts.length).fill('');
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
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              texts: batchTexts,
              source: s.sourceLang === 'auto' ? 'auto' : s.sourceLang,
              target: s.targetLang,
            }),
          },
          { timeoutMs: LOCAL_TRANSLATE_TIMEOUT_MS, signal: options.signal, who: '本机翻译服务' },
        );
        data = response.data;
      } catch (error) {
        if (isAbortError(error)) throw error;
        throw failLocalTranslate(error);
      }
      const translations = data && Array.isArray(data.translations) ? data.translations : null;
      if (!translations || translations.length !== batchTexts.length) {
        throw failLocalTranslate(new AiError('本机翻译服务返回格式有误', { status: 502, code: 'local_bad_response' }));
      }
      batchIndexes.forEach((flatIndex, position) => {
        const value = translations[position];
        translatedFlat[flatIndex] = typeof value === 'string' ? value : '';
      });
    }
  } catch (error) {
    if (isAbortError(error)) throw error;
    if (error && error.code && String(error.code).startsWith('local_')) throw error;
    throw failLocalTranslate(error);
  }
  localTranslateState.downUntil = 0;
  localTranslateState.lastError = null;

  const outputs = [];
  let flatPos = 0;
  perString.forEach((chunks) => {
    if (!chunks.length) {
      outputs.push('');
      return;
    }
    const translatedChunks = translatedFlat.slice(flatPos, flatPos + chunks.length);
    flatPos += chunks.length;
    outputs.push(joinFreeTranslations(translatedChunks, chunks, s.targetLang));
  });
  return outputs;
}

function combineLocalCloudError(localError, cloudError) {
  const base = (cloudError && cloudError.message) || '翻译服务暂不可用';
  const local = (localError && localError.message) || '';
  return new AiError(`${base}；${local}（运行 local-stt/start.bat 可启用本机翻译，不再受额度限制）`, {
    status: (cloudError && cloudError.status) || 0,
    code: (cloudError && cloudError.code) || 'free_or_local',
    fatal: false,
  });
}

/**
 * Translate an array of strings using the configured engine.
 * Returns an array of the same length and order.
 */
export async function translateTexts(settings, texts, options = {}) {
  if (!Array.isArray(texts)) throw new AiError('翻译内容格式有误', { code: 'bad_input' });
  if (!texts.length) return [];
  const s = normalizeSettings(settings);
  const strings = texts.map((text) => String(text == null ? '' : text));
  const optionsSafe = {
    domain: options.domain || 'text',
    context: options.context || '',
    signal: options.signal,
    concurrency: options.concurrency,
  };

  const finalize = (values) =>
    values.map((translated, index) => {
      const value = typeof translated === 'string' ? translated.trim() : '';
      if (value) return value;
      if (optionsSafe.domain === 'live') return '';
      return strings[index];
    });

  if (s.engine === 'ai') {
    const raw = await translateWithAI(s, strings, optionsSafe);
    return finalize(raw);
  }

  // 免费引擎：本机翻译优先（零额度、离线）；本机不可用时回退 MyMemory / Google 公共接口。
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
    raw = await mapLimit(strings, optionsSafe.concurrency || 3, (text) =>
      text.trim() ? translateWithFree(s, text, optionsSafe) : '',
    );
  } catch (error) {
    if (isAbortError(error)) throw error;
    throw combineLocalCloudError(localError, error);
  }
  return finalize(raw);
}

/** Shorten a source string for prompt context. */
export function trimContext(uint) {
  return String(uint || '').replace(/\s+/g, ' ').trim().slice(-480);
}

export function cleanTranscript(raw) {
  let text = String(raw || '');
  text = text
    .replace(/[♪♫♩♬]+/g, ' ')
    .replace(/\[(?:music|applause|laughter|silence|blank_audio|inaudible|音乐|掌声|笑声|静音|无声|听不清)\]/gi, ' ')
    .replace(/\((?:music|applause|laughter|silence|音乐|掌声|笑声)\)/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!text) return '';
  if (
    /^[\[\(（【]?\s*(?:music|applause|laughter|silence|blank[_\s]?audio|inaudible|音乐|掌声|笑声|静音|无声|听不清)\s*[\]\)）】]?$/i.test(
      text,
    )
  ) {
    return '';
  }
  return text;
}

/**
 * Send one audio segment to an OpenAI-compatible /audio/transcriptions endpoint.
 */
export async function transcribeAudio(settings, blob, options = {}) {
  const s = normalizeSettings(settings);
  const config = getSttConfig(s);
  if (!config.ok) {
    throw new AiError(`语音识别尚未配置：缺少${config.missing.join('、')}，请到设置中补全`, {
      code: 'stt_config',
      fatal: true,
    });
  }
  const form = new FormData();
  const filename = options.filename || 'audio.webm';
  form.append('file', blob, filename);
  form.append('model', config.model);
  form.append('response_format', 'json');
  const language = toSttLanguage(s.sourceLang);
  if (language) form.append('language', language);

  const headers = {};
  if (config.apiKey) headers.Authorization = `Bearer ${config.apiKey}`;
  const { data } = await request(
    config.endpoint,
    { method: 'POST', headers, body: form },
    { timeoutMs: options.timeoutMs || 45000, signal: options.signal, who: '语音识别服务' },
  );
  let text = '';
  if (data && typeof data.text === 'string') text = data.text;
  else if (data && Array.isArray(data.segments)) text = data.segments.map((seg) => (seg && seg.text) || '').join('');
  else if (data && typeof data.transcription === 'string') text = data.transcription;
  return cleanTranscript(text);
}

/**
 * Quick connection test used by the settings panel.
 */
export async function testConnection(settings, options = {}) {
  const s = normalizeSettings(settings);
  const started = Date.now();
  try {
    const result = await translateTexts(s, ['Hello, nice to meet you.'], {
      domain: 'text',
      signal: options.signal,
    });
    return {
      ok: true,
      sample: result[0],
      ms: Date.now() - started,
      engine: s.engine,
      model: s.engine === 'ai' ? s.chatModel : 'MyMemory',
    };
  } catch (error) {
    return {
      ok: false,
      error: error && error.message ? error.message : '连接失败',
      code: error && error.code ? error.code : 'error',
      ms: Date.now() - started,
      engine: s.engine,
      model: s.engine === 'ai' ? s.chatModel : 'MyMemory',
    };
  }
}

/** Exported for unit tests. */
export const __internals = {
  request,
  translateMyMemoryChunk,
  translateGoogleChunk,
  translateWithFree,
  joinFreeTranslations,
  resetFreeProviderHealth,
  translateTextsWithLocal,
  resetLocalTranslateState,
  localTranslateState,
};
