/** Turns the real test results into HTML for the case studies page. Plain HTML, so it works without JavaScript. */
export interface Headline { title: string; clicks: number; views: number }
export interface Habit { habit: string; first: number; second: number; held: boolean }
export interface Results { cases: Record<string, { test: string; date: string; headlines: Headline[] }>; habits: Habit[] }

const escape = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const rate = (h: Headline) => h.clicks / h.views;
const percent = (x: number) => `${(100 * x).toFixed(2)}%`;
const signed = (x: number) => { const n = Math.round(Math.abs(x)); return `${n === 0 ? '' : x > 0 ? '+' : '−'}${n}%`; };
const day = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

/** One test: every headline with its click rate as a bar, best first. */
export function caseChart({ test, date, headlines }: Results['cases'][string]): string {
  const top = rate(headlines[0]);
  const rows = headlines.map((h, i) => `<li${i ? '' : ' class="won"'}><span>${escape(h.title)}</span><b>${percent(rate(h))}</b><i style="width:${(100 * rate(h) / top).toFixed(1)}%"></i><em>${i ? '' : 'Winner. '}${h.clicks.toLocaleString('en-US')} clicks from ${h.views.toLocaleString('en-US')} visitors</em></li>`).join('');
  return `<figure class="test"><ol>${rows}</ol><figcaption>Share of visitors who clicked. Dataset id ${test}, ${day(date)}.</figcaption></figure>`;
}

/** The best and worst headline of a test, with the answer folded away. */
export function guess({ headlines }: Results['cases'][string]): string {
  const best = headlines[0], worst = headlines.at(-1)!;
  return `<div class="guess"><p><b>A</b>${escape(worst.title)}</p><p><b>B</b>${escape(best.title)}</p><details><summary>Show the answer</summary><p>B won. ${percent(rate(best))} of visitors clicked it, against ${percent(rate(worst))} for A.</p></details></div>`;
}

export function habitTable(habits: Habit[]): string {
  const widest = Math.max(...habits.map((h) => Math.abs(h.first)));
  const rows = habits.map((h) => {
    const width = (50 * Math.abs(h.first) / widest).toFixed(1), kind = h.held ? (h.first > 0 ? 'up' : 'down') : 'flat';
    return `<tr><th scope="row">${escape(h.habit)}</th><td class="bar"><i class="${kind}" style="width:${width}%;${h.first < 0 ? 'right' : 'left'}:50%"></i></td><td>${signed(h.first)}</td><td>${signed(h.second)}</td></tr>`;
  }).join('');
  return `<div class="habits"><table><caption>Change in clicks against other headlines for the same story</caption><thead><tr><th scope="col">Headline has</th><th scope="col"><span class="hide">Chart</span></th><th scope="col">First check</th><th scope="col">Second check</th></tr></thead><tbody>${rows}</tbody></table></div>`;
}

export const habitCsv = (habits: Habit[]) => `habit,change_first_check_percent,change_second_check_percent,held_up_both_times\n${habits.map((h) => `"${h.habit.replace(/[“”]/g, "'").replace(/’/g, "'")}",${h.first},${h.second},${h.held ? 'yes' : 'no'}`).join('\n')}\n`;

export function shareLinks(url: string, text: string): string {
  const u = encodeURIComponent(url), t = encodeURIComponent(text);
  const links = { X: `https://x.com/intent/post?text=${t}&url=${u}`, LinkedIn: `https://www.linkedin.com/sharing/share-offsite/?url=${u}`, Reddit: `https://www.reddit.com/submit?url=${u}&title=${t}`, WhatsApp: `https://wa.me/?text=${t}%20${u}` };
  return `<p class="share">Share this page: ${Object.entries(links).map(([name, href]) => `<a href="${href.replace(/&/g, '&amp;')}">${name}</a>`).join(' ')}</p>`;
}

export const byline = (published: string, updated: string) => `<p class="small">By <a href="https://zubairhussain.xyz">Zubair Hussain</a>. Published <time datetime="${published}">${day(published)}</time>${updated > published ? `, updated <time datetime="${updated}">${day(updated)}</time>` : ''}.</p>`;
