import { BOTS, CROWD, CTR, makeCrowd, simulate, type Crowd, type Page, type Result } from './crowd.ts';
import { loadModel, scoreTitles } from './score.ts';
import { clean, suggestTitles, TITLE_MAX } from './titles.ts';

/** On headline tests kept out of training, predicted gaps under 10% were right less than 60% of the time, so we call them a tie. */
const TIE = 0.1;

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const current = $<HTMLInputElement>('current');
const tries = [...document.querySelectorAll<HTMLInputElement>('.try')];
const position = $<HTMLSelectElement>('position'), ai = $<HTMLInputElement>('ai');
const run = $<HTMLButtonElement>('run'), progress = $<HTMLProgressElement>('progress'), status = $('status'), results = $('results');
const num = (n: number) => n.toLocaleString('en-US');
const pct = (n: number) => `${(n * 100).toFixed(n < 0.1 ? 2 : 1)}%`;

const crowd: Crowd = makeCrowd();
const members = BOTS.map((_, t) => Array.from(crowd.type.keys()).filter((i) => crowd.type[i] === t));

// ?title=…&compare=…&position=2 opens the page with everything filled in.
const query = new URLSearchParams(location.search);
if (query.get('title')) {
  current.value = clean(query.get('title')!).slice(0, 200);
  tries.forEach((t, i) => { t.value = clean(query.getAll('compare')[i] ?? '').slice(0, 200); });
}
if (/^([1-9]|10)$/.test(query.get('position') ?? '')) position.value = query.get('position')!;

if (query.has('embed') || window.self !== window.top) document.body.classList.add('embed');

// ---- bot types: one block of dots each, one dot per simulated person ----
const canvases = BOTS.map((bot, t) => {
  const row = document.createElement('li');
  row.className = 'bot';
  const text = document.createElement('div'), h = document.createElement('h3'), p = document.createElement('p'), stat = document.createElement('p');
  h.textContent = bot.name;
  p.textContent = bot.about;
  stat.className = 'stat';
  text.append(h, p, stat);
  const canvas = document.createElement('canvas');
  canvas.setAttribute('role', 'img');
  row.append(text, canvas);
  $('bots').append(row);
  return { canvas, stat, people: members[t] };
});

function draw(outcome?: Uint8Array, progress = 1): void {
  const css = getComputedStyle(document.documentElement);
  const colors = ['--dot-idle', '--dot-look', '--dot-click'].map((v) => css.getPropertyValue(v).trim());
  for (const { canvas, people } of canvases) {
    const width = canvas.parentElement!.clientWidth - (innerWidth > 640 ? 246 : 0);
    const columns = Math.max(40, Math.min(100, Math.floor(width / 5))), cell = width / columns;
    const rows = Math.ceil(people.length / columns), scale = Math.min(2, devicePixelRatio || 1);
    canvas.style.width = `${width}px`; canvas.style.height = `${rows * cell}px`;
    canvas.width = Math.round(width * scale); canvas.height = Math.round(rows * cell * scale);
    const g = canvas.getContext('2d')!;
    g.scale(scale, scale);
    const shown = outcome ? people.length * progress : 0;
    for (const state of [0, 1, 2]) {
      g.fillStyle = colors[state];
      g.beginPath();
      people.forEach((person, k) => {
        if ((k < shown ? outcome![person] : 0) !== state) return;
        const x = (k % columns + 0.5) * cell, y = (Math.floor(k / columns) + 0.5) * cell, r = cell * (state === 2 ? 0.46 : 0.3);
        g.moveTo(x + r, y); g.arc(x, y, r, 0, Math.PI * 2);
      });
      g.fill();
    }
  }
}

let shown: Result | undefined, frame = 0;
function animate(r: Result): void {
  shown = r;
  cancelAnimationFrame(frame);
  r.byType.forEach((t, i) => {
    const text = `${num(t.clicks)} of ${num(t.people)} clicked`;
    canvases[i].stat.textContent = text;
    canvases[i].canvas.setAttribute('aria-label', `${BOTS[i].name}: ${text}, ${num(t.looked)} looked at the result.`);
  });
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return draw(r.outcome);
  const start = performance.now();
  const step = (now: number) => {
    const p = Math.min(1, (now - start) / 900);
    draw(r.outcome, p);
    if (p < 1) frame = requestAnimationFrame(step);
  };
  frame = requestAnimationFrame(step);
}

// ---- titles ----
function count(input: HTMLInputElement): void {
  const n = clean(input.value).length, out = input.parentElement!.querySelector('output')!;
  out.textContent = n ? `${n} characters${n > TITLE_MAX ? ', may be cut off' : ''}` : '';
}
[current, ...tries].forEach((i) => { i.addEventListener('input', () => count(i)); count(i); });

