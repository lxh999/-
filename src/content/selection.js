const MARK_HTML = `<svg viewBox="0 0 128 128" aria-hidden="true"><path d="M47 32.5c0-3.6 3.9-5.8 7-4L93.5 55c3 1.8 3 6.2 0 8L54 89.5c-3.1 1.8-7-.4-7-4v-53Z" fill="#FF5B2E"/><rect x="34" y="99" width="46" height="8" rx="4" fill="#F7F1E6"/><circle cx="90" cy="103" r="5" fill="#FF5B2E"/></svg>`;

const ICON_CLOSE = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>`;
const ICON_COPY = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="11" height="11" rx="2.5"/><path d="M5 15V6.5A2.5 2.5 0 0 1 7.5 4H15"/></svg>`;
const ICON_SPEAK = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5 6.5 9H3v6h3.5L11 19V5Z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.5 5.5a9 9 0 0 1 0 13"/></svg>`;
const ICON_STOP = `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="2.4" fill="currentColor"/></svg>`;

async function copyToClipboard(text) {
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall back to execCommand below (some sites block the async clipboard API).
  }
  try {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.setAttribute('data-yimu-ui', '');
    area.setAttribute('aria-hidden', 'true');
    area.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0;pointer-events:none;';
    document.documentElement.appendChild(area);
    area.focus({ preventScroll: true });
    area.select();
    area.setSelectionRange(0, area.value.length);
    const ok = document.execCommand('copy');
    area.remove();
    return ok;
  } catch {
    return false;
  }
}

export class SelectionTranslator {
  constructor({ stage, shadowRoot, host, store, translate }) {
    this.stage = stage;
    this.shadowRoot = shadowRoot;
    this.host = host;
    this.store = store;
    this.translate = translate;

    this.pointerDown = false;
    this.bubbleVisible = false;
    this.cardOpen = false;
    this.bubbleText = '';
    this.bubbleAnchor = null;
    this.cardAnchor = null;
    this.lastAnchor = null;
    this.lastAnchorAt = 0;
    this.cardText = '';
    this.sourceText = '';
    this.translation = '';
    this.engine = 'free';
    this.seq = 0;
    this.speaking = false;
    this.selTimer = null;

    this.build();
    this.bind();
  }

  build() {
    const bubble = document.createElement('button');
    bubble.type = 'button';
    bubble.className = 'ym-bubble';
    bubble.hidden = true;
    bubble.setAttribute('aria-label', '用译幕翻译所选文本');
    bubble.innerHTML = `<span class="ym-mark">${MARK_HTML}</span><span class="ym-bubble-label">翻译</span>`;
    this.bubble = bubble;

    const card = document.createElement('div');
    card.className = 'ym-card';
    card.hidden = true;
    card.setAttribute('role', 'dialog');
    card.setAttribute('aria-label', '译幕翻译卡片');
    card.innerHTML = `
      <div class="ym-card-head">
        <div class="ym-card-brand">
          <span class="ym-mark">${MARK_HTML}</span>
          <span class="ym-card-name">译幕</span>
          <span class="ym-engine-chip">极速引擎</span>
        </div>
        <button type="button" class="ym-icon-btn ym-card-close" aria-label="关闭翻译卡片" title="关闭">${ICON_CLOSE}</button>
      </div>
      <div class="ym-card-body">
        <div class="ym-source-block">
          <div class="ym-label">原文</div>
          <div class="ym-source"></div>
        </div>
        <div class="ym-label">译文</div>
        <div class="ym-result" aria-live="polite"></div>
        <div class="ym-result-note" hidden></div>
      </div>
      <div class="ym-card-foot">
        <button type="button" class="ym-chip-btn ym-copy" disabled><span class="ym-btn-icon">${ICON_COPY}</span><span class="ym-btn-text">复制译文</span></button>
        <button type="button" class="ym-chip-btn ym-speak" disabled><span class="ym-btn-icon">${ICON_SPEAK}</span><span class="ym-btn-text">朗读</span></button>
        <span class="ym-foot-spacer"></span>
        <span class="ym-card-brandline">YIMU</span>
      </div>`;
    this.card = card;
    this.engineChip = card.querySelector('.ym-engine-chip');
    this.sourceEl = card.querySelector('.ym-source');
    this.resultEl = card.querySelector('.ym-result');
    this.resultNote = card.querySelector('.ym-result-note');
    this.copyBtn = card.querySelector('.ym-copy');
    this.speakBtn = card.querySelector('.ym-speak');
    this.closeBtn = card.querySelector('.ym-card-close');
    this.copyTextEl = this.copyBtn.querySelector('.ym-btn-text');
    this.speakTextEl = this.speakBtn.querySelector('.ym-btn-text');
    this.speakIconEl = this.speakBtn.querySelector('.ym-btn-icon');

    this.stage.append(bubble, card);
  }

