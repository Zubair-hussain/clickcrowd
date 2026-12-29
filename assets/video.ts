/**
 * Draws the explanation video from the real simulator, the real demo and the real test scores. Needs ffmpeg,
 * a built site in dist/ and the model in dist/model/.
 *   node assets/video.ts                 the whole video
 *   node assets/video.ts --at 3,8,12 DIR only these moments, as pictures
 */
import { spawn, execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium, type Page } from '@playwright/test';
import { BOTS, makeCrowd, simulate } from '../src/crowd.ts';
import { soundtrack, type Cue } from './audio.ts';
import { H, W, background, bot, moving } from './scene.ts';

const FPS = 30, LENGTH = 51, WORKERS = 4;
const S = { hook: 0, test: 4.6, data: 14, crowd: 20.6, demo: 28.6, score: 38.4, end: 45 };
const font = readFileSync('public/lexend.woff2').toString('base64'), logo = readFileSync('public/favicon.svg', 'utf8');
const scores = JSON.parse(readFileSync('model/evaluation.json', 'utf8'));
const right = (k: string) => scores[k].pair_accuracy * 100;
const crowd = makeCrowd(), result = simulate(crowd, 3, 'all', 0);
const browser = await chromium.launch();

/** The real demo, running the real model. */
async function captureDemo(): Promise<{ form: string; done: string; doneHeight: number; button: { x: number; y: number }; resultY: number }> {
  const server = spawn(process.execPath, ['serve.ts', '8833'], { stdio: 'ignore' });
  await new Promise((r) => setTimeout(r, 900));
  try {
    const p = await browser.newPage({ viewport: { width: 1000, height: 640 }, deviceScaleFactor: 1.6 });
    await p.goto('http://127.0.0.1:8833/?embed=1&local-model');
    await p.evaluate(() => document.fonts.ready);
    const shot = async () => `data:image/jpeg;base64,${(await p.screenshot({ fullPage: true, type: 'jpeg', quality: 92 })).toString('base64')}`;
    const form = await shot(), b = (await p.locator('#run').boundingBox())!;
    await p.locator('#run').click();
    await p.locator('#results').waitFor({ state: 'visible', timeout: 60_000 });
    await p.waitForTimeout(2500);
    const resultY = (await p.evaluate(() => document.getElementById('results')!.getBoundingClientRect().top + scrollY));
    return { form, done: await shot(), doneHeight: await p.evaluate(() => document.documentElement.scrollHeight), button: { x: b.x + b.width / 2, y: b.y + b.height / 2 }, resultY };
  } finally { server.kill(); }
}

async function paint(): Promise<string> {
  const p = await browser.newPage({ viewport: { width: 1980, height: 1080 } });
  await p.setContent(`<body style="margin:0"><svg width="1980" height="1080" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">${background()}</svg>`);
  const png = (await p.screenshot({ type: 'jpeg', quality: 95 })).toString('base64');
  await p.close();
  return `data:image/jpeg;base64,${png}`;
}

const [demo, sky] = await Promise.all([captureDemo(), paint()]);
const card = (title: string, cls: string, at: number) => `<div class="card ${cls}" data-in="${at}"><small><i></i>upworthy.com</small><b>${title}</b><s></s><s class="short"></s></div>`;
const bar = (label: string, value: number, at: number, best = false) => `<div class="row${best ? ' best' : ''}" data-in="${at}"><span>${label}</span><div><i data-grow="${at + .2}" style="width:${value}%"></i></div><b data-count="${value.toFixed(1)}" data-at="${at + .2}" data-after="%">0</b></div>`;

