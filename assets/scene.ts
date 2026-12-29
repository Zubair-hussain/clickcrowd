/** The ClickCrowd scene: five bots in a boat watch a giant cursor leap onto the winning search result. */
import { rng } from '../src/crowd.ts';

export const W = 1200, H = 630, SECONDS = 5;
const HORIZON = 402;
const f = (n: number) => n.toFixed(1);
const clamp = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const ease = (x: number) => { const t = clamp(x); return t * t * (3 - 2 * t); };
const pick = <T,>(r: () => number, a: T[]): T => a[Math.floor(r() * a.length)];

// ---------- painted background ----------
interface Dabs { n: number; x: [number, number]; y: [number, number]; size: [number, number]; flat?: number; angle?: number; colors: string[]; opacity?: [number, number] }
function dabs(r: () => number, d: Dabs): string {
  let out = '';
  for (let i = 0; i < d.n; i++) {
    const x = d.x[0] + r() * (d.x[1] - d.x[0]), y = d.y[0] + r() * (d.y[1] - d.y[0]), s = d.size[0] + r() * (d.size[1] - d.size[0]);
    const o = d.opacity ? d.opacity[0] + r() * (d.opacity[1] - d.opacity[0]) : 1;
    out += `<ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(s)}" ry="${f(s * (d.flat ?? 0.6))}" fill="${pick(r, d.colors)}" opacity="${o.toFixed(2)}" transform="rotate(${f((d.angle ?? 0) + (r() - .5) * 30)} ${f(x)} ${f(y)})"/>`;
  }
  return out;
}

function jagged(r: () => number, from: [number, number], to: [number, number], steps: number, rough: number): [number, number][] {
  return Array.from({ length: steps + 1 }, (_, i) => {
    const t = i / steps, edge = i === 0 || i === steps ? 0 : 1;
    return [from[0] + (to[0] - from[0]) * t + (r() - .5) * rough * edge, from[1] + (to[1] - from[1]) * t + (r() - .5) * rough * edge];
  });
}
const path = (p: [number, number][]) => `M${p.map(([x, y]) => `${f(x)} ${f(y)}`).join('L')}Z`;

function mountain(r: () => number, id: string, left: number, peak: [number, number], right: number, c: { light: string; dark: string; lights: string[]; darks: string[] }): string {
  const a = jagged(r, [left, HORIZON], peak, 9, 22), b = jagged(r, peak, [right, HORIZON], 9, 22);
  const ridge = jagged(r, peak, [peak[0] - (peak[0] - left) * .12, HORIZON], 8, 46);
  const shade: [number, number][] = [...a, ...ridge.slice(1)];
  const tall = HORIZON - peak[1];
  let ribs = '';
  for (let i = 0; i < 7; i++) {
    const t = .15 + i * .11, x = peak[0] + (right - peak[0]) * t * .8, y = peak[1] + tall * t;
    ribs += `<path d="M${f(x)} ${f(y)}l${f(10 + r() * 16)} ${f(tall * .2)}l${f(-22 - r() * 20)} ${f(tall * .28)}z" fill="${pick(r, c.darks)}" opacity=".55"/>`;
  }
  return `<clipPath id="${id}"><path d="${path([...a, ...b])}"/></clipPath><g clip-path="url(#${id})"><rect x="${left - 30}" y="${peak[1] - 30}" width="${right - left + 60}" height="${tall + 40}" fill="${c.light}"/>
${dabs(r, { n: 90, x: [left, right], y: [peak[1], HORIZON], size: [8, 34], flat: .3, angle: 58, colors: c.lights, opacity: [.25, .7] })}${ribs}
<path d="${path(shade)}" fill="${c.dark}"/><clipPath id="${id}s"><path d="${path(shade)}"/></clipPath><g clip-path="url(#${id}s)">${dabs(r, { n: 60, x: [left, peak[0]], y: [peak[1], HORIZON], size: [8, 30], flat: .28, angle: -52, colors: c.darks, opacity: [.25, .65] })}</g></g>`;
}

