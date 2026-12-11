import type { TestResult } from '../types';
import { HAND_SHORT, TESTS } from '../metrics';

function download(name: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const stamp = () => new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');

export function exportJson(results: TestResult[], name = `parkinsonscreen-${stamp()}.json`) {
  const payload = {
    app: 'ParkinsonScreen',
    note: 'Edukativni i istraživački prototip. Podaci nisu medicinska dijagnoza.',
    exportedAt: new Date().toISOString(),
    count: results.length,
    results,
  };
  download(name, JSON.stringify(payload, null, 2), 'application/json');
}

function csvCell(v: unknown): string {
  if (v === null || v === undefined) return '';
  const s = String(v);
  return /[",;\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** CSV sa jednim redom po rezultatu i kolonom po metrici. */
export function resultsToCsv(results: TestResult[]): string {
  const metricKeys = Array.from(new Set(results.flatMap((r) => Object.keys(r.metrics)))).sort();
  const header = ['id', 'datum', 'test', 'ruka', 'sinteticki', 'scenario', 'sesija', 'kvalitet_ok', 'kvalitet_ocjena', 'fps', ...metricKeys];
  const rows = results.map((r) => [
    r.id,
    new Date(r.createdAt).toISOString(),
    TESTS[r.type].short,
    HAND_SHORT[r.hand],
    r.synthetic ? 'da' : 'ne',
    r.scenario ?? '',
    r.sessionId ?? '',
    r.quality.ok ? 'da' : 'ne',
    r.quality.score,
    r.quality.sampleRate?.toFixed(1) ?? '',
    ...metricKeys.map((k) => r.metrics[k]),
  ]);
  return [header, ...rows].map((row) => row.map(csvCell).join(',')).join('\n');
}

export function exportCsv(results: TestResult[], name = `parkinsonscreen-${stamp()}.csv`) {
  download(name, '﻿' + resultsToCsv(results), 'text/csv;charset=utf-8');
}

/** CSV vremenske serije jednog rezultata (originalne i filtrirane vrijednosti). */
export function exportSeriesCsv(r: TestResult) {
  const lines = ['t_s,vrijednost,filtrirano', ...r.series.main.map((p) => `${p.t.toFixed(4)},${p.v},${p.f ?? ''}`)];
  download(`${r.type}-${r.hand}-${r.id.slice(0, 8)}.csv`, lines.join('\n'), 'text/csv;charset=utf-8');
}
