import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  CANONICAL_HOME_URL,
  CONTACT_EMAIL,
  OG_IMAGE_URL,
  SEO_FAQ_ITEMS,
  VIEW_SEO_META,
} from '../src/data/seoData';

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
  return {
    width: buf.readUInt32BE(16),
    height: buf.readUInt32BE(20),
  };
}

test('SEO metadata, canonical URL, Open Graph, and Twitter Card tags are valid in dist/index.html', () => {
  const html = fs.readFileSync(path.join(DIST_DIR, 'index.html'), 'utf8');

  const titleMatch = html.match(/<title>([^<]+)<\/title>/);
  assert.ok(titleMatch, 'dist/index.html must include <title>');
  const title = titleMatch[1].trim();
  assert.ok(title.length >= 30 && title.length <= 60, `Title length out of range: ${title.length}`);
  assert.match(title, /Ai Sikau/);

  const descMatch = html.match(/<meta\s+name="description"\s+content="([^"]+)"/s);
  assert.ok(descMatch, 'dist/index.html must include meta description');
  const desc = descMatch[1].trim();
  assert.ok(desc.length >= 120 && desc.length <= 160, `Description length out of range: ${desc.length}`);

  assert.match(html, new RegExp(`<link\\s+rel="canonical"\\s+href="${CANONICAL_HOME_URL.replace(/\./g, '\\.')}"`));
  assert.match(html, /<meta\s+name="robots"\s+content="index,\s*follow"\s*\/>/);
  assert.match(html, /<html\s+lang="ne"/);
  assert.match(html, /<meta\s+property="og:type"\s+content="website"/);
  assert.match(html, /<meta\s+property="og:url"\s+content="https:\/\/www\.sarbodaya\.com\.np\/"/);
  assert.match(html, new RegExp(`<meta\\s+property="og:image"\\s+content="${OG_IMAGE_URL.replace(/\./g, '\\.')}"`));
  assert.match(html, /<meta\s+property="og:image:width"\s+content="1200"/);
  assert.match(html, /<meta\s+property="og:image:height"\s+content="630"/);
  assert.match(html, /<meta\s+property="og:image:type"\s+content="image\/png"/);
  assert.match(html, /<meta\s+property="og:image:alt"\s+content="[^"]*Ai Sikau[^"]*"/);
  assert.match(html, /<meta\s+name="twitter:card"\s+content="summary_large_image"/);
  assert.match(html, new RegExp(`<meta\\s+name="twitter:image"\\s+content="${OG_IMAGE_URL.replace(/\./g, '\\.')}"`));

  // No uncommented fabricated verification tokens or tracking scripts
  const uncommentedHtml = html.replace(/<!--[\s\S]*?-->/g, '');
  assert.doesNotMatch(uncommentedHtml, /google-site-verification/i);
  assert.doesNotMatch(uncommentedHtml, /msvalidate\.01/i);
  assert.doesNotMatch(uncommentedHtml, /gtag\(|googletagmanager\.com|fbevents\.js/i);
});

test('Social preview image exists in dist/og-image.png with exact 1200x630 PNG dimensions', () => {
  const ogPath = path.join(DIST_DIR, 'og-image.png');
  assert.equal(fs.existsSync(ogPath), true, 'dist/og-image.png must exist after build');
  assert.deepEqual(readPngDimensions(ogPath), { width: 1200, height: 630 });
});