function cloud(r: () => number, x: number, y: number, s: number): string {
  const puffs = Array.from({ length: 9 }, (_, i) => ({ dx: (i - 4) * 26 * s, r: (22 + (4 - Math.abs(i - 4)) * 9 + r() * 12) * s, dy: (r() - .5) * 12 * s }));
  const layer = (ox: number, oy: number, k: number, c: string) => puffs.map((p) => `<ellipse cx="${f(x + p.dx + ox)}" cy="${f(y + p.dy + oy)}" rx="${f(p.r * k * 1.35)}" ry="${f(p.r * k * .8)}" fill="${c}"/>`).join('');
  return `<g>${layer(0, 10 * s, 1.05, '#c3aee2')}${layer(3 * s, 2 * s, 1, '#f3cfe4')}${layer(9 * s, -9 * s, .82, '#fff3f8')}${layer(18 * s, -16 * s, .5, '#ffffff')}</g>`;
}

export function background(): string {
  const r = rng(11);
  const cliffEdge: [number, number][] = [[430, -10], [452, 60], [440, 120], [486, 176], [478, 236], [530, 290], [540, 336], [596, 372], [628, HORIZON + 2]];
  const cliff: [number, number][] = [[-10, -10], ...cliffEdge, [-10, HORIZON + 2]];
  const rightCliff: [number, number][] = [[1210, 120], [1176, 176], [1180, 230], [1148, 286], [1150, 330], [1112, 372], [1090, HORIZON + 2], [1210, HORIZON + 2]];
  const bushes = cliffEdge.slice(0, -1).flatMap(([x, y], i) => Array.from({ length: 9 }, () => {
    const [nx, ny] = cliffEdge[i + 1], t = r(), s = 7 + r() * 13;
    return `<ellipse cx="${f(x + (nx - x) * t - 4)}" cy="${f(y + (ny - y) * t)}" rx="${f(s)}" ry="${f(s * .75)}" fill="${pick(r, ['#c4574f', '#a43f52', '#dd8350', '#84304f', '#e9a355'])}"/>`;
  })).join('');
  return `<defs>
<linearGradient id="sky" x1=".9" y1="0" x2=".2" y2="1"><stop offset="0" stop-color="#7fb4ee"/><stop offset=".38" stop-color="#b9c4f0"/><stop offset=".7" stop-color="#f2c1da"/><stop offset="1" stop-color="#ffdcb4"/></linearGradient>
<linearGradient id="sea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9fd0ea"/><stop offset=".25" stop-color="#5ba4d3"/><stop offset="1" stop-color="#174a7c"/></linearGradient>
<linearGradient id="cliffFill" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#3b1838"/><stop offset=".6" stop-color="#6b2a4a"/><stop offset="1" stop-color="#a8474f"/></linearGradient>
<linearGradient id="cliffWater" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#351738" stop-opacity=".95"/><stop offset=".7" stop-color="#5c2a50" stop-opacity=".75"/><stop offset="1" stop-color="#5c2a50" stop-opacity="0"/></linearGradient>
<radialGradient id="sun"><stop offset="0" stop-color="#fff8e2"/><stop offset=".25" stop-color="#ffe7b8" stop-opacity=".8"/><stop offset="1" stop-color="#ffd9a0" stop-opacity="0"/></radialGradient>
</defs>
<rect width="${W}" height="${HORIZON + 4}" fill="url(#sky)"/>
${dabs(r, { n: 46, x: [380, 1200], y: [0, 330], size: [60, 170], flat: .11, angle: -16, colors: ['#ffffff', '#fbe0ee', '#d9c8f0', '#a9c6f4'], opacity: [.12, .4] })}
<circle cx="850" cy="330" r="210" fill="url(#sun)"/>
${cloud(r, 640, 90, 1.05)}${cloud(r, 1080, 66, 1.25)}${cloud(r, 850, 190, .55)}${cloud(r, 1140, 214, .6)}
${mountain(r, 'm1', 520, [700, 236], 900, { light: '#f0d9d8', dark: '#a7a3d4', lights: ['#fff2ea', '#e4c4d0', '#f7e2cf'], darks: ['#8f8cc6', '#bdb6e0', '#9aa6d8'] })}
${mountain(r, 'm2', 800, [1000, 196], 1230, { light: '#f5dfd6', dark: '#9c9ad0', lights: ['#fff6ee', '#e8c9d2', '#ffe9cc'], darks: ['#8683c0', '#b4afde', '#8fa0d6'] })}
${mountain(r, 'm3', 420, [560, 262], 780, { light: '#e8ad55', dark: '#8a5a86', lights: ['#f6c873', '#d98f47', '#ffdf98', '#c97a48'], darks: ['#754a7c', '#9f6a8a', '#6a4478'] })}
${mountain(r, 'm4', 1010, [1150, 292], 1300, { light: '#dc9a58', dark: '#7d5286', lights: ['#f2bd72', '#c98050'], darks: ['#6a457a', '#94638c'] })}
<ellipse cx="860" cy="${HORIZON - 6}" rx="360" ry="16" fill="#fff" opacity=".4"/>
<clipPath id="cl"><path d="${path(cliff)}"/></clipPath><g clip-path="url(#cl)"><rect x="-10" y="-10" width="660" height="420" fill="url(#cliffFill)"/>
${dabs(r, { n: 420, x: [0, 640], y: [0, HORIZON], size: [8, 24], flat: .7, colors: ['#4d1f40', '#5f2747', '#74304e', '#431a3c'], opacity: [.25, .6] })}
${dabs(r, { n: 150, x: [440, 640], y: [150, HORIZON], size: [5, 14], flat: .75, colors: ['#c4574f', '#dd8350', '#a43f52', '#efb060'], opacity: [.5, .95] })}</g>${bushes}
<clipPath id="cr"><path d="${path(rightCliff)}"/></clipPath><g clip-path="url(#cr)"><rect x="1080" y="100" width="130" height="310" fill="#6d2c4d"/>${dabs(r, { n: 130, x: [1080, 1210], y: [120, HORIZON], size: [7, 18], flat: .75, colors: ['#8c3b55', '#4d1f40', '#b9534f', '#5f2747'], opacity: [.4, .9] })}</g>
<rect y="${HORIZON}" width="${W}" height="${H - HORIZON}" fill="url(#sea)"/>
<filter id="soft" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="16 5"/></filter><clipPath id="water"><rect y="${HORIZON}" width="${W}" height="${H - HORIZON}"/></clipPath>
<g clip-path="url(#water)"><path d="M-60 ${HORIZON - 20}H610Q580 460 470 520T330 ${H + 30}H-60Z" fill="url(#cliffWater)" filter="url(#soft)"/></g>
${dabs(r, { n: 150, x: [480, 1200], y: [HORIZON + 3, 520], size: [10, 52], flat: .06, angle: 0, colors: ['#ffffff', '#ffe3b5', '#f6c3dc', '#cfe8fb'], opacity: [.3, .85] }).replace(/rotate\([^ ]+/g, 'rotate(0')}
${dabs(r, { n: 120, x: [0, 1200], y: [470, H], size: [22, 90], flat: .05, colors: ['#8ccbf0', '#0f3b68', '#2f7fb8', '#123f70'], opacity: [.25, .6] }).replace(/rotate\([^ ]+/g, 'rotate(0')}
${dabs(r, { n: 46, x: [500, 700], y: [HORIZON + 4, 500], size: [8, 40], flat: .08, colors: ['#f2b457', '#e08a4b', '#ffd98c'], opacity: [.5, .9] }).replace(/rotate\([^ ]+/g, 'rotate(0')}
${dabs(r, { n: 60, x: [0, 420], y: [HORIZON + 6, H], size: [14, 60], flat: .06, colors: ['#8c3b55', '#2b1330', '#6b4a86', '#b9534f'], opacity: [.25, .6] }).replace(/rotate\([^ ]+/g, 'rotate(0')}`;
}

