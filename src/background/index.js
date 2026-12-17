import { LOCAL_STT, getSttConfig, normalizeSettings, withLocalStt } from '../shared/config.js';
import { translateTexts } from '../shared/ai.js';

const SETTINGS_KEY = 'settings';
const LIVE_KEY = 'liveSession';
const OFFSCREEN_URL = 'offscreen.html';
const OFFSCREEN_REASONS = ['USER_MEDIA', 'AUDIO_PLAYBACK'];
const MAX_CACHE_ENTRIES = 600;

const state = {
  settings: null,
  live: null,
  cache: new Map(),
  offscreenCreating: null,
};

let markReady;
const ready = new Promise((resolve) => {
  markReady = resolve;
});

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function init() {
  try {
    const [local, session] = await Promise.all([
      chrome.storage.local.get(SETTINGS_KEY),
      chrome.storage.session.get(LIVE_KEY),
    ]);
    state.settings = normalizeSettings(local[SETTINGS_KEY]);
    if (!local[SETTINGS_KEY]) {
      await chrome.storage.local.set({ [SETTINGS_KEY]: state.settings });
    }
    const restored = session[LIVE_KEY];
    state.live = restored && restored.active ? restored : null;
  } catch (error) {
    console.warn('[译幕] background init failed', error);
    state.settings = normalizeSettings(null);
  } finally {
    markReady();
  }
}

init();

