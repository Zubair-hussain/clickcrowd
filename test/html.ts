import { Window, type Document } from 'happy-dom';

/** Parses HTML without running or loading anything in it. */
export function load(html: string): Document {
  const w = new Window({ settings: { disableJavaScriptEvaluation: true, disableJavaScriptFileLoading: true, disableCSSFileLoading: true } });
  return new w.DOMParser().parseFromString(html, 'text/html');
}
