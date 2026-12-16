import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  AiError,
  __internals,
  buildTranslationMessages,
  chunkForFree,
  cleanTranscript,
  decodeEntities,
  isAbortError,
  mapLimit,
  parseTranslationsPayload,
  testConnection,
  transcribeAudio,
  translateTexts,
} from '../src/shared/ai.js';
import { normalizeSettings } from '../src/shared/config.js';

const LOCAL_TRANSLATE_URL = 'http://127.0.0.1:8765/v1/translate';

beforeEach(() => {
  __internals.resetFreeProviderHealth();
  __internals.resetLocalTranslateState();
});

function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

function withFetch(mock, fn, { local = false } = {}) {
  const original = globalThis.fetch;
  globalThis.fetch = async (url, options) => {
    if (!local && String(url) === LOCAL_TRANSLATE_URL) {
      throw new TypeError('fetch failed (local translation not enabled in this test)');
    }
    return mock(url, options);
  };
  return Promise.resolve()
    .then(fn)
    .finally(() => {
      globalThis.fetch = original;
    });
}

test('decodeEntities handles named, decimal and hex entities', () => {
  assert.equal(decodeEntities('Tom &amp; Jerry &#39;live&#39; &#x4F60; &lt;3'), "Tom & Jerry 'live' 你 <3");
  assert.equal(decodeEntities('&nbsp;ok&unknown;'), ' ok&unknown;');
});

test('cleanTranscript removes non-speech markers and whitespace noise', () => {
  assert.equal(cleanTranscript('  Hello   [Music] world ♪  '), 'Hello world');
  assert.equal(cleanTranscript('[BLANK_AUDIO]'), '');
  assert.equal(cleanTranscript('(applause)'), '');
  assert.equal(cleanTranscript('[音乐]'), '');
  assert.equal(cleanTranscript('你好，世界。'), '你好，世界。');
});

test('parseTranslationsPayload accepts object arrays, raw arrays, fenced JSON and plain single output', () => {
  assert.deepEqual(parseTranslationsPayload('{"translations":["你好","世界"]}', 2), ['你好', '世界']);
  assert.deepEqual(parseTranslationsPayload('```json\n["甲","乙"]\n```', 2), ['甲', '乙']);
  assert.deepEqual(parseTranslationsPayload('这是结果：{"translations":["一","二","三"]} 希望满意', 3), ['一', '二', '三']);
  assert.deepEqual(parseTranslationsPayload('你好，世界！', 1), ['你好，世界！']);
  assert.deepEqual(parseTranslationsPayload('"你好"', 1), ['你好']);
  assert.deepEqual(parseTranslationsPayload('[{"text":"甲"},{"translation":"乙"}]', 2), ['甲', '乙']);
  assert.deepEqual(parseTranslationsPayload('{"translations":["唯一"]}', 1), ['唯一']);
});

test('parseTranslationsPayload rejects wrong counts and broken multi-item JSON', () => {
  assert.throws(() => parseTranslationsPayload('{"translations":["only one"]}', 2), (error) => error.code === 'bad_format');
  assert.throws(() => parseTranslationsPayload('{broken', 1), (error) => error.code === 'bad_format');
});

test('chunkForFree keeps chunks under the limit and preserves separators', () => {
  const long =
    'This is the first sentence of a fairly long paragraph that keeps going. ' +
    'Here is another sentence with some detail, numbers like 2026, and commas. ' +
    'Finally, a third sentence closes the paragraph cleanly.\n' +
    'Second paragraph continues with more text that should be split into pieces as well. ' +
    'And it ends here.';
  const chunks = chunkForFree(long, 90);
  assert.ok(chunks.length >= 3);
  for (const chunk of chunks) {
    assert.ok(chunk.text.length <= 90, `chunk too long: ${chunk.text.length}`);
    assert.equal(chunk.text, chunk.text.trim());
    assert.ok(chunk.text.length > 0);
  }
  assert.equal(chunks.map((chunk) => chunk.text + chunk.after).join(''), long.trim());
  assert.ok(chunks.some((chunk) => chunk.after.includes('\n')), 'newline separator should survive');
});