  bind() {
    this.onDocPointerDown = (event) => {
      if (this.isInsideUi(event)) return;
      this.pointerDown = true;
      this.hideBubble();
      if (this.cardOpen) this.closeCard();
    };
    this.onDocPointerUp = (event) => {
      if (this.isInsideUi(event)) return;
      this.pointerDown = false;
      setTimeout(() => this.evaluateSelection(), 10);
    };
    this.onSelectionChange = () => {
      if (this.pointerDown) return;
      clearTimeout(this.selTimer);
      this.selTimer = setTimeout(() => this.evaluateSelection(), 240);
    };
    this.onDocKeyDown = (event) => {
      if (event.key === 'Escape') {
        this.hideBubble();
        if (this.cardOpen) this.closeCard();
      }
    };
    this.onScroll = () => {
      if (this.bubbleVisible) this.hideBubble();
    };

    document.addEventListener('pointerdown', this.onDocPointerDown, true);
    document.addEventListener('pointerup', this.onDocPointerUp, true);
    document.addEventListener('selectionchange', this.onSelectionChange);
    document.addEventListener('keydown', this.onDocKeyDown, true);
    window.addEventListener('scroll', this.onScroll, true);

    this.bubble.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      event.stopPropagation();
    });
    this.bubble.addEventListener('click', (event) => {
      event.preventDefault();
      event.stopPropagation();
      if (!this.bubbleText || this.bubble.disabled) return;
      const anchor = this.bubbleAnchor || this.lastAnchor;
      this.openCard(this.bubbleText, anchor);
    });

    this.closeBtn.addEventListener('click', (event) => {
      event.preventDefault();
      event.stopPropagation();
      this.closeCard();
    });
    this.copyBtn.addEventListener('click', (event) => {
      event.preventDefault();
      event.stopPropagation();
      this.handleCopy();
    });
    this.speakBtn.addEventListener('click', (event) => {
      event.preventDefault();
      event.stopPropagation();
      this.handleSpeak();
    });
  }

  isInsideUi(event) {
    const path = typeof event.composedPath === 'function' ? event.composedPath() : [];
    return path.includes(this.host);
  }

  syncSettings(settings) {
    if (!settings.selectionEnabled) {
      this.hideBubble();
      if (this.cardOpen) this.closeCard();
    }
  }

  evaluateSelection() {
    if (this.pointerDown) return;
    if (!this.store.value.selectionEnabled) {
      this.hideBubble();
      return;
    }
    const selection = window.getSelection();
    if (!selection || selection.isCollapsed || !selection.rangeCount) {
      this.hideBubble();
      return;
    }
    const anchorNode = selection.anchorNode;
    if (anchorNode) {
      const root = typeof anchorNode.getRootNode === 'function' ? anchorNode.getRootNode() : null;
      if (root === this.shadowRoot || this.shadowRoot.contains(anchorNode)) return;
    }
    const text = String(selection.toString() || '')
      .replace(/\s+/g, ' ')
      .trim();
    if (!text || text.length < 1 || text.length > 2000 || !/\p{L}/u.test(text)) {
      this.hideBubble();
      return;
    }
    let rect;
    try {
      rect = selection.getRangeAt(0).getBoundingClientRect();
    } catch {
      return;
    }
    if (!rect || (rect.width === 0 && rect.height === 0)) return;
    const anchor = {
      left: rect.left,
      top: rect.top,
      right: rect.right,
      bottom: rect.bottom,
      width: rect.width,
      height: rect.height,
    };
    this.lastAnchor = anchor;
    this.lastAnchorAt = Date.now();

    if (this.cardOpen && this.cardText === text) {
      this.hideBubble();
      return;
    }
    this.showBubble(text, anchor);
  }

  showBubble(text, anchor) {
    this.bubbleText = text;
    this.bubble.hidden = false;
    this.bubble.disabled = false;
    this.bubble.style.visibility = 'hidden';
    this.bubble.style.left = '0px';
    this.bubble.style.top = '0px';

    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const bw = this.bubble.offsetWidth || 104;
    const bh = this.bubble.offsetHeight || 38;
    let left = anchor.left;
    if (left + bw > vw - 8) left = anchor.right - bw;
    left = Math.max(8, Math.min(left, vw - bw - 8));
    let top = anchor.bottom + 8;
    if (top + bh > vh - 8) top = anchor.top - bh - 8;
    top = Math.max(8, Math.min(top, vh - bh - 8));

    this.bubble.style.left = `${Math.round(left)}px`;
    this.bubble.style.top = `${Math.round(top)}px`;
    this.bubble.style.visibility = 'visible';
    this.bubbleAnchor = {
      left,
      top,
      right: left + bw,
      bottom: top + bh,
      width: bw,
      height: bh,
    };
    this.bubbleVisible = true;
  }

  hideBubble() {
    if (!this.bubble.hidden) this.bubble.hidden = true;
    this.bubbleVisible = false;
  }

  async openCard(text, anchor) {
    const clean = String(text || '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 2000);
    if (!clean) return;

    this.hideBubble();
    this.stopSpeakingIfNeeded();
    this.seq += 1;
    const seq = this.seq;
    const settings = this.store.value;
    this.engine = settings.engine;
    this.cardOpen = true;
    this.cardText = clean;
    this.sourceText = clean;
    this.translation = '';
    this.cardAnchor = anchor || null;

    this.engineChip.textContent = settings.engine === 'ai' ? 'AI 大模型' : '极速引擎';
    this.engineChip.classList.toggle('is-ai', settings.engine === 'ai');
    this.sourceEl.textContent = clean;
    this.sourceEl.scrollTop = 0;
    this.setLoading();
    this.card.hidden = false;
    this.card.style.visibility = 'hidden';
    this.card.style.left = '0px';
    this.card.style.top = '0px';
    this.positionCard();
    if (seq === this.seq && this.cardOpen) this.card.style.visibility = 'visible';

    try {
      const translations = await this.translate([clean], { domain: 'selection' });
      if (seq !== this.seq || !this.cardOpen) return;
      const translation = String((translations && translations[0]) || '').trim();
      if (!translation) throw new Error('没有获得译文，请稍后重试');
      this.translation = translation;
      this.setResult(translation);
      this.positionCard();
    } catch (error) {
      if (seq !== this.seq || !this.cardOpen) return;
      this.setError(error);
      this.positionCard();
    }
  }

  setLoading() {
    this.resultEl.classList.remove('is-error');
    this.resultEl.innerHTML = '<div class="ym-skeleton" aria-label="正在翻译"><i></i><i></i><i></i></div>';
    this.resultNote.hidden = true;
    this.copyBtn.disabled = true;
    this.speakBtn.disabled = true;
    this.copyTextEl.textContent = '复制译文';
  }

  setResult(translation) {
    this.resultEl.classList.remove('is-error');
    this.resultEl.textContent = translation;
    this.resultNote.hidden = true;
    this.copyBtn.disabled = false;
    this.speakBtn.disabled = !('speechSynthesis' in window);
  }

  setError(error) {
    const box = document.createElement('div');
    box.className = 'ym-error-box';
    const title = document.createElement('strong');
    title.textContent = '翻译没有成功';
    const message = document.createElement('div');
    message.textContent = (error && error.message) || '请求失败，请稍后重试';
    const tip = document.createElement('small');
    tip.textContent =
      this.engine === 'ai'
        ? '请到扩展「设置」检查 API Key、Base URL 与模型名称。'
        : '免费引擎可能触发了额度限制，可在扩展「设置」中切换到 AI 引擎。';
    box.append(title, message, tip);
    this.resultEl.classList.add('is-error');
    this.resultEl.replaceChildren(box);
    this.copyBtn.disabled = true;
    this.speakBtn.disabled = true;
  }

  positionCard() {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const margin = 12;
    const cardW = Math.min(372, vw - margin * 2);
    const cardH = Math.min(this.card.offsetHeight || 190, vh - margin * 2);
    const anchor = this.cardAnchor;
    let left;
    let top;

    if (anchor && Number.isFinite(anchor.left)) {
      left = anchor.left;
      if (left + cardW > vw - margin) left = vw - margin - cardW;
      left = Math.max(margin, Math.min(left, vw - margin - cardW));
      top = anchor.bottom + 9;
      if (top + cardH > vh - margin) {
        const above = anchor.top - 9 - cardH;
        top = above >= margin ? above : Math.max(margin, vh - margin - cardH);
      }
    } else {
      left = (vw - cardW) / 2;
      top = Math.max(margin, Math.min(84, vh - cardH - margin));
    }

    this.card.style.left = `${Math.round(left)}px`;
    this.card.style.top = `${Math.round(top)}px`;
  }

  closeCard() {
    if (!this.cardOpen) return;
    this.cardOpen = false;
    this.seq += 1;
    this.card.hidden = true;
    this.translation = '';
    this.stopSpeakingIfNeeded();
    this.resultEl.replaceChildren();
    this.copyBtn.disabled = true;
    this.speakBtn.disabled = true;
    this.copyTextEl.textContent = '复制译文';
  }

  async handleCopy() {
    if (!this.translation) return;
    const ok = await copyToClipboard(this.translation);
    clearTimeout(this.copyResetTimer);
    this.copyTextEl.textContent = ok ? '已复制' : '复制失败';
    this.copyResetTimer = setTimeout(() => {
      this.copyTextEl.textContent = '复制译文';
    }, 1400);
  }

  handleSpeak() {
    if (!('speechSynthesis' in window)) return;
    if (this.speaking) {
      this.stopSpeakingIfNeeded();
      return;
    }
    const text = this.translation;
    if (!text) return;

    const synth = window.speechSynthesis;
    synth.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    const lang = this.store.value.targetLang;
    utterance.lang = lang;
    utterance.rate = 1.04;
    utterance.pitch = 1;
    try {
      const voices = synth.getVoices();
      const norm = lang.toLowerCase();
      const exact = voices.find((voice) => voice.lang && voice.lang.toLowerCase().replace('_', '-') === norm);
      const prefix = voices.find((voice) => voice.lang && voice.lang.toLowerCase().startsWith(norm.split('-')[0]));
      if (exact || prefix) utterance.voice = exact || prefix;
    } catch {
      // Default voice is fine.
    }
    const reset = () => {
      if (this.currentUtterance !== utterance) return;
      this.speaking = false;
      this.currentUtterance = null;
      this.speakBtn.classList.remove('is-active');
      this.speakTextEl.textContent = '朗读';
      this.speakIconEl.innerHTML = ICON_SPEAK;
    };
    utterance.onend = reset;
    utterance.onerror = reset;
    this.currentUtterance = utterance;
    this.speaking = true;
    this.speakBtn.classList.add('is-active');
    this.speakTextEl.textContent = '停止';
    this.speakIconEl.innerHTML = ICON_STOP;
    try {
      synth.speak(utterance);
    } catch {
      reset();
    }
  }

  stopSpeakingIfNeeded() {
    if (!this.speaking) return;
    this.speaking = false;
    this.currentUtterance = null;
    try {
      window.speechSynthesis.cancel();
    } catch {
      // Ignore.
    }
    this.speakBtn.classList.remove('is-active');
    this.speakTextEl.textContent = '朗读';
    this.speakIconEl.innerHTML = ICON_SPEAK;
  }

  showFromContextMenu(text) {
    const clean = String(text || '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 2000);
    if (!clean) return;
    const anchor = this.lastAnchor && Date.now() - this.lastAnchorAt < 20000 ? this.lastAnchor : null;
    this.openCard(clean, anchor);
  }
}