chrome.storage.onChanged.addListener((changes, areaName) => {
  if (areaName === 'local' && changes[SETTINGS_KEY]) {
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
    console.warn('[译幕] failed to persist live state', error);
  }
}

// Serialize read-modify-write cycles on the live session so concurrent offscreen messages
// (status + subtitle + silent warnings) can never overwrite a newer count/phase snapshot.
let liveChain = Promise.resolve();
function withLive(fn) {
  const run = liveChain.then(fn, fn);
  liveChain = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

function makeCacheKey(settings, text, domain, context) {
  const provider =
    settings.engine === 'ai' ? `ai:${settings.baseUrl}:${settings.chatModel}` : 'free';
  return [provider, settings.sourceLang, settings.targetLang, domain, context || '', text].join('\u0001');
}

function cacheGet(key) {
  if (!state.cache.has(key)) return undefined;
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
  const texts = Array.isArray(message.texts)
    ? message.texts.slice(0, 160).map((text) => String(text == null ? '' : text))
    : [];
  if (!texts.length) return { ok: true, translations: [] };

  const domain = ['text', 'selection', 'page', 'subtitle', 'live', 'stream'].includes(message.domain)
    ? message.domain
    : 'text';
  const context = String(message.context || '').slice(-600);
  const results = new Array(texts.length);
  const missing = [];

  texts.forEach((text, index) => {
    const key = makeCacheKey(settings, text, domain, context);
    const cached = cacheGet(key);
    if (cached !== undefined) results[index] = cached;
    else missing.push(index);
  });

  if (missing.length) {
    try {
      const started = Date.now();
      const translated = await translateTexts(
        settings,
        missing.map((index) => texts[index]),
        { domain, context, concurrency: domain === 'live' ? 1 : domain === 'stream' ? 4 : 3 },
      );
      missing.forEach((index, offset) => {
        const value = translated[offset];
        results[index] = value;
        cacheSet(makeCacheKey(settings, texts[index], domain, context), value);
      });
      if (domain !== 'live') {
        console.info(`[译幕] translated ${missing.length} segment(s) via ${settings.engine} in ${Date.now() - started}ms`);
      }
    } catch (error) {
      return {
        ok: false,
        error: (error && error.message) || '翻译失败，请稍后重试',
        code: (error && error.code) || 'error',
        fatal: Boolean(error && error.fatal),
        status: (error && error.status) || 0,
      };
    }
  }

  return { ok: true, translations: results };
}

async function pingContent(tabId) {
  try {
    const response = await chrome.tabs.sendMessage(tabId, { type: 'PING' });
    return Boolean(response && response.ok);
  } catch {
    return false;
  }
}

async function ensureContent(tabId) {
  if (!Number.isInteger(tabId)) throw new Error('缺少标签页信息');
  if (await pingContent(tabId)) return true;
  try {
    await chrome.scripting.executeScript({ target: { tabId }, files: ['content.js'] });
  } catch {
    throw new Error('当前页面不支持翻译（浏览器内置页面、扩展商店或 PDF 阅读器无法注入脚本）');
  }
  for (let attempt = 0; attempt < 8; attempt += 1) {
    await sleep(50);
    if (await pingContent(tabId)) return true;
  }
  throw new Error('脚本未能注入当前页面，请刷新页面后重试');
}

async function notifyTab(tabId, message) {
  if (!Number.isInteger(tabId)) return;
  try {
    await chrome.tabs.sendMessage(tabId, message);
  } catch {
    // The tab may have navigated or been closed; nothing else to do.
  }
}

async function hasOffscreenDocument() {
  try {
    const contexts = await chrome.runtime.getContexts({
      contextTypes: ['OFFSCREEN_DOCUMENT'],
      documentUrls: [chrome.runtime.getURL(OFFSCREEN_URL)],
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
  state.offscreenCreating = chrome.offscreen
    .createDocument({
      url: OFFSCREEN_URL,
      reasons: OFFSCREEN_REASONS,
      justification: '捕获当前标签页声音并在本地回放，同时分段识别语音以生成实时翻译字幕。',
    })
    .catch((error) => {
      if (!/single offscreen document/i.test(String(error && error.message))) throw error;
    })
    .finally(() => {
      state.offscreenCreating = null;
    });
  await state.offscreenCreating;
}

async function closeOffscreenDocument() {
  try {
    if (await hasOffscreenDocument()) await chrome.offscreen.closeDocument();
  } catch {
    // Already closed.
  }
}

async function sendToOffscreen(message, timeoutMs = 5000) {
  const timeout = new Promise((_, reject) => {
    setTimeout(() => reject(new Error('后台音频模块响应超时')), timeoutMs);
  });
  return Promise.race([
    chrome.runtime.sendMessage({ target: 'offscreen', ...message }),
    timeout,
  ]);
}

async function stopLiveInternal({ reason = 'user', notify = true, error = '' } = {}) {
  const live = await withLive(async () => {
    const current = state.live;
    if (current) await saveLive(null);
    return current;
  });
  try {
    await sendToOffscreen({ type: 'OFFSCREEN_STOP' }, 2500);
  } catch {
    // Offscreen may not be running.
  }
  await closeOffscreenDocument();
  if (live && notify) {
    await notifyTab(live.tabId, { type: 'LIVE_STOPPED', reason, error: error || '' });
  }
  return { ok: true };
}

const localSttCache = { at: 0, value: null };

/**
 * Probe the optional local speech-to-text companion (local-stt/server.py).
 * Fast localhost health check; results are cached briefly so popup polling stays cheap.
 */
async function detectLocalStt(force = false) {
  if (!force && localSttCache.value && Date.now() - localSttCache.at < 2500) return localSttCache.value;
  let value;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 1300);
    let data = null;
    try {
      const response = await fetch(LOCAL_STT.healthUrl, { method: 'GET', signal: controller.signal, cache: 'no-store' });
      if (response.ok) data = await response.json().catch(() => null);
    } finally {
      clearTimeout(timer);
    }
    if (data && (data.ok === true || data.status === 'ok') && data.engine === 'sensevoice') {
      value = {
        ok: true,
        engine: 'sensevoice',
        model: LOCAL_STT.model,
        modelName: data.modelName || 'SenseVoiceSmall',
        name: data.name || 'yimu-local-stt',
        version: data.version || '',
        baseUrl: LOCAL_STT.baseUrl,
        endpoint: `${LOCAL_STT.baseUrl}/audio/transcriptions`,
        provider: data.provider || 'cpu',
        translate: Boolean(data.translate),
        translateModel: data.translateModel || '',
        translateModelName: data.translateModelName || '',
      };
    } else {
      value = { ok: false, error: '本地语音识别服务未返回有效响应' };
    }
  } catch {
    value = { ok: false, error: '未检测到本地语音识别服务' };
  }
  localSttCache.at = Date.now();
  localSttCache.value = value;
  return value;
}

async function handleStartLive(message) {
  const tabId = Number(message.tabId);
  if (!Number.isInteger(tabId)) {
    return { ok: false, error: '缺少标签页信息，请关闭弹窗后重试' };
  }
  const storedSettings = await getSettings();
  let settings = storedSettings;
  if (!getSttConfig(settings).ok) {
    const local = await detectLocalStt(true);
    if (local.ok) {
      settings = withLocalStt(storedSettings);
      console.info('[译幕] local speech recognition ready, using', LOCAL_STT.baseUrl, local.modelName);
    }
  }
  const stt = getSttConfig(settings);
  if (!stt.ok) {
    return {
      ok: false,
      code: 'stt_config',
      error: `AI 听译尚未就绪：缺少${stt.missing.join('、')}。可在设置中配置语音识别，或先运行 local-stt/start.bat 启动本地模型（免 Key）。`,
    };
  }

  if (state.live && state.live.active) {
    await stopLiveInternal({ reason: 'restart', notify: true });
  }

  try {
    await ensureContent(tabId);
  } catch (error) {
    return { ok: false, error: error.message };
  }

  await notifyTab(tabId, { type: 'LIVE_PREPARE' });
  await withLive(() =>
    saveLive({
      tabId,
      active: true,
      phase: 'starting',
      startedAt: Date.now(),
      updatedAt: Date.now(),
      count: 0,
      error: '',
      degraded: false,
    }),
  );

  try {
    // The stream ID is minted in the service worker (the documented tabCapture + offscreen flow)
    // and consumed immediately by the offscreen document.
    const streamId = await new Promise((resolve, reject) => {
      try {
        chrome.tabCapture.getMediaStreamId({ targetTabId: tabId }, (id) => {
          const lastError = chrome.runtime.lastError;
          if (lastError) reject(new Error(lastError.message || '无法获取标签页音频流'));
          else if (!id) reject(new Error('无法获取标签页音频流'));
          else resolve(id);
        });
      } catch (error) {
        reject(error);
      }
    });
    await ensureOffscreenDocument();
    const response = await sendToOffscreen(
      { type: 'OFFSCREEN_START', tabId, streamId, settings },
      9000,
    );
    if (!response || !response.ok) throw new Error((response && response.error) || '开启听译失败');
  } catch (error) {
    const raw = (error && error.message) || '开启听译失败';
    const message = /invoked|activeTab|permission/i.test(raw)
      ? '浏览器还没有授予当前标签页的捕获权限。请点击工具栏的译幕图标（或按 Alt+Shift+Y）重新开启'
      : raw;
    await withLive(() => saveLive(null));
    await closeOffscreenDocument();
    await notifyTab(tabId, {
      type: 'LIVE_STOPPED',
      reason: 'error',
      error: message,
    });
    return { ok: false, error: message };
  }

  await withLive(async () => {
    const current = state.live;
    if (current && current.tabId === tabId && current.phase === 'starting') {
      // Offscreen may already have reported "listening"; keep a sensible phase either way.
      await saveLive({ ...current, phase: 'listening', updatedAt: Date.now() });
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
      phase: typeof message.phase === 'string' ? message.phase : live.phase,
      error: typeof message.error === 'string' ? message.error : live.error || '',
      updatedAt: Date.now(),
    };
    // Never let a lagging status snapshot roll the subtitle counter backwards.
    if (Number.isInteger(message.count)) next.count = Math.max(Number(next.count) || 0, message.count);
    await saveLive(next);
    // Also notify when an error clears, otherwise the warning notice stays on the page.
    if (next.error || hadError) {
      await notifyTab(next.tabId, { type: 'LIVE_STATUS', phase: next.phase, error: next.error });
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
      phase: 'listening',
      count: (Number(live.count) || 0) + 1,
      error: '',
      degraded: Boolean(message.degraded),
      updatedAt: now,
      lastSubtitleAt: now,
    };
    await saveLive(next);
    await notifyTab(next.tabId, {
      type: 'LIVE_SUBTITLE',
      seq: message.seq,
      original: message.original,
      translation: message.translation,
      degraded: Boolean(message.degraded),
    });
    return { ok: true };
  });
}

async function handleOffscreenStopped(message) {
  return withLive(async () => {
    const live = state.live;
    if (!live || live.tabId !== message.tabId) {
      // Session already ended from our side; still release any lingering offscreen document.
      await closeOffscreenDocument();
      return { ok: true };
    }
    await saveLive(null);
    await closeOffscreenDocument();
    await notifyTab(live.tabId, {
      type: 'LIVE_STOPPED',
      reason: message.reason || 'stopped',
      error: message.error || '',
    });
    return { ok: true };
  });
}

const HANDLERS = {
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
  STOP_LIVE: async () => stopLiveInternal({ reason: 'user', notify: true }),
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
  OFFSCREEN_STOPPED: handleOffscreenStopped,
};

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (!message || typeof message !== 'object' || message.target === 'offscreen') return undefined;
  const handler = HANDLERS[message.type];
  if (!handler) return undefined;
  Promise.resolve(handler(message, sender))
    .then((response) => sendResponse(response))
    .catch((error) => {
      console.warn('[译幕] handler failed', message.type, error);
      sendResponse({ ok: false, error: (error && error.message) || '操作失败' });
    });
  return true;
});

function setupContextMenu() {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: 'yimu-translate-selection',
      title: '用译幕翻译所选文本',
      contexts: ['selection'],
    });
  });
}

