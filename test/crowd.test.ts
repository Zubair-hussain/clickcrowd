import test from 'node:test';
import assert from 'node:assert/strict';
import { BOTS, CROWD, CTR, clickTable, lookChance, makeCrowd, simulate, type Page } from '../src/crowd.ts';
import { suggestTitles, trimTo, TITLE_MAX } from '../src/titles.ts';

test('bot shares add up to the whole crowd', () => {
  assert.ok(Math.abs(BOTS.reduce((s, b) => s + b.share, 0) - 1) < 1e-9);
  const { type } = makeCrowd();
  assert.equal(type.length, CROWD);
  BOTS.forEach((b, t) => assert.equal(type.filter((x) => x === t).length, b.share * CROWD));
});

test('an average title gets the published click rate at every position', () => {
  for (const page of ['all', 'aiOverview'] as Page[]) {
    const table = clickTable(page);
    CTR[page].forEach((rate, i) => {
      assert.ok(Math.abs(BOTS.reduce((s, b, t) => s + b.share * table[t][i], 0) - rate) < 1e-12);
      BOTS.forEach((b, t) => assert.ok(table[t][i] / lookChance(b, i + 1) < 0.5, 'click chance after looking stays a real probability'));
      let clicks = 0;
      for (let seed = 1; seed <= 20; seed++) clicks += simulate(makeCrowd(CROWD, seed), i + 1, page, 0).clicks;
      const n = 20 * CROWD, se = Math.sqrt(rate * (1 - rate) / n);
      assert.ok(Math.abs(clicks / n - rate) < 4 * se, `${page} position ${i + 1}: ${clicks / n} vs ${rate}`);
    });
  }
});

test('a better title never loses clicks, and the crowd is repeatable', () => {
  const crowd = makeCrowd();
  const runs = [-0.4, -0.1, 0, 0.1, 0.4].map((a) => simulate(crowd, 1, 'all', a).clicks);
  assert.deepEqual(runs, [...runs].sort((a, b) => a - b));
  assert.ok(runs[4] > runs[2] * 1.2);
  assert.equal(simulate(makeCrowd(), 1, 'all', 0).clicks, runs[2]);
});

test('results add up', () => {
  const r = simulate(makeCrowd(), 3, 'aiOverview', 0.2);
  assert.equal(r.byType.reduce((s, t) => s + t.clicks, 0), r.clicks);
  assert.equal(r.outcome.filter((x) => x === 2).length, r.clicks);
  assert.ok(r.byType.every((t) => t.clicks <= t.looked && t.looked <= t.people));
});

test('suggested titles are new, short and add no numbers', () => {
  for (const t of ['Best Running Shoes for Flat Feet | ShoeShop', 'How to fix a slow website', 'Home', '', 'Technical SEO: A Complete Guide to Crawling, Indexing and Rendering for Large Websites - Acme']) {
    const s = suggestTitles(t);
    assert.equal(new Set(s.map((x) => x.toLowerCase())).size, s.length);
    assert.ok(s.every((x) => x !== t && x.length <= TITLE_MAX + 10));
    if (!/\d/.test(t)) assert.ok(s.every((x) => !/\d/.test(x)));
  }
  assert.ok(trimTo('word '.repeat(40)).length <= TITLE_MAX);
});
