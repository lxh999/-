import { decodeEntities } from '../shared/ai.js';
import { sameLanguage } from '../shared/config.js';

const DOM_CAPTION_SOURCES = [
  {
    selector: '.ytp-caption-window-container .ytp-caption-segment, .ytp-caption-segment',
    label: 'youtube',
  },
  {
    selector: '.bpx-player-subtitle-panel-text',
    label: 'bilibili',
  },
];

const HIDE_NATIVE_DOM_CAPTION_CSS = `
.ytp-caption-window-container { opacity: 0 !important; pointer-events: none !important; }
.bpx-player-subtitle-panel { opacity: 0 !important; pointer-events: none !important; }
`;

const CAPTION_TTL_MS = 1500;
const MAX_VIDEOS = 4;
const CACHE_LIMIT = 400;

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function cleanCueText(raw) {
  let text = String(raw == null ? '' : raw);
  text = text
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(?:p|div|v|c)>/gi, '\n')
    .replace(/<[^>]*>/g, '');
  text = decodeEntities(text);
  return text
    .split(/\r?\n/)
    .map((line) => line.replace(/[\t ]+/g, ' ').trim())
    .filter(Boolean)
    .join('\n');
}

function dedupeLines(lines) {
  const out = [];
  for (const raw of lines) {
    const line = String(raw || '').replace(/[\t ]+/g, ' ').trim();
    if (!line) continue;
    if (out[out.length - 1] !== line) out.push(line);
  }
  return out;
}

function normalizeKey(text) {
  return String(text || '')
    .replace(/\s+/g, ' ')
    .trim();
}

function isYouTubeHost() {
  return /(^|\.)youtube\.com$|(^|\.)youtube-nocookie\.com$/i.test(location.hostname);
}

/**
 * Twitch pages that never play the channel's video (schedule, channel lists, directory).
 * Exported as a pure function so unit tests can cover it without a live Twitch page.
 */
export function unsupportedTwitchPageMessage(hostname = location.hostname, pathname = location.pathname) {
  if (!/(^|\.)twitch\.tv$/i.test(String(hostname || ''))) return '';
  const path = (pathname || '/').replace(/\/+$/, '') || '/';
  if (/^\/[^/]+\/schedule$/i.test(path)) {
    return '这是频道的直播时间表页，页面上没有正在播放的直播。请打开直播或回放页面再开启字幕；没有字幕的直播请用「AI 听译」。';
  }
  if (/^\/[^/]+\/(about|clips|videos)$/i.test(path) || /^\/directory(\/|$)/i.test(path)) {
    return '这是频道的列表或资料页，没有正在播放的视频。请打开直播或回放页面；没有字幕的直播请用「AI 听译」。';
  }
  return '';
}

/**
 * Pure decision table for "why no caption cue yet" hints. Keeps the user-facing explanation
 * deterministic and unit-testable (YouTube CC, Twitch without auto captions, muted previews, no track).
 */
