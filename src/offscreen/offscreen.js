import { isMostlyTargetScript, normalizeSettings, sameLanguage } from '../shared/config.js';
import { isAbortError, transcribeAudio, translateTexts } from '../shared/ai.js';

const CHUNK_MS = 3600;
const VOICE_DB_THRESHOLD = -52;
const MIN_BLOB_SIZE = 1200;
const MAX_QUEUE = 2;
const MAX_CONSECUTIVE_ERRORS = 2;
const SILENCE_WARNING_AFTER = 3;
const NO_VOICE_WARNING = '连续几段没有检测到人声：请确认视频未静音，并且正在播放对白或旁白。';

const MIME_CANDIDATES = [
  ['audio/webm;codecs=opus', 'webm'],
  ['audio/webm', 'webm'],
  ['audio/ogg;codecs=opus', 'ogg'],
  ['audio/mp4', 'mp4'],
];

let session = null;

function notifyBg(payload, timeoutMs = 4000) {
  try {
    const sent = chrome.runtime.sendMessage(payload).catch(() => undefined);
    // Never let a stalled background response freeze the capture/recognition loop.
    return Promise.race([
      sent,
      new Promise((resolve) => setTimeout(resolve, timeoutMs)),
    ]);
  } catch {
    return Promise.resolve(undefined);
  }
}

function reportStatus(sess, phase, extra = {}) {
  if (!sess || sess.stopped) return Promise.resolve();
  return notifyBg({
    type: 'OFFSCREEN_STATUS',
    tabId: sess.tabId,
    phase,
    count: sess.count,
    error: extra.error || '',
  });
}

function pickMimeType() {
  if (typeof MediaRecorder === 'undefined') return { mimeType: 'audio/webm', ext: 'webm' };
  for (const [mimeType, ext] of MIME_CANDIDATES) {
    if (MediaRecorder.isTypeSupported(mimeType)) return { mimeType, ext };
  }
  return { mimeType: 'audio/webm', ext: 'webm' };
}

function friendlyCaptureError(error) {
  const name = error && error.name;
  const raw = String((error && error.message) || '');
  if (name === 'NotAllowedError' || /not been invoked|permission/i.test(raw)) {
    return '没有获得标签页音频捕获权限。请点击工具栏的译幕图标重新开启（如果仍失败，请刷新页面后再试）';
  }
  if (name === 'NotFoundError') {
    return '当前标签页没有可捕获的音频，请确认视频正在播放且未静音';
  }
  if (name === 'NotReadableError' || /could not start audio source|in use/i.test(raw)) {
    return '标签页音频暂时无法读取，请关闭其他正在录音或捕获该标签页的程序后重试';
  }
  return raw || '无法捕获标签页音频';
}

