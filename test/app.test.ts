import test, { before, mock } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Window } from 'happy-dom';

const window = new Window({ url: 'http://localhost/?title=Old+%3Cb%3Etitle%3C%2Fb%3E&compare=New+title&position=2', width: 1200, height: 900 });
const document = window.document;
let scores = [0, 0.3];
let fail = false;
let drawn = 0;
const said: string[] = [], bar: unknown[] = [];

const $ = (id: string) => document.getElementById(id)!;
const input = (id: string) => $(id) as unknown as HTMLInputElement;
const settle = () => new Promise((r) => setTimeout(r, 60));
const submit = async () => { $('form').dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true })); await settle(); };

before(async () => {
  const html = readFileSync(new URL('../src/index.html', import.meta.url), 'utf8');
  document.body.innerHTML = html.slice(html.indexOf('<body>') + 6, html.indexOf('</body>')).replace(/<script[\s\S]*?<\/script>/g, '');
  const pen = { scale() {}, beginPath() {}, moveTo() {}, arc() { drawn++; }, fill() {}, fillStyle: '' };
  (window.HTMLCanvasElement.prototype as unknown as { getContext: () => unknown }).getContext = () => pen;
  (window.Element.prototype as unknown as { scrollIntoView: () => void }).scrollIntoView = () => {};
  const matchMedia = (q: string) => ({ matches: q.includes('reduced-motion'), addEventListener() {} });
  Object.assign(window, { matchMedia });
  for (const [k, v] of Object.entries({
    window, document, matchMedia, location: window.location, innerWidth: 1200, devicePixelRatio: 1,
    getComputedStyle: window.getComputedStyle.bind(window), addEventListener: window.addEventListener.bind(window),
    requestAnimationFrame: (f: (t: number) => void) => setTimeout(() => f(performance.now()), 0), cancelAnimationFrame: clearTimeout,
  })) Object.defineProperty(globalThis, k, { value: v, configurable: true, writable: true });
  mock.module('../src/score.ts', {
    namedExports: {
      loadModel: async (p: (n: number) => void) => { p(0.25); said.push($('status').textContent!); p(0.5); said.push($('status').textContent!); bar.push(input('progress').value); if (fail) throw new Error('offline'); },
      scoreTitles: async (t: string[]) => t.map((_, i) => scores[i] ?? 0),
    },
  });
  // happy-dom picks the wrong option for a `selected` attribute, so set it as a browser would.
  input('position').value = '3';
  await import('../src/app.ts');
});

test('a link can fill in the titles and position, as plain text', () => {
  assert.equal(input('current').value, 'Old <b>title</b>');
  assert.equal(document.querySelector<never>('.try')!['value'], 'New title');
  assert.equal(input('position').value, '2');
  assert.equal(document.querySelector('main b')?.textContent === 'title', false);
  input('current').value = 'Best Running Shoes for Flat Feet | ShoeShop';
  (document.querySelector('.try') as unknown as HTMLInputElement).value = 'The Running Shoes That Finally Stopped My Flat Feet Hurting';
  input('position').value = '3';
});

test('shows five bot types that add up to 10,000 people', () => {
  assert.equal(document.querySelectorAll('.bot').length, 5);
  assert.ok(drawn >= 10_000);
  assert.match(document.querySelector('.stat')!.textContent!, /3,500 of 10,000/);
});

test('a clearly better title is named the winner', async () => {
  scores = [0, 0.3];
  await submit();
  assert.equal(($('results') as unknown as HTMLElement).hidden, false);
  assert.match($('verdict').textContent!, /The model prefers "The Running Shoes/);
  assert.equal($('impressions').textContent, '10,000');
  assert.equal($('pos').textContent, '3.0');
  assert.equal(document.querySelectorAll('#list button').length, 2);
  assert.match(document.querySelector('.stat')!.textContent!, /clicked/);
});

test('the quoted average is the published one', async () => {
  await submit();
  assert.match($('basis').textContent!, /average click rate at position 3 \(3\.89%\)/);
});

test('the download is announced once, with a bar for the moving part', async () => {
  said.length = 0; bar.length = 0;
  await submit();
  assert.equal(new Set(said).size, 1);
  assert.equal(Number(bar[0]), 0.5);
  assert.equal($('progress').hasAttribute('hidden'), true);
});

test('a tiny difference is called a tie', async () => {
  scores = [0, 0.01];
  await submit();
  assert.match($('verdict').textContent!, /No clear winner/);
  assert.doesNotMatch($('list').textContent!, /%/, 'a tie shows no percentage to compare');
});

test('a current title that is far ahead is named the winner', async () => {
  scores = [0.6, 0];
  await submit();
  assert.match($('verdict').textContent!, /Keep your current title/);
});

test('each title can be opened to see its own crowd', async () => {
  scores = [0, 0.3];
  await submit();
  const [first] = document.querySelectorAll('#list button');
  (first as unknown as HTMLButtonElement).click();
  assert.equal(first.getAttribute('aria-pressed'), 'true');
  assert.match($('crowd-for').textContent!, /Best Running Shoes/);
});

test('suggestions fill the boxes, or explain why there are none', () => {
  input('current').value = 'Best Running Shoes for Flat Feet | ShoeShop';
  ($('suggest') as unknown as HTMLButtonElement).click();
  assert.equal(document.querySelector<never>('.try')!['value'], 'Best Running Shoes for Flat Feet');
  input('current').value = 'Dentist in Lahore';
  ($('suggest') as unknown as HTMLButtonElement).click();
  assert.match($('status').textContent!, /write your own version/);
});

test('the crowd is only redrawn when the width changes', async () => {
  const wait = () => new Promise((r) => setTimeout(r, 200));
  drawn = 0;
  window.dispatchEvent(new window.Event('resize'));
  await wait();
  assert.equal(drawn, 0, 'a phone hiding its address bar keeps the width');
  Object.assign(globalThis, { innerWidth: 500 });
  window.dispatchEvent(new window.Event('resize'));
  await wait();
  assert.ok(drawn >= 10_000);
});

test('an empty title and a failed download are explained', async () => {
  input('current').value = ' ';
  await submit();
  assert.match($('status').textContent!, /Type your page title first/);
  input('current').value = 'Dentist in Lahore';
  fail = true;
  await submit();
  assert.match($('status').textContent!, /could not be loaded/);
  assert.equal(input('run').disabled, false);
  fail = false;
});

test('a title on its own gets the average for its position', async () => {
  document.querySelectorAll('.try').forEach((t) => { (t as unknown as HTMLInputElement).value = ''; });
  await submit();
  assert.match($('verdict').textContent!, /an average result gets about/);
});