export function describeCaptionHint({
  host = '',
  visible = 0,
  playing = 0,
  audible = 0,
  withCaptionTracks = 0,
  hasDomCaptions = false,
} = {}) {
  const cleanHost = String(host || '').toLowerCase();
  const isYouTube = /(^|\.)youtube\.com$|(^|\.)youtube-nocookie\.com$/.test(cleanHost);
  const isTwitch = /(^|\.)twitch\.tv$/.test(cleanHost);

  if (isYouTube) {
    return {
      code: 'youtube_cc',
      tone: 'info',
      short: '确认播放器已打开 CC，或改用 AI 听译',
      message: '还没等到字幕：请确认播放器已打开 CC，并在 CC 菜单里选好字幕语言；也可以改用「AI 听译」。',
    };
  }

  if (isTwitch) {
    return {
      code: 'twitch_no_captions',
      tone: 'warn',
      short: 'Twitch 默认没有自动字幕：请在看直播/回放时改用「AI 听译」',
      message:
        '还没等到字幕：Twitch 默认不提供自动字幕（仅部分主播开启 CC 时才有），日程页或频道页里的预览视频也没有字幕。请打开正在播放的直播或回放页面，改用「AI 听译」直接听写并翻译标签页声音。',
    };
  }

  if (visible > 0 && withCaptionTracks === 0 && !hasDomCaptions) {
    if (playing === 0 || audible === 0) {
      return {
        code: 'preview_or_paused',
        tone: 'warn',
        short: '检测到的是静音/暂停的预览视频，不是正在播放的视频',
        message:
          '还没等到字幕：检测到的视频处于暂停或静音状态（例如页面上的预览片段），可能没有字幕。请打开正在播放的视频页面；没有字幕的视频请改用「AI 听译」。',
      };
    }
    return {
      code: 'no_caption_track',
      tone: 'warn',
      short: '当前视频没有字幕轨：请改用「AI 听译」',
      message: '还没等到字幕：当前视频没有可用的字幕轨（网站未提供 CC 字幕），请改用「AI 听译」实时听写并翻译声音。',
    };
  }

  return {
    code: 'waiting_cues',
    tone: 'info',
    short: '还没等到字幕：确认播放器已打开 CC，或改用 AI 听译',
    message: '还没等到字幕：请确认视频正在播放、播放器已打开 CC 并选好字幕语言；也可以改用「AI 听译」。',
  };
}

function mergeCueParts(parts) {
  const lines = [];
  for (const part of parts) {
    for (const line of String(part || '').split('\n')) lines.push(line);
  }
  return dedupeLines(lines).join('\n').slice(0, 600);
}

export class CaptionController {
  constructor({ overlay, store, translate }) {
    this.overlay = overlay;
    this.store = store;
    this.translate = translate;

    // Native / DOM caption mode
    this.nativeActive = false;
    this.nativeEpoch = 0;
    this.tickTimer = null;
    this.hintTimer = null;
    this.youtubeTimer = null;
    this.tickCount = 0;
    this.videoStates = new Map();
    this.attachedVideos = new WeakSet();
    this.trackRestores = new Map();
    this.styleEl = null;
    this.videoCount = 0;
    this.detected = false;
    this.segmentCount = 0;
    this.startedAt = 0;
    this.nativeHint = '';
    this.nativeHintCode = '';
    this.lastKey = '';
    this.currentSource = '';
    this.reqSeq = 0;
    this.cache = new Map();
    this.errorCooldownUntil = 0;

    // Live / tab-audio mode (driven by background messages)
    this.liveActive = false;
    this.liveCount = 0;
    this.livePhase = '';
    this.liveError = '';
    this.liveSeq = 0;
    this.liveHiddenTracks = new Map();

    // Keep the subtitle dock glued to the active video while it moves, resizes or scrolls.
    // While AI 听译 runs, also keep native CC/DOM captions hidden so viewers never see doubles.
    this.anchorTimer = setInterval(() => {
      if (this.liveActive) {
        this.suppressNativeForLive();
        this.updateDockAnchor();
      } else if (this.nativeActive) {
        this.updateDockAnchor();
      }
    }, 420);
    this.onFullscreenChange = () => this.updateDockAnchor();
    document.addEventListener('fullscreenchange', this.onFullscreenChange, true);
    document.addEventListener('webkitfullscreenchange', this.onFullscreenChange, true);
  }

