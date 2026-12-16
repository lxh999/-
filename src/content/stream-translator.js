import { shouldSkipText } from '../shared/config.js';

const BATCH_ITEMS = 12;
const BATCH_CHARS = 700;
const MAX_PENDING = 80;
const MAX_INFLIGHT = 2;
const KICK_DELAY_MS = 65;
const SCROLL_THROTTLE_MS = 240;
const MAX_TEXT_CHARS = 600;
const GENERIC_SCAN_LIMIT = 900;

const SKIP_TAGS = new Set([
  'SCRIPT',
  'STYLE',
  'NOSCRIPT',
  'TEMPLATE',
  'TEXTAREA',
  'SELECT',
  'OPTION',
  'CODE',
  'PRE',
  'SVG',
  'CANVAS',
  'IFRAME',
  'OBJECT',
  'EMBED',
  'VIDEO',
  'AUDIO',
  'KBD',
  'SAMP',
  'VAR',
  'MATH',
  'HEAD',
  'TITLE',
  'META',
  'LINK',
  'BASE',
  'MAP',
  'AREA',
  'DATALIST',
  'PROGRESS',
  'METER',
  'INPUT',
  'BUTTON',
]);

const SKIP_CLOSEST = [
  '[data-yimu-ui]',
  '[translate="no"]',
  '.notranslate',
  '[contenteditable="true"]',
  '[contenteditable=""]',
  '[aria-hidden="true"]',
  'script',
  'style',
  'noscript',
  'code',
  'pre',
  'svg',
  'canvas',
  'textarea',
  'select',
  'option',
  'button',
  'input',
  'kbd',
  'samp',
].join(',');

const GENERIC_SKIP_CLOSEST = [
  SKIP_CLOSEST,
  'a',
  'nav',
  'header',
  'footer',
  'label',
  '[role="button"]',
  '[role="navigation"]',
  '[role="menu"]',
  '[class*="username" i]',
  '[class*="user-name" i]',
  '[class*="timestamp" i]',
  '[class*="chat-author" i]',
  '[data-a-target="chat-username"]',
].join(',');

const TWITCH_ROW_SELECTOR = '.chat-line__message';
const TWITCH_TARGET_SELECTOR = '[data-a-target="chat-message-text"], .text-fragment';
const TWITCH_IGNORE_SELECTOR =
  '.chat-author__display-name, .chat-line__username, .chat-line__message--badges, [data-a-target="chat-username"], [class*="timestamp" i], [class*="badge" i]';
const YOUTUBE_ROW_SELECTOR =
  'yt-live-chat-text-message-renderer, yt-live-chat-paid-message-renderer, yt-live-chat-membership-item-renderer, yt-live-chat-paid-sticker-renderer';

function normalizeText(value) {
  return String(value == null ? '' : value)
    .replace(/\s+/g, ' ')
    .trim();
}

function isVisibleInViewport(el, margin = 120) {
  if (!el || !el.isConnected) return false;
  let rect;
  try {
    rect = el.getBoundingClientRect();
  } catch {
    return false;
  }
  if (!rect || (rect.width === 0 && rect.height === 0)) return false;
  const vw = window.innerWidth || document.documentElement.clientWidth || 0;
  const vh = window.innerHeight || document.documentElement.clientHeight || 0;
  return rect.bottom >= -margin && rect.top <= vh + margin && rect.right >= -margin && rect.left <= vw + margin;
}

function elementHasArea(el) {
  if (!el || !el.isConnected) return false;
  try {
    const rect = el.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0;
  } catch {
    return false;
  }
}

/**
 * Resolve the site adapter. Chat sites are matched strictly on message nodes so we never touch
 * usernames, badges, timestamps or chat chrome; other pages fall back to translating new or
 * scrolled-into-view text in place.
 */
