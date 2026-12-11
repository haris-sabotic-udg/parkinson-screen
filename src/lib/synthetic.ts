// Generatori SINTETIČKIH podataka – koriste se u demo režimu i u unit testovima.
// Ovi podaci ne potiču od stvarnih osoba i služe isključivo za demonstraciju i
// provjeru tehničke ispravnosti algoritama.

import type { CameraInput, CameraSample, Hand, SpiralInput, SpiralPoint, TapRecord, TappingInput, TestType } from './types';
import { gaussian, seededRandom } from './signal/math';
import { DEFAULT_SPIRAL, spiralRadius, spiralThetaMax } from './analysis/spiral';

type Pt = [number, number];

// Šablon šake (normalizovane koordinate slike, 21 tačka MediaPipe modela)
const OPEN: Pt[] = [
  [0.5, 0.8],
  [0.43, 0.76], [0.38, 0.7], [0.34, 0.64], [0.31, 0.59],
  [0.45, 0.6], [0.44, 0.5], [0.435, 0.44], [0.43, 0.39],
  [0.5, 0.59], [0.5, 0.48], [0.5, 0.41], [0.5, 0.36],
  [0.55, 0.6], [0.56, 0.5], [0.565, 0.44], [0.57, 0.4],
  [0.59, 0.63], [0.61, 0.55], [0.62, 0.5], [0.63, 0.46],
];
const FIST: Pt[] = [
  [0.5, 0.8],
  [0.44, 0.76], [0.41, 0.7], [0.42, 0.65], [0.45, 0.62],
  [0.45, 0.6], [0.44, 0.54], [0.46, 0.59], [0.47, 0.62],
  [0.5, 0.59], [0.5, 0.53], [0.51, 0.58], [0.51, 0.62],
  [0.55, 0.6], [0.56, 0.55], [0.555, 0.59], [0.55, 0.62],
  [0.59, 0.63], [0.6, 0.59], [0.595, 0.62], [0.59, 0.64],
];
const PINCH: Pt[] = OPEN.map((p, i) => {
  if (i === 3) return [0.37, 0.55];
  if (i === 4) return [0.4, 0.5];
  if (i === 6) return [0.43, 0.52];
  if (i === 7) return [0.415, 0.5];
  if (i === 8) return [0.405, 0.495];
  return p;
});

function lerpPose(a: Pt[], b: Pt[], k: number, dx = 0, dy = 0, mirror = false): number[] {
  const out: number[] = [];
  for (let i = 0; i < 21; i++) {
    let x = a[i][0] + (b[i][0] - a[i][0]) * k + dx;
    if (mirror) x = 1 - x;
    out.push(x, a[i][1] + (b[i][1] - a[i][1]) * k + dy);
  }
  return out;
}

export interface CyclicSynthOptions {
  kind: 'fingerTap' | 'handOpen';
  hand?: Hand;
  reps?: number;
  freqHz?: number;
  freqEndHz?: number;
  amp?: number;
  ampEnd?: number;
  base?: number;
  noise?: number;
  /** Dodatna oscilacija signala (npr. 5 Hz) */
  oscillation?: { hz: number; amp: number };
  pauses?: { afterRep: number; ms: number }[];
  dropout?: { fromMs: number; toMs: number };
  fps?: number;
  seed?: number;
}