const html = `<!doctype html><meta charset="utf-8"><style>
@font-face{font-family:Lexend;src:url(data:font/woff2;base64,${font});font-weight:100 900}
*{box-sizing:border-box;margin:0;padding:0}body{width:1920px;height:1080px;overflow:hidden;background:#3b1838;font-family:Lexend;color:#fff}
#sky,#boat{position:absolute;left:-12px;top:0;width:1980px;height:1080px}#dim{position:absolute;inset:0;background:linear-gradient(120deg,#331433,#5a2547 60%,#7b3650)}
section{position:absolute;inset:0;padding:96px 130px}h1{font-size:92px;line-height:1.1;letter-spacing:-.02em;font-weight:700}h2{font-size:64px;line-height:1.2;letter-spacing:-.015em;font-weight:650}
p{font-size:38px;line-height:1.45;color:#ffe6d6}.gold{color:#ffd98c}
#test,#data,#score{display:flex;flex-direction:column;justify-content:center}#hook h1{width:700px;font-size:78px;text-shadow:0 3px 16px rgba(40,12,40,.6)}#hook,#end{padding:110px 84px}
.pair{display:grid;grid-template-columns:1fr 1fr;gap:56px;margin:52px 0 46px}
.card{background:#fff;color:#0b2a63;border-radius:26px;padding:40px 44px;box-shadow:0 18px 50px rgba(20,4,24,.35);min-height:270px}
.card small{display:flex;gap:14px;align-items:center;font-size:25px;color:#53669a}.card small i{width:30px;height:30px;border-radius:50%;background:#c5cde2}
.card b{display:block;font-size:41px;line-height:1.28;color:#1a56d6;font-weight:600;margin:18px 0 24px}.card s{display:block;height:12px;border-radius:6px;background:#dde3f1;margin-top:12px}.card .short{width:70%}
.tally{display:grid;grid-template-columns:1fr 1fr;gap:56px}.tally b{font-size:78px;font-weight:700}.tally span{font-size:34px;color:#ffe6d6;margin-left:18px}
.tally div>i{display:block;height:20px;border-radius:10px;margin-top:14px;background:#b9a3bd;transform-origin:left}.tally .win b{color:#ffd98c}.tally .win i{background:#ffb62e}
#test p.sum{margin-top:44px}
.nums{display:grid;grid-template-columns:repeat(3,1fr);gap:50px;margin-top:90px}.nums b{display:block;font-size:112px;font-weight:700;letter-spacing:-.03em;color:#ffd98c}.nums span{font-size:38px;color:#ffe6d6}#data p{margin-top:96px;width:1500px}
#dots{position:absolute;left:690px;top:262px;width:1100px;height:760px}.types{position:absolute;left:130px;top:262px}.types>div{position:absolute;left:0;height:134px;width:560px;display:flex;align-items:center;gap:26px}
.types svg{width:92px;height:134px;overflow:visible;flex:none}.types b{font-size:40px;display:block;font-weight:600}.types span{font-size:29px;color:#ffe6d6}
.window{position:absolute;left:360px;top:236px;width:1200px;height:768px;border-radius:24px;overflow:hidden;box-shadow:0 26px 80px rgba(20,4,24,.55);background:#ebeef3}.window img{position:absolute;left:0;top:0;width:1200px}
#pointer{position:absolute;left:0;top:0;width:120px;height:120px;overflow:visible}
.row{display:grid;grid-template-columns:560px 1fr 210px;gap:34px;align-items:center;margin-top:40px;font-size:40px}.row div{height:56px;background:rgba(255,255,255,.1);border-radius:14px;overflow:hidden}.row i{display:block;height:100%;background:#b9a3bd;border-radius:14px;transform-origin:left}
.row b{font-size:50px;font-weight:650}.best{font-weight:650}.best i{background:#ffb62e}.best b{color:#ffd98c}#score p{margin-top:56px;font-size:34px}
#end .logo svg{width:100px;height:100px;display:block}#end h1{margin:34px 0 10px;font-size:100px}#end h2{font-size:46px}#end p{margin-top:24px;font-size:33px;line-height:1.5;text-shadow:0 2px 10px rgba(40,12,40,.6)}#end .url{position:absolute;left:84px;bottom:76px;font-size:36px;color:#fff;font-weight:600;line-height:1.6}
</style>
<img id="sky" src="${sky}"><svg id="boat" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none"></svg><div id="dim"></div>
<section id="hook" data-scene="${S.hook},${S.test}"><h1 data-in="0.15">Two titles.<br>Same page.</h1><h1 class="gold" data-in="1.2" style="margin-top:34px">Which one gets the click?</h1></section>
<section id="test" data-scene="${S.test},${S.data}"><h2 data-in="${S.test + .1}">A real test: same story, same picture, two titles</h2>
<div class="pair">${card('Two Lives. Same Planet. Completely Different Worlds.', '', S.test + .5)}${card('Split Screen Look At Growing Up Rich Vs. Growing Up Poor', '', S.test + .8)}</div>
<div class="tally" ><div data-in="${S.test + 3}"><b data-count="56" data-at="${S.test + 3.1}">0</b><span>clicks from 2,681 people</span><i data-grow="${S.test + 3.1}" style="width:39%"></i></div>
<div class="win" data-in="${S.test + 3.2}"><b data-count="143" data-at="${S.test + 3.3}">0</b><span>clicks from 2,680 people</span><i data-grow="${S.test + 3.3}" style="width:100%"></i></div></div>
<p class="sum" data-in="${S.test + 5.2}">The title that says what you'll see got more than twice the clicks.</p></section>
<section id="data" data-scene="${S.data},${S.crowd}"><h2 data-in="${S.data + .1}">ClickCrowd learned from thousands of tests like it</h2>
<div class="nums"><div data-in="${S.data + .5}"><b data-count="10846" data-at="${S.data + .5}">0</b><span>real tests</span></div><div data-in="${S.data + .8}"><b data-count="45810" data-at="${S.data + .8}">0</b><span>headlines</span></div><div data-in="${S.data + 1.1}"><b data-count="169" data-at="${S.data + 1.1}" data-after="M">0</b><span>times shown to people</span></div></div>
<p data-in="${S.data + 2.8}">So it can compare your titles before you publish them.</p></section>
<section id="crowd" data-scene="${S.crowd},${S.demo}"><h2 data-in="${S.crowd + .1}">Then 10,000 simulated searchers react</h2><div class="types" id="types"></div><canvas id="dots" width="1100" height="760"></canvas></section>
<section id="demo" data-scene="${S.demo},${S.score}"><h2 data-in="${S.demo + .1}" id="step" style="text-align:center"></h2><div class="window" data-in="${S.demo + .3}"><img id="form" src="${demo.form}"><img id="done" src="${demo.done}"></div>
<svg id="pointer" viewBox="0 0 120 120"><path d="M4 4V92L25 72L40 107L58 99L44 65H72Z" fill="#fff" stroke="#0b2a63" stroke-width="7" stroke-linejoin="round"/></svg></section>
<section id="score" data-scene="${S.score},${S.end}"><h2 data-in="${S.score + .1}">How often does it pick the better headline?</h2>
<div style="margin-top:64px">${bar('Coin toss', 50, S.score + .5)}${bar('Pick the longer one', right('longer_title_wins'), S.score + .75)}${bar('Simple word counting', right('tfidf_ridge'), S.score + 1)}${bar('ClickCrowd', right('clickcrowd_browser_int8'), S.score + 1.4, true)}</div>
<p data-in="${S.score + 2.6}">Measured on ${scores.test_tests.toLocaleString('en')} tests it had never seen, on pairs with a clear winner.</p></section>
<section id="end" data-scene="${S.end},${LENGTH + 1}"><div data-in="${S.end + .1}" class="logo">${logo}</div><h1 data-in="${S.end + .2}">ClickCrowd</h1><h2 class="gold" data-in="${S.end + .4}">Free, in your browser</h2><p data-in="${S.end + .7}">Results are estimates,<br>not Google data.</p>
<div class="url" data-in="${S.end + 1}">zubair-hussain.github.io/clickcrowd<br><span class="gold">Made by Zubair Hussain · zubairhussain.xyz</span></div></section>`;

