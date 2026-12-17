import {
  LANGUAGES,
  TARGET_LANGUAGES,
  PROVIDERS,
  LOCAL_STT,
  normalizeBaseUrl,
  normalizeSettings,
  languageLabel,
  getAiConfig,
  getSttConfig,
} from '../shared/config.js';
import { testConnection } from '../shared/ai.js';

const $ = (id) => document.getElementById(id);
const VIEWS = ['text', 'video', 'settings'];
const POLL_MS = 480;

function idlePage() {
  return { active: false, total: 0, done: 0, failed: 0, error: '', code: '', translated: 0 };
}
function idleStream() {
  return { active: false, site: 'generic', label: '', total: 0, done: 0, failed: 0, pending: 0, rows: 0, error: '', code: '' };
}
function idleNative() {
  return { active: false, videos: 0, detected: false, segments: 0, startedAt: 0, hint: '', hintCode: '' };
}
function idleLive() {
  return { active: false, tabId: null, phase: '', count: 0, error: '', degraded: false, startedAt: 0 };
}
function idleContentLive() {
  return { active: false, count: 0, phase: '', error: '' };
}
function normalizePageState(raw) {
  const base = idlePage();
  if (!raw || typeof raw !== 'object') return base;
  return {
    active: Boolean(raw.active),
    total: Number(raw.total) || 0,
    done: Number(raw.done) || 0,
    failed: Number(raw.failed) || 0,
    error: String(raw.error || ''),
    code: String(raw.code || ''),
    translated: Number(raw.translated) || 0,
  };
}
function normalizeStreamState(raw) {
  const base = idleStream();
  if (!raw || typeof raw !== 'object') return base;
  return {
    active: Boolean(raw.active),
    site: String(raw.site || 'generic'),
    label: String(raw.label || ''),
    total: Number(raw.total) || 0,
    done: Number(raw.done) || 0,
    failed: Number(raw.failed) || 0,
    pending: Number(raw.pending) || 0,
    rows: Number(raw.rows) || 0,
    error: String(raw.error || ''),
    code: String(raw.code || ''),
  };
}
function normalizeNative(raw) {
  const base = idleNative();
  if (!raw || typeof raw !== 'object') return base;
  return {
    active: Boolean(raw.active),
    videos: Number(raw.videos) || 0,
    detected: Boolean(raw.detected),
    segments: Number(raw.segments) || 0,
    startedAt: Number(raw.startedAt) || 0,
    hint: String(raw.hint || ''),
    hintCode: String(raw.hintCode || ''),
  };
}
function normalizeContentLive(raw) {
  const base = idleContentLive();
  if (!raw || typeof raw !== 'object') return base;
  return {
    active: Boolean(raw.active),
    count: Number(raw.count) || 0,
    phase: String(raw.phase || ''),
    error: String(raw.error || ''),
  };
}

function loadVideoMode() {
  try {
    return localStorage.getItem('yimu.videoMode') === 'live' ? 'live' : 'captions';
  } catch {
    return 'captions';
  }
}
function saveVideoMode(mode) {
  try {
    localStorage.setItem('yimu.videoMode', mode);
  } catch {
    // Ignore storage failures in restricted contexts.
  }
}

const state = {
  settings: normalizeSettings(null),
  tabId: null,
  tabUrl: '',
  tabTitle: '',
  siteLabel: '当前页面',
  injectable: false,
  contentReady: false,
  contentError: '',
  contentVersion: '',
  manifestVersion: '',
  contentStale: false,
  ensuring: null,
  view: '',
  videoMode: loadVideoMode(),
  page: idlePage(),
  pageBusy: false,
  stream: idleStream(),
  streamBusy: false,
  native: idleNative(),
  contentLive: idleContentLive(),
  live: idleLive(),
  videoError: '',
  captionBusy: false,
  liveBusy: false,
  toolsNote: null,
  text: { translating: false, seq: 0, last: null, speaking: false, utterance: null, pendingEngine: 'free' },
  formInitialized: false,
  formDirty: false,
  formEngine: 'free',
  formPreset: 'openai',
  test: { seq: 0, running: false },
  pollBusy: false,
  localStt: { ok: false, checked: false },
  localSttCheckedAt: 0,
};

/* ------------------------------------------------------------------ */
/*  Small helpers                                                      */
/* ------------------------------------------------------------------ */

let toastTimer = null;
let toastHideTimer = null;
function showToast(text) {
  const toast = $('toast');
  if (!toast) return;
  clearTimeout(toastTimer);
  clearTimeout(toastHideTimer);
  toast.textContent = text;
  toast.hidden = false;
  requestAnimationFrame(() => toast.classList.add('is-visible'));
  toastTimer = setTimeout(() => {
    toast.classList.remove('is-visible');
    toastHideTimer = setTimeout(() => {
      toast.hidden = true;
    }, 220);
  }, 1900);
}

function setIcon(button, symbolId) {
  const use = button && button.querySelector('use');
  if (use) use.setAttribute('href', `#${symbolId}`);
}

function engineName(engine) {
  return engine === 'ai' ? 'AI 大模型' : '极速引擎';
}

function targetLabel() {
  return languageLabel(state.settings.targetLang);
}

async function sendBg(message) {
  try {
    const response = await chrome.runtime.sendMessage(message);
    return response || { ok: false, error: '扩展后台没有响应，请重试' };
  } catch (error) {
    const invalidated = /context invalidated/i.test(String((error && error.message) || ''));
    return { ok: false, error: invalidated ? '扩展已更新，请关闭并重新打开弹窗' : '无法连接扩展后台，请重试' };
  }
}

function computeInjectable(url) {
  try {
    const parsed = new URL(url);
    if (!/^https?:$/.test(parsed.protocol)) return false;
    if (/(^|\.)chromewebstore\.google\.com$/i.test(parsed.hostname)) return false;
    if (parsed.hostname === 'chrome.google.com' && /\/webstore/i.test(parsed.pathname)) return false;
    if (/\.pdf$/i.test(parsed.pathname)) return false;
    return true;
  } catch {
    return false;
  }
}

function siteLabelFromUrl(url) {
  try {
    const parsed = new URL(url);
    if (!/^https?:$/.test(parsed.protocol)) return '浏览器内置页';
    return parsed.hostname.replace(/^www\./i, '');
  } catch {
    return '当前页面';
  }
}

/* ------------------------------------------------------------------ */
/*  Tab / content plumbing                                             */
/* ------------------------------------------------------------------ */

async function ensureContent(force = false) {
  if (state.contentReady && !force) return true;
  if (!state.injectable) {
    state.contentError = '当前页面不支持翻译（仅支持普通 http / https 网页）';
    return false;
  }
  if (state.ensuring) return state.ensuring;
  state.ensuring = (async () => {
    try {
      const res = await sendBg({ type: 'ENSURE_CONTENT', tabId: state.tabId });
      if (res && res.ok) {
        state.contentReady = true;
        state.contentError = '';
        await refreshContentVersion();
        return true;
      }
      state.contentError = (res && res.error) || '当前页面不支持翻译';
      return false;
    } catch {
      state.contentError = '当前页面不支持翻译';
      return false;
    } finally {
      state.ensuring = null;
    }
  })();
  return state.ensuring;
}

/**
 * The content script loaded in an already-open tab may predate an extension update
 * (manifest/background reloads from disk, the page keeps the old injected script).
 * Compare its reported version with the manifest so the popup can ask for a refresh.
 */
