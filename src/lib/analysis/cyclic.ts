import type { CameraInput, Marker, MetricValues, QualityIssue, TimePoint } from '../types';
import { coefficientOfVariation, finiteOrNull, linearRegression, mean, median, percentile, relativeChange } from '../signal/math';
import { derivative, savitzkyGolay } from '../signal/filters';
import { resampleUniform } from '../signal/resample';
import { detectCyclesHysteresis } from '../signal/peaks';
import { assessCameraQuality } from './quality';

export interface CyclicAnalysis {
  metrics: MetricValues;
  issues: QualityIssue[];
  main: TimePoint[];
  markers: Marker[];
  cycleAmplitudes: number[];
  sampleRate: number;
  validRatio: number;
}

export interface CyclicOptions {
  /** Minimalni raspon normalizovanog signala da bi se pokret smatrao izvedenim. */
  minRange: number;
}

/**
 * Zajednička analiza cikličkih pokreta (tapkanje prstima, otvaranje/zatvaranje šake):
 * ravnomjerno uzorkovanje → Savitzky–Golay filter → detekcija ciklusa histerezom →
 * ekstrakcija karakteristika (frekvencija, amplituda, dekrement, ritam, zastoji).
 */
export function analyzeCyclic(input: CameraInput, opts: CyclicOptions): CyclicAnalysis {
  const { samples, plannedDurationMs, expectedHand, targetReps = 10 } = input;
  const q = assessCameraQuality(samples, { plannedDurationMs, expectedHand });
  const issues = [...q.issues];
  const valid = samples.filter((s) => s.present && Number.isFinite(s.value));

  const empty: CyclicAnalysis = {
    metrics: {},
    issues,
    main: valid.map((s) => ({ t: s.t / 1000, v: s.value! })),
    markers: [],
    cycleAmplitudes: [],
    sampleRate: q.sampleRate,
    validRatio: q.validRatio,
  };
  if (valid.length < 20) {
    issues.push({ code: 'insufficient-data', severity: 'error', message: 'Nedovoljan broj validnih mjerenja za analizu.' });
    return empty;
  }

  const fs = 30;
  const uni = resampleUniform(
    valid.map((s) => s.t),
    valid.map((s) => s.value!),
    fs,
    300,
  );
  const filtered = savitzkyGolay(uni.v, 7, 2);
  const main: TimePoint[] = uni.t.map((t, i) => ({ t: t / 1000, v: uni.v[i], f: filtered[i] }));

  const { cycles } = detectCyclesHysteresis(filtered, { lowFrac: 0.3, highFrac: 0.65, minRange: opts.minRange });
  if (cycles.length < 3) {
    issues.push({
      code: 'low-signal',
      severity: 'error',
      message: `Detektovano je samo ${cycles.length} ponavljanja. Izvodite pokret punom amplitudom i držite šaku u kadru.`,
    });
    return { ...empty, main };
  }
  if (cycles.length < Math.min(targetReps, 10) * 0.6) {
    issues.push({
      code: 'incomplete',
      severity: 'warning',
      message: `Detektovano je ${cycles.length} od ${targetReps} predviđenih ponavljanja.`,
    });
  }

  const peakTimes = cycles.map((c) => uni.t[c.peakIdx]);
  const intervals = peakTimes.slice(1).map((t, i) => t - peakTimes[i]);
  const amplitudes = cycles.map((c) => c.amplitude);
  const peaks = cycles.map((c) => filtered[c.peakIdx]);

  const vel = derivative(uni.t, filtered);
  const openVel = cycles.map((c) => Math.max(...vel.slice(c.startIdx, c.peakIdx + 1)));
  const closeVel = cycles.map((c) => -Math.min(...vel.slice(c.peakIdx, c.endIdx + 1)));

  // Dekrement amplitude: linearni trend amplitude kroz ponavljanja, relativno na početnu vrijednost
  const reg = linearRegression(
    amplitudes.map((_, i) => i),
    amplitudes,
  );
  const fittedFirst = reg.intercept;
  const fittedLast = reg.intercept + reg.slope * (amplitudes.length - 1);
  const amplitudeDecrement = relativeChange(fittedFirst, fittedLast);

  // Promjena brzine: frekvencija u prvoj vs. drugoj polovini ponavljanja
  const halfI = Math.max(1, Math.floor(intervals.length / 2));
  const speedChange =
    intervals.length >= 4 ? relativeChange(1000 / mean(intervals.slice(0, halfI)), 1000 / mean(intervals.slice(-halfI))) : NaN;

  // Zastoji (prekidi): (a) intervali znatno duži od medijane; (b) periodi gotovo bez pokreta
  const medInt = median(intervals);
  const longIntervals = intervals.filter((d) => d > 1.8 * medInt).length;
  const speedThr = 0.15 * median(openVel.concat(closeVel));
  const first = cycles[0].startIdx;
  const last = cycles[cycles.length - 1].endIdx;
  const pauses: { start: number; end: number }[] = [];
  let runStart: number | null = null;
  for (let i = first; i <= last; i++) {
    const still = Math.abs(vel[i]) < speedThr;
    if (still && runStart === null) runStart = i;
    if ((!still || i === last) && runStart !== null) {
      const dur = uni.t[i] - uni.t[runStart];
      if (dur >= 350) pauses.push({ start: uni.t[runStart], end: uni.t[i] });
      runStart = null;
    }
  }
  const pauseDurations = pauses.map((p) => p.end - p.start);

  const activeDurationS = (uni.t[cycles[cycles.length - 1].endIdx] - uni.t[cycles[0].startIdx]) / 1000;

  const metrics: MetricValues = {
    repetitions: cycles.length,
    frequencyHz: intervals.length ? finiteOrNull(1000 / mean(intervals)) : null,
    meanIntervalMs: finiteOrNull(mean(intervals)),
    rhythmCv: intervals.length > 2 ? finiteOrNull(coefficientOfVariation(intervals)) : null,
    meanAmplitude: mean(amplitudes),
    maxValue: percentile(peaks, 90),
    amplitudeCv: finiteOrNull(coefficientOfVariation(amplitudes)),
    amplitudeDecrement: finiteOrNull(amplitudeDecrement),
    speedChange: finiteOrNull(speedChange),
    openingSpeed: mean(openVel),
    closingSpeed: mean(closeVel),
    hesitations: longIntervals + pauses.length,
    longestPauseMs: pauseDurations.length ? Math.max(...pauseDurations) : 0,
    activeDurationS,
  };

  const markers: Marker[] = [
    ...cycles.map((c, i) => ({ t: uni.t[c.peakIdx] / 1000, kind: 'peak' as const, label: String(i + 1) })),
    ...pauses.map((p) => ({ t: p.start / 1000, kind: 'pause' as const, label: `${Math.round(p.end - p.start)} ms` })),
  ];

  return { metrics, issues, main, markers, cycleAmplitudes: amplitudes, sampleRate: q.sampleRate, validRatio: q.validRatio };
}
