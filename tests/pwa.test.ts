import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  isCacheableSameOriginStaticAsset,
  isNeverCacheRequest,
  PWA_CACHE_NAMES,
  PWA_MANIFEST_CONFIG,
} from '../src/lib/pwaPolicy';
import { CLOUD_PRACTICE_SYNC_ENABLED } from '../src/lib/syncManager';

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST_DIR = path.join(ROOT_DIR, 'dist');

function readPngDimensions(filePath: string): { width: number; height: number } {
  const buf = fs.readFileSync(filePath);
  const signature = buf.subarray(0, 8);
  assert.deepEqual(
    Array.from(signature),
    [137, 80, 78, 71, 13, 10, 26, 10],
    `Expected valid PNG header in ${filePath}`
  );
  const width = buf.readUInt32BE(16);
  const height = buf.readUInt32BE(20);
  return { width, height };
}

test('PWA policy strictly blocks Auth, Firestore, POST, and large media/PDF caching', () => {
  assert.equal(isNeverCacheRequest('https://aisikau.app/api/login', 'POST'), true);
  assert.equal(
    isNeverCacheRequest('https://accounts.google.com/o/oauth2/v2/auth', 'GET'),
    true
  );
  assert.equal(
    isNeverCacheRequest('https://identitytoolkit.googleapis.com/v1/accounts:lookup', 'GET'),
    true
  );
  assert.equal(
    isNeverCacheRequest('https://securetoken.googleapis.com/v1/token', 'GET'),
    true
  );
  assert.equal(
    isNeverCacheRequest('https://firestore.googleapis.com/v1/projects/modern-pier-rc43l', 'GET'),
    true
  );
  assert.equal(isNeverCacheRequest('https://aisikau.app/__/auth/handler', 'GET'), true);
  assert.equal(isNeverCacheRequest('https://aisikau.app/media/lesson-video.mp4', 'GET'), true);
  assert.equal(isNeverCacheRequest('https://aisikau.app/docs/teacher-guide.pdf', 'GET'), true);

  assert.equal(
    isCacheableSameOriginStaticAsset(
      'https://aisikau.app/src/assets/images/hero_ai_learning_1797523234060.jpg',
      'https://aisikau.app',
      'GET'
    ),
    true
  );
  assert.equal(
    isCacheableSameOriginStaticAsset(
      'https://other-origin.example/banner.png',
      'https://aisikau.app',
      'GET'
    ),
    false
  );
  assert.equal(
    isCacheableSameOriginStaticAsset(
      'https://aisikau.app/__/auth/logo.png',
      'https://aisikau.app',
      'GET'
    ),
    false
  );
});

test('Generated Web App Manifest, HTML links, and icon PNG dimensions are valid', () => {
  const manifestPath = path.join(DIST_DIR, 'manifest.webmanifest');
  const distIndexPath = path.join(DIST_DIR, 'index.html');
  const offlineHtmlPath = path.join(DIST_DIR, 'offline.html');

  assert.equal(fs.existsSync(manifestPath), true, 'dist/manifest.webmanifest must exist after build');
  assert.equal(fs.existsSync(distIndexPath), true, 'dist/index.html must exist after build');
  assert.equal(fs.existsSync(offlineHtmlPath), true, 'dist/offline.html must exist after build');

  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  assert.equal(manifest.id, '/');
  assert.equal(manifest.name, PWA_MANIFEST_CONFIG.name);
  assert.equal(manifest.short_name, PWA_MANIFEST_CONFIG.short_name);
  assert.ok(manifest.short_name.length <= 12);
  assert.equal(manifest.description, 'AI सिकौँ, बुझौँ र प्रयोग गरौँ');
  assert.equal(manifest.start_url, '/');
  assert.equal(manifest.scope, '/');
  assert.equal(manifest.display, 'standalone');
  assert.equal(manifest.theme_color, '#080E1C');
  assert.equal(manifest.background_color, '#080E1C');

  // Ensure every manifest icon exists in dist/ and PNG dimensions match
  for (const icon of manifest.icons) {
    const cleanRel = String(icon.src).replace(/^\//, '');
    const fullPath = path.join(DIST_DIR, cleanRel);
    assert.equal(fs.existsSync(fullPath), true, `Manifest icon missing: ${cleanRel}`);
    if (icon.type === 'image/png') {
      const dims = readPngDimensions(fullPath);
      assert.equal(`${dims.width}x${dims.height}`, icon.sizes);
      // Maskable and any purposes must remain separate
      assert.notEqual(icon.purpose, 'any maskable');
    }
  }

  const appleTouchPath = path.join(DIST_DIR, 'apple-touch-icon.png');
  assert.equal(fs.existsSync(appleTouchPath), true);
  assert.deepEqual(readPngDimensions(appleTouchPath), { width: 180, height: 180 });

  const distIndexHtml = fs.readFileSync(distIndexPath, 'utf8');
  assert.match(distIndexHtml, /rel="manifest"\s+href="\/manifest\.webmanifest"/);
  assert.match(distIndexHtml, /rel="apple-touch-icon"\s+href="\/apple-touch-icon\.png"/);
  assert.match(distIndexHtml, /rel="icon"\s+type="image\/svg\+xml"\s+href="\/icon\.svg"/);
});

test('Generated Service Worker precaches only essential shell, excludes Firebase/media, and preserves IndexedDB', () => {
  const swPath = path.join(DIST_DIR, 'sw.js');
  assert.equal(fs.existsSync(swPath), true, 'dist/sw.js must exist after build');

  const swCode = fs.readFileSync(swPath, 'utf8');

  // Essential app shell precaching
  assert.match(swCode, /index\.html/);
  assert.match(swCode, /offline\.html/);
  assert.match(swCode, /manifest\.webmanifest/);
  assert.match(swCode, /assets\/index-[^"']+\.js/);
  assert.match(swCode, /assets\/index-[^"']+\.css/);

  // Do NOT precache course level JPEGs or large videos/PDFs upfront
  assert.doesNotMatch(swCode, /hero_ai_learning/);
  assert.doesNotMatch(swCode, /level_basic_literacy/);
  assert.doesNotMatch(swCode, /\.mp4/);
  assert.doesNotMatch(swCode, /\.pdf/);

  // Safe update lifecycle (prompted skipWaiting via message only, cleanup outdated caches only)
  assert.match(swCode, /cleanupOutdatedCaches/);
  assert.match(swCode, /SKIP_WAITING/);
  assert.doesNotMatch(swCode, /deleteDatabase/);

  // Navigation fallback & Firebase exclusion
  assert.match(swCode, /createHandlerBoundToURL\(["']\/index\.html["']\)/);
  assert.match(swCode, /accounts\\\.google\\\.com/);
  assert.match(swCode, /identitytoolkit\\\.googleapis\\\.com/);
  assert.match(swCode, /firestore\\\.googleapis\\\.com/);
  assert.match(swCode, /NetworkOnly/);
  assert.match(swCode, new RegExp(PWA_CACHE_NAMES.staticAssets));
});

test('Step 07A cloud gate and preserved Firestore security rule boundaries remain intact', () => {
  assert.equal(CLOUD_PRACTICE_SYNC_ENABLED, false);
  const prodRules = fs.readFileSync(path.join(ROOT_DIR, 'firestore.rules'), 'utf8');
  assert.match(prodRules, /match \/users\/\{userId\}/);
  assert.match(prodRules, /match \/enrollments\/\{levelId\}/);
  assert.match(prodRules, /match \/contactInquiries\/\{inquiryId\}/);
});