// ---------- moving parts ----------
const LAUNCH = 1.35, LAND = 2.75;
const FROM: [number, number] = [566, 470], TO: [number, number] = [1010, 292], LIFT = 330;

function flight(t: number): { x: number; y: number; angle: number } {
  const at = (k: number): [number, number] => [FROM[0] + (TO[0] - FROM[0]) * k, FROM[1] + (TO[1] - FROM[1]) * k - LIFT * 4 * k * (1 - k) * .82];
  const k = clamp((t - LAUNCH) / (LAND - LAUNCH)), [x, y] = at(k), [nx, ny] = at(k + .01);
  return { x, y, angle: Math.atan2(ny - y, nx - x) * 180 / Math.PI };
}

/** Pointer with its tip at 0,0, pointing right. */
const pointer = (s: number, outline = '#0b2a63') => `<g transform="scale(${s}) rotate(135)"><path d="M0 0V74L17 58L29 86L43 80L31 53H54Z" fill="#fff" stroke="${outline}" stroke-width="6" stroke-linejoin="round"/><path d="M5 14V62L17 51L22 62Z" fill="#c9d3f3"/><path d="M29 82L39 78L28 53L21 57Z" fill="#c9d3f3"/></g>`;

function splash(x: number, y: number, age: number, size: number, seed: number, colors = ['#ffffff', '#d3ecfb', '#8cc7ee']): string {
  if (age < 0 || age > 1) return '';
  const r = rng(seed), grow = Math.sin(Math.PI * Math.min(1, age * .62 + .3)), fade = 1 - ease((age - .55) / .45);
  let out = '';
  colors.forEach((c, layer) => {
    let d = `M${f(-size * .62)} 0`;
    const n = 9;
    for (let i = 0; i < n; i++) {
      const k = (i + .5) / n, h = size * (1 - layer * .27) * (.45 + r() * .75) * Math.sin(Math.PI * k) * grow * 1.35, lean = (k - .5) * size * .75;
      d += `L${f((k - .5) * size * 1.15 + lean)} ${f(-h)}L${f(((i + 1) / n - .5) * size * 1.2)} ${f(-h * .18)}`;
    }
    out += `<path d="${d}L${f(size * .62)} 0Z" fill="${c}"/>`;
  });
  for (let i = 0; i < 16; i++) {
    const a = -Math.PI * (.12 + r() * .76), v = size * (.9 + r() * 1.2), px = Math.cos(a) * v * age, py = Math.sin(a) * v * age * 1.5 + size * 1.7 * age * age;
    out += `<circle cx="${f(px)}" cy="${f(py)}" r="${f((2 + r() * 5) * (1 - age * .6))}" fill="${pick(r, colors)}"/>`;
  }
  return `<g transform="translate(${f(x)} ${f(y)})" opacity="${fade.toFixed(2)}">${out}</g>`;
}

