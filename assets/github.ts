// Draws the picture GitHub shows when the repo is shared: node assets/github.ts
// The figures were painted by Qwen-Image-2512 (Apache-2.0); the rest is drawn here.
import { readFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const W = 1280, H = 640;
const file = (name: string, type: string) => `data:${type};base64,${readFileSync(new URL(name, import.meta.url)).toString('base64')}`;
const scores = JSON.parse(readFileSync(new URL('../model/evaluation.json', import.meta.url), 'utf8'));
const accuracy = `${(scores.clickcrowd_browser_int8.pair_accuracy * 100).toFixed(1)}%`;

/** A small repeatable random number generator, so the torn edge is the same every time. */
const random = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

/** A torn paper edge across the bottom. `lift` raises it, for the gold line behind the paper. */
const torn = (lift: number, seed: number) => {
  const r = random(seed), points: string[] = [];
  for (let x = -10; x <= W + 10; x += 9) {
    const y = 596 - lift + 13 * Math.sin(x / 118 + 1) + 8 * Math.sin(x / 47) - 20 * ((x - W / 2) / (W / 2)) ** 2 + (r() - .5) * 7;
    points.push(`${x} ${y.toFixed(1)}`);
  }
  return `M-10 ${H + 10}L${points.join('L')}L${W + 10} ${H + 10}Z`;
};

const html = `<!doctype html><meta charset="utf-8">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Newsreader:ital,opsz,wght@0,6..72,400;1,6..72,500&family=Inter:wght@400;600&display=block">
<style>
*{margin:0;box-sizing:border-box}
body{width:${W}px;height:${H}px;overflow:hidden;position:relative;color:#fff;font:400 17px/1.45 Inter;background:#14487f}
body>*{position:absolute}
.sky{inset:0;background:radial-gradient(75% 85% at 50% 72%,#1d5fa8 0,#14487f 55%,#0a2c5c 100%)}
.paint{left:50%;bottom:-96px;width:1070px;transform:translateX(-50%);-webkit-mask:linear-gradient(90deg,transparent 0,#000 13%,#000 87%,transparent),linear-gradient(transparent 12%,#000 27%);-webkit-mask-composite:source-in}
.dots{inset:0;background:radial-gradient(circle,#9cc4f5 1px,transparent 1.5px) 0 0/9px 9px;opacity:.3}
.dots.l{-webkit-mask:radial-gradient(42% 60% at 0 30%,#000,transparent)}.dots.r{-webkit-mask:radial-gradient(42% 60% at 100% 45%,#000,transparent)}
.brand{left:48px;top:30px;display:flex;align-items:center;gap:11px;font:500 27px/1 Newsreader}.brand img{width:32px;height:32px}
.tag{right:48px;top:27px;color:#14305c;background:#f7dd8d;font-weight:600;font-size:14px;letter-spacing:.06em;padding:10px 24px;
 -webkit-mask:radial-gradient(circle 7px at 0 0,transparent 98%,#000) 0 0/51% 51% no-repeat,radial-gradient(circle 7px at 100% 0,transparent 98%,#000) 100% 0/51% 51% no-repeat,radial-gradient(circle 7px at 0 100%,transparent 98%,#000) 0 100%/51% 51% no-repeat,radial-gradient(circle 7px at 100% 100%,transparent 98%,#000) 100% 100%/51% 51% no-repeat}
h1{left:0;right:0;top:78px;text-align:center;font:400 93px/1 Newsreader;font-optical-sizing:auto;letter-spacing:-.035em}
h1 em{color:#f9e08f;font-weight:500}
.say{left:48px;top:330px;width:240px;font-size:18px;text-wrap:balance}
.num{right:48px;top:318px;width:216px;text-align:center;font-size:16px;line-height:1.35;text-wrap:balance}.num b{display:block;font:400 66px/1 Newsreader;letter-spacing:-.03em;margin-bottom:6px;color:#f9e08f}
svg{left:0;top:0}
</style>
<div class="sky"></div><div class="dots l"></div><div class="dots r"></div>
<img class="paint" src="${file('github-painting.jpg', 'image/jpeg')}">
<div class="brand"><img src="${file('../public/favicon.svg', 'image/svg+xml')}">ClickCrowd</div>
<div class="tag">FREE AND OPEN SOURCE</div>
<h1>Which page title<br>gets <em>the click?</em></h1>
<p class="say">Type two titles. A model trained on real headline tests picks the likely winner.</p>
<p class="num"><b>${accuracy}</b>right on new tests with a clear winner</p>
<svg width="${W}" height="${H}"><path d="${torn(7, 21)}" fill="#e3bf62"/><path d="${torn(0, 77)}" fill="#fdf8ec"/></svg>`;

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 2 });
await page.setContent(html, { waitUntil: 'networkidle' });
await page.evaluate(() => document.fonts.ready);
await page.screenshot({ path: 'assets/github.jpg', type: 'jpeg', quality: 94 });
await browser.close();
