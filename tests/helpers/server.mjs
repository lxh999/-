import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const fixturesDir = path.resolve(__dirname, '../fixtures');

const DICT = {
  // Article
  'The Daily Orbit': '每日轨道',
  Stories: '专题',
  Science: '科学',
  Culture: '文化',
  About: '关于',
  Subscribe: '订阅',
  'CULTURE · LANGUAGE': '文化 · 语言',
  'The quiet art of being understood': '被理解的静默艺术',
  'How subtitles quietly changed the way we watch the world.': '字幕如何悄然改变了我们观看世界的方式。',
  'By Maya Chen · 6 min read': '作者：Maya Chen · 阅读约 6 分钟',
  'FEATURE STORY': '专题报道',
  'Every frame, understood.': '每一帧，都看得懂。',
  'This is the caption of the featured story.': '这是专题报道的字幕。',
  'The quick brown fox jumps over the lazy dog.': '敏捷的棕色狐狸跳过了懒狗。',
  'Translation should feel natural and keep the original meaning, even when a sentence is full of idioms and cultural references.':
    '翻译应当自然流畅并保留原意，即使句子里满是习语与文化典故。',
  'Why subtitles matter': '为什么字幕如此重要',
  'A good subtitle does not ask for attention. It simply arrives at the right moment, stays for a few seconds, and leaves before you notice.':
    '好的字幕不会刻意吸引注意。它只是在恰当的时刻出现，停留几秒，又在你察觉之前离开。',
  'First item': '第一项',
  'Second item': '第二项',
  'Third item': '第三项',
  'Small details, big difference': '小细节，大不同',
  'Machine translation used to sound stiff and literal. Modern AI models read the whole sentence, understand the tone, and write the way people actually speak.':
    '机器翻译曾经生硬而直译。现代 AI 模型会通读整句、理解语气，并像人们日常说话那样表达。',
  'The best translation is the one you forget is there.': '最好的翻译，是让你忘记它存在的那一种。',
  'Read more': '阅读更多',
  'Search articles': '搜索文章',
  '© 2026 The Daily Orbit. All rights reserved.': '© 2026 每日轨道。保留所有权利。',
  'A new paragraph loaded after the page finished rendering.': '页面渲染完成后新加载的一段文字。',
  // Subtitles and live audio
  'Hello world': '你好，世界',
  'Hello, nice to meet you.': '你好，很高兴认识你。',
  'Subtitles make every video easier to understand.': '字幕让每一段视频都更容易理解。',
  'Live subtitles are working.': '实时字幕已经生效。',
  'This is a live subtitle test.': '这是一次实时字幕测试。',
  'Welcome back to the show.': '欢迎回到节目。',
  // Live chat / stream feed
  'Hello chat, welcome to the stream.': '你好聊天室，欢迎来到直播。',
  'LOL -100k': '笑死 -10万',
  'The quick brown fox': '敏捷的棕色狐狸',
  'jumps over the lazy dog.': '跳过了懒狗。',
  Aware: '知道了',
  'FIRE THE FLOOR AGENTS Madge': '快把地板烧了，特工马奇',
  'It will improve': '会好起来的',
  'Live Feed': '实时动态',
  'A recycled chat line appears here.': '这里出现了一条被复用的聊天消息。',
  'Character data update on a live row.': '实时消息行发生了字符数据更新。',
};

const FALLBACK_PREFIX = '译：';

function translateLine(text) {
  const clean = String(text || '').trim();
  if (!clean) return '';
  if (DICT[clean]) return DICT[clean];
  if (/[\u4e00-\u9fff]/.test(clean)) return clean;
  return `${FALLBACK_PREFIX}${clean}`;
}

function sendJson(res, status, body) {
  const payload = JSON.stringify(body);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': '*',
    'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
  });
  res.end(payload);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on('data', (chunk) => chunks.push(chunk));
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function contentTypeFor(file) {
  const ext = path.extname(file).toLowerCase();
  if (ext === '.html') return 'text/html; charset=utf-8';
  if (ext === '.vtt') return 'text/vtt; charset=utf-8';
  if (ext === '.mp4') return 'video/mp4';
  if (ext === '.png') return 'image/png';
  if (ext === '.jpg' || ext === '.jpeg') return 'image/jpeg';
  if (ext === '.css') return 'text/css; charset=utf-8';
  if (ext === '.js' || ext === '.mjs') return 'text/javascript; charset=utf-8';
  return 'application/octet-stream';
}

