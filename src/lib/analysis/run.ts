import type { AnalysisOutput, Hand, TestResult, TestType } from '../types';
import { analyze } from './index';

let worker: Worker | null = null;
let seq = 0;
const pending = new Map<number, { resolve: (r: AnalysisOutput) => void; reject: (e: Error) => void }>();

function getWorker(): Worker | null {
  if (worker) return worker;
  if (typeof Worker === 'undefined') return null;
  try {
    worker = new Worker(new URL('../../workers/analysis.worker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = (e: MessageEvent<{ id: number; result?: AnalysisOutput; error?: string }>) => {
      const p = pending.get(e.data.id);
      if (!p) return;
      pending.delete(e.data.id);
      if (e.data.error) p.reject(new Error(e.data.error));
      else p.resolve(e.data.result!);
    };
    worker.onerror = () => {
      pending.forEach((p) => p.reject(new Error('Worker greška')));
      pending.clear();
      worker = null;
    };
    return worker;
  } catch {
    return null;
  }
}

/** Analiza u Web Workeru, sa rezervnim izvršavanjem na glavnoj niti. */
export async function runAnalysis(type: TestType, input: unknown): Promise<AnalysisOutput> {
  const w = getWorker();
  if (w) {
    try {
      const id = ++seq;
      return await new Promise<AnalysisOutput>((resolve, reject) => {
        pending.set(id, { resolve, reject });
        w.postMessage({ id, type, input });
      });
    } catch {
      /* pada na glavnu nit */
    }
  }
  return analyze(type, input);
}

export function newId(): string {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function buildResult(
  type: TestType,
  hand: Hand,
  out: AnalysisOutput,
  extra: Partial<TestResult> = {},
): TestResult {
  return {
    id: newId(),
    type,
    hand,
    createdAt: Date.now(),
    ...out,
    device: {
      sampleRate: out.quality.sampleRate,
      userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : undefined,
    },
    ...extra,
  };
}