test('mapLimit preserves order and stops on the first error', async () => {
  const result = await mapLimit([10, 20, 30, 40], 2, async (value) => {
    await new Promise((resolve) => setTimeout(resolve, value === 10 ? 15 : 1));
    return value * 2;
  });
  assert.deepEqual(result, [20, 40, 60, 80]);
  await assert.rejects(() => mapLimit([1, 2, 3], 2, async (value) => {
    if (value === 2) throw new Error('boom');
    return value;
  }), /boom/);
});

test('AI translation sends OpenAI-compatible request and parses translations in order', async () => {
  const calls = [];
  const settings = normalizeSettings({
    engine: 'ai',
    baseUrl: 'https://api.example.com/v1/',
    apiKey: 'sk-secret',
    chatModel: 'test-model',
    targetLang: 'zh-CN',
  });
  await withFetch(async (url, options) => {
    calls.push({ url, options });
    return jsonResponse({ choices: [{ message: { content: '```json\n{"translations":["你好，世界","第二句"]}\n```' } }] });
  }, async () => {
    const result = await translateTexts(settings, ['Hello world', 'Second line'], { domain: 'page' });
    assert.deepEqual(result, ['你好，世界', '第二句']);
  });
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, 'https://api.example.com/v1/chat/completions');
  assert.equal(calls[0].options.method, 'POST');
  assert.equal(calls[0].options.headers.Authorization, 'Bearer sk-secret');
  const body = JSON.parse(calls[0].options.body);
  assert.equal(body.model, 'test-model');
  assert.equal(body.stream, false);
  assert.equal(body.messages[0].role, 'system');
  const userContent = body.messages[1].content;
  assert.ok(userContent.includes('Hello world'));
  assert.ok(body.messages[0].content.includes('网页正文'));
});

test('AI translation splits a batch when the model returns a mismatched count', async () => {
  const settings = normalizeSettings({
    engine: 'ai',
    baseUrl: 'https://api.example.com/v1',
    apiKey: 'sk-secret',
    chatModel: 'test-model',
  });
  let calls = 0;
  await withFetch(async (url, options) => {
    calls += 1;
    const body = JSON.parse(options.body);
    const payload = JSON.parse(body.messages[1].content.split('\n').slice(1).join('\n'));
    if (payload.texts.length === 2) {
      return jsonResponse({ choices: [{ message: { content: '{"translations":["only"]}' } }] });
    }
    return jsonResponse({ choices: [{ message: { content: JSON.stringify({ translations: payload.texts.map((t) => `译:${t}`) }) } }] });
  }, async () => {
    const result = await translateTexts(settings, ['A', 'B'], { domain: 'text' });
    assert.deepEqual(result, ['译:A', '译:B']);
  });
  assert.equal(calls, 3);
});

test('AI translation falls back to a direct single request when plain output is malformed JSON', async () => {
  const settings = normalizeSettings({ engine: 'ai', baseUrl: 'https://api.example.com/v1', apiKey: 'k', chatModel: 'm' });
  let calls = 0;
  await withFetch(async (url, options) => {
    calls += 1;
    const body = JSON.parse(options.body);
    if (calls === 1) return jsonResponse({ choices: [{ message: { content: '{"translations": ["bad", "count", "extra"]}' } }] });
    assert.ok(body.messages[0].content.includes('只输出译文本身'));
    return jsonResponse({ choices: [{ message: { content: '  你好，世界  ' } }] });
  }, async () => {
    const result = await translateTexts(settings, ['Hello world'], { domain: 'selection' });
    assert.deepEqual(result, ['你好，世界']);
  });
  assert.equal(calls, 2);
});

test('AI HTTP errors become friendly fatal AiErrors', async () => {
  const settings = normalizeSettings({ engine: 'ai', baseUrl: 'https://api.example.com/v1', apiKey: 'bad', chatModel: 'm' });
  await withFetch(async () => jsonResponse({ error: { message: 'Incorrect API key provided' } }, 401), async () => {
    await assert.rejects(
      () => translateTexts(settings, ['Hello'], { domain: 'text' }),
      (error) => {
        assert.ok(error instanceof AiError);
        assert.equal(error.status, 401);
        assert.equal(error.fatal, true);
        assert.match(error.message, /API Key/);
        assert.match(error.message, /Incorrect API key/);
        return true;
      },
    );
  });
});

