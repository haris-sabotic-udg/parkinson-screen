// Geometrija 21 karakteristične tačke šake (MediaPipe Hand Landmarker).
//  0 zglob | 1–4 palac | 5–8 kažiprst | 9–12 srednji | 13–16 domali | 17–20 mali prst

export interface P3 {
  x: number;
  y: number;
  z?: number;
}

export const WRIST = 0;
export const THUMB_TIP = 4;
export const INDEX_TIP = 8;
export const MIDDLE_MCP = 9;
export const FINGERTIPS = [4, 8, 12, 16, 20];
export const PALM = [0, 5, 9, 13, 17];

export const HAND_CONNECTIONS: [number, number][] = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16],
  [13, 17], [0, 17], [17, 18], [18, 19], [19, 20],
];

export function dist(a: P3, b: P3): number {
  return Math.hypot(a.x - b.x, a.y - b.y, (a.z ?? 0) - (b.z ?? 0));
}

/** Pretvara normalizovane koordinate slike u piksele (uklanja izobličenje odnosa stranica). */
export function toPixels(lm: P3[], width: number, height: number): P3[] {
  return lm.map((p) => ({ x: p.x * width, y: p.y * height, z: (p.z ?? 0) * width }));
}

/** Veličina šake: rastojanje zgloba i baze srednjeg prsta. */
export function handSize(lm: P3[]): number {
  return dist(lm[WRIST], lm[MIDDLE_MCP]);
}

/** Rastojanje vrha palca i vrha kažiprsta normalizovano veličinom šake. */
export function fingerGap(lm: P3[]): number {
  const s = handSize(lm);
  return s > 0 ? dist(lm[THUMB_TIP], lm[INDEX_TIP]) / s : NaN;
}

export function centroid(lm: P3[], idx: number[] = lm.map((_, i) => i)): P3 {
  let x = 0;
  let y = 0;
  let z = 0;
  for (const i of idx) {
    x += lm[i].x;
    y += lm[i].y;
    z += lm[i].z ?? 0;
  }
  return { x: x / idx.length, y: y / idx.length, z: z / idx.length };
}

/**
 * Indeks otvorenosti šake: prosječno rastojanje vrhova prstiju od centra dlana,
 * normalizovano veličinom šake. Stisnuta šaka ≈ 0,6–0,9; potpuno otvorena ≈ 1,6–2,0.
 */
export function opennessIndex(lm: P3[]): number {
  const s = handSize(lm);
  if (!(s > 0)) return NaN;
  const c = centroid(lm, PALM);
  let sum = 0;
  for (const i of FINGERTIPS) sum += dist(lm[i], c);
  return sum / FINGERTIPS.length / s;
}

export function flatten(lm: P3[]): number[] {
  const out: number[] = [];
  for (const p of lm) out.push(p.x, p.y);
  return out;
}

export function unflatten(flat: number[]): P3[] {
  const out: P3[] = [];
  for (let i = 0; i + 1 < flat.length; i += 2) out.push({ x: flat[i], y: flat[i + 1] });
  return out;
}
