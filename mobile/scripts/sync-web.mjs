import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..', '..');
const appSrcDir = path.resolve(__dirname, '..', 'app-src');
const wwwDir = path.resolve(__dirname, '..', 'www');

const SHARED_FILES = [
  'logo-icon.png',
  'icon-192.png',
  'icon-512.png',
  'favicon.ico',
  'favicon-32x32.png',
  'favicon-48x48.png',
  'apple-touch-icon.png',
  'og-image.png',
];

const APP_ONLY_FILES = [
  'mobile-app.css',
  'whati-native.js',
  'profiles-wishlist.js',
];

const EDITION_REPLACEMENTS = [
  ['<!-- WHATI_EDITION_HEAD -->', '<link rel="stylesheet" href="./mobile-app.css">'],
  ['<!-- WHATI_EDITION_BOTTOM_NAV -->', '<nav id="bottomNav" class="bottom-nav" aria-label="行動版底部導覽"></nav>'],
  ['<!-- WHATI_EDITION_DIALOGS -->', '<dialog id="appModal" aria-label="功能視窗"></dialog>'],
  ['<!-- WHATI_EDITION_PRE_SCRIPT -->', '<script src="./whati-native.js"></script>'],
  ["const WHATI_EDITION='web';", "const WHATI_EDITION='app';"],
  ['<!-- WHATI_EDITION_POST_SCRIPT -->', '<script src="./profiles-wishlist.js"></script>'],
];

const indexSrc = path.join(rootDir, 'index.html');
if (!fs.existsSync(indexSrc)) {
  throw new Error(`Missing core index.html: ${indexSrc}`);
}

let appIndexHtml = fs.readFileSync(indexSrc, 'utf8');
appIndexHtml = appIndexHtml.replace(/<!-- WHATI_WEB_ANALYTICS_START -->[\s\S]*?<!-- WHATI_WEB_ANALYTICS_END -->/g, '');
if (appIndexHtml.includes('googletagmanager.com') || appIndexHtml.includes('GTM-MDM93KR4')) {
  throw new Error('Analytics snippet leaked into App edition index.html');
}
for (const [marker, replacement] of EDITION_REPLACEMENTS) {
  if (!appIndexHtml.includes(marker)) {
    throw new Error(`Required App edition marker not found in index.html: ${marker}`);
  }
  appIndexHtml = appIndexHtml.replace(marker, replacement);
}

fs.rmSync(wwwDir, { recursive: true, force: true });
fs.mkdirSync(wwwDir, { recursive: true });

fs.writeFileSync(path.join(wwwDir, 'index.html'), appIndexHtml, 'utf8');

for (const f of SHARED_FILES) {
  const src = path.join(rootDir, f);
  const dst = path.join(wwwDir, f);
  if (!fs.existsSync(src)) {
    throw new Error(`Missing required shared web asset: ${src}`);
  }
  fs.copyFileSync(src, dst);
}

for (const f of APP_ONLY_FILES) {
  const src = path.join(appSrcDir, f);
  const dst = path.join(wwwDir, f);
  if (!fs.existsSync(src)) {
    throw new Error(`Missing required App-only asset: ${src}`);
  }
  fs.copyFileSync(src, dst);
}

const illSrc = path.join(rootDir, 'illustrations');
const illDst = path.join(wwwDir, 'illustrations');
if (fs.existsSync(illSrc)) {
  fs.cpSync(illSrc, illDst, { recursive: true });
}

const assetsSrc = path.join(rootDir, 'assets');
const assetsDst = path.join(wwwDir, 'assets');
const jobsSrc = path.join(assetsSrc, 'jobs');
const includeJobIllustrations = appIndexHtml.includes('./assets/jobs/');
if (fs.existsSync(assetsSrc)) {
  fs.cpSync(assetsSrc, assetsDst, {
    recursive: true,
    filter: (src) => includeJobIllustrations || (src !== jobsSrc && !src.startsWith(jobsSrc + path.sep)),
  });
}

console.log(`Assembled App edition: index.html + ${SHARED_FILES.length} shared + ${APP_ONLY_FILES.length} app-only + illustrations/ + assets/ -> ${wwwDir}`);