/** Sintetički signal cikličkog pokreta (rastojanje prstiju ili otvorenost šake). */
export function synthCyclic(o: CyclicSynthOptions): CameraInput {
  const {
    kind,
    hand = 'right',
    reps = 10,
    freqHz = 3,
    freqEndHz = freqHz,
    amp = kind === 'fingerTap' ? 1.0 : 0.8,
    ampEnd = amp,
    base = kind === 'fingerTap' ? 0.15 : 0.9,
    noise = 0.015,
    fps = 30,
    seed = 1,
  } = o;
  const rand = seededRandom(seed);
  const samples: CameraSample[] = [];
  const dt = 1000 / fps;
  let phase = 0;
  let t = 0;
  let pauseLeft = 0;
  const pausesDone = new Set<number>();
  const leadMs = 400;
  let finishedAt: number | null = null;
  const label = hand === 'left' ? 'Left' : 'Right';
  while (true) {
    const rep = phase / (2 * Math.PI);
    if (rep >= reps && finishedAt === null) finishedAt = t;
    if (finishedAt !== null && t - finishedAt > 600) break;
    const progress = Math.min(1, rep / reps);
    const f = freqHz + (freqEndHz - freqHz) * progress;
    const a = amp + (ampEnd - amp) * progress;
    let value = base;
    if (t >= leadMs && finishedAt === null) {
      const p = o.pauses?.find((pp) => !pausesDone.has(pp.afterRep) && rep >= pp.afterRep);
      if (p && pauseLeft <= 0 && phase % (2 * Math.PI) < 0.3) {
        pauseLeft = p.ms;
        pausesDone.add(p.afterRep);
      }
      if (pauseLeft > 0) pauseLeft -= dt;
      else phase += 2 * Math.PI * f * (dt / 1000);
      value = base + (a * (1 - Math.cos(phase))) / 2;
    }
    if (o.oscillation) value += o.oscillation.amp * Math.sin((2 * Math.PI * o.oscillation.hz * t) / 1000);
    value += gaussian(rand) * noise;
    const k = Math.max(0, Math.min(1, (value - base) / Math.max(amp, 0.01)));
    const jitter = (rand() - 0.5) * 4;
    const dropped = o.dropout && t >= o.dropout.fromMs && t <= o.dropout.toMs;
    samples.push(
      dropped
        ? { t: t + jitter, present: false }
        : {
            t: t + jitter,
            present: true,
            handedness: label,
            handednessScore: 0.95,
            value,
            lm: lerpPose(kind === 'fingerTap' ? PINCH : FIST, OPEN, k, 0, 0, hand === 'left'),
          },
    );
    t += dt;
    if (t > 30000) break;
  }
  samples.sort((x, y) => x.t - y.t);
  const start = samples[0].t;
  samples.forEach((s) => (s.t -= start));
  return { samples, plannedDurationMs: samples[samples.length - 1].t, expectedHand: hand, targetReps: reps };
}

export interface StabilitySynthOptions {
  hand?: Hand;
  durationMs?: number;
  fps?: number;
  /** Amplituda oscilacije u mm (vrh) */
  tremorMm?: number;
  tremorHz?: number;
  /** Šum detekcije (SD u mm) */
  noiseMm?: number;
  driftMm?: number;
  seed?: number;
}

/** Sintetički položaj šake za test stabilnosti (veličina šake 180 px ≈ 90 mm). */
export function synthStability(o: StabilitySynthOptions = {}): CameraInput {
  const { hand = 'right', durationMs = 15000, fps = 30, tremorMm = 0, tremorHz = 5, noiseMm = 0.15, driftMm = 2, seed = 7 } = o;
  const rand = seededRandom(seed);
  const pxPerMm = 2;
  const size = 180;
  const samples: CameraSample[] = [];
  const label = hand === 'left' ? 'Left' : 'Right';
  for (let t = 0; t <= durationMs; t += 1000 / fps) {
    const s = t / 1000;
    const trem = tremorMm * Math.sin(2 * Math.PI * tremorHz * s);
    const drift = (driftMm * t) / durationMs;
    const xMm = drift + trem + gaussian(rand) * noiseMm + 0.3 * Math.sin(2 * Math.PI * 0.2 * s);
    const yMm = 0.6 * trem + gaussian(rand) * noiseMm;
    const x = 320 + xMm * pxPerMm;
    const y = 240 + yMm * pxPerMm;
    samples.push({
      t: t + (rand() - 0.5) * 3,
      present: true,
      handedness: label,
      handednessScore: 0.95,
      x,
      y,
      size,
      tipX: x + 10 + gaussian(rand) * noiseMm * pxPerMm,
      tipY: y - 120 + gaussian(rand) * noiseMm * pxPerMm,
      lm: lerpPose(OPEN, OPEN, 0, (xMm * pxPerMm) / 640, (yMm * pxPerMm) / 480, hand === 'left'),
    });
  }
  return { samples, plannedDurationMs: durationMs, expectedHand: hand };
}