async function refreshContentVersion() {
  if (!state.contentReady || state.tabId === null) {
    state.contentStale = false;
    renderUpdateBanner();
    return;
  }
  let version = '';
  try {
    const ping = await chrome.tabs.sendMessage(state.tabId, { type: 'PING' });
    version = ping && ping.version ? String(ping.version) : '';
  } catch {
    version = '';
  }
  state.contentVersion = version;
  let manifestVersion = '';
  try {
    manifestVersion = chrome.runtime.getManifest().version;
  } catch {
    manifestVersion = '';
  }
  state.manifestVersion = manifestVersion;
  // An older injected script answers PING without a version field, so a missing version
  // also means the page is running stale code that was loaded before this build.
  state.contentStale = Boolean(manifestVersion && version !== manifestVersion);
  renderUpdateBanner();
}

function renderUpdateBanner() {
  const banner = $('updateBanner');
  if (!banner) return;
  const stale = Boolean(state.contentStale && state.injectable && state.contentReady);
  banner.hidden = !stale;
  if (stale) {
    const text = $('updateBannerText');
    if (text) {
      const current = state.manifestVersion || '最新版本';
      const pageVersion = state.contentVersion ? `v${state.contentVersion}` : '旧版本';
      text.textContent = `扩展已更新到 v${current}，当前页面仍运行${pageVersion}的页面脚本，听译字幕与翻译可能显示不全。请刷新页面后再使用。`;
    }
  }
}

async function sendToTab(message) {
  if (state.tabId === null) return { ok: false, error: '没有可用的标签页' };
  if (!state.injectable) return { ok: false, error: state.contentError || '当前页面不支持翻译' };
  if (!state.contentReady) {
    const ok = await ensureContent();
    if (!ok) return { ok: false, error: state.contentError || '当前页面不支持翻译' };
  }
  try {
    const response = await chrome.tabs.sendMessage(state.tabId, message);
    return response || { ok: false, error: '页面没有响应，请刷新后重试' };
  } catch (error) {
    const lost = /Receiving end does not exist|Could not establish connection/i.test(
      String((error && error.message) || ''),
    );
    if (lost) {
      state.contentReady = false;
      const ok = await ensureContent(true);
      if (ok) {
        try {
          const retry = await chrome.tabs.sendMessage(state.tabId, message);
          return retry || { ok: false, error: '页面没有响应，请刷新后重试' };
        } catch {
          // Fall through to the friendly error.
        }
      }
    }
    return { ok: false, error: state.contentError || '无法连接当前页面，请刷新页面后重试' };
  }
}

function applyVideoState(payload) {
  if (!payload || typeof payload !== 'object') return;
  if (payload.native) state.native = normalizeNative(payload.native);
  if (payload.live) state.contentLive = normalizeContentLive(payload.live);
}

function isLiveThisTab() {
  return Boolean(state.live.active && state.live.tabId === state.tabId);
}

async function refreshPageState() {
  if (!state.contentReady) return;
  const res = await sendToTab({ type: 'PAGE_GET_STATE' });
  if (res && res.ok && res.state) {
    state.page = normalizePageState(res.state);
  }
}

async function refreshStreamState() {
  if (!state.contentReady) return;
  const res = await sendToTab({ type: 'STREAM_GET_STATE' });
  if (res && res.ok && res.state) {
    state.stream = normalizeStreamState(res.state);
  }
}

async function refreshVideoState() {
  if (!state.contentReady) return;
  const res = await sendToTab({ type: 'GET_VIDEO_STATE' });
  if (res && res.ok && res.state) applyVideoState(res.state);
}

async function refreshLiveState() {
  const res = await sendBg({ type: 'GET_LIVE_STATE' });
  if (res && res.ok) {
    state.live = res.live && res.live.active
      ? { ...idleLive(), ...res.live, degraded: Boolean(res.live.degraded) }
      : idleLive();
    if (isLiveThisTab() && state.videoMode !== 'live') {
      state.videoMode = 'live';
      saveVideoMode('live');
    }
  }
  updateTabDot();
}

function updateTabDot() {
  const dot = $('tabLiveDot');
  if (!dot) return;
  dot.hidden = !(state.native.active || isLiveThisTab() || Boolean(state.live.active));
}

/* ------------------------------------------------------------------ */
/*  Navigation                                                         */
/* ------------------------------------------------------------------ */

function setView(view) {
  if (!VIEWS.includes(view)) return;
  const changed = state.view !== view;
  state.view = view;
  const index = VIEWS.indexOf(view);
  $('tabs').dataset.active = String(index);
  document.querySelectorAll('.tab').forEach((button) => {
    const active = button.dataset.view === view;
    button.classList.toggle('is-active', active);
    button.setAttribute('aria-selected', active ? 'true' : 'false');
  });
  document.querySelectorAll('.view').forEach((section) => {
    const active = section.dataset.view === view;
    section.classList.toggle('is-active', active);
    if (active && changed) section.scrollTop = 0;
  });

  if (view === 'settings') {
    if (!state.formInitialized) {
      fillSettingsForm(state.settings);
      state.formInitialized = true;
    }
    updateSettingsFormState();
    refreshLocalStt().then((changed) => {
      if (changed) renderVideoChrome();
    });
  } else if (view === 'video') {
    renderVideoPrefs();
    renderVideoChrome();
    refreshLocalStt().then((changed) => {
      if (changed) renderVideoChrome();
    });
    refreshVideoState().then(() => {
      renderVideoChrome();
      updateTabDot();
    });
    refreshLiveState().then(() => renderVideoChrome());
  } else {
    renderTextTools();
    if (state.contentReady) {
      refreshStreamState()
        .then(() => renderTextTools())
        .catch(() => undefined);
    }
  }
}

function openSettings(section) {
  const firstOpen = state.view !== 'settings';
  setView('settings');
  if (section === 'stt' || section === 'ai') {
    setTimeout(() => {
      const anchor = section === 'stt' ? $('sttSection') : $('aiPanel');
      if (anchor && !anchor.hidden) {
        anchor.scrollIntoView({ block: 'start', behavior: firstOpen ? 'auto' : 'smooth' });
      }
    }, 60);
  }
}

/* ------------------------------------------------------------------ */
/*  Header & language selectors                                        */
/* ------------------------------------------------------------------ */

function renderEngineIndicators() {
  const pill = $('enginePill');
  const ai = state.settings.engine === 'ai';
  pill.dataset.engine = ai ? 'ai' : 'free';
  $('enginePillText').textContent = ai ? 'AI 引擎' : '极速引擎';
  pill.title = ai
    ? `当前：AI 大模型${state.settings.chatModel ? `（${state.settings.chatModel}）` : ''} · 点击更换`
    : '当前：极速翻译（本机模型优先、零额度；本机未启动时自动回退 MyMemory / Google 公共接口；AI 听译需另配语音识别）· 点击更换';
}

function fillLanguageSelects() {
  const sourceSel = $('sourceLang');
  const targetSel = $('targetLang');
  sourceSel.replaceChildren(...LANGUAGES.map((lang) => new Option(lang.label, lang.code)));
  targetSel.replaceChildren(...TARGET_LANGUAGES.map((lang) => new Option(lang.label, lang.code)));
}

async function loadSettings() {
  try {
    const stored = await chrome.storage.local.get('settings');
    state.settings = normalizeSettings(stored && stored.settings);
  } catch {
    state.settings = normalizeSettings(null);
  }
}

