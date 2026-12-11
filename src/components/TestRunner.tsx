import { useCallback, useState } from 'react';
import type { Hand, TestResult, TestType } from '../lib/types';
import { HAND_LABEL, TESTS } from '../lib/metrics';
import { buildResult, runAnalysis } from '../lib/analysis/run';
import { saveResult } from '../lib/storage/db';
import { getConsent } from '../lib/storage/settings';
import { useResults } from '../hooks/useResults';
import Illustration from './Illustrations';
import TappingTest from './tests/TappingTest';
import SpiralTest from './tests/SpiralTest';
import CameraTest from './tests/CameraTest';
import ResultReport from './ResultReport';
import { Card, HandBadge } from './ui';

type Stage = 'instructions' | 'running' | 'analyzing' | 'result';

interface Props {
  type: TestType;
  hands: Hand[];
  sessionId: string;
  /** Poziva se kada su završene sve ruke (sa posljednjim validnim rezultatom svake ruke). */
  onFinished: (results: TestResult[]) => void;
  onCancel: () => void;
  finishLabel?: string;
}

/** Tok jednog testa: uputstvo → odbrojavanje i mjerenje → analiza → izvještaj (sa opcijom ponavljanja). */
export default function TestRunner({ type, hands, sessionId, onFinished, onCancel, finishLabel = 'Završi' }: Props) {
  const info = TESTS[type];
  const [handIdx, setHandIdx] = useState(0);
  const [stage, setStage] = useState<Stage>('instructions');
  const [attempt, setAttempt] = useState(0);
  const [current, setCurrent] = useState<TestResult | null>(null);
  const [done, setDone] = useState<TestResult[]>([]);
  const [error, setError] = useState<string | null>(null);
  const { results: history } = useResults();
  const hand = hands[handIdx];
  const consent = getConsent() === 'granted';

  const onComplete = useCallback(
    async (input: unknown) => {
      setStage('analyzing');
      try {
        const out = await runAnalysis(type, input);
        const pointerType = (input as { pointerType?: string }).pointerType;
        const res = buildResult(type, hand, out, { sessionId });
        if (pointerType) res.device = { ...res.device, pointerType };
        // Nepouzdani rezultati se ne čuvaju – korisnik se upućuje da ponovi test
        if (res.quality.ok && consent) await saveResult(res);
        setCurrent(res);
        setStage('result');
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e));
        setStage('result');
      }
    },
    [type, hand, sessionId, consent],
  );

  const retry = () => {
    setCurrent(null);
    setError(null);
    setAttempt((a) => a + 1);
    setStage('running');
  };

  const next = () => {
    const all = current?.quality.ok ? [...done, current] : done;
    setDone(all);
    setCurrent(null);
    if (handIdx + 1 < hands.length) {
      setHandIdx(handIdx + 1);
      setStage('instructions');
    } else onFinished(all);
  };

  const testProps = { hand, onComplete, onCancel: () => setStage('instructions') };
  const fullHistory = current && !history.some((h) => h.id === current.id) ? [...history, ...done.filter((d) => !history.some((h) => h.id === d.id)), current] : history;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2 text-sm text-slate-500">
        <span className="font-semibold text-slate-800">{info.title}</span>
        <span>·</span>
        {hands.map((h, i) => (
          <span key={h} className={i === handIdx ? '' : 'opacity-50'}>
            <HandBadge hand={h} />
          </span>
        ))}
        {!consent && <span className="chip bg-slate-100 text-slate-600">Rezultati se ne čuvaju (bez saglasnosti)</span>}
      </div>

      {stage === 'instructions' && (
        <Card className="animate-fade-up">
          <div className="grid items-center gap-6 md:grid-cols-2">
            <div className="aspect-[13/8] w-full overflow-hidden rounded-2xl bg-slate-50 p-2">
              <Illustration type={type} />
            </div>
            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-sky-700">Uputstvo · {HAND_LABEL[hand]}</div>
              <h2 className="mt-1 text-2xl font-bold text-slate-900">{info.title}</h2>
              <p className="mt-1 text-slate-600">{info.description}</p>
              <ol className="mt-4 space-y-2">
                {info.instructions.map((s, i) => (
                  <li key={i} className="flex gap-3 text-sm text-slate-700">
                    <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-sky-100 text-xs font-bold text-sky-800">{i + 1}</span>
                    {s.replace('ruke koja se testira', HAND_LABEL[hand].toLowerCase())}
                  </li>
                ))}
              </ol>
              {info.usesCamera && <p className="mt-4 rounded-xl bg-slate-50 p-3 text-xs text-slate-500">🔒 Video se obrađuje isključivo lokalno u vašem browseru i ne snima se.</p>}
              <div className="mt-6 flex flex-wrap gap-2">
                <button className="btn-primary px-6 text-base" onClick={() => setStage('running')}>
                  Nastavi na test
                </button>
                <button className="btn-ghost" onClick={onCancel}>
                  Nazad
                </button>
              </div>
            </div>
          </div>
        </Card>
      )}

      {stage === 'running' && (
        <Card key={`${hand}-${attempt}`}>
          {type === 'tapping' && <TappingTest {...testProps} />}
          {type === 'spiral' && <SpiralTest {...testProps} />}
          {(type === 'fingerTap' || type === 'handOpen' || type === 'stability') && <CameraTest type={type} {...testProps} />}
        </Card>
      )}

      {stage === 'analyzing' && (
        <Card>
          <div className="flex flex-col items-center py-16 text-center">
            <div className="mb-4 h-10 w-10 animate-spin rounded-full border-4 border-sky-200 border-t-sky-600" />
            <div className="font-medium text-slate-800">Analiza podataka…</div>
            <div className="text-sm text-slate-500">Filtriranje, detekcija pokreta i ekstrakcija karakteristika</div>
          </div>
        </Card>
      )}

      {stage === 'result' && (
        <div className="animate-fade-up space-y-5">
          {error ? (
            <Card>
              <p className="text-rose-700">Greška tokom analize: {error}</p>
            </Card>
          ) : (
            current && <ResultReport result={current} history={fullHistory} onRetry={retry} />
          )}
          <div className="no-print flex flex-wrap justify-end gap-2">
            {(!current || !current.quality.ok) && (
              <button className="btn-ghost" onClick={next}>
                Preskoči
              </button>
            )}
            {current?.quality.ok && (
              <button className="btn-primary px-6" onClick={next}>
                {handIdx + 1 < hands.length ? `Sljedeće: ${HAND_LABEL[hands[handIdx + 1]].toLowerCase()} →` : finishLabel}
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
