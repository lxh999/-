export const APP_NAME = '译幕';
export const APP_NAME_EN = 'YIMU';
export const APP_VERSION = '1.0.0';

export const DEFAULT_SETTINGS = Object.freeze({
  engine: 'free',
  baseUrl: 'https://api.openai.com/v1',
  apiKey: '',
  chatModel: 'gpt-4o-mini',
  sttBaseUrl: '',
  sttApiKey: '',
  sttModel: 'whisper-1',
  sourceLang: 'auto',
  targetLang: 'zh-CN',
  selectionEnabled: true,
  bilingual: true,
  subtitleSize: 'md',
  subtitleTheme: 'cinema',
});

export const LANGUAGES = Object.freeze([
  { code: 'auto', label: '自动检测', stt: '' },
  { code: 'zh-CN', label: '简体中文', stt: 'zh' },
  { code: 'zh-TW', label: '繁體中文', stt: 'zh' },
  { code: 'en', label: 'English', stt: 'en' },
  { code: 'ja', label: '日本語', stt: 'ja' },
  { code: 'ko', label: '한국어', stt: 'ko' },
  { code: 'es', label: 'Español', stt: 'es' },
  { code: 'fr', label: 'Français', stt: 'fr' },
  { code: 'de', label: 'Deutsch', stt: 'de' },
  { code: 'ru', label: 'Русский', stt: 'ru' },
  { code: 'pt', label: 'Português', stt: 'pt' },
  { code: 'it', label: 'Italiano', stt: 'it' },
  { code: 'ar', label: 'العربية', stt: 'ar' },
  { code: 'th', label: 'ไทย', stt: 'th' },
  { code: 'vi', label: 'Tiếng Việt', stt: 'vi' },
]);

export const TARGET_LANGUAGES = Object.freeze(LANGUAGES.filter((l) => l.code !== 'auto'));

export const SUBTITLE_SIZES = Object.freeze(['sm', 'md', 'lg']);
export const SUBTITLE_THEMES = Object.freeze(['cinema', 'outline', 'paper']);

/** Local companion speech-to-text service shipped in local-stt/ (SenseVoice-Small on sherpa-onnx). */
export const LOCAL_STT = Object.freeze({
  baseUrl: 'http://127.0.0.1:8765/v1',
  healthUrl: 'http://127.0.0.1:8765/health',
  model: 'sensevoice',
  label: '本地模型（SenseVoice）',
});

/** Local offline translation served by the same companion process (NLLB-200 on CTranslate2). */
export const LOCAL_TRANSLATE = Object.freeze({
  endpoint: 'http://127.0.0.1:8765/v1/translate',
  healthUrl: 'http://127.0.0.1:8765/health',
  model: 'nllb',
  modelName: 'NLLB-200',
  label: '本机翻译模型（NLLB-200）',
});

export const PROVIDERS = Object.freeze([
  {
    id: 'openai',
    name: 'OpenAI',
    baseUrl: 'https://api.openai.com/v1',
    chatModel: 'gpt-4o-mini',
    sttModel: 'whisper-1',
    note: '翻译与听译开箱即用',
  },
  {
    id: 'deepseek',
    name: 'DeepSeek',
    baseUrl: 'https://api.deepseek.com/v1',
    chatModel: 'deepseek-chat',
    sttModel: '',
    note: '翻译性价比高；听译需另配语音识别',
  },
  {
    id: 'groq',
    name: 'Groq',
    baseUrl: 'https://api.groq.com/openai/v1',
    chatModel: 'llama-3.3-70b-versatile',
    sttModel: 'whisper-large-v3-turbo',
    note: '响应快，听译延迟低',
  },
  {
    id: 'custom',
    name: '自定义',
    baseUrl: '',
    chatModel: '',
    sttModel: '',
    note: '任意 OpenAI 兼容接口',
  },
]);

export const FREE_LANG_MAP = Object.freeze({
  'zh-CN': 'zh-CN',
  'zh-TW': 'zh-TW',
  en: 'en',
  ja: 'ja',
  ko: 'ko',
  es: 'es',
  fr: 'fr',
  de: 'de',
  ru: 'ru',
  pt: 'pt-BR',
  it: 'it',
  ar: 'ar',
  th: 'th',
  vi: 'vi',
});

export function normalizeBaseUrl(value) {
  let url = String(value == null ? '' : value).trim();
  if (!url) return '';
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(url)) url = `https://${url}`;
  url = url.replace(/\/+$/, '');
  return url;
}

