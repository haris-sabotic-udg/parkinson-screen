import type { AnalysisOutput, QualityIssue, TappingInput, TimePoint } from '../types';
import { coefficientOfVariation, diff, finiteOrNull, linearRegression, mean, relativeChange, std } from '../signal/math';
import { buildQuality } from './quality';

/**
 * Test 1 – naizmjenično dodirivanje dva polja na ekranu.
 * Statistička analiza ritma, brzine i tačnosti dodira (bez AI modela).
 */
export function analyzeTapping(input: TappingInput): AnalysisOutput {
  const { taps, durationMs, plannedDurationMs } = input;
  const durS = Math.max(durationMs, 1) / 1000;
  const correct = taps.filter((t) => t.correct);
  const errors = taps.length - correct.length;
  const times = correct.map((t) => t.t);
  const intervals = diff(times); // ms

  // Brzina po intervalima: prva i zadnja trećina testa
  const third = Math.max(1, Math.floor(intervals.length / 3));
  const firstRate = 1000 / mean(intervals.slice(0, third));
  const lastRate = 1000 / mean(intervals.slice(-third));

  // Trend trenutne brzine (dodira/s) kroz vrijeme
  const instRate: TimePoint[] = intervals.map((dt, i) => ({ t: times[i + 1] / 1000, v: 1000 / dt }));
  const reg = linearRegression(
    instRate.map((p) => p.t),
    instRate.map((p) => p.v),
  );

  // Broj dodira po sekundi (binovi od 1 s)
  const bins = Math.max(1, Math.round(plannedDurationMs / 1000));
  const binned: TimePoint[] = Array.from({ length: bins }, (_, i) => ({ t: i + 0.5, v: 0 }));
  for (const t of times) {
    const b = Math.min(bins - 1, Math.floor(t / 1000));
    binned[b].v += 1;
  }

  // Preciznost: srednje rastojanje tačnih dodira od centra cilja (u radijusima cilja)
  const offsets = correct
    .filter((t) => t.target !== null)
    .map((t) => {
      const c = input.targets[t.target!];
      return Math.hypot(t.x - c.x, t.y - c.y) / c.r;
    });

  const metrics = {
    totalTaps: taps.length,
    correctTaps: correct.length,
    errorTaps: errors,
    accuracy: taps.length ? (correct.length / taps.length) * 100 : null,
    tapsPerSecond: correct.length / durS,
    meanIntervalMs: finiteOrNull(mean(intervals)),
    intervalSdMs: intervals.length > 1 ? std(intervals) : null,
    rhythmCv: intervals.length > 2 ? finiteOrNull(coefficientOfVariation(intervals)) : null,
    speedChange: intervals.length >= 6 ? finiteOrNull(relativeChange(firstRate, lastRate)) : null,
    rateSlope: instRate.length > 3 ? reg.slope : null,
    meanOffset: offsets.length ? mean(offsets) : null,
  };

  const issues: QualityIssue[] = [];
  if (durationMs < plannedDurationMs * 0.9) {
    issues.push({ code: 'incomplete', severity: 'error', message: 'Test je prekinut prije isteka predviđenog vremena.' });
  }
  if (correct.length < 8) {
    issues.push({
      code: 'insufficient-data',
      severity: 'error',
      message: `Zabilježeno je samo ${correct.length} ispravnih dodira – premalo za pouzdanu analizu ritma.`,
    });
  }
  if (taps.length > 0 && errors / taps.length > 0.4) {
    issues.push({
      code: 'too-many-errors',
      severity: errors / taps.length > 0.6 ? 'error' : 'warning',
      message: `Veliki udio pogrešnih dodira (${Math.round((errors / taps.length) * 100)} %). Pokušajte dodirivati polja naizmjenično.`,
    });
  }

  return {
    metrics,
    quality: buildQuality(issues, { sampleRate: undefined, validRatio: taps.length ? correct.length / taps.length : 0 }),
    series: {
      main: instRate,
      mainLabel: 'Trenutna brzina (dodira/s)',
      secondary: binned,
      secondaryLabel: 'Dodira u sekundi',
      markers: taps.map((t) => ({ t: t.t / 1000, kind: t.correct ? 'tap' : 'error' })),
      taps,
      targets: input.targets,
      area: input.area,
    },
  };
}
