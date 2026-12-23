import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..', '..');
const wwwDir = path.resolve(__dirname, '..', 'www');

const FILES = [
  'index.html',
  'mobile-app.css',
  'whati-native.js',
  'profiles-wishlist.js',
  'logo-icon.png',
  'icon-192.png',
  'icon-512.png',
  'favicon.ico',
  'favicon-32x32.png',
  'favicon-48x48.png',
  'apple-touch-icon.png',
  'og-image.png',
];

fs.rmSync(wwwDir, { recursive: true, force: true });
fs.mkdirSync(wwwDir, { recursive: true });

for (const f of FILES) {
  const src = path.join(rootDir, f);
  const dst = path.join(wwwDir, f);
  if (!fs.existsSync(src)) {
    throw new Error(`Missing required web asset: ${src}`);
  }
  fs.copyFileSync(src, dst);
}

const illSrc = path.join(rootDir, 'illustrations');
const illDst = path.join(wwwDir, 'illustrations');
if (fs.existsSync(illSrc)) {
  fs.cpSync(illSrc, illDst, { recursive: true });
}

console.log(`Synced ${FILES.length} files + illustrations/ -> ${wwwDir}`);