function result(x: number, y: number, s: number, tilt: number, label: string, won: number): string {
  const w = 200, h = 116;
  return `<g transform="translate(${x} ${f(y)}) scale(${s.toFixed(3)}) rotate(${f(tilt)})">
<path d="M-6 50H6V190H-6Z" fill="#7b4a3a"/><path d="M1 50H6V190H1Z" fill="#a96a48"/>
<rect x="${-w / 2 + 5}" y="${-h / 2 + 7}" width="${w}" height="${h}" rx="16" fill="#0b2a63" opacity=".28"/>
<rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" rx="16" fill="#fff" stroke="${won > .02 ? '#ffb62e' : '#d8def0'}" stroke-width="${f(3 + won * 5)}"/>
<circle cx="-78" cy="-36" r="10" fill="${won > .02 ? '#ffb62e' : '#c5cde2'}"/><rect x="-60" y="-41" width="72" height="9" rx="4.5" fill="#c5cde2"/>
<rect x="-88" y="-14" width="${label === 'B' ? 170 : 128}" height="15" rx="7.500" fill="${won > .02 ? '#1a56d6' : '#5b7fd0'}"/>${label === 'B' ? '<rect x="-88" y="7" width="104" height="15" rx="7.500" fill="#1a56d6"/>' : ''}
<rect x="-88" y="${label === 'B' ? 32 : 13}" width="164" height="7" rx="3.500" fill="#dde3f1"/><rect x="-88" y="${label === 'B' ? 44 : 26}" width="${label === 'B' ? 90 : 140}" height="7" rx="3.500" fill="#dde3f1"/></g>`;
}