const types = BOTS.map((b, t) => ({ name: b.name, share: Math.round(b.share * 100), people: [...crowd.type.keys()].filter((i) => crowd.type[i] === t).map((p) => result.outcome[p]) }));
const cues: Cue[] = [{ at: 1.3, kind: 'splash' }, { at: 1.4, kind: 'whoosh' }, { at: 2.75, kind: 'pop' }, { at: 2.8, kind: 'splash' }, ...Object.values(S).slice(1).map((at) => ({ at: at - .2, kind: 'whoosh' as const, gain: .6 })),
  { at: S.test + .55, kind: 'pop' }, { at: S.test + .85, kind: 'pop' }, { at: S.test + 4.3, kind: 'chime' }, ...[0, 1, 2, 3, 4].map((i) => ({ at: S.crowd + .6 + i * .35, kind: 'pop' as const, gain: .7 })),
  { at: S.demo + 2.6, kind: 'click' }, { at: S.demo + 3.1, kind: 'chime', gain: .7 }, { at: S.score + 2.4, kind: 'chime' }, { at: S.end + 1.3, kind: 'splash', gain: .8 }, { at: S.end + 2.75, kind: 'pop' }, { at: S.end + 2.8, kind: 'splash' }];

async function open(): Promise<Page> {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  await page.setContent(html);
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(({ types, S, demo }) => {
    const $ = (id: string) => document.getElementById(id)!, clamp = (x: number) => Math.max(0, Math.min(1, x)), out = (x: number) => 1 - (1 - clamp(x)) ** 3, both = (x: number) => { const t = clamp(x); return t * t * (3 - 2 * t); };
    // one block of dots for each type, as wide as its share of the crowd
    const CELL = 6.25, ROWS = 20, STEP = 152;
    const blocks = types.map((t, i) => ({ ...t, at: i * STEP + 8, columns: Math.ceil(t.people.length / ROWS) }));
    const ctx = ($('dots') as unknown as HTMLCanvasElement).getContext('2d')!;
    $('types').innerHTML = blocks.map((b, i) => `<div data-in="${S.crowd + .6 + i * .35}" data-row="${i}" style="top:${i * STEP}px"><svg viewBox="-46 -58 92 134"></svg><div><b>${b.name}</b><span>${b.share}% of the crowd</span></div></div>`).join('');
    const timed = [...document.querySelectorAll<HTMLElement>('[data-in]')], scenes = [...document.querySelectorAll<HTMLElement>('[data-scene]')], counts = [...document.querySelectorAll<HTMLElement>('[data-count]')], grows = [...document.querySelectorAll<HTMLElement>('[data-grow]')];
    Object.assign(window, { seek(t: number, boat: string, bots: string[]) {
      for (const s of scenes) { const [a, b] = s.dataset.scene!.split(',').map(Number), o = Math.min(a ? both((t - a + .15) / .3) : 1, 1 - both((t - b + .15) / .3)); s.style.display = o > 0 ? '' : 'none'; s.style.opacity = String(o); }
      for (const e of timed) { const p = out((t - Number(e.dataset.in)) / .55); e.style.opacity = String(p); e.style.transform = `translateY(${((1 - p) * 34).toFixed(2)}px)`; }
      for (const e of counts) { const to = Number(e.dataset.count), v = to * out((t - Number(e.dataset.at)) / 1.2); e.textContent = (to % 1 ? v.toFixed(1) : Math.round(v).toLocaleString('en')) + (e.dataset.after ?? ''); }
      for (const e of grows) e.style.transform = `scaleX(${out((t - Number(e.dataset.grow)) / 1.2)})`;
      const plain = Math.min(both((t - S.test + .2) / .4), 1 - both((t - S.end + .2) / .4)); $('dim').style.opacity = String(plain);
      $('boat').innerHTML = boat;
      if (t > S.crowd - .3 && t < S.demo + .3) {
        document.querySelectorAll('#types svg').forEach((s, i) => { s.innerHTML = bots[i]; });
        ctx.clearRect(0, 0, 1100, 760);
        blocks.forEach((b, i) => { const seen = clamp((t - S.crowd - .7 - i * .35) / .7), hit = clamp((t - S.crowd - 3.2 - i * .12) / .9); b.people.forEach((o, k) => {
          const c = Math.floor(k / ROWS), row = k % ROWS; if (c / b.columns > seen) return;
          const on = o === 2 && ((k * 7919) % 997) / 997 < hit; ctx.fillStyle = on ? '#ffc545' : 'rgba(255,226,214,.34)'; ctx.beginPath(); ctx.arc((c + .5) * CELL, b.at + (row + .5) * CELL, on ? 4 : 1.9, 0, 7); ctx.fill(); }); });
      }
      const d = t - S.demo, k = 1.2, press = d > 2.6 && d < 2.85;
      $('step').textContent = d < 2.9 ? 'Type your title and another way to write it' : d < 6.1 ? 'See which one it expects to win' : 'And how each type of searcher reacted';
      const first = Math.max(0, demo.button.y * k - 560), scroll = first + (demo.resultY * k - 24 - first) * both((d - 3) / .8) + (Math.min(560 * k, demo.doneHeight * k - 768 - demo.resultY * k)) * both((d - 5.9) / 1.4);
      $('form').style.opacity = d < 2.95 ? '1' : '0'; $('done').style.opacity = d < 2.95 ? '0' : '1';
      for (const id of ['form', 'done']) $(id).style.transform = `translateY(${-(d < 1.1 ? 0 : d < 3 ? first * both((d - 1.1) / .6) : scroll)}px)`;
      const go = both((d - 1.3) / 1.1), bx = 360 + demo.button.x * k, by = 236 + demo.button.y * k - first;
      $('pointer').style.transform = `translate(${1700 + (bx - 1700) * go}px,${1020 + (by - 1020) * go}px) scale(${press ? .8 : 1})`; $('pointer').style.opacity = String(Math.min(clamp((d - 1.1) / .3), 1 - clamp((d - 3.2) / .3)));
    } });
  }, { types, S, demo });
  return page;
}
async function draw(page: Page, t: number): Promise<Buffer> {
  const end = t - S.end, boat = t < S.test + .3 ? moving(t, '10,000 SEARCHERS') : end > -.3 ? moving(Math.min(4.2, Math.max(0, end)), '10,000 SEARCHERS') : '';
  const bots = t > S.crowd - .3 && t < S.demo + .3 ? [0, 1, 2, 3, 4].map((i) => bot(i, t, t > S.crowd + 3.6 && t < S.crowd + 6 ? 1 : 0)) : [];
  await page.evaluate(([a, b, c]) => (window as unknown as { seek(t: number, s: string, b: string[]): void }).seek(a as number, b as string, c as string[]), [t, boat, bots] as const);
  return page.screenshot({ type: 'jpeg', quality: 95 });
}

