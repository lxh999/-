import cssText from './content.css';
import { normalizeSettings } from '../shared/config.js';
import { Overlay } from './overlay.js';
import { PageTranslator } from './page-translator.js';
import { StreamTranslator } from './stream-translator.js';
import { SelectionTranslator } from './selection.js';
import { CaptionController } from './captions.js';

(function bootstrap() {
  if (window.top !== window) return;
  if (window.__YIMU_CONTENT_LOADED__) return;
  window.__YIMU_CONTENT_LOADED__ = true;

  /* ------------------------------------------------------------------ */
  /*  Shadow DOM host                                                   */
  /* ------------------------------------------------------------------ */

  // A re-injected content script can inherit a host left behind by an earlier build
  // (for example after the extension was updated): drop it so only one overlay exists.
  try {
    document.querySelectorAll('#yimu-root').forEach((old) => old.remove());
  } catch {
    // Ignore.
  }

  const host = document.createElement('div');
  host.id = 'yimu-root';
  host.setAttribute('data-yimu-ui', '');
  host.style.cssText = [
    'all: initial',
    'position: fixed',
    'inset: 0',
    'width: 100vw',
    'height: 100vh',
    'margin: 0',
    'padding: 0',
    'border: 0',
    'background: transparent',
    'overflow: visible',
    'z-index: 2147483647',
    'pointer-events: none',
    'display: block',
  ].join(' !important; ') + ' !important;';

  const shadow = host.attachShadow({ mode: 'open' });
  // Constructed stylesheets are immune to strict page style-src CSPs; fall back to <style> if needed.
  let styleApplied = false;
  try {
    if ('adoptedStyleSheets' in Document.prototype || 'adoptedStyleSheets' in ShadowRoot.prototype) {
      const sheet = new CSSStyleSheet();
      sheet.replaceSync(cssText);
      shadow.adoptedStyleSheets = [sheet];
      styleApplied = true;
    }
  } catch {
    styleApplied = false;
  }
  if (!styleApplied) {
    const style = document.createElement('style');
    style.textContent = cssText;
    shadow.appendChild(style);
  }
  const stage = document.createElement('div');
  stage.className = 'ym-stage';
  shadow.appendChild(stage);
  (document.documentElement || document.body).appendChild(host);

  /* ------------------------------------------------------------------ */
  /*  Settings store (synced from chrome.storage.local)                  */
  /* ------------------------------------------------------------------ */

  const store = {
    value: normalizeSettings(null),
    listeners: new Set(),
    subscribe(fn) {
      this.listeners.add(fn);
      return () => this.listeners.delete(fn);
    },
    set(raw) {
      this.value = normalizeSettings(raw);
      for (const fn of Array.from(this.listeners)) {
        try {
          fn(this.value);
        } catch (error) {
          console.warn('[译幕] settings listener failed', error);
        }
      }
    },
    async load() {
      try {
        const stored = await chrome.storage.local.get('settings');
        if (stored && stored.settings) this.set(stored.settings);
      } catch {
        // Extension context may have been invalidated; defaults are still usable.
      }
    },
  };

  async function translate(texts, options = {}) {
    let response;
    try {
      response = await chrome.runtime.sendMessage({
        type: 'TRANSLATE_TEXTS',
        texts,
        domain: options.domain || 'text',
        context: options.context || '',
      });
    } catch (error) {
      const invalidated = /context invalidated|receiving end does not exist/i.test(
        String((error && error.message) || ''),
      );
      const wrapped = new Error(
        invalidated ? '扩展已更新或暂时不可用，请刷新当前页面后重试' : '无法连接译幕后台，请刷新页面后重试',
      );
      wrapped.code = 'messaging';
      throw wrapped;
    }
    if (!response) {
      const empty = new Error('译幕后台没有响应，请刷新页面后重试');
      empty.code = 'no_response';
      throw empty;
    }
    if (!response.ok) {
      const failure = new Error(response.error || '翻译失败，请稍后重试');
      failure.code = response.code || 'error';
      failure.fatal = Boolean(response.fatal);
      failure.status = response.status || 0;
      throw failure;
    }
    return response.translations || [];
  }

  /* ------------------------------------------------------------------ */
  /*  Feature controllers                                               */
  /* ------------------------------------------------------------------ */

  const overlay = new Overlay(stage, host);
  const pageTranslator = new PageTranslator({ store, translate, host });
  const streamTranslator = new StreamTranslator({ store, translate });
  const selection = new SelectionTranslator({ stage, shadowRoot: shadow, host, store, translate });
  const captions = new CaptionController({ overlay, store, translate });

  function applySettings(settings) {
    overlay.setStyle({
      theme: settings.subtitleTheme,
      size: settings.subtitleSize,
      bilingual: settings.bilingual,
    });
  }

  applySettings(store.value);
  store.subscribe((settings) => {
    applySettings(settings);
    selection.syncSettings(settings);
    captions.syncSettings(settings);
  });

  const ready = store.load();

  chrome.storage.onChanged.addListener((changes, areaName) => {
    if (areaName === 'local' && changes.settings) {
      store.set(changes.settings.newValue);
    }
  });

  /* ------------------------------------------------------------------ */
  /*  Messaging                                                         */
  /* ------------------------------------------------------------------ */

  const handlers = {
    PING: async () => ({ ok: true, version: chrome.runtime.getManifest().version }),

    PAGE_TRANSLATE_START: async () => {
      await ready;
      if (streamTranslator.getState().active) {
        return { ok: false, error: '实时跟译正在运行，请先停止它再开启整页翻译' };
      }
      const state = pageTranslator.start();
      return { ok: true, state };
    },
    PAGE_TRANSLATE_STOP: async () => {
      await ready;
      return { ok: true, state: pageTranslator.restore() };
    },
    PAGE_GET_STATE: async () => {
      return { ok: true, state: pageTranslator.getState() };
    },

    STREAM_TRANSLATE_START: async () => {
      await ready;
      if (pageTranslator.getState().active) {
        return { ok: false, error: '整页翻译正在运行，请先停止它再开启实时跟译' };
      }
      const state = streamTranslator.start();
      return { ok: true, state };
    },
    STREAM_TRANSLATE_STOP: async () => {
      await ready;
      return { ok: true, state: streamTranslator.restore() };
    },
    STREAM_GET_STATE: async () => {
      return { ok: true, state: streamTranslator.getState() };
    },

    SHOW_SELECTION_CARD: async (message) => {
      await ready;
      selection.showFromContextMenu(message.text);
      return { ok: true };
    },

    CAPTIONS_START: async () => {
      await ready;
      const result = await captions.startNative();
      if (result.ok) return { ok: true, videos: result.videos, state: captions.getState() };
      return { ok: false, error: result.error || '开启失败', code: result.code || 'error', state: captions.getState() };
    },
    CAPTIONS_STOP: async () => {
      await ready;
      return { ok: true, state: captions.stopNative() };
    },
    GET_VIDEO_STATE: async () => ({ ok: true, state: captions.getState() }),

    LIVE_PREPARE: async () => {
      await ready;
      captions.handleLivePrepare();
      return { ok: true };
    },
    LIVE_STATUS: async (message) => {
      captions.handleLiveStatus(message.phase, message.error);
      return { ok: true };
    },
    LIVE_SUBTITLE: async (message) => {
      captions.handleLiveSubtitle(message);
      return { ok: true };
    },
    LIVE_STOPPED: async (message) => {
      captions.handleLiveStopped(message);
      return { ok: true };
    },
  };

  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (!message || typeof message !== 'object') return undefined;
    const handler = handlers[message.type];
    if (!handler) return undefined;
    Promise.resolve(handler(message, sender))
      .then((response) => sendResponse(response === undefined ? { ok: true } : response))
      .catch((error) => {
        console.warn('[译幕] content handler failed', message.type, error);
        sendResponse({ ok: false, error: (error && error.message) || '操作失败' });
      });
    return true;
  });

  /* ------------------------------------------------------------------ */
  /*  Keep host mounted & re-attach to an ongoing live session           */
  /* ------------------------------------------------------------------ */

  try {
    const mountObserver = new MutationObserver(() => {
      if (!host.isConnected) {
        try {
          (document.documentElement || document.body).appendChild(host);
        } catch {
          // Ignore.
        }
      }
    });
    mountObserver.observe(document.documentElement, { childList: true });
  } catch {
    // Ignore.
  }

  ready
    .then(() =>
      chrome.runtime.sendMessage({ type: 'CONTENT_HELLO' }).then((response) => {
        if (response && response.ok && response.live) captions.attachLive(response.live);
      }),
    )
    .catch(() => undefined);
})();