$('suggest').addEventListener('click', () => {
  const ideas = suggestTitles(current.value, tries.length);
  if (!ideas.length) { status.textContent = 'This title is already short and simple, so write your own version to compare.'; tries[0].focus(); return; }
  ideas.forEach((t, i) => { tries[i].value = t; count(tries[i]); });
  status.textContent = 'These only trim or reorder your title. Edit them as you like.';
});

function show(rows: { title: string; result: Result }[], page: Page): void {
  const base = rows[0].result, best = rows.reduce((a, b) => (b.result.clicks > a.result.clicks ? b : a));
  const top = Math.max(...rows.map((r) => r.result.clicks), 1);
  const list = $('list');
  list.replaceChildren();
  const pick = (i: number) => {
    const r = rows[i].result;
    $('clicks').textContent = num(r.clicks); $('impressions').textContent = num(r.impressions);
    $('ctr').textContent = pct(r.ctr); $('pos').textContent = r.position.toFixed(1);
    [...list.querySelectorAll('button')].forEach((b, k) => b.setAttribute('aria-pressed', String(k === i)));
    $('crowd-for').textContent = `Showing how each type reacted to: "${rows[i].title}"`;
    animate(r);
  };
  rows.forEach(({ title, result }, i) => {
    const li = document.createElement('li'), b = document.createElement('button'), name = document.createElement('span'), bar = document.createElement('i'), value = document.createElement('b');
    b.type = 'button';
    name.textContent = title;
    if (i === 0) { const tag = document.createElement('em'); tag.textContent = 'current'; name.append(' ', tag); }
    bar.style.width = `${(result.clicks / top) * 100}%`;
    const change = result.clicks / Math.max(1, base.clicks) - 1;
    value.textContent = `${num(result.clicks)} clicks${i && Math.abs(change) >= TIE ? ` (${change >= 0 ? '+' : '−'}${Math.abs(change * 100).toFixed(0)}%)` : ''}`;
    b.append(name, value, bar);
    b.addEventListener('click', () => pick(i));
    li.append(b); list.append(li);
  });
  const gain = best.result.clicks / Math.max(1, base.clicks) - 1;
  $('verdict').textContent = rows.length === 1
    ? `At position ${base.position}, an average result gets about ${num(base.clicks)} clicks from 10,000 searches. Add another title to see if it does better.`
    : best === rows[0] && 1 - Math.max(...rows.slice(1).map((r) => r.result.clicks)) / Math.max(1, base.clicks) >= TIE
    ? 'Keep your current title: in this estimate it gets more clicks than the others.'
    : best === rows[0] || gain < TIE
      ? 'No clear winner: your current title does as well as the others. Differences under 10% are too small to trust.'
      : `The model prefers "${best.title}": about ${(gain * 100).toFixed(0)}% more simulated clicks than your current title.`;
  $('basis').textContent = `Your current title starts from the average click rate at position ${base.position}${page === 'aiOverview' ? ' when Google shows an AI answer' : ''} (${pct(CTR[page][base.position - 1])}).`;
  results.hidden = false;
  pick(rows.indexOf(best));
  results.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

$('form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const titles = [current, ...tries].map((i) => clean(i.value)).filter((t, i, all) => t && all.findIndex((x) => x.toLowerCase() === t.toLowerCase()) === i);
  if (!clean(current.value)) { status.textContent = 'Type your page title first.'; current.focus(); return; }
  run.disabled = true;
  try {
    status.textContent = 'Getting the model (about 53 MB, only the first time)…';
    await loadModel((p) => { progress.hidden = p >= 1; progress.value = p; });
    progress.hidden = true;
    status.textContent = 'Asking 10,000 simulated searchers…';
    const scores = await scoreTitles(titles);
    const page: Page = ai.checked ? 'aiOverview' : 'all';
    show(titles.map((title, i) => ({ title, result: simulate(crowd, Number(position.value), page, scores[i] - scores[0]) })), page);
    status.textContent = '';
  } catch {
    status.textContent = 'The model could not be loaded. Check your connection and try again.';
  } finally { run.disabled = false; progress.hidden = true; }
});

let resize = 0, lastWidth = innerWidth;
addEventListener('resize', () => {
  if (innerWidth === lastWidth) return; // phones fire this when the address bar hides
  lastWidth = innerWidth;
  clearTimeout(resize);
  resize = window.setTimeout(() => draw(shown?.outcome), 120);
});
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => draw(shown?.outcome));
draw();
canvases.forEach((c, i) => { c.stat.textContent = `${num(c.people.length)} of ${num(CROWD)} searchers`; c.canvas.setAttribute('aria-label', `${BOTS[i].name}: ${num(c.people.length)} simulated searchers.`); });
