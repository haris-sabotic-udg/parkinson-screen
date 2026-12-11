import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useResults } from '../hooks/useResults';
import { Card, EmptyState, HandBadge, SyntheticBadge } from '../components/ui';
import { TESTS, formatMetric, metricDef } from '../lib/metrics';
import { TEST_TYPES, type Hand, type TestType } from '../lib/types';
import { deleteResult } from '../lib/storage/db';
import { exportCsv, exportJson } from '../lib/storage/export';

export default function HistoryPage() {
  const { results, loading } = useResults();
  const [type, setType] = useState<TestType | 'all'>('all');
  const [hand, setHand] = useState<Hand | 'all'>('all');
  const [hideSynthetic, setHideSynthetic] = useState(false);

  const filtered = useMemo(
    () =>
      results
        .filter((r) => (type === 'all' || r.type === type) && (hand === 'all' || r.hand === hand) && (!hideSynthetic || !r.synthetic))
        .reverse(),
    [results, type, hand, hideSynthetic],
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Istorija testiranja</h1>
          <p className="mt-1 text-slate-600">Svi rezultati sačuvani lokalno na ovom uređaju.</p>
        </div>
        <div className="flex gap-2">
          <button className="btn-secondary" disabled={!filtered.length} onClick={() => exportJson(filtered)}>⤓ JSON</button>
          <button className="btn-secondary" disabled={!filtered.length} onClick={() => exportCsv(filtered)}>⤓ CSV</button>
        </div>
      </div>

      <Card>
        <div className="mb-4 flex flex-wrap items-center gap-3 text-sm">
          <select className="rounded-lg border border-slate-300 px-2 py-1.5" value={type} onChange={(e) => setType(e.target.value as TestType | 'all')} aria-label="Filter po testu">
            <option value="all">Svi testovi</option>
            {TEST_TYPES.map((t) => (
              <option key={t} value={t}>{TESTS[t].title}</option>
            ))}
          </select>
          <select className="rounded-lg border border-slate-300 px-2 py-1.5" value={hand} onChange={(e) => setHand(e.target.value as Hand | 'all')} aria-label="Filter po ruci">
            <option value="all">Obje ruke</option>
            <option value="left">Lijeva</option>
            <option value="right">Desna</option>
          </select>
          <label className="flex items-center gap-2 text-slate-600">
            <input type="checkbox" checked={hideSynthetic} onChange={(e) => setHideSynthetic(e.target.checked)} /> Sakrij sintetičke
          </label>
          <span className="ml-auto text-slate-400">{filtered.length} rezultata</span>
        </div>

        {loading ? (
          <p className="text-slate-500">Učitavanje…</p>
        ) : !filtered.length ? (
          <EmptyState title="Nema rezultata">
            <Link to="/tests" className="text-sky-700 underline">Pokrenite test</Link> ili učitajte demo istoriju.
          </EmptyState>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="py-2 pr-3">Datum</th>
                  <th className="py-2 pr-3">Test</th>
                  <th className="py-2 pr-3">Ruka</th>
                  <th className="py-2 pr-3">Ključna metrika</th>
                  <th className="py-2 pr-3">Kvalitet</th>
                  <th className="py-2" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((r) => {
                  const info = TESTS[r.type];
                  const def = metricDef(r.type, info.keyMetric);
                  return (
                    <tr key={r.id} className="hover:bg-slate-50">
                      <td className="py-2 pr-3 whitespace-nowrap text-slate-500">{new Date(r.createdAt).toLocaleString('bs-BA', { dateStyle: 'short', timeStyle: 'short' })}</td>
                      <td className="py-2 pr-3">
                        <Link to={`/results/${r.id}`} className="font-medium text-slate-800 hover:text-sky-700">{info.title}</Link>
                        {r.synthetic && <SyntheticBadge className="ml-2" />}
                      </td>
                      <td className="py-2 pr-3"><HandBadge hand={r.hand} /></td>
                      <td className="py-2 pr-3 tabular-nums">
                        {formatMetric(r.metrics[info.keyMetric], def)} <span className="text-slate-400">{def?.unit}</span>
                        <span className="ml-1 text-xs text-slate-400">({def?.label})</span>
                      </td>
                      <td className="py-2 pr-3">
                        <span className={`chip ${r.quality.ok ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'}`}>{r.quality.score} / 100</span>
                      </td>
                      <td className="py-2 text-right">
                        <button className="btn-ghost text-rose-600" aria-label="Obriši rezultat" onClick={() => confirm('Obrisati ovaj rezultat?') && deleteResult(r.id)}>
                          🗑
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
