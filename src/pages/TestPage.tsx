import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import type { Hand, TestResult, TestType } from '../lib/types';
import { TEST_TYPES } from '../lib/types';
import { TESTS } from '../lib/metrics';
import { newId } from '../lib/analysis/run';
import { getConsent } from '../lib/storage/settings';
import TestRunner from '../components/TestRunner';
import SessionSummary from '../components/SessionSummary';
import Illustration from '../components/Illustrations';
import { Card } from '../components/ui';

export default function TestPage() {
  const { type } = useParams();
  const navigate = useNavigate();
  const [hands, setHands] = useState<Hand[] | null>(null);
  const [finished, setFinished] = useState<TestResult[] | null>(null);
  const sessionId = useMemo(() => newId(), [hands]); // nova sesija pri svakom pokretanju

  if (!type || !TEST_TYPES.includes(type as TestType)) {
    return (
      <Card>
        <p>Nepoznat test.</p>
        <Link to="/tests" className="btn-secondary mt-4">
          Nazad na testove
        </Link>
      </Card>
    );
  }
  const t = type as TestType;
  const info = TESTS[t];

  if (finished) {
    return (
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Test završen</h1>
            <p className="text-sm text-slate-500">{info.title} – sažetak i poređenje lijeve i desne ruke.</p>
          </div>
          <div className="flex gap-2">
            <button
              className="btn-secondary"
              onClick={() => {
                setFinished(null);
                setHands(null);
              }}
            >
              Ponovi test
            </button>
            <Link to="/" className="btn-primary">
              Na dashboard
            </Link>
          </div>
        </div>
        <SessionSummary results={finished} saved={getConsent() === 'granted'} />
      </div>
    );
  }

  if (!hands) {
    const options: { label: string; hands: Hand[]; hint: string }[] = [
      { label: 'Obje ruke', hands: ['left', 'right'], hint: 'Preporučeno – omogućava poređenje lijeve i desne ruke' },
      { label: 'Samo lijeva', hands: ['left'], hint: 'Jedno mjerenje lijevom rukom' },
      { label: 'Samo desna', hands: ['right'], hint: 'Jedno mjerenje desnom rukom' },
    ];
    return (
      <div className="mx-auto max-w-4xl space-y-5">
        <Link to="/tests" className="text-sm font-medium text-sky-700 hover:underline">
          ← Svi testovi
        </Link>
        <Card>
          <div className="grid items-center gap-6 md:grid-cols-2">
            <div className="aspect-[13/8] overflow-hidden rounded-2xl bg-slate-50 p-2">
              <Illustration type={t} />
            </div>
            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-sky-700">{info.short}</div>
              <h1 className="mt-1 text-2xl font-bold text-slate-900">{info.title}</h1>
              <p className="mt-2 text-slate-600">{info.description}</p>
              <p className="mt-2 text-sm text-slate-500">
                Trajanje: {info.durationLabel} · {info.usesCamera ? 'koristi kameru i AI model' : 'koristi ekran osjetljiv na dodir'}
              </p>
            </div>
          </div>
        </Card>
        <Card title="Kojom rukom izvodite test?">
          <div className="grid gap-3 sm:grid-cols-3">
            {options.map((o) => (
              <button key={o.label} className="card min-h-24 p-4 text-left transition hover:border-sky-300 hover:bg-sky-50/50 focus-visible:outline-2 focus-visible:outline-sky-500" onClick={() => setHands(o.hands)}>
                <div className="font-semibold text-slate-900">{o.label}</div>
                <div className="mt-1 text-xs text-slate-500">{o.hint}</div>
              </button>
            ))}
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl">
      <TestRunner type={t} hands={hands} sessionId={sessionId} onFinished={setFinished} onCancel={() => navigate(-1)} />
    </div>
  );
}
