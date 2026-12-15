import { shouldSkipText } from '../shared/config.js';

const MAX_JOBS = 800;
const BATCH_ITEMS = 24;
const BATCH_CHARS = 3000;
const BLOCK_MAX_CHARS = 3000;
const TEXT_MAX_CHARS = 2500;

const TEXT_BLOCK_TAGS = new Set([
  'P',
  'H1',
  'H2',
  'H3',
  'H4',
  'H5',
  'H6',
  'LI',
  'BLOCKQUOTE',
  'FIGCAPTION',
  'TD',
  'TH',
  'DT',
  'DD',
  'CAPTION',
  'SUMMARY',
  'ADDRESS',
]);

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
]);

const NON_BLOCK_DISPLAYS = new Set([
  'inline',
  'inline-block',
  'inline-flex',
  'inline-grid',
  'inline-table',
  'contents',
  'ruby',
  'ruby-text',
  'ruby-base',
  'ruby-base-container',
  'ruby-text-container',
  'none',
]);

const SKIP_DESCENDANT_SELECTOR = [
  'code',
  'pre',
  'svg',
  'canvas',
  'iframe',
  'video',
  'audio',
  'script',
  'style',
  'noscript',
  'textarea',
  'select',
  '[data-yimu-ui]',
  '[translate="no"]',
  '.notranslate',
  '[contenteditable="true"]',
  '[contenteditable=""]',
  '[aria-hidden="true"]',
].join(',');

const SKIP_ROOT_SELECTOR = [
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
  'textarea',
  'select',
].join(',');

function normalizeSpace(value) {
  return String(value == null ? '' : value)
    .replace(/\s+/g, ' ')
    .trim();
}

