import type { AnalysisOutput, CameraInput, QualityIssue, TimePoint } from '../types';
import { clamp, finiteOrNull, mean, median, percentile, rms, std } from '../signal/math';
import { detrend, highPass, movingAverage } from '../signal/filters';
import { resampleUniform } from '../signal/resample';
import { dominantFrequency, powerSpectrum } from '../signal/fft';
import { buildQuality, assessCameraQuality } from './quality';

/**
 * Pretpostavljena dužina od zgloba do baze srednjeg prsta (mm).
 * Koristi se SAMO za približnu konverziju u milimetre – stvarna veličina šake varira.
 */
export const ASSUMED_HAND_SIZE_MM = 90;

/**
 * Test 5 – stabilnost šake ispred kamere.
 * Pozicija centroida šake se normalizuje veličinom šake, ravnomjerno uzorkuje,
 * spori drift (npr. pomjeranje kamere ili podlaktice) se uklanja visokopropusnim
 * filterom, a dominantna frekvencija oscilacija procjenjuje FFT-om.
 */
export function analyzeStability(input: CameraInput): AnalysisOutput {
  const { samples, plannedDurationMs, expectedHand } = input;
  const q = assessCameraQuality(samples, { plannedDurationMs, expectedHand });
  const issues: QualityIssue[] = [...q.issues];
  const valid = samples.filter(
    (s) => s.present && Number.isFinite(s.x) && Number.isFinite(s.y) && (s.size ?? 0) > 0,
  );
  if (valid.length < 30) {
    issues.push({ code: 'insufficient-data', severity: 'error', message: 'Nedovoljan broj validnih mjerenja položaja šake.' });
    return {
      metrics: {},
      quality: buildQuality(issues, { sampleRate: q.sampleRate, validRatio: q.validRatio }),
      series: { main: [], mainLabel: 'Pomak (mm)' },
    };
  }

  const handPx = median(valid.map((s) => s.size!));
  const toMm = ASSUMED_HAND_SIZE_MM / handPx;
  const fs = clamp(Math.round(q.sampleRate), 10, 60);
  const times = valid.map((s) => s.t);
  const rx = resampleUniform(times, valid.map((s) => s.x! * toMm), fs, 300);
  const ry = resampleUniform(times, valid.map((s) => s.y! * toMm), fs, 300);
  const hasTip = valid.every((s) => Number.isFinite(s.tipX) && Number.isFinite(s.tipY));
  const tipRelX = hasTip ? resampleUniform(times, valid.map((s) => (s.tipX! - s.x!) * toMm), fs, 300).v : [];
  const tipRelY = hasTip ? resampleUniform(times, valid.map((s) => (s.tipY! - s.y!) * toMm), fs, 300).v : [];

  // Uklanjanje linearnog trenda i sporog drifta (prozor 1 s ⇒ propušta > ~1 Hz)
  const dx = detrend(rx.v);
  const dy = detrend(ry.v);
  const win = Math.max(3, Math.round(fs));
  const hx = highPass(rx.v, win);
  const hy = highPass(ry.v, win);
  const tx = movingAverage(rx.v, win);
  const ty = movingAverage(ry.v, win);

  const radial = dx.map((x, i) => Math.hypot(x, dy[i]));
  const osc = hx.map((x, i) => Math.hypot(x, hy[i]));
  const oscRms = Math.sqrt(rms(hx) ** 2 + rms(hy) ** 2);
  const p2p = Math.hypot(percentile(hx, 95) - percentile(hx, 5), percentile(hy, 95) - percentile(hy, 5));
  const drift = Math.hypot(tx[tx.length - 1] - tx[0], ty[ty.length - 1] - ty[0]);
  let path = 0;
  for (let i = 1; i < hx.length; i++) path += Math.hypot(hx[i] - hx[i - 1], hy[i] - hy[i - 1]);
  const pathVelocity = path / ((rx.t[rx.t.length - 1] - rx.t[0]) / 1000);
  const tipRms = hasTip
    ? Math.sqrt(rms(highPass(tipRelX, win)) ** 2 + rms(highPass(tipRelY, win)) ** 2)
    : NaN;

  // Spektar: zbir spektara snage x i y komponente
  const sx = powerSpectrum(hx, fs);
  const sy = powerSpectrum(hy, fs);
  const spec = { freqs: sx.freqs, power: sx.power.map((p, i) => p + sy.power[i]) };
  const fmax = Math.min(12, fs / 2 - 0.5);
  const dom = dominantFrequency(spec, 2, fmax);
  const freqReliable =
    !!dom && fs >= 15 && dom.peakToMedian >= 4 && dom.relativePower >= 0.15 && oscRms >= 0.25;

  const metrics = {
    meanDisplacementMm: mean(radial),
    positionSdMm: Math.sqrt(std(dx) ** 2 + std(dy) ** 2),
    oscillationRmsMm: oscRms,
    oscillationP2pMm: p2p,
    pathVelocityMmS: pathVelocity,
    fingertipRmsMm: finiteOrNull(tipRms),
    driftMm: drift,
    dominantFrequencyHz: freqReliable ? dom!.freq : null,
    frequencyPeakRatio: dom ? finiteOrNull(dom.relativePower * 100) : null,
    sampleRateHz: q.sampleRate,
  };

  if (drift > 40 || metrics.positionSdMm > 25) {
    issues.push({
      code: 'excess-movement',
      severity: 'warning',
      message: 'Šaka (ili kamera) se znatno pomjerala tokom testa. Oslonite podlakticu i postavite uređaj na stabilnu podlogu.',
    });
  }
  if (fs < 15) {
    issues.push({
      code: 'low-fps',
      severity: 'warning',
      message: 'Zbog niske brzine uzorkovanja frekvencija oscilacija se ne može pouzdano procijeniti.',
    });
  }

  const main: TimePoint[] = rx.t.map((t, i) => ({ t: (t - rx.t[0]) / 1000, v: radial[i], f: osc[i] }));
  const spectrum = spec.freqs
    .map((f, i) => ({ f, p: spec.power[i] }))
    .filter((p) => p.f > 0.5 && p.f <= Math.min(15, fs / 2));

  return {
    metrics,
    quality: buildQuality(issues, { sampleRate: q.sampleRate, validRatio: q.validRatio }),
    series: {
      main,
      mainLabel: 'Pomak od srednjeg položaja (mm, približno)',
      secondary: main.map((p) => ({ t: p.t, v: p.f! })),
      secondaryLabel: 'Oscilacije nakon uklanjanja drifta (mm)',
      spectrum,
      frames: samples
        .filter((s, i) => s.present && s.lm && i % 2 === 0)
        .map((s) => ({ t: s.t / 1000, lm: s.lm!.map((v) => Math.round(v * 1000) / 1000) })),
    },
  };
}