export function resolveStreamAdapter(hostname = location.hostname, doc = document) {
  const hasTwitchRows = Boolean(
    doc && (doc.querySelector(TWITCH_ROW_SELECTOR) || doc.querySelector('[data-a-target="chat-line-message"]')),
  );
  if (/(^|\.)twitch\.tv$/i.test(hostname) || hasTwitchRows) {
    return {
      id: 'twitch',
      label: 'Twitch 聊天',
      jitter: false,
      isVisibleRow: (row) => elementHasArea(row) && isVisibleInViewport(row),
      collectRow: (row) => {
        const targets = [];
        const preferred = row.querySelectorAll(TWITCH_TARGET_SELECTOR);
        for (const el of preferred) {
          const ignored = el.closest(TWITCH_IGNORE_SELECTOR);
          if (ignored && row.contains(ignored) && ignored !== row) continue;
          targets.push(el);
        }
        if (!targets.length) {
          // Fallback for layout variants that drop the data attribute or fragment class.
          for (const child of row.querySelectorAll('span, div')) {
            if (child.children.length) continue;
            if (child.closest(TWITCH_IGNORE_SELECTOR)) continue;
            if (normalizeText(child.textContent)) targets.push(child);
          }
        }
        return targets;
      },
    };
  }
  if (/(^|\.)youtube\.com$/i.test(hostname) || Boolean(doc && doc.querySelector(YOUTUBE_ROW_SELECTOR))) {
    return {
      id: 'youtube',
      label: 'YouTube 直播聊天',
      isVisibleRow: (row) => elementHasArea(row) && isVisibleInViewport(row),
      collectRow: (row) => {
        const message = row.querySelector('#message');
        return message ? [message] : [];
      },
    };
  }
  return { id: 'generic', label: '', collectRow: null };
}

export class StreamTranslator {
  constructor({ store, translate }) {
    this.store = store;
    this.translate = translate;
    this.active = false;
    this.runId = 0;
    this.adapter = resolveStreamAdapter();
    this.error = '';
    this.errorCode = '';
    this.total = 0;
    this.done = 0;
    this.failed = 0;
    this.inFlight = 0;
    this.queue = [];
    this.records = [];
    this.nodeStates = new WeakMap();
    this.observer = null;
    this.kickTimer = null;
    this.scrollTimer = null;
    this.scrollHandler = null;
    this.rowsSeen = 0;
  }

  getState() {
    return {
      active: this.active,
      site: this.adapter ? this.adapter.id : 'generic',
      label: this.adapter ? this.adapter.label : '',
      total: this.total,
      done: this.done,
      failed: this.failed,
      pending: this.queue.length + this.inFlight,
      rows: this.rowsSeen,
      error: this.error,
      code: this.errorCode,
    };
  }

  isIgnoredNode(node) {
    const parent = node && node.parentElement;
    if (!parent) return true;
    if (SKIP_TAGS.has(parent.tagName)) return true;
    try {
      const selector = this.adapter && this.adapter.id === 'generic' ? GENERIC_SKIP_CLOSEST : SKIP_CLOSEST;
      return Boolean(parent.closest(selector));
    } catch {
      return false;
    }
  }

  scheduleNode(node, { force = false } = {}) {
    if (!this.active || this.error) return false;
    if (!node || node.nodeType !== Node.TEXT_NODE || !node.isConnected) return false;
    if (this.isIgnoredNode(node)) return false;
    const raw = node.nodeValue || '';
    const core = normalizeText(raw);
    if (!core || core.length < 2 || core.length > MAX_TEXT_CHARS) return false;
    if (!/\p{L}/u.test(core)) return false;
    if (shouldSkipText(core, this.store.value)) return false;

    const existing = this.nodeStates.get(node);
    if (existing) {
      if (existing.original === raw || existing.applied === raw) {
        if (!force) return false;
        if (existing.applied === raw) return false;
      }
    }

    const state = { original: raw, applied: '', status: 'queued' };
    this.nodeStates.set(node, state);
    const job = {
      node,
      text: core,
      original: raw,
      state,
      applied: false,
    };
    this.queue.push(job);
    this.total += 1;
    if (this.queue.length > MAX_PENDING) {
      const dropped = this.queue.splice(0, this.queue.length - MAX_PENDING);
      for (const old of dropped) {
        if (this.nodeStates.get(old.node) === old.state) this.nodeStates.delete(old.node);
      }
    }
    this.scheduleKick(KICK_DELAY_MS);
    return true;
  }

