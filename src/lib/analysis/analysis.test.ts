import { describe, expect, it } from 'vitest';
import { analyzeTapping } from './tapping';
import { analyzeFingerTap, analyzeHandOpen } from './camera';
import { analyzeSpiral, spiralDeviation, DEFAULT_SPIRAL, spiralRadius } from './spiral';
import { analyzeStability } from './stability';
import { synthCyclic, synthSpiral, synthStability, synthTapping } from '../synthetic';
import { IsolationForest } from '../ml/isolationForest';
import { compareHands, describeResult, detectAnomaly } from '../insights';
import type { TestResult } from '../types';
import { gaussian, seededRandom } from '../signal/math';

// Sintetički podaci provjeravaju TEHNIČKU ispravnost algoritama, ne medicinsku validnost.

describe('Test 1 – tapping', () => {
  it('ravnomjerno brzo dodirivanje', () => {
    const r = analyzeTapping(synthTapping({ rate: 6, jitterCv: 0.03, errorRate: 0 }));
    expect(r.quality.ok).toBe(true);
    expect(r.metrics.tapsPerSecond!).toBeGreaterThan(5.5);
    expect(r.metrics.tapsPerSecond!).toBeLessThan(6.5);
    expect(r.metrics.meanIntervalMs!).toBeCloseTo(1000 / 6, -1);
    expect(r.metrics.rhythmCv!).toBeLessThan(8);
    expect(Math.abs(r.metrics.speedChange!)).toBeLessThan(10);
    expect(r.metrics.errorTaps).toBe(0);
  });
  it('usporavanje se detektuje kao negativna promjena brzine', () => {
    const r = analyzeTapping(synthTapping({ rate: 6, rateEnd: 3, jitterCv: 0.02, errorRate: 0 }));
    expect(r.metrics.speedChange!).toBeLessThan(-30);
    expect(r.metrics.rateSlope!).toBeLessThan(0);
  });
  it('nepravilan ritam povećava varijabilnost', () => {
    const a = analyzeTapping(synthTapping({ jitterCv: 0.03 }));
    const b = analyzeTapping(synthTapping({ jitterCv: 0.25 }));
    expect(b.metrics.rhythmCv!).toBeGreaterThan(a.metrics.rhythmCv! * 2);
  });
  it('broji pogrešne dodire', () => {
    const r = analyzeTapping(synthTapping({ errorRate: 0.2, seed: 4 }));
    expect(r.metrics.errorTaps!).toBeGreaterThan(3);
    expect(r.metrics.accuracy!).toBeLessThan(95);
  });
  it('premalo dodira ⇒ traži se ponavljanje testa', () => {
    const r = analyzeTapping(synthTapping({ rate: 0.5 }));
    expect(r.quality.ok).toBe(false);
  });
});

