/** Runs the ClickCrowd model inside the visitor's browser. Titles are never sent anywhere. */
import * as ort from 'onnxruntime-web/wasm';
import { Tokenizer } from '@huggingface/tokenizers';

/** A tag, not `main`: a new model gets a new address, so nobody is left with an old copy in the cache. */
const VERSION = 'v1.0.0';
const MODEL = `https://huggingface.co/zubairH123/clickcrowd/resolve/${VERSION}/`;
/** Developers can test their own copy: put it in dist/model/ and open http://localhost:PORT/?local-model */
const LOCAL = ['localhost', '127.0.0.1'].includes(location.hostname) && new URLSearchParams(location.search).has('local-model');
const BASE = LOCAL ? './model/' : MODEL;
const MAX_TOKENS = 64;
/** The model exaggerates a little: on tests it had never seen, a predicted +10% was +8.5% in reality (model/evaluation.json). */
const CALIBRATION = 0.85;

ort.env.wasm.wasmPaths = new URL('./ort/', location.href).href;
ort.env.wasm.numThreads = 1;

let ready: Promise<{ session: ort.InferenceSession; tokenizer: Tokenizer }> | undefined;

async function download(url: string, onProgress: (share: number) => void): Promise<Uint8Array> {
  const cache = 'caches' in globalThis ? await caches.open('clickcrowd-v1').catch(() => undefined) : undefined;
  const hit = await cache?.match(url);
  if (hit) return new Uint8Array(await hit.arrayBuffer());
  const res = await fetch(url);
  if (!res.ok || !res.body) throw new Error(`Download failed (${res.status})`);
  const total = Number(res.headers.get('content-length')) || 53_000_000;
  const chunks: Uint8Array[] = [];
  let got = 0;
  for (const reader = res.body.getReader(); ;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value); got += value.length;
    onProgress(Math.min(1, got / total));
  }
  const all = new Uint8Array(got);
  let at = 0;
  for (const c of chunks) { all.set(c, at); at += c.length; }
  if (cache) {
    for (const old of await cache.keys()) if (old.url !== url) await cache.delete(old);
    await cache.put(url, new Response(all)).catch(() => undefined);
  }
  return all;
}

const json = async (name: string) => {
  const r = await fetch(BASE + name);
  if (!r.ok) throw new Error(`Download failed (${r.status})`);
  return r.json();
};

export function loadModel(onProgress: (share: number) => void = () => {}): Promise<unknown> {
  ready ??= (async () => {
    const [bytes, tok, cfg] = await Promise.all([download(BASE + 'onnx/model_quantized.onnx', onProgress), json('tokenizer.json'), json('tokenizer_config.json')]);
    return { session: await ort.InferenceSession.create(bytes, { executionProviders: ['wasm'] }), tokenizer: new Tokenizer(tok, cfg) };
  })().catch((e) => { ready = undefined; throw e; });
  return ready;
}

/** One number per title. Only differences between titles mean anything. */
export async function scoreTitles(titles: string[]): Promise<number[]> {
  await loadModel();
  const { session, tokenizer } = await ready!;
  const out: number[] = [];
  for (const t of titles) {
    let ids = tokenizer.encode(t).ids;
    if (ids.length > MAX_TOKENS) ids = [...ids.slice(0, MAX_TOKENS - 1), ids[ids.length - 1]];
    const tensor = (values: number[]) => new ort.Tensor('int64', BigInt64Array.from(values, BigInt), [1, ids.length]);
    const { logits } = await session.run({ input_ids: tensor(ids), attention_mask: tensor(ids.map(() => 1)) });
    out.push(Number(logits.data[0]) * CALIBRATION);
  }
  return out;
}