  collectTextNodes(rootEl) {
    if (!rootEl || !this.active || this.error) return;
    if (rootEl.nodeType === Node.TEXT_NODE) {
      this.scheduleNode(rootEl);
      return;
    }
    if (rootEl.nodeType !== Node.ELEMENT_NODE) return;
    if (!rootEl.isConnected) return;
    try {
      if (rootEl.matches(SKIP_CLOSEST)) return;
    } catch {
      // Ignore selector errors on exotic SVG nodes.
    }
    const walker = document.createTreeWalker(rootEl, NodeFilter.SHOW_TEXT);
    let node = walker.nextNode();
    let guard = 0;
    while (node && guard < 200 && this.queue.length < MAX_PENDING) {
      guard += 1;
      this.scheduleNode(node);
      node = walker.nextNode();
    }
  }

  scanTwitchRows() {
    const rows = document.querySelectorAll(TWITCH_ROW_SELECTOR);
    let visibleRows = 0;
    for (const row of rows) {
      if (!this.adapter.isVisibleRow(row)) continue;
      visibleRows += 1;
      for (const target of this.adapter.collectRow(row)) {
        if (this.queue.length >= MAX_PENDING) break;
        this.collectTextNodes(target);
      }
      if (this.queue.length >= MAX_PENDING) break;
    }
    this.rowsSeen = visibleRows;
  }

  scanYouTubeRows() {
    const rows = document.querySelectorAll(YOUTUBE_ROW_SELECTOR);
    let visibleRows = 0;
    for (const row of rows) {
      if (!this.adapter.isVisibleRow(row)) continue;
      visibleRows += 1;
      for (const target of this.adapter.collectRow(row)) {
        if (this.queue.length >= MAX_PENDING) break;
        this.collectTextNodes(target);
      }
      if (this.queue.length >= MAX_PENDING) break;
    }
    this.rowsSeen = visibleRows;
  }

  scanGeneric() {
    if (!document.body) return;
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let node = walker.nextNode();
    let visited = 0;
    let touched = 0;
    while (node && visited < GENERIC_SCAN_LIMIT && this.queue.length < MAX_PENDING) {
      visited += 1;
      const raw = node.nodeValue || '';
      if (raw.trim().length >= 2) {
        const existing = this.nodeStates.get(node);
        if (!existing && this.scheduleNode(node)) touched += 1;
      }
      node = walker.nextNode();
    }
    this.rowsSeen = touched;
  }

  scanVisible() {
    if (!this.active || this.error) return;
    if (this.adapter.id === 'twitch') this.scanTwitchRows();
    else if (this.adapter.id === 'youtube') this.scanYouTubeRows();
    else this.scanGeneric();
    if (this.queue.length) this.scheduleKick(KICK_DELAY_MS);
  }

