// Automatski generisana objašnjenja rezultata. Svaka rečenica je izvedena
// DIREKTNO iz izmjerenih vrijednosti – bez izmišljanja podataka i bez
// medicinskih zaključaka. Pragovi su opisni, a ne klinički.

import type { Hand, TestResult } from './types';
import { HAND_SHORT, TESTS, formatMetric, metricDef } from './metrics';
import { IsolationForest } from './ml/isolationForest';
import { mean, std } from './signal/math';

export interface Insight {
  tone: 'neutral' | 'notice' | 'positive';
  text: string;
}

const pct = (x: number) => `${Math.abs(x).toFixed(0)} %`;
const handGen: Record<Hand, string> = { left: 'lijeve ruke', right: 'desne ruke' };
const handAcc: Record<Hand, string> = { left: 'lijevu', right: 'desnu' };

function num(r: TestResult | undefined, key: string): number | null {
  const v = r?.metrics[key];
  return v === null || v === undefined || !Number.isFinite(v) ? null : v;
}

export function describeResult(r: TestResult): Insight[] {
  const out: Insight[] = [];
  const m = (k: string) => num(r, k);
  if (!r.quality.ok) return out;

  const speedChange = m('speedChange');
  if (speedChange !== null) {
    if (speedChange <= -15)
      out.push({ tone: 'notice', text: `Brzina pokreta se smanjivala tokom izvođenja testa (${pct(speedChange)} sporije na kraju nego na početku).` });
    else if (speedChange >= 15)
      out.push({ tone: 'neutral', text: `Brzina pokreta se povećavala tokom testa (${pct(speedChange)} brže na kraju).` });
    else out.push({ tone: 'positive', text: 'Brzina pokreta bila je relativno ujednačena od početka do kraja testa.' });
  }

  const cv = m('rhythmCv');
  if (cv !== null) {
    if (cv >= 25) out.push({ tone: 'notice', text: `Intervali između pokreta bili su neujednačeni (koeficijent varijacije ${cv.toFixed(0)} %).` });
    else if (cv <= 12) out.push({ tone: 'positive', text: `Ritam pokreta bio je ujednačen (koeficijent varijacije ${cv.toFixed(0)} %).` });
    else out.push({ tone: 'neutral', text: `Ritam pokreta pokazuje umjerenu varijabilnost (koeficijent varijacije ${cv.toFixed(0)} %).` });
  }

  const dec = m('amplitudeDecrement');
  if (dec !== null) {
    if (dec <= -20) out.push({ tone: 'notice', text: `Amplituda pokreta se postepeno smanjivala kroz ponavljanja (za ${pct(dec)} od prvog do posljednjeg).` });
    else if (dec > -10) out.push({ tone: 'positive', text: 'Amplituda pokreta bila je održana tokom svih ponavljanja.' });
  }

  const hes = m('hesitations');
  if (hes !== null && hes > 0) {
    const longest = m('longestPauseMs');
    out.push({
      tone: 'notice',
      text: `Zabilježen${hes === 1 ? ' je 1 potencijalni prekid' : `o je ${hes} potencijalnih prekida`} u izvođenju pokreta${longest ? ` (najduži ${Math.round(longest)} ms)` : ''}.`,
    });
  }

  if (r.type === 'tapping') {
    const err = m('errorTaps');
    if (err !== null && err > 0) out.push({ tone: 'neutral', text: `Zabilježeno je ${err} pogrešnih dodira (van polja ili isto polje dva puta zaredom).` });
  }

  if (r.type === 'spiral') {
    const worst = r.series.spiral?.worstSectors.length ?? 0;
    const lifts = m('penLifts');
    if (worst) out.push({ tone: 'neutral', text: `Najveća odstupanja od referentne spirale koncentrisana su u ${worst} označen${worst === 1 ? 'om području' : 'a područja'} (prikazano crveno).` });
    if (lifts) out.push({ tone: 'neutral', text: `Crtanje je prekinuto ${lifts} put${lifts === 1 ? '' : 'a'} (podizanje prsta ili olovke).` });
    const scv = m('speedCv');
    if (scv !== null && scv > 60) out.push({ tone: 'notice', text: `Brzina crtanja bila je promjenljiva (koeficijent varijacije ${scv.toFixed(0)} %).` });
    out.push({ tone: 'neutral', text: 'Odstupanje od spirale može imati više uzroka (brzina, preciznost, veličina ekrana) i samo po sebi ne ukazuje na tremor.' });
  }

  if (r.type === 'stability') {
    const f = m('dominantFrequencyHz');
    const rmsMm = m('oscillationRmsMm');
    if (f !== null && rmsMm !== null)
      out.push({ tone: 'neutral', text: `U položaju šake uočena je izražena oscilacija sa dominantnom frekvencijom od približno ${f.toFixed(1)} Hz (RMS ≈ ${rmsMm.toFixed(2)} mm).` });
    else out.push({ tone: 'neutral', text: 'U spektru pomjeranja nije pronađen jasno izražen dominantan vrh – frekvencija se ne prijavljuje.' });
    const drift = m('driftMm');
    if (drift !== null && drift > 15) out.push({ tone: 'notice', text: `Zabilježen je spori pomak šake ili kamere od oko ${drift.toFixed(0)} mm, koji je uklonjen prije analize oscilacija.` });
  }
  return out;
}

