import type { Hand, QualityReport, TestResult } from '../lib/types';
import { HAND_LABEL, HAND_SHORT, TESTS, formatMetric } from '../lib/metrics';
import { compareHands, compareWithPrevious, describeResult, detectAnomaly, type Insight } from '../lib/insights';
import { findOpposite, findPrevious } from '../hooks/useResults';
import { AmplitudeBars, SignalChart, SpectrumChart, TapRateChart, TapScatter } from './charts/Charts';
import SpiralOverlay from './charts/SpiralOverlay';
import SkeletonReplay from './charts/SkeletonReplay';
import { Card, Delta, Disclaimer, HandBadge, MetricStat, SyntheticBadge } from './ui';
import { exportJson, exportSeriesCsv } from '../lib/storage/export';

export function QualityPanel({ quality }: { quality: QualityReport }) {
  const color = !quality.ok ? 'border-rose-200 bg-rose-50' : quality.issues.length ? 'border-amber-200 bg-amber-50' : 'border-emerald-200 bg-emerald-50';
  return (
    <div className={`rounded-2xl border p-4 ${color}`} role={quality.ok ? 'status' : 'alert'}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="font-semibold text-slate-900">
          {!quality.ok ? '⚠ Kvalitet podataka nije dovoljan' : quality.issues.length ? 'Kvalitet podataka: prihvatljiv uz napomene' : '✓ Kvalitet podataka: dobar'}
        </div>
        <div className="flex gap-3 text-xs text-slate-600">
          <span>
            Ocjena kvaliteta: <strong className="tabular-nums">{quality.score}/100</strong>
          </span>
          {quality.sampleRate !== undefined && (
            <span>
              Uzorkovanje: <strong className="tabular-nums">{quality.sampleRate.toFixed(1)} Hz</strong>
            </span>
          )}
          {quality.validRatio !== undefined && (
            <span>
              Validni podaci: <strong className="tabular-nums">{Math.round(quality.validRatio * 100)} %</strong>
            </span>
          )}
        </div>
      </div>
      {quality.issues.length > 0 && (
        <ul className="mt-2 space-y-1 text-sm">
          {quality.issues.map((i, k) => (
            <li key={k} className={i.severity === 'error' ? 'text-rose-800' : 'text-amber-800'}>
              {i.severity === 'error' ? '✕' : '!'} {i.message}
            </li>
          ))}
        </ul>
      )}
      {!quality.ok && <p className="mt-2 text-sm text-rose-900">Kako ne bismo prikazali nepouzdane rezultate, molimo ponovite test.</p>}
    </div>
  );
}

