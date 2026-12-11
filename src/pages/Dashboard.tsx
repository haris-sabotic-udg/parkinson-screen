import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useResults } from '../hooks/useResults';
import { TestCards } from './TestsPage';
import { Card, Disclaimer, EmptyState, HandBadge, SyntheticBadge } from '../components/ui';
import { TrendChart, type TrendRow } from '../components/charts/Charts';
import { HandComparison } from '../components/ResultReport';
import { TestIcon } from '../components/Illustrations';
import { DOMAIN_LABEL, DOMAIN_METRICS, HAND_SHORT, TESTS, formatMetric, metricDef, type Domain } from '../lib/metrics';
import { HANDS, TEST_TYPES, type Hand, type TestResult, type TestType } from '../lib/types';
import { exportCsv, exportJson } from '../lib/storage/export';

function latest(results: TestResult[], type: TestType, hand: Hand) {
  for (let i = results.length - 1; i >= 0; i--) if (results[i].type === type && results[i].hand === hand) return results[i];
  return undefined;
}

export default function Dashboard() {
  const { results: all, loading } = useResults();
  const valid = useMemo(() => all.filter((r) => r.quality.ok), [all]);
  const [trendType, setTrendType] = useState<TestType>('tapping');
  const [compareType, setCompareType] = useState<TestType>('fingerTap');

  const trendInfo = TESTS[trendType];
  const trendDef = metricDef(trendType, trendInfo.keyMetric);
  const trendData: TrendRow[] = valid
    .filter((r) => r.type === trendType)
    .map((r) => ({ t: r.createdAt, [r.hand]: r.metrics[trendInfo.keyMetric] ?? null }));

  const last = valid[valid.length - 1];
  const hasSynthetic = valid.some((r) => r.synthetic);

  return (
    <div className="space-y-8">
      <section className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wider text-teal-600">Dashboard</p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-slate-900">Digitalna analiza motoričkih funkcija</h1>
          <p className="mt-2 max-w-2xl text-slate-600">
            Kamera, ekran na dodir i AI model za praćenje šake pretvaraju vaš uređaj u instrument za mjerenje brzine, amplitude, ritma i stabilnosti pokreta.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to="/session" className="btn-primary">▶ Kompletna sesija</Link>
          <Link to="/demo" className="btn-secondary">Demo režim</Link>
        </div>
      </section>

      <TestCards />

      {loading ? (
        <p className="text-slate-500">Učitavanje rezultata…</p>
      ) : valid.length === 0 ? (
        <EmptyState
          title="Još nema sačuvanih rezultata"
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Link to="/session" className="btn-primary">Pokreni sesiju</Link>
              <Link to="/demo" className="btn-secondary">Učitaj demo istoriju</Link>
            </div>
          }
        >
          Izvedite test ili u Demo režimu učitajte sintetičku istoriju da biste vidjeli grafikone i poređenja.
        </EmptyState>
      ) : (
        <>
          {hasSynthetic && (
            <div className="flex items-center gap-2 text-sm text-amber-800">
              <SyntheticBadge /> Prikaz uključuje simulirane rezultate iz Demo režima.
            </div>
          )}

          {/* Posljednji rezultati */}
          <Card
            title="Posljednji rezultati"
            subtitle={last ? `Zadnje testiranje: ${new Date(last.createdAt).toLocaleString('bs-BA')}` : undefined}
            action={
              <div className="flex flex-wrap gap-2">
                <button className="btn-ghost" onClick={() => exportJson(all)}>⤓ JSON</button>
                <button className="btn-ghost" onClick={() => exportCsv(all)}>⤓ CSV</button>
                <Link to="/report" className="btn-secondary">🖨 Izvještaj za štampu</Link>
              </div>
            }
          >
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              {TEST_TYPES.map((t) => {
                const info = TESTS[t];
                const def = metricDef(t, info.keyMetric);
                return (
                  <div key={t} className="rounded-xl border border-slate-200 p-4">
                    <div className="flex items-center gap-2 text-sm font-semibold text-slate-800">
                      <span className="grid h-7 w-7 place-items-center rounded-lg text-white" style={{ background: info.accent }}>
                        <TestIcon type={t} className="h-4 w-4" />
                      </span>
                      {info.title}
                    </div>
                    <div className="mt-1 text-xs text-slate-500">{def?.label}</div>
                    {HANDS.map((h) => {
                      const r = latest(valid, t, h);
                      return (
                        <div key={h} className="mt-2 flex items-baseline justify-between">
                          <span className="text-xs text-slate-500">{HAND_SHORT[h]}</span>
                          {r ? (
                            <Link to={`/results/${r.id}`} className="text-xl font-bold tabular-nums text-slate-900 hover:text-sky-700">
                              {formatMetric(r.metrics[info.keyMetric], def)} <span className="text-xs font-medium text-slate-400">{def?.unit}</span>
                            </Link>
                          ) : (
                            <span className="text-slate-300">—</span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          </Card>

          <div className="grid gap-6 lg:grid-cols-2">
            <Card
              title="Promjena rezultata kroz vrijeme"
              subtitle={`${trendDef?.label ?? ''}${trendDef?.unit ? ` (${trendDef.unit})` : ''}`}
              action={<TypeSelect value={trendType} onChange={setTrendType} />}
            >
              {trendData.length ? <TrendChart data={trendData} unit={trendDef?.unit} /> : <p className="text-sm text-slate-500">Nema rezultata za ovaj test.</p>}
            </Card>
            <Card title="Poređenje lijeve i desne ruke" subtitle="Posljednji validni rezultati" action={<TypeSelect value={compareType} onChange={setCompareType} />}>
              {latest(valid, compareType, 'left') || latest(valid, compareType, 'right') ? (
                <HandComparison left={latest(valid, compareType, 'left')} right={latest(valid, compareType, 'right')} />
              ) : (
                <p className="text-sm text-slate-500">Nema rezultata za ovaj test.</p>
              )}
            </Card>
          </div>

          <Card title="Pregled po domenima" subtitle="Brzina, koordinacija, stabilnost i amplituda – posljednje vrijednosti">
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
              {(Object.keys(DOMAIN_METRICS) as Domain[]).map((d) => (
                <div key={d} className="rounded-xl bg-slate-50 p-4">
                  <h3 className="text-sm font-semibold text-slate-800">{DOMAIN_LABEL[d]}</h3>
                  <ul className="mt-3 space-y-2">
                    {DOMAIN_METRICS[d].map(({ type, key }) => {
                      const def = metricDef(type, key);
                      return (
                        <li key={type + key} className="text-xs">
                          <div className="text-slate-500">
                            {def?.label} · <span className="text-slate-400">{TESTS[type].title}</span>
                          </div>
                          <div className="mt-0.5 flex gap-4 font-semibold tabular-nums text-slate-800">
                            {HANDS.map((h) => (
                              <span key={h}>
                                <span className="font-normal text-slate-400">{h === 'left' ? 'L' : 'D'} </span>
                                {formatMetric(latest(valid, type, h)?.metrics[key], def)} <span className="font-normal text-slate-400">{def?.unit}</span>
                              </span>
                            ))}
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ))}
            </div>
          </Card>

          <Card title="Istorija testiranja" action={<Link to="/history" className="btn-ghost">Prikaži sve →</Link>}>
            <ul className="divide-y divide-slate-100">
              {[...valid].reverse().slice(0, 6).map((r) => (
                <li key={r.id}>
                  <Link to={`/results/${r.id}`} className="flex flex-wrap items-center gap-3 py-2.5 text-sm hover:bg-slate-50">
                    <span className="w-40 text-slate-500">{new Date(r.createdAt).toLocaleString('bs-BA', { dateStyle: 'short', timeStyle: 'short' })}</span>
                    <span className="flex-1 font-medium text-slate-800">{TESTS[r.type].title}</span>
                    <HandBadge hand={r.hand} />
                    {r.synthetic && <SyntheticBadge />}
                  </Link>
                </li>
              ))}
            </ul>
          </Card>
        </>
      )}

      <Disclaimer />
    </div>
  );
}

function TypeSelect({ value, onChange }: { value: TestType; onChange: (t: TestType) => void }) {
  return (
    <select className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm" value={value} onChange={(e) => onChange(e.target.value as TestType)} aria-label="Izbor testa">
      {TEST_TYPES.map((t) => (
        <option key={t} value={t}>{TESTS[t].title}</option>
      ))}
    </select>
  );
}