  /**
   * Windowed playback: anchor captions just above the active video's bottom edge.
   * Fullscreen: fall back to the viewport (the dock's fullscreen parent is handled by Overlay).
   */
  updateDockAnchor() {
    if (!this.nativeActive && !this.liveActive) return;
    const fs = document.fullscreenElement || document.webkitFullscreenElement;
    if (fs) {
      this.overlay.setDockAnchor(null);
      return;
    }
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    let best = null;
    let bestScore = 0;
    let videos;
    try {
      videos = document.querySelectorAll('video');
    } catch {
      videos = [];
    }
    for (const video of videos) {
      let rect;
      try {
        rect = video.getBoundingClientRect();
      } catch {
        continue;
      }
      const visibleW = Math.max(0, Math.min(rect.right, vw) - Math.max(rect.left, 0));
      const visibleH = Math.max(0, Math.min(rect.bottom, vh) - Math.max(rect.top, 0));
      if (visibleW < 120 || visibleH < 68) continue;
      const score = visibleW * visibleH * (video.paused ? 0.82 : 1);
      if (score > bestScore) {
        bestScore = score;
        best = rect;
      }
    }
    if (!best) {
      this.overlay.setDockAnchor(null);
      return;
    }
    this.overlay.setDockAnchor({
      left: best.left,
      top: best.top,
      right: best.right,
      bottom: best.bottom,
      width: best.width,
      height: best.height,
    });
  }

  getState() {
    return {
      native: {
        active: this.nativeActive,
        videos: this.videoCount,
        detected: this.detected,
        segments: this.segmentCount,
        startedAt: this.startedAt,
        hint: this.nativeHint,
        hintCode: this.nativeHintCode,
      },
      live: {
        active: this.liveActive,
        count: this.liveCount,
        phase: this.livePhase,
        error: this.liveError,
      },
    };
  }

  /* ------------------------------------------------------------------ */
  /*  Native caption mode                                                */
  /* ------------------------------------------------------------------ */

  async startNative() {
    if (this.nativeActive) {
      return { ok: true, videos: this.videoCount, state: this.getState() };
    }
    if (this.liveActive) {
      return { ok: false, error: 'AI 听译正在运行，请先停止后再切换到字幕翻译' };
    }
    const unsupported = unsupportedTwitchPageMessage();
    if (unsupported) {
      return { ok: false, code: 'not_watch_page', error: unsupported };
    }

    this.nativeEpoch += 1;
    const epoch = this.nativeEpoch;
    this.nativeActive = true;
    this.detected = false;
    this.segmentCount = 0;
    this.startedAt = Date.now();
    this.nativeHint = '';
    this.nativeHintCode = '';
    this.lastKey = '';
    this.currentSource = '';
    this.reqSeq += 1;
    this.errorCooldownUntil = 0;
    this.cache.clear();
    this.tickCount = 0;

    this.scanVideos();
    if (this.videoCount === 0) {
      await sleep(1100);
      if (!this.nativeActive || epoch !== this.nativeEpoch) return { ok: false, error: '已取消' };
      this.scanVideos();
    }

    if (this.videoCount === 0) {
      this.nativeActive = false;
      this.nativeEpoch += 1;
      this.cleanupNativeSession();
      return {
        ok: false,
        code: 'no_video',
        error: '当前页面没有检测到视频。请先打开视频播放页，或等播放器加载出来后再试。',
      };
    }

    if (sameLanguage(this.store.value.sourceLang, this.store.value.targetLang)) {
      this.nativeActive = false;
      this.nativeEpoch += 1;
      this.cleanupNativeSession();
      return {
        ok: false,
        code: 'same_language',
        error: '源语言和目标语言相同，请到设置里调整语言。',
      };
    }

    this.installPageStyle();
    this.enableYouTubeCC(epoch);
    this.startTicking();
    this.scheduleHint(epoch);
    return { ok: true, videos: this.videoCount, state: this.getState() };
  }

  scanVideos() {
    if (!this.nativeActive) return;
    const all = Array.from(document.querySelectorAll('video'));
    if (!all.length) {
      this.videoCount = this.videoStates.size;
      return;
    }
    const ranked = all
      .map((video) => {
        let area = 0;
        let visible = false;
        try {
          const rect = video.getBoundingClientRect();
          area = Math.max(0, rect.width) * Math.max(0, rect.height);
          visible = rect.width >= 80 && rect.height >= 45;
        } catch {
          // Ignore.
        }
        return { video, area, visible };
      })
      .sort((a, b) => Number(b.visible) - Number(a.visible) || b.area - a.area)
      .slice(0, MAX_VIDEOS);

    for (const item of ranked) {
      if (!this.attachedVideos.has(item.video)) this.attachVideo(item.video);
    }
    for (const [video, state] of Array.from(this.videoStates.entries())) {
      if (!video.isConnected) {
        this.detachVideoState(state);
      }
    }
    this.videoCount = this.videoStates.size;
  }

