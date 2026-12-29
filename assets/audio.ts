/** Original music and sounds for the video, made from sine waves and noise. No samples, so nothing to license. */
import { writeFileSync } from 'node:fs';
import { rng } from '../src/crowd.ts';

const RATE = 44100, BPM = 104, BEAT = 60 / BPM;
export interface Cue { at: number; kind: 'whoosh' | 'splash' | 'pop' | 'chime' | 'click'; gain?: number }

export function soundtrack(file: string, seconds: number, cues: Cue[]): void {
  const n = Math.ceil(seconds * RATE), left = new Float32Array(n), right = new Float32Array(n), r = rng(5);
  const add = (at: number, length: number, pan: number, f: (t: number) => number) => {
    const start = Math.floor(at * RATE), end = Math.min(n, start + Math.floor(length * RATE));
    for (let i = Math.max(0, start); i < end; i++) { const v = f((i - start) / RATE); left[i] += v * (1 - pan) ; right[i] += v * (1 + pan); }
  };
  const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12), sin = (x: number) => Math.sin(2 * Math.PI * x);
  const mallet = (at: number, midi: number, g: number, pan: number) => add(at, 1.1, pan, (t) => {
    const f = hz(midi); return g * Math.min(1, t * 400) * (sin(f * t) * Math.exp(-t * 5) + .35 * sin(f * 3.93 * t) * Math.exp(-t * 16) + .12 * sin(f * 9.2 * t) * Math.exp(-t * 40));
  });
  const chords = [[53, 57, 60, 64], [55, 59, 62, 67], [52, 55, 59, 64], [57, 60, 64, 67]]; // F, G, Em, Am
  const tune = [72, 0, 76, 79, 0, 76, 74, 0, 74, 0, 79, 83, 0, 79, 76, 0, 71, 0, 76, 79, 0, 83, 79, 0, 72, 0, 76, 81, 0, 79, 76, 74];
  const bars = Math.floor((seconds - 1.5) / (BEAT * 4));
  for (let bar = 0; bar < bars; bar++) {
    const at = bar * BEAT * 4, chord = chords[bar % 4], full = bar >= 2 && bar < bars - 1;
    chord.forEach((m, k) => add(at, BEAT * 4 + .6, (k - 1.5) * .25, (t) => {
      const env = Math.min(1, t / .5) * Math.min(1, Math.max(0, (BEAT * 4 + .6 - t) / .6)), f = hz(m);
      return .026 * env * (sin(f * t) + .5 * sin(f * 1.003 * t) + .25 * sin(f * 2 * t));
    }));
    add(at, BEAT * 3.6, 0, (t) => .11 * Math.min(1, t * 60) * Math.exp(-t * 1.3) * sin(hz(chord[0] - 24 + 12) * t));
    for (let s = 0; s < 8; s++) {
      const note = tune[(bar % 4) * 8 + s];
      if (note) mallet(at + s * BEAT / 2, note, full ? .085 : .06, s % 2 ? .3 : -.3);
      if (full) add(at + (s + .5) * BEAT / 2, .05, .2, (t) => .018 * (r() * 2 - 1) * Math.exp(-t * 90));
    }
    if (full) for (const b of [0, 2]) add(at + b * BEAT, .3, 0, (t) => .2 * Math.exp(-t * 14) * sin(48 * t + 5 * (1 - Math.exp(-t * 30))));
    if (full) for (const b of [1, 3]) add(at + b * BEAT, .12, 0, (t) => .045 * (r() * 2 - 1) * Math.exp(-t * 38));
  }
  for (const { at, kind, gain = 1 } of cues) {
    if (kind === 'whoosh') { let low = 0; add(at, .55, 0, (t) => { const e = Math.sin(Math.PI * t / .55) ** 2; low += (.03 + .2 * e) * ((r() * 2 - 1) - low); return .32 * gain * e * low; }); }
    if (kind === 'splash') { let low = 0; add(at, .8, .15, (t) => { low += .35 * Math.exp(-t * 3) * ((r() * 2 - 1) - low); return .34 * gain * Math.min(1, t * 120) * Math.exp(-t * 5.5) * low; }); }
    if (kind === 'pop') add(at, .12, 0, (t) => .16 * gain * Math.min(1, t * 900) * Math.exp(-t * 38) * sin((420 + 900 * t * 6) * t));
    if (kind === 'click') add(at, .05, 0, (t) => .22 * gain * Math.exp(-t * 130) * sin(1900 * t));
    if (kind === 'chime') [84, 88, 91].forEach((m, k) => mallet(at + k * .07, m, .1 * gain, 0));
  }
  const peak = Math.max(...[left, right].map((c) => c.reduce((m, v) => Math.max(m, Math.abs(v)), 0))), scale = .8 / peak;
  const wav = Buffer.alloc(44 + n * 4);
  wav.write('RIFF', 0); wav.writeUInt32LE(36 + n * 4, 4); wav.write('WAVEfmt ', 8); wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(2, 22);
  wav.writeUInt32LE(RATE, 24); wav.writeUInt32LE(RATE * 4, 28); wav.writeUInt16LE(4, 32); wav.writeUInt16LE(16, 34); wav.write('data', 36); wav.writeUInt32LE(n * 4, 40);
  for (let i = 0; i < n; i++) {
    const fade = Math.min(1, i / RATE / .2, (n - i) / RATE / 1.6);
    wav.writeInt16LE(Math.round(left[i] * scale * fade * 32767), 44 + i * 4); wav.writeInt16LE(Math.round(right[i] * scale * fade * 32767), 46 + i * 4);
  }
  writeFileSync(file, wav);
}
