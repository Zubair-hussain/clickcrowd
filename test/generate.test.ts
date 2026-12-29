import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { CROWD, CTR } from '../src/crowd.ts';

test('the generator writes one row per person and page, at the published click rates', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'clickcrowd-'));
  try {
    const pages = Array.from({ length: 60 }, (_, i) => ({ kind: i % 2 ? 'aiOverview' : 'all', appeal: Array(10).fill(0) }));
    writeFileSync(join(dir, 'pages.json'), JSON.stringify(pages));
    process.argv = [process.argv[0], 'generate.ts', join(dir, 'pages.json'), join(dir, 'out')];
    await import('../src/generate.ts');
    const seen = readFileSync(join(dir, 'out/seen.u8')), clicked = readFileSync(join(dir, 'out/clicked.u8'));
    assert.equal(seen.length, 60 * CROWD);
    assert.equal(clicked.length, seen.length);
    assert.ok(clicked.every((c, i) => c <= seen[i]), 'nobody clicks a result they did not see');
    let first = 0;
    for (let p = 0; p < 60; p += 2) for (let i = 0; i < CROWD; i++) if (clicked[p * CROWD + i] === 1) first++;
    const n = 30 * CROWD, rate = CTR.all[0];
    assert.ok(Math.abs(first / n - rate) < 4 * Math.sqrt((rate * (1 - rate)) / n));
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
