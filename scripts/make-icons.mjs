import sharp from 'sharp';
import fs from 'node:fs';
import path from 'node:path';

export const ICON_SVG = `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128">
  <rect x="4" y="4" width="120" height="120" rx="31" fill="#181511"/>
  <rect x="4" y="4" width="120" height="120" rx="31" fill="none" stroke="#FF5B2E" stroke-width="3" stroke-opacity=".35"/>
  <path d="M47 32.5c0-3.6 3.9-5.8 7-4L93.5 55c3 1.8 3 6.2 0 8L54 89.5c-3.1 1.8-7-.4-7-4v-53Z" fill="#FF5B2E"/>
  <rect x="34" y="99" width="46" height="8" rx="4" fill="#F7F1E6"/>
  <circle cx="90" cy="103" r="5" fill="#FF5B2E"/>
</svg>
`;

export async function generateIcons(outDir, sizes = [16, 32, 48, 128]) {
  fs.mkdirSync(outDir, { recursive: true });
  const svgBuffer = Buffer.from(ICON_SVG);
  for (const size of sizes) {
    const png = await sharp(svgBuffer, { density: 384 }).resize(size, size, { fit: 'contain' }).png().toBuffer();
    fs.writeFileSync(path.join(outDir, `icon${size}.png`), png);
  }
  return sizes.map((size) => path.join(outDir, `icon${size}.png`));
}

if (import.meta.url === `file://${process.argv[1].replace(/\\/g, '/')}`) {
  const target = process.argv[2] || path.resolve('src/icons');
  generateIcons(target).then((files) => {
    console.log(`Generated ${files.length} icons in ${target}`);
  });
}
