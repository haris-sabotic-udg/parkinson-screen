import type { Hand, TestType } from './types';

export type Domain = 'speed' | 'coordination' | 'stability' | 'amplitude';

export interface MetricDef {
  key: string;
  label: string;
  unit?: string;
  decimals: number;
  /** Smjer "povoljnije" promjene, koristi se samo za neutralno označavanje trenda. */
  better: 'higher' | 'lower' | 'neutral';
  domain?: Domain;
  primary?: boolean;
  help: string;
}

export interface TestInfo {
  type: TestType;
  title: string;
  short: string;
  description: string;
  usesCamera: boolean;
  durationLabel: string;
  instructions: string[];
  accent: string;
  /** Ključna metrika za grafik trenda i poređenje ruku. */
  keyMetric: string;
  metrics: MetricDef[];
}

export const HAND_LABEL: Record<Hand, string> = { left: 'Lijeva ruka', right: 'Desna ruka' };
export const HAND_SHORT: Record<Hand, string> = { left: 'Lijeva', right: 'Desna' };

export const DOMAIN_LABEL: Record<Domain, string> = {
  speed: 'Brzina',
  coordination: 'Koordinacija i ritam',
  stability: 'Stabilnost',
  amplitude: 'Amplituda',
};

const cyclicMetrics = (valueName: string, amplitudeUnit: string): MetricDef[] => [
  { key: 'repetitions', label: 'Ponavljanja', decimals: 0, better: 'neutral', help: 'Broj detektovanih punih ciklusa otvaranja i zatvaranja.' },
  { key: 'frequencyHz', label: 'Frekvencija', unit: 'Hz', decimals: 2, better: 'higher', domain: 'speed', primary: true, help: 'Prosječan broj ponavljanja u sekundi (1 / prosječan interval između vrhova).' },
  { key: 'meanAmplitude', label: 'Prosječna amplituda', unit: amplitudeUnit, decimals: 2, better: 'higher', domain: 'amplitude', primary: true, help: `Razlika između maksimalne i minimalne vrijednosti (${valueName}) unutar ciklusa, normalizovana veličinom šake.` },
  { key: 'amplitudeDecrement', label: 'Promjena amplitude', unit: '%', decimals: 1, better: 'higher', domain: 'amplitude', primary: true, help: 'Relativna promjena amplitude od prvog do posljednjeg ponavljanja (linearni trend). Negativna vrijednost znači smanjenje.' },
  { key: 'rhythmCv', label: 'Nepravilnost ritma', unit: '%', decimals: 1, better: 'lower', domain: 'coordination', primary: true, help: 'Koeficijent varijacije intervala između ponavljanja.' },
  { key: 'speedChange', label: 'Promjena brzine', unit: '%', decimals: 1, better: 'higher', domain: 'speed', help: 'Promjena frekvencije između prve i druge polovine ponavljanja.' },
  { key: 'maxValue', label: 'Maksimalna vrijednost', unit: amplitudeUnit, decimals: 2, better: 'higher', help: `Tipična maksimalna vrijednost (${valueName}) – 90. percentil vrhova.` },
  { key: 'amplitudeCv', label: 'Varijabilnost amplitude', unit: '%', decimals: 1, better: 'lower', help: 'Koeficijent varijacije amplitude po ponavljanjima.' },
  { key: 'openingSpeed', label: 'Brzina otvaranja', unit: '/s', decimals: 2, better: 'higher', help: 'Prosječna maksimalna brzina promjene signala tokom faze otvaranja.' },
  { key: 'closingSpeed', label: 'Brzina zatvaranja', unit: '/s', decimals: 2, better: 'higher', help: 'Prosječna maksimalna brzina promjene signala tokom faze zatvaranja.' },
  { key: 'hesitations', label: 'Zastoji', decimals: 0, better: 'lower', domain: 'coordination', help: 'Broj potencijalnih prekida: intervali > 1,8× medijane ili periodi bez pokreta duži od 350 ms.' },
  { key: 'longestPauseMs', label: 'Najduži zastoj', unit: 'ms', decimals: 0, better: 'lower', help: 'Trajanje najdužeg perioda gotovo bez pokreta.' },
  { key: 'meanIntervalMs', label: 'Prosječan interval', unit: 'ms', decimals: 0, better: 'lower', help: 'Prosječno vrijeme između dva uzastopna vrha.' },
];

