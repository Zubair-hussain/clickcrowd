/** Simulated searchers. Nothing here visits a website or touches Google: it is arithmetic on made-up people. */

export interface BotType {
  id: string; name: string; share: number; about: string;
  /** How many results this type usually looks at. */
  depth: number;
  /** How likely they are to click at all, relative to the others. */
  keen: number;
  /** How strongly the wording of a title sways them. */
  picky: number;
}

/** Shares and habits are our assumptions. Only the overall click rates below come from a published study. */
export const BOTS: BotType[] = [
  { id: 'skimmer', name: 'Quick skimmer', share: 0.35, depth: 3, keen: 1.2, picky: 0.8, about: 'Looks at the first few results and taps the first one that fits.' },
  { id: 'reader', name: 'Careful reader', share: 0.25, depth: 7, keen: 1.2, picky: 1.5, about: 'Compares titles before choosing. Your wording matters most here.' },
  { id: 'answer', name: 'Answer seeker', share: 0.2, depth: 3, keen: 0.15, picky: 1, about: 'Reads the answer on the results page and usually leaves without a click.' },
  { id: 'researcher', name: 'Deep researcher', share: 0.1, depth: 10, keen: 1.4, picky: 1, about: 'Goes all the way down the page and opens lower results too.' },
  { id: 'brand', name: 'Brand loyalist', share: 0.1, depth: 5, keen: 1, picky: 0.25, about: 'Clicks names they already know. A better title barely moves them.' },
];

/** Average click rate by position, Google US desktop, July 2026. Source: Advanced Web Ranking CTR study. */
export const CTR = {
  all: [0.2002, 0.1036, 0.0389, 0.0171, 0.0108, 0.0073, 0.0046, 0.0047, 0.0054, 0.0058],
  aiOverview: [0.0969, 0.0369, 0.017, 0.0127, 0.0102, 0.0055, 0.0035, 0.0034, 0.0047, 0.0043],
} as const;
export type Page = keyof typeof CTR;

export const CROWD = 10_000;
const MAX_APPEAL = 0.7; // about double or half the clicks; bigger effects are rare in real title tests

/** Small seeded random generator, so the same crowd turns up every time. */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Chance that a type looks at a position (1 to 10): certain at the top, fading out past its usual depth. */
export function lookChance(bot: BotType, position: number): number {
  return position === 1 ? 1 : 1 / (1 + Math.exp((position - bot.depth - 0.5) * 1.2));
}

/** clickChance[bot][position - 1] for an average title. Weighted by share, each column adds up to the published rate. */
export function clickTable(page: Page): number[][] {
  const weight = BOTS.map((b) => CTR[page].map((_, i) => lookChance(b, i + 1) * b.keen));
  const total = CTR[page].map((_, i) => BOTS.reduce((sum, b, t) => sum + b.share * weight[t][i], 0));
  return weight.map((row) => row.map((w, i) => (CTR[page][i] * w) / total[i]));
}

/** Click chance for a title whose appeal differs from the average or current title by `appeal` (a log ratio). */
export function clickChance(base: number, bot: BotType, appeal: number): number {
  const a = Math.max(-MAX_APPEAL, Math.min(MAX_APPEAL, appeal));
  return Math.min(0.95, base * Math.exp(a * bot.picky));
}

export interface Crowd { type: Uint8Array; click: Float64Array; look: Float64Array }

/** The same 10,000 people meet every title, so a difference in clicks comes from the title and not from luck. */
export function makeCrowd(size = CROWD, seed = 2027): Crowd {
  const rand = rng(seed);
  const type = new Uint8Array(size);
  let n = 0;
  BOTS.forEach((b, t) => { for (let i = Math.round(b.share * size); i > 0 && n < size; i--) type[n++] = t; });
  for (let i = size - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [type[i], type[j]] = [type[j], type[i]]; }
  return { type, click: Float64Array.from({ length: size }, rand), look: Float64Array.from({ length: size }, rand) };
}

export interface Result {
  impressions: number; clicks: number; ctr: number; position: number;
  /** 0 = did not look that far, 1 = looked but did not click, 2 = clicked. One entry per searcher. */
  outcome: Uint8Array;
  byType: { id: string; people: number; looked: number; clicks: number }[];
}

export function simulate(crowd: Crowd, position: number, page: Page, appeal: number): Result {
  const table = clickTable(page);
  const outcome = new Uint8Array(crowd.type.length);
  const byType = BOTS.map((b) => ({ id: b.id, people: 0, looked: 0, clicks: 0 }));
  let clicks = 0;
  for (let i = 0; i < outcome.length; i++) {
    const t = crowd.type[i], bot = BOTS[t], row = byType[t];
    row.people++;
    const look = lookChance(bot, position);
    const looked = crowd.look[i] < look;
    if (looked) { row.looked++; outcome[i] = 1; }
    // table = look × click-after-looking, so divide the look back out.
    if (looked && crowd.click[i] < clickChance(table[t][position - 1], bot, appeal) / look) { outcome[i] = 2; row.clicks++; clicks++; }
  }
  return { impressions: outcome.length, clicks, ctr: clicks / outcome.length, position, outcome, byType };
}