  attachVideo(video) {
    if (this.attachedVideos.has(video)) return;
    this.attachedVideos.add(video);
    const state = { video, chosen: null, initialized: false, cleanup: [] };
    this.videoStates.set(video, state);

    try {
      const tracks = video.textTracks;
      const onAddTrack = () => {
        if (!state.chosen) {
          let hasShowing = false;
          try {
            for (const track of tracks) {
              if ((track.kind === 'subtitles' || track.kind === 'captions') && track.mode === 'showing') {
                hasShowing = true;
                break;
              }
            }
          } catch {
            // Ignore.
          }
          if (!hasShowing) state.initialized = false;
        }
      };
      tracks.addEventListener('addtrack', onAddTrack);
      state.cleanup.push(() => {
        try {
          tracks.removeEventListener('addtrack', onAddTrack);
        } catch {
          // Ignore.
        }
      });
    } catch {
      // Ignore.
    }

    this.selectTrack(state);
  }

  detachVideoState(state) {
    for (const fn of state.cleanup || []) {
      try {
        fn();
      } catch {
        // Ignore.
      }
    }
    if (state.chosen && state.chosen.mode !== 'hidden') {
      this.trackRestores.delete(state.chosen);
    }
    this.videoStates.delete(state.video);
  }

  hideTrack(track, previousMode) {
    if (!this.trackRestores.has(track)) this.trackRestores.set(track, previousMode);
    try {
      track.mode = 'hidden';
    } catch {
      // Ignore.
    }
  }

  pickTrack(video, tracks) {
    const source = this.store.value.sourceLang;
    if (source !== 'auto') {
      const prefix = source.split('-')[0].toLowerCase();
      const match = tracks.find(
        (track) =>
          track.language &&
          track.language.toLowerCase().split(/[-_]/)[0] === prefix &&
          track.kind !== 'metadata',
      );
      if (match) return match;
    }
    try {
      const trackEls = Array.from(video.querySelectorAll('track'));
      const defaultTrack = tracks.find((track) => trackEls.some((el) => el.track === track && el.default));
      if (defaultTrack) return defaultTrack;
    } catch {
      // Ignore.
    }
    return tracks[0];
  }

  selectTrack(state) {
    const video = state.video;
    const tracks = [];
    try {
      for (const track of video.textTracks) {
        if (track.kind === 'subtitles' || track.kind === 'captions') tracks.push(track);
      }
    } catch {
      return;
    }
    if (!tracks.length) return;

    const showing = tracks.find((track) => track.mode === 'showing');

    if (state.chosen) {
      if (!tracks.includes(state.chosen)) {
        state.chosen = null;
        state.initialized = false;
      } else if (showing && showing !== state.chosen) {
        const old = state.chosen;
        if (old.mode !== 'hidden') this.trackRestores.delete(old);
        this.hideTrack(showing, 'showing');
        state.chosen = showing;
        state.initialized = true;
        return;
      } else {
        if (state.chosen.mode === 'disabled') {
          // The page or the user turned captions off; don't force another track back on.
          this.trackRestores.delete(state.chosen);
          state.chosen = null;
          state.initialized = true;
        }
        return;
      }
    }

    if (showing) {
      this.hideTrack(showing, 'showing');
      state.chosen = showing;
      state.initialized = true;
      return;
    }

    if (state.initialized) return;
    const preferred = this.pickTrack(video, tracks);
    if (!preferred) return;
    const previousMode = preferred.mode;
    this.hideTrack(preferred, previousMode);
    state.chosen = preferred;
    state.initialized = true;
  }

