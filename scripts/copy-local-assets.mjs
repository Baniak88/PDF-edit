// Kopiuje silniki WASM i czcionkę Noto Sans z node_modules do public/local-assets,
// żeby aplikacja nie pobierała ich z zewnętrznych CDN-ów.
import { cpSync, existsSync, mkdirSync, rmSync } from 'node:fs';
import { dirname } from 'node:path';

const root = new URL('../', import.meta.url);
const out = new URL('public/local-assets/', root);

const FILES = [
  [
    'coherentpdf/dist/coherentpdf.browser.min.js',
    'cpdf/coherentpdf.browser.min.js',
  ],
  ['@bentopdf/gs-wasm/assets', 'gs'],
  ['@bentopdf/pymupdf-wasm/dist', 'pymupdf/dist'],
  ['@bentopdf/pymupdf-wasm/assets', 'pymupdf/assets'],
  [
    '@embedpdf/fonts-latin/fonts/NotoSans-Regular.ttf',
    'fonts/NotoSans-Regular.ttf',
  ],
];

rmSync(out, { recursive: true, force: true });
for (const [from, to] of FILES) {
  const src = new URL(`node_modules/${from}`, root);
  const dst = new URL(to, out);
  if (!existsSync(src))
    throw new Error(`Brak ${from} - uruchom najpierw npm ci`);
  mkdirSync(dirname(dst.pathname), { recursive: true });
  cpSync(src, dst, { recursive: true });
}
console.log('[local-assets] skopiowano do public/local-assets');