export interface TappingSynthOptions {
  rate?: number;
  rateEnd?: number;
  jitterCv?: number;
  errorRate?: number;
  durationMs?: number;
  /** Pauze (ms) nakon datog dodira */
  pauses?: { afterTap: number; ms: number }[];
  seed?: number;
}

export const SYNTH_TAP_AREA = { w: 600, h: 300 };
export const SYNTH_TARGETS = [
  { x: 150, y: 150, r: 60 },
  { x: 450, y: 150, r: 60 },
];

export function synthTapping(o: TappingSynthOptions = {}): TappingInput {
  const { rate = 6, rateEnd = rate, jitterCv = 0.06, errorRate = 0.02, durationMs = 10000, seed = 3 } = o;
  const rand = seededRandom(seed);
  const taps: TapRecord[] = [];
  let t = 150;
  let expected: 0 | 1 = 0;
  let n = 0;
  while (t < durationMs) {
    const r = rate + (rateEnd - rate) * (t / durationMs);
    const err = rand() < errorRate;
    const target = err ? expected === 0 ? 1 : 0 : expected;
    const c = SYNTH_TARGETS[target];
    const ang = rand() * Math.PI * 2;
    const dist = Math.abs(gaussian(rand)) * c.r * 0.35;
    taps.push({ t, x: c.x + Math.cos(ang) * dist, y: c.y + Math.sin(ang) * dist, target, correct: !err });
    if (!err) expected = expected === 0 ? 1 : 0;
    const p = o.pauses?.find((pp) => pp.afterTap === n);
    t += (1000 / r) * (1 + gaussian(rand) * jitterCv) + (p?.ms ?? 0);
    n++;
  }
  return { taps, durationMs, plannedDurationMs: durationMs, area: SYNTH_TAP_AREA, targets: SYNTH_TARGETS };
}

export interface SpiralSynthOptions {
  durationMs?: number;
  /** Nasumično radijalno odstupanje (udio radijusa) */
  noise?: number;
  /** Oscilacija putanje */
  tremor?: { hz: number; amp: number };
  /** Usporavanje: odnos brzine na kraju i na početku */
  speedEnd?: number;
  lifts?: number;
  completion?: number;
  pressure?: boolean;
  seed?: number;
}

export function synthSpiral(o: SpiralSynthOptions = {}): SpiralInput {
  const { durationMs = 15000, noise = 0.008, speedEnd = 1, lifts = 0, completion = 1, seed = 11 } = o;
  const g = DEFAULT_SPIRAL;
  const rand = seededRandom(seed);
  const tm = spiralThetaMax(g) * completion;
  const points: SpiralPoint[] = [];
  const fps = 60;
  const n = Math.round((durationMs / 1000) * fps);
  let wobble = 0;
  let stroke = 0;
  const liftAt = new Set(Array.from({ length: lifts }, (_, i) => Math.round(((i + 1) * n) / (lifts + 1))));
  let tOffset = 0;
  for (let i = 0; i <= n; i++) {
    // Brzina (po uglu) se linearno mijenja: theta(u) integral
    const u = i / n;
    const prog = (u + ((speedEnd - 1) * u * u) / 2) / (1 + (speedEnd - 1) / 2);
    const th = prog * tm;
    if (liftAt.has(i)) {
      stroke++;
      tOffset += 250;
    }
    const t = (i * 1000) / fps + tOffset;
    wobble = 0.9 * wobble + gaussian(rand) * noise * 0.45;
    let r = spiralRadius(g, th) + wobble;
    if (o.tremor) r += o.tremor.amp * Math.sin((2 * Math.PI * o.tremor.hz * t) / 1000);
    points.push({
      x: r * Math.cos(th),
      y: r * Math.sin(th),
      t,
      stroke,
      pressure: o.pressure ? 0.5 + 0.15 * Math.sin(th) + gaussian(rand) * 0.03 : undefined,
    });
  }
  return { points, geometry: g, pointerType: o.pressure ? 'pen' : 'touch' };
}