interface Bot { x: number; color: string; dark: string; prop: string }
const BOT: Bot[] = [
  { x: -142, color: '#ff7a59', dark: '#c94f3c', prop: '<path d="M-3 -62L-15 -41H-4L-9 -24L12 -48H1L8 -62Z" fill="#ffd23f" stroke="#a65a1c" stroke-width="2.500" stroke-linejoin="round"/>' },
  { x: -72, color: '#ffc145', dark: '#d08a23', prop: '' },
  { x: 0, color: '#5ed3b0', dark: '#2f9a82', prop: '<path d="M-22 -73h44a9 9 0 019 9v13a9 9 0 01-9 9H2l-9 10v-10h-15a9 9 0 01-9-9v-13a9 9 0 019-9z" fill="#fff" stroke="#2f7d6d" stroke-width="2.500"/><circle cx="-12" cy="-57" r="4" fill="#2f9a82"/><circle cx="0" cy="-57" r="4" fill="#2f9a82"/><circle cx="12" cy="-57" r="4" fill="#2f9a82"/>' },
  { x: 72, color: '#a78bfa', dark: '#6d54c4', prop: '<path d="M30 -8V-46a9 9 0 0118 0" fill="none" stroke="#ff7a59" stroke-width="8" stroke-linecap="round"/>' },
  { x: 142, color: '#5cb6ff', dark: '#2f7fcb', prop: '<path d="M14 -24V-76" stroke="#7b4a3a" stroke-width="4" stroke-linecap="round"/><path d="M15 -76H52L43 -63L52 -50H15Z" fill="#ff5d7a"/><path d="M29 -57l-7-7a4.500 4.500 0 017-5a4.500 4.500 0 017 5z" fill="#fff"/>' },
];

function robot(b: Bot, i: number, t: number, target: { x: number; y: number }, cheer: number): string {
  const hop = -Math.abs(Math.sin((t - LAND) * 9 + i * .7)) * 13 * cheer, sway = Math.sin(t / SECONDS * Math.PI * 4 + i) * 1.6;
  const gx = 760 + b.x, dx = target.x - gx, dy = target.y - 440, len = Math.hypot(dx, dy) || 1;
  const ex = dx / len * 5, ey = dy / len * 4, blink = (t * 1.0 + i * .9) % 2.5 < .09 ? .12 : 1;
  const eye = (cx: number) => cheer > .3
    ? `<path d="M${cx - 6} 1q6 -10 12 0" fill="none" stroke="#9ff4ff" stroke-width="4" stroke-linecap="round"/>`
    : `<ellipse cx="${f(cx + ex)}" cy="${f(-1 + ey)}" rx="5" ry="${f(6.5 * blink)}" fill="#9ff4ff"/>`;
  const arm = -24 - 74 * cheer;
  const glasses = i === 1 ? '<g fill="none" stroke="#5a2d1c" stroke-width="3.500"><circle cx="-10" cy="-1" r="11"/><circle cx="12" cy="-1" r="11"/></g>' : '';
  const mask = i === 3 ? '<rect x="-25" y="-16" width="50" height="29" rx="13" fill="none" stroke="#ff7a59" stroke-width="4"/>' : '';
  return `<g transform="translate(${b.x} ${f(-70 + hop)}) rotate(${f(sway)})">
<g stroke="${b.dark}" stroke-width="10" stroke-linecap="round"><path d="M-24 34L${f(-24 - 20 * Math.cos(arm * Math.PI / 180))} ${f(34 + 24 * Math.sin(arm * Math.PI / 180))}"/><path d="M24 34L${f(24 + 20 * Math.cos(arm * Math.PI / 180))} ${f(34 + 24 * Math.sin(arm * Math.PI / 180))}"/></g>
<rect x="-23" y="20" width="46" height="54" rx="13" fill="${b.color}"/><path d="M-23 33a13 13 0 0113-13h4v54h-17z" fill="${b.dark}" opacity=".55"/><circle cx="6" cy="38" r="5" fill="#fff" opacity=".85"/>
${i === 0 || i === 1 ? '<path d="M0 -24V-34" stroke="#40305a" stroke-width="4"/>' : ''}${i === 1 ? '<circle cy="-37" r="6" fill="#ff5d7a"/>' : ''}
<rect x="-31" y="-26" width="62" height="48" rx="17" fill="${b.color}"/><path d="M-31 -9a17 17 0 0117-17h6q-12 24 0 48h-6a17 17 0 01-17-17z" fill="${b.dark}" opacity=".5"/><path d="M8 -22h7a13 13 0 0113 13" fill="none" stroke="#fff" stroke-width="3.500" stroke-linecap="round" opacity=".75"/>
<rect x="-23" y="-16" width="46" height="29" rx="12" fill="#1c1f3d"/>${eye(-10)}${eye(12)}${glasses}${mask}${b.prop}</g>`;
}