  readVideoCue(state) {
    const track = state && state.chosen;
    if (!track || track.mode === 'disabled') return '';
    let cues = null;
    try {
      cues = track.activeCues;
    } catch {
      cues = null;
    }
    if (!cues || !cues.length) return '';
    const parts = [];
    for (let i = 0; i < cues.length; i += 1) {
      const cue = cues[i];
      if (cue && typeof cue.text === 'string') {
        const clean = cleanCueText(cue.text);
        if (clean) parts.push(clean);
      }
    }
    return mergeCueParts(parts);
  }

  readDomCue() {
    for (const source of DOM_CAPTION_SOURCES) {
      let nodes;
      try {
        nodes = document.querySelectorAll(source.selector);
      } catch {
        continue;
      }
      if (!nodes.length) continue;
      const parts = [];
      for (const node of nodes) {
        let rect;
        try {
          rect = node.getBoundingClientRect();
        } catch {
          continue;
        }
        if (!rect || rect.width <= 0 || rect.height <= 0) continue;
        const raw = node.innerText || node.textContent || '';
        const clean = cleanCueText(raw);
        if (clean) parts.push(clean);
      }
      if (parts.length) {
        const merged = mergeCueParts(parts);
        if (merged) return merged;
      }
    }
    return '';
  }

  installPageStyle() {
    if (this.styleEl && this.styleEl.isConnected) return;
    const style = document.createElement('style');
    style.id = 'yimu-page-caption-style';
    style.setAttribute('data-yimu-ui', '');
    style.textContent = HIDE_NATIVE_DOM_CAPTION_CSS;
    (document.head || document.documentElement).appendChild(style);
    this.styleEl = style;
  }

  removePageStyle() {
    try {
      if (this.styleEl) this.styleEl.remove();
    } catch {
      // Ignore.
    }
    this.styleEl = null;
  }

  enableYouTubeCC(epoch) {
    if (!isYouTubeHost()) return;
    const clickIfOff = () => {
      if (!this.nativeActive || epoch !== this.nativeEpoch) return;
      try {
        const button = document.querySelector('.ytp-subtitles-button');
        if (button && button.getAttribute('aria-pressed') === 'false') button.click();
      } catch {
        // Ignore.
      }
    };
    clickIfOff();
    clearTimeout(this.youtubeTimer);
    this.youtubeTimer = setTimeout(clickIfOff, 900);
  }

  startTicking() {
    clearInterval(this.tickTimer);
    this.tickTimer = setInterval(() => {
      try {
        this.tick();
      } catch (error) {
        console.warn('[译幕] caption tick failed', error);
      }
    }, 130);
  }

  scheduleHint(epoch) {
    clearTimeout(this.hintTimer);
    this.hintTimer = setTimeout(() => {
      if (!this.nativeActive || epoch !== this.nativeEpoch || this.detected) return;
      const diag = this.diagnoseNoCaptions();
      this.nativeHint = diag.short;
      this.nativeHintCode = diag.code;
      this.overlay.setNotice('native-hint', { text: diag.message, tone: diag.tone || 'info', ttl: 10000 });
    }, 4600);
  }

  /**
   * Explain why no caption cue has arrived yet, so a schedule/preview page or a video without
   * any caption track is not confused with a broken extension.
   */
  diagnoseNoCaptions() {
    const host = location.hostname || '';
    let visible = 0;
    let playing = 0;
    let audible = 0;
    let withCaptionTracks = 0;
    let hasDomCaptions = false;

    for (const source of DOM_CAPTION_SOURCES) {
      try {
        if (document.querySelector(source.selector)) hasDomCaptions = true;
      } catch {
        // Ignore.
      }
    }

    for (const video of Array.from(document.querySelectorAll('video'))) {
      let rect;
      try {
        rect = video.getBoundingClientRect();
      } catch {
        continue;
      }
      const onScreen =
        rect.width >= 80 &&
        rect.height >= 45 &&
        rect.right > 0 &&
        rect.bottom > 0 &&
        rect.left < window.innerWidth &&
        rect.top < window.innerHeight;
      if (!onScreen) continue;
      visible += 1;
      if (!video.paused && !video.ended) playing += 1;
      const muted = video.muted === true || (typeof video.volume === 'number' && video.volume <= 0);
      if (!muted) audible += 1;
      try {
        for (const track of video.textTracks) {
          if (track.kind === 'subtitles' || track.kind === 'captions') withCaptionTracks += 1;
        }
      } catch {
        // Ignore.
      }
    }

    return describeCaptionHint({
      host,
      visible,
      playing,
      audible,
      withCaptionTracks,
      hasDomCaptions,
    });
  }