async function persistLanguageChange() {
  const sourceLang = $('sourceLang').value;
  const targetLang = $('targetLang').value;
  state.settings = normalizeSettings({ ...state.settings, sourceLang, targetLang });
  try {
    await chrome.storage.local.set({ settings: state.settings });
  } catch {
    showToast('语言偏好保存失败');
  }
  if (sourceLang !== 'auto' && sourceLang === targetLang) {
    showToast('源语言和目标语言相同，译文将与原文一致');
  }
  renderTextTools();
  renderVideoChrome();
}

function handleSwapLanguages() {
  const oldSource = $('sourceLang').value;
  const oldTarget = $('targetLang').value;
  let newSource = oldTarget;
  let newTarget;
  if (oldSource === 'auto') newTarget = oldTarget === 'zh-CN' ? 'en' : 'zh-CN';
  else newTarget = oldSource;
  if (newSource === newTarget) newTarget = newSource === 'zh-CN' ? 'en' : 'zh-CN';
  $('sourceLang').value = newSource;
  $('targetLang').value = newTarget;
  persistLanguageChange();
}

/* ------------------------------------------------------------------ */
/*  Text view                                                          */
/* ------------------------------------------------------------------ */

function renderCharCount() {
  const input = $('textInput');
  const length = input.value.length;
  $('charCount').textContent = `${length} / 3000`;
  $('clearText').hidden = length === 0;
}

function renderTranslateButton() {
  const button = $('translateBtn');
  const empty = $('textInput').value.trim().length === 0;
  button.classList.toggle('is-loading', state.text.translating);
  button.disabled = state.text.translating || empty;
  button.querySelector('.btn-label').textContent = state.text.translating ? '翻译中' : '翻译';
}

function resetSpeakButton() {
  const button = $('speakResultBtn');
  button.classList.remove('is-active');
  button.title = '朗读译文';
  button.setAttribute('aria-label', '朗读译文');
  setIcon(button, 'i-volume');
}

function resetCopyButton() {
  const button = $('copyResultBtn');
  button.classList.remove('is-done');
  button.title = '复制译文';
  button.setAttribute('aria-label', '复制译文');
  setIcon(button, 'i-copy');
}

function stopTextSpeaking() {
  if (!state.text.speaking && !state.text.utterance) return;
  state.text.speaking = false;
  state.text.utterance = null;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // Ignore.
  }
  resetSpeakButton();
}

function resetTextResult() {
  stopTextSpeaking();
  state.text.seq += 1;
  state.text.translating = false;
  state.text.last = null;
  $('resultCard').hidden = true;
  $('emptyResult').hidden = false;
  $('resultText').replaceChildren();
  $('resultText').classList.remove('is-error');
  $('resultMeta').textContent = '';
  $('copyResultBtn').disabled = true;
  $('speakResultBtn').disabled = true;
  resetCopyButton();
  resetSpeakButton();
  renderTranslateButton();
}

function showTextLoading() {
  const engine = state.settings.engine;
  state.text.last = null;
  state.text.pendingEngine = engine;
  $('emptyResult').hidden = true;
  $('resultCard').hidden = false;
  $('resultLang').textContent = targetLabel();
  const resultText = $('resultText');
  resultText.classList.remove('is-error');
  resultText.innerHTML = '<div class="sk-lines" aria-label="正在翻译"><i></i><i></i><i></i></div>';
  $('resultMeta').textContent = `${engineName(engine)} 正在翻译…`;
  $('copyResultBtn').disabled = true;
  $('speakResultBtn').disabled = true;
  resetCopyButton();
  resetSpeakButton();
}

function showTextSuccess(data) {
  const resultText = $('resultText');
  resultText.classList.remove('is-error');
  resultText.textContent = data.translation;
  const metaParts = [engineName(data.engine)];
  if (data.engine === 'ai' && data.model) metaParts.push(data.model);
  metaParts.push(`${(data.ms / 1000).toFixed(2)}s`);
  $('resultMeta').textContent = metaParts.join(' · ');
  $('copyResultBtn').disabled = false;
  $('speakResultBtn').disabled = !('speechSynthesis' in window);
  resetCopyButton();
  resetSpeakButton();
}

function showTextError(error) {
  const engine = state.settings.engine;
  const box = document.createElement('div');
  box.className = 'error-box';
  const title = document.createElement('strong');
  title.textContent = '翻译没有成功';
  const message = document.createElement('div');
  message.textContent = (error && error.message) || '请求失败，请稍后重试';
  const tip = document.createElement('small');
  tip.textContent =
    engine === 'ai'
      ? '请到「设置」检查 API Key、Base URL 与文本模型是否正确。'
      : '免费接口可能触发了额度或频率限制，可在「设置」中切换到 AI 引擎。';
  box.append(title, message, tip);
  if (engine === 'ai') {
    const link = document.createElement('button');
    link.type = 'button';
    link.className = 'link-btn';
    link.dataset.action = 'open-settings';
    link.textContent = '打开引擎设置 →';
    box.append(document.createElement('br'), link);
  }
  const resultText = $('resultText');
  resultText.classList.add('is-error');
  resultText.replaceChildren(box);
  $('resultMeta').textContent = '';
  $('copyResultBtn').disabled = true;
  $('speakResultBtn').disabled = true;
  resetCopyButton();
  resetSpeakButton();
}

