import { median } from './math';

export interface UniformSeries {
  /** Vremena u ms, ravnomjerno raspoređena. */
  t: number[];
  v: number[];
  /** true ako tačka pada u prazninu dužu od maxGapMs (vrijednost je interpolirana, ali nepouzdana). */
  gap: boolean[];
  fs: number;
}

/** Procjena stvarne frekvencije uzorkovanja (Hz) iz vremenskih oznaka u ms. */
export function estimateSampleRate(times: readonly number[]): number {
  if (times.length < 2) return 0;
  const dts: number[] = [];
  for (let i = 1; i < times.length; i++) {
    const dt = times[i] - times[i - 1];
    if (dt > 0) dts.push(dt);
  }
  const m = median(dts);
  return m > 0 ? 1000 / m : 0;
}

/**
 * Ravnomjerno uzorkovanje neravnomjerne vremenske serije linearnom interpolacijom.
 * Kamera i AI model ne isporučuju frejmove u tačno jednakim razmacima, pa je ovo
 * neophodan korak prije FFT analize i filtriranja.
 */
export function resampleUniform(
  times: readonly number[],
  values: readonly number[],
  fs: number,
  maxGapMs = 250,
): UniformSeries {
  const n = Math.min(times.length, values.length);
  if (n < 2 || fs <= 0) return { t: [...times], v: [...values], gap: times.map(() => false), fs };
  const step = 1000 / fs;
  const t: number[] = [];
  const v: number[] = [];
  const gap: boolean[] = [];
  let j = 0;
  for (let x = times[0]; x <= times[n - 1] + 1e-9; x += step) {
    while (j < n - 2 && times[j + 1] < x) j++;
    const t0 = times[j];
    const t1 = times[j + 1];
    const a = t1 > t0 ? (x - t0) / (t1 - t0) : 0;
    t.push(x);
    v.push(values[j] + (values[j + 1] - values[j]) * Math.min(1, Math.max(0, a)));
    gap.push(t1 - t0 > maxGapMs);
  }
  return { t, v, gap, fs };
}
