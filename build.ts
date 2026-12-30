/**
 * Builds the demo.  node build.ts space | pages
 * space: only the demo, for the Hugging Face Space.  pages: the demo plus the documentation site.
 */
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { build } from 'esbuild';
import { marked } from 'marked';
import { byline, caseChart, guess, habitCsv, habitTable, shareLinks, type Results } from './src/case-studies.ts';

const SITE = 'https://zubair-hussain.github.io/clickcrowd/';
const REPO = 'https://github.com/Zubair-hussain/clickcrowd';
const INDEXNOW_KEY = readFileSync('indexnow-key.txt', 'utf8').trim();
const target = process.argv[2] === 'space' ? 'space' : 'pages';
const facts: { tests: string; accuracy: string } = JSON.parse(readFileSync('src/facts.json', 'utf8'));
const out = target === 'space' ? 'dist-space' : 'dist';

rmSync(out, { recursive: true, force: true });
mkdirSync(`${out}/ort`, { recursive: true });
cpSync('public', out, { recursive: true });
for (const f of ['ort-wasm-simd-threaded.wasm', 'ort-wasm-simd-threaded.mjs']) cpSync(`node_modules/onnxruntime-web/dist/${f}`, `${out}/ort/${f}`);
await build({ entryPoints: ['src/app.ts'], bundle: true, minify: true, format: 'esm', target: 'es2022', outfile: `${out}/app.js`, conditions: ['onnxruntime-web-use-extern-wasm'] });

const style = readFileSync('src/style.css', 'utf8');
const escape = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const token = process.env.GOOGLE_SITE_VERIFICATION;
const verify = token ? `<meta name="google-site-verification" content="${escape(token)}">\n` : '';
const links = { 'how-it-works': 'How it works', 'case-studies': 'Case studies', video: 'Video', dataset: 'Dataset', model: 'Model', faq: 'FAQ' };
const nav = `<nav aria-label="Main">${Object.entries(links).map(([slug, name]) => `<a href="${SITE}${slug}/">${name}</a>`).join('')}<a href="${REPO}">Code</a></nav>`;
const footer = `<footer><p><a href="https://huggingface.co/zubairH123/clickcrowd" target="_blank" rel="noopener">Model</a> · <a href="https://huggingface.co/datasets/zubairH123/clickcrowd-50m" target="_blank" rel="noopener">Dataset</a><span class="site"> · Made by <a href="https://zubairhussain.xyz" target="_blank" rel="noopener">Zubair Hussain</a> for <a href="https://sightaud.com" target="_blank" rel="noopener">Sightline website audits</a></span></p></footer>`;
/** The picture shown when a page is shared. Sizes are stated so it appears on the first share. */
const SHARE = {
  model: ['clickcrowd-share.jpg', 'ClickCrowd: which title gets the click? White mouse cursors growing like flowers on a violet hill'],
  dataset: ['clickcrowd-50m-share.jpg', 'ClickCrowd-50M: real headline tests and 50 million simulated searches. White mouse cursors growing like flowers on a red hill'],
  'case-studies': ['case-studies-share.jpg', 'Same story, same picture: which headline won? Two real headlines, A and B, on white cards over a green hill of mouse cursors'],
};
const shareImage = (k: keyof typeof SHARE) => `<meta property="og:image" content="${SITE}${SHARE[k][0]}">
<meta property="og:image:type" content="image/jpeg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${escape(SHARE[k][1])}">
<meta property="og:locale" content="en_US">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:image" content="${SITE}${SHARE[k][0]}">
<meta name="twitter:image:alt" content="${escape(SHARE[k][1])}">`;
const fill = (html: string) => html.replace('__STYLE__', () => style).replaceAll('__SITE__', SITE).replace('__NAV__', nav).replace('__FOOTER__', footer)
  .replace('__VERIFY__', () => verify).replace('__SHARE__', () => shareImage('model')).replace('__TESTS__', facts.tests).replace('__ACCURACY__', facts.accuracy);
writeFileSync(`${out}/index.html`, fill(readFileSync('src/index.html', 'utf8')));

