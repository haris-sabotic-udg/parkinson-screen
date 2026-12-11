import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { Hand, TapRecord, TappingInput } from '../../lib/types';
import Countdown from '../Countdown';
import { ProgressBar } from '../ui';
import { HAND_LABEL } from '../../lib/metrics';

const DURATION_MS = 10000;

interface Props {
  hand: Hand;
  onComplete: (input: TappingInput) => void;
  onCancel: () => void;
}

/** Test 1 – dva kružna polja koja se naizmjenično dodiruju 10 sekundi. */
export default function TappingTest({ hand, onComplete, onCancel }: Props) {
  const areaRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 600, h: 320 });
  const [phase, setPhase] = useState<'ready' | 'countdown' | 'running'>('ready');
  const [elapsed, setElapsed] = useState(0);
  const [count, setCount] = useState({ ok: 0, err: 0 });
  const [flash, setFlash] = useState<{ target: 0 | 1 | null; ok: boolean; key: number } | null>(null);
  const taps = useRef<TapRecord[]>([]);
  const expected = useRef<0 | 1 | null>(null);
  const start = useRef(0);
  const raf = useRef(0);

  useLayoutEffect(() => {
    const el = areaRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    setSize({ w: el.clientWidth, h: el.clientHeight });
    return () => ro.disconnect();
  }, []);

  const r = Math.max(44, Math.min(size.w * 0.17, size.h * 0.32));
  const targets = [
    { x: size.w * 0.27, y: size.h / 2, r },
    { x: size.w * 0.73, y: size.h / 2, r },
  ];
  const targetsRef = useRef(targets);
  targetsRef.current = targets;

  const finish = useCallback(() => {
    cancelAnimationFrame(raf.current);
    onComplete({
      taps: taps.current,
      durationMs: Math.min(DURATION_MS, performance.now() - start.current),
      plannedDurationMs: DURATION_MS,
      area: { w: areaRef.current?.clientWidth ?? size.w, h: areaRef.current?.clientHeight ?? size.h },
      targets: targetsRef.current,
    });
  }, [onComplete, size.w, size.h]);

  const begin = () => {
    taps.current = [];
    expected.current = null;
    setCount({ ok: 0, err: 0 });
    start.current = performance.now();
    setPhase('running');
    const tick = () => {
      const e = performance.now() - start.current;
      setElapsed(e);
      if (e >= DURATION_MS) finish();
      else raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
  };

  useEffect(() => () => cancelAnimationFrame(raf.current), []);

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (phase !== 'running') return;
    e.preventDefault();
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const t = performance.now() - start.current;
    if (t > DURATION_MS) return;
    const hit = targetsRef.current.findIndex((c) => Math.hypot(x - c.x, y - c.y) <= c.r + 6);
    const target = hit === -1 ? null : (hit as 0 | 1);
    const correct = target !== null && (expected.current === null || target === expected.current);
    if (correct) expected.current = target === 0 ? 1 : 0;
    taps.current.push({ t, x, y, target, correct });
    setCount((c) => (correct ? { ...c, ok: c.ok + 1 } : { ...c, err: c.err + 1 }));
    setFlash({ target, ok: correct, key: taps.current.length });
  };

  const remaining = Math.max(0, (DURATION_MS - elapsed) / 1000);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-sm font-medium text-slate-500">{HAND_LABEL[hand]}</div>
          <div className="text-lg font-semibold text-slate-900">Naizmjenično dodirujte oba polja</div>
        </div>
        <div className="flex gap-6 text-right">
          <div>
            <div className="text-xs uppercase tracking-wide text-slate-500">Dodiri</div>
            <div className="text-3xl font-bold tabular-nums text-teal-700">{count.ok}</div>
          </div>
          <div>
            <div className="text-xs uppercase tracking-wide text-slate-500">Greške</div>
            <div className="text-3xl font-bold tabular-nums text-rose-600">{count.err}</div>
          </div>
          <div>
            <div className="text-xs uppercase tracking-wide text-slate-500">Preostalo</div>
            <div className="text-3xl font-bold tabular-nums text-slate-900">{remaining.toFixed(1)}s</div>
          </div>
        </div>
      </div>
      <ProgressBar value={elapsed / DURATION_MS} label="Napredak testa" />

      <div
        ref={areaRef}
        onPointerDown={onPointerDown}
        className="relative h-[55dvh] min-h-[280px] w-full touch-none select-none overflow-hidden rounded-2xl border border-slate-200 bg-white"
        style={{ touchAction: 'none' }}
      >
        {targets.map((c, i) => {
          const isExpected = phase === 'running' && (expected.current === null || expected.current === i);
          const flashing = flash && flash.target === i;
          return (
            <div
              key={i}
              className={`absolute grid place-items-center rounded-full border-4 transition-colors ${
                i === 0 ? 'border-sky-500 bg-sky-50' : 'border-teal-500 bg-teal-50'
              } ${isExpected ? 'shadow-[0_0_0_8px_rgb(14_165_233/0.12)]' : 'opacity-80'}`}
              style={{ left: c.x - c.r, top: c.y - c.r, width: c.r * 2, height: c.r * 2 }}
              aria-hidden
            >
              {flashing && (
                <span key={flash.key} className={`absolute inset-0 animate-ping rounded-full ${flash.ok ? 'bg-teal-400/30' : 'bg-rose-400/40'}`} style={{ animationIterationCount: 1 }} />
              )}
              <span className={`text-lg font-bold ${i === 0 ? 'text-sky-700' : 'text-teal-700'}`}>{i === 0 ? 'A' : 'B'}</span>
            </div>
          );
        })}
        {phase === 'ready' && (
          <div className="absolute inset-0 z-10 grid place-items-center bg-white/70 backdrop-blur-[1px]">
            <div className="text-center">
              <p className="mb-4 max-w-xs text-sm text-slate-600">Kada budete spremni, pritisnite „Start". Test počinje nakon odbrojavanja od 3 sekunde.</p>
              <button className="btn-primary px-8 text-base" onClick={() => setPhase('countdown')}>
                Start
              </button>
            </div>
          </div>
        )}
        {phase === 'countdown' && <Countdown onDone={begin} label="Test počinje…" />}
      </div>

      <div className="flex justify-between">
        <button className="btn-ghost" onClick={onCancel}>
          Odustani
        </button>
        {phase === 'running' && <span className="self-center text-xs text-slate-500">Dodiri se bilježe sa vremenom i koordinatama.</span>}
      </div>
    </div>
  );
}