function readElementText(root) {
  let out = '';
  const visit = (node) => {
    if (node.nodeType === Node.TEXT_NODE) {
      out += node.nodeValue || '';
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return;
    const tag = node.tagName;
    if (tag === 'BR') {
      out += ' ';
      return;
    }
    if (SKIP_TAGS.has(tag)) return;
    for (const child of node.childNodes) visit(child);
  };
  for (const child of root.childNodes) visit(child);
  return normalizeSpace(out);
}

export class PageTranslator {
  constructor({ store, translate, host }) {
    this.store = store;
    this.translate = translate;
    this.host = host;

    this.active = false;
    this.collecting = false;
    this.processing = false;
    this.mutating = false;
    this.runId = 0;
    this.error = '';
    this.errorCode = '';
    this.total = 0;
    this.done = 0;
    this.failed = 0;
    this.jobCount = 0;

    this.queue = [];
    this.records = [];
    this.observer = null;
    this.seenNodes = new WeakSet();
    this.seenPlaceholders = new WeakSet();
    this.processedBlocks = new WeakSet();
  }

  getState() {
    return {
      active: this.active,
      total: this.total,
      done: this.done,
      failed: this.failed,
      error: this.error,
      code: this.errorCode,
      translated: this.records.length,
    };
  }

  isTranslatable(text) {
    if (!text || text.length < 2 || text.length > BLOCK_MAX_CHARS) return false;
    if (!/\p{L}/u.test(text)) return false;
    return !shouldSkipText(text, this.store.value);
  }

  shouldSkipElement(el) {
    if (!el || el.nodeType !== Node.ELEMENT_NODE) return true;
    if (SKIP_TAGS.has(el.tagName)) return true;
    if (el.hasAttribute('data-yimu-ui')) return true;
    if (el.classList && el.classList.contains('notranslate')) return true;
    const translateAttr = el.getAttribute('translate');
    if (translateAttr && translateAttr.toLowerCase() === 'no') return true;
    const editable = el.getAttribute('contenteditable');
    if (editable !== null && editable !== 'false') return true;
    if (el.getAttribute('aria-hidden') === 'true') return true;
    return false;
  }

  isHiddenElement(el) {
    let style;
    try {
      style = getComputedStyle(el);
    } catch {
      return false;
    }
    return style.display === 'none' || style.visibility === 'hidden' || style.visibility === 'collapse';
  }

  isLeafTextBlock(el) {
    if (!TEXT_BLOCK_TAGS.has(el.tagName)) return false;
    for (const child of el.children) {
      if (SKIP_TAGS.has(child.tagName) || this.shouldSkipElement(child)) return false;
      let display = '';
      try {
        display = getComputedStyle(child).display;
      } catch {
        display = 'inline';
      }
      if (!NON_BLOCK_DISPLAYS.has(display)) return false;
    }
    if (el.querySelector(SKIP_DESCENDANT_SELECTOR)) return false;
    const text = readElementText(el);
    if (text.length > BLOCK_MAX_CHARS) return false;
    return this.isTranslatable(text);
  }

  enqueue(jobs) {
    if (!this.active || this.error) return;
    if (!jobs || !jobs.length) return;
    const room = MAX_JOBS - this.jobCount;
    if (room <= 0) return;
    const list = jobs.length > room ? jobs.slice(0, room) : jobs;
    this.jobCount += list.length;
    this.total += list.length;
    for (const job of list) this.queue.push(job);
    this.kick();
  }

  addBlock(el) {
    const text = readElementText(el);
    if (!this.isTranslatable(text)) return;
    if (this.processedBlocks.has(el)) return;
    this.processedBlocks.add(el);
    const record = {
      type: 'block',
      el,
      originalHTML: '',
      originalText: text,
      applied: '',
    };
    const job = {
      text,
      apply: (translated) => {
        const clean = normalizeSpace(translated);
        if (!clean || clean === text) return;
        record.originalHTML = el.innerHTML;
        record.originalText = text;
        record.applied = translated;
        el.textContent = translated;
        this.records.push(record);
      },
    };
    this.enqueue([job]);
  }

  addTextNode(node) {
    if (!node || node.nodeType !== Node.TEXT_NODE) return;
    if (this.seenNodes.has(node)) return;
    const parent = node.parentElement;
    if (!parent) return;
    const original = node.nodeValue || '';
    const core = normalizeSpace(original);
    if (core.length > TEXT_MAX_CHARS) return;
    if (!this.isTranslatable(core)) return;
    this.seenNodes.add(node);
    const match = original.match(/^(\s*)([\s\S]*?)(\s*)$/);
    const lead = match ? match[1] : '';
    const trail = match ? match[3] : '';
    const job = {
      text: core,
      apply: (translated) => {
        if (normalizeSpace(translated) === core) return;
        if (!node.isConnected || node.nodeValue !== original) return;
        const value = `${lead}${translated}${trail}`;
        node.nodeValue = value;
        this.records.push({ type: 'text', node, original, applied: value });
      },
    };
    this.enqueue([job]);
  }

  addPlaceholder(el) {
    if (!el.hasAttribute('placeholder')) return;
    if (this.seenPlaceholders.has(el)) return;
    const original = el.getAttribute('placeholder') || '';
    const text = normalizeSpace(original);
    if (!text || !this.isTranslatable(text)) return;
    this.seenPlaceholders.add(el);
    const job = {
      text,
      apply: (translated) => {
        if (normalizeSpace(translated) === text) return;
        if (el.getAttribute('placeholder') !== original) return;
        el.setAttribute('placeholder', translated);
        this.records.push({ type: 'attr', el, attr: 'placeholder', original, applied: translated });
      },
    };
    this.enqueue([job]);
  }

  walk(el) {
    if (!el || el.nodeType !== Node.ELEMENT_NODE) return;
    if (this.jobCount >= MAX_JOBS) return;

    if (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') {
      if (!this.isHiddenElement(el)) this.addPlaceholder(el);
      return;
    }
    if (this.shouldSkipElement(el)) return;
    if (this.isHiddenElement(el)) return;

    if (this.isLeafTextBlock(el)) {
      this.addBlock(el);
      return;
    }

    for (const child of el.childNodes) {
      if (this.jobCount >= MAX_JOBS) return;
      if (child.nodeType === Node.TEXT_NODE) this.addTextNode(child);
      else if (child.nodeType === Node.ELEMENT_NODE && child.tagName !== 'BR') this.walk(child);
    }
  }

  setupObserver() {
    if (this.observer) this.observer.disconnect();
    this.observer = new MutationObserver((mutations) => {
      if (!this.active || this.error || this.collecting || this.mutating) return;
      const roots = [];
      for (const mutation of mutations) {
        if (mutation.type !== 'childList') continue;
        for (const node of mutation.addedNodes) {
          if (node.nodeType === Node.ELEMENT_NODE) {
            if (node.matches && node.matches('[data-yimu-ui]')) continue;
            roots.push(node);
          } else if (node.nodeType === Node.TEXT_NODE) {
            const parent = node.parentElement;
            if (!parent) continue;
            try {
              if (parent.closest(SKIP_ROOT_SELECTOR)) continue;
            } catch {
              continue;
            }
            roots.push(node);
          }
        }
      }
      if (!roots.length || !this.active) return;
      const wasCollecting = this.collecting;
      this.collecting = true;
      try {
        for (const root of roots) {
          if (root.nodeType === Node.ELEMENT_NODE) this.walk(root);
          else if (root.nodeType === Node.TEXT_NODE) this.addTextNode(root);
        }
      } finally {
        this.collecting = wasCollecting;
      }
      this.kick();
    });
    const target = document.body || document.documentElement;
    this.observer.observe(target, { childList: true, subtree: true });
  }

  disconnectObserver() {
    if (this.observer) {
      this.observer.disconnect();
      this.observer = null;
    }
  }

  kick() {
    if (!this.active || this.error || this.collecting || this.processing) return;
    if (!this.queue.length) return;
    const runId = this.runId;
    this.processing = true;
    this.processLoop(runId)
      .catch((error) => {
        if (runId === this.runId && this.active) this.failWithError(error, []);
      })
      .finally(() => {
        if (runId !== this.runId) return;
        this.processing = false;
        if (this.active && !this.error && this.queue.length) this.kick();
      });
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

  async processLoop(runId) {
    while (this.active && !this.error && runId === this.runId && this.queue.length) {
      const batch = this.takeBatch();
      if (!batch.length) break;
      let translations;
      try {
        translations = await this.translate(
          batch.map((job) => job.text),
          { domain: 'page' },
        );
      } catch (error) {
        if (runId === this.runId && this.active) this.failWithError(error, batch);
        return;
      }
      if (!this.active || runId !== this.runId || this.error) return;

      this.mutating = true;
      try {
        for (let i = 0; i < batch.length; i += 1) {
          const value = typeof translations[i] === 'string' ? translations[i].trim() : '';
          if (!value) {
            this.failed += 1;
            continue;
          }
          try {
            batch[i].apply(value);
            this.done += 1;
          } catch {
            this.failed += 1;
          }
        }
      } finally {
        queueMicrotask(() => {
          if (runId === this.runId) this.mutating = false;
        });
      }
    }
  }

  failWithError(error, batch) {
    if (this.error) return;
    this.error = (error && error.message) || '翻译失败，请稍后重试';
    this.errorCode = (error && error.code) || 'error';
    if (batch && batch.length) this.failed += batch.length;
    this.queue.length = 0;
    this.total = this.done + this.failed;
    this.disconnectObserver();
  }

  start() {
    if (this.active) return this.getState();

    this.runId += 1;
    this.active = true;
    this.error = '';
    this.errorCode = '';
    this.total = 0;
    this.done = 0;
    this.failed = 0;
    this.jobCount = 0;
    this.queue = [];
    this.processing = false;
    this.mutating = false;
    this.records = [];
    this.seenNodes = new WeakSet();
    this.seenPlaceholders = new WeakSet();
    this.processedBlocks = new WeakSet();

    const root = document.body || document.documentElement;
    this.collecting = true;
    try {
      this.walk(root);
    } finally {
      this.collecting = false;
    }

    if (this.jobCount === 0) {
      this.active = false;
      this.runId += 1;
      return { ...this.getState(), empty: true };
    }

    this.setupObserver();
    this.kick();
    return this.getState();
  }

  restore() {
    this.active = false;
    this.runId += 1;
    this.queue = [];
    this.jobCount = 0;
    this.processing = false;
    this.error = '';
    this.errorCode = '';
    this.disconnectObserver();

    const records = this.records.slice().reverse();
    this.records = [];
    for (const record of records) {
      try {
        if (record.type === 'text') {
          if (record.node.isConnected && record.node.nodeValue === record.applied) {
            record.node.nodeValue = record.original;
          }
        } else if (record.type === 'block') {
          if (
            record.el.isConnected &&
            normalizeSpace(record.el.textContent) === normalizeSpace(record.applied)
          ) {
            record.el.innerHTML = record.originalHTML;
          }
        } else if (record.type === 'attr') {
          if (record.el.getAttribute(record.attr) === record.applied) {
            record.el.setAttribute(record.attr, record.original);
          }
        }
      } catch {
        // Ignore nodes that were removed or mutated by the page.
      }
    }

    this.total = 0;
    this.done = 0;
    this.failed = 0;
    return this.getState();
  }
}
