import test, { before } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { load } from './html.ts';

const SITE = 'https://zubair-hussain.github.io/clickcrowd/';
let pages: string[] = [];
const local = (url: string) => `dist/${url.slice(SITE.length).split(/[?#]/)[0]}`;

before(() => {
  for (const t of ['pages', 'space']) execFileSync(process.execPath, ['build.ts', t], { env: { ...process.env, NODE_V8_COVERAGE: '', GOOGLE_SITE_VERIFICATION: 'abc"123' } });
  pages = ['dist/index.html', ...readdirSync('dist', { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => `dist/${d.name}/index.html`).filter(existsSync)];
});

test('every page has a usable title, description, canonical and one h1', () => {
  assert.ok(pages.length >= 4);
  const titles = new Set<string>();
  for (const p of pages) {
    const html = readFileSync(p, 'utf8'), d = load(html);
    const title = d.title, desc = d.querySelector('meta[name=description]')!.getAttribute('content')!;
    assert.ok(title.length >= 20 && title.length <= 65, `${p}: title is ${title.length} characters`);
    assert.ok(desc.length >= 70 && desc.length <= 165, `${p}: description is ${desc.length} characters`);
    titles.add(title);
    const canonical = d.querySelector('link[rel=canonical]')!.getAttribute('href')!;
    assert.equal(canonical, SITE + p.replace('dist/', '').replace('index.html', ''));
    assert.equal(d.querySelectorAll('h1').length, 1, p);
    assert.doesNotMatch(html, /__[A-Z]+__/, 'no unfilled placeholder');
    for (const s of d.querySelectorAll('script[type="application/ld+json"]')) assert.ok(JSON.parse(s.textContent!)['@type']);
    for (const img of d.querySelectorAll('img')) assert.ok(img.hasAttribute('alt'));
  }
  assert.equal(titles.size, pages.length, 'titles are unique');
});

test('every page names a share image that exists and has the stated size', () => {
  for (const p of pages) {
    const d = load(readFileSync(p, 'utf8')), meta = (k: string) => d.querySelector(`meta[property="${k}"],meta[name="${k}"]`)?.getAttribute('content');
    const image = meta('og:image')!, file = readFileSync(local(image));
    assert.equal(meta('twitter:image'), image); assert.equal(meta('twitter:card'), 'summary_large_image');
    assert.ok(meta('og:image:alt')!.length > 20 && meta('og:title') && meta('og:description') && meta('og:url'));
    assert.ok(file.length < 600_000, `${image} is too heavy for chat apps`);
    let i = 2; while (![0xc0, 0xc2].includes(file[i + 1])) i += 2 + file.readUInt16BE(i + 2); // the JPEG part that holds the size
    assert.deepEqual([file.readUInt16BE(i + 7), file.readUInt16BE(i + 5)], [Number(meta('og:image:width')), Number(meta('og:image:height'))]);
  }
});

test('internal links and files exist', () => {
  for (const p of pages) for (const el of load(readFileSync(p, 'utf8')).querySelectorAll('[href],[src]')) {
    const url = new URL(el.getAttribute('href') ?? el.getAttribute('src')!, SITE).href;
    if (!url.startsWith(SITE)) continue;
    const file = local(url);
    assert.ok(existsSync(file.endsWith('/') ? `${file}index.html` : file), `${p} links to missing ${url}`);
  }
});

test('the sitemap lists every page once and never invents a date', () => {
  const xml = readFileSync('dist/sitemap.xml', 'utf8');
  const urls = [...xml.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1]);
  assert.equal(new Set(urls).size, pages.length);
  for (const [, day] of xml.matchAll(/<lastmod>(.*?)<\/lastmod>/g)) assert.match(day, /^\d{4}-\d\d-\d\d$/);
});

test('the verification code is escaped, and the Space build holds only the demo', () => {
  assert.match(readFileSync('dist/index.html', 'utf8'), /google-site-verification" content="abc&quot;123"/);
  assert.ok(existsSync('dist-space/README.md') && existsSync('dist-space/app.js') && !existsSync('dist-space/dataset'));
});