// The toolbar icon and the Alt+Shift+Y shortcut open the side panel instead of a native
// popup window. Native extension popups are tiny owned top-level windows; on Windows 11
// each of them can leave a ghost thumbnail behind in Task View / Alt+Tab after closing.
function setupSidePanel() {
  if (!chrome.sidePanel || typeof chrome.sidePanel.setPanelBehavior !== 'function') return;
  try {
    chrome.sidePanel
      .setPanelBehavior({ openPanelOnActionClick: true })
      .catch((error) => console.warn('[译幕] side panel behavior setup failed', error));
  } catch (error) {
    console.warn('[译幕] side panel API unavailable', error);
  }
}

chrome.runtime.onInstalled.addListener(() => {
  setupContextMenu();
  setupSidePanel();
});

setupSidePanel();

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId !== 'yimu-translate-selection' || !tab || !Number.isInteger(tab.id)) return;
  const text = String(info.selectionText || '').trim().slice(0, 2000);
  if (!text) return;
  try {
    await ensureContent(tab.id);
    await chrome.tabs.sendMessage(tab.id, { type: 'SHOW_SELECTION_CARD', text });
  } catch {
    // Restricted page or closed tab.
  }
});

chrome.tabs.onRemoved.addListener(async (tabId) => {
  await ready;
  if (state.live && state.live.tabId === tabId) {
    await stopLiveInternal({ reason: 'tab_closed', notify: false });
  }
});