// ───────────── Demo scenariji ─────────────

export type ScenarioId = 'uniform' | 'slowing' | 'decrement' | 'oscillation' | 'asymmetric';

export interface Scenario {
  id: ScenarioId;
  title: string;
  description: string;
  color: string;
}

export const SCENARIOS: Scenario[] = [
  { id: 'uniform', title: 'Ravnomjerni i brzi pokreti', description: 'Konstantna brzina i amplituda, mala varijabilnost ritma.', color: '#0d9488' },
  { id: 'slowing', title: 'Postepeno usporavanje', description: 'Frekvencija pokreta opada za ~45 % tokom testa.', color: '#f59e0b' },
  { id: 'decrement', title: 'Postepeno smanjenje amplitude', description: 'Amplituda pokreta opada za ~55 % od prvog do posljednjeg ponavljanja.', color: '#8b5cf6' },
  { id: 'oscillation', title: 'Izražene oscilacije položaja', description: 'Superponirane oscilacije od ~5 Hz i nepravilniji ritam.', color: '#e11d48' },
  { id: 'asymmetric', title: 'Asimetrija lijeve i desne ruke', description: 'Lijeva ruka sporija i manje amplitude od desne.', color: '#2563eb' },
];

/** Generiše ulazne sintetičke podatke za dati scenario, test i ruku. */
export function scenarioInput(id: ScenarioId, type: TestType, hand: Hand, seed = 1): unknown {
  const weak = id === 'asymmetric' && hand === 'left';
  const s = seed + (hand === 'left' ? 100 : 0);
  switch (type) {
    case 'tapping':
      return synthTapping({
        seed: s,
        rate: weak ? 4.2 : 6.2,
        rateEnd: id === 'slowing' ? 3.6 : weak ? 3.8 : 6.0,
        jitterCv: id === 'oscillation' ? 0.22 : weak ? 0.12 : 0.05,
        errorRate: id === 'oscillation' ? 0.08 : 0.02,
      });
    case 'fingerTap':
    case 'handOpen':
      return synthCyclic({
        kind: type,
        hand,
        seed: s,
        freqHz: weak ? 2.2 : 3.2,
        freqEndHz: id === 'slowing' ? 1.8 : weak ? 2.0 : 3.1,
        amp: weak ? 0.6 : type === 'fingerTap' ? 1.0 : 0.8,
        ampEnd: id === 'decrement' ? (type === 'fingerTap' ? 0.45 : 0.36) : weak ? 0.5 : type === 'fingerTap' ? 0.97 : 0.78,
        oscillation: id === 'oscillation' ? { hz: 5, amp: 0.06 } : undefined,
        pauses: id === 'oscillation' || weak ? [{ afterRep: 6, ms: 500 }] : undefined,
      });
    case 'spiral':
      return synthSpiral({
        seed: s,
        noise: weak ? 0.014 : 0.007,
        speedEnd: id === 'slowing' ? 0.5 : 1,
        tremor: id === 'oscillation' ? { hz: 5, amp: 0.02 } : weak ? { hz: 4.5, amp: 0.008 } : undefined,
        lifts: id === 'oscillation' ? 2 : 0,
        durationMs: weak ? 19000 : 14000,
      });
    case 'stability':
      return synthStability({
        hand,
        seed: s,
        tremorMm: id === 'oscillation' ? 2.2 : weak ? 1.0 : 0,
        tremorHz: id === 'oscillation' ? 5 : 4.6,
        driftMm: id === 'slowing' ? 6 : 2,
      });
  }
}
