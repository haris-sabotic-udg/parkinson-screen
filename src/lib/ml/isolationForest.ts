import { seededRandom } from '../signal/math';

// Isolation Forest (Liu, Ting & Zhou, 2008) – nenadgledana detekcija neuobičajenih
// mjerenja u odnosu na prethodna mjerenja ISTOG korisnika. Ne koristi se za
// klasifikaciju bolesti.

type Node =
  | { kind: 'leaf'; size: number }
  | { kind: 'split'; feature: number; value: number; left: Node; right: Node };

/** Prosječna dužina putanje neuspješne pretrage u BST-u sa n elemenata. */
export function averagePathLength(n: number): number {
  if (n <= 1) return 0;
  if (n === 2) return 1;
  const harmonic = Math.log(n - 1) + 0.5772156649;
  return 2 * harmonic - (2 * (n - 1)) / n;
}

export class IsolationForest {
  private trees: Node[] = [];
  private sampleSize = 0;

  constructor(
    private readonly nTrees = 100,
    private readonly maxSamples = 256,
    private readonly seed = 42,
  ) {}

  fit(data: number[][]): this {
    const rand = seededRandom(this.seed);
    this.sampleSize = Math.min(this.maxSamples, data.length);
    const heightLimit = Math.ceil(Math.log2(Math.max(2, this.sampleSize)));
    this.trees = [];
    for (let t = 0; t < this.nTrees; t++) {
      const sample: number[][] = [];
      const idx = data.map((_, i) => i);
      for (let i = 0; i < this.sampleSize; i++) {
        const j = i + Math.floor(rand() * (idx.length - i));
        [idx[i], idx[j]] = [idx[j], idx[i]];
        sample.push(data[idx[i]]);
      }
      this.trees.push(this.build(sample, 0, heightLimit, rand));
    }
    return this;
  }

  private build(rows: number[][], depth: number, limit: number, rand: () => number): Node {
    if (depth >= limit || rows.length <= 1) return { kind: 'leaf', size: rows.length };
    const dims = rows[0].length;
    const candidates: number[] = [];
    for (let d = 0; d < dims; d++) {
      const vals = rows.map((r) => r[d]);
      if (Math.max(...vals) > Math.min(...vals)) candidates.push(d);
    }
    if (!candidates.length) return { kind: 'leaf', size: rows.length };
    const feature = candidates[Math.floor(rand() * candidates.length)];
    const vals = rows.map((r) => r[feature]);
    const lo = Math.min(...vals);
    const hi = Math.max(...vals);
    const value = lo + rand() * (hi - lo);
    return {
      kind: 'split',
      feature,
      value,
      left: this.build(rows.filter((r) => r[feature] < value), depth + 1, limit, rand),
      right: this.build(rows.filter((r) => r[feature] >= value), depth + 1, limit, rand),
    };
  }

  private pathLength(x: number[], node: Node, depth: number): number {
    if (node.kind === 'leaf') return depth + averagePathLength(node.size);
    return this.pathLength(x, x[node.feature] < node.value ? node.left : node.right, depth + 1);
  }

  /** Anomaly score u (0,1): ≈0.5 tipično, bliže 1 = neuobičajeno. */
  score(x: number[]): number {
    if (!this.trees.length) throw new Error('Model nije treniran');
    const avg = this.trees.reduce((s, t) => s + this.pathLength(x, t, 0), 0) / this.trees.length;
    return 2 ** (-avg / averagePathLength(this.sampleSize));
  }
}