  handleAddedNode(node) {
    if (!this.active || this.error || !node) return;
    if (node.nodeType === Node.TEXT_NODE) {
      if (this.adapter.id === 'twitch' || this.adapter.id === 'youtube') {
        const host = node.parentElement;
        if (!host) return;
        const target = host.closest(this.adapter.id === 'twitch' ? TWITCH_TARGET_SELECTOR : '#message');
        if (!target) return;
        if (this.adapter.id === 'twitch' && target.closest(TWITCH_IGNORE_SELECTOR)) return;
        this.collectTextNodes(target);
      } else {
        const parent = node.parentElement;
        if (parent && isVisibleInViewport(parent)) this.scheduleNode(node);
      }
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return;
    if (node.hasAttribute && node.hasAttribute('data-yimu-ui')) return;
    if (this.adapter.id === 'twitch') {
      const rows = [];
      if (node.matches && node.matches(TWITCH_ROW_SELECTOR)) rows.push(node);
      if (node.querySelectorAll) rows.push(...node.querySelectorAll(TWITCH_ROW_SELECTOR));
      if (rows.length) {
        for (const row of rows) {
          if (!this.adapter.isVisibleRow(row)) continue;
          for (const target of this.adapter.collectRow(row)) {
            if (this.queue.length >= MAX_PENDING) break;
            this.collectTextNodes(target);
          }
        }
        return;
      }
      const direct = node.closest ? node.closest(TWITCH_TARGET_SELECTOR) : null;
      if (direct) {
        const row = direct.closest(TWITCH_ROW_SELECTOR);
        if (row && this.adapter.isVisibleRow(row) && !direct.closest(TWITCH_IGNORE_SELECTOR)) {
          this.collectTextNodes(direct);
        }
      }
      return;
    }
    if (this.adapter.id === 'youtube') {
      const rows = [];
      if (node.matches && node.matches(YOUTUBE_ROW_SELECTOR)) rows.push(node);
      if (node.querySelectorAll) rows.push(...node.querySelectorAll(YOUTUBE_ROW_SELECTOR));
      for (const row of rows) {
        if (!this.adapter.isVisibleRow(row)) continue;
        for (const target of this.adapter.collectRow(row)) {
          if (this.queue.length >= MAX_PENDING) break;
          this.collectTextNodes(target);
        }
      }
      return;
    }
    if (isVisibleInViewport(node)) {
      this.collectTextNodes(node);
      if (this.queue.length < MAX_PENDING) {
        for (const child of node.querySelectorAll('*')) {
          if (this.queue.length >= MAX_PENDING) break;
          if (child.children.length === 0 && isVisibleInViewport(child)) this.collectTextNodes(child);
        }
      }
    }
  }

  handleCharacterData(node) {
    if (!this.active || this.error || !node || node.nodeType !== Node.TEXT_NODE) return;
    const value = node.nodeValue || '';
    const existing = this.nodeStates.get(node);
    if (existing && (existing.applied === value || existing.original === value)) return;
    if (this.adapter.id === 'twitch' || this.adapter.id === 'youtube') {
      const host = node.parentElement;
      if (!host) return;
      const target = host.closest(this.adapter.id === 'twitch' ? TWITCH_TARGET_SELECTOR : '#message');
      if (!target) return;
      if (this.adapter.id === 'twitch') {
        const row = target.closest(TWITCH_ROW_SELECTOR);
        if (!row || !this.adapter.isVisibleRow(row) || target.closest(TWITCH_IGNORE_SELECTOR)) return;
      }
      this.scheduleNode(node, { force: true });
      return;
    }
    const parent = node.parentElement;
    if (parent && isVisibleInViewport(parent)) this.scheduleNode(node, { force: true });
  }

  setupObserver() {
    if (this.observer) this.observer.disconnect();
    this.observer = new MutationObserver((mutations) => {
      if (!this.active || this.error) return;
      let added = false;
      for (const mutation of mutations) {
        if (mutation.type === 'childList') {
          for (const node of mutation.addedNodes) {
            this.handleAddedNode(node);
            added = true;
          }
        } else if (mutation.type === 'characterData') {
          this.handleCharacterData(mutation.target);
          added = true;
        }
      }
      if (added && this.queue.length) this.scheduleKick(KICK_DELAY_MS);
    });
    const target = document.body || document.documentElement;
    this.observer.observe(target, { childList: true, subtree: true, characterData: true });
  }

  disconnectObserver() {
    if (this.observer) {
      this.observer.disconnect();
      this.observer = null;
    }
  }

  setupScrollListener() {
    this.scrollHandler = () => {
      if (!this.active || this.error || this.scrollTimer) return;
      this.scrollTimer = setTimeout(() => {
        this.scrollTimer = null;
        if (this.active && !this.error) this.scanVisible();
      }, SCROLL_THROTTLE_MS);
    };
    window.addEventListener('scroll', this.scrollHandler, true);
  }

  teardownScrollListener() {
    if (this.scrollHandler) window.removeEventListener('scroll', this.scrollHandler, true);
    this.scrollHandler = null;
    if (this.scrollTimer) {
      clearTimeout(this.scrollTimer);
      this.scrollTimer = null;
    }
  }

  scheduleKick(delay = KICK_DELAY_MS) {
    if (!this.active || this.error || this.kickTimer) return;
    this.kickTimer = setTimeout(() => {
      this.kickTimer = null;
      this.flush();
    }, delay);
  }

  takeBatch() {
    const batch = [];
    let chars = 0;
    while (this.queue.length && batch.length < BATCH_ITEMS) {
      const next = this.queue[0];
      if (batch.length > 0 && chars + next.text.length > BATCH_CHARS) break;
      batch.push(this.queue.shift());
      chars += next.text.length;
    }
    return batch;
  }

  flush() {
    if (!this.active || this.error) return;
    while (this.inFlight < MAX_INFLIGHT && this.queue.length) {
      const batch = this.takeBatch();
      if (!batch.length) break;
      this.runBatch(batch);
    }
  }

  async runBatch(batch) {
    const runId = this.runId;
    this.inFlight += 1;
    try {
      const translations = await this.translate(
        batch.map((job) => job.text),
        { domain: 'stream' },
      );
      if (!this.active || this.error || runId !== this.runId) return;
      for (let i = 0; i < batch.length; i += 1) {
        const job = batch[i];
        if (!job || job.applied) continue;
        job.applied = true;
        const node = job.node;
        const value = typeof translations[i] === 'string' ? translations[i].trim() : '';
        if (!node || !node.isConnected || node.nodeValue !== job.original || this.nodeStates.get(node) !== job.state) {
          this.failed += 1;
          continue;
        }
        if (!value || value === job.text) {
          job.state.status = 'same';
          this.failed += 1;
          continue;
        }
        const match = job.original.match(/^(\s*)([\s\S]*?)(\s*)$/);
        const lead = match ? match[1] : '';
        const trail = match ? match[3] : '';
        const applied = `${lead}${value}${trail}`;
        try {
          node.nodeValue = applied;
          job.state.status = 'done';
          job.state.applied = applied;
          this.records.push({ node, original: job.original, applied });
          this.done += 1;
        } catch {
          job.state.status = 'error';
          this.failed += 1;
        }
      }
    } catch (error) {
      if (!this.active || runId !== this.runId) return;
      this.error = (error && error.message) || '实时翻译失败，请稍后重试';
      this.errorCode = (error && error.code) || 'error';
      this.failed += batch.length;
      this.queue.length = 0;
      if (this.kickTimer) {
        clearTimeout(this.kickTimer);
        this.kickTimer = null;
      }
    } finally {
      this.inFlight = Math.max(0, this.inFlight - 1);
      if (this.active && !this.error && this.queue.length) this.scheduleKick(0);
    }
  }

  start() {
    if (this.active) return this.getState();
    this.runId += 1;
    this.adapter = resolveStreamAdapter();
    this.active = true;
    this.error = '';
    this.errorCode = '';
    this.total = 0;
    this.done = 0;
    this.failed = 0;
    this.inFlight = 0;
    this.queue = [];
    this.records = [];
    this.nodeStates = new WeakMap();
    this.rowsSeen = 0;
    this.setupObserver();
    this.setupScrollListener();
    this.scanVisible();
    if (this.queue.length) this.scheduleKick(0);
    return this.getState();
  }

  restore() {
    this.active = false;
    this.runId += 1;
    if (this.kickTimer) {
      clearTimeout(this.kickTimer);
      this.kickTimer = null;
    }
    this.queue = [];
    this.disconnectObserver();
    this.teardownScrollListener();

    const records = this.records.slice().reverse();
    this.records = [];
    for (const record of records) {
      try {
        if (record.node.isConnected && record.node.nodeValue === record.applied) {
          record.node.nodeValue = record.original;
        }
      } catch {
        // Node was removed or changed by the page.
      }
    }
    this.nodeStates = new WeakMap();
    this.error = '';
    this.errorCode = '';
    this.total = 0;
    this.done = 0;
    this.failed = 0;
    this.inFlight = 0;
    this.rowsSeen = 0;
    return this.getState();
  }
}
