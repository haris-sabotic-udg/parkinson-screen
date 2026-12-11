import { useEffect, useRef, useState } from 'react';
import { HAND_CONNECTIONS } from '../../lib/hand/landmarks';

/** Animirani skelet šake – reprodukcija zabilježenih 21 tačke tokom testa. */
export default function SkeletonReplay({ frames, highlight }: { frames: { t: number; lm: number[] }[]; highlight?: 'pinch' | 'open' }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [playing, setPlaying] = useState(true);
  const [idx, setIdx] = useState(0);
  const start = useRef(performance.now());
  const offset = useRef(0);

  // Granice za automatsko centriranje i zumiranje
  const bounds = (() => {
    let x0 = 1, y0 = 1, x1 = 0, y1 = 0;
    for (const f of frames)
      for (let i = 0; i < f.lm.length; i += 2) {
        x0 = Math.min(x0, f.lm[i]);
        x1 = Math.max(x1, f.lm[i]);
        y0 = Math.min(y0, f.lm[i + 1]);
        y1 = Math.max(y1, f.lm[i + 1]);
      }
    const pad = 0.04;
    return { x0: x0 - pad, y0: y0 - pad, w: Math.max(0.05, x1 - x0 + 2 * pad), h: Math.max(0.05, y1 - y0 + 2 * pad) };
  })();

  useEffect(() => {
    if (!frames.length || !playing) return;
    let raf = 0;
    const duration = frames[frames.length - 1].t - frames[0].t;
    start.current = performance.now() - offset.current * 1000;
    const tick = () => {
      const el = ((performance.now() - start.current) / 1000) % Math.max(duration, 0.1);
      offset.current = el;
      let i = 0;
      while (i < frames.length - 1 && frames[i + 1].t - frames[0].t <= el) i++;
      setIdx(i);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [frames, playing]);

  useEffect(() => {
    const cv = canvasRef.current;
    const f = frames[idx];
    if (!cv || !f) return;
    const W = 320;
    const H = 260;
    const dpr = window.devicePixelRatio || 1;
    cv.width = W * dpr;
    cv.height = H * dpr;
    const ctx = cv.getContext('2d')!;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, W, H);
    const scale = Math.min(W / bounds.w, H / bounds.h) * 0.92;
    const ox = (W - bounds.w * scale) / 2;
    const oy = (H - bounds.h * scale) / 2;
    // zrcalni prikaz (kao u ogledalu)
    const P = Array.from({ length: f.lm.length / 2 }, (_, i) => ({
      x: W - (ox + (f.lm[2 * i] - bounds.x0) * scale),
      y: oy + (f.lm[2 * i + 1] - bounds.y0) * scale,
    }));
    ctx.strokeStyle = '#2dd4bf';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    for (const [a, b] of HAND_CONNECTIONS) {
      if (!P[a] || !P[b]) continue;
      ctx.beginPath();
      ctx.moveTo(P[a].x, P[a].y);
      ctx.lineTo(P[b].x, P[b].y);
      ctx.stroke();
    }
    if (highlight === 'pinch' && P[4] && P[8]) {
      ctx.strokeStyle = '#f59e0b';
      ctx.beginPath();
      ctx.moveTo(P[4].x, P[4].y);
      ctx.lineTo(P[8].x, P[8].y);
      ctx.stroke();
    }
    P.forEach((p, i) => {
      ctx.beginPath();
      ctx.arc(p.x, p.y, [4, 8, 12, 16, 20].includes(i) ? 4.5 : 3.2, 0, Math.PI * 2);
      ctx.fillStyle = '#f0fdfa';
      ctx.fill();
    });
    ctx.fillStyle = '#94a3b8';
    ctx.font = '11px Inter, system-ui, sans-serif';
    ctx.fillText(`t = ${(f.t - frames[0].t).toFixed(1)} s`, 10, H - 10);
  }, [idx, frames, bounds.w, bounds.h, bounds.x0, bounds.y0, highlight]);

  if (!frames.length) return <p className="text-sm text-slate-500">Nema zabilježenih frejmova za reprodukciju.</p>;
  return (
    <div className="flex flex-col items-center gap-2">
      <canvas ref={canvasRef} style={{ width: 320, height: 260 }} className="max-w-full rounded-xl" aria-label="Animirani skelet šake" />
      <div className="flex w-full max-w-[320px] items-center gap-2">
        <button className="btn-secondary min-h-9 px-3 py-1 text-xs" onClick={() => setPlaying((p) => !p)} aria-label={playing ? 'Pauziraj' : 'Reprodukuj'}>
          {playing ? '❚❚' : '▶'}
        </button>
        <input
          type="range"
          min={0}
          max={frames.length - 1}
          value={idx}
          onChange={(e) => {
            setPlaying(false);
            const i = Number(e.target.value);
            setIdx(i);
            offset.current = frames[i].t - frames[0].t;
          }}
          className="w-full accent-teal-600"
          aria-label="Pozicija reprodukcije"
        />
      </div>
    </div>
  );
}
