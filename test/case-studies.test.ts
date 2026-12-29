import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { byline, caseChart, guess, habitCsv, habitTable, shareLinks, type Results } from '../src/case-studies.ts';
import { load } from './html.ts';

const results: Results = JSON.parse(readFileSync('src/case-studies.json', 'utf8'));
const page = readFileSync('pages/case-studies.md', 'utf8');

test('each chart shows every headline, best first, with the right rate', () => {
  for (const c of Object.values(results.cases)) {
    const items = [...load(caseChart(c)).querySelectorAll('li')];
    assert.equal(items.length, c.headlines.length);
    assert.equal(items[0].className, 'won');
    items.forEach((li, i) => assert.equal(li.querySelector('b')!.textContent, `${(100 * c.headlines[i].clicks / c.headlines[i].views).toFixed(2)}%`));
    const rates = c.headlines.map((h) => h.clicks / h.views);
    assert.deepEqual(rates, rates.toSorted((a, b) => b - a));
  }
});

test('the gaps named in the text match the data', () => {
  const gap = (name: string) => { const h = results.cases[name].headlines, r = (x: typeof h[0]) => x.clicks / x.views; return (r(h[0]) / r(h.at(-1)!)).toFixed(1); };
  assert.deepEqual([gap('map'), gap('list'), gap('dance')], ['2.3', '3.6', '4.2']);
  for (const g of ['2.3', '3.6', '4.2']) assert.ok(page.includes(`${g} times the clicks`));
  assert.equal(Math.max(...Object.keys(results.cases).map((k) => Number(gap(k)))), 4.2);
});

test('the quiz hides the answer until asked', () => {
  const d = load(guess(results.cases.map));
  assert.match(d.querySelector('details')!.textContent!, /B won\. 2\.94%.*1\.27%/);
  assert.ok(!d.querySelector('details')!.hasAttribute('open'));
});

test('habits that did not hold up are grey, and zero has no sign', () => {
  const rows = [...load(habitTable(results.habits)).querySelectorAll('tbody tr')];
  assert.equal(rows.length, 17);
  rows.forEach((r, i) => assert.equal(r.querySelector('i')!.className === 'flat', !results.habits[i].held));
  assert.ok(!rows.some((r) => /[+−]0%/.test(r.textContent!)));
  assert.equal(habitCsv(results.habits).trim().split('\n').length, 18);
});

test('text is escaped, share links are encoded, and the byline shows an update only when there is one', () => {
  assert.ok(caseChart({ test: 't', date: '2014-01-02', headlines: [{ title: '<b>"A" & B', clicks: 1, views: 2 }] }).includes('&lt;b>&quot;A&quot; &amp; B'));
  assert.match(shareLinks('https://a.b/c?d', 'x & y'), /text=x%20%26%20y&amp;url=https%3A%2F%2Fa\.b%2Fc%3Fd/);
  assert.doesNotMatch(byline('2026-12-30', '2026-12-30'), /updated/);
  assert.match(byline('2026-12-30', '2027-01-02'), /updated <time datetime="2027-01-02">2 January 2027/);
});
