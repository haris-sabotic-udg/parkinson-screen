import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Card, SyntheticBadge } from '../components/ui';
import { GroupedBars, MultiSeriesChart } from '../components/charts/Charts';
import { InsightList } from '../components/ResultReport';
import { SCENARIOS, type ScenarioId } from '../lib/synthetic';
import { generateDemoHistory, scenarioResult } from '../lib/demoData';
import { describeResult } from '../lib/insights';
import { TESTS, formatMetric } from '../lib/metrics';
import { TEST_TYPES, type Hand, type TestType } from '../lib/types';
import { deleteWhere, saveResults } from '../lib/storage/db';
import { useResults } from '../hooks/useResults';

export default function DemoPage() {
  const [type, setType] = useState<TestType>('fingerTap');
  const [hand, setHand] = useState<Hand>('right');
  const [selected, setSelected] = useState<ScenarioId>('slowing');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const { results } = useResults();
  const syntheticCount = results.filter((r) => r.synthetic).length;

  // Isti seed za sve scenarije → razlike potiču samo od scenarija.
  const byScenario = useMemo(() => SCENARIOS.map((s) => ({ s, r: scenarioResult(s.id, type, hand, 7) })), [type, hand]);
  const asym = useMemo(() => ({ left: scenarioResult('asymmetric', type, 'left', 7), right: scenarioResult('asymmetric', type, 'right', 7) }), [type]);

  const info = TESTS[type];
  const primary = info.metrics.filter((m) => m.primary);
  const current = byScenario.find((x) => x.s.id === selected)!;

  const loadHistory = async () => {
    setBusy(true);
    setMsg(null);
    // pustiti UI da se osvježi prije sinhrone analize
    await new Promise((r) => setTimeout(r, 30));
    const data = generateDemoHistory();
    await saveResults(data);
    setBusy(false);
    setMsg(`Učitano ${data.length} sintetičkih rezultata (8 sesija). Pogledajte Dashboard.`);
  };
  const removeSynthetic = async () => {
    const n = await deleteWhere((r) => !!r.synthetic);
    setMsg(`Uklonjeno ${n} sintetičkih rezultata.`);
  };

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border-2 border-dashed border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
        <div className="flex flex-wrap items-center gap-2">
          <SyntheticBadge />
          <strong>SINTETIČKI PODACI</strong>
        </div>
        <p className="mt-1">
          Svi podaci na ovoj stranici su simulirani algoritmom i ne potiču od stvarnog mjerenja. Služe za prezentaciju i provjeru rada algoritama.
        </p>
      </div>

      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Demo režim</h1>
          <p className="mt-1 max-w-2xl text-slate-600">Poređenje pet simuliranih scenarija kroz isti lanac obrade koji koriste stvarni testovi.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button className="btn-primary" disabled={busy} onClick={loadHistory}>{busy ? 'Generisanje…' : 'Učitaj demo istoriju'}</button>
          <button className="btn-secondary" disabled={!syntheticCount} onClick={removeSynthetic}>Ukloni sintetičke podatke ({syntheticCount})</button>
          {syntheticCount > 0 && <Link to="/" className="btn-ghost">Dashboard →</Link>}
        </div>
      </div>
      {msg && <p className="rounded-lg bg-sky-50 px-3 py-2 text-sm text-sky-800">{msg}</p>}

      <Card>
        <div className="flex flex-wrap gap-2">
          {TEST_TYPES.map((t) => (
            <button key={t} className={`chip px-3 py-1.5 text-sm ${t === type ? 'bg-sky-600 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}`} onClick={() => setType(t)}>
              {TESTS[t].title}
            </button>
          ))}
          <span className="mx-2 w-px bg-slate-200" />
          {(['left', 'right'] as Hand[]).map((h) => (
            <button key={h} className={`chip px-3 py-1.5 text-sm ${h === hand ? 'bg-teal-600 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}`} onClick={() => setHand(h)}>
              {h === 'left' ? 'Lijeva' : 'Desna'}
            </button>
          ))}
        </div>
      </Card>

      <Card title="Signal po scenarijima" subtitle={`${info.title} · ${byScenario[0].r.series.mainLabel}`}>
        <MultiSeriesChart
          series={byScenario.map(({ s, r }) => ({ name: s.title, color: s.color, data: r.series.main.map((p) => ({ t: p.t, v: p.f ?? p.v })) }))}
        />
      </Card>

      <Card title="Izmjerene karakteristike po scenariju">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b border-slate-200 text-left text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="py-2 pr-3">Scenario</th>
                {primary.map((m) => (
                  <th key={m.key} className="py-2 pr-3 text-right">
                    {m.label}
                    {m.unit && <span className="normal-case text-slate-400"> ({m.unit})</span>}
                  </th>
                ))}
                <th className="py-2 text-right">Kvalitet</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {byScenario.map(({ s, r }) => (
                <tr key={s.id} className={`cursor-pointer hover:bg-slate-50 ${s.id === selected ? 'bg-sky-50/60' : ''}`} onClick={() => setSelected(s.id)}>
                  <td className="py-2 pr-3">
                    <span className="mr-2 inline-block h-2.5 w-2.5 rounded-full" style={{ background: s.color }} />
                    <span className="font-medium text-slate-800">{s.title}</span>
                    <div className="ml-4.5 text-xs text-slate-400">{s.description}</div>
                  </td>
                  {primary.map((m) => (
                    <td key={m.key} className="py-2 pr-3 text-right tabular-nums">{formatMetric(r.metrics[m.key], m)}</td>
                  ))}
                  <td className="py-2 text-right tabular-nums">{r.quality.score}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Automatska objašnjenja" subtitle={`Scenario: ${current.s.title} (klik na red u tabeli)`}>
          <InsightList items={describeResult(current.r)} />
        </Card>
        <Card title="Asimetrija lijeve i desne ruke" subtitle="Scenario „Asimetrija“ – primarne metrike">
          <GroupedBars
            data={primary.map((m) => ({ name: m.label, left: asym.left.metrics[m.key] ?? null, right: asym.right.metrics[m.key] ?? null }))}
            keys={[
              { key: 'left', label: 'Lijeva', color: '#6366f1' },
              { key: 'right', label: 'Desna', color: '#0d9488' },
            ]}
          />
        </Card>
      </div>
    </div>
  );
}