export function InsightList({ items, title }: { items: Insight[]; title?: string }) {
  if (!items.length) return null;
  const icon = { neutral: 'ℹ', notice: '◆', positive: '✓' };
  const color = { neutral: 'text-sky-600', notice: 'text-amber-600', positive: 'text-emerald-600' };
  return (
    <div>
      {title && <h3 className="mb-2 text-sm font-semibold text-slate-700">{title}</h3>}
      <ul className="space-y-2">
        {items.map((i, k) => (
          <li key={k} className="flex gap-2.5 rounded-xl bg-slate-50 px-3 py-2.5 text-sm text-slate-700">
            <span className={`mt-px ${color[i.tone]}`} aria-hidden>
              {icon[i.tone]}
            </span>
            <span>{i.text}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Uporedni prikaz lijeve i desne ruke za primarne metrike. */
export function HandComparison({ left, right }: { left?: TestResult; right?: TestResult }) {
  const r0 = left ?? right;
  if (!r0) return null;
  const defs = TESTS[r0.type].metrics.filter((d) => d.primary);
  return (
    <div className="space-y-4">
      {defs.map((d) => {
        const a = left?.metrics[d.key] ?? null;
        const b = right?.metrics[d.key] ?? null;
        const max = Math.max(Math.abs(a ?? 0), Math.abs(b ?? 0)) || 1;
        return (
          <div key={d.key}>
            <div className="mb-1 flex justify-between text-xs font-medium text-slate-600">
              <span>{d.label}</span>
              <span className="text-slate-400">{d.unit}</span>
            </div>
            {(['left', 'right'] as Hand[]).map((h) => {
              const v = h === 'left' ? a : b;
              return (
                <div key={h} className="flex items-center gap-2 py-0.5">
                  <span className="w-12 text-xs text-slate-500">{HAND_SHORT[h]}</span>
                  <div className="h-3 flex-1 overflow-hidden rounded-full bg-slate-100">
                    <div className={`h-full rounded-full ${h === 'left' ? 'bg-indigo-500' : 'bg-teal-500'}`} style={{ width: `${v == null ? 0 : (Math.abs(v) / max) * 100}%` }} />
                  </div>
                  <span className="w-16 text-right text-xs font-semibold tabular-nums text-slate-800">{formatMetric(v, d)}</span>
                </div>
              );
            })}
          </div>
        );
      })}
    </div>
  );
}

export default function ResultReport({ result, history, onRetry }: { result: TestResult; history: TestResult[]; onRetry?: () => void }) {
  const info = TESTS[result.type];
  const r = result;
  const prev = findPrevious(r, history);
  const opposite = findOpposite(r, history);
  const left = r.hand === 'left' ? r : opposite;
  const right = r.hand === 'right' ? r : opposite;
  const insights = describeResult(r);
  const handInsights = compareHands(left, right);
  const prevInsights = compareWithPrevious(r, prev);
  const anomaly = r.quality.ok ? detectAnomaly(r, history) : null;
  const primary = info.metrics.filter((m) => m.primary);
  const s = r.series;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-xl font-bold text-slate-900">{info.title}</h2>
            <HandBadge hand={r.hand} />
            {r.synthetic && <SyntheticBadge />}
          </div>
          <p className="mt-1 text-sm text-slate-500">
            {info.short} · {new Date(r.createdAt).toLocaleString('bs-BA')}
            {r.scenario ? ` · scenario: ${r.scenario}` : ''}
          </p>
        </div>
        <div className="no-print flex flex-wrap gap-2">
          {onRetry && (
            <button className={r.quality.ok ? 'btn-secondary' : 'btn-primary'} onClick={onRetry}>
              ↻ Ponovi test
            </button>
          )}
          <button className="btn-ghost" onClick={() => exportJson([r], `${r.type}-${r.hand}-${r.id.slice(0, 8)}.json`)}>
            JSON
          </button>
          <button className="btn-ghost" onClick={() => exportSeriesCsv(r)}>
            CSV serija
          </button>
        </div>
      </div>

      <QualityPanel quality={r.quality} />

      {!r.quality.ok ? (
        s.main.length > 0 && (
          <Card title="Prikupljeni signal" subtitle="Prikazano samo radi uvida u uslove snimanja – metrike nisu izračunate.">
            <SignalChart data={s.main} label={s.mainLabel} color="#94a3b8" />
          </Card>
        )
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {primary.map((d) => (
              <MetricStat key={d.key} def={d} value={r.metrics[d.key]} trend={<Delta current={r.metrics[d.key]} previous={prev?.metrics[d.key]} def={d} />} />
            ))}
          </div>

          <div className="grid gap-5 lg:grid-cols-3">
            <div className="space-y-5 lg:col-span-2">
              {r.type === 'tapping' && (
                <>
                  <Card title="Brzina dodirivanja tokom vremena">
                    <TapRateChart binned={s.secondary ?? []} instant={s.main} />
                  </Card>
                  {s.taps && s.targets && s.area && (
                    <Card title="Koordinate dodira" subtitle="Zeleno – ispravni dodiri, crveno – pogrešni.">
                      <TapScatter taps={s.taps} targets={s.targets} area={s.area} />
                    </Card>
                  )}
                </>
              )}
              {(r.type === 'fingerTap' || r.type === 'handOpen') && (
                <>
                  <Card title={s.mainLabel} subtitle="Sivo – originalni signal; boja – Savitzky–Golay filtrirano; vertikalne linije – detektovana ponavljanja (crveno: zastoji).">
                    <SignalChart data={s.main} markers={s.markers} label={s.mainLabel} color={info.accent} />
                  </Card>
                  <div className="grid gap-5 md:grid-cols-2">
                    <Card title="Amplituda po ponavljanju">
                      <AmplitudeBars amplitudes={s.cycleAmplitudes ?? []} color={info.accent} />
                    </Card>
                    <Card title="Animirani skelet šake">
                      <SkeletonReplay frames={s.frames ?? []} highlight={r.type === 'fingerTap' ? 'pinch' : 'open'} />
                    </Card>
                  </div>
                </>
              )}
              {r.type === 'spiral' && s.spiral && (
                <>
                  <Card title="Referentna spirala i putanja" subtitle="Boja putanje prikazuje odstupanje od spirale.">
                    <SpiralOverlay {...s.spiral} />
                  </Card>
                  <div className="grid gap-5 md:grid-cols-2">
                    <Card title="Brzina crtanja">
                      <SignalChart data={s.main} label={s.mainLabel} color="#4f46e5" height={200} />
                    </Card>
                    <Card title="Odstupanje kroz vrijeme">
                      <SignalChart data={s.secondary ?? []} label={s.secondaryLabel ?? ''} color="#e11d48" height={200} />
                    </Card>
                  </div>
                </>
              )}
              {r.type === 'stability' && (
                <>
                  <Card title={s.mainLabel} subtitle="Sivo – pomak od srednjeg položaja; plavo – oscilacije nakon uklanjanja sporog drifta.">
                    <SignalChart data={s.main} label={s.mainLabel} color="#2563eb" />
                  </Card>
                  <div className="grid gap-5 md:grid-cols-2">
                    <Card title="Spektar oscilacija (FFT)" subtitle="Analizirani opseg 2–12 Hz.">
                      <SpectrumChart spectrum={s.spectrum ?? []} dominant={r.metrics.dominantFrequencyHz} />
                    </Card>
                    <Card title="Animirani skelet šake">
                      <SkeletonReplay frames={s.frames ?? []} />
                    </Card>
                  </div>
                </>
              )}
            </div>

            <div className="space-y-5">
              <Card title="Automatska objašnjenja" subtitle="Generisano direktno iz izmjerenih vrijednosti.">
                <div className="space-y-4">
                  <InsightList items={insights} />
                  <InsightList items={prevInsights} title="Poređenje sa prethodnim testiranjem" />
                  {anomaly && (
                    <InsightList
                      title="Poređenje sa vašom istorijom (Isolation Forest)"
                      items={[
                        {
                          tone: anomaly.unusual ? 'notice' : 'positive',
                          text: anomaly.unusual
                            ? `Ovo mjerenje se statistički razlikuje od vaših ${anomaly.basedOn} prethodnih mjerenja (skor ${anomaly.score.toFixed(2)}). To može biti posljedica uslova snimanja ili načina izvođenja.`
                            : `Mjerenje je u skladu sa vaših ${anomaly.basedOn} prethodnih mjerenja (skor ${anomaly.score.toFixed(2)}).`,
                        },
                      ]}
                    />
                  )}
                </div>
              </Card>
              <Card title="Lijeva i desna ruka" subtitle={opposite ? `Poređenje sa: ${HAND_LABEL[opposite.hand].toLowerCase()}, ${new Date(opposite.createdAt).toLocaleDateString('bs-BA')}` : undefined}>
                {opposite ? (
                  <div className="space-y-4">
                    <HandComparison left={left} right={right} />
                    <InsightList items={handInsights} />
                  </div>
                ) : (
                  <p className="text-sm text-slate-500">Izvedite test i drugom rukom kako biste dobili poređenje.</p>
                )}
              </Card>
            </div>
          </div>

          <Card title="Sve izmjerene vrijednosti">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-left text-xs uppercase tracking-wide text-slate-500">
                    <th className="py-2 pr-4 font-medium">Metrika</th>
                    <th className="py-2 pr-4 text-right font-medium">Vrijednost</th>
                    <th className="py-2 pr-4 text-right font-medium">Prethodno</th>
                    <th className="hidden py-2 font-medium md:table-cell">Opis</th>
                  </tr>
                </thead>
                <tbody>
                  {info.metrics.map((d) => (
                    <tr key={d.key} className="border-b border-slate-100 last:border-0">
                      <td className="py-2 pr-4 font-medium text-slate-800">{d.label}</td>
                      <td className="py-2 pr-4 text-right tabular-nums">
                        {formatMetric(r.metrics[d.key], d)} <span className="text-slate-400">{d.unit}</span>
                      </td>
                      <td className="py-2 pr-4 text-right tabular-nums text-slate-500">{prev ? formatMetric(prev.metrics[d.key], d) : '—'}</td>
                      <td className="hidden py-2 text-xs text-slate-500 md:table-cell">{d.help}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {r.type === 'stability' && <p className="mt-3 text-xs text-slate-500">* Milimetri su približni – izvedeni uz pretpostavku da je rastojanje od zgloba do baze srednjeg prsta oko 9 cm.</p>}
          </Card>
        </>
      )}
      <Disclaimer compact />
    </div>
  );
}
