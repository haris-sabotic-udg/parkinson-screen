import type { CameraSample, Hand, QualityIssue, QualityReport } from '../types';
import { estimateSampleRate } from '../signal/resample';

export function buildQuality(issues: QualityIssue[], extra: Partial<QualityReport> = {}): QualityReport {
  const errors = issues.filter((i) => i.severity === 'error').length;
  const warnings = issues.length - errors;
  const score = Math.max(0, 100 - errors * 40 - warnings * 12);
  return { ok: errors === 0, score, issues, ...extra };
}

export interface CameraQualityOptions {
  plannedDurationMs: number;
  expectedHand: Hand;
  minFps?: number;
  warnFps?: number;
  minPresence?: number;
  maxGapMs?: number;
}

export interface CameraQualityStats {
  issues: QualityIssue[];
  sampleRate: number;
  validRatio: number;
  longestGapMs: number;
}

/**
 * Provjera uslova snimanja: prisustvo šake, prekidi praćenja, brzina uzorkovanja,
 * kompletnost testa i promjena ruke tokom testa.
 */
export function assessCameraQuality(samples: CameraSample[], opts: CameraQualityOptions): CameraQualityStats {
  const { plannedDurationMs, expectedHand, minFps = 12, warnFps = 20, minPresence = 0.7, maxGapMs = 1000 } = opts;
  const issues: QualityIssue[] = [];
  const present = samples.filter((s) => s.present);
  const validRatio = samples.length ? present.length / samples.length : 0;
  const sampleRate = estimateSampleRate(samples.map((s) => s.t));

  if (present.length === 0) {
    issues.push({ code: 'no-hand', severity: 'error', message: 'Šaka nije detektovana u kadru tokom testa.' });
    return { issues, sampleRate, validRatio, longestGapMs: plannedDurationMs };
  }
  if (validRatio < minPresence) {
    issues.push({
      code: 'no-hand',
      severity: 'error',
      message: `Šaka je bila vidljiva samo u ${Math.round(validRatio * 100)} % frejmova (potrebno najmanje ${Math.round(minPresence * 100)} %).`,
    });
  }

  // Najduži prekid praćenja
  let longestGapMs = 0;
  let gapStart: number | null = null;
  for (const s of samples) {
    if (!s.present && gapStart === null) gapStart = s.t;
    if (s.present && gapStart !== null) {
      longestGapMs = Math.max(longestGapMs, s.t - gapStart);
      gapStart = null;
    }
  }
  if (gapStart !== null && samples.length) longestGapMs = Math.max(longestGapMs, samples[samples.length - 1].t - gapStart);
  if (longestGapMs > maxGapMs) {
    issues.push({
      code: 'tracking-lost',
      severity: longestGapMs > 2 * maxGapMs ? 'error' : 'warning',
      message: `Praćenje šake je prekinuto u trajanju od ${(longestGapMs / 1000).toFixed(1)} s.`,
    });
  }

  if (sampleRate < minFps) {
    issues.push({
      code: 'low-fps',
      severity: 'error',
      message: `Brzina uzorkovanja je preniska (${sampleRate.toFixed(1)} fps; potrebno najmanje ${minFps} fps). Zatvorite druge aplikacije ili poboljšajte osvjetljenje.`,
    });
  } else if (sampleRate < warnFps) {
    issues.push({
      code: 'low-fps',
      severity: 'warning',
      message: `Brzina uzorkovanja je relativno niska (${sampleRate.toFixed(1)} fps), što smanjuje preciznost mjerenja brzih pokreta.`,
    });
  }

  const duration = samples.length ? samples[samples.length - 1].t - samples[0].t : 0;
  if (duration < plannedDurationMs * 0.8) {
    issues.push({ code: 'incomplete', severity: 'error', message: 'Test je prekinut prije predviđenog trajanja.' });
  }

  // Promjena ruke: postoji li duži kontinuirani niz frejmova sa suprotnom oznakom ruke?
  const labeled = present.filter((s) => s.handedness && (s.handednessScore ?? 1) >= 0.6);
  if (labeled.length > 10) {
    const counts = { Left: 0, Right: 0 };
    for (const s of labeled) counts[s.handedness!]++;
    const majority: 'Left' | 'Right' = counts.Left >= counts.Right ? 'Left' : 'Right';
    let runStart: number | null = null;
    let longestOther = 0;
    for (const s of labeled) {
      if (s.handedness !== majority) {
        if (runStart === null) runStart = s.t;
        longestOther = Math.max(longestOther, s.t - runStart);
      } else runStart = null;
    }
    if (longestOther > 1000) {
      issues.push({
        code: 'hand-changed',
        severity: 'error',
        message: 'Izgleda da je tokom testa došlo do promjene ruke. Test izvedite jednom rukom od početka do kraja.',
      });
    }
    const expectedLabel = expectedHand === 'left' ? 'Left' : 'Right';
    if (majority !== expectedLabel && counts[majority] / labeled.length > 0.8) {
      issues.push({
        code: 'hand-mismatch',
        severity: 'warning',
        message: `Model je prepoznao ${majority === 'Left' ? 'lijevu' : 'desnu'} ruku, a odabrana je ${expectedHand === 'left' ? 'lijeva' : 'desna'}. Provjerite da li testirate pravu ruku.`,
      });
    }
  }

  return { issues, sampleRate, validRatio, longestGapMs };
}