export const TESTS: Record<TestType, TestInfo> = {
  tapping: {
    type: 'tapping',
    title: 'Naizmjenično dodirivanje',
    short: 'Alternating Finger Tapping',
    description: 'Što brže naizmjenično dodirujte dva kružna polja na ekranu tokom 10 sekundi.',
    usesCamera: false,
    durationLabel: '10 s po ruci',
    accent: '#0284c7',
    keyMetric: 'tapsPerSecond',
    instructions: [
      'Postavite uređaj na ravnu površinu.',
      'Koristite kažiprst ruke koja se testira; drugu ruku držite van ekrana.',
      'Naizmjenično dodirujte lijevo i desno polje što brže i što preciznije.',
      'Test traje 10 sekundi i počinje nakon odbrojavanja.',
    ],
    metrics: [
      { key: 'tapsPerSecond', label: 'Dodira u sekundi', unit: '/s', decimals: 2, better: 'higher', domain: 'speed', primary: true, help: 'Broj ispravnih dodira podijeljen trajanjem testa.' },
      { key: 'meanIntervalMs', label: 'Prosječan interval', unit: 'ms', decimals: 0, better: 'lower', primary: true, help: 'Prosječno vrijeme između dva uzastopna ispravna dodira.' },
      { key: 'rhythmCv', label: 'Varijabilnost ritma', unit: '%', decimals: 1, better: 'lower', domain: 'coordination', primary: true, help: 'Koeficijent varijacije intervala između dodira (SD / prosjek).' },
      { key: 'speedChange', label: 'Promjena brzine', unit: '%', decimals: 1, better: 'higher', domain: 'speed', primary: true, help: 'Promjena brzine između prve i posljednje trećine testa.' },
      { key: 'correctTaps', label: 'Uspješni dodiri', decimals: 0, better: 'higher', help: 'Dodiri u ispravno (naizmjenično) polje.' },
      { key: 'errorTaps', label: 'Pogrešni dodiri', decimals: 0, better: 'lower', domain: 'coordination', help: 'Dodiri van polja ili ponovljeni dodir istog polja.' },
      { key: 'accuracy', label: 'Tačnost', unit: '%', decimals: 1, better: 'higher', help: 'Udio ispravnih dodira.' },
      { key: 'intervalSdMs', label: 'SD intervala', unit: 'ms', decimals: 0, better: 'lower', help: 'Standardna devijacija intervala između dodira.' },
      { key: 'meanOffset', label: 'Odstupanje od centra', unit: '× r', decimals: 2, better: 'lower', help: 'Prosječno rastojanje ispravnih dodira od centra polja, u jedinicama radijusa polja.' },
      { key: 'totalTaps', label: 'Ukupno dodira', decimals: 0, better: 'neutral', help: 'Svi zabilježeni dodiri.' },
    ],
  },
  fingerTap: {
    type: 'fingerTap',
    title: 'AI tapkanje prstima',
    short: 'AI Finger Tapping',
    description: 'Deset puta što brže i što šire spojite i razdvojite palac i kažiprst ispred kamere.',
    usesCamera: true,
    durationLabel: '~10 s po ruci',
    accent: '#0d9488',
    keyMetric: 'frequencyHz',
    instructions: [
      'Sjednite tako da je šaka 40–60 cm od kamere, uz dobro osvjetljenje.',
      'Okrenite dlan prema kameri, ostali prsti neka budu opušteni.',
      'Deset puta spojite i razdvojite palac i kažiprst – što brže i što šire.',
      'Ne pomjerajte cijelu šaku; pokret dolazi iz prstiju.',
    ],
    metrics: cyclicMetrics('rastojanje palac–kažiprst', '× šaka'),
  },
  spiral: {
    type: 'spiral',
    title: 'Crtanje spirale',
    short: 'Spiral Drawing Test',
    description: 'Prstom ili digitalnom olovkom pratite Arhimedovu spiralu od centra prema van.',
    usesCamera: false,
    durationLabel: '~15–30 s po ruci',
    accent: '#4f46e5',
    keyMetric: 'meanDeviation',
    instructions: [
      'Postavite uređaj na ravnu površinu; ne oslanjajte dlan na ekran (osim ako koristite olovku).',
      'Počnite u centru spirale i pratite sivu liniju prema van, bez žurbe.',
      'Pokušajte ne podizati prst do samog kraja spirale.',
      'Kada završite, pritisnite „Završi crtanje".',
    ],
    metrics: [
      { key: 'meanDeviation', label: 'Prosječno odstupanje', unit: '% R', decimals: 2, better: 'lower', domain: 'coordination', primary: true, help: 'Prosječno radijalno odstupanje od referentne spirale, u procentima njenog radijusa.' },
      { key: 'maxDeviation', label: 'Maksimalno odstupanje', unit: '% R', decimals: 2, better: 'lower', primary: true, help: 'Najveće zabilježeno odstupanje od spirale.' },
      { key: 'speedCv', label: 'Varijabilnost brzine', unit: '%', decimals: 1, better: 'lower', primary: true, help: 'Koeficijent varijacije brzine crtanja.' },
      { key: 'smoothness', label: 'Glatkoća (SPARC)', decimals: 2, better: 'higher', domain: 'coordination', primary: true, help: 'Spectral Arc Length profila brzine. Bliže nuli = glađa putanja.' },
      { key: 'durationS', label: 'Trajanje', unit: 's', decimals: 1, better: 'neutral', help: 'Vrijeme od prve do posljednje tačke crteža.' },
      { key: 'completion', label: 'Pređeni dio spirale', unit: '%', decimals: 0, better: 'higher', help: 'Koliki dio spirale je pređen (po uglu).' },
      { key: 'meanSpeed', label: 'Prosječna brzina', unit: 'R/s', decimals: 2, better: 'neutral', domain: 'speed', help: 'Prosječna brzina u jedinicama radijusa spirale po sekundi.' },
      { key: 'deviationSd', label: 'SD odstupanja', unit: '% R', decimals: 2, better: 'lower', help: 'Standardna devijacija odstupanja.' },
      { key: 'penLifts', label: 'Podizanja prsta', decimals: 0, better: 'lower', help: 'Broj prekida kontakta sa ekranom.' },
      { key: 'pauses', label: 'Zastoji', decimals: 0, better: 'lower', help: 'Periodi duži od 300 ms sa gotovo nultom brzinom.' },
      { key: 'interruptionRate', label: 'Učestalost prekida', unit: '/10 s', decimals: 2, better: 'lower', help: 'Podizanja i zastoji preračunati na 10 sekundi crtanja.' },
      { key: 'meanPressure', label: 'Prosječan pritisak', decimals: 2, better: 'neutral', help: 'Prosječan pritisak (0–1), samo ako ga uređaj podržava.' },
      { key: 'pressureCv', label: 'Varijabilnost pritiska', unit: '%', decimals: 1, better: 'lower', help: 'Koeficijent varijacije pritiska.' },
    ],
  },
  handOpen: {
    type: 'handOpen',
    title: 'Otvaranje i zatvaranje šake',
    short: 'Hand Opening and Closing',
    description: 'Deset puta potpuno otvorite i stisnite šaku ispred kamere.',
    usesCamera: true,
    durationLabel: '~10 s po ruci',
    accent: '#0891b2',
    keyMetric: 'frequencyHz',
    instructions: [
      'Podignite šaku ispred kamere, dlanom okrenutim prema kameri.',
      'Deset puta što brže potpuno otvorite šaku (raširite prste) i zatim je stisnite u šaku.',
      'Lakat neka miruje; ne pomjerajte šaku prema kameri ili od nje.',
    ],
    metrics: cyclicMetrics('indeks otvorenosti', 'indeks'),
  },
  stability: {
    type: 'stability',
    title: 'Stabilnost šake',
    short: 'Camera-based Hand Stability',
    description: 'Oslonite podlakticu i 15 sekundi držite šaku što mirnije ispred kamere.',
    usesCamera: true,
    durationLabel: '15 s po ruci',
    accent: '#2563eb',
    keyMetric: 'oscillationRmsMm',
    instructions: [
      'Postavite uređaj na stabilnu podlogu – kamera se ne smije pomjerati.',
      'Oslonite podlakticu na sto, a šaku podignite ispred kamere, prsti ispruženi.',
      'Držite šaku što mirnije 15 sekundi; ne pričajte i ne pomjerajte se.',
    ],
    metrics: [
      { key: 'oscillationRmsMm', label: 'Amplituda oscilacija (RMS)', unit: 'mm*', decimals: 2, better: 'lower', domain: 'stability', primary: true, help: 'RMS pomaka nakon uklanjanja sporog drifta (≈ > 1 Hz). Milimetri su približni.' },
      { key: 'dominantFrequencyHz', label: 'Dominantna frekvencija', unit: 'Hz', decimals: 1, better: 'neutral', primary: true, help: 'Frekvencija najizraženijeg vrha u spektru (2–12 Hz). Prikazuje se samo kada je vrh jasno izražen.' },
      { key: 'meanDisplacementMm', label: 'Prosječno pomjeranje', unit: 'mm*', decimals: 2, better: 'lower', primary: true, help: 'Prosječno rastojanje centra šake od srednjeg položaja.' },
      { key: 'positionSdMm', label: 'Varijabilnost položaja', unit: 'mm*', decimals: 2, better: 'lower', primary: true, help: 'Standardna devijacija položaja (x i y zajedno).' },
      { key: 'oscillationP2pMm', label: 'Raspon oscilacija', unit: 'mm*', decimals: 2, better: 'lower', help: 'Raspon 5.–95. percentila oscilacija.' },
      { key: 'fingertipRmsMm', label: 'Oscilacije vrha kažiprsta', unit: 'mm*', decimals: 2, better: 'lower', help: 'RMS pomaka vrha kažiprsta u odnosu na centar šake.' },
      { key: 'pathVelocityMmS', label: 'Brzina mikropokreta', unit: 'mm*/s', decimals: 1, better: 'lower', help: 'Ukupna dužina putanje oscilacija podijeljena trajanjem.' },
      { key: 'driftMm', label: 'Spori drift', unit: 'mm*', decimals: 1, better: 'lower', help: 'Ukupni spori pomak šake (ili kamere) od početka do kraja.' },
      { key: 'frequencyPeakRatio', label: 'Izraženost vrha spektra', unit: '%', decimals: 0, better: 'neutral', help: 'Udio snage oko dominantnog vrha u ukupnoj snazi 2–12 Hz.' },
      { key: 'sampleRateHz', label: 'Brzina uzorkovanja', unit: 'fps', decimals: 1, better: 'higher', help: 'Stvarna brzina obrade frejmova.' },
    ],
  },
};

