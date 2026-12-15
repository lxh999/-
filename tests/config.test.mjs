import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_SETTINGS,
  normalizeSettings,
  normalizeBaseUrl,
  resolveEndpoint,
  getAiConfig,
  getSttConfig,
  shouldSkipText,
  toSttLanguage,
  LANGUAGES,
} from '../src/shared/config.js';

test('normalizeSettings fills defaults and coerces invalid values', () => {
  const s = normalizeSettings({ engine: 'unknown', targetLang: 'xx', subtitleSize: 'huge', selectionEnabled: 'yes' });
  assert.equal(s.engine, 'free');
  assert.equal(s.targetLang, 'zh-CN');
  assert.equal(s.subtitleSize, 'md');
  assert.equal(s.selectionEnabled, DEFAULT_SETTINGS.selectionEnabled);
  assert.equal(s.baseUrl, 'https://api.openai.com/v1');
  assert.equal(s.sttModel, 'whisper-1');
  assert.equal(normalizeSettings(null).engine, 'free');
});

test('normalizeSettings keeps explicit empty STT model and trims keys', () => {
  const s = normalizeSettings({ engine: 'ai', apiKey: '  sk-test  ', sttModel: '', chatModel: '  deepseek-chat ' });
  assert.equal(s.apiKey, 'sk-test');
  assert.equal(s.sttModel, '');
  assert.equal(s.chatModel, 'deepseek-chat');
  assert.equal(s.engine, 'ai');
});

test('URL normalization and endpoint resolution', () => {
  assert.equal(normalizeBaseUrl('api.openai.com/v1/'), 'https://api.openai.com/v1');
  assert.equal(normalizeBaseUrl(' http://localhost:11434/v1 '), 'http://localhost:11434/v1');
  assert.equal(normalizeBaseUrl(''), '');
  assert.equal(resolveEndpoint('https://api.openai.com/v1', 'chat'), 'https://api.openai.com/v1/chat/completions');
  assert.equal(resolveEndpoint('https://api.openai.com/v1/chat/completions', 'chat'), 'https://api.openai.com/v1/chat/completions');
  assert.equal(resolveEndpoint('https://api.groq.com/openai/v1', 'stt'), 'https://api.groq.com/openai/v1/audio/transcriptions');
  assert.equal(
    resolveEndpoint('https://api.openai.com/v1/audio/transcriptions', 'stt'),
    'https://api.openai.com/v1/audio/transcriptions',
  );
});

test('getAiConfig validates required fields, with a local-key exemption', () => {
  const missingKey = getAiConfig({ engine: 'ai', baseUrl: 'https://api.openai.com/v1', chatModel: 'gpt-4o-mini', apiKey: '' });
  assert.equal(missingKey.ok, false);
  assert.deepEqual(missingKey.missing, ['API Key']);

  const local = getAiConfig({ engine: 'ai', baseUrl: 'http://localhost:11434/v1', chatModel: 'qwen', apiKey: '' });
  assert.equal(local.ok, true);

  const missingModel = getAiConfig({ engine: 'ai', baseUrl: 'https://api.openai.com/v1', chatModel: '', apiKey: 'sk-x' });
  assert.equal(missingModel.ok, false);
  assert.deepEqual(missingModel.missing, ['文本模型']);

  const badUrl = getAiConfig({ engine: 'ai', baseUrl: 'ftp://example.com', chatModel: 'm', apiKey: 'sk-x' });
  assert.equal(badUrl.ok, false);
  assert.ok(badUrl.missing.includes('接口地址'));
});

test('getSttConfig falls back to main AI settings and supports separate STT credentials', () => {
  const fallback = getSttConfig({ engine: 'ai', baseUrl: 'https://api.openai.com/v1', apiKey: 'sk-main', chatModel: 'gpt-4o-mini' });
  assert.equal(fallback.ok, true);
  assert.equal(fallback.endpoint, 'https://api.openai.com/v1/audio/transcriptions');
  assert.equal(fallback.apiKey, 'sk-main');
  assert.equal(fallback.model, 'whisper-1');

  const separate = getSttConfig({
    engine: 'ai',
    baseUrl: 'https://api.deepseek.com/v1',
    apiKey: 'sk-deepseek',
    chatModel: 'deepseek-chat',
    sttBaseUrl: 'https://api.groq.com/openai/v1',
    sttApiKey: 'gsk-123',
    sttModel: 'whisper-large-v3-turbo',
  });
  assert.equal(separate.ok, true);
  assert.equal(separate.endpoint, 'https://api.groq.com/openai/v1/audio/transcriptions');
  assert.equal(separate.apiKey, 'gsk-123');
  assert.equal(separate.model, 'whisper-large-v3-turbo');

  const deepseek = getSttConfig({
    engine: 'ai',
    baseUrl: 'https://api.deepseek.com/v1',
    apiKey: 'sk-deepseek',
    chatModel: 'deepseek-chat',
    sttModel: '',
  });
  assert.equal(deepseek.ok, false);
  assert.ok(deepseek.missing.includes('语音识别模型'));

  const freeWithSeparateStt = getSttConfig({
    engine: 'free',
    apiKey: '',
    sttBaseUrl: 'https://api.groq.com/openai/v1',
    sttApiKey: 'gsk-123',
    sttModel: 'whisper-large-v3-turbo',
  });
  assert.equal(freeWithSeparateStt.ok, true);
});

test('shouldSkipText avoids same-language, symbol-only and already-CJK content', () => {
  const zh = normalizeSettings({ targetLang: 'zh-CN' });
  assert.equal(shouldSkipText('Hello world', zh), false);
  assert.equal(shouldSkipText('这是一段中文内容，不需要再翻译。', zh), true);
  assert.equal(shouldSkipText('12345 !!!', zh), true);
  assert.equal(shouldSkipText('https://example.com/a/b', zh), true);
  assert.equal(shouldSkipText('x', zh), true);
  assert.equal(shouldSkipText('Hello', normalizeSettings({ sourceLang: 'en', targetLang: 'en' })), true);
  assert.equal(shouldSkipText('Hello world', normalizeSettings({ targetLang: 'ja' })), false);
  assert.equal(shouldSkipText('日本語の文章です。', normalizeSettings({ targetLang: 'ja' })), true);
});

test('language helpers cover every configured language', () => {
  assert.equal(toSttLanguage('zh-CN'), 'zh');
  assert.equal(toSttLanguage('en'), 'en');
  assert.equal(toSttLanguage('auto'), '');
  for (const code of ['zh-CN', 'zh-TW', 'en', 'ja', 'ko', 'es', 'fr', 'de', 'ru', 'pt', 'it', 'ar', 'th', 'vi']) {
    assert.ok(LANGUAGES.some((l) => l.code === code), `language ${code} should exist`);
  }
});