/** Poređenje lijeve i desne ruke po primarnim metrikama. */
export function compareHands(left?: TestResult, right?: TestResult): Insight[] {
  if (!left || !right || !left.quality.ok || !right.quality.ok) return [];
  const info = TESTS[left.type];
  const out: Insight[] = [];
  for (const def of info.metrics.filter((d) => d.primary && d.better !== 'neutral')) {
    const a = num(left, def.key);
    const b = num(right, def.key);
    if (a === null || b === null || def.unit === '%') continue;
    const base = Math.max(Math.abs(a), Math.abs(b));
    if (base === 0) continue;
    const d = Math.abs(a - b) / base;
    if (d < 0.15) continue;
    const smaller: Hand = Math.abs(a) < Math.abs(b) ? 'left' : 'right';
    const other: Hand = smaller === 'left' ? 'right' : 'left';
    out.push({
      tone: 'notice',
      text: `${def.label} ${handGen[smaller]} bila je ${(d * 100).toFixed(0)} % manja u odnosu na ${handAcc[other]} (${formatMetric(num(left.hand === smaller ? left : right, def.key), def)} vs ${formatMetric(num(left.hand === other ? left : right, def.key), def)}${def.unit ? ' ' + def.unit : ''}).`,
    });
  }
  if (!out.length) out.push({ tone: 'positive', text: 'Između lijeve i desne ruke nisu zabilježene razlike veće od 15 % u ključnim metrikama.' });
  return out;
}

/** Poređenje sa prethodnim testiranjem iste ruke. */
export function compareWithPrevious(current: TestResult, previous?: TestResult): Insight[] {
  if (!previous || !current.quality.ok || !previous.quality.ok) return [];
  const out: Insight[] = [];
  const key = TESTS[current.type].keyMetric;
  const def = metricDef(current.type, key);
  const a = num(previous, key);
  const b = num(current, key);
  if (!def || a === null || b === null || a === 0) return out;
  const change = ((b - a) / Math.abs(a)) * 100;
  const date = new Date(previous.createdAt).toLocaleDateString('bs-BA');
  if (Math.abs(change) < 10) {
    out.push({ tone: 'neutral', text: `${def.label} je slična kao prilikom prethodnog testiranja (${date}).` });
  } else {
    const word =
      current.type === 'spiral' && key === 'meanDeviation'
        ? change > 0
          ? 'Zabilježeno je veće odstupanje od referentne spirale nego'
          : 'Zabilježeno je manje odstupanje od referentne spirale nego'
        : `${def.label} je ${change > 0 ? 'veća' : 'manja'} za ${pct(change)} nego`;
    out.push({
      tone: 'neutral',
      text: `${word} prilikom prethodnog testiranja ${date} (${formatMetric(b, def)} vs ${formatMetric(a, def)}${def.unit ? ' ' + def.unit : ''}).`,
    });
  }
  return out;
}

export interface AnomalyResult {
  score: number;
  unusual: boolean;
  basedOn: number;
}

/**
 * Opciona ML komponenta: Isolation Forest nad prethodnim mjerenjima istog
 * korisnika (isti test, ista ruka). Pokreće se samo ako postoji najmanje 8
 * prethodnih validnih mjerenja. Rezultat označava statistički neuobičajenu
 * promjenu – NE dijagnozu.
 */
export function detectAnomaly(current: TestResult, history: TestResult[]): AnomalyResult | null {
  const keys = TESTS[current.type].metrics.filter((d) => d.primary).map((d) => d.key);
  const prev = history.filter(
    (h) => h.id !== current.id && h.type === current.type && h.hand === current.hand && h.quality.ok && h.createdAt < current.createdAt,
  );
  const usable = prev.filter((h) => keys.every((k) => num(h, k) !== null));
  if (usable.length < 8 || keys.some((k) => num(current, k) === null)) return null;
  const mu = keys.map((k) => mean(usable.map((h) => num(h, k)!)));
  const sd = keys.map((k, i) => std(usable.map((h) => num(h, k)!)) || Math.abs(mu[i]) * 0.05 || 1);
  const z = (r: TestResult) => keys.map((k, i) => (num(r, k)! - mu[i]) / sd[i]);
  // Šuma se trenira na skupu prethodnih mjerenja ZAJEDNO sa novim mjerenjem: tako
  // podjele mogu pasti i izvan raspona prethodnih vrijednosti, pa se ekstremno novo
  // mjerenje izoluje brzo (kratka putanja ⇒ visok skor).
  const forest = new IsolationForest(200, 256, 7).fit([...usable.map(z), z(current)]);
  const score = forest.score(z(current));
  // Kod malog broja mjerenja apsolutni prag (0.6) je teško dostižan, pa se skor
  // poredi i sa skorovima samih prethodnih mjerenja: neuobičajeno je ono što je
  // izolovanije od svakog prethodnog mjerenja.
  const trainMax = Math.max(...usable.map((h) => forest.score(z(h))));
  return { score, unusual: score > 0.6 || (score > 0.55 && score > trainMax + 0.03), basedOn: usable.length };
}

export function handLabel(h: Hand): string {
  return HAND_SHORT[h];
}
