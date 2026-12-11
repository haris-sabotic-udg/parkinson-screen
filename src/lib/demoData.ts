// Sintetički (simulirani) rezultati za Demo režim. Svi su označeni sa synthetic: true.
import type { Hand, TestResult, TestType } from './types';
import { HANDS, TEST_TYPES } from './types';
import { analyze } from './analysis';
import { buildResult } from './analysis/run';
import { SCENARIOS, scenarioInput, type ScenarioId } from './synthetic';

export function scenarioResult(id: ScenarioId, type: TestType, hand: Hand, seed = 1, createdAt = Date.now(), sessionId?: string): TestResult {
  const out = analyze(type, scenarioInput(id, type, hand, seed));
  const title = SCENARIOS.find((s) => s.id === id)?.title ?? id;
  return buildResult(type, hand, out, { createdAt, synthetic: true, scenario: title, sessionId, device: { sampleRate: out.quality.sampleRate, userAgent: 'synthetic' } });
}

/**
 * 8 sintetičkih sesija u posljednje ~3 sedmice: počinje ravnomjerno, a kasnije
 * prelazi u blago usporavanje / smanjenje amplitude – da bi trend na dashboardu bio vidljiv.
 */
export function generateDemoHistory(): TestResult[] {
  const day = 86_400_000;
  const now = Date.now();
  const plan: ScenarioId[] = ['uniform', 'uniform', 'uniform', 'asymmetric', 'uniform', 'slowing', 'decrement', 'oscillation'];
  const out: TestResult[] = [];
  plan.forEach((sc, i) => {
    const t0 = now - (21 - i * 3) * day;
    const sessionId = `demo-session-${i}`;
    TEST_TYPES.forEach((type, ti) =>
      HANDS.forEach((hand, hi) => {
        out.push(scenarioResult(sc, type, hand, 10 + i * 7 + ti, t0 + (ti * 2 + hi) * 60_000, sessionId));
      }),
    );
  });
  return out.filter((r) => r.quality.ok);
}
