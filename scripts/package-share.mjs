#!/usr/bin/env node
/**
 * 打包“完整分享包”：扩展本体（dist + 安装 zip）+ 本地语音识别服务与模型 + 源码 + 测试 + 文档。
 * 输出：release/yimu-ai-translator-v<version>-full.zip（顶层目录 yimu-ai-translator/）。
 *
 * 不包含：node_modules/（npm install 恢复）、local-stt/.venv/（setup.bat 在对方电脑重新生成）、
 * .workbuddy/（本机工作记录）、tests/tmp/ 以及 release/ 下旧的解压目录。
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { Zip, ZipDeflate, ZipPassThrough } from 'fflate';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const version = pkg.version;
const releaseDir = path.join(root, 'release');
const extZipName = `yimu-ai-translator-v${version}.zip`;
const zipName = `yimu-ai-translator-v${version}-full.zip`;
const zipPath = path.join(releaseDir, zipName);
const topDir = 'yimu-ai-translator';
const MODEL_REL = 'local-stt/models/sense-voice/model.int8.onnx';
const MIN_MODEL_BYTES = 200 * 1024 * 1024;
const TRANSLATE_MODEL_REL = 'local-stt/models/nllb-200/model.bin';
const MIN_TRANSLATE_MODEL_BYTES = 550 * 1024 * 1024;

const INCLUDE_ENTRIES = [
  'README.md',
  'START-HERE.md',
  'package.json',
  'package-lock.json',
  'src',
  'scripts',
  'tests',
  'docs',
  'dist',
  'local-stt',
  `release/${extZipName}`,
];

const EXCLUDED_DIR_NAMES = new Set(['node_modules', '.venv', '__pycache__', '.git', '.workbuddy']);
const EXCLUDED_REL_PREFIXES = ['tests/tmp/'];
const EXCLUDED_FILE_NAMES = new Set(['.DS_Store', 'Thumbs.db', 'desktop.ini']);
const EXCLUDED_EXTENSIONS = new Set(['.pyc', '.pyo', '.part', '.log']);
/** 已经压缩过的格式直接存储，避免无意义地耗 CPU。 */
const STORE_EXTENSIONS = new Set([
  '.png', '.jpg', '.jpeg', '.gif', '.webp', '.ico',
  '.mp4', '.webm', '.mkv', '.mov',
  '.zip', '.whl', '.gz', '.br', '.7z', '.rar',
  '.woff2', '.woff', '.ttf', '.otf',
]);
const STREAM_CHUNK_BYTES = 4 * 1024 * 1024;

function fail(message) {
  console.error(`\n打包失败：${message}`);
  process.exit(1);
}

function toPosix(p) {
  return p.split(path.sep).join('/');
}

function isExcludedFile(relPath, name) {
  if (EXCLUDED_FILE_NAMES.has(name)) return true;
  if (EXCLUDED_EXTENSIONS.has(path.extname(name).toLowerCase())) return true;
  return EXCLUDED_REL_PREFIXES.some((prefix) => relPath.startsWith(prefix));
}

function collectDir(dir, out) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    const full = path.join(dir, entry.name);
    const rel = toPosix(path.relative(root, full));
    if (entry.isSymbolicLink()) continue;
    if (entry.isDirectory()) {
      if (EXCLUDED_DIR_NAMES.has(entry.name)) continue;
      if (EXCLUDED_REL_PREFIXES.some((prefix) => `${rel}/`.startsWith(prefix))) continue;
      collectDir(full, out);
    } else if (entry.isFile()) {
      if (isExcludedFile(rel, entry.name)) continue;
      out.push(rel);
    }
  }
}

function collectFiles() {
  const files = [];
  for (const entry of INCLUDE_ENTRIES) {
    const full = path.join(root, entry);
    if (!fs.existsSync(full)) fail(`缺少必需文件或目录：${entry}`);
    const stat = fs.statSync(full);
    if (stat.isDirectory()) {
      collectDir(full, files);
    } else {
      files.push(toPosix(entry));
    }
  }
  return Array.from(new Set(files)).sort((a, b) => a.localeCompare(b, 'en'));
}

