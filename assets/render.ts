/** Draws a thumbnail as GIF and PNG. Needs ffmpeg.  node assets/render.ts model|dataset */
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from '@playwright/test';
import { COVERS, H, SECONDS, W, background, moving, words } from './scene.ts';

const FPS = 15, STILL_AT = 2.95;
const which = process.argv[2] ?? 'model', cover = COVERS[which];
if (!cover) throw new Error('Choose model or dataset');
const font = readFileSync('public/lexend.woff2').toString('base64'), logo = readFileSync('public/favicon.svg', 'utf8');
const html = `<!doctype html><meta charset="utf-8"><style>@font-face{font-family:Lexend;src:url(data:font/woff2;base64,${font});font-weight:100 900}
*{box-sizing:border-box;margin:0}body{width:${W}px;height:${H}px;overflow:hidden;font-family:Lexend;color:#fff;background:#6d2c4d}
svg.scene{position:absolute;inset:0;width:${W}px;height:${H}px}.copy{position:absolute;left:48px;top:44px;text-shadow:0 2px 10px rgba(40,12,40,.55)}
.logo svg{width:60px;height:60px;display:block}
h1{line-height:1.1;letter-spacing:-.02em;margin:26px 0 8px;font-weight:700}h2{font-size:29px;font-weight:600;color:#ffd98c}p{font-size:21px;line-height:1.45;color:#ffe6d6;margin-top:18px}</style>
<svg class="scene" viewBox="0 0 ${W} ${H}">${background()}</svg><svg class="scene" id="m" viewBox="0 0 ${W} ${H}"></svg><div class="copy">${words(logo, cover)}</div>`;

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: W, height: H } });
await page.setContent(html);
await page.evaluate(() => document.fonts.ready);
const at = (t: number) => page.evaluate((s) => { document.getElementById('m')!.innerHTML = s; }, moving(t, cover.boat));

await at(STILL_AT);
await page.screenshot({ path: `assets/${which}.png` });
const dir = mkdtempSync(join(tmpdir(), 'clickcrowd-frames-'));
for (let i = 0; i < FPS * SECONDS; i++) { await at(i / FPS); await page.screenshot({ path: join(dir, `${String(i).padStart(3, '0')}.png`) }); }
await browser.close();
execFileSync('ffmpeg', ['-v', 'error', '-y', '-framerate', String(FPS), '-i', join(dir, '%03d.png'), '-filter_complex',
  'scale=960:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=200:stats_mode=full[p];[b][p]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle', '-loop', '0', `assets/${which}.gif`]);
rmSync(dir, { recursive: true, force: true });
