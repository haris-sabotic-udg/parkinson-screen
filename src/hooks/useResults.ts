import { useCallback, useEffect, useState } from 'react';
import type { TestResult } from '../lib/types';
import { getAllResults, onResultsChanged } from '../lib/storage/db';

/** Svi sačuvani rezultati (sortirani po vremenu), automatski osvježeni pri promjeni. */
export function useResults() {
  const [results, setResults] = useState<TestResult[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(() => {
    getAllResults()
      .then((r) => {
        setResults(r);
        setError(null);
      })
      .catch((e) => setError(e instanceof Error ? e.message : String(e)))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    reload();
    return onResultsChanged(reload);
  }, [reload]);

  return { results, loading, error, reload };
}

/** Pronalazi rezultat suprotne ruke (prvo iz iste sesije, zatim najbliži po vremenu). */
export function findOpposite(r: TestResult, all: TestResult[]): TestResult | undefined {
  const others = all.filter((o) => o.type === r.type && o.hand !== r.hand && o.quality.ok && !!o.synthetic === !!r.synthetic);
  if (r.sessionId) {
    const same = others.find((o) => o.sessionId === r.sessionId);
    if (same) return same;
  }
  return others.sort((a, b) => Math.abs(a.createdAt - r.createdAt) - Math.abs(b.createdAt - r.createdAt))[0];
}

/** Prethodni validan rezultat istog testa i iste ruke. */
export function findPrevious(r: TestResult, all: TestResult[]): TestResult | undefined {
  return all
    .filter((o) => o.id !== r.id && o.type === r.type && o.hand === r.hand && o.quality.ok && o.createdAt < r.createdAt && !!o.synthetic === !!r.synthetic)
    .sort((a, b) => b.createdAt - a.createdAt)[0];
}