test('AI config errors fail before making any network call', async () => {
  const settings = normalizeSettings({ engine: 'ai', baseUrl: 'https://api.example.com/v1', apiKey: '', chatModel: 'm' });
  let called = 0;
  await withFetch(async () => {
    called += 1;
    return jsonResponse({});
  }, async () => {
    await assert.rejects(() => translateTexts(settings, ['Hello']), /缺少API Key/);
  });
  assert.equal(called, 0);
});

test('free engine calls MyMemory with autodetect, decodes entities and preserves CJK join', async () => {
  const urls = [];
  const settings = normalizeSettings({ engine: 'free', targetLang: 'zh-CN', sourceLang: 'auto' });
  await withFetch(async (url) => {
    urls.push(new URL(url));
    return jsonResponse({
      responseData: { translatedText: 'Hello &amp; welcome &#39;friend&#39;' },
      responseStatus: 200,
      quotaFinished: false,
    });
  }, async () => {
    const result = await translateTexts(settings, ['Hello world'], { domain: 'text' });
    assert.deepEqual(result, ["Hello & welcome 'friend'"]);
  });
  assert.equal(urls.length, 1);
  assert.equal(urls[0].origin + urls[0].pathname, 'https://api.mymemory.translated.net/get');
  assert.equal(urls[0].searchParams.get('langpair'), 'Autodetect|zh-CN');
});

test('free engine splits long text into multiple requests and rejoins in order', async () => {
  const settings = normalizeSettings({ engine: 'free', targetLang: 'zh-CN', sourceLang: 'en' });
  const sentence = 'The quick brown fox jumps over the lazy dog near the river bank. ';
  const text = (sentence.repeat(16) + 'One more short line.').trim();
  const calls = [];
  await withFetch(async (url) => {
    const parsed = new URL(url);
    calls.push(parsed.searchParams.get('q'));
    return jsonResponse({ responseData: { translatedText: `[${calls.length}]` }, responseStatus: 200 });
  }, async () => {
    const result = await translateTexts(settings, [text], { domain: 'page' });
    assert.equal(result[0], calls.map((_, index) => `[${index + 1}]`).join(''));
  });
  assert.ok(calls.length >= 3);
  for (const q of calls) assert.ok(q.length <= 450);
  assert.equal(calls.join(' ').replace(/\s+/g, ' '), text.replace(/\s+/g, ' '));
});

test('free engine quota warnings become friendly non-fatal errors', async () => {
  const settings = normalizeSettings({ engine: 'free', targetLang: 'zh-CN', sourceLang: 'en' });
  await withFetch(async () => jsonResponse({
    responseData: { translatedText: 'MYMEMORY WARNING: YOU USED ALL AVAILABLE FREE TRANSLATIONS FOR TODAY.' },
    responseStatus: 429,
  }), async () => {
    await assert.rejects(
      () => translateTexts(settings, ['Hello world'], { domain: 'text' }),
      (error) => {
        assert.equal(error.code, 'free_quota');
        assert.equal(error.fatal, false);
        assert.match(error.message, /切换到 AI 引擎/);
        return true;
      },
    );
  });
});

test('free engine maps HTTP 429 to a readable error', async () => {
  const settings = normalizeSettings({ engine: 'free', targetLang: 'zh-CN', sourceLang: 'en' });
  await withFetch(async () => new Response('Too Many Requests', { status: 429 }), async () => {
    await assert.rejects(() => translateTexts(settings, ['Hello world']), /免费翻译额度已用完或请求过于频繁/);
  });
});

test('free engine falls back to Google when MyMemory quota is exhausted and skips it during cooldown', async () => {
  const settings = normalizeSettings({ engine: 'free', targetLang: 'zh-CN', sourceLang: 'en' });
  const calls = [];
  await withFetch(async (url) => {
    const parsed = new URL(url);
    calls.push(parsed);
    if (parsed.hostname === 'api.mymemory.translated.net') {
      return jsonResponse({
        responseData: { translatedText: 'MYMEMORY WARNING: YOU USED ALL AVAILABLE FREE TRANSLATIONS FOR TODAY.' },
        responseStatus: 429,
      });
    }
    assert.equal(parsed.hostname, 'translate.googleapis.com');
    assert.equal(parsed.pathname, '/translate_a/single');
    assert.equal(parsed.searchParams.get('client'), 'gtx');
    assert.equal(parsed.searchParams.get('sl'), 'en');
    assert.equal(parsed.searchParams.get('tl'), 'zh-CN');
    assert.equal(parsed.searchParams.get('dt'), 't');
    assert.equal(parsed.searchParams.get('q'), 'Hello world');
    return jsonResponse([[['你好，世界。', 'Hello world', null, null, 3], ['第二句。', 'Second sentence']], null, 'en']);
  }, async () => {
    const first = await translateTexts(settings, ['Hello world'], { domain: 'live' });
    assert.deepEqual(first, ['你好，世界。第二句。']);
    const second = await translateTexts(settings, ['Hello world'], { domain: 'live' });
    assert.deepEqual(second, ['你好，世界。第二句。']);
  });
  assert.equal(calls.length, 3, 'after MyMemory fails once, the next request should go straight to Google');
  assert.deepEqual(
    calls.map((item) => item.hostname),
    ['api.mymemory.translated.net', 'translate.googleapis.com', 'translate.googleapis.com'],
  );
});

