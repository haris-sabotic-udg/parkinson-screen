import { describe, expect, it } from 'vitest';
import { coefficientOfVariation, linearRegression, mean, median, percentile, relativeChange, seededRandom, gaussian, std } from './math';
import { derivative, detrend, highPass, movingAverage, savitzkyGolay } from './filters';
import { estimateSampleRate, resampleUniform } from './resample';
import { dominantFrequency, fft, powerSpectrum } from './fft';
import { detectCyclesHysteresis, findPeaks } from './peaks';
import { sparc } from './smoothness';

const range = (n: number) => Array.from({ length: n }, (_, i) => i);
const sine = (n: number, fs: number, hz: number, amp = 1) => range(n).map((i) => amp * Math.sin((2 * Math.PI * hz * i) / fs));

describe('statistika', () => {
  it('mean / std / median / percentile', () => {
    expect(mean([1, 2, 3, 4])).toBe(2.5);
    expect(std([2, 4, 4, 4, 5, 5, 7, 9])).toBeCloseTo(2.138, 3);
    expect(median([5, 1, 3])).toBe(3);
    expect(percentile([0, 10], 25)).toBe(2.5);
  });
  it('koeficijent varijacije', () => {
    expect(coefficientOfVariation([10, 10, 10])).toBe(0);
    expect(coefficientOfVariation([8, 12])).toBeCloseTo(28.28, 1);
  });
  it('linearna regresija pronalazi nagib', () => {
    const xs = range(20);
    const r = linearRegression(xs, xs.map((x) => 3 * x + 2));
    expect(r.slope).toBeCloseTo(3);
    expect(r.intercept).toBeCloseTo(2);
    expect(r.r2).toBeCloseTo(1);
  });
  it('relativna promjena', () => {
    expect(relativeChange(10, 5)).toBe(-50);
    expect(Number.isNaN(relativeChange(0, 5))).toBe(true);
  });
});

describe('filteri', () => {
  it('pokretni prosjek čuva konstantu i ne mijenja original', () => {
    const v = [5, 5, 5, 5, 5];
    const out = movingAverage(v, 3);
    expect(out).toEqual(v);
    expect(out).not.toBe(v);
  });
  it('Savitzky–Golay tačno reprodukuje polinom 2. stepena', () => {
    const v = range(30).map((x) => 0.5 * x * x - 3 * x + 1);
    const out = savitzkyGolay(v, 7, 2);
    out.forEach((y, i) => expect(y).toBeCloseTo(v[i], 6));
  });
  it('Savitzky–Golay smanjuje šum', () => {
    const rand = seededRandom(1);
    const clean = sine(300, 30, 1);
    const noisy = clean.map((c) => c + gaussian(rand) * 0.2);
    const filt = savitzkyGolay(noisy, 9, 2);
    const err = (a: number[]) => Math.sqrt(mean(a.map((x, i) => (x - clean[i]) ** 2)));
    expect(err(filt)).toBeLessThan(err(noisy) * 0.7);
  });
  it('detrend uklanja linearni trend', () => {
    const v = range(50).map((x) => 2 * x + 7);
    detrend(v).forEach((y) => expect(Math.abs(y)).toBeLessThan(1e-9));
  });
  it('highPass uklanja spori drift a čuva brzu oscilaciju', () => {
    const fs = 30;
    const fast = sine(300, fs, 5, 1);
    const v = fast.map((x, i) => x + i * 0.05);
    const hp = highPass(v, fs);
    expect(std(hp.slice(30, -30))).toBeCloseTo(std(fast), 1);
  });
  it('derivative linearne funkcije', () => {
    const t = range(10).map((i) => i * 100);
    const d = derivative(t, t.map((x) => x / 100)); // 1 jedinica na 100 ms = 10/s
    d.forEach((x) => expect(x).toBeCloseTo(10));
  });
});

describe('ravnomjerno uzorkovanje', () => {
  it('procjena frekvencije uzorkovanja', () => {
    expect(estimateSampleRate(range(30).map((i) => i * 33.333))).toBeCloseTo(30, 0);
  });
  it('linearna interpolacija i označavanje praznina', () => {
    const r = resampleUniform([0, 100, 1000], [0, 1, 10], 10, 250);
    expect(r.t.length).toBe(11);
    expect(r.v[1]).toBeCloseTo(1);
    expect(r.v[5]).toBeCloseTo(5);
    expect(r.gap[0]).toBe(false);
    expect(r.gap[5]).toBe(true);
  });
});

describe('FFT i spektar', () => {
  it('FFT impulsa daje ravan spektar', () => {
    const re = new Float64Array(8);
    const im = new Float64Array(8);
    re[0] = 1;
    fft(re, im);
    re.forEach((x) => expect(x).toBeCloseTo(1));
  });
  it.each([3, 4.5, 6, 8.2])('pronalazi dominantnu frekvenciju %s Hz', (hz) => {
    const fs = 30;
    const rand = seededRandom(5);
    const v = sine(450, fs, hz, 1).map((x) => x + gaussian(rand) * 0.3);
    const dom = dominantFrequency(powerSpectrum(v, fs), 2, 12);
    expect(dom).not.toBeNull();
    expect(Math.abs(dom!.freq - hz)).toBeLessThan(0.15);
  });
  it('čisti šum nema izražen vrh', () => {
    const rand = seededRandom(9);
    const v = range(450).map(() => gaussian(rand));
    const dom = dominantFrequency(powerSpectrum(v, 30), 2, 12)!;
    expect(dom.relativePower).toBeLessThan(0.15);
  });
});

describe('detekcija ponavljanja', () => {
  it('histereza broji tačan broj ciklusa uprkos šumu', () => {
    const fs = 30;
    const rand = seededRandom(2);
    const n = Math.round((10 / 3) * fs) + 15; // 10 ciklusa na 3 Hz
    const v = range(n).map((i) => {
      const ph = Math.min((2 * Math.PI * 3 * i) / fs, 2 * Math.PI * 10);
      return (1 - Math.cos(ph)) / 2 + gaussian(rand) * 0.05;
    });
    const { cycles } = detectCyclesHysteresis(savitzkyGolay(v, 5, 2));
    expect(cycles.length).toBe(10);
    cycles.forEach((c) => expect(c.amplitude).toBeGreaterThan(0.8));
  });
  it('ravan signal nema ciklusa', () => {
    expect(detectCyclesHysteresis(range(100).map(() => 1), { minRange: 0.1 }).cycles).toHaveLength(0);
  });
  it('findPeaks poštuje istaknutost i razmak', () => {
    const v = sine(120, 30, 2).map((x, i) => x + (i === 10 ? 0.05 : 0));
    const peaks = findPeaks(v, { minProminence: 0.5, minDistance: 5 });
    expect(peaks.length).toBe(8);
  });
});

describe('glatkoća (SPARC)', () => {
  it('glatki zvonasti profil brzine je glađi od isprekidanog', () => {
    const fs = 60;
    const n = 120;
    const smooth = range(n).map((i) => Math.sin((Math.PI * i) / (n - 1)) ** 2);
    const jerky = smooth.map((v, i) => v * (0.6 + 0.4 * Math.abs(Math.sin((2 * Math.PI * 4 * i) / fs))));
    const s1 = sparc(smooth, fs);
    const s2 = sparc(jerky, fs);
    expect(s1).toBeLessThan(0);
    expect(s1).toBeGreaterThan(-2);
    expect(s2).toBeLessThan(s1);
  });
});