  tick() {
    if (!this.nativeActive) return;
    this.tickCount += 1;
    if (this.tickCount % 4 === 0) this.scanVideos();
    if (this.tickCount % 4 === 1) this.updateDockAnchor();

    for (const state of Array.from(this.videoStates.values())) {
      if (!state.video.isConnected) {
        this.detachVideoState(state);
        continue;
      }
      this.selectTrack(state);
    }
    this.videoCount = this.videoStates.size;

    let source = '';
    for (const state of this.videoStates.values()) {
      const text = this.readVideoCue(state);
      if (text) {
        source = text;
        break;
      }
    }
    if (!source) source = this.readDomCue();

    if (source) {
      this.markDetected();
      const key = normalizeKey(source);
      if (key !== this.lastKey) {
        this.lastKey = key;
        this.currentSource = source;
        this.requestCaption(source, this.nativeEpoch);
      } else if (this.overlay.hasEntry('caption')) {
        this.overlay.touchEntry('caption', CAPTION_TTL_MS);
      } else {
        // The same cue came back after the overlay had faded out.
        this.currentSource = source;
        this.requestCaption(source, this.nativeEpoch);
      }
      return;
    }

    if (this.lastKey && !this.overlay.hasEntry('caption')) {
      this.lastKey = '';
      this.currentSource = '';
    }
  }

  markDetected() {
    if (this.detected) return;
    this.detected = true;
    this.nativeHint = '';
    this.nativeHintCode = '';
    clearTimeout(this.hintTimer);
    this.overlay.removeNotice('native-hint');
  }

  cacheGet(key) {
    if (!this.cache.has(key)) return undefined;
    const value = this.cache.get(key);
    this.cache.delete(key);
    this.cache.set(key, value);
    return value;
  }

  cacheSet(key, value) {
    if (this.cache.has(key)) this.cache.delete(key);
    this.cache.set(key, value);
    while (this.cache.size > CACHE_LIMIT) this.cache.delete(this.cache.keys().next().value);
  }

  requestCaption(source, epoch) {
    const key = `${this.store.value.targetLang}\u0002${this.store.value.sourceLang}\u0002${source}`;
    const cached = this.cacheGet(key);
    if (cached) {
      this.segmentCount += 1;
      this.overlay.setEntry(
        'caption',
        { original: source, translation: cached, loading: false, degraded: false },
        CAPTION_TTL_MS,
      );
      this.overlay.removeNotice('subtitle-error');
      return;
    }

    if (Date.now() < this.errorCooldownUntil) {
      this.showOriginalFallback(source);
      return;
    }

    const previous = this.overlay.getEntry('caption');
    if (previous && previous.translation && !previous.degraded && !previous.loading) {
      // Keep the previous translation visible while the new one is on its way.
      this.overlay.setEntry(
        'caption',
        { original: source, translation: previous.translation, loading: true, degraded: false },
        CAPTION_TTL_MS,
      );
    } else {
      this.overlay.setEntry(
        'caption',
        { original: source, translation: '', loading: true, degraded: false },
        CAPTION_TTL_MS,
      );
    }

    this.translate([source], { domain: 'subtitle' })
      .then((translations) => {
        if (!this.nativeActive || epoch !== this.nativeEpoch) return;
        const translation = String((translations && translations[0]) || '').trim();
        if (!translation) throw new Error('没有获得译文');
        this.cacheSet(key, translation);
        if (this.currentSource !== source || !this.overlay.hasEntry('caption')) return;
        this.segmentCount += 1;
        this.overlay.setEntry(
          'caption',
          { original: source, translation, loading: false, degraded: false },
          CAPTION_TTL_MS,
        );
        this.overlay.removeNotice('subtitle-error');
      })
      .catch((error) => {
        if (!this.nativeActive || epoch !== this.nativeEpoch) return;
        if (this.currentSource !== source) return;
        this.errorCooldownUntil = Date.now() + 3500;
        this.showOriginalFallback(source);
        this.overlay.setNotice('subtitle-error', {
          text: `字幕翻译失败：${(error && error.message) || '请求失败'}（暂时显示原文）`,
          tone: 'error',
          ttl: 7000,
        });
      });
  }