export function isHttpUrl(value) {
  try {
    const url = new URL(String(value || ''));
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}

export function isLocalUrl(value) {
  try {
    const url = new URL(String(value || ''));
    return ['localhost', '127.0.0.1', '0.0.0.0', '[::1]', '::1'].includes(url.hostname);
  } catch {
    return false;
  }
}

export function resolveEndpoint(baseUrl, kind) {
  const base = normalizeBaseUrl(baseUrl);
  if (!base) return '';
  if (kind === 'chat') {
    return /\/chat\/completions$/i.test(base) ? base : `${base}/chat/completions`;
  }
  if (kind === 'stt') {
    return /\/audio\/transcriptions$/i.test(base) ? base : `${base}/audio/transcriptions`;
  }
  return base;
}

function pickString(value, fallback) {
  return typeof value === 'string' ? value.trim() : fallback;
}

function pickBool(value, fallback) {
  return typeof value === 'boolean' ? value : fallback;
}

export function normalizeSettings(raw) {
  const input = raw && typeof raw === 'object' ? raw : {};
  const merged = { ...DEFAULT_SETTINGS, ...input };

  const engine = merged.engine === 'ai' ? 'ai' : 'free';
  const sourceLang = LANGUAGES.some((l) => l.code === merged.sourceLang) ? merged.sourceLang : DEFAULT_SETTINGS.sourceLang;
  const targetLang = TARGET_LANGUAGES.some((l) => l.code === merged.targetLang)
    ? merged.targetLang
    : DEFAULT_SETTINGS.targetLang;
  const subtitleSize = SUBTITLE_SIZES.includes(merged.subtitleSize) ? merged.subtitleSize : DEFAULT_SETTINGS.subtitleSize;
  const subtitleTheme = SUBTITLE_THEMES.includes(merged.subtitleTheme)
    ? merged.subtitleTheme
    : DEFAULT_SETTINGS.subtitleTheme;

  return {
    engine,
    baseUrl: normalizeBaseUrl(merged.baseUrl) || DEFAULT_SETTINGS.baseUrl,
    apiKey: pickString(input.apiKey, DEFAULT_SETTINGS.apiKey),
    chatModel: pickString(input.chatModel, DEFAULT_SETTINGS.chatModel),
    sttBaseUrl: normalizeBaseUrl(input.sttBaseUrl !== undefined ? input.sttBaseUrl : DEFAULT_SETTINGS.sttBaseUrl),
    sttApiKey: pickString(input.sttApiKey, DEFAULT_SETTINGS.sttApiKey),
    sttModel: input.sttModel === undefined ? DEFAULT_SETTINGS.sttModel : String(input.sttModel).trim(),
    sourceLang,
    targetLang,
    selectionEnabled: pickBool(input.selectionEnabled, DEFAULT_SETTINGS.selectionEnabled),
    bilingual: pickBool(input.bilingual, DEFAULT_SETTINGS.bilingual),
    subtitleSize,
    subtitleTheme,
  };
}

export function languageLabel(code) {
  const lang = LANGUAGES.find((l) => l.code === code);
  return lang ? lang.label : code;
}

export function toSttLanguage(code) {
  const lang = LANGUAGES.find((l) => l.code === code);
  return lang ? lang.stt : '';
}

export function getAiConfig(settings) {
  const s = normalizeSettings(settings);
  const endpoint = resolveEndpoint(s.baseUrl, 'chat');
  const apiKey = s.apiKey.trim();
  const model = s.chatModel.trim();
  const missing = [];
  if (!endpoint || !isHttpUrl(endpoint)) missing.push('接口地址');
  if (!model) missing.push('文本模型');
  if (!apiKey && !isLocalUrl(endpoint)) missing.push('API Key');
  return { ok: missing.length === 0, endpoint, apiKey, model, missing };
}

export function getSttConfig(settings) {
  const s = normalizeSettings(settings);
  const rawBase = s.sttBaseUrl || s.baseUrl;
  const endpoint = resolveEndpoint(rawBase, 'stt');
  const apiKey = (s.sttApiKey || s.apiKey || '').trim();
  const model = (s.sttModel || '').trim();
  const missing = [];
  if (!endpoint || !isHttpUrl(endpoint)) missing.push('接口地址');
  if (!model) missing.push('语音识别模型');
  if (!apiKey && !isLocalUrl(endpoint)) missing.push('API Key');
  return { ok: missing.length === 0, endpoint, apiKey, model, missing, source: s };
}

export function hasSttConfig(settings) {
  return getSttConfig(settings).ok;
}

/**
 * Settings with the local companion STT applied. Used when the user has not configured any
 * speech-to-text provider but runs `local-stt` on 127.0.0.1:8765 (no API key needed).
 */
export function withLocalStt(settings) {
  const s = normalizeSettings(settings);
  return { ...s, sttBaseUrl: LOCAL_STT.baseUrl, sttApiKey: '', sttModel: LOCAL_STT.model };
}

export function sameLanguage(sourceLang, targetLang) {
  return sourceLang !== 'auto' && sourceLang === targetLang;
}

export function isCjkMostly(text) {
  const chars = String(text || '').replace(/\s+/g, '');
  if (!chars) return false;
  const cjk = chars.match(/[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff]/g);
  return Boolean(cjk && cjk.length / chars.length > 0.45);
}

/**
 * Heuristic: is this text already written in the target language's script?
 * Keeps Chinese pages from being "translated" into Chinese, Japanese into Japanese, etc.
 */
export function isMostlyTargetScript(text, targetLang) {
  const chars = String(text || '').replace(/\s+/g, '');
  if (!chars) return false;
  const total = chars.length;
  if (targetLang === 'zh-CN' || targetLang === 'zh-TW') {
    const cjk = chars.match(/[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff]/g);
    return Boolean(cjk && cjk.length / total > 0.45);
  }
  if (targetLang === 'ja') {
    const kana = chars.match(/[\u3040-\u30ff\u31f0-\u31ff]/g);
    const cjk = chars.match(/[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff]/g);
    return Boolean(kana && kana.length > 0 && (kana.length + (cjk ? cjk.length : 0)) / total > 0.4);
  }
  if (targetLang === 'ko') {
    const hangul = chars.match(/[\uac00-\ud7af\u1100-\u11ff\u3130-\u318f]/g);
    return Boolean(hangul && hangul.length / total > 0.45);
  }
  return false;
}

/**
 * Should we skip translating this text into the configured target language?
 * Avoids turning a Chinese page into "translated" Chinese or pure numbers/symbols.
 */
export function shouldSkipText(text, settings) {
  const s = normalizeSettings(settings);
  const clean = String(text || '').trim();
  if (clean.length < 2) return true;
  if (!/\p{L}/u.test(clean)) return true;
  if (/^(https?:\/\/|www\.)\S+$/i.test(clean)) return true;
  if (sameLanguage(s.sourceLang, s.targetLang)) return true;
  if (s.sourceLang === 'auto' && isMostlyTargetScript(clean, s.targetLang)) return true;
  return false;
}