function main() {
  // 始终先重新构建扩展与安装 zip，保证分享包内的产物与源码一致。
  console.log('构建扩展产物 ...');
  execFileSync(process.execPath, [path.join(root, 'scripts', 'build.mjs'), '--zip'], { cwd: root, stdio: 'inherit' });

  for (const rel of ['README.md', 'START-HERE.md', 'dist/manifest.json', `release/${extZipName}`, 'local-stt/server.py', 'local-stt/setup.bat', 'local-stt/start.bat']) {
    if (!fs.existsSync(path.join(root, rel))) fail(`缺少必需文件：${rel}`);
  }
  const modelPath = path.join(root, MODEL_REL);
  if (!fs.existsSync(modelPath)) fail(`缺少本地语音识别模型：${MODEL_REL}`);
  const modelBytes = fs.statSync(modelPath).size;
  if (modelBytes < MIN_MODEL_BYTES) {
    fail(`本地语音识别模型文件不完整（${MODEL_REL} 只有 ${(modelBytes / 1048576).toFixed(1)} MB），请先运行 local-stt/setup.bat 或 download_model.py 补齐`);
  }
  const translateModelPath = path.join(root, TRANSLATE_MODEL_REL);
  if (!fs.existsSync(translateModelPath)) fail(`缺少本地翻译模型：${TRANSLATE_MODEL_REL}`);
  const translateModelBytes = fs.statSync(translateModelPath).size;
  if (translateModelBytes < MIN_TRANSLATE_MODEL_BYTES) {
    fail(`本地翻译模型文件不完整（${TRANSLATE_MODEL_REL} 只有 ${(translateModelBytes / 1048576).toFixed(1)} MB），请先运行 local-stt/setup.bat 或 download_model.py 补齐`);
  }

  const files = collectFiles();
  const totalRaw = files.reduce((sum, rel) => sum + fs.statSync(path.join(root, rel)).size, 0);

  fs.mkdirSync(releaseDir, { recursive: true });
  const tmpZip = `${zipPath}.part`;
  fs.rmSync(tmpZip, { force: true });

  const fd = fs.openSync(tmpZip, 'w');
  let zipError = null;
  let finished = false;
  let written = 0;
  let chunkCount = 0;

  const zip = new Zip((err, data, final) => {
    if (err) {
      zipError = err;
      return;
    }
    if (data && data.length) {
      const buf = Buffer.from(data.buffer, data.byteOffset, data.byteLength);
      let offset = 0;
      while (offset < buf.length) {
        offset += fs.writeSync(fd, buf, offset, buf.length - offset);
      }
      written += buf.length;
      chunkCount += 1;
    }
    if (final) finished = true;
  });

  try {
    const started = Date.now();
    for (const [index, rel] of files.entries()) {
      if (zipError) break;
      const full = path.join(root, rel);
      const stat = fs.statSync(full);
      const zipNameForFile = `${topDir}/${rel}`;
      const ext = path.extname(rel).toLowerCase();
      const store = stat.size === 0 || STORE_EXTENSIONS.has(ext);

      if (store) {
        const entry = new ZipPassThrough(zipNameForFile);
        zip.add(entry);
        const buf = fs.readFileSync(full);
        entry.push(new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength), true);
      } else {
        const entry = new ZipDeflate(zipNameForFile, { level: 6 });
        zip.add(entry);
        const rfd = fs.openSync(full, 'r');
        try {
          const chunk = Buffer.allocUnsafe(Math.min(STREAM_CHUNK_BYTES, Math.max(stat.size, 1)));
          let pos = 0;
          while (pos < stat.size) {
            const n = fs.readSync(rfd, chunk, 0, Math.min(chunk.length, stat.size - pos), pos);
            if (n <= 0) break;
            pos += n;
            entry.push(new Uint8Array(chunk.buffer, chunk.byteOffset, n), pos >= stat.size);
          }
          if (stat.size === 0) entry.push(new Uint8Array(0), true);
        } finally {
          fs.closeSync(rfd);
        }
      }
      const pct = ((index + 1) * 100) / files.length;
      if (rel.endsWith('.onnx') || pct === 100) {
        console.log(`  [${String(Math.round(pct)).padStart(3)}%] ${rel} (${(stat.size / 1048576).toFixed(1)} MB)`);
      }
    }
    zip.end();
    if (zipError) throw zipError;
    if (!finished) throw new Error('ZIP 输出流未正常结束');
    fs.closeSync(fd);
    fs.renameSync(tmpZip, zipPath);

    const seconds = ((Date.now() - started) / 1000).toFixed(1);
    console.log('');
    console.log(`已生成 release/${zipName}`);
    console.log(`  ${files.length} 个文件，原始 ${(totalRaw / 1048576).toFixed(1)} MB → 压缩后 ${(written / 1048576).toFixed(1)} MB（${seconds}s，${chunkCount} 个输出块）`);
    console.log('  包含：扩展 dist/ 与 release/' + extZipName + '、本地语音识别 + 本地翻译（两个模型 + 离线安装包）、源码、测试、文档');
    console.log('  未包含：node_modules/、local-stt/.venv/、.workbuddy/、tests/tmp/（README.md 与 START-HERE.md 有说明）');
  } catch (error) {
    try {
      fs.closeSync(fd);
    } catch {
      // ignore
    }
    fs.rmSync(tmpZip, { force: true });
    fail(error && error.message ? error.message : String(error));
  }
}

main();
