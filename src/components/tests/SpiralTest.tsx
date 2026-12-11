import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { Hand, SpiralInput, SpiralPoint } from '../../lib/types';
import { DEFAULT_SPIRAL, spiralDeviation, spiralReference, spiralThetaMax } from '../../lib/analysis/spiral';
import Countdown from '../Countdown';
import { ProgressBar } from '../ui';
import { HAND_LABEL } from '../../lib/metrics';

interface Props {
  hand: Hand;
  onComplete: (input: SpiralInput) => void;
  onCancel: () => void;
}

const MAX_MS = 90000;

/** Test 3 – praćenje Arhimedove spirale prstom ili olovkom (Canvas API). */
export default function SpiralTest({ hand, onComplete, onCancel }: Props) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [size, setSize] = useState(480);
  const [phase, setPhase] = useState<'ready' | 'countdown' | 'drawing'>('ready');
  const [progress, setProgress] = useState(0);
  const [nPoints, setNPoints] = useState(0);
  const points = useRef<SpiralPoint[]>([]);
  const stroke = useRef(-1);
  const drawing = useRef(false);
  const t0 = useRef<number | null>(null);
  const maxTheta = useRef(0);
  const pointerType = useRef<string>('touch');
  const g = DEFAULT_SPIRAL;

  useLayoutEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const update = () => {
      const avail = Math.min(el.clientWidth, window.innerHeight * 0.68, 640);
      setSize(Math.max(260, Math.floor(avail)));
    };
    const ro = new ResizeObserver(update);
    ro.observe(el);
    update();
    return () => ro.disconnect();
  }, []);

  const R = size * 0.45;
  const c = size / 2;

  const redraw = useCallback(() => {
    const cv = canvasRef.current;
    if (!cv) return;
    const dpr = window.devicePixelRatio || 1;
    cv.width = size * dpr;
    cv.height = size * dpr;
    const ctx = cv.getContext('2d')!;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size, size);
    const ref = spiralReference(g, 800);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = Math.max(10, size * 0.03);
    ctx.beginPath();
    ref.forEach((p, i) => (i ? ctx.lineTo(c + p.x * R, c + p.y * R) : ctx.moveTo(c + p.x * R, c + p.y * R)));
    ctx.stroke();
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 2;
    ctx.stroke();
    // početna i krajnja tačka
    ctx.fillStyle = '#16a34a';
    ctx.beginPath();
    ctx.arc(c + ref[0].x * R, c + ref[0].y * R, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e11d48';
    const last = ref[ref.length - 1];
    ctx.beginPath();
    ctx.arc(c + last.x * R, c + last.y * R, 7, 0, Math.PI * 2);
    ctx.fill();
    // korisnikova putanja
    ctx.strokeStyle = '#4f46e5';
    ctx.lineWidth = 3;
    let prev: SpiralPoint | null = null;
    ctx.beginPath();
    for (const p of points.current) {
      const x = c + p.x * R;
      const y = c + p.y * R;
      if (!prev || prev.stroke !== p.stroke) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
      prev = p;
    }
    ctx.stroke();
  }, [size, R, c, g]);

  useEffect(() => {
    redraw();
  }, [redraw]);

  const addPoint = (clientX: number, clientY: number, pressure: number, rect: DOMRect) => {
    const now = performance.now();
    if (t0.current === null) t0.current = now;
    const x = (clientX - rect.left - c) / R;
    const y = (clientY - rect.top - c) / R;
    const p: SpiralPoint = { x, y, t: now - t0.current, pressure, stroke: stroke.current };
    const prev = points.current[points.current.length - 1];
    if (prev && prev.stroke === p.stroke && Math.abs(prev.x - x) < 1e-4 && Math.abs(prev.y - y) < 1e-4) return;
    points.current.push(p);
    const d = spiralDeviation(g, x, y);
    if (d.dev < 0.12 && d.theta > maxTheta.current && d.theta - maxTheta.current < Math.PI) maxTheta.current = d.theta;
    // inkrementalno crtanje
    const ctx = canvasRef.current?.getContext('2d');
    if (ctx && prev && prev.stroke === p.stroke) {
      ctx.strokeStyle = '#4f46e5';
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(c + prev.x * R, c + prev.y * R);
      ctx.lineTo(c + x * R, c + y * R);
      ctx.stroke();
    }
  };

  const onDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (phase !== 'drawing') return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    drawing.current = true;
    stroke.current += 1;
    pointerType.current = e.pointerType;
    addPoint(e.clientX, e.clientY, e.pressure, e.currentTarget.getBoundingClientRect());
  };

  const onMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawing.current) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const native = e.nativeEvent;
    const events = typeof native.getCoalescedEvents === 'function' ? native.getCoalescedEvents() : [native];
    for (const ev of events.length ? events : [native]) addPoint(ev.clientX, ev.clientY, ev.pressure, rect);
    setNPoints(points.current.length);
    setProgress(maxTheta.current / spiralThetaMax(g));
    if (t0.current !== null && performance.now() - t0.current > MAX_MS) finish();
  };

  const onUp = () => {
    drawing.current = false;
    setNPoints(points.current.length);
    if (maxTheta.current / spiralThetaMax(g) > 0.985) finish();
  };

  const finish = () => {
    drawing.current = false;
    onComplete({ points: points.current, geometry: g, pointerType: pointerType.current });
  };

  const reset = () => {
    points.current = [];
    stroke.current = -1;
    t0.current = null;
    maxTheta.current = 0;
    setProgress(0);
    setNPoints(0);
    redraw();
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-sm font-medium text-slate-500">{HAND_LABEL[hand]}</div>
          <div className="text-lg font-semibold text-slate-900">Pratite spiralu od zelene do crvene tačke</div>
        </div>
        <div className="text-right">
          <div className="text-xs uppercase tracking-wide text-slate-500">Pređeno</div>
          <div className="text-3xl font-bold tabular-nums text-indigo-700">{Math.round(progress * 100)} %</div>
        </div>
      </div>
      <ProgressBar value={progress} label="Pređeni dio spirale" />
      <div ref={wrapRef} className="flex w-full justify-center">
        <div className="relative rounded-2xl border border-slate-200 bg-white" style={{ width: size, height: size }}>
          <canvas
            ref={canvasRef}
            style={{ width: size, height: size, touchAction: 'none' }}
            className="touch-none select-none rounded-2xl"
            onPointerDown={onDown}
            onPointerMove={onMove}
            onPointerUp={onUp}
            onPointerCancel={onUp}
            aria-label="Površina za crtanje spirale"
          />
          {phase === 'ready' && (
            <div className="absolute inset-0 z-10 grid place-items-center rounded-2xl bg-white/70">
              <div className="text-center">
                <p className="mb-4 max-w-xs text-sm text-slate-600">Prstom ili olovkom pratite sivu liniju od centra prema van.</p>
                <button className="btn-primary px-8 text-base" onClick={() => setPhase('countdown')}>
                  Start
                </button>
              </div>
            </div>
          )}
          {phase === 'countdown' && <Countdown onDone={() => setPhase('drawing')} label="Počnite od zelene tačke" />}
        </div>
      </div>
      <div className="flex flex-wrap justify-between gap-2">
        <button className="btn-ghost" onClick={onCancel}>
          Odustani
        </button>
        <div className="flex gap-2">
          <button className="btn-secondary" onClick={reset} disabled={phase !== 'drawing' || nPoints === 0}>
            Obriši i počni ponovo
          </button>
          <button className="btn-primary" onClick={finish} disabled={phase !== 'drawing' || nPoints < 20}>
            Završi crtanje
          </button>
        </div>
      </div>
    </div>
  );
}
