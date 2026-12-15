function normalizeForCompare(value) {
  return String(value || '')
    .replace(/\s+/g, ' ')
    .trim();
}

function buildCaptionElement() {
  const el = document.createElement('div');
  el.className = 'ym-cap';
  el.setAttribute('role', 'status');
  el.setAttribute('aria-live', 'polite');
  const main = document.createElement('div');
  main.className = 'ym-cap-main';
  const tr = document.createElement('div');
  tr.className = 'ym-cap-tr';
  const src = document.createElement('div');
  src.className = 'ym-cap-src';
  const badge = document.createElement('div');
  badge.className = 'ym-cap-badge';
  badge.hidden = true;
  main.append(tr, src, badge);
  el.append(main);
  return el;
}

export class Overlay {
  constructor(stage, host) {
    this.host = host;
    this.entries = new Map();
    this.notices = new Map();
    this.entryEls = new Map();
    this.noticeEls = new Map();
    this.popoverActive = false;
    this.anchorActive = false;

    this.dock = document.createElement('div');
    this.dock.className = 'ym-dock is-empty';
    this.dock.setAttribute('data-yimu-ui', '');
    this.dock.setAttribute('data-theme', 'cinema');
    this.dock.setAttribute('data-size', 'md');
    this.dock.setAttribute('data-bilingual', 'true');

    this.noticeBox = document.createElement('div');
    this.noticeBox.className = 'ym-notices';
    this.captionBox = document.createElement('div');
    this.captionBox.className = 'ym-captions';
    this.dock.append(this.noticeBox, this.captionBox);
    stage.append(this.dock);

    this.timer = setInterval(() => this.sweep(), 220);
    this.onFullscreen = () => this.syncHostParent();
    document.addEventListener('fullscreenchange', this.onFullscreen, true);
    document.addEventListener('webkitfullscreenchange', this.onFullscreen, true);
  }

  setStyle({ theme, size, bilingual } = {}) {
    if (theme) this.dock.setAttribute('data-theme', theme);
    if (size) this.dock.setAttribute('data-size', size);
    if (typeof bilingual === 'boolean') this.dock.setAttribute('data-bilingual', bilingual ? 'true' : 'false');
  }

  clearDockAnchor() {
    if (!this.anchorActive) return;
    this.dock.style.removeProperty('--ym-anchor-left');
    this.dock.style.removeProperty('--ym-anchor-bottom');
    this.dock.style.removeProperty('--ym-anchor-width');
    this.anchorActive = false;
  }

  /**
   * Anchor the subtitle dock to the active video's rectangle (windowed playback) so subtitles
   * always sit just above the video's bottom edge. Pass null in fullscreen / when no video exists.
   */
  setDockAnchor(rect) {
    if (!rect) {
      this.clearDockAnchor();
      return;
    }
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    if (!vw || !vh || rect.bottom < 60 || rect.top > vh - 60 || rect.right < 80 || rect.left > vw - 80) {
      this.clearDockAnchor();
      return;
    }
    const halfMax = Math.min(170, vw / 2);
    const centerX = Math.min(Math.max(rect.left + rect.width / 2, halfMax), vw - halfMax);
    const margin = Math.min(74, Math.max(18, rect.height * 0.085 + 12));
    const bottom = Math.max(14, Math.min(vh - rect.bottom + margin, vh * 0.5));
    const width = Math.max(220, Math.min(920, rect.width - 24, vw - 32));
    this.dock.style.setProperty('--ym-anchor-left', `${Math.round(centerX)}px`);
    this.dock.style.setProperty('--ym-anchor-bottom', `${Math.round(bottom)}px`);
    this.dock.style.setProperty('--ym-anchor-width', `${Math.round(width)}px`);
    this.anchorActive = true;
  }

  hasEntry(id) {
    return this.entries.has(id);
  }

  getEntry(id) {
    const entry = this.entries.get(id);
    return entry ? { ...entry } : null;
  }

  setEntry(id, data = {}, ttlMs = 0) {
    const previous = this.entries.get(id);
    const merged = {
      original: '',
      translation: '',
      loading: false,
      degraded: false,
      ...(previous || {}),
      ...data,
    };
    const ttl = ttlMs > 0 ? ttlMs : data.ttlMs !== undefined ? Number(data.ttlMs) : previous ? previous.ttlMs : 0;
    merged.ttlMs = ttl > 0 ? ttl : 0;
    merged.expiresAt = merged.ttlMs > 0 ? Date.now() + merged.ttlMs : 0;

    if (!previous) this.entries.set(id, merged);
    else this.entries.set(id, merged);

    let el = this.entryEls.get(id);
    if (!el) {
      el = buildCaptionElement();
      el.dataset.entryId = id;
      this.entryEls.set(id, el);
      this.captionBox.append(el);
    }
    this.updateEntryElement(el, merged);
    this.updateDockVisibility();
  }

  touchEntry(id, ttlMs) {
    const entry = this.entries.get(id);
    if (!entry) return false;
    const ttl = Math.max(0, Number(ttlMs) || 0);
    entry.ttlMs = ttl;
    entry.expiresAt = ttl > 0 ? Date.now() + ttl : 0;
    return true;
  }