export function metricDef(type: TestType, key: string): MetricDef | undefined {
  return TESTS[type].metrics.find((m) => m.key === key);
}

export function formatMetric(value: number | null | undefined, def?: MetricDef): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  const d = def?.decimals ?? 2;
  return value.toLocaleString('bs-BA', { minimumFractionDigits: d, maximumFractionDigits: d });
}

/** Metrike prikazane u pregledu domena na dashboardu. */
export const DOMAIN_METRICS: Record<Domain, { type: TestType; key: string }[]> = {
  speed: [
    { type: 'tapping', key: 'tapsPerSecond' },
    { type: 'fingerTap', key: 'frequencyHz' },
    { type: 'handOpen', key: 'frequencyHz' },
  ],
  coordination: [
    { type: 'tapping', key: 'rhythmCv' },
    { type: 'spiral', key: 'meanDeviation' },
    { type: 'spiral', key: 'smoothness' },
  ],
  stability: [
    { type: 'stability', key: 'oscillationRmsMm' },
    { type: 'stability', key: 'positionSdMm' },
  ],
  amplitude: [
    { type: 'fingerTap', key: 'meanAmplitude' },
    { type: 'handOpen', key: 'meanAmplitude' },
    { type: 'fingerTap', key: 'amplitudeDecrement' },
  ],
};
