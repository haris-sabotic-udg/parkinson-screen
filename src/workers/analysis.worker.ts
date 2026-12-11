// Web Worker: analiza vremenskih serija (filtriranje, FFT, detekcija ciklusa)
// izvršava se van glavne niti kako korisnički interfejs ne bi zastajkivao.
import { analyze } from '../lib/analysis';
import type { TestType } from '../lib/types';

interface Req {
  id: number;
  type: TestType;
  input: unknown;
}

const ctx = self as unknown as {
  onmessage: ((e: MessageEvent<Req>) => void) | null;
  postMessage: (msg: unknown) => void;
};

ctx.onmessage = (e) => {
  const { id, type, input } = e.data;
  try {
    ctx.postMessage({ id, result: analyze(type, input) });
  } catch (err) {
    ctx.postMessage({ id, error: err instanceof Error ? err.message : String(err) });
  }
};