  showOriginalFallback(source) {
    this.segmentCount += 1;
    this.overlay.setEntry(
      'caption',
      { original: source, translation: source, loading: false, degraded: true },
      CAPTION_TTL_MS,
    );
  }

  cleanupNativeSession() {
    clearInterval(this.tickTimer);
    this.tickTimer = null;
    clearTimeout(this.hintTimer);
    this.hintTimer = null;
    clearTimeout(this.youtubeTimer);
    this.youtubeTimer = null;

    for (const state of Array.from(this.videoStates.values())) {
      for (const fn of state.cleanup || []) {
        try {
          fn();
        } catch {
          // Ignore.
        }
      }
    }
    this.videoStates.clear();
    this.attachedVideos = new WeakSet();

    for (const [track, mode] of Array.from(this.trackRestores.entries())) {
      try {
        if (track.mode === 'hidden') track.mode = mode;
      } catch {
        // Ignore.
      }
    }
    this.trackRestores.clear();

    this.removePageStyle();
    this.overlay.removeEntry('caption');
    this.overlay.removeNotice('native-hint');
    this.overlay.removeNotice('subtitle-error');

    this.lastKey = '';
    this.currentSource = '';
    this.reqSeq += 1;
    this.tickCount = 0;
    this.videoCount = 0;
    this.detected = false;
    this.segmentCount = 0;
    this.startedAt = 0;
    this.nativeHint = '';
    this.nativeHintCode = '';
  }

  stopNative() {
    if (this.nativeActive) {
      this.nativeActive = false;
      this.nativeEpoch += 1;
    }
    this.cleanupNativeSession();
    return this.getState();
  }

  syncSettings() {
    if (!this.nativeActive) {
      this.cache.clear();
      return;
    }
    // Invalidate in-flight translations and re-translate the current cue with the new settings.
    this.nativeEpoch += 1;
    this.lastKey = '';
    this.currentSource = '';
    this.cache.clear();
    this.errorCooldownUntil = 0;
    this.overlay.removeNotice('subtitle-error');
    this.overlay.removeNotice('native-hint');
  }

  /* ------------------------------------------------------------------ */
  /*  Live (AI 听译) mode                                                */
  /* ------------------------------------------------------------------ */

  suppressNativeForLive() {
    if (!this.liveActive) return;
    try {
      for (const video of document.querySelectorAll('video')) {
        for (const track of video.textTracks) {
          if ((track.kind === 'subtitles' || track.kind === 'captions') && track.mode === 'showing') {
            if (!this.liveHiddenTracks.has(track)) this.liveHiddenTracks.set(track, 'showing');
            track.mode = 'hidden';
          }
        }
      }
    } catch {
      // Ignore track access issues.
    }
    this.installPageStyle();
  }

  restoreNativeAfterLive() {
    for (const [track, mode] of Array.from(this.liveHiddenTracks.entries())) {
      try {
        if (track.mode === 'hidden') track.mode = mode;
      } catch {
        // Ignore.
      }
    }
    this.liveHiddenTracks.clear();
    if (!this.nativeActive) this.removePageStyle();
  }