function captureSegment(sess, durationMs) {
  if (!sess.active || sess.stopped || session !== sess) return Promise.resolve(null);
  return new Promise((resolve) => {
    let recorder;
    try {
      recorder = new MediaRecorder(sess.stream, {
        mimeType: sess.mimeType,
        audioBitsPerSecond: 48000,
      });
    } catch {
      resolve(null);
      return;
    }

    const chunks = [];
    let settled = false;
    let peakDb = -100;
    let sampleTimer = null;
    let stopTimer = null;
    let fallbackTimer = null;
    let timeDomain = null;

    const finish = () => {
      if (settled) return;
      settled = true;
      clearInterval(sampleTimer);
      clearTimeout(stopTimer);
      clearTimeout(fallbackTimer);
      if (sess.currentRecorder === recorder) sess.currentRecorder = null;
      if (sess.cancelSegment === cancel) sess.cancelSegment = null;
      if (!sess.active || sess.stopped) {
        resolve(null);
        return;
      }
      const blob = chunks.length ? new Blob(chunks, { type: sess.mimeType }) : null;
      resolve({ blob, peakDb });
    };

    const cancel = () => {
      if (settled) return;
      clearInterval(sampleTimer);
      clearTimeout(stopTimer);
      try {
        if (recorder.state !== 'inactive') recorder.stop();
        else finish();
      } catch {
        finish();
      }
      fallbackTimer = setTimeout(finish, 260);
    };

    recorder.ondataavailable = (event) => {
      if (event.data && event.data.size) chunks.push(event.data);
    };
    recorder.onerror = () => finish();
    recorder.onstop = () => finish();

    sess.currentRecorder = recorder;
    sess.cancelSegment = cancel;

    try {
      timeDomain = new Float32Array(sess.analyser.fftSize);
    } catch {
      timeDomain = null;
    }

    const sample = () => {
      if (!timeDomain) return;
      try {
        sess.analyser.getFloatTimeDomainData(timeDomain);
        let sum = 0;
        for (let i = 0; i < timeDomain.length; i += 1) sum += timeDomain[i] * timeDomain[i];
        const rms = Math.sqrt(sum / timeDomain.length);
        const db = 20 * Math.log10(Math.max(rms, 1e-7));
        if (db > peakDb) peakDb = db;
      } catch {
        // Analysis is best-effort only.
      }
    };

    try {
      recorder.start();
    } catch {
      finish();
      return;
    }
    sampleTimer = setInterval(sample, 100);
    sample();
    stopTimer = setTimeout(() => {
      sample();
      try {
        if (recorder.state !== 'inactive') {
          recorder.stop();
          // Safety net: never let the capture loop hang if an onstop event is dropped
          // by the browser for a freshly restarted MediaRecorder.
          fallbackTimer = setTimeout(finish, 800);
        } else {
          finish();
        }
      } catch {
        finish();
      }
    }, durationMs);
  });
}

async function runLoop(sess) {
  while (session === sess && sess.active && !sess.stopped) {
    const segment = await captureSegment(sess, CHUNK_MS);
    if (session !== sess || !sess.active || sess.stopped) break;
    const hasData = Boolean(segment && segment.blob && segment.blob.size >= MIN_BLOB_SIZE);
    if (!hasData) {
      sess.silentStreak += 1;
      const warning = sess.silentStreak >= SILENCE_WARNING_AFTER ? NO_VOICE_WARNING : '';
      reportStatus(sess, 'listening', { error: warning });
      // Give the previous MediaRecorder a moment to fully release the stream before restarting.
      await new Promise((resolve) => setTimeout(resolve, 70));
      continue;
    }

    // Voice presence is decided from the recorded audio itself inside processSegment: the
    // AnalyserNode can report zeros when its AudioContext is throttled, which used to drop
    // perfectly good speech as "no voice detected".
    sess.queue.push(segment);
    while (sess.queue.length > MAX_QUEUE) sess.queue.shift();
    pumpQueue(sess);
    await new Promise((resolve) => setTimeout(resolve, 70));
  }
}

function pumpQueue(sess) {
  if (sess.processing || sess.stopped || !sess.active) return;
  sess.processing = true;
  (async () => {
    try {
      while (sess.active && !sess.stopped && sess.queue.length) {
        const segment = sess.queue.shift();
        await processSegment(sess, segment);
      }
    } catch (error) {
      if (!isAbortError(error) && sess.active) {
        await failSession(sess, (error && error.message) || '听译处理出现异常');
      }
    } finally {
      sess.processing = false;
      if (sess.active && !sess.stopped && sess.queue.length && session === sess) pumpQueue(sess);
    }
  })();
}

function buildContext(sess) {
  return sess.contextLines
    .map((line) => `原文：${line.original}\n译文：${line.translation}`)
    .join('\n')
    .slice(-600);
}

const WAV_RATE = 16000;

