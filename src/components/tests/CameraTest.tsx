import { useCallback, useEffect, useRef, useState } from 'react';
import type { HandLandmarker, HandLandmarkerResult } from '@mediapipe/tasks-vision';
import type { CameraInput, CameraSample, Hand } from '../../lib/types';
import { loadHandLandmarker } from '../../lib/hand/tracker';
import { HAND_CONNECTIONS, centroid, fingerGap, flatten, handSize, opennessIndex, toPixels, type P3 } from '../../lib/hand/landmarks';
import { OnlineCycleCounter } from '../../lib/signal/online';
import Countdown from '../Countdown';
import { ProgressBar } from '../ui';
import { HAND_LABEL } from '../../lib/metrics';

export type CameraTestType = 'fingerTap' | 'handOpen' | 'stability';

const CONFIG: Record<CameraTestType, { targetReps?: number; maxMs: number; minRange: number; title: string }> = {
  fingerTap: { targetReps: 10, maxMs: 20000, minRange: 0.25, title: 'Spajajte i razdvajajte palac i kažiprst' },
  handOpen: { targetReps: 10, maxMs: 25000, minRange: 0.2, title: 'Potpuno otvarajte i zatvarajte šaku' },
  stability: { maxMs: 15000, minRange: 0, title: 'Držite šaku što mirnije' },
};

interface Props {
  type: CameraTestType;
  hand: Hand;
  onComplete: (input: CameraInput) => void;
  onCancel: () => void;
}

type Phase = 'loading' | 'error' | 'position' | 'countdown' | 'recording';

/**
 * Testovi 2, 4 i 5: kamera → MediaPipe Hand Landmarker → 21 tačka →
 * normalizacija → vremenska serija. Sva obrada je lokalna.
 */