async function handleTranslate() {
  const input = $('textInput');
  const text = input.value.trim();
  if (!text || state.text.translating) return;
  stopTextSpeaking();
  state.text.translating = true;
  const seq = (state.text.seq += 1);
  const started = performance.now();
  renderTranslateButton();
  showTextLoading();
  try {
    const res = await sendBg({ type: 'TRANSLATE_TEXTS', texts: [text], domain: 'text' });
    if (seq !== state.text.seq) return;
    if (!res || !res.ok) throw new Error((res && res.error) || '翻译失败，请稍后重试');
    const translation = String((res.translations && res.translations[0]) || '').trim();
    if (!translation) throw new Error('没有获得译文，请稍后重试');
    const data = {
      source: text,
      translation,
      engine: state.settings.engine,
      model: state.settings.engine === 'ai' ? state.settings.chatModel : '',
      lang: state.settings.targetLang,
      ms: Math.max(1, Math.round(performance.now() - started)),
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
  const button = $('copyResultBtn');
  let ok = false;
  try {
    await navigator.clipboard.writeText(translation);
    ok = true;
  } catch {
    ok = false;
  }
  setIcon(button, ok ? 'i-check' : 'i-close');
  button.classList.toggle('is-done', ok);
  button.title = ok ? '已复制' : '复制失败';
  clearTimeout(handleCopyResult.timer);
  handleCopyResult.timer = setTimeout(resetCopyButton, 1500);
  if (!ok) showToast('复制失败，请手动选中译文复制');
}

function handleSpeakResult() {
  if (!('speechSynthesis' in window)) {
    showToast('当前浏览器不支持语音朗读');
    return;
  }
  const button = $('speakResultBtn');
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
      const exact = voices.find((voice) => voice.lang && voice.lang.toLowerCase().replace('_', '-') === norm);
      const prefix = voices.find((voice) => voice.lang && voice.lang.toLowerCase().startsWith(norm.split('-')[0]));
      if (exact || prefix) utterance.voice = exact || prefix;
    } catch {
      // Default voice is fine.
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
    setIcon(button, 'i-speaker-stop');
    button.classList.add('is-active');
    button.title = '停止朗读';
    button.setAttribute('aria-label', '停止朗读');
    synth.speak(utterance);
  } catch {
    state.text.speaking = false;
    state.text.utterance = null;
    resetSpeakButton();
    showToast('朗读启动失败');
  }
}

function setToolsNote(text, tone = 'error') {
  state.toolsNote = text ? { text, tone } : null;
  renderToolsNote();
}

function renderToolsNote() {
  const note = $('toolsNote');
  if (!state.toolsNote) {
    note.hidden = true;
    note.textContent = '';
    return;
  }
  note.hidden = false;
  note.className = `tools-note${state.toolsNote.tone === 'info' ? ' is-info' : ''}`;
  note.textContent = state.toolsNote.text;
}

function renderTextTools() {
  const settings = state.settings;
  const selCard = $('selectionCard');
  const selToggle = $('selectionToggle');
  const selSub = $('selectionSub');

  selToggle.classList.toggle('is-on', settings.selectionEnabled);
  selToggle.setAttribute('aria-checked', settings.selectionEnabled ? 'true' : 'false');
  selToggle.disabled = !state.contentReady;
  selCard.classList.toggle('is-disabled', !state.contentReady);
  if (!state.contentReady) selSub.textContent = state.ensuring ? '正在连接当前页面…' : state.contentError || '当前页面不可用';
  else selSub.textContent = settings.selectionEnabled ? '选中文字，气泡一点即译' : '划词翻译已关闭';

  const card = $('pageCard');
  const sub = $('pageCardSub');
  const action = $('pageToggle');
  const progress = $('pageProgress');
  const bar = $('pageProgressBar');
  const page = state.page;

  card.classList.remove('is-active', 'has-error', 'is-disabled');
  let subText = `一键译成${targetLabel()}`;
  let icon = 'i-play';
  let actionLabel = '翻译当前页面';
  let actionDisabled = false;
  let showProgress = false;
  let progressPct = 0;

  if (!state.contentReady) {
    card.classList.add('is-disabled');
    actionDisabled = true;
    subText = state.ensuring ? '正在连接当前页面…' : state.contentError || '当前页面不支持整页翻译';
  } else if (state.pageBusy) {
    card.classList.add('is-active');
    actionDisabled = true;
    icon = 'i-wave';
    actionLabel = '正在处理';
    showProgress = true;
    progressPct = 8;
    subText = page.active ? '正在还原原文…' : '正在扫描页面正文…';
  } else if (page.active) {
    card.classList.add('is-active');
    icon = 'i-stop';
    actionLabel = '显示原文并停止整页翻译';
    showProgress = true;
    const pct = page.total > 0 ? Math.round((page.done / page.total) * 100) : 6;
    if (page.error) {
      card.classList.add('has-error');
      progressPct = page.total > 0 ? pct : 100;
      subText = `翻译中断：${page.error}`;
      actionLabel = '显示原文（修复后可再次点击翻译）';
    } else if (page.total === 0) {
      progressPct = 8;
      subText = '正在扫描页面正文…';
    } else if (page.done < page.total) {
      progressPct = Math.max(5, pct);
      subText = `翻译中 ${page.done} / ${page.total} 段…`;
    } else {
      progressPct = 100;
      const extra = page.failed > 0 ? `，${page.failed} 段未译` : '';
      subText = `已翻译 ${page.translated || page.done} 段${extra}`;
    }
  }

  sub.textContent = subText;
  action.disabled = actionDisabled;
  action.title = actionLabel;
  action.setAttribute('aria-label', actionLabel);
  setIcon(action, icon);
  progress.hidden = !showProgress;
  bar.style.width = `${Math.min(100, Math.max(0, progressPct))}%`;

  const streamCard = $('streamCard');
  const streamSub = $('streamCardSub');
  const streamAction = $('streamToggle');
  const stream = state.stream;
  streamCard.classList.remove('is-active', 'has-error', 'is-disabled');
  let streamText = '直播聊天、弹幕出现即译，覆盖原文';
  let streamIcon = 'i-play';
  let streamLabel = '开启实时跟译';
  let streamDisabled = false;

  if (!state.contentReady) {
    streamCard.classList.add('is-disabled');
    streamDisabled = true;
    streamText = state.ensuring ? '正在连接当前页面…' : state.contentError || '当前页面不支持实时跟译';
  } else if (state.streamBusy) {
    streamCard.classList.add('is-active');
    streamDisabled = true;
    streamIcon = 'i-wave';
    streamLabel = '正在处理';
    streamText = stream.active ? '正在恢复原文…' : '正在开启实时跟译…';
  } else if (stream.active) {
    streamCard.classList.add('is-active');
    streamIcon = 'i-stop';
    streamLabel = '停止实时跟译并恢复原文';
    if (stream.error) {
      streamCard.classList.add('has-error');
      streamText = `实时跟译已暂停：${stream.error}`;
      streamLabel = '恢复原文并停止';
    } else if (stream.done > 0) {
      const queue = stream.pending > 0 ? ` · 队列 ${stream.pending}` : '';
      streamText = `${stream.label || '实时跟译'} · 已译 ${stream.done} 条${queue}`;
    } else if (stream.pending > 0 || stream.total > 0) {
      streamText = `正在翻译 ${stream.pending || stream.total} 条…`;
    } else if (stream.site === 'twitch' || stream.site === 'youtube') {
      streamText = `${stream.label} · 等待聊天消息出现…`;
    } else {
      streamText = '已开启 · 新出现的文字会自动翻译并覆盖原文';
    }
  } else {
    let host = '';
    try {
      host = new URL(state.tabUrl || '').hostname;
    } catch {
      host = '';
    }
    if (/(^|\.)twitch\.tv$/i.test(host)) streamText = 'Twitch 聊天边出现边译，覆盖原文';
    else if (/(^|\.)youtube\.com$/i.test(host)) streamText = 'YouTube 直播聊天边出现边译，覆盖原文';
  }

  streamSub.textContent = streamText;
  streamAction.disabled = streamDisabled;
  streamAction.title = streamLabel;
  streamAction.setAttribute('aria-label', streamLabel);
  setIcon(streamAction, streamIcon);
  renderToolsNote();
}

async function toggleSelectionSetting() {
  if (!state.contentReady) return;
  state.settings = normalizeSettings({
    ...state.settings,
    selectionEnabled: !state.settings.selectionEnabled,
  });
  try {
    await chrome.storage.local.set({ settings: state.settings });
  } catch {
    showToast('设置保存失败');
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
    const res = await sendToTab({ type: 'PAGE_TRANSLATE_STOP' });
    state.pageBusy = false;
    if (res && res.ok && res.state) {
      state.page = normalizePageState(res.state);
      if (!state.contentReady) state.page = idlePage();
    } else {
      state.pageBusy = false;
      setToolsNote((res && res.error) || '还原原文失败，请刷新页面后重试');
    }
    renderTextTools();
    return;
  }

  state.pageBusy = true;
  state.toolsNote = null;
  renderTextTools();
  const res = await sendToTab({ type: 'PAGE_TRANSLATE_START' });
  state.pageBusy = false;
  if (res && res.ok && res.state) {
    state.page = normalizePageState(res.state);
    if (res.state.empty) {
      state.page.active = false;
      setToolsNote('这个页面没有找到可翻译的正文内容。', 'info');
    } else if (state.page.error) {
      setToolsNote(state.page.error);
    }
  } else {
    state.page = idlePage();
    setToolsNote((res && res.error) || '整页翻译开启失败，请稍后重试');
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
    const res = await sendToTab({ type: 'STREAM_TRANSLATE_STOP' });
    state.streamBusy = false;
    if (res && res.ok && res.state) {
      state.stream = normalizeStreamState(res.state);
      if (!state.contentReady) state.stream = idleStream();
    } else {
      setToolsNote((res && res.error) || '恢复原文失败，请刷新页面后重试');
    }
    renderTextTools();
    return;
  }

  state.streamBusy = true;
  state.toolsNote = null;
  renderTextTools();
  const res = await sendToTab({ type: 'STREAM_TRANSLATE_START' });
  state.streamBusy = false;
  if (res && res.ok && res.state) {
    state.stream = normalizeStreamState(res.state);
    if (state.stream.error) setToolsNote(state.stream.error);
    else if (state.stream.site === 'generic' && state.stream.total === 0) {
      setToolsNote('实时跟译已开启：页面新出现的文字会自动翻译并覆盖原文。', 'info');
    }
  } else {
    setToolsNote((res && res.error) || '实时跟译开启失败，请稍后重试');
  }
  renderTextTools();
}

/* ------------------------------------------------------------------ */
/*  Video view                                                         */
/* ------------------------------------------------------------------ */

function renderVideoPrefs() {
  const settings = state.settings;
  const bilingual = $('prefBilingual');
  bilingual.classList.toggle('is-on', settings.bilingual);
  bilingual.setAttribute('aria-checked', settings.bilingual ? 'true' : 'false');
  document.querySelectorAll('#sizeSeg button').forEach((button) => {
    button.setAttribute('aria-pressed', button.dataset.size === settings.subtitleSize ? 'true' : 'false');
  });
  document.querySelectorAll('#themeSeg button').forEach((button) => {
    button.setAttribute('aria-pressed', button.dataset.theme === settings.subtitleTheme ? 'true' : 'false');
  });
}

async function persistSubtitlePrefs(patch) {
  state.settings = normalizeSettings({ ...state.settings, ...patch });
  try {
    await chrome.storage.local.set({ settings: state.settings });
  } catch {
    showToast('字幕偏好保存失败');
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

  $('siteChip').textContent = state.siteLabel || '当前页面';

  // Mode cards
  const localOk = Boolean(state.localStt && state.localStt.ok);
  const sttReady = sttOk || localOk;
  const lockModes = activeThis || busy;
  $('modeGrid').classList.toggle('is-locked', activeThis);
  document.querySelectorAll('.mode-card').forEach((card) => {
    const selected = card.dataset.mode === mode;
    const isLive = card.dataset.mode === 'live';
    card.classList.toggle('is-selected', selected);
    card.classList.toggle('is-needs-setup', isLive && !sttReady);
    card.setAttribute('aria-checked', selected ? 'true' : 'false');
    card.disabled = lockModes;
    let hint = '';
    if (activeThis) hint = '请先停止当前字幕，再切换模式';
    else if (isLive && !sttReady) hint = 'AI 听译需要先配置语音识别（STT），或启动本地模型 local-stt';
    card.title = hint;
  });
  const liveSub = $('liveModeSub');
  if (liveSub) {
    liveSub.innerHTML = sttReady
      ? localOk && !sttOk
        ? '本地模型已就绪<br />点开即可听译'
        : '捕获标签页声音<br />边说边译'
      : '需先配置语音识别<br />才能开启听译';
  }

  // STT setup banner: shown in live mode until speech recognition is configured
  $('sttBanner').hidden = !(mode === 'live' && !sttReady && !liveThis);

  // Primary button
  const button = $('captionBtn');
  const label = $('captionBtnText');
  let btnText = '';
  let icon = 'i-cc';
  let isStop = false;
  let isLoading = false;
  let disabled = false;
  if (mode === 'captions') {
    if (state.captionBusy) {
      isLoading = true;
      icon = 'i-wave';
      btnText = state.native.active ? '正在停止实时字幕…' : '正在开启实时字幕…';
      disabled = true;
    } else if (state.native.active) {
      isStop = true;
      icon = 'i-stop';
      btnText = '停止实时字幕';
    } else {
      icon = 'i-cc';
      btnText = '开启实时字幕';
      disabled = !state.contentReady;
    }
  } else {
    if (state.liveBusy) {
      isLoading = true;
      icon = 'i-wave';
      btnText = liveThis ? '正在停止 AI 听译…' : '正在开启 AI 听译…';
      disabled = true;
    } else if (liveThis) {
      isStop = true;
      icon = 'i-stop';
      btnText = '停止 AI 听译';
    } else {
      icon = 'i-wave';
      btnText = '开启 AI 听译';
      disabled = !sttReady || !state.contentReady;
    }
  }
  button.classList.toggle('is-stop', isStop);
  button.classList.toggle('is-loading', isLoading);
  button.disabled = disabled;
  label.textContent = btnText;
  setIcon($('captionBtnIcon'), icon);
  button.title = '';
  if (mode === 'live' && !sttReady && !liveThis) {
    button.title = `语音识别尚未配置：缺少${stt.missing.join('、')}；也可启动本地模型免 Key 使用`;
  }

  // Session status bar
  const bar = $('sessionBar');
  bar.hidden = !activeThis;
  bar.classList.remove('is-warn', 'is-error');
  if (activeThis) {
    const title = $('sessionTitle');
    const desc = $('sessionDesc');
    if (mode === 'captions' && state.native.active) {
      const native = state.native;
      title.textContent = '字幕翻译进行中';
      if (native.segments > 0) {
        desc.textContent = `已翻译 ${native.segments} 条字幕 · 自动跟随视频更新`;
      } else if (native.hint && native.startedAt && Date.now() - native.startedAt > 1200) {
        desc.textContent = native.hint;
        bar.classList.add('is-warn');
      } else if (native.startedAt && Date.now() - native.startedAt > 5200) {
        desc.textContent = '还没等到字幕：确认播放器已打开 CC，或改用 AI 听译';
        bar.classList.add('is-warn');
      } else {
        desc.textContent = '正在等待视频字幕出现…';
      }
    } else if (liveThis) {
      const count = Number(state.live.count) || 0;
      const phase = state.live.phase || '';
      const error = state.live.error || '';
      const degraded = Boolean(state.live.degraded);
      const updatedAt = Number(state.live.updatedAt) || 0;
      const stale = updatedAt > 0 && count > 0 && Date.now() - updatedAt > 12000;
      if (count > 0) title.textContent = `实时听译中 · 已生成 ${count} 条`;
      else if (phase === 'processing') title.textContent = '正在识别这一段语音…';
      else if (phase === 'starting') title.textContent = '正在开启 AI 听译…';
      else title.textContent = '正在聆听标签页声音…';
      if (error) {
        desc.textContent = error;
        bar.classList.add('is-warn');
      } else if (stale) {
        desc.textContent = '字幕已超过 12 秒没有更新：可点「停止 AI 听译」后重新开启，或刷新页面后再试';
        bar.classList.add('is-warn');
      } else if (degraded && count > 0) {
        desc.textContent = '翻译服务暂时不可用，正在显示原文（恢复后自动继续翻译）';
        bar.classList.add('is-warn');
      } else if (count > 0) {
        desc.textContent = phase === 'processing'
          ? '下一句字幕识别与翻译中…'
          : '可切到其他页签，字幕会继续显示在视频下方';
      } else if (phase === 'processing') {
        desc.textContent = '识别与翻译完成后，字幕会直接出现在视频下方';
      } else {
        desc.textContent = '正在监听对白与旁白，有声音后约 4–6 秒内出字幕';
      }
    }
  }

  // Inline message
  let note = '';
  let tone = 'error';
  if (state.videoError) {
    note = state.videoError;
  } else if (mode === 'live' && !sttReady && !liveThis) {
    note = '';
  } else if (!state.contentReady && state.ensuring) {
    note = '';
  } else if (!state.contentReady) {
    note = state.contentError || '当前页面不支持实时字幕，请打开视频网页后再试。';
    tone = 'info';
  } else if (mode === 'live' && !activeThis && state.contentLive.error) {
    note = `上次听译已中断：${state.contentLive.error}`;
  } else if (mode === 'live' && !liveThis && state.live.active) {
    note = '另一个标签页正在进行 AI 听译；在这里开启会切换到当前标签页。';
    tone = 'info';
  }
  const message = $('videoMessage');
  message.hidden = !note;
  message.className = `video-message${tone === 'info' ? ' is-info' : ''}`;
  message.textContent = note;

  updateTabDot();
}

async function handleCaptionClick() {
  const mode = state.videoMode;

  if (mode === 'captions') {
    if (state.captionBusy) return;
    state.videoError = '';
    if (state.native.active) {
      state.captionBusy = true;
      renderVideoChrome();
      const res = await sendToTab({ type: 'CAPTIONS_STOP' });
      state.captionBusy = false;
      if (res && res.ok && res.state) applyVideoState(res.state);
      else state.videoError = (res && res.error) || '停止字幕失败，请刷新页面后重试';
    } else {
      if (!state.contentReady) {
        const ok = await ensureContent();
        if (!ok) {
          state.videoError = state.contentError || '当前页面不支持实时字幕';
          renderVideoChrome();
          return;
        }
      }
      state.captionBusy = true;
      renderVideoChrome();
      const res = await sendToTab({ type: 'CAPTIONS_START' });
      state.captionBusy = false;
      if (res && res.state) applyVideoState(res.state);
      if (res && res.ok) {
        showToast(res.videos ? `检测到 ${res.videos} 个视频，开始生成字幕` : '已开启实时字幕');
      } else {
        state.videoError = (res && res.error) || '开启失败，请稍后重试';
      }
    }
    renderVideoChrome();
    return;
  }

  // Live mode
  if (state.liveBusy) return;
  state.videoError = '';

  if (isLiveThisTab()) {
    state.liveBusy = true;
    renderVideoChrome();
    const res = await sendBg({ type: 'STOP_LIVE' });
    state.liveBusy = false;
    if (!res || !res.ok) state.videoError = (res && res.error) || '停止听译失败，请重试';
    await refreshLiveState();
    await refreshVideoState();
    renderVideoChrome();
    return;
  }

  const stt = getSttConfig(state.settings);
  const localReady = Boolean(state.localStt && state.localStt.ok);
  if (!stt.ok && !localReady) {
    openSettings('stt');
    return;
  }
  if (!state.contentReady) {
    const ok = await ensureContent();
    if (!ok) {
      state.videoError = state.contentError || '当前页面不支持实时字幕';
      renderVideoChrome();
      return;
    }
  }

  state.liveBusy = true;
  renderVideoChrome();
  try {
    const res = await sendBg({ type: 'START_LIVE', tabId: state.tabId });
    if (!res || !res.ok) {
      const raw = (res && res.error) || '开启 AI 听译失败';
      throw new Error(
        /invoked|activeTab|permission/i.test(raw)
          ? '浏览器没有授予当前标签页的音频捕获权限，请点击工具栏的译幕图标（或按 Alt+Shift+Y）重新开启'
          : raw,
      );
    }
    state.videoMode = 'live';
    saveVideoMode('live');
    await refreshLiveState();
    await refreshVideoState();
    if (isLiveThisTab()) showToast('AI 听译已开启，字幕会显示在视频下方');
  } catch (error) {
    state.videoError = (error && error.message) || '开启 AI 听译失败';
    await refreshLiveState();
    await refreshVideoState();
  }
  state.liveBusy = false;
  renderVideoChrome();
}

/* ------------------------------------------------------------------ */
/*  Settings view                                                      */
/* ------------------------------------------------------------------ */

function detectPreset(baseUrl) {
  const normalized = normalizeBaseUrl(baseUrl);
  const match = PROVIDERS.find((provider) => provider.id !== 'custom' && provider.baseUrl === normalized);
  return match ? match.id : 'custom';
}

function hideTestResult() {
  const box = $('testResult');
  box.hidden = true;
  box.replaceChildren();
}

function setTestResult(kind, title, detail) {
  const box = $('testResult');
  box.className = `test-result${kind === 'error' ? ' is-error' : ''}`;
  const strong = document.createElement('strong');
  strong.textContent = title;
  const span = document.createElement('span');
  span.textContent = detail || '';
  box.replaceChildren(strong, span);
  box.hidden = false;
}

function setKeyVisibility(visible) {
  $('aiApiKey').type = visible ? 'text' : 'password';
  $('aiKeyToggle').textContent = visible ? '隐藏' : '显示';
  $('aiKeyToggle').setAttribute('aria-label', visible ? '隐藏 API Key' : '显示 API Key');
  $('sttApiKey').type = visible ? 'text' : 'password';
  $('sttKeyToggle').textContent = visible ? '隐藏' : '显示';
  $('sttKeyToggle').setAttribute('aria-label', visible ? '隐藏语音识别 API Key' : '显示语音识别 API Key');
}

function readSettingsForm() {
  return normalizeSettings({
    ...state.settings,
    engine: state.formEngine,
    baseUrl: $('aiBaseUrl').value,
    apiKey: $('aiApiKey').value,
    chatModel: $('aiChatModel').value,
    sttBaseUrl: $('sttBaseUrl').value,
    sttApiKey: $('sttApiKey').value,
    sttModel: $('sttModel').value,
  });
}

function fillSettingsForm(settings) {
  state.formEngine = settings.engine;
  $('aiBaseUrl').value = settings.baseUrl;
  $('aiApiKey').value = settings.apiKey;
  $('aiChatModel').value = settings.chatModel;
  $('sttBaseUrl').value = settings.sttBaseUrl;
  $('sttApiKey').value = settings.sttApiKey;
  $('sttModel').value = settings.sttModel;
  state.formPreset = detectPreset(settings.baseUrl);
  setKeyVisibility(false);
  state.formDirty = false;
  hideTestResult();
  updateSettingsFormState();
}

function updateSettingsFormState() {
  const engine = state.formEngine;
  [$('engineFree'), $('engineAi')].forEach((card) => {
    const selected = card.dataset.engine === engine;
    card.classList.toggle('is-selected', selected);
    card.setAttribute('aria-pressed', selected ? 'true' : 'false');
  });
  $('freeNote').hidden = engine !== 'free';
  $('aiPanel').hidden = engine !== 'ai';

  document.querySelectorAll('#presetRow .preset-chip').forEach((chip) => {
    chip.classList.toggle('is-active', chip.dataset.preset === state.formPreset);
  });
  const preset = PROVIDERS.find((provider) => provider.id === state.formPreset);
  $('presetNote').textContent =
    preset && preset.id !== 'custom'
      ? `${preset.name}：${preset.note}。可继续手动修改，保存后生效。`
      : '自定义：填写任意 OpenAI 兼容接口的 Base URL、密钥与模型名。';

  const aiMode = engine === 'ai';
  $('sttBaseUrl').placeholder = aiMode ? '留空沿用上方 Base URL' : 'https://api.groq.com/openai/v1';
  $('sttApiKey').placeholder = aiMode ? '留空沿用上方 API Key' : 'gsk_…（或 OpenAI Key）';
  $('sttModel').placeholder = aiMode ? '如 whisper-1 / whisper-large-v3-turbo' : '如 whisper-large-v3-turbo';

  renderSttStatus();
  updateLocalSttUi();
}

function renderSttStatus() {
  const stt = getSttConfig(readSettingsForm());
  const status = $('sttStatus');
  const local = state.localStt;
  if (stt.ok) {
    status.textContent = '听译已就绪';
    status.classList.add('is-ok');
  } else if (local && local.ok) {
    status.textContent = `本地模型已就绪（${local.modelName || 'SenseVoice'}）`;
    status.classList.add('is-ok');
  } else {
    status.textContent = `听译未配置：缺${stt.missing.join('、')}`;
    status.classList.remove('is-ok');
  }
}

function updateLocalSttUi() {
  const row = $('localSttRow');
  const text = $('localSttText');
  if (!row || !text) return;
  const local = state.localStt || {};
  row.classList.toggle('is-ok', Boolean(local.ok));
  if (local.ok) {
    const name = local.modelName || 'SenseVoice';
    text.textContent = `已检测到本地语音识别：${name}（127.0.0.1，无需 Key）。AI 听译会自动使用本地模型。`;
  } else if (local.checked) {
    text.textContent = '未检测到本地服务（可选）：运行 local-stt/start.bat 后，AI 听译可免 Key 离线转写。';
  } else {
    text.textContent = '正在检测本地服务…';
  }
  const useBtn = $('useLocalSttBtn');
  if (useBtn) useBtn.hidden = !local.ok;

  const trRow = $('localTranslateRow');
  const trText = $('localTranslateText');
  if (trRow && trText) {
    const ready = Boolean(local.ok && local.translate);
    trRow.classList.toggle('is-ok', ready);
    trRow.classList.toggle('is-warn', Boolean(local.ok && !local.translate));
    if (ready) {
      const model = local.translateModelName ? local.translateModelName.replace(/-int8$/i, '') : 'NLLB-200';
      trText.textContent = `本机翻译已就绪：${model}（127.0.0.1）· 极速翻译优先使用本机模型，不消耗云端额度。`;
    } else if (local.ok && !local.translate) {
      trText.textContent = '本地服务版本较旧（未加载翻译模型）：请关闭后重新运行 local-stt/start.bat，翻译即可改走本机。';
    } else if (local.checked) {
      trText.textContent = '未检测到本机翻译服务：运行 local-stt/start.bat 后，翻译与听译都走本机，离线且不限额度。';
    } else {
      trText.textContent = '正在检测本机翻译服务…';
    }
  }
}

async function refreshLocalStt(force = false) {
  state.localSttCheckedAt = Date.now();
  const res = await sendBg({ type: 'DETECT_LOCAL_STT', force: Boolean(force) });
  const raw = res && res.ok && res.local ? res.local : { ok: false, error: '未检测到本地服务' };
  const next = { ...raw, checked: true };
  const prev = state.localStt || {};
  const changed =
    Boolean(prev.ok) !== Boolean(next.ok) ||
    (prev.modelName || '') !== (next.modelName || '') ||
    Boolean(prev.translate) !== Boolean(next.translate);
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
  if (presetId === 'custom') {
    $('aiBaseUrl').value = '';
    $('aiChatModel').value = '';
    $('aiBaseUrl').focus();
  } else {
    $('aiBaseUrl').value = preset.baseUrl;
    $('aiChatModel').value = preset.chatModel;
    $('sttBaseUrl').value = '';
    $('sttApiKey').value = '';
    $('sttModel').value = preset.sttModel || '';
  }
  markFormDirty();
  updateSettingsFormState();
}

async function handleTestConnection() {
  if (state.test.running) return;
  const form = readSettingsForm();
  const seq = (state.test.seq += 1);
  state.test.running = true;
  const button = $('testBtn');
  button.disabled = true;
  button.textContent = '测试中…';
  setTestResult('info', '正在测试翻译连接…', '使用当前表单内容，不会自动保存。');
  try {
    const result = await testConnection(form);
    if (seq !== state.test.seq) return;
    if (result.ok) {
      setTestResult(
        'ok',
        `连接成功 · ${(result.ms / 1000).toFixed(2)}s`,
        `示例译文：${result.sample}`,
      );
    } else {
      setTestResult(
        'error',
        `连接失败 · ${(result.ms / 1000).toFixed(2)}s`,
        result.error || '请检查接口配置',
      );
    }
  } catch (error) {
    if (seq === state.test.seq) {
      setTestResult('error', '测试失败', (error && error.message) || '未知错误');
    }
  } finally {
    if (seq === state.test.seq) {
      state.test.running = false;
      button.disabled = false;
      button.textContent = '测试翻译连接';
    }
  }
}

async function handleSaveSettings() {
  const form = readSettingsForm();
  if (form.engine === 'ai') {
    const ai = getAiConfig(form);
    if (!ai.ok) {
      setTestResult('error', '还差一步：AI 配置不完整', `请补全：${ai.missing.join('、')}`);
      if (ai.missing.includes('接口地址')) $('aiBaseUrl').focus();
      else if (ai.missing.includes('文本模型')) $('aiChatModel').focus();
      else if (ai.missing.includes('API Key')) $('aiApiKey').focus();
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
    subtitleTheme: state.settings.subtitleTheme,
  });
  try {
    await chrome.storage.local.set({ settings: state.settings });
  } catch {
    setTestResult('error', '保存失败', '无法写入浏览器存储，请重试。');
    return;
  }
  state.formDirty = false;
  fillSettingsForm(state.settings);
  renderEngineIndicators();
  renderTextTools();
  renderVideoPrefs();
  renderVideoChrome();
  setTestResult(
    'ok',
    '设置已保存',
    state.settings.engine === 'ai'
      ? `当前引擎：AI 大模型 · ${state.settings.chatModel}`
      : '当前引擎：极速翻译 · 本机优先，无需密钥',
  );
  showToast('设置已保存');
}

/* ------------------------------------------------------------------ */
/*  Events & polling                                                   */
/* ------------------------------------------------------------------ */

function bindEvents() {
  document.querySelectorAll('.tab').forEach((button) => {
    button.addEventListener('click', () => setView(button.dataset.view));
  });
  $('enginePill').addEventListener('click', () => setView('settings'));

  $('sourceLang').addEventListener('change', persistLanguageChange);
  $('targetLang').addEventListener('change', persistLanguageChange);
  $('swapLang').addEventListener('click', handleSwapLanguages);

  $('textInput').addEventListener('input', () => {
    renderCharCount();
    renderTranslateButton();
  });
  $('textInput').addEventListener('keydown', (event) => {
    if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
      event.preventDefault();
      handleTranslate();
    }
  });
  $('clearText').addEventListener('click', () => {
    $('textInput').value = '';
    renderCharCount();
    resetTextResult();
    $('textInput').focus();
  });
  $('translateBtn').addEventListener('click', handleTranslate);
  $('copyResultBtn').addEventListener('click', handleCopyResult);
  $('speakResultBtn').addEventListener('click', handleSpeakResult);
  $('resultText').addEventListener('click', (event) => {
    const link = event.target.closest && event.target.closest('[data-action="open-settings"]');
    if (link) openSettings();
  });

  $('selectionToggle').addEventListener('click', toggleSelectionSetting);
  $('pageToggle').addEventListener('click', togglePageTranslation);
  $('streamToggle').addEventListener('click', toggleStreamTranslation);

  document.querySelectorAll('.mode-card').forEach((card) => {
    card.addEventListener('click', () => {
      if (state.native.active || isLiveThisTab() || state.captionBusy || state.liveBusy) return;
      state.videoMode = card.dataset.mode === 'live' ? 'live' : 'captions';
      saveVideoMode(state.videoMode);
      state.videoError = '';
      renderVideoChrome();
    });
  });
  $('captionBtn').addEventListener('click', handleCaptionClick);
  $('gotoSttBtn').addEventListener('click', () => openSettings('stt'));
  $('updateReloadBtn').addEventListener('click', async () => {
    if (state.tabId === null) return;
    try {
      await chrome.tabs.reload(state.tabId);
      showToast('已刷新页面，正在重新连接');
    } catch {
      showToast('刷新失败，请手动刷新当前页面');
      return;
    }
    state.contentReady = false;
    state.contentStale = false;
    state.contentVersion = '';
    renderUpdateBanner();
    setTimeout(() => {
      ensureContent(true)
        .then(() => renderVideoChrome())
        .catch(() => undefined);
    }, 900);
  });
  $('useLocalSttBtn').addEventListener('click', () => {
    if (!(state.localStt && state.localStt.ok)) return;
    $('sttBaseUrl').value = LOCAL_STT.baseUrl;
    $('sttApiKey').value = '';
    $('sttModel').value = LOCAL_STT.model;
    markFormDirty();
    updateSettingsFormState();
    showToast('已填入本地模型，点击「保存设置」后生效');
  });
  $('prefBilingual').addEventListener('click', () => {
    persistSubtitlePrefs({ bilingual: !state.settings.bilingual });
  });
  $('sizeSeg').addEventListener('click', (event) => {
    const button = event.target.closest('button[data-size]');
    if (button) persistSubtitlePrefs({ subtitleSize: button.dataset.size });
  });
  $('themeSeg').addEventListener('click', (event) => {
    const button = event.target.closest('button[data-theme]');
    if (button) persistSubtitlePrefs({ subtitleTheme: button.dataset.theme });
  });

  [$('engineFree'), $('engineAi')].forEach((card) => {
    card.addEventListener('click', () => {
      if (state.formEngine === card.dataset.engine) return;
      state.formEngine = card.dataset.engine === 'ai' ? 'ai' : 'free';
      markFormDirty();
      updateSettingsFormState();
    });
  });

  $('presetRow').addEventListener('click', (event) => {
    const chip = event.target.closest('.preset-chip');
    if (chip) handlePresetClick(chip.dataset.preset);
  });

  const formInputs = ['aiBaseUrl', 'aiApiKey', 'aiChatModel', 'sttBaseUrl', 'sttApiKey', 'sttModel'];
  formInputs.forEach((id) => {
    $(id).addEventListener('input', () => {
      markFormDirty();
      if (id === 'aiBaseUrl') {
        state.formPreset = detectPreset($('aiBaseUrl').value);
      }
      updateSettingsFormState();
    });
  });

  $('aiKeyToggle').addEventListener('click', () => {
    setKeyVisibility($('aiApiKey').type === 'password');
  });
  $('sttKeyToggle').addEventListener('click', () => {
    setKeyVisibility($('sttApiKey').type === 'password');
  });

  $('testBtn').addEventListener('click', handleTestConnection);
  $('saveBtn').addEventListener('click', handleSaveSettings);
}

async function pollOnce() {
  if (state.pollBusy) return;
  state.pollBusy = true;
  try {
    // The side panel stays mounted while the user switches tabs or navigates, unlike the old
    // popup that was re-created on every click. Re-sync when the active tab changes underneath us.
    await checkActiveTab();
    if (state.view === 'text' && (state.page.active || state.stream.active)) {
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
    if (state.view === 'video') {
      await refreshVideoState();
      renderVideoChrome();
    } else {
      updateTabDot();
      if (state.native.active) {
        // Keep tab dot and mode selection accurate if a native session was left running.
        renderVideoChrome();
      }
    }
  } catch {
    // Polling errors are non-fatal; the next tick retries.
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
    state.tabUrl = tab.url || tab.pendingUrl || '';
    state.tabTitle = tab.title || '';
    state.injectable = computeInjectable(state.tabUrl);
    state.siteLabel = siteLabelFromUrl(state.tabUrl);
    $('siteChip').textContent = state.siteLabel;
  } catch {
    state.injectable = false;
    state.siteLabel = '当前页面';
  }
}

let tabCheckAt = 0;
let tabSyncPromise = null;

async function syncActiveTab() {
  if (tabSyncPromise) return tabSyncPromise;
  tabSyncPromise = (async () => {
    state.contentReady = false;
    state.contentError = '';
    state.contentVersion = '';
    state.manifestVersion = '';
    state.contentStale = false;
    state.page = idlePage();
    state.stream = idleStream();
    state.native = idleNative();
    state.contentLive = idleContentLive();
    state.videoError = '';
    state.toolsNote = null;
    state.live = idleLive();

    await initTab();
    renderUpdateBanner();
    renderTextTools();
    renderVideoChrome();
    updateTabDot();

    if (state.injectable) await ensureContent();
    if (state.contentReady) {
      await refreshVideoState().catch(() => undefined);
      await refreshPageState().catch(() => undefined);
      await refreshStreamState().catch(() => undefined);
    }
    await refreshLiveState().catch(() => undefined);
    if (isLiveThisTab()) {
      state.videoMode = 'live';
      saveVideoMode('live');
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
  const url = tab.url || tab.pendingUrl || '';
  if (tab.id === state.tabId && url === state.tabUrl) return;
  await syncActiveTab();
}

async function init() {
  fillLanguageSelects();
  bindEvents();
  await loadSettings();
  refreshLocalStt(true)
    .then((changed) => {
      if (changed) renderVideoChrome();
    })
    .catch(() => undefined);
  $('sourceLang').value = state.settings.sourceLang;
  $('targetLang').value = state.settings.targetLang;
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
    state.videoMode = 'live';
    saveVideoMode('live');
  }

  setView('text');
  renderVideoChrome();
  renderTextTools();
  renderVideoPrefs();
  renderEngineIndicators();
  updateTabDot();

  if (state.contentReady) {
    refreshPageState().then(renderTextTools).catch(() => undefined);
    refreshStreamState().then(renderTextTools).catch(() => undefined);
  }
  startPolling();
}

init().catch((error) => {
  console.warn('[译幕] popup init failed', error);
  const fallback = document.querySelector('.view.is-active');
  if (fallback) {
    const tip = document.createElement('p');
    tip.className = 'privacy-line';
    tip.textContent = '弹窗初始化出现异常，请关闭后重新打开。';
    fallback.append(tip);
  }
});
