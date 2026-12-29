/**
 * Sends the whole crowd to thousands of made-up results pages: pages × 10,000 searches.
 * usage: node src/generate.ts pages.json OUT_DIR
 * Writes one small binary column file per field. training/pack_searches.py turns them into Parquet.
 */
import { closeSync, mkdirSync, openSync, readFileSync, writeSync } from 'node:fs';
import { join } from 'node:path';
import { BOTS, CROWD, clickChance, clickTable, lookChance, makeCrowd, rng, type Page } from './crowd.ts';

const [input, out] = process.argv.slice(2);
const pages: { kind: Page; appeal: number[] }[] = JSON.parse(readFileSync(input, 'utf8'));
mkdirSync(out, { recursive: true });

const crowd = makeCrowd();
const tables = { all: clickTable('all'), aiOverview: clickTable('aiOverview') };
const look = BOTS.map((b) => Array.from({ length: 10 }, (_, i) => lookChance(b, i + 1)));
const seenFile = openSync(join(out, 'seen.u8'), 'w'), clickFile = openSync(join(out, 'clicked.u8'), 'w');

pages.forEach(({ kind, appeal }, id) => {
  const rand = rng(1_000_003 * (id + 1));
  const chance = BOTS.map((b, t) => appeal.map((a, i) => clickChance(tables[kind][t][i], b, a) / look[t][i]));
  const seen = new Uint8Array(CROWD), clicked = new Uint8Array(CROWD);
  for (let i = 0; i < CROWD; i++) {
    const t = crowd.type[i], u = rand();
    let depth = 1;
    while (depth < 10 && u < look[t][depth]) depth++;
    seen[i] = depth;
    let left = rand();
    for (let p = 0; p < depth; p++) { left -= chance[t][p]; if (left < 0) { clicked[i] = p + 1; break; } }
  }
  writeSync(seenFile, seen); writeSync(clickFile, clicked);
});
closeSync(seenFile); closeSync(clickFile);
console.log(JSON.stringify({ pages: pages.length, searches: pages.length * CROWD }));
