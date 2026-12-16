import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { startServer } from './helpers/server.mjs';

const root = process.cwd();
const dist = path.resolve(root, 'dist');
const shotsDir = path.resolve(root, 'docs/screenshots');
fs.mkdirSync(shotsDir, { recursive: true });
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';

const results = [];
async function step(name, fn) {
  const started = Date.now();
  try {
    await fn();
    results.push({ name, ok: true });
    console.log(`PASS  ${name} (${Date.now() - started}ms)`);
  } catch (error) {
    results.push({ name, ok: false, error });
    console.log(`FAIL  ${name}: ${error && error.stack ? error.stack.split('\n').slice(0, 6).join('\n      ') : error}`);
  }
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const server = await startServer();
const profile = path.resolve(root, 'tests/tmp/profile-e2e');
fs.rmSync(profile, { recursive: true, force: true });

const ctx = await chromium.launchPersistentContext(profile, {
  headless: true,
  executablePath: EDGE,
  viewport: { width: 1280, height: 860 },
  args: [
    `--disable-extensions-except=${dist}`,
    `--load-extension=${dist}`,
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-features=msEdgeFirstRunExperience',
    '--autoplay-policy=no-user-gesture-required',
    '--window-size=1300,900',
  ],
});

let extId = '';
let sw = null;
let baseSettings = null;

function mockSettings(baseUrl) {
  return {
    engine: 'ai',
    baseUrl: `${baseUrl}/v1`,
    apiKey: 'test-key',
    chatModel: 'mock-chat',
    sttBaseUrl: '',
    sttApiKey: '',
    sttModel: 'whisper-1',
    sourceLang: 'auto',
    targetLang: 'zh-CN',
    selectionEnabled: true,
    bilingual: true,
    subtitleSize: 'md',
    subtitleTheme: 'cinema',
  };
}

async function saveSettings(settings) {
  await sw.evaluate(async (value) => {
    await chrome.storage.local.set({ settings: value });
  }, settings);
  await sleep(180);
}

async function getTabByUrl(part) {
  const tabs = await sw.evaluate(() => chrome.tabs.query({}));
  const tab = tabs.find((t) => t.url && t.url.includes(part));
  if (!tab) throw new Error(`tab not found for ${part}`);
  return tab;
}

async function logServer() {
  const res = await fetch(`${server.baseUrl}/__log`);
  return res.json();
}

/**
 * Test-only browser harnesses injected at document start (never shipped in dist/):
 *  - popup.html?tabId=..: makes the popup UI believe `tabId` is the active tab in the current
 *    window (Playwright opens the popup as a page instead of clicking the browser toolbar).
 *  - popup.html?...&mockLive=1: stubs GET_LIVE_STATE so the active live-session UI can be rendered
 *    for visual/layout assertions without a real capture session.
 *  - popup.html?...&noLocal=1 / mockLocal=1: stubs DETECT_LOCAL_STT so tests are deterministic
 *    regardless of whether a real local-stt companion happens to listen on 127.0.0.1:8765.
 *  - offscreen.html?pipeline-test=1: replaces getUserMedia with a synthetic oscillator stream so
 *    the real offscreen.js recording loop can be exercised end-to-end without tabCapture.
 */
async function injectHarness(context) {
  await context.addInitScript(() => {
    if (location.protocol !== 'chrome-extension:') return;

    if (location.pathname === '/popup.html') {
      const params = new URLSearchParams(location.search);
      const tabId = Number(params.get('tabId'));
      if (Number.isFinite(tabId) && tabId > 0) {
        const tabUrl = params.get('tabUrl') || '';
        const overrideQuery = (query, callback) => {
          const isActiveCurrent = query && query.active && (query.currentWindow || query.lastFocusedWindow);
          if (!isActiveCurrent) return undefined;
          const result = [{ id: tabId, url: tabUrl, title: 'E2E Target Tab', active: true, windowId: 1 }];
          if (typeof callback === 'function') {
            callback(result);
            return undefined;
          }
          return Promise.resolve(result);
        };
        try {
          Object.defineProperty(chrome.tabs, 'query', { value: overrideQuery, configurable: true });
        } catch {
          try {
            chrome.tabs.query = overrideQuery;
          } catch {
            // Ignore.
          }
        }

        const mockLive = params.get('mockLive') === '1';
        const mockDegraded = mockLive && params.get('mockDegraded') === '1';
        const noLocal = params.get('noLocal') === '1';
        const mockLocal = params.get('mockLocal') === '1';
        if (mockLive || noLocal || mockLocal) {
          const originalSend = chrome.runtime.sendMessage.bind(chrome.runtime);
          const localInfo = mockLocal
            ? {
                ok: true,
                engine: 'sensevoice',
                model: 'sensevoice',
                modelName: 'SenseVoiceSmall-int8',
                name: 'yimu-local-stt',
                version: '1.1.1',
                baseUrl: 'http://127.0.0.1:8765/v1',
                endpoint: 'http://127.0.0.1:8765/v1/audio/transcriptions',
                provider: 'cpu',
                translate: true,
                translateModel: 'nllb',
                translateModelName: 'NLLB-200-distilled-600M-int8',
              }
            : { ok: false, error: '未检测到本地语音识别服务' };
          const patchedSend = (message, callback) => {
            let response = null;
            if (message && message.type === 'GET_LIVE_STATE' && mockLive) {
              response = {
                ok: true,
                live: {
                  active: true,
                  tabId,
                  phase: 'listening',
                  count: 3,
                  error: '',
                  degraded: mockDegraded,
                  startedAt: Date.now() - 15000,
                },
              };
            } else if (message && message.type === 'DETECT_LOCAL_STT' && (noLocal || mockLocal)) {
              response = { ok: true, local: localInfo };
            }
            if (response) {
              if (typeof callback === 'function') {
                callback(response);
                return undefined;
              }
              return Promise.resolve(response);
            }
            return originalSend(message, callback);
          };
          try {
            Object.defineProperty(chrome.runtime, 'sendMessage', { value: patchedSend, configurable: true });
          } catch {
            try {
              chrome.runtime.sendMessage = patchedSend;
            } catch {
              // Ignore.
            }
          }
        }
      }
    }

    if (location.pathname === '/offscreen.html' && new URLSearchParams(location.search).get('pipeline-test') === '1') {
      window.__yimuSynthetic = { calls: [] };
      const fakeGetUserMedia = async (constraints) => {
        window.__yimuSynthetic.calls.push(constraints);
        const audioCtx = new AudioContext();
        if (audioCtx.state === 'suspended') await audioCtx.resume();
        const destination = audioCtx.createMediaStreamDestination();
        const gain = audioCtx.createGain();
        gain.gain.value = 0.3;
        const osc1 = audioCtx.createOscillator();
        osc1.type = 'sine';
        osc1.frequency.value = 220;
        const osc2 = audioCtx.createOscillator();
        osc2.type = 'triangle';
        osc2.frequency.value = 330;
        osc1.connect(gain);
        osc2.connect(gain);
        gain.connect(destination);
        osc1.start();
        osc2.start();
        window.__yimuSynthetic.ctx = audioCtx;
        return destination.stream;
      };
      try {
        Object.defineProperty(navigator.mediaDevices, 'getUserMedia', { value: fakeGetUserMedia, configurable: true });
      } catch {
        try {
          navigator.mediaDevices.getUserMedia = fakeGetUserMedia;
        } catch {
          // Ignore.
        }
      }
    }
  });
}

async function openPopup(tab, options = {}) {
  const popup = await ctx.newPage();
  await popup.setViewportSize({ width: 392, height: 596 });
  const extras = [];
  if (options.mockLive) extras.push('mockLive=1');
  if (options.degraded) extras.push('mockDegraded=1');
  // Keep every popup deterministic: local STT detection is stubbed off unless a test opts into it.
  if (options.mockLocal) extras.push('mockLocal=1');
  else extras.push('noLocal=1');
  const extra = `&${extras.join('&')}`;
  await popup.goto(
    `chrome-extension://${extId}/popup.html?tabId=${tab.id}&tabUrl=${encodeURIComponent(tab.url || '')}${extra}`,
  );
  await popup.waitForSelector('.view.is-active');
  await popup.waitForFunction(() => {
    const sub = document.getElementById('pageCardSub');
    return sub && !sub.textContent.includes('正在连接');
  });
  await sleep(350);
  return popup;
}

async function closePopup(popup) {
  try {
    await popup.close();
  } catch {
    // Ignore.
  }
}

async function overlayTexts(page) {
  return page.evaluate(() => {
    const root = document.getElementById('yimu-root');
    const shadow = root && root.shadowRoot;
    if (!shadow) return { caps: [], notices: [] };
    const dock = shadow.querySelector('.ym-dock');
    return {
      dockHidden: dock ? dock.classList.contains('is-empty') : null,
      theme: dock ? dock.dataset.theme : null,
      bilingual: dock ? dock.dataset.bilingual : null,
      size: dock ? dock.dataset.size : null,
      caps: Array.from(shadow.querySelectorAll('.ym-cap:not(.is-leaving)')).map((cap) => ({
        tr: (cap.querySelector('.ym-cap-tr') || {}).textContent || '',
        src: (cap.querySelector('.ym-cap-src') || {}).textContent || '',
        srcHidden: Boolean(cap.querySelector('.ym-cap-src') && cap.querySelector('.ym-cap-src').hidden),
        degraded: cap.classList.contains('is-degraded'),
        loading: cap.classList.contains('is-loading'),
        badge: (cap.querySelector('.ym-cap-badge') || {}).textContent || '',
      })),
      notices: Array.from(shadow.querySelectorAll('.ym-notice:not(.is-leaving)')).map((n) => ({
        text: (n.querySelector('.ym-notice-text') || {}).textContent || '',
        cls: n.className,
      })),
    };
  });
}

async function waitOverlayText(page, expected, timeout = 10000) {
  await page.waitForFunction(
    (needle) => {
      const root = document.getElementById('yimu-root');
      const shadow = root && root.shadowRoot;
      if (!shadow) return false;
      const dock = shadow.querySelector('.ym-dock');
      if (!dock || dock.classList.contains('is-empty')) return false;
      return Array.from(shadow.querySelectorAll('.ym-cap-tr')).some((el) => (el.textContent || '').includes(needle));
    },
    expected,
    { timeout },
  );
}

async function sendToContent(tabId, message) {
  return sw.evaluate(
    async ({ id, payload }) => {
      try {
        return await chrome.tabs.sendMessage(id, payload);
      } catch (error) {
        return { ok: false, error: error.message };
      }
    },
    { id: tabId, payload: message },
  );
}

async function waitForOverlayNotice(page, matcher, timeout = 4000) {
  const deadline = Date.now() + timeout;
  let last = null;
  while (Date.now() < deadline) {
    last = await overlayTexts(page);
    if (last.notices.some((n) => matcher.test(n.text))) return last;
    await sleep(120);
  }
  throw new Error(`notice ${matcher} not found; last notices: ${JSON.stringify(last && last.notices)}`);
}

async function waitForCaps(page, predicate, timeout = 5000) {
  const deadline = Date.now() + timeout;
  let last = null;
  while (Date.now() < deadline) {
    last = await overlayTexts(page);
    if (predicate(last.caps, last)) return last;
    await sleep(120);
  }
  throw new Error(`caption condition not met; caps: ${JSON.stringify(last && last.caps)}`);
}

try {
  sw = ctx.serviceWorkers()[0] || (await ctx.waitForEvent('serviceworker', { timeout: 15000 }));
  extId = new URL(sw.url()).host;
  console.log(`Extension ID: ${extId} · Mock server: ${server.baseUrl}`);
  await sleep(500);
  baseSettings = mockSettings(server.baseUrl);
  await saveSettings(baseSettings);
  await injectHarness(ctx);

  /* ================================================================ */
  /*  Popup text translation, page translation & selection            */
  /* ================================================================ */

  const articlePage = await ctx.newPage();
  await articlePage.goto(`${server.baseUrl}/article.html`);
  await articlePage.bringToFront();
  await sleep(300);
  const articleTab = await getTabByUrl('/article.html');
  let popup = await openPopup(articleTab);

  await step('popup opens for the active page with AI engine and page context', async () => {
    assert.equal(await popup.locator('#enginePillText').innerText(), 'AI 引擎');
    assert.equal((await popup.locator('#pageCardSub').innerText()).trim(), '一键译成简体中文');
    assert.match(await popup.locator('#selectionSub').innerText(), /选中文字/);
    assert.equal(await popup.locator('#pageToggle').isEnabled(), true);
    assert.equal(await popup.locator('#selectionToggle').getAttribute('aria-checked'), 'true');
    await popup.screenshot({ path: path.join(shotsDir, 'popup-text.png') });
  });

  await step('quick text translation returns an AI result with metadata and copy support', async () => {
    await popup.locator('#textInput').fill('Hello world');
    assert.equal(await popup.locator('#charCount').innerText(), '11 / 3000');
    assert.equal(await popup.locator('#clearText').isVisible(), true);
    assert.equal(await popup.locator('#translateBtn').isEnabled(), true);
    await popup.locator('#translateBtn').click();
    await popup.waitForFunction(() => document.getElementById('resultText')?.textContent.includes('你好，世界'), null, { timeout: 8000 });
    assert.equal(await popup.locator('#emptyResult').isHidden(), true);
    assert.equal(await popup.locator('#resultCard').isVisible(), true);
    assert.match(await popup.locator('#resultLang').innerText(), /简体中文/);
    assert.match(await popup.locator('#resultMeta').innerText(), /AI 大模型/);
    assert.match(await popup.locator('#resultMeta').innerText(), /mock-chat/);
    assert.equal(await popup.locator('#copyResultBtn').isEnabled(), true);
    assert.equal(await popup.locator('#speakResultBtn').isEnabled(), true);
    const log = await logServer();
    assert.ok(log.chatRequests.length >= 1);
    assert.equal(log.chatRequests[0].model, 'mock-chat');
    assert.equal(log.chatRequests[0].auth, 'test-k');
    assert.deepEqual(log.chatRequests[0].texts, ['Hello world']);
    await popup.screenshot({ path: path.join(shotsDir, 'popup-text-result.png') });
    await popup.locator('#copyResultBtn').click();
    await sleep(200);
    const title = await popup.locator('#copyResultBtn').getAttribute('title');
    assert.ok(['已复制', '复制失败'].includes(title), `unexpected copy title: ${title}`);
  });

  await step('clearing the input resets the text result', async () => {
    await popup.locator('#clearText').click();
    assert.equal(await popup.locator('#emptyResult').isVisible(), true);
    assert.equal(await popup.locator('#resultCard').isHidden(), true);
    assert.equal(await popup.locator('#charCount').innerText(), '0 / 3000');
    assert.equal(await popup.locator('#translateBtn').isDisabled(), true);
  });

  await step('selection translation toggle persists to extension storage', async () => {
    await popup.locator('#selectionToggle').click();
    await sleep(200);
    let stored = await popup.evaluate(() => chrome.storage.local.get('settings'));
    assert.equal(stored.settings.selectionEnabled, false);
    assert.equal(await popup.locator('#selectionToggle').getAttribute('aria-checked'), 'false');
    await popup.locator('#selectionToggle').click();
    await sleep(200);
    stored = await popup.evaluate(() => chrome.storage.local.get('settings'));
    assert.equal(stored.settings.selectionEnabled, true);
  });

  await step('whole-page translation translates paragraphs, attributes and dynamic nodes, skipping code/hidden/Chinese', async () => {
    const before = await logServer();
    await popup.locator('#pageToggle').click();
    await popup.waitForFunction(() => /已翻译\s+\d+\s+段/.test(document.getElementById('pageCardSub')?.textContent || ''), null, { timeout: 12000 });
    await articlePage.bringToFront();
    const snapshot = await articlePage.evaluate(() => ({
      h1: document.querySelector('main h1')?.textContent.trim(),
      paragraphs: Array.from(document.querySelectorAll('article p')).map((p) => p.textContent.trim()),
      quote: document.querySelector('article blockquote')?.textContent.trim(),
      placeholder: document.querySelector('.tools input')?.getAttribute('placeholder'),
      button: document.querySelector('.tools button')?.textContent.trim(),
      code: document.querySelector('article pre code')?.textContent,
      chinese: Array.from(document.querySelectorAll('article p')).find((p) => p.textContent.includes('这段中文'))?.textContent.trim(),
      hiddenText: document.querySelector('.hidden-note')?.textContent,
      hiddenDisplay: getComputedStyle(document.querySelector('.hidden-note')).display,
      listItems: Array.from(document.querySelectorAll('article li')).map((li) => li.textContent.trim()),
      nav: Array.from(document.querySelectorAll('.site-header nav a')).map((a) => a.textContent.trim()),
    }));
    assert.equal(snapshot.h1, '被理解的静默艺术');
    assert.equal(snapshot.paragraphs[0], '敏捷的棕色狐狸跳过了懒狗。');
    assert.equal(snapshot.quote, '每一帧，都看得懂。');
    assert.equal(snapshot.placeholder, '搜索文章');
    assert.equal(snapshot.button, '阅读更多');
    assert.match(snapshot.code, /const greeting = "Hello world"/);
    assert.equal(snapshot.chinese, '这段中文已经不需要翻译，应当保持原样。');
    assert.equal(snapshot.hiddenText, 'Hidden text should stay untouched.');
    assert.equal(snapshot.hiddenDisplay, 'none');
    assert.deepEqual(snapshot.listItems.slice(0, 3), ['第一项', '第二项', '第三项']);
    assert.deepEqual(snapshot.nav, ['专题', '科学', '文化', '关于', '订阅']);
    assert.equal(await articlePage.evaluate(() => document.querySelector('article p').textContent.includes('The quick brown fox')), false);

    const after = await logServer();
    const newRequests = after.chatRequests.slice(before.chatRequests.length);
    assert.ok(newRequests.length >= 1 && newRequests.length <= 12, `expected batched page requests, got ${newRequests.length}`);
    const pageTexts = newRequests.flatMap((request) => request.texts);
    assert.ok(pageTexts.length >= 18, `expected many page segments, got ${pageTexts.length}`);
    const avg = pageTexts.reduce((sum, text) => sum + text.length, 0) / pageTexts.length;
    assert.ok(avg > 12, `expected paragraph-level units, average length ${avg}`);

    await articlePage.evaluate(() => {
      const slot = document.getElementById('dynamic-slot');
      const p = document.createElement('p');
      p.id = 'dynamic-paragraph';
      p.textContent = 'A new paragraph loaded after the page finished rendering.';
      slot.append(p);
    });
    await articlePage.waitForFunction(
      () => document.getElementById('dynamic-paragraph')?.textContent.trim() === '页面渲染完成后新加载的一段文字。',
      null,
      { timeout: 8000 },
    );
    await popup.screenshot({ path: path.join(shotsDir, 'popup-page-progress.png') });
    await articlePage.screenshot({ path: path.join(shotsDir, 'article-translated.png') });
  });

  await step('restoring the page brings back original text, placeholders, links and dynamic nodes', async () => {
    await popup.locator('#pageToggle').click();
    await articlePage.waitForFunction(() => document.querySelector('main h1')?.textContent.trim() === 'The quiet art of being understood', null, { timeout: 6000 });
    await sleep(200);
    const restored = await articlePage.evaluate(() => ({
      p1: document.querySelector('article p')?.textContent.trim(),
      quote: document.querySelector('article blockquote')?.textContent.trim(),
      placeholder: document.querySelector('.tools input')?.getAttribute('placeholder'),
      button: document.querySelector('.tools button')?.textContent.trim(),
      dynamic: document.getElementById('dynamic-paragraph')?.textContent.trim(),
      list: Array.from(document.querySelectorAll('article li')).map((li) => li.textContent.trim()).slice(0, 3),
      h2: Array.from(document.querySelectorAll('article h2')).map((h) => h.textContent.trim()),
      link: document.querySelector('article p a')?.textContent,
    }));
    assert.equal(restored.p1, 'The quick brown fox jumps over the lazy dog.');
    assert.equal(restored.quote, 'Every frame, understood.');
    assert.equal(restored.placeholder, 'Search articles');
    assert.equal(restored.button, 'Read more');
    assert.equal(restored.dynamic, 'A new paragraph loaded after the page finished rendering.');
    assert.deepEqual(restored.list, ['First item', 'Second item', 'Third item']);
    assert.deepEqual(restored.h2, ['Why subtitles matter', 'Small details, big difference']);
    assert.equal(restored.link, 'idioms and cultural references');
    assert.equal((await popup.locator('#pageCardSub').innerText()).trim(), '一键译成简体中文');
  });

  await step('selection bubble opens a translation card with AI translation, viewport-safe placement, copy and Escape', async () => {
    await articlePage.bringToFront();
    const paragraph = articlePage.locator('article p').first();
    await paragraph.scrollIntoViewIfNeeded();
    const box = await paragraph.boundingBox();
    assert.ok(box && box.width > 200);
    await articlePage.mouse.move(box.x + 3, box.y + box.height / 2);
    await articlePage.mouse.down();
    await articlePage.mouse.move(box.x + box.width - 4, box.y + box.height / 2, { steps: 12 });
    await articlePage.mouse.up();
    await articlePage.locator('#yimu-root').locator('.ym-bubble').waitFor({ state: 'visible', timeout: 4000 });
    assert.match(await articlePage.evaluate(() => String(window.getSelection())), /quick brown fox/i);
    await articlePage.screenshot({ path: path.join(shotsDir, 'selection-bubble.png') });

    await articlePage.locator('#yimu-root').locator('.ym-bubble').click();
    await articlePage.locator('#yimu-root').locator('.ym-card').waitFor({ state: 'visible', timeout: 4000 });
    await articlePage.waitForFunction(
      () => document.getElementById('yimu-root')?.shadowRoot?.querySelector('.ym-result')?.textContent.includes('敏捷的棕色狐狸跳过了懒狗。'),
      null,
      { timeout: 8000 },
    );
    const card = await articlePage.evaluate(() => {
      const shadow = document.getElementById('yimu-root')?.shadowRoot;
      const cardEl = shadow?.querySelector('.ym-card');
      const r = cardEl.getBoundingClientRect();
      return {
        chip: shadow.querySelector('.ym-engine-chip')?.textContent,
        chipAi: shadow.querySelector('.ym-engine-chip')?.classList.contains('is-ai'),
        source: shadow.querySelector('.ym-source')?.textContent,
        result: shadow.querySelector('.ym-result')?.textContent,
        copyDisabled: shadow.querySelector('.ym-copy')?.disabled,
        rect: { left: r.left, top: r.top, right: r.right, bottom: r.bottom },
        viewport: { w: innerWidth, h: innerHeight },
      };
    });
    assert.equal(card.chip, 'AI 大模型');
    assert.equal(card.chipAi, true);
    assert.match(card.source, /quick brown fox/);
    assert.match(card.result, /敏捷的棕色狐狸跳过了懒狗。/);
    assert.equal(card.copyDisabled, false);
    assert.ok(card.rect.left >= 0 && card.rect.right <= card.viewport.w && card.rect.top >= 0 && card.rect.bottom <= card.viewport.h, 'card should stay inside the viewport');
    await articlePage.screenshot({ path: path.join(shotsDir, 'selection-card.png') });

    await articlePage.locator('#yimu-root').locator('.ym-copy').click();
    await sleep(250);
    const copyText = await articlePage.locator('#yimu-root').locator('.ym-copy .ym-btn-text').innerText();
    assert.ok(['已复制', '复制失败'].includes(copyText), `unexpected copy state: ${copyText}`);
    await articlePage.keyboard.press('Escape');
    await articlePage.locator('#yimu-root').locator('.ym-card').waitFor({ state: 'hidden', timeout: 2000 });

    // With selection translation disabled, selecting again must not show the bubble.
    await popup.bringToFront();
    await popup.locator('#selectionToggle').click();
    await sleep(300);
    await articlePage.bringToFront();
    const box2 = await paragraph.boundingBox();
    await articlePage.mouse.move(box2.x + 3, box2.y + box2.height / 2);
    await articlePage.mouse.down();
    await articlePage.mouse.move(box2.x + 180, box2.y + box2.height / 2, { steps: 8 });
    await articlePage.mouse.up();
    await sleep(450);
    assert.equal(await articlePage.locator('#yimu-root').locator('.ym-bubble').isVisible(), false);
    await popup.bringToFront();
    await popup.locator('#selectionToggle').click();
    await sleep(200);
  });

  await step('settings validates incomplete AI config, fills presets, tests the connection and saves', async () => {
    await popup.bringToFront();
    await popup.locator('.tab[data-view="settings"]').click();
    await sleep(350);
    assert.equal(await popup.locator('#aiPanel').isVisible(), true);
    assert.match(await popup.locator('#presetNote').innerText(), /接口/);
    assert.match(await popup.locator('#sttStatus').innerText(), /听译已就绪/);
    await popup.screenshot({ path: path.join(shotsDir, 'popup-settings-ai.png') });

    // A remote endpoint without an API key is rejected before saving (localhost is exempt by design).
    await popup.locator('#aiBaseUrl').fill('https://api.openai.com/v1');
    await popup.locator('#aiApiKey').fill('');
    await popup.locator('#saveBtn').click();
    await sleep(250);
    assert.match(await popup.locator('#testResult').innerText(), /配置不完整/);
    assert.match(await popup.locator('#testResult').innerText(), /API Key/);
    let stored = await popup.evaluate(() => chrome.storage.local.get('settings'));
    assert.equal(stored.settings.apiKey, 'test-key');
    assert.equal(stored.settings.baseUrl, `${server.baseUrl}/v1`);

    await popup.locator('.preset-chip[data-preset="deepseek"]').click();
    assert.equal(await popup.locator('#aiBaseUrl').inputValue(), 'https://api.deepseek.com/v1');
    assert.equal(await popup.locator('#aiChatModel').inputValue(), 'deepseek-chat');
    assert.equal(await popup.locator('#sttModel').inputValue(), '');
    assert.match(await popup.locator('#sttStatus').innerText(), /听译未配置/);

    await popup.locator('.preset-chip[data-preset="groq"]').click();
    assert.equal(await popup.locator('#aiBaseUrl').inputValue(), 'https://api.groq.com/openai/v1');
    assert.equal(await popup.locator('#sttModel').inputValue(), 'whisper-large-v3-turbo');

    await popup.locator('.preset-chip[data-preset="custom"]').click();
    assert.equal(await popup.locator('#aiBaseUrl').inputValue(), '');
    await popup.locator('#aiBaseUrl').fill(`${server.baseUrl}/v1`);
    await popup.locator('#aiApiKey').fill('test-key');
    await popup.locator('#aiChatModel').fill('mock-chat-2');
    await popup.locator('#sttModel').fill('whisper-1');
    await popup.locator('#aiKeyToggle').click();
    assert.equal(await popup.locator('#aiApiKey').getAttribute('type'), 'text');
    await popup.locator('#aiKeyToggle').click();
    assert.equal(await popup.locator('#aiApiKey').getAttribute('type'), 'password');

    await popup.locator('#testBtn').click();
    await popup.waitForFunction(() => /连接成功/.test(document.getElementById('testResult')?.textContent || ''), null, { timeout: 8000 });
    assert.match(await popup.locator('#testResult').innerText(), /示例译文/);
    assert.match(await popup.locator('#testResult').innerText(), /你好，很高兴认识你/);

    await popup.locator('#saveBtn').click();
    await popup.waitForFunction(() => /设置已保存/.test(document.getElementById('testResult')?.textContent || ''), null, { timeout: 4000 });
    stored = await popup.evaluate(() => chrome.storage.local.get('settings'));
    assert.equal(stored.settings.chatModel, 'mock-chat-2');
    assert.equal(stored.settings.baseUrl, `${server.baseUrl}/v1`);
    assert.equal(await popup.locator('#enginePillText').innerText(), 'AI 引擎');
    await popup.screenshot({ path: path.join(shotsDir, 'popup-settings-saved.png') });

    await popup.locator('#aiChatModel').fill('mock-chat');
    await popup.locator('#saveBtn').click();
    await sleep(300);
    baseSettings = { ...baseSettings, chatModel: 'mock-chat' };
    assert.equal((await popup.evaluate(() => chrome.storage.local.get('settings'))).settings.chatModel, 'mock-chat');
  });

  await closePopup(popup);
  popup = null;

  /* ================================================================ */
  /*  Live stream translation (chat / fast scrolling content)         */
  /* ================================================================ */

  await step('live stream translation covers Twitch chat in place, batches new messages, handles recycled rows and restores', async () => {
    const chatPage = await ctx.newPage();
    await chatPage.goto(`${server.baseUrl}/xqc`);
    await chatPage.bringToFront();
    await sleep(450);
    const chatTab = await getTabByUrl('/xqc');
    popup = await openPopup(chatTab);
    await popup.bringToFront();
    await sleep(250);
    assert.match(await popup.locator('#streamCardSub').innerText(), /直播聊天/);
    assert.equal(await popup.locator('#streamToggle').isEnabled(), true);

    const before = await logServer();
    await popup.locator('#streamToggle').click();
    await chatPage.waitForFunction(
      () => {
        const rows = Array.from(document.querySelectorAll('#chat-list .chat-line__message'));
        if (rows.length < 6) return false;
        return rows.slice(0, 6).every((row) => {
          const spans = Array.from(row.querySelectorAll('[data-a-target="chat-message-text"]'));
          return spans.length > 0 && spans.every((span) => /[\u4e00-\u9fff]/.test(span.textContent || ''));
        });
      },
      null,
      { timeout: 8000 },
    );

    const initial = await chatPage.evaluate(() => {
      const rows = Array.from(document.querySelectorAll('#chat-list .chat-line__message'));
      return {
        users: rows.map((row) => row.querySelector('.chat-author__display-name')?.textContent),
        messages: rows.map((row) =>
          Array.from(row.querySelectorAll('[data-a-target="chat-message-text"]')).map((span) => span.textContent),
        ),
        header: document.querySelector('.chat-header span')?.textContent,
        button: document.getElementById('ui-btn')?.textContent,
        footer: document.querySelector('.chat-footer div')?.textContent,
        placeholder: document.getElementById('chat-input')?.getAttribute('placeholder'),
        emote: rows[2]?.querySelector('.emote')?.getAttribute('aria-label'),
      };
    });
    assert.deepEqual(initial.users, ['alice_name', 'Swagger_420', 'wade_cwn', 'lepaadre', 'Swagger_420', 'srujands']);
    assert.deepEqual(initial.messages[0], ['你好聊天室，欢迎来到直播。']);
    assert.deepEqual(initial.messages[1], ['笑死 -10万']);
    assert.deepEqual(initial.messages[2], ['敏捷的棕色狐狸', ' 跳过了懒狗。']);
    assert.deepEqual(initial.messages[3], ['知道了']);
    assert.deepEqual(initial.messages[4], ['快把地板烧了，特工马奇']);
    assert.deepEqual(initial.messages[5], ['会好起来的']);
    assert.equal(initial.header, 'STREAM CHAT');
    assert.equal(initial.button, 'Send message');
    assert.equal(initial.footer, 'Only followers can chat');
    assert.equal(initial.placeholder, 'Send a message');
    assert.equal(initial.emote, 'Kappa');

    const afterInitial = await logServer();
    const initialRequests = afterInitial.chatRequests.slice(before.chatRequests.length);
    assert.ok(initialRequests.length >= 1 && initialRequests.length <= 3, `expected batched initial chat requests, got ${initialRequests.length}`);
    const initialTexts = initialRequests.flatMap((request) => request.texts);
    assert.ok(initialTexts.includes('Hello chat, welcome to the stream.'));
    assert.equal(initialTexts.includes('alice_name'), false, 'usernames must not be translated');
    assert.equal(initialTexts.includes('STREAM CHAT'), false, 'chat chrome must not be translated');
    assert.equal(initialTexts.includes('Send message'), false, 'buttons must not be translated');
    assert.ok(initialRequests.every((request) => /直播聊天/.test(request.system)), 'stream requests should carry the chat guide');

    // Burst of new messages: only a couple of upstream requests, and the newest message translates fast.
    const beforeBurst = await logServer();
    const burstStarted = Date.now();
    await chatPage.evaluate(() => window.__burstChat(18));
    await chatPage.waitForFunction(
      () => {
        const rows = document.querySelectorAll('#chat-list .chat-line__message');
        const last = rows[rows.length - 1];
        return rows.length >= 24 && (last?.querySelector('[data-a-target="chat-message-text"]')?.textContent || '').startsWith('译：Fast message 18:');
      },
      null,
      { timeout: 5000 },
    );
    const burstElapsed = Date.now() - burstStarted;
    assert.ok(burstElapsed < 5000, `burst translation took too long: ${burstElapsed}ms`);
    const afterBurst = await logServer();
    const burstRequests = afterBurst.chatRequests.slice(beforeBurst.chatRequests.length);
    const burstTexts = burstRequests.flatMap((request) => request.texts).filter((text) => text.startsWith('Fast message'));
    assert.ok(burstTexts.length >= 3, `expected visible burst messages to translate, got ${burstTexts.length}`);
    assert.ok(burstTexts.length / burstRequests.length >= 2.5, `expected micro-batching, got ${burstTexts.length} texts in ${burstRequests.length} requests`);

    // Scrolling back up lazily translates older messages that were off-screen when they arrived.
    await chatPage.evaluate(() => {
      document.getElementById('chat-list').scrollTop = 0;
    });
    await chatPage.waitForFunction(
      () => {
        const rows = Array.from(document.querySelectorAll('#chat-list .chat-line__message'));
        const target = rows.find((row) => (row.querySelector('[data-a-target="chat-message-text"]')?.textContent || '').includes('Fast message 1:'));
        return target && (target.querySelector('[data-a-target="chat-message-text"]')?.textContent || '').startsWith('译：Fast message 1:');
      },
      null,
      { timeout: 5000 },
    );

    // Virtualized rows are reused by chat clients: both textContent replacement and characterData edits retranslate.
    await chatPage.evaluate(() => window.__replaceRowText(0, 'A recycled chat line appears here.'));
    await chatPage.waitForFunction(
      () => document.querySelector('#chat-list .chat-line__message [data-a-target="chat-message-text"]')?.textContent === '这里出现了一条被复用的聊天消息。',
      null,
      { timeout: 5000 },
    );
    await chatPage.evaluate(() => window.__editRowText(1, 'Character data update on a live row.'));
    await chatPage.waitForFunction(
      () => {
        const span = document.querySelectorAll('#chat-list .chat-line__message')[1]?.querySelector('[data-a-target="chat-message-text"]');
        return span && span.textContent === '实时消息行发生了字符数据更新。';
      },
      null,
      { timeout: 5000 },
    );

    await popup.waitForFunction(() => /已译\s+\d+\s+条/.test(document.getElementById('streamCardSub')?.textContent || ''), null, { timeout: 4000 });
    await popup.bringToFront();
    await sleep(200);
    await popup.screenshot({ path: path.join(shotsDir, 'popup-stream-active.png') });
    await chatPage.bringToFront();
    await sleep(200);
    await chatPage.screenshot({ path: path.join(shotsDir, 'twitch-chat-live.png') });
    await popup.bringToFront();

    await popup.locator('#streamToggle').click();
    await popup.waitForFunction(() => /直播聊天、弹幕出现即译/.test(document.getElementById('streamCardSub')?.textContent || ''), null, { timeout: 5000 });
    const restored = await chatPage.evaluate(() => {
      const rows = Array.from(document.querySelectorAll('#chat-list .chat-line__message'));
      const pick = (index) => Array.from(rows[index].querySelectorAll('[data-a-target="chat-message-text"]')).map((span) => span.textContent);
      return {
        row0: pick(0),
        row1: pick(1),
        row2: pick(2),
        row3: pick(3),
        row4: pick(4),
        row5: pick(5),
      };
    });
    assert.deepEqual(restored.row0, ['A recycled chat line appears here.']);
    assert.deepEqual(restored.row1, ['Character data update on a live row.']);
    assert.deepEqual(restored.row2, ['The quick brown fox', ' jumps over the lazy dog.']);
    assert.deepEqual(restored.row3, ['Aware']);
    assert.deepEqual(restored.row4, ['FIRE THE FLOOR AGENTS Madge']);
    assert.deepEqual(restored.row5, ['It will improve']);

    await chatPage.evaluate(() => window.__pushChat('viewer_x', 'Live subtitles are working.'));
    await sleep(400);
    const afterStop = await chatPage.evaluate(() => {
      const rows = document.querySelectorAll('#chat-list .chat-line__message');
      return rows[rows.length - 1]?.querySelector('[data-a-target="chat-message-text"]')?.textContent;
    });
    assert.equal(afterStop, 'Live subtitles are working.');

    await closePopup(popup);
    popup = null;
    await chatPage.close();
  });

  await step('live stream translation works as a generic page follower and restores original text', async () => {
    const feedPage = await ctx.newPage();
    await feedPage.goto(`${server.baseUrl}/stream-feed.html`);
    await feedPage.bringToFront();
    await sleep(350);
    const feedTab = await getTabByUrl('/stream-feed.html');
    popup = await openPopup(feedTab);
    await popup.bringToFront();
    await popup.locator('#streamToggle').click();
    await feedPage.waitForFunction(() => document.getElementById('static-line')?.textContent === '你好，世界', null, { timeout: 6000 });

    await feedPage.evaluate(() => window.__addComment('Live subtitles are working.'));
    await feedPage.waitForFunction(
      () => Array.from(document.querySelectorAll('#feed .row')).some((row) => row.textContent === '实时字幕已经生效。'),
      null,
      { timeout: 6000 },
    );
    const feedState = await feedPage.evaluate(() => ({
      button: document.getElementById('postBtn')?.textContent,
      rows: Array.from(document.querySelectorAll('#feed .row')).map((row) => row.textContent),
    }));
    assert.equal(feedState.button, 'Post comment');
    assert.deepEqual(feedState.rows, ['你好，世界', '实时字幕已经生效。']);

    await popup.locator('#streamToggle').click();
    await feedPage.waitForFunction(() => document.getElementById('static-line')?.textContent === 'Hello world', null, { timeout: 4000 });
    await closePopup(popup);
    popup = null;
    await feedPage.close();
  });

  /* ================================================================ */
  /*  YouTube-style DOM captions                                      */
  /* ================================================================ */

  await step('YouTube-style DOM captions are read, translated, anchored inside the player, hidden natively and restored', async () => {
    const ytPage = await ctx.newPage();
    await ytPage.goto(`${server.baseUrl}/youtube-mock.html`);
    await ytPage.bringToFront();
    await sleep(800);
    const ytTab = await getTabByUrl('/youtube-mock.html');
    const start = await sendToContent(ytTab.id, { type: 'CAPTIONS_START' });
    assert.equal(start.ok, true, `captions start failed: ${JSON.stringify(start)}`);
    await ytPage.locator('.ytp-subtitles-button').click();
    await waitOverlayText(ytPage, '你好，世界', 6000);
    const opacity = await ytPage.evaluate(() => getComputedStyle(document.querySelector('.ytp-caption-window-container')).opacity);
    assert.equal(opacity, '0', 'native DOM captions should be hidden while our overlay is active');
    const first = await overlayTexts(ytPage);
    assert.equal(first.caps[0].tr, '你好，世界');
    assert.equal(first.caps[0].src, 'Hello world');

    // Windowed captions are anchored inside the video instead of at the viewport bottom.
    await sleep(500);
    const geo = await ytPage.evaluate(() => {
      const shadow = document.getElementById('yimu-root').shadowRoot;
      const d = shadow.querySelector('.ym-dock').getBoundingClientRect();
      const v = document.getElementById('fake-video').getBoundingClientRect();
      return { dock: { left: d.left, right: d.right, bottom: d.bottom }, video: { left: v.left, right: v.right, bottom: v.bottom } };
    });
    assert.ok(geo.dock.left >= geo.video.left - 2 && geo.dock.right <= geo.video.right + 2, 'dock should be horizontally inside the player');
    assert.ok(geo.dock.bottom <= geo.video.bottom - 8 && geo.dock.bottom >= geo.video.bottom - 130, 'dock should sit above the player bottom edge');
    await ytPage.screenshot({ path: path.join(shotsDir, 'dom-captions.png') });

    await ytPage.locator('#next-line').click();
    await waitOverlayText(ytPage, '每一帧，都看得懂。', 6000);
    const second = await overlayTexts(ytPage);
    assert.equal(second.caps[0].tr, '每一帧，都看得懂。');
    assert.equal(second.caps[0].src, 'Every frame, understood.');

    const stop = await sendToContent(ytTab.id, { type: 'CAPTIONS_STOP' });
    assert.equal(stop.ok, true);
    await sleep(300);
    const after = await ytPage.evaluate(() => ({
      opacity: getComputedStyle(document.querySelector('.ytp-caption-window-container')).opacity,
      styleTag: Boolean(document.getElementById('yimu-page-caption-style')),
    }));
    assert.equal(after.opacity, '1');
    assert.equal(after.styleTag, false);
    assert.equal((await overlayTexts(ytPage)).caps.length, 0);
    await ytPage.close();
  });

  /* ================================================================ */
  /*  Native HTML5 video captions, preferences and fullscreen         */
  /* ================================================================ */

  const videoPage = await ctx.newPage();
  await videoPage.goto(`${server.baseUrl}/video.html`);
  await videoPage.bringToFront();
  await sleep(500);
  const videoTab = await getTabByUrl('/video.html');
  popup = await openPopup(videoTab);

  await step('video popup starts native subtitle translation for the detected video', async () => {
    await popup.locator('.tab[data-view="video"]').click();
    await sleep(350);
    assert.equal(await popup.locator('.mode-card[data-mode="captions"]').getAttribute('aria-checked'), 'true');
    assert.equal((await popup.locator('#captionBtnText').innerText()).trim(), '开启实时字幕');
    assert.equal(await popup.locator('#captionBtn').isEnabled(), true);
    await popup.screenshot({ path: path.join(shotsDir, 'popup-video.png') });
    await popup.locator('#captionBtn').click();
    await popup.waitForFunction(() => document.getElementById('captionBtnText')?.textContent.trim() === '停止实时字幕', null, { timeout: 8000 });
    assert.equal(await popup.locator('#sessionBar').isVisible(), true);
    assert.match(await popup.locator('#sessionTitle').innerText(), /字幕翻译进行中/);
  });

  await step('overlay translates VTT cues in real time, shows bilingual source, hides native track and anchors to the video', async () => {
    await videoPage.bringToFront();
    await videoPage.evaluate(async () => {
      const video = document.getElementById('demo-video');
      video.currentTime = 0.2;
      await video.play();
    });
    await waitOverlayText(videoPage, '你好，世界', 7000);
    let overlay = await overlayTexts(videoPage);
    assert.equal(overlay.caps[0].src, 'Hello world');
    assert.equal(overlay.caps[0].tr, '你好，世界');
    assert.equal(await videoPage.evaluate(() => document.getElementById('demo-video').textTracks[0].mode), 'hidden');

    await sleep(500);
    const geo = await videoPage.evaluate(() => {
      const shadow = document.getElementById('yimu-root').shadowRoot;
      const dock = shadow.querySelector('.ym-dock').getBoundingClientRect();
      const video = document.getElementById('demo-video').getBoundingClientRect();
      return {
        dock: { left: dock.left, right: dock.right, bottom: dock.bottom },
        video: { left: video.left, right: video.right, bottom: video.bottom },
      };
    });
    assert.ok(geo.dock.left >= geo.video.left - 2 && geo.dock.right <= geo.video.right + 2, 'windowed captions must stay inside the video width');
    assert.ok(geo.dock.bottom <= geo.video.bottom - 8 && geo.dock.bottom >= geo.video.bottom - 130, 'windowed captions must sit inside the bottom of the video');

    await videoPage.waitForFunction(() => document.getElementById('demo-video').currentTime > 3.6, null, { timeout: 7000 });
    await waitOverlayText(videoPage, '每一帧，都看得懂。', 7000);
    overlay = await overlayTexts(videoPage);
    assert.equal(overlay.caps[0].src, 'Every frame, understood.');
    await popup.bringToFront();
    await popup.waitForFunction(() => /已翻译\s+[1-9]\d*\s+条字幕/.test(document.getElementById('sessionDesc')?.textContent || ''), null, { timeout: 5000 });
    await videoPage.bringToFront();
    await sleep(250);
    await videoPage.screenshot({ path: path.join(shotsDir, 'video-captions.png') });
    await popup.bringToFront();
    await sleep(200);
    await popup.screenshot({ path: path.join(shotsDir, 'popup-video-active.png') });
  });

  await step('subtitle preferences (bilingual, size, theme) update the live overlay immediately', async () => {
    await popup.locator('#prefBilingual').click();
    await videoPage.waitForFunction(
      () => document.getElementById('yimu-root')?.shadowRoot?.querySelector('.ym-dock')?.dataset.bilingual === 'false',
      null,
      { timeout: 3000 },
    );
    const display = await videoPage.evaluate(() => getComputedStyle(document.getElementById('yimu-root').shadowRoot.querySelector('.ym-cap-src')).display);
    assert.equal(display, 'none');
    await popup.locator('#sizeSeg button[data-size="lg"]').click();
    await popup.locator('#themeSeg button[data-theme="paper"]').click();
    await videoPage.waitForFunction(() => {
      const dock = document.getElementById('yimu-root')?.shadowRoot?.querySelector('.ym-dock');
      return dock?.dataset.size === 'lg' && dock?.dataset.theme === 'paper';
    }, null, { timeout: 3000 });
    await sleep(300);
    await videoPage.screenshot({ path: path.join(shotsDir, 'video-captions-paper-lg.png') });
    const stored = await popup.evaluate(() => chrome.storage.local.get('settings'));
    assert.equal(stored.settings.bilingual, false);
    assert.equal(stored.settings.subtitleSize, 'lg');
    assert.equal(stored.settings.subtitleTheme, 'paper');
    await popup.locator('#prefBilingual').click();
    await popup.locator('#sizeSeg button[data-size="md"]').click();
    await popup.locator('#themeSeg button[data-theme="cinema"]').click();
    await sleep(250);
  });

  await step('overlay follows container fullscreen and native video fullscreen (top-layer popover)', async () => {
    await videoPage.bringToFront();
    await videoPage.locator('#fs-shell').click();
    await videoPage.waitForFunction(() => document.fullscreenElement && document.fullscreenElement.id === 'player-shell', null, { timeout: 3000 });
    await sleep(400);
    const inShell = await videoPage.evaluate(() => {
      const root = document.getElementById('yimu-root');
      const shadow = root?.shadowRoot;
      const cap = shadow?.querySelector('.ym-cap');
      const dock = shadow?.querySelector('.ym-dock');
      return {
        fsId: document.fullscreenElement?.id,
        parentId: root?.parentElement?.id,
        anchorCleared: Boolean(dock) && !dock.style.getPropertyValue('--ym-anchor-left') && !dock.style.getPropertyValue('--ym-anchor-bottom'),
        capVisible: Boolean(cap && cap.getBoundingClientRect().width > 0 && cap.textContent.trim().length > 0),
      };
    });
    assert.equal(inShell.fsId, 'player-shell');
    assert.equal(inShell.parentId, 'player-shell');
    assert.equal(inShell.anchorCleared, true);
    assert.equal(inShell.capVisible, true);
    await videoPage.screenshot({ path: path.join(shotsDir, 'video-fullscreen-container.png') });
    await videoPage.evaluate(() => document.exitFullscreen());
    await videoPage.waitForFunction(() => !document.fullscreenElement, null, { timeout: 3000 });
    await sleep(300);
    assert.equal(await videoPage.evaluate(() => document.getElementById('yimu-root')?.parentElement === document.documentElement), true);

    await videoPage.locator('#fs-video').click();
    await videoPage.waitForFunction(() => document.fullscreenElement && document.fullscreenElement.id === 'demo-video', null, { timeout: 3000 });
    await sleep(400);
    const inVideoFs = await videoPage.evaluate(() => {
      const root = document.getElementById('yimu-root');
      const cap = root?.shadowRoot?.querySelector('.ym-cap');
      let popoverOpen = false;
      try {
        popoverOpen = root.matches(':popover-open');
      } catch {
        popoverOpen = false;
      }
      return {
        fsTag: document.fullscreenElement?.tagName,
        popoverAttr: root.hasAttribute('popover'),
        popoverOpen,
        capVisible: Boolean(cap && cap.getBoundingClientRect().width > 0),
      };
    });
    assert.equal(inVideoFs.fsTag, 'VIDEO');
    assert.equal(inVideoFs.popoverOpen, true);
    assert.equal(inVideoFs.capVisible, true);
    await videoPage.screenshot({ path: path.join(shotsDir, 'video-fullscreen-element.png') });
    await videoPage.evaluate(() => document.exitFullscreen());
    await videoPage.waitForFunction(() => !document.fullscreenElement, null, { timeout: 3000 });
    await sleep(300);
    const afterFs = await videoPage.evaluate(() => {
      const root = document.getElementById('yimu-root');
      return { popoverAttr: root.hasAttribute('popover'), parentIsDoc: root.parentElement === document.documentElement };
    });
    assert.equal(afterFs.popoverAttr, false);
    assert.equal(afterFs.parentIsDoc, true);
  });

  await step('stopping captions removes the overlay and restores the native subtitle track', async () => {
    await popup.bringToFront();
    await popup.locator('#captionBtn').click();
    await popup.waitForFunction(() => document.getElementById('captionBtnText')?.textContent.trim() === '开启实时字幕', null, { timeout: 6000 });
    await sleep(450);
    const after = await videoPage.evaluate(() => ({
      trackMode: document.getElementById('demo-video').textTracks[0].mode,
      capCount: document.getElementById('yimu-root').shadowRoot.querySelectorAll('.ym-cap').length,
    }));
    assert.notEqual(after.trackMode, 'hidden', 'native track should be restored after stopping');
    assert.ok(['showing', 'disabled'].includes(after.trackMode));
    await videoPage.waitForFunction(() => document.getElementById('yimu-root')?.shadowRoot?.querySelector('.ym-dock')?.classList.contains('is-empty'), null, { timeout: 3000 });
    await closePopup(popup);
    popup = null;
  });

  await step('caption mode on a muted preview video explains the likely cause and points to AI live', async () => {
    const previewPage = await ctx.newPage();
    await previewPage.goto(`${server.baseUrl}/preview-mock.html`);
    await sleep(900);
    const previewTab = await getTabByUrl('preview-mock.html');
    popup = await openPopup(previewTab);
    await popup.bringToFront();
    await popup.locator('.tab[data-view="video"]').click();
    await sleep(350);
    await popup.locator('.mode-card[data-mode="captions"]').click();
    await sleep(200);
    await popup.locator('#captionBtn').click();
    await popup.waitForFunction(() => document.getElementById('captionBtnText')?.textContent.trim() === '停止实时字幕', null, { timeout: 6000 });
    await previewPage.waitForFunction(
      () => {
        const shadow = document.getElementById('yimu-root')?.shadowRoot;
        return Array.from(shadow?.querySelectorAll('.ym-notice:not(.is-leaving)') || []).some((n) =>
          /暂停或静音状态/.test(n.textContent || ''),
        );
      },
      null,
      { timeout: 9000 },
    );
    const notice = await previewPage.evaluate(() => {
      const shadow = document.getElementById('yimu-root').shadowRoot;
      const node = Array.from(shadow.querySelectorAll('.ym-notice:not(.is-leaving)')).find((n) =>
        /暂停或静音状态/.test(n.textContent || ''),
      );
      return node ? { text: (node.querySelector('.ym-notice-text') || node).textContent || '', cls: node.className } : null;
    });
    assert.ok(notice && /is-warn/.test(notice.cls), `expected warning notice, got ${JSON.stringify(notice)}`);
    assert.match(notice.text, /打开正在播放的视频页面/);
    assert.match(notice.text, /AI 听译/);
    await popup.waitForFunction(
      () => /静音\/暂停的预览视频/.test(document.getElementById('sessionDesc')?.textContent || ''),
      null,
      { timeout: 4000 },
    );
    assert.match(await popup.locator('#sessionBar').getAttribute('class'), /is-warn/);
    await previewPage.bringToFront();
    await sleep(250);
    await previewPage.screenshot({ path: path.join(shotsDir, 'preview-no-captions.png') });
    await popup.bringToFront();
    await sleep(200);
    await popup.screenshot({ path: path.join(shotsDir, 'popup-preview-hint.png') });
    await popup.locator('#captionBtn').click();
    await popup.waitForFunction(() => document.getElementById('captionBtnText')?.textContent.trim() === '开启实时字幕', null, { timeout: 6000 });
    await previewPage.waitForFunction(
      () => document.getElementById('yimu-root')?.shadowRoot?.querySelector('.ym-dock')?.classList.contains('is-empty'),
      null,
      { timeout: 3000 },
    );
    await closePopup(popup);
    popup = null;
    await previewPage.close();
  });

  /* ================================================================ */
  /*  Live subtitles: offscreen audio pipeline + content UI           */
  /* ================================================================ */

  await step('offscreen pipeline records synthetic audio, calls STT + translation per segment and emits live subtitles', async () => {
    const before = await logServer();
    const watcher = await ctx.newPage();
    await watcher.goto(`chrome-extension://${extId}/offscreen.html?watcher=1`);
    await watcher.evaluate(() => {
      window.__events = [];
      chrome.runtime.onMessage.addListener((message) => {
        if (message && ['OFFSCREEN_STATUS', 'OFFSCREEN_SUBTITLE', 'OFFSCREEN_STOPPED'].includes(message.type)) {
          window.__events.push({
            type: message.type,
            tabId: message.tabId,
            phase: message.phase,
            count: message.count,
            error: message.error || '',
            seq: message.seq,
            original: message.original,
            translation: message.translation,
            degraded: Boolean(message.degraded),
          });
        }
      });
    });

    const pipeline = await ctx.newPage();
    await pipeline.goto(`chrome-extension://${extId}/offscreen.html?pipeline-test=1`);
    await pipeline.waitForLoadState('domcontentloaded');
    await sleep(250);

    const startRes = await watcher.evaluate(async (settings) => {
      try {
        return await chrome.runtime.sendMessage({
          target: 'offscreen',
          type: 'OFFSCREEN_START',
          tabId: 987654321,
          streamId: 'synthetic-stream-id',
          settings,
        });
      } catch (error) {
        return { ok: false, error: String((error && error.message) || error) };
      }
    }, baseSettings);
    assert.equal(startRes.ok, true, `pipeline start failed: ${JSON.stringify(startRes)}`);

    let events = [];
    let subs = [];
    const deadline = Date.now() + 26000;
    while (Date.now() < deadline) {
      events = await watcher.evaluate(() => window.__events || []);
      subs = events.filter((e) => e.type === 'OFFSCREEN_SUBTITLE');
      if (subs.length >= 2) break;
      await sleep(300);
    }
    assert.ok(subs.length >= 2, `expected >=2 live subtitles from repeated recording segments, got ${JSON.stringify(events)}`);
    assert.deepEqual(
      subs.slice(0, 2).map((s) => [s.original, s.translation]),
      [
        ['Hello world', '你好，世界'],
        ['Every frame, understood.', '每一帧，都看得懂。'],
      ],
    );
    assert.ok(events.some((e) => e.type === 'OFFSCREEN_STATUS' && e.phase === 'processing'));
    assert.ok(events.some((e) => e.type === 'OFFSCREEN_STATUS' && e.phase === 'listening' && !e.error));
    assert.equal(events.some((e) => e.type === 'OFFSCREEN_STOPPED'), false);

    const calls = await pipeline.evaluate(() => window.__yimuSynthetic.calls);
    assert.ok(calls.length >= 1);
    assert.equal(calls[0].audio.mandatory.chromeMediaSource, 'tab');
    assert.equal(calls[0].audio.mandatory.chromeMediaSourceId, 'synthetic-stream-id');
    assert.equal(calls[0].video, false);

    const after = await logServer();
    const stt = after.sttRequests.slice(before.sttRequests.length);
    const chats = after.chatRequests.slice(before.chatRequests.length);
    assert.ok(stt.length >= 2, `expected >=2 STT requests, got ${stt.length}`);
    for (const request of stt.slice(0, 2)) {
      assert.ok(request.bytes > 1200, `expected real recorded audio bytes, got ${request.bytes}`);
      assert.equal(request.model, 'whisper-1');
      assert.equal(request.responseFormat, 'json');
      assert.equal(request.hasAuth, true);
    }
    const liveTexts = chats.flatMap((c) => c.texts);
    assert.deepEqual(liveTexts.slice(0, 2), ['Hello world', 'Every frame, understood.']);
    assert.equal(chats[0].model, 'mock-chat');
    assert.match(chats[0].system, /实时语音/);

    const stopRes = await watcher.evaluate(async () => {
      try {
        return await chrome.runtime.sendMessage({ target: 'offscreen', type: 'OFFSCREEN_STOP' });
      } catch (error) {
        return { ok: false, error: String((error && error.message) || error) };
      }
    });
    assert.equal(stopRes.ok, true);
    await sleep(700);
    const frozen = (await watcher.evaluate(() => window.__events || [])).length;
    await sleep(900);
    assert.equal((await watcher.evaluate(() => window.__events || [])).length, frozen, 'no events should arrive after stop');
    await pipeline.close();
    await watcher.close();
  });

  await step('offscreen pipeline keeps listening and emits degraded original captions when translation fails', async () => {
    await fetch(`${server.baseUrl}/__reset`, { method: 'POST' }).catch(() => undefined);
    await fetch(`${server.baseUrl}/__config`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chatFailStatus: 429 }),
    });
    let watcher = null;
    let pipeline = null;
    try {
      const before = await logServer();
      watcher = await ctx.newPage();
      await watcher.goto(`chrome-extension://${extId}/offscreen.html?watcher=degraded`);
      await watcher.evaluate(() => {
        window.__events = [];
        chrome.runtime.onMessage.addListener((message) => {
          if (message && ['OFFSCREEN_STATUS', 'OFFSCREEN_SUBTITLE', 'OFFSCREEN_STOPPED'].includes(message.type)) {
            window.__events.push({
              type: message.type,
              phase: message.phase,
              count: message.count,
              error: message.error || '',
              original: message.original,
              translation: message.translation,
              degraded: Boolean(message.degraded),
            });
          }
        });
      });

      pipeline = await ctx.newPage();
      await pipeline.goto(`chrome-extension://${extId}/offscreen.html?pipeline-test=1`);
      await pipeline.waitForLoadState('domcontentloaded');
      await sleep(250);

      const startRes = await watcher.evaluate(async (settings) => {
        try {
          return await chrome.runtime.sendMessage({
            target: 'offscreen',
            type: 'OFFSCREEN_START',
            tabId: 987654322,
            streamId: 'synthetic-stream-degraded',
            settings,
          });
        } catch (error) {
          return { ok: false, error: String((error && error.message) || error) };
        }
      }, baseSettings);
      assert.equal(startRes.ok, true, `pipeline start failed: ${JSON.stringify(startRes)}`);

      let events = [];
      let subs = [];
      const deadline = Date.now() + 28000;
      while (Date.now() < deadline) {
        events = await watcher.evaluate(() => window.__events || []);
        subs = events.filter((e) => e.type === 'OFFSCREEN_SUBTITLE');
        if (subs.length >= 2) break;
        await sleep(300);
      }
      assert.ok(subs.length >= 2, `expected >=2 degraded subtitles while translation fails, got ${JSON.stringify(events)}`);
      assert.deepEqual(subs.slice(0, 2).map((s) => s.original), ['Hello world', 'Every frame, understood.']);
      for (const sub of subs.slice(0, 2)) {
        assert.equal(sub.degraded, true, 'translation failure should emit a degraded caption');
        assert.equal(sub.translation, sub.original, 'degraded caption should show the original transcript');
      }
      assert.equal(events.some((e) => e.type === 'OFFSCREEN_STOPPED'), false, 'non-fatal translation failures must not stop listening');
      assert.ok(
        events.some((e) => e.type === 'OFFSCREEN_STATUS' && e.phase === 'listening' && !e.error),
        'session should return to listening after a failed translation',
      );
      const after = await logServer();
      const chats = after.chatRequests.slice(before.chatRequests.length);
      assert.ok(chats.length >= 2, `expected >=2 failed translation attempts, got ${chats.length}`);
      assert.ok(after.sttRequests.length - before.sttRequests.length >= 2, 'STT should keep running while translation fails');
    } finally {
      if (watcher) {
        await watcher
          .evaluate(async () => {
            try {
              await chrome.runtime.sendMessage({ target: 'offscreen', type: 'OFFSCREEN_STOP' });
            } catch {
              // Ignore.
            }
          })
          .catch(() => undefined);
        await sleep(300);
      }
      await fetch(`${server.baseUrl}/__config`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chatFailStatus: 0 }),
      }).catch(() => undefined);
      if (pipeline) await pipeline.close().catch(() => undefined);
      if (watcher) await watcher.close().catch(() => undefined);
    }
  });

  await step('content live overlay shows notices, rolling bilingual live captions anchored to the video, degraded fallback and errors', async () => {
    await videoPage.bringToFront();
    await videoPage.evaluate(() => {
      const video = document.getElementById('demo-video');
      video.pause();
      video.currentTime = 7.2;
      window.scrollTo(0, 0);
    });
    await sleep(250);

    let res = await sendToContent(videoTab.id, { type: 'LIVE_PREPARE' });
    assert.equal(res.ok, true);
    let overlay = await waitForOverlayNotice(videoPage, /正在开启 AI 听译/);
    assert.equal(overlay.caps.length, 0);
    assert.equal(await videoPage.evaluate(() => document.getElementById('demo-video').textTracks[0].mode), 'hidden', 'native CC should be hidden while AI listening is active');

    await sendToContent(videoTab.id, { type: 'LIVE_STATUS', phase: 'processing', error: '' });
    overlay = await waitForOverlayNotice(videoPage, /正在识别语音/);

    await sendToContent(videoTab.id, { type: 'LIVE_SUBTITLE', seq: 1, original: 'Hello world', translation: '你好，世界', degraded: false });
    await waitOverlayText(videoPage, '你好，世界', 4000);
    overlay = await overlayTexts(videoPage);
    assert.equal(overlay.notices.length, 0);
    assert.equal(overlay.caps.length, 1);
    assert.equal(overlay.caps[0].src, 'Hello world');

    await sleep(450);
    const geo = await videoPage.evaluate(() => {
      const shadow = document.getElementById('yimu-root').shadowRoot;
      const dock = shadow.querySelector('.ym-dock').getBoundingClientRect();
      const video = document.getElementById('demo-video').getBoundingClientRect();
      return { dock: { left: dock.left, right: dock.right, top: dock.top, bottom: dock.bottom }, video: { left: video.left, right: video.right, top: video.top, bottom: video.bottom } };
    });
    assert.ok(geo.dock.left >= geo.video.left - 2 && geo.dock.right <= geo.video.right + 2, 'live dock should be inside the video horizontally');
    assert.ok(geo.dock.bottom <= geo.video.bottom - 8 && geo.dock.bottom >= geo.video.bottom - 140, 'live dock should sit above the video bottom edge');

    await sendToContent(videoTab.id, { type: 'LIVE_SUBTITLE', seq: 2, original: 'Every frame, understood.', translation: '每一帧，都看得懂。', degraded: false });
    await sendToContent(videoTab.id, { type: 'LIVE_SUBTITLE', seq: 3, original: 'This is a live subtitle test.', translation: '这是一次实时字幕测试。', degraded: false });
    overlay = await waitForCaps(videoPage, (caps) => caps.length === 2 && caps.some((c) => c.tr.includes('这是一次实时字幕测试')));
    assert.deepEqual(overlay.caps.map((c) => c.tr), ['每一帧，都看得懂。', '这是一次实时字幕测试。'], 'only the two newest live captions stay on screen');
    assert.deepEqual(overlay.caps.map((c) => c.src), ['Every frame, understood.', 'This is a live subtitle test.']);
    await sleep(250);
    await videoPage.screenshot({ path: path.join(shotsDir, 'video-live-subtitles.png') });

    await sendToContent(videoTab.id, { type: 'LIVE_SUBTITLE', seq: 4, original: 'Raw fallback line.', translation: 'Raw fallback line.', degraded: true });
    overlay = await waitForCaps(videoPage, (caps) => caps.some((c) => c.degraded), 4000);
    assert.equal(overlay.caps.length, 2);
    assert.match(overlay.caps.find((c) => c.degraded).badge, /翻译暂不可用/);
    overlay = await waitForOverlayNotice(videoPage, /翻译服务暂时不可用，字幕暂时显示原文/);
    const degradedNotice = overlay.notices.find((n) => /翻译服务暂时不可用，字幕暂时显示原文/.test(n.text));
    assert.ok(degradedNotice, `expected degraded translation notice, got ${JSON.stringify(overlay.notices)}`);
    assert.match(degradedNotice.cls, /is-warn/);
    await sleep(350);
    await videoPage.screenshot({ path: path.join(shotsDir, 'video-live-degraded.png') });

    res = await sendToContent(videoTab.id, { type: 'LIVE_STOPPED', reason: 'user', error: '' });
    assert.equal(res.ok, true);
    await videoPage.waitForFunction(() => document.getElementById('yimu-root')?.shadowRoot?.querySelector('.ym-dock')?.classList.contains('is-empty'), null, { timeout: 3000 });
    overlay = await overlayTexts(videoPage);
    assert.equal(overlay.caps.length, 0);
    assert.equal(overlay.notices.length, 0);
    assert.equal(await videoPage.evaluate(() => document.getElementById('demo-video').textTracks[0].mode), 'showing', 'native CC should come back after AI listening stops');

    await sendToContent(videoTab.id, { type: 'LIVE_PREPARE' });
    await sendToContent(videoTab.id, { type: 'LIVE_STOPPED', reason: 'error', error: '语音识别失败：API Key 无效或已过期（401）' });
    overlay = await waitForOverlayNotice(videoPage, /听译已停止：语音识别失败/);
    assert.ok(overlay.notices[0].cls.includes('is-error'));
    assert.equal(overlay.caps.length, 0);
    await sendToContent(videoTab.id, { type: 'LIVE_PREPARE' });
    await waitForOverlayNotice(videoPage, /正在开启 AI 听译/);
    await sendToContent(videoTab.id, { type: 'LIVE_STOPPED', reason: 'user', error: '' });
    await sleep(350);
    assert.equal((await overlayTexts(videoPage)).notices.length, 0);
  });

  await step('popup renders the active live session state (tab dot, stop button, stats bar)', async () => {
    popup = await openPopup(videoTab, { mockLive: true });
    await popup.bringToFront();
    await popup.locator('.tab[data-view="video"]').click();
    await sleep(450);
    await popup.bringToFront();
    await sleep(300);
    assert.equal((await popup.locator('#captionBtnText').innerText()).trim(), '停止 AI 听译');
    assert.equal(await popup.locator('#captionBtn').isEnabled(), true);
    assert.equal(await popup.locator('#sessionBar').isVisible(), true);
    await popup.waitForFunction(() => /实时听译中 · 已生成 3 条/.test(document.getElementById('sessionTitle')?.textContent || ''), null, { timeout: 4000 });
    assert.match(await popup.locator('#sessionDesc').innerText(), /可切到其他页签/);
    assert.equal(await popup.locator('#tabLiveDot').isVisible(), true);
    assert.equal(await popup.locator('.mode-card[data-mode="live"]').isDisabled(), true);
    await popup.screenshot({ path: path.join(shotsDir, 'popup-video-live.png') });
    await closePopup(popup);
    popup = null;
  });

  await step('popup warns when live translation is degraded to original text', async () => {
    popup = await openPopup(videoTab, { mockLive: true, degraded: true });
    await popup.bringToFront();
    await popup.locator('.tab[data-view="video"]').click();
    await sleep(450);
    await popup.bringToFront();
    await sleep(300);
    await popup.waitForFunction(
      () => /实时听译中 · 已生成 3 条/.test(document.getElementById('sessionTitle')?.textContent || ''),
      null,
      { timeout: 4000 },
    );
    await popup.waitForFunction(
      () => /翻译服务暂时不可用，正在显示原文/.test(document.getElementById('sessionDesc')?.textContent || ''),
      null,
      { timeout: 4000 },
    );
    assert.match(await popup.locator('#sessionBar').getAttribute('class'), /is-warn/);
    assert.equal((await popup.locator('#captionBtnText').innerText()).trim(), '停止 AI 听译');
    await popup.screenshot({ path: path.join(shotsDir, 'popup-video-live-degraded.png') });
    await closePopup(popup);
    popup = null;
  });

  await step('STT unconfigured shows setup banner, disables live button and scrolls settings to STT section', async () => {
    const deepseek = {
      ...baseSettings,
      baseUrl: 'https://api.deepseek.com/v1',
      apiKey: 'sk-deepseek',
      chatModel: 'deepseek-chat',
      sttBaseUrl: '',
      sttApiKey: '',
      sttModel: '',
    };
    await saveSettings(deepseek);
    popup = await openPopup(videoTab, { noLocal: true });
    await popup.bringToFront();
    await popup.locator('.tab[data-view="video"]').click();
    await sleep(300);
    await popup.locator('.mode-card[data-mode="live"]').click();
    await sleep(250);
    assert.equal(await popup.locator('#sttBanner').isVisible(), true);
    assert.match(await popup.locator('#sttBannerText').innerText(), /免费极速引擎不包含语音识别/);
    assert.match(await popup.locator('#sttBannerText').innerText(), /字幕翻译/);
    assert.match(await popup.locator('#liveModeSub').innerText(), /需先配置语音识别/);
    assert.equal(await popup.locator('.mode-card[data-mode="live"]').evaluate((el) => el.classList.contains('is-needs-setup')), true);
    assert.equal(await popup.locator('#captionBtn').isDisabled(), true);
    assert.match(await popup.locator('#captionBtnText').innerText(), /开启 AI 听译/);
    await popup.screenshot({ path: path.join(shotsDir, 'popup-video-stt-missing.png') });
    await popup.locator('#gotoSttBtn').click();
    await sleep(700);
    assert.equal(await popup.locator('.view.is-active').getAttribute('data-view'), 'settings');
    assert.match(await popup.locator('#freeNote').innerText(), /不包含语音识别/);
    const scrollTop = await popup.locator('.view[data-view="settings"]').evaluate((el) => el.scrollTop);
    assert.ok(scrollTop > 60, `settings should scroll to the STT section, got scrollTop=${scrollTop}`);
    await popup.screenshot({ path: path.join(shotsDir, 'popup-settings-stt-missing.png') });
    await saveSettings(baseSettings);
    await closePopup(popup);
    popup = null;
  });

  await step('local SenseVoice companion (detected) enables AI live for free engine and fills STT form', async () => {
    const freeNoStt = {
      ...baseSettings,
      engine: 'free',
      baseUrl: 'https://api.openai.com/v1',
      apiKey: '',
      chatModel: 'gpt-4o-mini',
      sttBaseUrl: '',
      sttApiKey: '',
      sttModel: '',
    };
    await saveSettings(freeNoStt);
    popup = await openPopup(videoTab, { mockLocal: true });
    await popup.bringToFront();
    await popup.locator('.tab[data-view="video"]').click();
    await sleep(300);
    await popup.locator('.mode-card[data-mode="live"]').click();
    await sleep(300);
    assert.equal(await popup.locator('#sttBanner').isVisible(), false);
    assert.match(await popup.locator('#liveModeSub').innerText(), /本地模型已就绪/);
    assert.equal(await popup.locator('.mode-card[data-mode="live"]').evaluate((el) => el.classList.contains('is-needs-setup')), false);
    assert.equal(await popup.locator('#captionBtn').isDisabled(), false, 'free engine + local model should allow live');
    assert.match(await popup.locator('#captionBtnText').innerText(), /开启 AI 听译/);
    await popup.screenshot({ path: path.join(shotsDir, 'popup-video-local.png') });
    await popup.locator('.tab[data-view="settings"]').click();
    await sleep(500);
    assert.equal(await popup.locator('#localSttRow').evaluate((el) => el.classList.contains('is-ok')), true);
    assert.match(await popup.locator('#localSttText').innerText(), /已检测到本地语音识别/);
    assert.equal(await popup.locator('#localTranslateRow').evaluate((el) => el.classList.contains('is-ok')), true);
    assert.match(await popup.locator('#localTranslateText').innerText(), /本机翻译已就绪/);
    assert.match(await popup.locator('#localTranslateText').innerText(), /NLLB-200/);
    assert.match(await popup.locator('#sttStatus').innerText(), /本地模型已就绪/);
    assert.equal(await popup.locator('#useLocalSttBtn').isVisible(), true);
    await popup.locator('#useLocalSttBtn').click();
    await sleep(200);
    assert.equal(await popup.locator('#sttBaseUrl').inputValue(), 'http://127.0.0.1:8765/v1');
    assert.equal(await popup.locator('#sttApiKey').inputValue(), '');
    assert.equal(await popup.locator('#sttModel').inputValue(), 'sensevoice');
    assert.match(await popup.locator('#sttStatus').innerText(), /听译已就绪/);
    await popup.screenshot({ path: path.join(shotsDir, 'popup-settings-local.png') });
    await saveSettings(baseSettings);
    await closePopup(popup);
    popup = null;
  });

  const failed = results.filter((r) => !r.ok);
  console.log(`\n===== E2E SUMMARY: ${results.length - failed.length}/${results.length} passed =====`);
  for (const failure of failed) console.log(`  FAILED: ${failure.name}\n    ${failure.error && failure.error.message}`);
  if (failed.length) process.exitCode = 1;
} catch (error) {
  console.error('E2E SETUP FAILURE', error);
  process.exitCode = 1;
} finally {
  await ctx.close().catch(() => undefined);
  await server.close().catch(() => undefined);
  // Remove the throwaway browser profile; Windows may hold locks briefly after close.
  for (let attempt = 0; attempt < 6; attempt += 1) {
    try {
      fs.rmSync(profile, { recursive: true, force: true });
      break;
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
  }
}
