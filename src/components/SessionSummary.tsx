import { Link } from 'react-router-dom';
import type { TestResult, TestType } from '../lib/types';
import { TESTS, formatMetric, metricDef } from '../lib/metrics';
import { compareHands } from '../lib/insights';
import { HandComparison, InsightList } from './ResultReport';
import { Card, HandBadge } from './ui';
import { TestIcon } from './Illustrations';

/** Sažetak nakon jednog testa (obje ruke) ili kompletne sesije. */
export default function SessionSummary({ results, saved }: { results: TestResult[]; saved: boolean }) {
  const types = Array.from(new Set(results.map((r) => r.type))) as TestType[];
  if (!results.length)
    return (
      <Card>
        <p className="text-sm text-slate-600">Nijedan test nije završen sa dovoljnim kvalitetom podataka.</p>
      </Card>
    );
  return (
    <div className="space-y-5">
      {types.map((type) => {
        const info = TESTS[type];
        const left = results.filter((r) => r.type === type && r.hand === 'left').at(-1);
        const right = results.filter((r) => r.type === type && r.hand === 'right').at(-1);
        const key = metricDef(type, info.keyMetric)!;
        return (
          <Card
            key={type}
            title={
              <span className="flex items-center gap-2">
                <span className="grid h-8 w-8 place-items-center rounded-lg bg-sky-50 text-sky-700">
                  <TestIcon type={type} className="h-5 w-5" />
                </span>
                {info.title}
              </span>
            }
          >
            <div className="grid gap-6 md:grid-cols-2">
              <div className="space-y-3">
                {[left, right].map(
                  (r) =>
                    r && (
                      <div key={r.id} className="flex items-center justify-between rounded-xl bg-slate-50 px-4 py-3">
                        <div className="flex items-center gap-3">
                          <HandBadge hand={r.hand} />
                          <span className="text-sm text-slate-600">{key.label}</span>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="text-xl font-bold tabular-nums text-slate-900">
                            {formatMetric(r.metrics[key.key], key)} <span className="text-xs font-medium text-slate-500">{key.unit}</span>
                          </span>
                          {saved && (
                            <Link className="text-sm font-medium text-sky-700 hover:underline" to={`/results/${r.id}`}>
                              Detalji →
                            </Link>
                          )}
                        </div>
                      </div>
                    ),
                )}
                {left && right && <InsightList items={compareHands(left, right)} />}
              </div>
              {left && right ? <HandComparison left={left} right={right} /> : <p className="text-sm text-slate-500">Za poređenje ruku izvedite test objema rukama.</p>}
            </div>
          </Card>
        );
      })}
    </div>
  );
}
