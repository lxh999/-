import { build } from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { zipSync } from 'fflate';
import { generateIcons } from './make-icons.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const dist = path.join(root, 'dist');
const src = path.join(root, 'src');
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const wantZip = process.argv.includes('--zip');

function copy(relSource, relTarget = relSource) {
  const from = path.join(src, relSource);
  const to = path.join(dist, relTarget);
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.copyFileSync(from, to);
}

async function bundle(entry, outfile, { format, extra = {} } = {}) {
  await build({
    entryPoints: [path.join(src, entry)],
    outfile: path.join(dist, outfile),
    bundle: true,
    format,
    platform: 'browser',
    target: ['chrome116'],
    minify: false,
    sourcemap: false,
    legalComments: 'none',
    logLevel: 'warning',
    ...extra,
  });
}

function collectFiles(dir, base = dir, out = {}) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) collectFiles(full, base, out);
    else {
      // 必须保留原始字节：woff2 / png 等二进制资源不能经过 UTF-8 字符串转换，否则会被替换字符损坏。
      const buf = fs.readFileSync(full);
      out[path.relative(base, full).replace(/\\/g, '/')] = new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength);
    }
  }
  return out;
}

async function main() {
  fs.rmSync(dist, { recursive: true, force: true });
  fs.mkdirSync(dist, { recursive: true });

  // Static files
  const manifest = JSON.parse(fs.readFileSync(path.join(src, 'manifest.json'), 'utf8'));
  manifest.version = pkg.version;
  fs.writeFileSync(path.join(dist, 'manifest.json'), JSON.stringify(manifest, null, 2));
  copy('popup/popup.html', 'popup.html');
  copy('popup/popup.css', 'popup.css');
  copy('offscreen/offscreen.html', 'offscreen.html');

  // Fonts (local files keep the extension offline-friendly and compliant with extension CSP)
  const fontDir = path.join(dist, 'fonts');
  fs.mkdirSync(fontDir, { recursive: true });
  const fonts = [
    ['node_modules/@fontsource-variable/fraunces/files/fraunces-latin-opsz-normal.woff2', 'fraunces-latin-opsz.woff2'],
    ['node_modules/@fontsource-variable/manrope/files/manrope-latin-wght-normal.woff2', 'manrope-latin-wght.woff2'],
    ['node_modules/@fontsource-variable/manrope/files/manrope-latin-ext-wght-normal.woff2', 'manrope-latin-ext-wght.woff2'],
  ];
  for (const [from, to] of fonts) {
    fs.copyFileSync(path.join(root, from), path.join(fontDir, to));
  }

  await generateIcons(path.join(dist, 'icons'));

  // Bundles
  await bundle('background/index.js', 'background.js', { format: 'esm' });
  await bundle('popup/popup.js', 'popup.js', { format: 'iife' });
  await bundle('offscreen/offscreen.js', 'offscreen.js', { format: 'iife' });
  await bundle('content/index.js', 'content.js', {
    format: 'iife',
    extra: { loader: { '.css': 'text' } },
  });

  const files = collectFiles(dist);
  const total = Object.values(files).reduce((sum, data) => sum + data.length, 0);
  console.log(`Built dist/ (${Object.keys(files).length} files, ${(total / 1024).toFixed(1)} KB)`);

  if (wantZip) {
    const releaseDir = path.join(root, 'release');
    fs.mkdirSync(releaseDir, { recursive: true });
    const zipData = zipSync(files, { level: 6 });
    const zipName = `yimu-ai-translator-v${pkg.version}.zip`;
    fs.writeFileSync(path.join(releaseDir, zipName), zipData);
    console.log(`Packaged release/${zipName} (${(zipData.length / 1024).toFixed(1)} KB)`);
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