export function moving(t: number, boat: string): string {
  const wave = (cycles: number, phase = 0) => Math.sin(t / SECONDS * Math.PI * 2 * cycles + phase);
  const fly = t > LAUNCH && t < LAND, c = flight(t), rest = { x: 640, y: 440 };
  const target = fly ? c : t >= LAND ? { x: TO[0], y: TO[1] } : rest;
  const cheer = ease((t - LAND) / .2) * (1 - ease((t - 4.35) / .5)), won = ease((t - LAND) / .12) * (1 - ease((t - 4.5) / .45));
  const hit = clamp((t - LAND) / .6), bounce = t >= LAND ? Math.sin(hit * Math.PI * 3) * (1 - hit) : 0;
  const r = rng(77);
  let shimmer = '';
  for (let i = 0; i < 46; i++) {
    const x = 470 + r() * 730, y = HORIZON + 8 + Math.pow(r(), 1.3) * 215, w = 10 + r() * 44, ph = r() * 6.28, o = .25 + .6 * Math.max(0, wave(1 + Math.floor(r() * 2), ph));
    shimmer += `<rect x="${f(x + wave(1, ph) * 7)}" y="${f(y)}" width="${f(w)}" height="${f(2 + (y - HORIZON) * .014)}" rx="2" fill="${pick(r, ['#fff', '#ffe9bf', '#ffd3e6', '#d7f0ff'])}" opacity="${o.toFixed(2)}"/>`;
  }
  // small cursors leap far away first
  const small = [[900, .15, 1], [955, .45, 1], [870, .8, -1]].map(([x, at, dir], i) => {
    const k = (t - at) / .85;
    if (k < 0 || k > 1.35) return '';
    const px = x + dir * 74 * k, py = 414 - 64 * 4 * k * (1 - k), a = Math.atan2(-64 * 4 * (1 - 2 * k), 74 * dir) * 180 / Math.PI;
    return (k <= 1 ? `<g transform="translate(${f(px)} ${f(py)}) rotate(${f(a)})">${pointer(.3)}</g>` : '') + splash(x, 416, k * 1.4, 17, 5 + i) + splash(x + dir * 74, 416, (k - .93) * 2.4, 20, 9 + i);
  }).join('');
  const rays = won > .01 ? `<g transform="translate(${TO[0]} ${TO[1]}) scale(${f(.55 + ease(hit * 1.6) * .6)}) rotate(${f(hit * 16)})" opacity="${won.toFixed(2)}">${Array.from({ length: 16 }, (_, i) => `<path d="M-9 -80L0 ${i % 2 ? -205 : -160}L9 -80Z" fill="${i % 2 ? '#fff' : '#ffd25e'}" transform="rotate(${i * 22.5})"/>`).join('')}</g>` : '';
  const boatY = 520 + wave(2) * 4 - (t > LAUNCH && t < LAUNCH + .8 ? Math.sin((t - LAUNCH) / .8 * Math.PI) * 6 : 0), roll = wave(2, 1) * 1.1;
  let trail = '';
  if (fly) for (let i = 1; i < 10; i++) { const q = flight(t - i * .035), z = rng(i * 7 + Math.floor(t * 15)); if (t - i * .035 > LAUNCH) trail += `<circle cx="${f(q.x + (z() - .5) * 34)}" cy="${f(q.y + (z() - .5) * 30 + i * 2.5)}" r="${f(6.5 - i * .5)}" fill="${i % 2 ? '#fff' : '#bfe4fb'}"/>`; }
  const landed = t >= LAND && won > .01 ? `<g transform="translate(${TO[0] + 14} ${f(TO[1] + 20 + bounce * 6)}) rotate(-135) scale(${f(.92 + won * .08)})" opacity="${won.toFixed(2)}">${pointer(1.0)}</g>` : '';
  return `${shimmer}${small}
${rays}${result(664, 300 + wave(1) * 2, .8, -3 + wave(1, 1), 'A', 0)}${result(TO[0], TO[1] + wave(1, 2) * 2 + bounce * 12, 1.04 + won * .07, 3 + bounce * 5, 'B', won)}
<ellipse cx="664" cy="452" rx="26" ry="5" fill="#fff" opacity=".6"/><ellipse cx="${TO[0] - 6}" cy="492" rx="34" ry="6" fill="#fff" opacity=".6"/>
${landed}
<g transform="translate(760 ${f(boatY)}) rotate(${f(roll)})">
<path d="M-236 -44Q-214 -30 -190 -28H190Q216 -30 240 -48Q234 -34 222 -22H-216Z" fill="#6d3f2f"/>
${BOT.map((b, i) => robot(b, i, t, target, cheer)).join('')}
<path d="M-240 -48Q-206 -24 -150 -20H150Q208 -24 244 -52Q232 22 176 44H-168Q-222 22 -240 -48Z" fill="#17356b"/><path d="M-236 -36Q-200 -10 -150 -7H150Q206 -10 240 -40Q238 -28 235 -20Q200 4 150 7H-150Q-206 4 -232 -20Z" fill="#2a559b"/><path d="M-240 -48Q-206 -24 -150 -20H150Q208 -24 244 -52" fill="none" stroke="#f0b265" stroke-width="8" stroke-linecap="round"/><path d="M-206 14Q-160 24 -120 25H126Q170 24 212 12" fill="none" stroke="#0f2550" stroke-width="4"/>
<text x="0" y="33" text-anchor="middle" font-family="Lexend" font-weight="600" font-size="21" letter-spacing="3" fill="#cfe0ff">${boat}</text></g>
<g opacity=".75"><path d="M560 ${f(566 + wave(2) * 2)}q50 -9 100 0t100 0t100 0t100 0" fill="none" stroke="#e8f6ff" stroke-width="4" stroke-linecap="round"/><path d="M610 ${f(582 + wave(2, 1) * 2)}q40 -7 80 0t80 0t80 0" fill="none" stroke="#9ed2f3" stroke-width="3" stroke-linecap="round"/></g>
${splash(FROM[0] + 6, 482, (t - LAUNCH + .08) / 1.0, 74, 3)}${trail}
${fly ? `<g transform="translate(${f(c.x)} ${f(c.y)}) rotate(${f(c.angle)})">${pointer(1.12)}</g>` : ''}
${splash(TO[0] + 6, 494, (t - LAND - .05) / 1.1, 104, 21)}`;
}

export interface Cover { name: string; size: number; kind: string; text: string; boat: string }
export const COVERS: Record<string, Cover> = {
  model: { name: 'ClickCrowd', size: 66, kind: 'Title click model', text: 'Predicts which page title<br>more people would click', boat: '10,000 SEARCHERS' },
  dataset: { name: 'ClickCrowd-50M', size: 49, kind: 'Click dataset', text: '50 million simulated searches<br>59,778 real tested headlines', boat: '50M SEARCHES' },
};
export const words = (logo: string, c: Cover) => `<div class="logo">${logo}</div><h1 style="font-size:${c.size}px">${c.name}</h1><h2>${c.kind}</h2><p>${c.text}</p>`;

/** One searcher on its own, for the video. */
export const bot = (i: number, t: number, cheer = 0) => `<g transform="translate(${-BOT[i].x} 70)">${robot(BOT[i], i, t, { x: 760 + BOT[i].x, y: 300 }, cheer)}</g>`;