export async function startServer() {
  const state = {
    chatRequests: [],
    sttRequests: [],
    sttIndex: 0,
    chatDelayMs: 160,
    sttDelayMs: 220,
    chatFailStatus: 0,
  };

  const server = http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url, 'http://127.0.0.1');
      const pathname = url.pathname;

      if (req.method === 'OPTIONS') {
        res.writeHead(204, {
          'Access-Control-Allow-Origin': '*',
          'Access-Control-Allow-Headers': '*',
          'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
        });
        res.end();
        return;
      }

      if (pathname === '/__log') {
        sendJson(res, 200, {
          chatRequests: state.chatRequests,
          sttRequests: state.sttRequests,
          sttIndex: state.sttIndex,
        });
        return;
      }
      if (pathname === '/__reset' && req.method === 'POST') {
        state.chatRequests = [];
        state.sttRequests = [];
        state.sttIndex = 0;
        sendJson(res, 200, { ok: true });
        return;
      }
      if (pathname === '/__config' && req.method === 'POST') {
        const body = JSON.parse((await readBody(req)).toString('utf8') || '{}');
        if (Number.isFinite(body.chatDelayMs)) state.chatDelayMs = body.chatDelayMs;
        if (Number.isFinite(body.sttDelayMs)) state.sttDelayMs = body.sttDelayMs;
        if (Number.isFinite(body.chatFailStatus)) state.chatFailStatus = body.chatFailStatus;
        sendJson(res, 200, { ok: true });
        return;
      }

      if (pathname === '/v1/chat/completions' && req.method === 'POST') {
        const raw = (await readBody(req)).toString('utf8');
        let body = {};
        try {
          body = JSON.parse(raw);
        } catch {
          body = {};
        }
        const authorization = req.headers.authorization || '';
        const userContent = (body.messages && body.messages[1] && body.messages[1].content) || '';
        let payload = { texts: [] };
        try {
          const newline = userContent.indexOf('\n');
          payload = JSON.parse(userContent.slice(newline + 1));
        } catch {
          payload = { texts: [userContent] };
        }
        const texts = Array.isArray(payload.texts) ? payload.texts.map((t) => String(t)) : [];
        state.chatRequests.push({
          model: body.model,
          texts,
          hasAuth: Boolean(authorization),
          auth: authorization.replace(/^Bearer\s+/i, '').slice(0, 6),
          language: (body.messages && body.messages[1] && body.messages[1].content.includes('简体中文')) || false,
          system: (body.messages && body.messages[0] && body.messages[0].content) || '',
          at: Date.now(),
        });
        await sleep(state.chatDelayMs);
        if (authorization !== 'Bearer test-key') {
          sendJson(res, 401, { error: { message: 'Invalid test key' } });
          return;
        }
        if (state.chatFailStatus) {
          sendJson(res, state.chatFailStatus, { error: { message: 'Simulated translation failure' } });
          return;
        }
        const translations = texts.map((text) => {
          const lines = text.split('\n');
          return lines.map((line) => translateLine(line)).join('\n');
        });
        sendJson(res, 200, {
          id: 'chatcmpl-mock',
          object: 'chat.completion',
          choices: [
            {
              index: 0,
              message: { role: 'assistant', content: JSON.stringify({ translations }) },
              finish_reason: 'stop',
            },
          ],
        });
        return;
      }

      if (pathname === '/v1/audio/transcriptions' && req.method === 'POST') {
        const audio = await readBody(req);
        const text = audio.toString('latin1');
        const modelMatch = text.match(/name="model"\r\n\r\n([^\r\n]+)/);
        const responseFormatMatch = text.match(/name="response_format"\r\n\r\n([^\r\n]+)/);
        state.sttRequests.push({
          bytes: audio.length,
          model: modelMatch ? modelMatch[1] : '',
          responseFormat: responseFormatMatch ? responseFormatMatch[1] : '',
          hasAuth: Boolean(req.headers.authorization),
          at: Date.now(),
        });
        await sleep(state.sttDelayMs);
        if (req.headers.authorization !== 'Bearer test-key') {
          sendJson(res, 401, { error: { message: 'Invalid test key' } });
          return;
        }
        const lines = ['Hello world', 'Every frame, understood.', 'This is a live subtitle test.'];
        const lineIndex = state.sttIndex < 2 ? state.sttIndex : 2;
        state.sttIndex += 1;
        sendJson(res, 200, { text: lines[lineIndex] });
        return;
      }

      // Static fixtures
      let rel =
        pathname === '/xqc' ? 'twitch-chat.html' : decodeURIComponent(pathname.replace(/^\/+/, ''));
      if (!rel) rel = 'video.html';
      const filePath = path.resolve(fixturesDir, rel);
      if (!filePath.startsWith(fixturesDir) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Not found');
        return;
      }
      const stat = fs.statSync(filePath);
      const type = contentTypeFor(filePath);
      const range = req.headers.range;
      if (range && /^bytes=/.test(range)) {
        const match = /^bytes=(\d*)-(\d*)$/.exec(range);
        let start = match && match[1] ? parseInt(match[1], 10) : 0;
        let end = match && match[2] ? parseInt(match[2], 10) : stat.size - 1;
        if (!Number.isFinite(start) || start < 0) start = 0;
        if (!Number.isFinite(end) || end >= stat.size) end = stat.size - 1;
        if (start > end) {
          res.writeHead(416, { 'Content-Range': `bytes */${stat.size}` });
          res.end();
          return;
        }
        res.writeHead(206, {
          'Content-Type': type,
          'Content-Length': end - start + 1,
          'Content-Range': `bytes ${start}-${end}/${stat.size}`,
          'Accept-Ranges': 'bytes',
          'Cache-Control': 'no-store',
          'Access-Control-Allow-Origin': '*',
        });
        fs.createReadStream(filePath, { start, end }).pipe(res);
        return;
      }
      res.writeHead(200, {
        'Content-Type': type,
        'Content-Length': stat.size,
        'Accept-Ranges': 'bytes',
        'Cache-Control': 'no-store',
        'Access-Control-Allow-Origin': '*',
      });
      fs.createReadStream(filePath).pipe(res);
    } catch (error) {
      res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end(`Server error: ${error.message}`);
    }
  });

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const port = server.address().port;
  return {
    server,
    port,
    baseUrl: `http://127.0.0.1:${port}`,
    state,
    async close() {
      await new Promise((resolve) => server.close(resolve));
    },
  };
}
