// Brza Fourierova transformacija (radix-2, Cooley–Tukey) i spektralna analiza.

export function nextPow2(n: number): number {
  let p = 1;
  while (p < n) p <<= 1;
  return p;
}

/** In-place FFT. Dužina nizova mora biti stepen broja 2. */
export function fft(re: Float64Array, im: Float64Array): void {
  const n = re.length;
  if (n <= 1) return;
  if ((n & (n - 1)) !== 0) throw new Error('FFT dužina mora biti stepen broja 2');
  // Bit-reversal permutacija
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      [re[i], re[j]] = [re[j], re[i]];
      [im[i], im[j]] = [im[j], im[i]];
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = (-2 * Math.PI) / len;
    const wr = Math.cos(ang);
    const wi = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let cr = 1;
      let ci = 0;
      for (let k = 0; k < len / 2; k++) {
        const ar = re[i + k];
        const ai = im[i + k];
        const br = re[i + k + len / 2] * cr - im[i + k + len / 2] * ci;
        const bi = re[i + k + len / 2] * ci + im[i + k + len / 2] * cr;
        re[i + k] = ar + br;
        im[i + k] = ai + bi;
        re[i + k + len / 2] = ar - br;
        im[i + k + len / 2] = ai - bi;
        const ncr = cr * wr - ci * wi;
        ci = cr * wi + ci * wr;
        cr = ncr;
      }
    }
  }
}

/** Amplitudni spektar realnog signala, dopunjenog nulama do dužine `size`. */
export function magnitudeSpectrum(values: readonly number[], size = nextPow2(values.length)): number[] {
  const re = new Float64Array(size);
  const im = new Float64Array(size);
  for (let i = 0; i < Math.min(values.length, size); i++) re[i] = values[i];
  fft(re, im);
  const out: number[] = [];
  for (let i = 0; i < size; i++) out.push(Math.hypot(re[i], im[i]));
  return out;
}

export function hannWindow(n: number): number[] {
  if (n <= 1) return [1];
  return Array.from({ length: n }, (_, i) => 0.5 * (1 - Math.cos((2 * Math.PI * i) / (n - 1))));
}

export interface Spectrum {
  freqs: number[];
  power: number[];
}

/** Jednostrani spektar snage (Hann prozor, srednja vrijednost uklonjena). */
export function powerSpectrum(values: readonly number[], fs: number, padFactor = 2): Spectrum {
  const n = values.length;
  if (n < 4) return { freqs: [], power: [] };
  let m = 0;
  for (const v of values) m += v;
  m /= n;
  const w = hannWindow(n);
  const size = nextPow2(n) * padFactor;
  const re = new Float64Array(size);
  const im = new Float64Array(size);
  for (let i = 0; i < n; i++) re[i] = (values[i] - m) * w[i];
  fft(re, im);
  const freqs: number[] = [];
  const power: number[] = [];
  for (let k = 0; k <= size / 2; k++) {
    freqs.push((k * fs) / size);
    power.push((re[k] ** 2 + im[k] ** 2) / n);
  }
  return { freqs, power };
}

export interface DominantFrequency {
  freq: number;
  /** Udio snage u uskom pojasu oko vrha u odnosu na ukupnu snagu u posmatranom opsegu (0–1). */
  relativePower: number;
  /** Odnos snage vrha i medijane spektra u opsegu. */
  peakToMedian: number;
}

/** Dominantna frekvencija u opsegu [fmin, fmax] sa paraboličnom interpolacijom vrha. */
export function dominantFrequency(
  spectrum: Spectrum,
  fmin: number,
  fmax: number,
): DominantFrequency | null {
  const { freqs, power } = spectrum;
  const idx: number[] = [];
  for (let i = 0; i < freqs.length; i++) if (freqs[i] >= fmin && freqs[i] <= fmax) idx.push(i);
  if (idx.length < 3) return null;
  let best = idx[0];
  let total = 0;
  for (const i of idx) {
    total += power[i];
    if (power[i] > power[best]) best = i;
  }
  if (total <= 0) return null;
  let freq = freqs[best];
  if (best > 0 && best < power.length - 1) {
    const a = power[best - 1];
    const b = power[best];
    const c = power[best + 1];
    const den = a - 2 * b + c;
    if (den !== 0) {
      const delta = (0.5 * (a - c)) / den;
      if (Math.abs(delta) <= 1) freq += delta * (freqs[1] - freqs[0]);
    }
  }
  const df = freqs[1] - freqs[0];
  const bandHalf = Math.max(0.5, df);
  let peakBand = 0;
  for (const i of idx) if (Math.abs(freqs[i] - freqs[best]) <= bandHalf) peakBand += power[i];
  const sorted = idx.map((i) => power[i]).sort((x, y) => x - y);
  const med = sorted[Math.floor(sorted.length / 2)];
  return { freq, relativePower: peakBand / total, peakToMedian: med > 0 ? power[best] / med : Infinity };
}