export default function CameraTest({ type, hand, onComplete, onCancel }: Props) {
  const cfg = CONFIG[type];
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const landmarker = useRef<HandLandmarker | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const raf = useRef(0);
  const phaseRef = useRef<Phase>('loading');
  const [phase, setPhaseState] = useState<Phase>('loading');
  const [error, setError] = useState<string | null>(null);
  const [live, setLive] = useState({ present: false, value: NaN, reps: 0, fps: 0, elapsed: 0, label: '' });
  const samples = useRef<CameraSample[]>([]);
  const recStart = useRef(0);
  const doneAt = useRef<number | null>(null);
  const counter = useRef(new OnlineCycleCounter(cfg.minRange));
  const frameTimes = useRef<number[]>([]);
  const trail = useRef<P3[]>([]);
  const lastVideoTime = useRef(-1);
  const lastUi = useRef(0);
  const presentSince = useRef<number | null>(null);
  const finished = useRef(false);

  const setPhase = (p: Phase) => {
    phaseRef.current = p;
    setPhaseState(p);
  };

  const stopCamera = useCallback(() => {
    cancelAnimationFrame(raf.current);
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
  }, []);

  const finish = useCallback(
    (timedOut: boolean) => {
      if (finished.current) return;
      finished.current = true;
      const s = samples.current;
      const duration = s.length ? s[s.length - 1].t : 0;
      const planned = type === 'stability' ? cfg.maxMs : timedOut ? cfg.maxMs : Math.max(duration, 1000);
      stopCamera();
      onComplete({ samples: s, plannedDurationMs: planned, expectedHand: hand, targetReps: cfg.targetReps });
    },
    [cfg.maxMs, cfg.targetReps, hand, onComplete, stopCamera, type],
  );

  const draw = (res: HandLandmarkerResult | null, w: number, h: number, value: number) => {
    const cv = canvasRef.current;
    if (!cv) return;
    if (cv.width !== w || cv.height !== h) {
      cv.width = w;
      cv.height = h;
    }
    const ctx = cv.getContext('2d')!;
    ctx.clearRect(0, 0, w, h);
    const lm = res?.landmarks?.[0];
    if (!lm) return;
    // Video je prikazano kao ogledalo, pa se i x-koordinate crtaju zrcalno
    const P = lm.map((p) => ({ x: (1 - p.x) * w, y: p.y * h }));
    ctx.lineCap = 'round';
    ctx.lineWidth = Math.max(2, w / 220);
    ctx.strokeStyle = 'rgba(45, 212, 191, 0.95)';
    for (const [a, b] of HAND_CONNECTIONS) {
      ctx.beginPath();
      ctx.moveTo(P[a].x, P[a].y);
      ctx.lineTo(P[b].x, P[b].y);
      ctx.stroke();
    }
    P.forEach((p, i) => {
      ctx.beginPath();
      ctx.arc(p.x, p.y, i % 4 === 0 && i > 0 ? w / 110 : w / 150, 0, Math.PI * 2);
      ctx.fillStyle = i % 4 === 0 && i > 0 ? '#f0fdfa' : '#ffffff';
      ctx.fill();
      ctx.strokeStyle = '#0d9488';
      ctx.lineWidth = 2;
      ctx.stroke();
    });
    ctx.font = `600 ${Math.round(w / 32)}px Inter, system-ui, sans-serif`;
    if (type === 'fingerTap') {
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = Math.max(3, w / 160);
      ctx.beginPath();
      ctx.moveTo(P[4].x, P[4].y);
      ctx.lineTo(P[8].x, P[8].y);
      ctx.stroke();
      const mx = (P[4].x + P[8].x) / 2;
      const my = (P[4].y + P[8].y) / 2;
      const txt = Number.isFinite(value) ? value.toFixed(2) : '';
      ctx.fillStyle = 'rgba(15,23,42,0.75)';
      const tw = ctx.measureText(txt).width;
      ctx.fillRect(mx + 10, my - w / 28, tw + 14, w / 22);
      ctx.fillStyle = '#fde68a';
      ctx.fillText(txt, mx + 17, my);
    }
    if (type === 'handOpen') {
      const c = centroid(P, [0, 5, 9, 13, 17]);
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.7)';
      ctx.setLineDash([6, 6]);
      for (const i of [4, 8, 12, 16, 20]) {
        ctx.beginPath();
        ctx.moveTo(c.x, c.y);
        ctx.lineTo(P[i].x, P[i].y);
        ctx.stroke();
      }
      ctx.setLineDash([]);
    }
    if (type === 'stability') {
      const c = centroid(P);
      trail.current.push(c);
      if (trail.current.length > 45) trail.current.shift();
      ctx.strokeStyle = '#3b82f6';
      ctx.lineWidth = 2;
      ctx.beginPath();
      trail.current.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(c.x, c.y, 5, 0, Math.PI * 2);
      ctx.fillStyle = '#2563eb';
      ctx.fill();
    }
  };

  const processFrame = (res: HandLandmarkerResult, now: number, w: number, h: number) => {
    const lm = res.landmarks?.[0];
    const world = res.worldLandmarks?.[0];
    const cat = res.handedness?.[0]?.[0] ?? res.handednesses?.[0]?.[0];
    let value = NaN;
    let sample: CameraSample = { t: 0, present: false };
    if (lm) {
      const px = toPixels(lm, w, h);
      // 3D "world" koordinate (u metrima) su otpornije na rotaciju šake i udaljenost od kamere
      const geo: P3[] = world && world.length === 21 ? world : px;
      value = type === 'fingerTap' ? fingerGap(geo) : type === 'handOpen' ? opennessIndex(geo) : NaN;
      const c = centroid(px);
      sample = {
        t: 0,
        present: true,
        handedness: cat?.categoryName === 'Left' ? 'Left' : cat?.categoryName === 'Right' ? 'Right' : undefined,
        handednessScore: cat?.score,
        value: Number.isFinite(value) ? value : undefined,
        x: c.x,
        y: c.y,
        size: handSize(px),
        tipX: px[8].x,
        tipY: px[8].y,
        lm: flatten(lm),
      };
    }

    // FPS (stvarna brzina obrade)
    frameTimes.current.push(now);
    while (frameTimes.current.length && frameTimes.current[0] < now - 1000) frameTimes.current.shift();

    const ph = phaseRef.current;
    if (ph === 'position') {
      if (lm) presentSince.current ??= now;
      else presentSince.current = null;
    }
    if (ph === 'recording') {
      const t = now - recStart.current;
      sample.t = t;
      samples.current.push(sample);
      if (cfg.targetReps && Number.isFinite(value)) counter.current.push(t, value);
      if (cfg.targetReps && counter.current.count >= cfg.targetReps && doneAt.current === null) doneAt.current = t;
      if (doneAt.current !== null && t - doneAt.current > 600) finish(false);
      else if (t >= cfg.maxMs) finish(true);
    }

    draw(res, w, h, value);
    if (now - lastUi.current > 100) {
      lastUi.current = now;
      setLive({
        present: !!lm,
        value,
        reps: counter.current.count,
        fps: frameTimes.current.length,
        elapsed: ph === 'recording' ? now - recStart.current : 0,
        label: sample.handedness ?? '',
      });
    }
  };

  const loop = () => {
    const video = videoRef.current;
    const lmk = landmarker.current;
    if (video && lmk && video.readyState >= 2 && video.currentTime !== lastVideoTime.current) {
      lastVideoTime.current = video.currentTime;
      const now = performance.now();
      try {
        const res = lmk.detectForVideo(video, now);
        processFrame(res, now, video.videoWidth, video.videoHeight);
      } catch (e) {
        console.error(e);
      }
    }
    if (!finished.current) raf.current = requestAnimationFrame(loop);
  };

  const init = async () => {
    setError(null);
    setPhase('loading');
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error('Ovaj browser ne podržava pristup kameri (potreban je HTTPS ili localhost).');
      const [lmk, media] = await Promise.all([
        loadHandLandmarker(),
        navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 30 } },
          audio: false,
        }),
      ]);
      landmarker.current = lmk;
      stream.current = media;
      const video = videoRef.current!;
      video.srcObject = media;
      await video.play();
      setPhase('position');
      raf.current = requestAnimationFrame(loop);
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      setError(
        /Permission|NotAllowed/i.test(msg)
          ? 'Pristup kameri nije dozvoljen. Dozvolite pristup kameri u postavkama browsera i pokušajte ponovo.'
          : /NotFound|Requested device/i.test(msg)
            ? 'Kamera nije pronađena na ovom uređaju.'
            : `Nije moguće pokrenuti kameru ili AI model: ${msg}`,
      );
      setPhase('error');
    }
  };

  useEffect(() => {
    finished.current = false;
    init();
    return () => {
      finished.current = true;
      stopCamera();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const startRecording = () => {
    samples.current = [];
    counter.current.reset();
    doneAt.current = null;
    trail.current = [];
    recStart.current = performance.now();
    setPhase('recording');
  };

  const ready = live.present && presentSince.current !== null && performance.now() - presentSince.current > 500;
  const progress =
    phase !== 'recording' ? 0 : cfg.targetReps ? Math.max(live.reps / cfg.targetReps, live.elapsed / cfg.maxMs / 3) : live.elapsed / cfg.maxMs;
  const valueLabel = type === 'fingerTap' ? 'Rastojanje prstiju' : type === 'handOpen' ? 'Otvorenost' : 'Vrijeme';

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-sm font-medium text-slate-500">{HAND_LABEL[hand]}</div>
          <div className="text-lg font-semibold text-slate-900">{cfg.title}</div>
        </div>
        <div className="flex gap-6 text-right">
          {cfg.targetReps ? (
            <>
              <div>
                <div className="text-xs uppercase tracking-wide text-slate-500">Ponavljanja</div>
                <div className="text-3xl font-bold tabular-nums text-teal-700">
                  {phase === 'recording' ? live.reps : 0}
                  <span className="text-lg text-slate-400">/{cfg.targetReps}</span>
                </div>
              </div>
              <div>
                <div className="text-xs uppercase tracking-wide text-slate-500">{valueLabel}</div>
                <div className="text-3xl font-bold tabular-nums text-slate-900">{Number.isFinite(live.value) ? live.value.toFixed(2) : '—'}</div>
              </div>
            </>
          ) : (
            <div>
              <div className="text-xs uppercase tracking-wide text-slate-500">Preostalo</div>
              <div className="text-3xl font-bold tabular-nums text-slate-900">
                {phase === 'recording' ? Math.max(0, (cfg.maxMs - live.elapsed) / 1000).toFixed(1) : (cfg.maxMs / 1000).toFixed(0)}s
              </div>
            </div>
          )}
        </div>
      </div>
      <ProgressBar value={progress} label="Napredak testa" />

      <div className="relative mx-auto aspect-[4/3] w-full max-w-3xl overflow-hidden rounded-2xl bg-slate-900">
        <video ref={videoRef} playsInline muted className="absolute inset-0 h-full w-full -scale-x-100 object-cover" />
        <canvas ref={canvasRef} className="pointer-events-none absolute inset-0 h-full w-full object-cover" />

        <div className="absolute left-3 top-3 flex flex-wrap gap-2 text-xs font-medium">
          <span className={`chip ${live.present ? 'bg-emerald-500/90 text-white' : 'bg-rose-500/90 text-white'}`}>
            {live.present ? '● Šaka detektovana' : '○ Šaka nije u kadru'}
          </span>
          <span className={`chip ${live.fps >= 20 ? 'bg-slate-900/70 text-white' : 'bg-amber-500/90 text-white'}`}>{live.fps} fps</span>
          <span className="chip bg-slate-900/70 text-white">🔒 lokalna obrada</span>
        </div>

        {phase === 'loading' && (
          <div className="absolute inset-0 grid place-items-center text-center text-white">
            <div>
              <div className="mx-auto mb-3 h-10 w-10 animate-spin rounded-full border-4 border-white/30 border-t-white" />
              <div className="text-sm">Učitavanje AI modela i kamere…</div>
            </div>
          </div>
        )}
        {phase === 'error' && (
          <div className="absolute inset-0 grid place-items-center bg-slate-900/90 p-6 text-center text-white">
            <div className="max-w-md">
              <div className="mb-2 text-lg font-semibold">Kamera nije dostupna</div>
              <p className="text-sm text-white/80">{error}</p>
              <button className="btn-primary mt-4" onClick={init}>
                Pokušaj ponovo
              </button>
            </div>
          </div>
        )}
        {phase === 'position' && (
          <div className="absolute inset-x-0 bottom-0 flex flex-col items-center gap-3 bg-linear-to-t from-slate-900/85 to-transparent p-5 text-center text-white">
            <p className="text-sm">
              {ready ? 'Šaka je u kadru. Kada budete spremni, pritisnite „Start".' : 'Postavite šaku u kadar tako da su svi prsti vidljivi.'}
            </p>
            <button className="btn-primary px-8 text-base" disabled={!ready} onClick={() => setPhase('countdown')}>
              Start
            </button>
          </div>
        )}
        {phase === 'countdown' && <Countdown onDone={startRecording} label="Mjerenje počinje…" />}
        {phase === 'recording' && !live.present && (
          <div className="absolute inset-x-0 bottom-4 mx-auto w-fit rounded-full bg-rose-600/90 px-4 py-2 text-sm font-medium text-white">
            Šaka je izašla iz kadra – vratite je ispred kamere
          </div>
        )}
      </div>

      <div className="flex justify-between">
        <button
          className="btn-ghost"
          onClick={() => {
            finished.current = true;
            stopCamera();
            onCancel();
          }}
        >
          Odustani
        </button>
        {phase === 'recording' && cfg.targetReps && (
          <button className="btn-secondary" onClick={() => finish(false)}>
            Završi ranije
          </button>
        )}
      </div>
    </div>
  );
}