test('free engine reports a combined error when every free provider fails and then fails fast during cooldown', async () => {
  const settings = normalizeSettings({ engine: 'free', targetLang: 'zh-CN', sourceLang: 'en' });
  let calls = 0;
  await withFetch(async (url) => {
    calls += 1;
    if (new URL(url).hostname.includes('mymemory')) {
      return new Response('Too Many Requests', { status: 429 });
    }
    return new Response('Service Unavailable', { status: 503 });
  }, async () => {
    await assert.rejects(
      () => translateTexts(settings, ['Hello world']),
      (error) => {
        assert.equal(error.code, 'free_quota');
        assert.equal(error.fatal, false);
        assert.match(error.message, /免费翻译暂不可用/);
        assert.match(error.message, /MyMemory/);
        assert.match(error.message, /Google/);
        assert.match(error.message, /免费翻译额度已用完或请求过于频繁/);
        return true;
      },
    );
    assert.equal(calls, 2, 'first attempt should try both MyMemory and Google');
    const before = calls;
    await assert.rejects(() => translateTexts(settings, ['Hello again']), /免费翻译暂不可用/);
    assert.equal(calls, before, 'while both providers are cooling down no network request should be made');
  });
});

test('free engine prefers the local NLLB service and never calls cloud providers when it succeeds', async () => {
  const settings = normalizeSettings({ engine: 'free', targetLang: 'zh-CN', sourceLang: 'auto' });
  const calls = [];
  await withFetch(async (url, options) => {
    calls.push({ url: String(url), body: JSON.parse(options.body) });
    const texts = JSON.parse(options.body).texts;
    return jsonResponse({ translations: texts.map((text) => `本地:${text}`), source: 'en', target: 'zh-CN' });
  }, async () => {
    const result = await translateTexts(settings, ['Hello world', '', 'Second line'], { domain: 'stream' });
    assert.deepEqual(result, ['本地:Hello world', '', '本地:Second line']);
  }, { local: true });
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, LOCAL_TRANSLATE_URL);
  assert.deepEqual(calls[0].body, { texts: ['Hello world', 'Second line'], source: 'auto', target: 'zh-CN' });
});

test('local translation chunks long text like the free path and rejoins chunks in order', async () => {
  const settings = normalizeSettings({ engine: 'free', targetLang: 'zh-CN', sourceLang: 'en' });
  const sentence = 'The quick brown fox jumps over the lazy dog near the river bank. ';
  const longText = (sentence.repeat(16) + 'One more short line.').trim();
  const calls = [];
  await withFetch(async (url, options) => {
    const body = JSON.parse(options.body);
    calls.push(body);
    return jsonResponse({ translations: body.texts.map((_, index) => `[${index}]`) });
  }, async () => {
    const result = await translateTexts(settings, [longText, 'Short line'], { domain: 'page' });
    assert.ok(calls.length >= 1);
    const sent = calls.flatMap((call) => call.texts);
    assert.ok(sent.length >= 4, `expected several chunks, got ${sent.length}`);
    assert.ok(sent.length <= 40);
    assert.equal(sent[sent.length - 1], 'Short line');
    for (const item of sent) assert.ok(item.length <= 450);
    assert.ok(result[0].startsWith('['));
    assert.equal(result[0], sent.slice(0, -1).map((_, index) => `[${index}]`).join(''));
    assert.equal(result[1], `[${sent.length - 1}]`);
  }, { local: true });
});

