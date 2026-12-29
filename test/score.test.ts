import test, { mock } from 'node:test';
import assert from 'node:assert/strict';

const seen: { ids: bigint[]; mask: bigint[] }[] = [];
class Tensor { type: string; data: BigInt64Array; dims: number[]; constructor(type: string, data: BigInt64Array, dims: number[]) { this.type = type; this.data = data; this.dims = dims; } }
const session = { run: async (f: Record<string, Tensor>) => { seen.push({ ids: [...f.input_ids.data], mask: [...f.attention_mask.data] }); return { logits: { data: [f.input_ids.dims[1]] } }; } };
mock.module('onnxruntime-web/wasm', { namedExports: { env: { wasm: {} }, Tensor, InferenceSession: { create: async () => session } } });
mock.module('@huggingface/tokenizers', { namedExports: { Tokenizer: class { encode(t: string) { return { ids: [101, ...t.split(' ').map(() => 7), 102] }; } } } });
Object.defineProperty(globalThis, 'location', { value: new URL('https://example.test/'), configurable: true });

const old = 'https://huggingface.co/zubairH123/clickcrowd/resolve/v0/onnx/model_quantized.onnx';
const store = new Map<string, Response>([[old, new Response('old')]]);
const cache = {
  match: async (u: string) => store.get(u)?.clone(), put: async (u: string, r: Response) => { store.set(u, r); },
  keys: async () => [...store.keys()].map((url) => ({ url })), delete: async (r: { url: string }) => store.delete(r.url),
};
Object.defineProperty(globalThis, 'caches', { value: { open: async () => cache }, configurable: true });

let online = false;
const urls: string[] = [];
mock.method(globalThis, 'fetch', async (u: string) => {
  urls.push(u);
  if (!online) return new Response('', { status: 503 });
  return u.endsWith('.json') ? Response.json({}) : new Response(new Uint8Array(1000), { headers: { 'content-length': '1000' } });
});
const { loadModel, scoreTitles } = await import('../src/score.ts');

test('a failed download can be tried again', async () => {
  await assert.rejects(loadModel(), /Download failed \(503\)/);
  online = true;
  const progress: number[] = [];
  await loadModel((p) => progress.push(p));
  assert.equal(progress.at(-1), 1);
  assert.ok(urls.some((u) => u.startsWith('https://huggingface.co/zubairH123/clickcrowd/')));
});

test('a fixed model version is cached and old versions are removed', () => {
  assert.deepEqual([...store.keys()].length, 1);
  assert.match([...store.keys()][0], /resolve\/v\d+\.\d+\.\d+\/onnx\/model_quantized\.onnx$/);
});

test('the model is only downloaded once', async () => {
  const before = urls.length;
  await loadModel();
  assert.equal(urls.length, before);
});

test('every title gets one score, and long titles are cut to 64 tokens', async () => {
  seen.length = 0;
  assert.deepEqual(await scoreTitles(['two words', 'word '.repeat(200).trim()]), [4, 64].map((n) => n * 0.85));
  assert.equal(seen[1].ids.at(-1), 102n);
  assert.ok(seen[1].mask.every((m) => m === 1n));
});