describe('Test 2 – AI finger tapping (cyclic)', () => {
  it('broji 10 ponavljanja i mjeri frekvenciju', () => {
    const r = analyzeFingerTap(synthCyclic({ kind: 'fingerTap', freqHz: 3 }));
    expect(r.quality.ok).toBe(true);
    expect(r.metrics.repetitions).toBe(10);
    expect(r.metrics.frequencyHz!).toBeGreaterThan(2.7);
    expect(r.metrics.frequencyHz!).toBeLessThan(3.3);
    expect(r.metrics.meanAmplitude!).toBeGreaterThan(0.85);
    expect(r.metrics.hesitations).toBe(0);
  });
  it.each([1.5, 2.5, 4])('različite brzine (%s Hz)', (hz) => {
    const r = analyzeFingerTap(synthCyclic({ kind: 'fingerTap', freqHz: hz, seed: Math.round(hz * 10) }));
    expect(r.metrics.repetitions).toBe(10);
    expect(Math.abs(r.metrics.frequencyHz! - hz) / hz).toBeLessThan(0.1);
  });
  it('dekrement amplitude', () => {
    const r = analyzeFingerTap(synthCyclic({ kind: 'fingerTap', amp: 1, ampEnd: 0.4 }));
    expect(r.metrics.amplitudeDecrement!).toBeLessThan(-35);
    expect(describeResult({ ...base(), ...r, type: 'fingerTap' }).some((i) => i.text.includes('Amplituda'))).toBe(true);
  });
  it('usporavanje', () => {
    const r = analyzeFingerTap(synthCyclic({ kind: 'fingerTap', freqHz: 3.5, freqEndHz: 1.8 }));
    expect(r.metrics.speedChange!).toBeLessThan(-20);
  });
  it('detektuje prekid pokreta', () => {
    const r = analyzeFingerTap(synthCyclic({ kind: 'fingerTap', pauses: [{ afterRep: 5, ms: 800 }] }));
    expect(r.metrics.hesitations!).toBeGreaterThanOrEqual(1);
    expect(r.metrics.longestPauseMs!).toBeGreaterThan(400);
  });
  it('dugi gubitak praćenja ⇒ upozorenje/greška kvaliteta', () => {
    const r = analyzeFingerTap(synthCyclic({ kind: 'fingerTap', dropout: { fromMs: 1000, toMs: 3500 } }));
    expect(r.quality.issues.some((i) => i.code === 'tracking-lost')).toBe(true);
    expect(r.quality.ok).toBe(false);
  });
  it('niska brzina uzorkovanja ⇒ greška kvaliteta', () => {
    const r = analyzeFingerTap(synthCyclic({ kind: 'fingerTap', fps: 8, freqHz: 1.5 }));
    expect(r.quality.issues.some((i) => i.code === 'low-fps' && i.severity === 'error')).toBe(true);
  });
  it('promjena ruke tokom testa ⇒ greška', () => {
    const input = synthCyclic({ kind: 'fingerTap' });
    input.samples.forEach((s) => {
      if (s.t > 1500 && s.t < 3200) s.handedness = 'Left';
    });
    const r = analyzeFingerTap(input);
    expect(r.quality.issues.some((i) => i.code === 'hand-changed')).toBe(true);
  });
  it('bez šake u kadru ⇒ nema rezultata', () => {
    const input = synthCyclic({ kind: 'fingerTap' });
    input.samples.forEach((s) => (s.present = false));
    expect(analyzeFingerTap(input).quality.ok).toBe(false);
  });
});

describe('Test 4 – otvaranje/zatvaranje šake', () => {
  it('broji ponavljanja i mjeri amplitudu', () => {
    const r = analyzeHandOpen(synthCyclic({ kind: 'handOpen', freqHz: 2 }));
    expect(r.metrics.repetitions).toBe(10);
    expect(r.metrics.meanAmplitude!).toBeGreaterThan(0.65);
    expect(r.metrics.maxValue!).toBeGreaterThan(1.5);
  });
});

describe('Test 3 – spirala', () => {
  it('odstupanje tačke na spirali je ≈ 0', () => {
    const th = 7.3;
    const r = spiralRadius(DEFAULT_SPIRAL, th);
    expect(spiralDeviation(DEFAULT_SPIRAL, r * Math.cos(th), r * Math.sin(th)).dev).toBeLessThan(1e-9);
  });
  it('precizan crtež: malo odstupanje i potpuna spirala', () => {
    const r = analyzeSpiral(synthSpiral({ noise: 0.003 }));
    expect(r.quality.ok).toBe(true);
    expect(r.metrics.meanDeviation!).toBeLessThan(1.5);
    expect(r.metrics.completion!).toBeGreaterThan(97);
    expect(r.metrics.penLifts).toBe(0);
  });
  it('oscilacije povećavaju odstupanje i smanjuju glatkoću', () => {
    const a = analyzeSpiral(synthSpiral({ noise: 0.003 }));
    const b = analyzeSpiral(synthSpiral({ noise: 0.003, tremor: { hz: 5, amp: 0.03 } }));
    expect(b.metrics.meanDeviation!).toBeGreaterThan(a.metrics.meanDeviation! * 2);
  });
  it('broji podizanja prsta', () => {
    expect(analyzeSpiral(synthSpiral({ lifts: 2 })).metrics.penLifts).toBe(2);
  });
  it('nedovršena spirala ⇒ ponoviti test', () => {
    const r = analyzeSpiral(synthSpiral({ completion: 0.5 }));
    expect(r.quality.ok).toBe(false);
  });
  it('pritisak se prijavljuje samo kada je podržan', () => {
    expect(analyzeSpiral(synthSpiral({})).metrics.meanPressure).toBeNull();
    expect(analyzeSpiral(synthSpiral({ pressure: true })).metrics.meanPressure!).toBeGreaterThan(0.3);
  });
});

