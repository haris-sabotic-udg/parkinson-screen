import { useState } from 'react';
import { Link } from 'react-router-dom';
import type { TestResult, TestType } from '../lib/types';
import { TEST_TYPES } from '../lib/types';
import { TESTS } from '../lib/metrics';
import { newId } from '../lib/analysis/run';
import { getConsent } from '../lib/storage/settings';
import TestRunner from '../components/TestRunner';
import SessionSummary from '../components/SessionSummary';
import { TestIcon } from '../components/Illustrations';
import { Card, Disclaimer, ProgressBar } from '../components/ui';

/** Kompletna sesija: svi odabrani testovi redom, za obje ruke. */
export default function SessionPage() {
  const [selected, setSelected] = useState<TestType[]>([...TEST_TYPES]);
  const [queue, setQueue] = useState<TestType[] | null>(null);
  const [idx, setIdx] = useState(0);
  const [results, setResults] = useState<TestResult[]>([]);
  const [sessionId, setSessionId] = useState(newId());
  const finished = queue !== null && idx >= queue.length;

  const toggle = (t: TestType) => setSelected((s) => (s.includes(t) ? s.filter((x) => x !== t) : TEST_TYPES.filter((x) => s.includes(x) || x === t)));

  if (!queue) {
    return (
      <div className="mx-auto max-w-4xl space-y-5">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Kompletna sesija testiranja</h1>
          <p className="mt-1 text-slate-600">Svi odabrani testovi izvode se redom, prvo lijevom pa desnom rukom. Ukupno trajanje: oko 5–8 minuta.</p>
        </div>
        <Card title="Testovi u sesiji">
          <div className="grid gap-3">
            {TEST_TYPES.map((t, i) => (
              <label key={t} className={`flex cursor-pointer items-center gap-4 rounded-xl border p-4 transition ${selected.includes(t) ? 'border-sky-300 bg-sky-50/60' : 'border-slate-200 bg-white'}`}>
                <input type="checkbox" className="h-5 w-5 accent-sky-600" checked={selected.includes(t)} onChange={() => toggle(t)} />
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-white text-sky-700 shadow-sm">
                  <TestIcon type={t} />
                </span>
                <span className="flex-1">
                  <span className="block font-semibold text-slate-900">
                    {i + 1}. {TESTS[t].title}
                  </span>
                  <span className="block text-sm text-slate-500">{TESTS[t].description}</span>
                </span>
                <span className="hidden text-xs text-slate-500 sm:block">{TESTS[t].durationLabel}</span>
              </label>
            ))}
          </div>
          <div className="mt-6 flex justify-end">
            <button
              className="btn-primary px-8 text-base"
              disabled={!selected.length}
              onClick={() => {
                setSessionId(newId());
                setResults([]);
                setIdx(0);
                setQueue(TEST_TYPES.filter((t) => selected.includes(t)));
              }}
            >
              Započni sesiju
            </button>
          </div>
        </Card>
        <Disclaimer compact />
      </div>
    );
  }

  if (finished) {
    return (
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Sesija završena</h1>
            <p className="text-sm text-slate-500">Sažetak svih testova i poređenje lijeve i desne ruke.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button className="btn-secondary" onClick={() => setQueue(null)}>
              Nova sesija
            </button>
            {getConsent() === 'granted' && (
              <Link to="/report" className="btn-secondary">
                Izvještaj za štampu
              </Link>
            )}
            <Link to="/" className="btn-primary">
              Na dashboard
            </Link>
          </div>
        </div>
        <SessionSummary results={results} saved={getConsent() === 'granted'} />
      </div>
    );
  }

  const type = queue[idx];
  return (
    <div className="mx-auto max-w-5xl space-y-4">
      <div className="card p-4">
        <div className="mb-2 flex items-center justify-between text-sm">
          <span className="font-medium text-slate-700">
            Test {idx + 1} od {queue.length}: {TESTS[type].title}
          </span>
          <button className="text-sm text-slate-500 hover:text-slate-800" onClick={() => setQueue(null)}>
            Prekini sesiju
          </button>
        </div>
        <ProgressBar value={idx / queue.length} label="Napredak sesije" />
      </div>
      <TestRunner
        key={type}
        type={type}
        hands={['left', 'right']}
        sessionId={sessionId}
        finishLabel={idx + 1 < queue.length ? `Sljedeći test: ${TESTS[queue[idx + 1]].title} →` : 'Završi sesiju'}
        onFinished={(rs) => {
          setResults((prev) => [...prev, ...rs]);
          setIdx((i) => i + 1);
        }}
        onCancel={() => setIdx((i) => i + 1)}
      />
    </div>
  );
}