  handleLivePrepare() {
    if (this.nativeActive) {
      this.nativeActive = false;
      this.nativeEpoch += 1;
      this.cleanupNativeSession();
    }
    this.liveActive = true;
    this.liveCount = 0;
    this.livePhase = 'starting';
    this.liveError = '';
    this.liveSeq = 0;
    this.overlay.removeNotice('live-error');
    this.overlay.removeNotice('live-degraded');
    this.overlay.setNotice('live', { text: '正在开启 AI 听译…', tone: 'info', ttl: 0 });
    this.suppressNativeForLive();
    this.updateDockAnchor();
  }

  handleLiveStatus(phase, error) {
    if (!this.liveActive) return;
    this.livePhase = phase || this.livePhase;
    this.liveError = error ? String(error) : '';
    if (this.liveError) {
      this.overlay.setNotice('live', { text: this.liveError, tone: 'warn', ttl: 0 });
      return;
    }
    if (this.liveCount > 0) {
      this.overlay.removeNotice('live');
      return;
    }
    const text =
      phase === 'processing'
        ? '正在识别语音…'
        : phase === 'starting'
          ? '正在开启 AI 听译…'
          : '正在聆听视频声音…';
    this.overlay.setNotice('live', { text, tone: 'info', ttl: 0 });
  }

  handleLiveSubtitle(message) {
    if (!this.liveActive) {
      this.liveActive = true;
      this.livePhase = 'listening';
    }
    const seq = message.seq !== undefined ? message.seq : (this.liveSeq += 1);
    const degraded = Boolean(message.degraded);
    this.liveCount += 1;
    this.liveError = '';
    this.overlay.removeNotice('live');
    this.overlay.removeNotice('live-error');
    this.overlay.setEntry(
      `live-${seq}`,
      {
        original: message.original || '',
        translation: message.translation || message.original || '',
        degraded,
        loading: false,
      },
      9000,
    );
    this.overlay.trimEntriesByPrefix('live-', 2);
    if (degraded) {
      // The session keeps listening and retries automatically; explain why the caption is untranslated.
      this.overlay.setNotice('live-degraded', {
        text: '翻译服务暂时不可用，字幕暂时显示原文（会自动重试）',
        tone: 'warn',
        ttl: 8000,
      });
    } else {
      this.overlay.removeNotice('live-degraded');
    }
  }

  handleLiveStopped(message = {}) {
    this.liveActive = false;
    this.livePhase = '';
    this.liveError = message.error ? String(message.error) : '';
    this.restoreNativeAfterLive();
    this.overlay.removeNotice('live');
    this.overlay.removeNotice('live-degraded');
    this.overlay.removeEntriesByPrefix('live-');
    this.liveCount = 0;

    if (this.liveError) {
      this.overlay.setNotice('live-error', {
        text: `听译已停止：${this.liveError}`,
        tone: 'error',
        ttl: 12000,
      });
    } else if (message.reason === 'track_ended') {
      this.overlay.setNotice('live-error', {
        text: '标签页声音捕获已结束。如果视频仍在播放，请重新开启 AI 听译。',
        tone: 'info',
        ttl: 7000,
      });
    }
  }

  attachLive(live) {
    if (!live || !live.active) return;
    this.liveActive = true;
    this.livePhase = live.phase || 'listening';
    this.liveError = live.error || '';
    this.liveCount = Number(live.count) || 0;
    this.suppressNativeForLive();
    if (this.liveError) {
      this.overlay.setNotice('live', { text: this.liveError, tone: 'warn', ttl: 0 });
    } else if (live.degraded) {
      this.overlay.setNotice('live-degraded', {
        text: '翻译服务暂时不可用，字幕暂时显示原文（会自动重试）',
        tone: 'warn',
        ttl: 8000,
      });
    } else if (this.liveCount === 0) {
      this.overlay.setNotice('live', {
        text: live.phase === 'processing' ? '正在识别语音…' : '正在聆听视频声音…',
        tone: 'info',
        ttl: 0,
      });
    }
    this.updateDockAnchor();
  }
}
