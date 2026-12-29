/** Draws a cover as PNG and JPEG, or as a moving GIF with --gif. Needs ffmpeg.  node assets/render.ts model|dataset|cases [--gif] */
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from '@playwright/test';
import { build } from 'esbuild';
import type { Results } from '../src/case-studies.ts';

const FPS = 12, W = 1200, H = 630, SECONDS = 4;
const COVERS: Record<string, { name: string; share: string; line: string; ink: string }> = {
  model: { name: 'ClickCrowd', share: 'clickcrowd-share.jpg', line: 'Which title gets the click?', ink: '#4a4796' },
  dataset: { name: 'ClickCrowd-50M', share: 'clickcrowd-50m-share.jpg', line: 'Real headline tests. 50 million simulated searches.', ink: '#b23a32' },
  cases: { name: 'Which headline won?', share: 'case-studies-share.jpg', line: 'Same story. Same picture. One got 2.3 times the clicks.', ink: '#134638' },
};
const gif = process.argv.includes('--gif'), scale = gif ? 1 : 2;
const which = process.argv[2] ?? 'model', cover = COVERS[which];
if (!cover) throw new Error('Choose model, dataset or cases');
const map = (JSON.parse(readFileSync('src/case-studies.json', 'utf8')) as Results).cases.map.headlines;
const cards = which === 'cases' ? `<div class="cards">${[map.at(-1)!, map[0]].map((h, i) => `<div><b>${'AB'[i]}</b><span>${h.title}</span></div>`).join('')}</div>` : '';
const code = (await build({ entryPoints: ['assets/meadow.ts'], bundle: true, write: false, format: 'iife', globalName: 'M' })).outputFiles[0].text;
const font = readFileSync('public/lexend.woff2').toString('base64');
const html = `<!doctype html><meta charset="utf-8"><style>@font-face{font-family:Lexend;src:url(data:font/woff2;base64,${font});font-weight:100 900}
*{box-sizing:border-box;margin:0}body{width:${W}px;height:${H}px;overflow:hidden;font-family:Lexend}canvas{position:absolute;inset:0;width:${W}px;height:${H}px}
.words{position:absolute;left:0;right:0;top:206px;text-align:center;color:${cover.ink}}
h1{display:inline-block;position:relative;font-size:${{ model: 128, dataset: 112, cases: 84 }[which]}px;line-height:1;font-weight:600;letter-spacing:-.045em}h1 span{position:absolute;left:calc(100% + 10px);top:-14px;line-height:0}
p{font-size:27px;font-weight:500;margin-top:20px;letter-spacing:-.01em}
${which === 'cases' ? `.words{top:62px}.cards{position:absolute;left:70px;right:70px;top:262px;display:grid;grid-template-columns:1fr 1fr;gap:28px}.cards div{background:#fffdf8;border-radius:26px;padding:26px 30px 30px;min-height:236px;box-shadow:0 18px 40px rgba(10,40,34,.32);color:#10362c}.cards b{display:block;font-size:44px;line-height:1;font-weight:700;color:#1d7a55;margin-bottom:14px}.cards span{font-size:32px;line-height:1.22;font-weight:600;letter-spacing:-.015em}` : ''}</style><div id="scene"></div><div class="words"><h1>${cover.name}<span id="mark"></span></h1><p>${cover.line}</p></div>${cards}`;

const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: scale });
await page.setContent(html);
await page.addScriptTag({ content: code });
await page.evaluate(`(async () => { await document.fonts.ready; window.scene = M.meadow(M.LOOKS['${which}'], ${scale});
  document.getElementById('scene').append(scene.frame); document.getElementById('mark').innerHTML = M.mark(34, '${cover.ink}'); scene.draw(0.5); })()`);
const dir = mkdtempSync(join(tmpdir(), 'clickcrowd-frames-'));
if (!gif) {
  const big = join(dir, 'big.png'), fit = `scale=${W}:${H}:flags=lanczos`;
  await page.screenshot({ path: big });
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', big, '-vf', fit, `assets/${which}.png`]);
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', big, '-vf', fit, '-q:v', '3', '-update', '1', `public/${cover.share}`]);
} else {
  // The words never move, so they are drawn once and laid over every frame of the hill.
  await page.evaluate("document.getElementById('scene').style.display = 'none'");
  await page.screenshot({ path: join(dir, 'words.png'), omitBackground: true });
  for (let i = 0; i < FPS * SECONDS; i++) {
    const frame = await page.evaluate(`scene.draw(${i / (FPS * SECONDS)}), scene.frame.toDataURL('image/jpeg', 0.95)`) as string;
    writeFileSync(join(dir, `f${String(i).padStart(3, '0')}.jpg`), Buffer.from(frame.split(',')[1], 'base64'));
  }
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-framerate', String(FPS), '-i', join(dir, 'f%03d.jpg'), '-i', join(dir, 'words.png'), '-filter_complex',
    '[0][1]overlay=format=auto,scale=840:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=160:stats_mode=full[p];[b][p]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle', '-loop', '0', `assets/${which}.gif`]);
}
await browser.close();
rmSync(dir, { recursive: true, force: true });