test('robots.txt allows Googlebot, Bingbot, and OAI-SearchBot while disallowing GPTBot', () => {
  const robotsPath = path.join(DIST_DIR, 'robots.txt');
  assert.equal(fs.existsSync(robotsPath), true, 'dist/robots.txt must exist after build');
  const robots = fs.readFileSync(robotsPath, 'utf8');

  assert.match(robots, /User-agent:\s*Googlebot[\s\S]*?Allow:\s*\//);
  assert.match(robots, /User-agent:\s*Bingbot[\s\S]*?Allow:\s*\//);
  assert.match(robots, /User-agent:\s*OAI-SearchBot[\s\S]*?Allow:\s*\//);
  assert.match(robots, /User-agent:\s*ChatGPT-User[\s\S]*?Allow:\s*\//);
  assert.match(robots, /User-agent:\s*GPTBot\s*\nDisallow:\s*\//);
  assert.doesNotMatch(robots, /Disallow:\s*\/assets/i);
  assert.match(robots, new RegExp(`Sitemap:\\s*${CANONICAL_HOME_URL.replace(/\./g, '\\.')}sitemap\\.xml`));
});

test('sitemap.xml is valid XML containing only the canonical public homepage URL', () => {
  const sitemapPath = path.join(DIST_DIR, 'sitemap.xml');
  assert.equal(fs.existsSync(sitemapPath), true, 'dist/sitemap.xml must exist after build');
  const xml = fs.readFileSync(sitemapPath, 'utf8');

  assert.match(xml, /^<\?xml version="1\.0" encoding="UTF-8"\?>/);
  assert.match(xml, /<urlset xmlns="http:\/\/www\.sitemaps\.org\/schemas\/sitemap\/0\.9">/);
  const locs = Array.from(xml.matchAll(/<loc>([^<]+)<\/loc>/g)).map((m) => m[1]);
  assert.deepEqual(locs, [CANONICAL_HOME_URL]);
  assert.equal(locs.some((u) => u.includes('#')), false, 'Sitemap must not contain hash fragments');
});

test('JSON-LD structured data graph is valid, unique, factual, and synced with visible FAQ', () => {
  const html = fs.readFileSync(path.join(DIST_DIR, 'index.html'), 'utf8');
  const scripts = Array.from(
    html.matchAll(/<script\s+type="application\/ld\+json">([\s\S]*?)<\/script>/g)
  );
  assert.equal(scripts.length, 1, 'Expected exactly one JSON-LD script block to prevent duplicate entities');

  const data = JSON.parse(scripts[0][1]) as {
    '@context': string;
    '@graph': Array<Record<string, unknown>>;
  };
  assert.equal(data['@context'], 'https://schema.org');
  assert.ok(Array.isArray(data['@graph']));

  const ids = data['@graph'].map((node) => node['@id']).filter(Boolean);
  assert.equal(new Set(ids).size, ids.length, 'JSON-LD @id values must be unique');

  const org = data['@graph'].find((n) => Array.isArray(n['@type']) && n['@type'].includes('Organization'));
  assert.ok(org, 'Organization node must exist');
  assert.equal(org.url, CANONICAL_HOME_URL);
  assert.equal(org.email, CONTACT_EMAIL);
  assert.ok(Array.isArray(org.alternateName), 'alternateName should list brand spellings');
  for (const name of ['Ai Sikau', 'AI Sikau', 'AI सिकौँ', 'Sarbodaya Tech']) {
    assert.ok((org.alternateName as string[]).includes(name), `Missing alternateName: ${name}`);
  }
  assert.ok(org.brand, 'Organization should declare Ai Sikau brand');
  assert.ok(Array.isArray(org.knowsAbout) && (org.knowsAbout as string[]).length > 0);
  assert.equal('aggregateRating' in org, false, 'Must not fabricate ratings');
  assert.equal('address' in org, false, 'Must not fabricate physical address');

  const coursesList = data['@graph'].find((n) => n['@type'] === 'ItemList') as {
    numberOfItems: number;
    itemListElement: Array<{ item: { url?: string } }>;
  };
  assert.ok(coursesList, 'Course ItemList must exist');
  assert.equal(coursesList.numberOfItems, 3);
  for (const entry of coursesList.itemListElement) {
    assert.equal(entry.item.url, `${CANONICAL_HOME_URL}#levels`);
  }

  const faqNode = data['@graph'].find((n) => n['@type'] === 'FAQPage') as {
    mainEntity: Array<{ name: string; acceptedAnswer: { text: string } }>;
  };
  assert.ok(faqNode, 'FAQPage node must exist');
  assert.equal(faqNode.mainEntity.length, SEO_FAQ_ITEMS.length);
  SEO_FAQ_ITEMS.forEach((item, idx) => {
    assert.equal(faqNode.mainEntity[idx].name, item.schemaQuestion);
    assert.equal(faqNode.mainEntity[idx].acceptedAnswer.text, item.schemaAnswer);
  });
});

test('VIEW_SEO_META keeps titles/descriptions unique and private views noindex, nofollow', () => {
  const entries = Object.entries(VIEW_SEO_META);
  const titles = entries.map(([, m]) => m.title);
  const descs = entries.map(([, m]) => m.description);

  assert.equal(new Set(titles).size, titles.length, 'Every view title must be unique');
  assert.equal(new Set(descs).size, descs.length, 'Every view description must be unique');

  for (const [mode, meta] of entries) {
    if (mode === 'home') {
      assert.equal(meta.robots, 'index, follow');
    } else {
      assert.equal(meta.robots, 'noindex, nofollow', `Expected ${mode} to be noindex, nofollow`);
    }
  }
});

test('vercel.json serves robots.txt, sitemap.xml, og-image.png, and static assets without SPA rewrite capture', () => {
  const vercel = JSON.parse(fs.readFileSync(path.join(ROOT_DIR, 'vercel.json'), 'utf8')) as {
    rewrites: Array<{ source: string; destination: string }>;
    headers: Array<{ source: string; headers: Array<{ key: string; value: string }> }>;
  };
  assert.equal(vercel.rewrites.length, 1);
  const pattern = new RegExp(`^${vercel.rewrites[0].source}$`);

  for (const staticPath of [
    '/robots.txt',
    '/sitemap.xml',
    '/og-image.png',
    '/manifest.webmanifest',
    '/sw.js',
    '/offline.html',
    '/icon.svg',
    '/apple-touch-icon.png',
    '/pwa-512x512.png',
    '/assets/index-abc123.js',
    '/src/assets/images/hero.jpg',
    '/__/auth/handler',
    '/api/health',
  ]) {
    assert.equal(
      pattern.test(staticPath),
      false,
      `Vercel SPA rewrite must NOT intercept ${staticPath}`
    );
  }
  assert.equal(pattern.test('/'), true);
});

test('dist/index.html provides readable crawlable HTML inside #root for non-JS and AI crawlers', () => {
  const html = fs.readFileSync(path.join(DIST_DIR, 'index.html'), 'utf8');
  const rootMatch = html.match(/<div id="root">([\s\S]*)<\/div>\s*<\/body>/);
  assert.ok(rootMatch, 'Expected fallback HTML inside #root');
  const rootHtml = rootMatch[1];
  for (const phrase of [
    'Ai Sikau',
    'AI सिकौँ',
    'Sarbodaya Tech',
    'Nepal',
    'Nepali and English',
    'Basic',
    'Intermediate',
    'Advanced',
    'hello@sarbodayatech.com',
  ]) {
    assert.ok(rootHtml.includes(phrase), `Crawlable fallback HTML missing phrase: ${phrase}`);
  }
  assert.match(rootHtml, /<h1[^>]*>/);
  assert.match(rootHtml, /href="#levels"/);
  assert.match(rootHtml, /href="#faq"/);
  assert.match(rootHtml, /id="faq"/);
  assert.match(rootHtml, /href="#contact"/);
});
