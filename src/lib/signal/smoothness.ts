import { magnitudeSpectrum, nextPow2 } from './fft';

/**
 * SPARC – Spectral Arc Length (Balasubramanian i sar., 2015).
 * Mjera glatkoće pokreta zasnovana na dužini luka normalizovanog amplitudnog
 * spektra profila brzine. Vrijednosti su negativne; bliže nuli = glađi pokret.
 */
export function sparc(
  speed: readonly number[],
  fs: number,
  { padLevel = 4, fc = 10, amplitudeThreshold = 0.05 } = {},
): number {
  const n = speed.length;
  if (n < 4 || fs <= 0) return NaN;
  const size = nextPow2(n) * 2 ** padLevel;
  const mag = magnitudeSpectrum(speed, size);
  const half = mag.slice(0, size / 2 + 1);
  const maxMag = Math.max(...half);
  if (maxMag <= 0) return NaN;
  const freqs = half.map((_, k) => (k * fs) / size);
  const sel: number[] = [];
  for (let k = 0; k < half.length; k++) if (freqs[k] <= fc) sel.push(k);
  const norm = sel.map((k) => half[k] / maxMag);
  let first = norm.findIndex((m) => m >= amplitudeThreshold);
  let last = -1;
  for (let i = norm.length - 1; i >= 0; i--) {
    if (norm[i] >= amplitudeThreshold) {
      last = i;
      break;
    }
  }
  if (first < 0 || last <= first) {
    first = 0;
    last = norm.length - 1;
  }
  const f = sel.slice(first, last + 1).map((k) => freqs[k]);
  const m = norm.slice(first, last + 1);
  const span = f[f.length - 1] - f[0];
  if (span <= 0) return NaN;
  let arc = 0;
  for (let i = 1; i < f.length; i++) {
    arc += Math.sqrt(((f[i] - f[i - 1]) / span) ** 2 + (m[i] - m[i - 1]) ** 2);
  }
  return -arc;
}