test('local failure falls back to MyMemory, then skips local briefly during cooldown', async () => {
  const settings = normalizeSettings({ engine: 'free', targetLang: 'zh-CN', sourceLang: 'en' });
  let localCalls = 0;
  let cloudCalls = 0;
  await withFetch(async (url) => {
    if (String(url) === LOCAL_TRANSLATE_URL) {
      localCalls += 1;
      return jsonResponse({ error: { message: 'local model crashed' } }, 500);
    }
    cloudCalls += 1;
    return jsonResponse({ responseData: { translatedText: '云端译文' }, responseStatus: 200 });
  }, async () => {
    const first = await translateTexts(settings, ['Hello world'], { domain: 'text' });
    assert.deepEqual(first, ['云端译文']);
    assert.equal(localCalls, 1);
    const second = await translateTexts(settings, ['Hello again'], { domain: 'text' });
    assert.deepEqual(second, ['云端译文']);
    assert.equal(localCalls, 1, 'local service should be skipped while cooling down');
    assert.equal(cloudCalls, 2);
    // 冷却结束后重新尝试本机
    __internals.localTranslateState.downUntil = 0;
    __internals.localTranslateState.lastError = null;
    await withFetch(async (url, options) => {
      if (String(url) === LOCAL_TRANSLATE_URL) {
        localCalls += 1;
        const body = JSON.parse(options.body);
        return jsonResponse({ translations: body.texts.map((text) => `恢复:${text}`) });
      }
      cloudCalls += 1;
      return jsonResponse({ responseData: { translatedText: '不应走到云端' }, responseStatus: 200 });
    }, async () => {
      const third = await translateTexts(settings, ['Back again'], { domain: 'text' });
      assert.deepEqual(third, ['恢复:Back again']);
    }, { local: true });
    assert.equal(localCalls, 2);
    assert.equal(cloudCalls, 2);
  }, { local: true });
});

test('outdated local service (404) explains how to restart it when cloud also fails', async () => {
  const settings = normalizeSettings({ engine: 'free', targetLang: 'zh-CN', sourceLang: 'en' });
  let localCalls = 0;
  await withFetch(async (url) => {
    if (String(url) === LOCAL_TRANSLATE_URL) {
      localCalls += 1;
      return new Response('Not Found', { status: 404 });
    }
    return new Response('Too Many Requests', { status: 429 });
  }, async () => {
    await assert.rejects(
      () => translateTexts(settings, ['Hello world'], { domain: 'text' }),
      (error) => {
        assert.equal(error.code, 'free_quota');
        assert.match(error.message, /本机翻译服务版本过旧/);
        assert.match(error.message, /local-stt\/start\.bat/);
        return true;
      },
    );
    // 404 会进入更长的冷却期，避免每次请求都先打一次必失败的旧本机服务
    await assert.rejects(() => translateTexts(settings, ['Second try'], { domain: 'text' }));
    assert.equal(localCalls, 1);
  }, { local: true });
});

test('transcribeAudio posts multipart audio to /audio/transcriptions with STT fallback config', async () => {
  const settings = normalizeSettings({
    engine: 'ai',
    baseUrl: 'https://api.deepseek.com/v1',
    apiKey: 'sk-deepseek',
    chatModel: 'deepseek-chat',
    sttBaseUrl: 'https://api.groq.com/openai/v1',
    sttApiKey: 'gsk-stt',
    sttModel: 'whisper-large-v3-turbo',
    sourceLang: 'en',
  });
  let seen = null;
  await withFetch(async (url, options) => {
    seen = { url, options };
    return jsonResponse({ text: '  Hello [Music] world  ' });
  }, async () => {
    const blob = new Blob([new Uint8Array(2048)], { type: 'audio/webm' });
    const text = await transcribeAudio(settings, blob, { filename: 'audio.webm' });
    assert.equal(text, 'Hello world');
  });
  assert.equal(seen.url, 'https://api.groq.com/openai/v1/audio/transcriptions');
  assert.equal(seen.options.headers.Authorization, 'Bearer gsk-stt');
  assert.equal(seen.options.headers['Content-Type'], undefined);
  const form = seen.options.body;
  assert.ok(form instanceof FormData);
  assert.equal(form.get('model'), 'whisper-large-v3-turbo');
  assert.equal(form.get('response_format'), 'json');
  assert.equal(form.get('language'), 'en');
  const file = form.get('file');
  assert.ok(file);
  assert.equal(file.name, 'audio.webm');
  assert.equal(file.size, 2048);
});