if (target === 'space') {
  cpSync('cards/space.md', `${out}/README.md`);
} else {
  /** The date of the last commit that changed a file: a true date, not the date of this build. */
  const changed = (files: string[]) => { try { return execFileSync('git', ['log', '-1', '--format=%cs', '--', ...files], { encoding: 'utf8' }).trim(); } catch { return ''; } };
  const scores = JSON.parse(readFileSync('model/evaluation.json', 'utf8'));
  const share = (k: string) => (scores[k].pair_accuracy * 100).toFixed(1);
  const pages: { slug: string; source: string; title: string; description: string; published?: string; data?: object }[] = [];
  const person = { '@type': 'Person', name: 'Zubair Hussain', url: 'https://zubairhussain.xyz' };
  for (const f of readdirSync('pages')) {
    const text = readFileSync(`pages/${f}`, 'utf8');
    const field = (k: string) => text.match(new RegExp(`^${k}: "?(.*?)"?$`, 'm'))?.[1] ?? '';
    pages.push({ slug: f.replace(/\.md$/, ''), source: `pages/${f}`, title: field('title'), description: field('description'), published: field('published') || undefined });
  }
  Object.assign(pages.find((p) => p.slug === 'video')!, { data: {
    '@context': 'https://schema.org', '@type': 'VideoObject', name: 'How ClickCrowd compares two page titles', duration: 'PT51S', uploadDate: '2026-12-30T00:08:00+05:00', creator: person,
    description: 'How ClickCrowd compares page titles with a model trained on real headline A/B tests and 10,000 simulated searchers.',
    thumbnailUrl: [`${SITE}video/poster.jpg`], contentUrl: `${SITE}video/clickcrowd-explained.mp4`,
  } });
  const results: Results = JSON.parse(readFileSync('src/case-studies.json', 'utf8'));
  const study = pages.find((p) => p.slug === 'case-studies')!, studyUrl = `${SITE}case-studies/`;
  const updated = [changed([study.source, 'src/case-studies.json']), study.published!].sort().at(-1)!;
  study.data = {
    '@context': 'https://schema.org', '@type': 'Article', headline: study.title, description: study.description, url: studyUrl, mainEntityOfPage: studyUrl, inLanguage: 'en', isAccessibleForFree: true,
    image: { '@type': 'ImageObject', url: `${SITE}${SHARE['case-studies'][0]}`, width: 1200, height: 630 }, datePublished: study.published, dateModified: updated,
    author: { ...person, sameAs: ['https://github.com/Zubair-hussain', 'https://www.kaggle.com/zubairhussain786', 'https://huggingface.co/zubairH123'] }, publisher: person,
    about: ['Headline A/B testing', 'Click-through rate', 'Title tags', 'SEO'], isBasedOn: `${SITE}dataset/`,
  };
  /** Swaps {{case map}} and the like for charts, after Markdown has run. */
  const charts = (html: string) => html.replace(/<p>\{\{(\w+) ?(\w*)\}\}<\/p>/g, (_, kind: string, name: string) => ({
    case: () => caseChart(results.cases[name]), guess: () => guess(results.cases[name]), habits: () => habitTable(results.habits), byline: () => byline(study.published!, updated),
    share: () => shareLinks(studyUrl, 'Same story, same picture. Can you guess which headline won?'),
  })[kind]!());
  pages.push({
    slug: 'dataset', source: 'cards/dataset.md', title: 'ClickCrowd-50M: Title A/B Test and Search Click Dataset',
    description: '59,778 real headlines from 14,127 A/B tests with 220 million impressions, plus 50 million simulated searches. Free under CC BY 4.0, in Parquet files.',
    data: {
      '@context': 'https://schema.org', '@type': 'Dataset', name: 'ClickCrowd-50M', url: `${SITE}dataset/`, image: `${SITE}${SHARE.dataset[0]}`, version: '1.0.0', isAccessibleForFree: true, creator: person,
      description: '59,778 real headlines from 14,127 randomised A/B tests (220 million impressions, 2.95 million clicks), plus 50 million simulated searches by 10,000 simulated people of five types.',
      license: 'https://creativecommons.org/licenses/by/4.0/', isBasedOn: 'https://upworthy.natematias.com/',
      keywords: ['click-through rate', 'CTR prediction', 'SEO', 'page titles', 'headline A/B tests', 'click model'],
      sameAs: ['https://huggingface.co/datasets/zubairH123/clickcrowd-50m', 'https://www.kaggle.com/datasets/zubairhussain786/clickcrowd-50m'],
      variableMeasured: ['impressions', 'clicks', 'click-through rate', 'clicked position'],
      distribution: [{ '@type': 'DataDownload', encodingFormat: 'application/vnd.apache.parquet', contentUrl: 'https://huggingface.co/datasets/zubairH123/clickcrowd-50m/resolve/main/title_tests/train.parquet' }],
    },
  });
  if (existsSync('cards/model.md')) pages.push({
    slug: 'model', source: 'cards/model.md', title: 'ClickCrowd Model: Title Click Prediction, 52M Parameters',
    description: 'An open text model that compares page titles and headlines by expected clicks. Trained on real A/B tests, tested on 2,674 it had never seen. Runs in a browser.',
  });
  for (const p of pages) {
    const body = readFileSync(p.source, 'utf8').replace(/^---\n[\s\S]*?\n---\n/, '')
      .replace('__RIGHT__', share('clickcrowd_browser_int8')).replace('__WORDS__', share('tfidf_ridge')).replace('__LONGER__', share('longer_title_wins'));
    const html = charts(await marked.parse(body)).replaceAll('<a href="http', '<a target="_blank" rel="noopener" href="http');
    const url = `${SITE}${p.slug}/`;
    const crumbs = { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'ClickCrowd', item: SITE }, { '@type': 'ListItem', position: 2, name: p.title, item: url }] };
    mkdirSync(`${out}/${p.slug}`, { recursive: true });
    writeFileSync(`${out}/${p.slug}/index.html`, `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<base href="${SITE}">
<title>${escape(p.title)}</title>
<meta name="description" content="${escape(p.description)}">
<link rel="canonical" href="${url}">
<link rel="icon" href="favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="icon-180.png">
<meta property="og:type" content="article">
<meta property="og:site_name" content="ClickCrowd">
<meta property="og:title" content="${escape(p.title)}">
<meta property="og:description" content="${escape(p.description)}">
<meta property="og:url" content="${url}">
${p.published ? `<meta property="article:published_time" content="${p.published}">\n<meta property="article:modified_time" content="${updated}">\n<meta property="article:author" content="${person.url}">\n<meta name="author" content="${person.name}">\n` : ''}${shareImage(p.slug in SHARE ? p.slug as keyof typeof SHARE : 'model')}
${[crumbs, p.data].filter(Boolean).map((d) => `<script type="application/ld+json">${JSON.stringify(d)}</script>`).join('\n')}
<style>${style}</style>
</head>
<body>
<header><a href="${SITE}"><img src="favicon.svg" alt="ClickCrowd logo" aria-hidden="true"><span>ClickCrowd</span></a>${nav}</header>
<main class="prose">
${html}
</main>
${footer}
</body>
</html>
`);
  }
  writeFileSync(`${out}/case-studies/headline-habits.csv`, habitCsv(results.habits));
  for (const [from, to] of [['assets/clickcrowd-explained.mp4', 'clickcrowd-explained.mp4'], ['assets/video-poster.jpg', 'poster.jpg']]) if (existsSync(from)) cpSync(from, `${out}/video/${to}`); // the video itself is filmed from a built site
  const entries = [{ loc: SITE, sources: ['src/index.html', 'src/app.ts', 'src/crowd.ts'] }, ...pages.map((p) => ({ loc: `${SITE}${p.slug}/`, sources: [p.source] }))];
  writeFileSync(`${out}/sitemap.xml`, `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries.map((e) => {
    const day = changed(e.sources);
    return `  <url><loc>${e.loc}</loc>${day ? `<lastmod>${day}</lastmod>` : ''}</url>`;
  }).join('\n')}\n</urlset>\n`);
  writeFileSync(`${out}/${INDEXNOW_KEY}.txt`, INDEXNOW_KEY);
  writeFileSync(`${out}/.nojekyll`, '');
}
console.log(`Built ${out}`);
