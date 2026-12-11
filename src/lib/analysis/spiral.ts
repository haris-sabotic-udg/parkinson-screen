import type { AnalysisOutput, QualityIssue, SpiralGeometry, SpiralInput, SpiralPoint, TimePoint } from '../types';
import { coefficientOfVariation, finiteOrNull, mean, median, std } from '../signal/math';
import { savitzkyGolay } from '../signal/filters';
import { resampleUniform } from '../signal/resample';
import { sparc } from '../signal/smoothness';
import { buildQuality } from './quality';

export const DEFAULT_SPIRAL: SpiralGeometry = { r0: 0.04, turns: 3 };

export function spiralThetaMax(g: SpiralGeometry): number {
  return 2 * Math.PI * g.turns;
}

/** Arhimedova spirala r(θ) = r0 + bθ, normalizovana tako da je r(θmax) = 1. */
export function spiralRadius(g: SpiralGeometry, theta: number): number {
  const b = (1 - g.r0) / spiralThetaMax(g);
  return g.r0 + b * theta;
}

/** Tačke referentne spirale (normalizovane koordinate). */
export function spiralReference(g: SpiralGeometry, steps = 600): { x: number; y: number }[] {
  const tm = spiralThetaMax(g);
  return Array.from({ length: steps + 1 }, (_, i) => {
    const th = (i / steps) * tm;
    const r = spiralRadius(g, th);
    return { x: r * Math.cos(th), y: r * Math.sin(th) };
  });
}

/**
 * Radijalno odstupanje tačke od najbližeg zavoja spirale i ugao θ tog zavoja.
 * Za tačku sa polarnim uglom φ moguće pozicije na spirali su θ = φ + 2πk.
 */
export function spiralDeviation(g: SpiralGeometry, x: number, y: number): { dev: number; signed: number; theta: number } {
  const r = Math.hypot(x, y);
  let phi = Math.atan2(y, x);
  if (phi < 0) phi += 2 * Math.PI;
  const tm = spiralThetaMax(g);
  let best = { dev: Infinity, signed: 0, theta: 0 };
  for (let k = 0; k <= g.turns; k++) {
    const th = Math.min(phi + 2 * Math.PI * k, tm);
    const signed = r - spiralRadius(g, th);
    if (Math.abs(signed) < best.dev) best = { dev: Math.abs(signed), signed, theta: th };
    if (phi + 2 * Math.PI * k > tm) break;
  }
  // Tačke van spirale (iza završetka) – rastojanje do krajnje tačke
  return best;
}

