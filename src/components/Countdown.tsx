import { useEffect, useRef, useState } from 'react';

/** Odbrojavanje od 3 sekunde prije početka testa. */
export default function Countdown({ onDone, seconds = 3, label = 'Pripremite se…' }: { onDone: () => void; seconds?: number; label?: string }) {
  const [n, setN] = useState(seconds);
  const done = useRef(onDone);
  done.current = onDone;

  useEffect(() => {
    if (n <= 0) {
      done.current();
      return;
    }
    const id = setTimeout(() => setN((x) => x - 1), 1000);
    return () => clearTimeout(id);
  }, [n]);

  if (n <= 0) return null;
  return (
    <div className="absolute inset-0 z-20 grid place-items-center rounded-2xl bg-slate-900/55 backdrop-blur-[2px]" role="status" aria-live="assertive">
      <div className="text-center text-white">
        <div key={n} className="animate-count text-8xl font-bold tabular-nums drop-shadow-lg sm:text-9xl">
          {n}
        </div>
        <div className="mt-2 text-sm font-medium text-white/85">{label}</div>
      </div>
    </div>
  );
}
