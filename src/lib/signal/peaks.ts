import { percentile } from './math';

export interface Cycle {
  /** Indeks minimuma prije vrha (početak otvaranja). */
  startIdx: number;
  /** Indeks vrha (maksimalna otvorenost / rastojanje). */
  peakIdx: number;
  /** Indeks minimuma nakon vrha (kraj zatvaranja). */
  endIdx: number;
  amplitude: number;
}

export interface HysteresisOptions {
  /** Donji prag kao udio raspona (p5–p95). */
  lowFrac?: number;
  /** Gornji prag kao udio raspona. */
  highFrac?: number;
  /** Minimalni raspon signala ispod kojeg se ne detektuju ciklusi. */
  minRange?: number;
}

export interface HysteresisResult {
  cycles: Cycle[];
  low: number;
  high: number;
}

function argExtreme(v: readonly number[], from: number, to: number, max: boolean): number {
  let best = from;
  for (let i = from; i <= to; i++) if (max ? v[i] > v[best] : v[i] < v[best]) best = i;
  return best;
}

/**
 * Detekcija ponavljanja pokreta pomoću sistema pragova sa histerezom.
 * Ciklus je kompletan kada signal pređe gornji prag (otvaranje) i zatim se
 * vrati ispod donjeg praga (zatvaranje). Histereza sprječava da šum oko jednog
 * praga bude pogrešno brojan kao više ponavljanja.
 */
export function detectCyclesHysteresis(
  values: readonly number[],
  { lowFrac = 0.35, highFrac = 0.65, minRange = 0 }: HysteresisOptions = {},
): HysteresisResult {
  const n = values.length;
  if (n < 3) return { cycles: [], low: NaN, high: NaN };
  const pLo = percentile(values, 5);
  const pHi = percentile(values, 95);
  const range = pHi - pLo;
  const low = pLo + lowFrac * range;
  const high = pLo + highFrac * range;
  if (!(range > minRange)) return { cycles: [], low, high };

  // Segmentacija na faze "nisko" i "visoko"
  type Phase = { state: 'low' | 'high'; from: number; to: number };
  const phases: Phase[] = [];
  let state: 'low' | 'high' = values[0] >= high ? 'high' : 'low';
  let from = 0;
  for (let i = 1; i < n; i++) {
    if (state === 'low' && values[i] >= high) {
      phases.push({ state, from, to: i - 1 });
      state = 'high';
      from = i;
    } else if (state === 'high' && values[i] <= low) {
      phases.push({ state, from, to: i - 1 });
      state = 'low';
      from = i;
    }
  }
  phases.push({ state, from, to: n - 1 });

  const cycles: Cycle[] = [];
  for (let k = 1; k < phases.length - 1; k++) {
    const ph = phases[k];
    if (ph.state !== 'high') continue;
    const before = phases[k - 1];
    const after = phases[k + 1];
    if (before.state !== 'low' || after.state !== 'low') continue;
    const peakIdx = argExtreme(values, ph.from, ph.to, true);
    const startIdx = argExtreme(values, before.from, before.to, false);
    const endIdx = argExtreme(values, after.from, after.to, false);
    const amplitude = values[peakIdx] - (values[startIdx] + values[endIdx]) / 2;
    cycles.push({ startIdx, peakIdx, endIdx, amplitude });
  }
  return { cycles, low, high };
}

export interface Peak {
  index: number;
  value: number;
  prominence: number;
}

/** Klasična detekcija lokalnih maksimuma sa minimalnom istaknutošću i razmakom. */
export function findPeaks(
  values: readonly number[],
  { minProminence = 0, minDistance = 1 }: { minProminence?: number; minDistance?: number } = {},
): Peak[] {
  const n = values.length;
  const candidates: Peak[] = [];
  for (let i = 1; i < n - 1; i++) {
    if (values[i] > values[i - 1] && values[i] >= values[i + 1]) {
      let leftMin = values[i];
      for (let j = i - 1; j >= 0 && values[j] <= values[i]; j--) leftMin = Math.min(leftMin, values[j]);
      let rightMin = values[i];
      for (let j = i + 1; j < n && values[j] <= values[i]; j++) rightMin = Math.min(rightMin, values[j]);
      const prominence = values[i] - Math.max(leftMin, rightMin);
      if (prominence >= minProminence) candidates.push({ index: i, value: values[i], prominence });
    }
  }
  // Pohlepno zadržavanje najistaknutijih vrhova uz poštovanje razmaka
  const byProm = [...candidates].sort((a, b) => b.prominence - a.prominence);
  const kept: Peak[] = [];
  for (const p of byProm) {
    if (kept.every((k) => Math.abs(k.index - p.index) >= minDistance)) kept.push(p);
  }
  return kept.sort((a, b) => a.index - b.index);
}