function encodeWavMono16(samples, sampleRate) {
  const buffer = new ArrayBuffer(44 + samples.length * 2);
  const view = new DataView(buffer);
  const writeText = (offset, text) => {
    for (let i = 0; i < text.length; i += 1) view.setUint8(offset + i, text.charCodeAt(i));
  };
  writeText(0, 'RIFF');
  view.setUint32(4, 36 + samples.length * 2, true);
  writeText(8, 'WAVE');
  writeText(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeText(36, 'data');
  view.setUint32(40, samples.length * 2, true);
  let offset = 44;
  for (let i = 0; i < samples.length; i += 1) {
    const clamped = Math.max(-1, Math.min(1, samples[i] || 0));
    view.setInt16(offset, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true);
    offset += 2;
  }
  return buffer;
}

/**
 * Decode the recorded webm/opus segment and re-encode it as 16 kHz mono 16-bit WAV.
 * Local STT servers (and most cloud providers) accept WAV directly without ffmpeg.
 * Returns { wav, samplePeakDb } or null when decoding is unavailable so callers can fall
 * back to the raw blob. samplePeakDb is measured from the actual recorded PCM and is used
 * as the reliable voice-activity signal instead of the AnalyserNode.
 */
async function convertToWav16k(blob) {
  const OfflineCtx = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  if (!OfflineCtx || typeof blob.arrayBuffer !== 'function') return null;
  const raw = await blob.arrayBuffer();
  const ctx = new OfflineCtx(1, 1, WAV_RATE);
  const decoded = await ctx.decodeAudioData(raw);
  const channels = Math.max(1, decoded.numberOfChannels || 1);
  const length = decoded.length;
  if (!length) return null;
  let mono;
  if (channels === 1) {
    mono = decoded.getChannelData(0);
  } else {
    mono = new Float32Array(length);
    for (let c = 0; c < channels; c += 1) {
      const data = decoded.getChannelData(c);
      for (let i = 0; i < length; i += 1) mono[i] += data[i] / channels;
    }
  }
  let samples = mono;
  if (decoded.sampleRate && decoded.sampleRate !== WAV_RATE) {
    const ratio = decoded.sampleRate / WAV_RATE;
    const outLength = Math.max(1, Math.floor(length / ratio));
    const resampled = new Float32Array(outLength);
    for (let i = 0; i < outLength; i += 1) {
      const pos = i * ratio;
      const i0 = Math.floor(pos);
      const i1 = Math.min(length - 1, i0 + 1);
      const frac = pos - i0;
      resampled[i] = mono[i0] * (1 - frac) + mono[i1] * frac;
    }
    samples = resampled;
  }
  let peak = 0;
  for (let i = 0; i < samples.length; i += 1) {
    const value = Math.abs(samples[i] || 0);
    if (value > peak) peak = value;
  }
  const samplePeakDb = 20 * Math.log10(Math.max(peak, 1e-7));
  return { wav: new Blob([encodeWavMono16(samples, WAV_RATE)], { type: 'audio/wav' }), samplePeakDb };
}

/** True when a translation is just the original text echoed back despite a different target language. */
function isEchoTranslation(original, translation, targetLang) {
  const norm = (value) => String(value || '').replace(/\s+/g, ' ').trim().toLowerCase();
  const source = norm(original);
  const target = norm(translation);
  if (!source || source !== target) return false;
  return !isMostlyTargetScript(original, targetLang);
}

async function processSegment(sess, segment) {
  const blob = segment && segment.blob ? segment.blob : segment;
  const analyserPeakDb = segment && typeof segment.peakDb === 'number' ? segment.peakDb : null;
  const seq = (sess.seq += 1);

  let upload = blob;
  let uploadName = `audio.${sess.ext}`;
  let samplePeakDb = null;
  try {
    const decoded = await convertToWav16k(blob);
    if (decoded && decoded.wav && decoded.wav.size > 44) {
      upload = decoded.wav;
      uploadName = 'audio.wav';
      samplePeakDb = decoded.samplePeakDb;
    }
  } catch {
    // Fall back to the original webm/opus blob for providers that accept it.
  }
  if (!sess.active || sess.stopped || session !== sess) return;

  const effectivePeak = samplePeakDb !== null ? samplePeakDb : analyserPeakDb !== null ? analyserPeakDb : 0;
  if (effectivePeak <= VOICE_DB_THRESHOLD) {
    sess.silentStreak += 1;
    const warning = sess.silentStreak >= SILENCE_WARNING_AFTER ? NO_VOICE_WARNING : '';
    await reportStatus(sess, 'listening', { error: warning });
    return;
  }
  sess.silentStreak = 0;
  await reportStatus(sess, 'processing');

  let original;
  try {
    original = await transcribeAudio(sess.settings, upload, {
      filename: uploadName,
      signal: sess.abortCtrl.signal,
      timeoutMs: 45000,
    });
  } catch (error) {
    if (isAbortError(error) || !sess.active || sess.stopped) return;
    await handlePipelineError(sess, error);
    return;
  }

  if (!sess.active || sess.stopped || session !== sess) return;
  // Only STT failures count towards the auto-stop streak; a successful transcription resets it.
  sess.consecutiveErrors = 0;
  if (!original) {
    await reportStatus(sess, 'listening');
    return;
  }

  let translation = original;
  let degraded = false;
  let fatalTranslateError = '';
  const needTranslation = !sameLanguage(sess.settings.sourceLang, sess.settings.targetLang);
  if (needTranslation) {
    try {
      const result = await translateTexts(sess.settings, [original], {
        domain: 'live',
        context: buildContext(sess),
        signal: sess.abortCtrl.signal,
        concurrency: 1,
      });
      translation = String((result && result[0]) || '').trim();
    } catch (error) {
      if (isAbortError(error) || !sess.active || sess.stopped) return;
      // Non-fatal translation errors (free quota, transient network/rate limit) must not stop
      // listening: show the original transcript with a degraded badge and retry next segment.
      degraded = true;
      translation = original;
      const detail = (error && error.message) || '未知错误';
      if (error && error.fatal) fatalTranslateError = `字幕翻译失败：${detail}`;
      else console.warn('[译幕] 实时字幕翻译暂时不可用，先显示原文：', detail);
    }
    // Never silently present an untranslated echo as if it were a translation: surface it
    // through the degraded path so the popup/overlay explains that only the original is shown.
    if (!degraded && isEchoTranslation(original, translation, sess.settings.targetLang)) {
      degraded = true;
      console.warn('[译幕] 实时字幕译文与原文相同，按未翻译处理：', original);
    }
  }

  if (!sess.active || sess.stopped || session !== sess) return;
  if (!translation) {
    await reportStatus(sess, 'listening');
    return;
  }

  sess.count += 1;
  await notifyBg({
    type: 'OFFSCREEN_SUBTITLE',
    tabId: sess.tabId,
    seq,
    original,
    translation,
    degraded,
  });
  if (!degraded) {
    sess.contextLines.push({ original, translation });
    if (sess.contextLines.length > 2) sess.contextLines.shift();
  }
  if (fatalTranslateError) {
    // Configuration errors (invalid API key, no balance) cannot recover by retrying.
    await failSession(sess, fatalTranslateError);
    return;
  }
  await reportStatus(sess, 'listening');
}

async function handlePipelineError(sess, error) {
  if (isAbortError(error) || !sess.active || sess.stopped) return;
  sess.consecutiveErrors += 1;
  const fatal = Boolean(error && error.fatal);
  const message = `语音识别失败：${(error && error.message) || '未知错误'}`;
  if (fatal || sess.consecutiveErrors >= MAX_CONSECUTIVE_ERRORS) {
    await failSession(sess, fatal ? message : `${message}（连续失败，已停止听译）`);
    return;
  }
  await reportStatus(sess, 'error', { error: message });
}

async function failSession(sess, message) {
  const snapshot = {
    tabId: sess.tabId,
    phase: 'error',
    error: message,
  };
  await stopSession(sess, { reason: 'error', error: message, notify: true });
  // Keep the error visible for the popup/overlay notices after the session is cleaned up.
  void snapshot;
}

async function stopSession(sess, { reason = 'user', error = '', notify = false } = {}) {
  if (!sess || sess.stopped) return;
  sess.stopped = true;
  sess.active = false;
  if (session === sess) session = null;

  try {
    sess.abortCtrl.abort();
  } catch {
    // Ignore.
  }
  try {
    if (sess.cancelSegment) sess.cancelSegment();
  } catch {
    // Ignore.
  }
  try {
    sess.queue.length = 0;
  } catch {
    // Ignore.
  }
  try {
    if (sess.currentRecorder && sess.currentRecorder.state !== 'inactive') sess.currentRecorder.stop();
  } catch {
    // Ignore.
  }
  try {
    sess.source.disconnect();
    sess.gain.disconnect();
    sess.analyser.disconnect();
  } catch {
    // Ignore.
  }
  try {
    for (const track of sess.stream.getTracks()) {
      track.onended = null;
      track.stop();
    }
  } catch {
    // Ignore.
  }
  try {
    await sess.audioContext.close();
  } catch {
    // Ignore.
  }

  if (notify) {
    await notifyBg({ type: 'OFFSCREEN_STOPPED', tabId: sess.tabId, reason, error });
  }
}

async function handleStart(message) {
  if (session) await stopSession(session, { reason: 'restart', notify: false });

  const settings = normalizeSettings(message.settings);
  const tabId = message.tabId;
  const streamId = message.streamId;

  let stream;
  try {
    // Official chrome.tabCapture + offscreen flow. The legacy-looking `mandatory` wrapper is
    // still the required constraint shape for tab capture; top-level chromeMediaSource keys
    // are ignored by Chromium and would silently fall back to the default microphone.
    stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        mandatory: {
          chromeMediaSource: 'tab',
          chromeMediaSourceId: streamId,
        },
      },
      video: false,
    });
  } catch (error) {
    throw new Error(friendlyCaptureError(error));
  }

  try {
    const audioContext = new AudioContext({ latencyHint: 'interactive' });
    if (audioContext.state === 'suspended') {
      // Don't let a blocked resume() hang the whole start request; the captured stream is still
      // analyzable even if playback stays suspended.
      await Promise.race([
        audioContext.resume().catch(() => undefined),
        new Promise((resolve) => setTimeout(resolve, 350)),
      ]);
    }
    const source = audioContext.createMediaStreamSource(stream);
    const gain = audioContext.createGain();
    gain.gain.value = 1.0;
    const analyser = audioContext.createAnalyser();
    analyser.fftSize = 2048;
    analyser.smoothingTimeConstant = 0.2;
    source.connect(analyser);
    source.connect(gain);
    gain.connect(audioContext.destination);

    const { mimeType, ext } = pickMimeType();
    const sess = {
      tabId,
      settings,
      stream,
      audioContext,
      source,
      gain,
      analyser,
      mimeType,
      ext,
      active: true,
      stopped: false,
      queue: [],
      processing: false,
      currentRecorder: null,
      cancelSegment: null,
      abortCtrl: new AbortController(),
      seq: 0,
      count: 0,
      consecutiveErrors: 0,
      silentStreak: 0,
      contextLines: [],
    };
    session = sess;

    const audioTrack = stream.getAudioTracks()[0];
    if (audioTrack) {
      audioTrack.onended = () => {
        if (session === sess) {
          stopSession(sess, { reason: 'track_ended', notify: true }).catch(() => undefined);
        }
      };
    }

    reportStatus(sess, 'listening');
    runLoop(sess).catch((error) => {
      if (!isAbortError(error) && sess.active) {
        failSession(sess, (error && error.message) || '听译循环出现异常').catch(() => undefined);
      }
    });
    return { ok: true, audioState: audioContext.state };
  } catch (error) {
    try {
      for (const track of stream.getTracks()) track.stop();
    } catch {
      // Ignore.
    }
    throw new Error((error && error.message) || '无法初始化音频处理');
  }
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (!message || message.target !== 'offscreen') return undefined;

  if (message.type === 'OFFSCREEN_START') {
    handleStart(message)
      .then((result) => sendResponse(result))
      .catch((error) => sendResponse({ ok: false, error: (error && error.message) || '开启听译失败' }));
    return true;
  }

  if (message.type === 'OFFSCREEN_STOP') {
    const current = session;
    if (!current) {
      sendResponse({ ok: true });
      return undefined;
    }
    stopSession(current, { reason: 'user', notify: false })
      .then(() => sendResponse({ ok: true }))
      .catch(() => sendResponse({ ok: true }));
    return true;
  }

  return undefined;
});