/** Test 3 – crtanje Arhimedove spirale. */
export function analyzeSpiral(input: SpiralInput): AnalysisOutput {
  const g = input.geometry;
  const pts = input.points;
  const issues: QualityIssue[] = [];
  const tm = spiralThetaMax(g);

  if (pts.length < 40) {
    issues.push({ code: 'insufficient-data', severity: 'error', message: 'Zabilježeno je premalo tačaka crteža.' });
    return {
      metrics: {},
      quality: buildQuality(issues),
      series: { main: [], mainLabel: 'Brzina crtanja', spiral: { points: pts, geometry: g, deviations: [], worstSectors: [] } },
    };
  }

  const devInfo = pts.map((p) => spiralDeviation(g, p.x, p.y));
  const deviations = devInfo.map((d) => d.dev);
  const maxTheta = Math.max(...devInfo.map((d) => d.theta));
  const completion = Math.min(100, (maxTheta / tm) * 100);

  // Područja najvećih odstupanja: sektori od 45° duž spirale
  const sectorCount = g.turns * 8;
  const sums = new Array(sectorCount).fill(0);
  const counts = new Array(sectorCount).fill(0);
  devInfo.forEach((d) => {
    const s = Math.min(sectorCount - 1, Math.floor((d.theta / tm) * sectorCount));
    sums[s] += d.dev;
    counts[s]++;
  });
  const sectorMeans = sums.map((s, i) => (counts[i] ? s / counts[i] : 0));
  const overall = mean(deviations);
  const worstSectors = sectorMeans
    .map((m, i) => ({ m, i }))
    .filter((s) => counts[s.i] >= 3 && s.m > overall * 1.3)
    .sort((a, b) => b.m - a.m)
    .slice(0, 3)
    .map((s) => s.i);

  // Brzina po potezima (ravnomjerno uzorkovano na 60 Hz, blago filtrirano)
  const strokes = new Map<number, SpiralPoint[]>();
  for (const p of pts) {
    if (!strokes.has(p.stroke)) strokes.set(p.stroke, []);
    strokes.get(p.stroke)!.push(p);
  }
  const fs = 60;
  const speedSeries: TimePoint[] = [];
  const allSpeeds: number[] = [];
  let pauses = 0;
  for (const s of strokes.values()) {
    if (s.length < 4) continue;
    const t = s.map((p) => p.t);
    const ux = resampleUniform(t, s.map((p) => p.x), fs, 200);
    const uy = resampleUniform(t, s.map((p) => p.y), fs, 200);
    const sp: number[] = [];
    for (let i = 0; i < ux.v.length; i++) {
      const a = Math.max(0, i - 1);
      const b = Math.min(ux.v.length - 1, i + 1);
      const dt = (ux.t[b] - ux.t[a]) / 1000;
      sp.push(dt > 0 ? Math.hypot(ux.v[b] - ux.v[a], uy.v[b] - uy.v[a]) / dt : 0);
    }
    const spf = sp.length >= 7 ? savitzkyGolay(sp, 7, 2).map((v) => Math.max(0, v)) : sp;
    ux.t.forEach((tt, i) => speedSeries.push({ t: tt / 1000, v: sp[i], f: spf[i] }));
    allSpeeds.push(...spf);
  }
  const medSpeed = median(allSpeeds);
  // Zastoji unutar poteza: brzina < 10 % medijane duže od 300 ms
  let run = 0;
  for (let i = 0; i < speedSeries.length; i++) {
    const still = (speedSeries[i].f ?? speedSeries[i].v) < medSpeed * 0.1;
    const contiguous = i > 0 && speedSeries[i].t - speedSeries[i - 1].t < 0.05;
    run = still && contiguous ? run + 1 : still ? 1 : 0;
    if (run === Math.ceil(0.3 * fs)) pauses++;
  }

  const durationS = (pts[pts.length - 1].t - pts[0].t) / 1000;
  const penLifts = strokes.size - 1;
  const pressures = pts.map((p) => p.pressure).filter((p): p is number => p !== undefined && p > 0);
  const pressureSupported =
    input.pointerType === 'pen' || (pressures.length > 10 && std(pressures) > 0.01 && !pressures.every((p) => p === 0.5));

  const metrics = {
    meanDeviation: overall * 100,
    maxDeviation: Math.max(...deviations) * 100,
    deviationSd: std(deviations) * 100,
    completion,
    durationS,
    meanSpeed: mean(allSpeeds),
    speedCv: finiteOrNull(coefficientOfVariation(allSpeeds)),
    smoothness: finiteOrNull(sparc(allSpeeds, fs)),
    penLifts,
    pauses,
    interruptionRate: durationS > 0 ? ((penLifts + pauses) / durationS) * 10 : null,
    meanPressure: pressureSupported ? mean(pressures) : null,
    pressureCv: pressureSupported ? finiteOrNull(coefficientOfVariation(pressures)) : null,
  };

  if (completion < 75) {
    issues.push({
      code: 'incomplete',
      severity: 'error',
      message: `Spirala je pređena samo do ${Math.round(completion)} %. Pratite liniju od centra do samog kraja.`,
    });
  }
  if (durationS < 1.5) {
    issues.push({ code: 'too-fast', severity: 'warning', message: 'Crtež je završen neuobičajeno brzo – rezultat može biti nepouzdan.' });
  }
  if (overall > 0.3) {
    issues.push({
      code: 'low-signal',
      severity: 'warning',
      message: 'Putanja veoma odstupa od spirale – provjerite da li je spirala praćena od centra prema van.',
    });
  }

  const t0 = pts[0].t;
  return {
    metrics,
    quality: buildQuality(issues, { sampleRate: fs, validRatio: 1 }),
    series: {
      main: speedSeries.map((p) => ({ ...p, t: p.t - t0 / 1000 })),
      mainLabel: 'Brzina crtanja (R/s)',
      secondary: pts.map((p, i) => ({ t: (p.t - t0) / 1000, v: deviations[i] * 100 })),
      secondaryLabel: 'Odstupanje (% radijusa)',
      spiral: { points: pts, geometry: g, deviations, worstSectors },
    },
  };
}