const only = process.argv.indexOf('--at');
if (only > 0) {
  const page = await open(), { writeFileSync } = await import('node:fs');
  for (const t of process.argv[only + 1].split(',').map(Number)) writeFileSync(join(process.argv[only + 2], `v${String(t).padStart(5, '0')}.jpg`), await draw(page, t));
} else {
  const dir = mkdtempSync(join(tmpdir(), 'clickcrowd-video-')), total = LENGTH * FPS, { writeFile } = await import('node:fs/promises');
  await Promise.all(Array.from({ length: WORKERS }, async (_, w) => {
    const page = await open();
    for (let i = Math.floor(total * w / WORKERS); i < Math.floor(total * (w + 1) / WORKERS); i++) await writeFile(join(dir, `${String(i).padStart(4, '0')}.jpg`), await draw(page, i / FPS));
  }));
  soundtrack(join(dir, 'sound.wav'), LENGTH, cues);
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-framerate', String(FPS), '-i', join(dir, '%04d.jpg'), '-i', join(dir, 'sound.wav'), '-af', 'loudnorm=I=-16:TP=-1.5:LRA=11', '-c:v', 'libx264', '-preset', 'medium', '-crf', '20', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-ar', '48000', '-b:a', '160k', '-movflags', '+faststart', '-shortest', 'assets/clickcrowd-explained.mp4']);
  rmSync(dir, { recursive: true, force: true });
}
await browser.close();
