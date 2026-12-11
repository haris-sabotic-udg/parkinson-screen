// Filteri za uklanjanje šuma. Svi filteri vraćaju NOVI niz – originalni podaci se ne mijenjaju.

/** Centrirani pokretni prosjek; na ivicama se prozor skraćuje. */
export function movingAverage(values: readonly number[], window: number): number[] {
  const n = values.length;
  const w = Math.max(1, Math.floor(window));
  if (w <= 1 || n === 0) return [...values];
  const half = Math.floor(w / 2);
  const prefix = new Float64Array(n + 1);
  for (let i = 0; i < n; i++) prefix[i + 1] = prefix[i] + values[i];
  const out = new Array<number>(n);
  for (let i = 0; i < n; i++) {
    const lo = Math.max(0, i - half);
    const hi = Math.min(n - 1, i + half);
    out[i] = (prefix[hi + 1] - prefix[lo]) / (hi - lo + 1);
  }
  return out;
}

/** Rješava sistem linearnih jednačina Gaussovom eliminacijom (za male matrice). */
function solve(a: number[][], b: number[]): number[] {
  const n = b.length;
  const m = a.map((row, i) => [...row, b[i]]);
  for (let col = 0; col < n; col++) {
    let pivot = col;
    for (let r = col + 1; r < n; r++) if (Math.abs(m[r][col]) > Math.abs(m[pivot][col])) pivot = r;
    [m[col], m[pivot]] = [m[pivot], m[col]];
    const p = m[col][col];
    if (Math.abs(p) < 1e-12) continue;
    for (let c = col; c <= n; c++) m[col][c] /= p;
    for (let r = 0; r < n; r++) {
      if (r === col) continue;
      const f = m[r][col];
      for (let c = col; c <= n; c++) m[r][c] -= f * m[col][c];
    }
  }
  return m.map((row) => row[n]);
}

/**
 * Koeficijenti Savitzky–Golay filtera: težine koje, primijenjene na tačke sa
 * relativnim pozicijama `offsets`, daju vrijednost polinoma stepena `order` u tački 0.
 */
export function savitzkyGolayCoefficients(offsets: readonly number[], order: number): number[] {
  const p = Math.min(order, offsets.length - 1);
  // Normalne jednačine (AᵀA) c = Aᵀ e0; težine = A (AᵀA)⁻¹ e0
  const ata: number[][] = Array.from({ length: p + 1 }, () => new Array(p + 1).fill(0));
  for (const x of offsets) {
    for (let i = 0; i <= p; i++) for (let j = 0; j <= p; j++) ata[i][j] += x ** (i + j);
  }
  const e0 = new Array(p + 1).fill(0);
  e0[0] = 1;
  const z = solve(ata, e0);
  return offsets.map((x) => {
    let w = 0;
    for (let i = 0; i <= p; i++) w += z[i] * x ** i;
    return w;
  });
}

/**
 * Savitzky–Golay filter: lokalna polinomijalna regresija. Čuva oblik i visinu
 * vrhova bolje od pokretnog prosjeka. Na ivicama se koristi asimetričan prozor.
 */
export function savitzkyGolay(values: readonly number[], window = 7, order = 2): number[] {
  const n = values.length;
  let w = Math.floor(window);
  if (w % 2 === 0) w += 1;
  if (n < 3 || w < 3) return [...values];
  if (w > n) w = n % 2 === 1 ? n : n - 1;
  const half = (w - 1) / 2;
  const center = savitzkyGolayCoefficients(
    Array.from({ length: w }, (_, k) => k - half),
    order,
  );
  const out = new Array<number>(n);
  for (let i = 0; i < n; i++) {
    const start = Math.min(Math.max(0, i - half), n - w);
    let coeffs: number[];
    if (start === i - half) coeffs = center;
    else coeffs = savitzkyGolayCoefficients(Array.from({ length: w }, (_, k) => start + k - i), order);
    let s = 0;
    for (let k = 0; k < w; k++) s += coeffs[k] * values[start + k];
    out[i] = s;
  }
  return out;
}

/** Uklanja linearni trend iz signala. */
export function detrend(values: readonly number[]): number[] {
  const n = values.length;
  if (n < 2) return values.map(() => 0);
  let sx = 0;
  let sy = 0;
  let sxy = 0;
  let sxx = 0;
  for (let i = 0; i < n; i++) {
    sx += i;
    sy += values[i];
    sxy += i * values[i];
    sxx += i * i;
  }
  const slope = (n * sxy - sx * sy) / (n * sxx - sx * sx);
  const intercept = (sy - slope * sx) / n;
  return values.map((v, i) => v - (slope * i + intercept));
}

/** Visokopropusni filter: signal minus pokretni prosjek (uklanja spori drift). */
export function highPass(values: readonly number[], window: number): number[] {
  const trend = movingAverage(values, window);
  return values.map((v, i) => v - trend[i]);
}

/** Numerički izvod (centralne razlike) u jedinicama vrijednosti po sekundi. */
export function derivative(times: readonly number[], values: readonly number[]): number[] {
  const n = values.length;
  const out = new Array<number>(n).fill(0);
  if (n < 2) return out;
  for (let i = 0; i < n; i++) {
    const a = Math.max(0, i - 1);
    const b = Math.min(n - 1, i + 1);
    const dt = (times[b] - times[a]) / 1000;
    out[i] = dt > 0 ? (values[b] - values[a]) / dt : 0;
  }
  return out;
}
