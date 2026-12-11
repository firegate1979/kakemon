// PWA用アイコンを SVG から PNG に書き出す（開発時に1回だけ実行: npm run icons）。
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const outDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'icons');
mkdirSync(outDir, { recursive: true });

/** ホムリの かお。scale で安全領域（maskable）に合わせて小さくできる。 */
function iconSvg({ scale = 1, rounded = true } = {}) {
  const o = '#4a2338';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#6ac6ff"/>
      <stop offset="1" stop-color="#7a5cd6"/>
    </linearGradient>
  </defs>
  <rect width="512" height="512" rx="${rounded ? 112 : 0}" fill="url(#bg)"/>
  <g transform="translate(256 262) scale(${scale * 3.5}) translate(-100 -84)" stroke="${o}" stroke-width="5" stroke-linejoin="round" stroke-linecap="round">
    <path d="M58 82 L44 26 L96 56 Z" fill="#ff8a3c"/>
    <path d="M142 82 L156 26 L104 56 Z" fill="#ff8a3c"/>
    <path d="M61 70 L54 41 L80 56 Z" fill="#e8452c" stroke="none"/>
    <path d="M139 70 L146 41 L120 56 Z" fill="#e8452c" stroke="none"/>
    <ellipse cx="100" cy="94" rx="54" ry="46" fill="#ff8a3c"/>
    <ellipse cx="100" cy="113" rx="25" ry="15" fill="#ffe9bf" stroke="none"/>
    <path d="M100 54 C86 42 94 26 102 12 C106 28 120 34 114 50 C111 58 104 58 100 54 Z" fill="#ffd23f"/>
    <g stroke="none">
      <ellipse cx="78" cy="94" rx="9" ry="11" fill="#2a1a36"/>
      <ellipse cx="122" cy="94" rx="9" ry="11" fill="#2a1a36"/>
      <circle cx="75.500" cy="90" r="4" fill="#fff"/>
      <circle cx="119.500" cy="90" r="4" fill="#fff"/>
      <ellipse cx="100" cy="106" rx="5" ry="3.500" fill="${o}"/>
      <ellipse cx="61" cy="109" rx="8" ry="5" fill="#ff6f8e" opacity="0.6"/>
      <ellipse cx="139" cy="109" rx="8" ry="5" fill="#ff6f8e" opacity="0.6"/>
    </g>
    <path d="M91 113 Q95.500 120 100 113 Q104.500 120 109 113" fill="none" stroke-width="3.500"/>
  </g>
</svg>`;
}

const jobs = [
  ['icon-192.png', iconSvg(), 192],
  ['icon-512.png', iconSvg(), 512],
  ['icon-maskable-512.png', iconSvg({ scale: 0.74, rounded: false }), 512],
  ['apple-touch-icon.png', iconSvg({ scale: 0.9, rounded: false }), 180],
];

for (const [name, svg, size] of jobs) {
  await sharp(Buffer.from(svg)).resize(size, size).png().toFile(join(outDir, name));
  console.log('wrote', name);
}
writeFileSync(join(outDir, 'favicon.svg'), iconSvg());
console.log('wrote favicon.svg');
