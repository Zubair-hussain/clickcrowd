/** Other ways to write the same title. Only reorders or trims what is there: it never adds a claim, number or date. */

export const TITLE_MAX = 60;
const SPLIT = /\s+[|·•»–—-]\s+|:\s+/;

export const clean = (t: string): string => t.replace(/\s+/g, ' ').trim();

const DANGLING = /\s+(a|an|the|and|or|but|of|for|to|in|on|at|by|with|from|as|is|are|your|our|&)$/i;

export function trimTo(t: string, max = TITLE_MAX): string {
  if (t.length <= max) return t;
  let x = t.slice(0, max + 1).replace(/\s+\S*$/, '');
  for (let prev = ''; prev !== x;) { prev = x; x = x.replace(/[\s,;:|–—-]+$/, '').replace(DANGLING, ''); }
  return x;
}

export function suggestTitles(input: string, count = 3): string[] {
  const title = clean(input);
  const parts = title.split(SPLIT).map(clean).filter(Boolean);
  const out: string[] = [];
  const add = (t: string) => {
    const x = trimTo(clean(t));
    if (x.length >= 12 && ![title, ...out].some((o) => o.toLowerCase() === x.toLowerCase())) out.push(x);
  };
  const [main, second] = parts;
  if (second) {
    add(parts.slice(0, -1).join(': '));                                    // without the last part, usually the brand
    if (second.split(' ').length > 2) { add(second); add(`${second}: ${main}`); }
    add(main);
  }
  add(title);                                                              // only changes anything when it is too long
  return out.slice(0, count);
}
