import type { SpiralGeometry, SpiralPoint } from '../../lib/types';
import { spiralRadius, spiralReference, spiralThetaMax } from '../../lib/analysis/spiral';

function devColor(d: number): string {
  // 0 → teal, ≥ 0.1 R → crvena
  const k = Math.min(1, d / 0.1);
  const r = Math.round(13 + (225 - 13) * k);
  const g = Math.round(148 + (29 - 148) * k);
  const b = Math.round(136 + (72 - 136) * k);
  return `rgb(${r},${g},${b})`;
}

/** Referentna spirala i putanja korisnika na istom prikazu, sa označenim područjima najvećih odstupanja. */
export default function SpiralOverlay({
  points,
  geometry,
  deviations,
  worstSectors = [],
  size = 420,
  compact = false,
}: {
  points: SpiralPoint[];
  geometry: SpiralGeometry;
  deviations: number[];
  worstSectors?: number[];
  size?: number;
  compact?: boolean;
}) {
  const S = 100;
  const C = S / 2;
  const R = S * 0.45;
  const ref = spiralReference(geometry, 500);
  const refPath = 'M' + ref.map((p) => `${(C + p.x * R).toFixed(2)},${(C + p.y * R).toFixed(2)}`).join(' L');
  const sectorCount = geometry.turns * 8;
  const tm = spiralThetaMax(geometry);

  const sectorPaths = worstSectors.map((s) => {
    const a = (s / sectorCount) * tm;
    const b = ((s + 1) / sectorCount) * tm;
    const pts: string[] = [];
    for (let i = 0; i <= 20; i++) {
      const th = a + ((b - a) * i) / 20;
      const r = spiralRadius(geometry, th);
      pts.push(`${(C + r * Math.cos(th) * R).toFixed(2)},${(C + r * Math.sin(th) * R).toFixed(2)}`);
    }
    return 'M' + pts.join(' L');
  });

  const segs: { d: string; color: string }[] = [];
  for (let i = 1; i < points.length; i++) {
    const p = points[i - 1];
    const q = points[i];
    if (p.stroke !== q.stroke) continue;
    segs.push({
      d: `M${(C + p.x * R).toFixed(2)},${(C + p.y * R).toFixed(2)} L${(C + q.x * R).toFixed(2)},${(C + q.y * R).toFixed(2)}`,
      color: devColor(deviations[i] ?? 0),
    });
  }

  return (
    <div className="flex flex-col items-center">
      <svg viewBox={`0 0 ${S} ${S}`} style={{ maxWidth: size }} className="h-auto w-full rounded-xl border border-slate-200 bg-white" role="img" aria-label="Referentna spirala i putanja korisnika">
        <path d={refPath} fill="none" stroke="#e2e8f0" strokeWidth={2.4} strokeLinecap="round" />
        <path d={refPath} fill="none" stroke="#94a3b8" strokeWidth={0.35} />
        {sectorPaths.map((d, i) => (
          <path key={i} d={d} fill="none" stroke="#fb7185" strokeOpacity={0.35} strokeWidth={6} strokeLinecap="round" />
        ))}
        {segs.map((s, i) => (
          <path key={i} d={s.d} stroke={s.color} strokeWidth={0.7} strokeLinecap="round" />
        ))}
      </svg>
      {!compact && (
        <div className="mt-3 flex flex-wrap items-center justify-center gap-4 text-xs text-slate-600">
          <span className="flex items-center gap-1.5">
            <span className="h-1.5 w-6 rounded bg-slate-300" /> Referentna spirala
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-1.5 w-6 rounded" style={{ background: 'linear-gradient(90deg, rgb(13,148,136), rgb(225,29,72))' }} /> Putanja (boja = odstupanje)
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-3 w-6 rounded bg-rose-300/60" /> Područja najvećeg odstupanja
          </span>
        </div>
      )}
    </div>
  );
}
