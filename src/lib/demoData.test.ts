import { describe, expect, it } from 'vitest';
import { generateDemoHistory, scenarioResult } from './demoData';
import { SCENARIOS } from './synthetic';
import { TEST_TYPES } from './types';

describe('demo podaci', () => {
  it('svi scenariji daju validne sintetičke rezultate', () => {
    for (const s of SCENARIOS)
      for (const t of TEST_TYPES) {
        const r = scenarioResult(s.id, t, 'right', 3);
        expect(r.synthetic).toBe(true);
        expect(r.quality.ok, `${s.id}/${t}: ${r.quality.issues.map((i) => i.message).join('; ')}`).toBe(true);
      }
  });
  it('demo istorija pokriva sve testove i obje ruke', () => {
    const h = generateDemoHistory();
    console.log('demo rezultata:', h.length, '/ 80');
    expect(h.length).toBeGreaterThan(60);
    expect(new Set(h.map((r) => r.type + r.hand)).size).toBe(10);
  });
});