test('transcribeAudio requests auto language when source is auto and returns empty for noise', async () => {
  const settings = normalizeSettings({ engine: 'ai', baseUrl: 'https://api.example.com/v1', apiKey: 'k', chatModel: 'm' });
  let form;
  await withFetch(async (url, options) => {
    form = options.body;
    return jsonResponse({ text: '[BLANK_AUDIO]' });
  }, async () => {
    const text = await transcribeAudio(settings, new Blob(['x']));
    assert.equal(text, '');
  });
  assert.equal(form.get('language'), null);
  assert.equal(form.get('model'), 'whisper-1');
});

test('transcribeAudio without STT config fails with a helpful message before fetch', async () => {
  const settings = normalizeSettings({
    engine: 'ai',
    baseUrl: 'https://api.deepseek.com/v1',
    apiKey: 'k',
    sttModel: '',
  });
  let called = 0;
  await withFetch(async () => {
    called += 1;
    return jsonResponse({});
  }, async () => {
    await assert.rejects(() => transcribeAudio(settings, new Blob(['x'])), /语音识别尚未配置/);
  });
  assert.equal(called, 0);
});

test('abort signals reject with AbortError', async () => {
  const settings = normalizeSettings({ engine: 'ai', baseUrl: 'https://api.example.com/v1', apiKey: 'k', chatModel: 'm' });
  const controller = new AbortController();
  controller.abort();
  await withFetch(async () => jsonResponse({}), async () => {
    await assert.rejects(
      () => translateTexts(settings, ['Hello'], { signal: controller.signal }),
      (error) => isAbortError(error),
    );
  });
});

test('stream domain uses a chat-specific prompt guide and keeps texts in order', () => {
  const settings = normalizeSettings({ engine: 'ai', baseUrl: 'https://api.example.com/v1', apiKey: 'k', chatModel: 'm' });
  const messages = buildTranslationMessages(settings, ['LOL -100k', 'Aware'], { domain: 'stream' });
  assert.match(messages[0].content, /直播聊天/);
  assert.match(messages[0].content, /口语/);
  const payload = JSON.parse(messages[1].content.split('\n')[1]);
  assert.deepEqual(payload.texts, ['LOL -100k', 'Aware']);
});

test('free engine runs stream batches concurrently while preserving order', async () => {
  const settings = normalizeSettings({ engine: 'free', sourceLang: 'en', targetLang: 'zh-CN' });
  const texts = ['Alpha one', 'Beta two', 'Gamma three', 'Delta four', 'Epsilon five'];
  let inFlight = 0;
  let maxInFlight = 0;
  await withFetch(
    async (url) => {
      inFlight += 1;
      maxInFlight = Math.max(maxInFlight, inFlight);
      await new Promise((resolve) => setTimeout(resolve, 30));
      inFlight -= 1;
      const q = new URL(String(url)).searchParams.get('q') || '';
      return jsonResponse({ responseData: { translatedText: `译${q}` }, responseStatus: 200 });
    },
    async () => {
      const result = await translateTexts(settings, texts, { domain: 'stream', concurrency: 4 });
      assert.deepEqual(result, texts.map((text) => `译${text}`));
    },
  );
  assert.ok(maxInFlight >= 2, `expected concurrent free requests, max in flight was ${maxInFlight}`);
});

test('testConnection reports success and failure samples', async () => {
  const free = normalizeSettings({ engine: 'free', targetLang: 'zh-CN' });
  await withFetch(async () => jsonResponse({ responseData: { translatedText: '你好，很高兴认识你。' }, responseStatus: 200 }), async () => {
    const result = await testConnection(free);
    assert.equal(result.ok, true);
    assert.equal(result.sample, '你好，很高兴认识你。');
    assert.equal(result.model, 'MyMemory');
    assert.ok(result.ms >= 0);
  });
  const ai = normalizeSettings({ engine: 'ai', baseUrl: 'https://api.example.com/v1', apiKey: '', chatModel: 'm' });
  const failure = await testConnection(ai);
  assert.equal(failure.ok, false);
  assert.match(failure.error, /API Key/);
});
