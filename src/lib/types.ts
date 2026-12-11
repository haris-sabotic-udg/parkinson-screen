export type TestType = 'tapping' | 'fingerTap' | 'spiral' | 'handOpen' | 'stability';
export type Hand = 'left' | 'right';

export const TEST_TYPES: TestType[] = ['tapping', 'fingerTap', 'spiral', 'handOpen', 'stability'];
export const HANDS: Hand[] = ['left', 'right'];

export type MetricValues = Record<string, number | null>;

export interface QualityIssue {
  code:
    | 'no-hand'
    | 'tracking-lost'
    | 'low-fps'
    | 'incomplete'
    | 'hand-changed'
    | 'hand-mismatch'
    | 'insufficient-data'
    | 'too-many-errors'
    | 'too-fast'
    | 'excess-movement'
    | 'low-signal';
  severity: 'error' | 'warning';
  message: string;
}

export interface QualityReport {
  /** false = rezultati nisu dovoljno pouzdani; korisnik treba ponoviti test. */
  ok: boolean;
  /** 0–100, indikativna ocjena kvaliteta prikupljenih podataka. */
  score: number;
  issues: QualityIssue[];
  sampleRate?: number;
  validRatio?: number;
}

export interface TimePoint {
  /** Vrijeme u sekundama od početka testa. */
  t: number;
  /** Originalna (nefiltrirana) vrijednost. */
  v: number;
  /** Filtrirana vrijednost. */
  f?: number;
}

export interface Marker {
  t: number;
  kind: 'peak' | 'tap' | 'error' | 'pause';
  label?: string;
}

export interface TapRecord {
  t: number;
  x: number;
  y: number;
  target: 0 | 1 | null;
  correct: boolean;
}

export interface SpiralPoint {
  /** Koordinate normalizovane tako da je centar spirale (0,0), a maksimalni radijus 1. */
  x: number;
  y: number;
  t: number;
  pressure?: number;
  stroke: number;
}

export interface SpiralGeometry {
  /** Početni radijus (normalizovan). */
  r0: number;
  /** Broj zavoja. */
  turns: number;
}

export interface ResultSeries {
  main: TimePoint[];
  mainLabel: string;
  secondary?: TimePoint[];
  secondaryLabel?: string;
  markers?: Marker[];
  spectrum?: { f: number; p: number }[];
  taps?: TapRecord[];
  targets?: { x: number; y: number; r: number }[];
  area?: { w: number; h: number };
  spiral?: { points: SpiralPoint[]; geometry: SpiralGeometry; deviations: number[]; worstSectors: number[] };
  /** Pojednostavljeni zapis 21 tačke šake (x,y parovi) za animirani prikaz skeleta. */
  frames?: { t: number; lm: number[] }[];
  /** Amplituda po ponavljanju (za cikličke testove). */
  cycleAmplitudes?: number[];
}

export interface AnalysisOutput {
  metrics: MetricValues;
  quality: QualityReport;
  series: ResultSeries;
}

export interface TestResult extends AnalysisOutput {
  id: string;
  type: TestType;
  hand: Hand;
  createdAt: number;
  sessionId?: string;
  /** Sintetički (simulirani) podaci – demo režim. */
  synthetic?: boolean;
  scenario?: string;
  /** Opis uređaja/uslova snimanja. */
  device?: { sampleRate?: number; pointerType?: string; userAgent?: string };
}

/** Uzorak sa kamere nakon AI obrade. */
export interface CameraSample {
  /** ms od početka snimanja */
  t: number;
  present: boolean;
  handedness?: 'Left' | 'Right';
  handednessScore?: number;
  /** Signal od interesa (rastojanje prstiju, indeks otvorenosti…), normalizovan veličinom šake. */
  value?: number;
  /** Pozicija centroida šake (u pikselima, ali normalizovano veličinom šake – vidi analizu). */
  x?: number;
  y?: number;
  /** Veličina šake u pikselima (zglob → MCP srednjeg prsta). */
  size?: number;
  /** Pozicija vrha kažiprsta. */
  tipX?: number;
  tipY?: number;
  /** 21 tačka (x,y) normalizovano na [0,1] – opciono, za reprodukciju skeleta. */
  lm?: number[];
}

export interface CameraInput {
  samples: CameraSample[];
  plannedDurationMs: number;
  expectedHand: Hand;
  /** Ciljni broj ponavljanja (za cikličke testove). */
  targetReps?: number;
}

export interface TappingInput {
  taps: TapRecord[];
  durationMs: number;
  plannedDurationMs: number;
  area: { w: number; h: number };
  targets: { x: number; y: number; r: number }[];
}

export interface SpiralInput {
  points: SpiralPoint[];
  geometry: SpiralGeometry;
  pointerType?: string;
}