  updateEntryElement(el, entry) {
    const tr = el.querySelector('.ym-cap-tr');
    const src = el.querySelector('.ym-cap-src');
    const badge = el.querySelector('.ym-cap-badge');
    const original = String(entry.original || '');
    const translated = String(entry.translation || '');
    const degraded = Boolean(entry.degraded);
    const loading = Boolean(entry.loading) && !degraded;

    el.classList.toggle('is-degraded', degraded);
    el.classList.toggle('is-loading', loading);

    if (loading && !translated) {
      tr.textContent = '翻译中';
      tr.classList.add('is-placeholder');
    } else {
      tr.textContent = translated || original;
      tr.classList.remove('is-placeholder');
    }

    const sameAsSource =
      Boolean(translated) &&
      normalizeForCompare(translated) === normalizeForCompare(original);
    src.textContent = original;
    src.hidden = degraded || sameAsSource || !original.trim();

    badge.hidden = !degraded;
    badge.textContent = degraded ? '字幕翻译暂不可用 · 显示原文' : '';
  }

  removeEntry(id) {
    if (!this.entries.has(id)) return;
    this.entries.delete(id);
    const el = this.entryEls.get(id);
    if (el) {
      this.entryEls.delete(id);
      el.classList.add('is-leaving');
      setTimeout(() => {
        if (el.parentNode) el.remove();
      }, 180);
    }
    this.updateDockVisibility();
  }

  removeEntriesByPrefix(prefix) {
    for (const id of Array.from(this.entries.keys())) {
      if (id.startsWith(prefix)) this.removeEntry(id);
    }
  }

  trimEntriesByPrefix(prefix, max) {
    const ids = Array.from(this.entries.keys()).filter((id) => id.startsWith(prefix));
    while (ids.length > max) {
      const oldest = ids.shift();
      this.removeEntry(oldest);
    }
  }

  setNotice(id, data = {}) {
    const previous = this.notices.get(id);
    const item = {
      text: String(data.text || ''),
      tone: ['info', 'warn', 'error', 'success'].includes(data.tone) ? data.tone : 'info',
      ttl: data.ttl !== undefined ? Number(data.ttl) || 0 : previous ? previous.ttl : 0,
    };
    item.expiresAt = item.ttl > 0 ? Date.now() + item.ttl : 0;
    this.notices.set(id, item);

    let el = this.noticeEls.get(id);
    if (!el) {
      el = document.createElement('div');
      el.className = 'ym-notice';
      el.setAttribute('role', 'status');
      const dot = document.createElement('span');
      dot.className = 'ym-notice-dot';
      const text = document.createElement('span');
      text.className = 'ym-notice-text';
      el.append(dot, text);
      this.noticeEls.set(id, el);
      this.noticeBox.append(el);
    }
    el.className = `ym-notice is-${item.tone}`;
    el.querySelector('.ym-notice-text').textContent = item.text;
    this.updateDockVisibility();
  }

  removeNotice(id) {
    if (!this.notices.has(id)) return;
    this.notices.delete(id);
    const el = this.noticeEls.get(id);
    if (el) {
      this.noticeEls.delete(id);
      el.classList.add('is-leaving');
      setTimeout(() => {
        if (el.parentNode) el.remove();
      }, 180);
    }
    this.updateDockVisibility();
  }

  updateDockVisibility() {
    const empty = this.entries.size === 0 && this.notices.size === 0;
    this.dock.classList.toggle('is-empty', empty);
  }

  sweep() {
    const now = Date.now();
    for (const [id, entry] of Array.from(this.entries.entries())) {
      if (entry.expiresAt && now >= entry.expiresAt) this.removeEntry(id);
    }
    for (const [id, notice] of Array.from(this.notices.entries())) {
      if (notice.expiresAt && now >= notice.expiresAt) this.removeNotice(id);
    }
  }

  disablePopover() {
    if (!this.host.hasAttribute('popover')) {
      this.popoverActive = false;
      return;
    }
    try {
      if (this.host.matches(':popover-open')) this.host.hidePopover();
    } catch {
      // Ignore.
    }
    this.host.removeAttribute('popover');
    this.popoverActive = false;
  }

  tryEnablePopover() {
    if (this.popoverActive) return;
    this.host.setAttribute('popover', 'manual');
    try {
      this.host.showPopover();
      this.popoverActive = true;
    } catch {
      this.host.removeAttribute('popover');
      this.popoverActive = false;
    }
  }

  /**
   * Keep the overlay visible when the page enters fullscreen.
   * Container fullscreen (YouTube, Bilibili, custom players) can host the overlay directly.
   * Native <video> fullscreen uses a manual popover so the overlay sits in the top layer above it.
   */
  syncHostParent() {
    const fs = document.fullscreenElement || document.webkitFullscreenElement || null;
    if (fs && fs.tagName !== 'VIDEO') {
      this.disablePopover();
      if (this.host.parentNode !== fs) {
        try {
          fs.appendChild(this.host);
        } catch {
          if (this.host.parentNode !== document.documentElement) document.documentElement.appendChild(this.host);
        }
      }
      return;
    }

    if (this.host.parentNode !== document.documentElement) {
      document.documentElement.appendChild(this.host);
    }
    if (fs && fs.tagName === 'VIDEO') this.tryEnablePopover();
    else this.disablePopover();
  }
}