describe('Test 5 – stabilnost', () => {
  it('mirna šaka: mala amplituda i bez pouzdane frekvencije', () => {
    const r = analyzeStability(synthStability({ tremorMm: 0 }));
    expect(r.quality.ok).toBe(true);
    expect(r.metrics.oscillationRmsMm!).toBeLessThan(0.4);
    expect(r.metrics.dominantFrequencyHz).toBeNull();
  });
  it.each([4, 5.5, 7])('oscilacija od %s Hz se pronalazi FFT-om', (hz) => {
    const r = analyzeStability(synthStability({ tremorMm: 1.5, tremorHz: hz, seed: hz * 10 }));
    expect(r.metrics.dominantFrequencyHz).not.toBeNull();
    expect(Math.abs(r.metrics.dominantFrequencyHz! - hz)).toBeLessThan(0.3);
    expect(r.metrics.oscillationRmsMm!).toBeGreaterThan(0.8);
  });
  it('spori drift ne utiče na amplitudu oscilacija', () => {
    const a = analyzeStability(synthStability({ tremorMm: 1, driftMm: 0 }));
    const b = analyzeStability(synthStability({ tremorMm: 1, driftMm: 20 }));
    expect(Math.abs(b.metrics.oscillationRmsMm! - a.metrics.oscillationRmsMm!)).toBeLessThan(0.15);
    expect(b.metrics.driftMm!).toBeGreaterThan(15);
  });
});

function base(): Omit<TestResult, 'metrics' | 'quality' | 'series'> {
  return { id: 'x', type: 'fingerTap', hand: 'right', createdAt: Date.now() };
}

describe('poređenje ruku i ML', () => {
  it('prijavljuje asimetriju amplitude', () => {
    const left = { ...base(), id: 'l', hand: 'left' as const, ...analyzeFingerTap(synthCyclic({ kind: 'fingerTap', amp: 0.5, ampEnd: 0.5, hand: 'left' })) };
    const right = { ...base(), id: 'r', ...analyzeFingerTap(synthCyclic({ kind: 'fingerTap', amp: 1, ampEnd: 1 })) };
    const ins = compareHands(left, right);
    expect(ins.some((i) => i.text.includes('lijeve ruke'))).toBe(true);
  });
  it('Isolation Forest daje veći skor za odstupajuću tačku', () => {
    const rand = seededRandom(3);
    const data = Array.from({ length: 60 }, () => [gaussian(rand), gaussian(rand)]);
    const f = new IsolationForest(100, 64, 1).fit(data);
    expect(f.score([6, 6])).toBeGreaterThan(f.score([0, 0]));
    expect(f.score([6, 6])).toBeGreaterThan(0.6);
  });
  it('detekcija neuobičajenog mjerenja zahtijeva najmanje 8 prethodnih', () => {
    const mk = (i: number, amp: number): TestResult => ({
      ...base(),
      id: String(i),
      createdAt: i,
      ...analyzeFingerTap(synthCyclic({ kind: 'fingerTap', amp, ampEnd: amp, seed: i + 1 })),
    });
    const hist = Array.from({ length: 5 }, (_, i) => mk(i, 1));
    expect(detectAnomaly(mk(99, 1), hist)).toBeNull();
    const longHist = Array.from({ length: 12 }, (_, i) => mk(i, 1 + (i % 3) * 0.02));
    const odd = detectAnomaly(mk(99, 0.35), longHist);
    expect(odd).not.toBeNull();
    expect(odd!.unusual).toBe(true);
    const typical = detectAnomaly(mk(98, 1.01), longHist);
    expect(typical!.unusual).toBe(false);
  });
});
