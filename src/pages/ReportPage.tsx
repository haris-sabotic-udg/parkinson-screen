import { Link } from 'react-router-dom';
import { useResults } from '../hooks/useResults';
import { Disclaimer, EmptyState, SyntheticBadge } from '../components/ui';
import { InsightList } from '../components/ResultReport';
import { compareHands, describeResult } from '../lib/insights';
import { HAND_SHORT, TESTS, formatMetric } from '../lib/metrics';
import { HANDS, TEST_TYPES, type Hand, type TestResult, type TestType } from '../lib/types';

function latest(rs: TestResult[], type: TestType, hand: Hand) {
  for (let i = rs.length - 1; i >= 0; i--) if (rs[i].type === type && rs[i].hand === hand) return rs[i];
  return undefined;
}

export default function ReportPage() {
  const { results, loading } = useResults();
  const valid = results.filter((r) => r.quality.ok);
  const tested = TEST_TYPES.filter((t) => HANDS.some((h) => latest(valid, t, h)));

  if (loading) return <p className="text-slate-500">Učitavanje…</p>;
  if (!tested.length)
    return (
      <EmptyState title="Nema rezultata za izvještaj" action={<Link to="/tests" className="btn-primary">Testovi</Link>}>
        Izvještaj se pravi iz posljednjih validnih rezultata svakog testa.
      </EmptyState>
    );

  return (
    <article className="mx-auto max-w-4xl space-y-6 bg-white">
      <div className="no-print flex justify-between">
        <Link to="/" className="text-sm font-medium text-sky-700 hover:underline">← Dashboard</Link>
        <button className="btn-primary" onClick={() => window.print()}>🖨 Štampaj / sačuvaj PDF</button>
      </div>

      <header className="border-b-2 border-sky-600 pb-4">
        <h1 className="text-2xl font-bold text-slate-900">ParkinsonScreen – izvještaj o motoričkim funkcijama</h1>
        <p className="mt-1 text-sm text-slate-500">Generisano: {new Date().toLocaleString('bs-BA')} · posljednji validni rezultati svakog testa</p>
      </header>

      <Disclaimer compact />

      {tested.map((t, i) => {
        const info = TESTS[t];
        const left = latest(valid, t, 'left');
        const right = latest(valid, t, 'right');
        const primary = info.metrics.filter((m) => m.primary);
        const insights = [...(left ? describeResult(left) : []), ...(right ? describeResult(right) : []), ...compareHands(left, right)];
        return (
          <section key={t} className={i > 0 && i % 2 === 0 ? 'print-break' : ''}>
            <h2 className="flex items-center gap-2 text-lg font-semibold text-slate-900">
              {info.title} <span className="text-sm font-normal text-slate-400">· {info.short}</span>
              {(left?.synthetic || right?.synthetic) && <SyntheticBadge />}
            </h2>
            <table className="mt-2 w-full border border-slate-200 text-sm">
              <thead className="bg-slate-50 text-left text-xs text-slate-500">
                <tr>
                  <th className="px-3 py-1.5">Metrika</th>
                  {HANDS.map((h) => (
                    <th key={h} className="px-3 py-1.5 text-right">{HAND_SHORT[h]}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {primary.map((m) => (
                  <tr key={m.key}>
                    <td className="px-3 py-1.5">{m.label} {m.unit && <span className="text-slate-400">({m.unit})</span>}</td>
                    <td className="px-3 py-1.5 text-right tabular-nums">{formatMetric(left?.metrics[m.key], m)}</td>
                    <td className="px-3 py-1.5 text-right tabular-nums">{formatMetric(right?.metrics[m.key], m)}</td>
                  </tr>
                ))}
                <tr className="text-xs text-slate-400">
                  <td className="px-3 py-1">Datum / kvalitet</td>
                  {[left, right].map((r, k) => (
                    <td key={k} className="px-3 py-1 text-right">{r ? `${new Date(r.createdAt).toLocaleDateString('bs-BA')} · ${r.quality.score}/100` : '—'}</td>
                  ))}
                </tr>
              </tbody>
            </table>
            {insights.length > 0 && (
              <div className="mt-3">
                <InsightList items={insights} />
              </div>
            )}
          </section>
        );
      })}

      <footer className="border-t border-slate-200 pt-3 text-xs text-slate-400">
        Vrijednosti označene sa * (mm) su približne. Rezultati opisuju izmjerene karakteristike pokreta i nisu medicinska dijagnoza.
      </footer>
    </article>
  );
}
