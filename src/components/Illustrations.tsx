import type { TestType } from '../lib/types';

// Jednostavne animirane ilustracije pravilnog izvođenja testova (SVG + CSS animacije).

function Tapping() {
  return (
    <svg viewBox="0 0 260 150" className="h-full w-full" aria-hidden>
      <rect x="10" y="20" width="240" height="110" rx="16" fill="#f1f5f9" stroke="#cbd5e1" />
      <circle cx="70" cy="75" r="26" fill="#e0f2fe" stroke="#0284c7" strokeWidth="2.5" />
      <circle cx="190" cy="75" r="26" fill="#ccfbf1" stroke="#0d9488" strokeWidth="2.5" />
      <circle cx="70" cy="75" r="26" fill="none" stroke="#0284c7" style={{ animation: 'ring 1.2s ease-out infinite' }} />
      <circle cx="190" cy="75" r="26" fill="none" stroke="#0d9488" style={{ animation: 'ring 1.2s ease-out 0.6s infinite' }} />
      <g style={{ animation: 'tap-left 1.2s ease-in-out infinite' }}>
        <path d="M62 40 q8 -4 16 0 v38 q0 8 -8 8 q-8 0 -8 -8z" fill="#fde7d7" stroke="#d6a284" strokeWidth="2" transform="translate(0,-14)" />
      </g>
    </svg>
  );
}

function FingerTap() {
  return (
    <svg viewBox="0 0 260 170" className="h-full w-full" aria-hidden>
      <rect x="10" y="10" width="240" height="150" rx="16" fill="#0f172a" />
      <g stroke="#5eead4" strokeWidth="5" strokeLinecap="round" fill="none">
        <path d="M130 150 L130 110" />
        <path d="M130 110 L150 80" />
        <path d="M130 110 L160 100" />
        <path d="M130 110 L156 112" />
      </g>
      <g style={{ transformOrigin: '130px 110px', animation: 'pinch 0.7s ease-in-out infinite' }}>
        <path d="M130 110 L115 70 L108 40" stroke="#38bdf8" strokeWidth="6" strokeLinecap="round" fill="none" />
        <circle cx="108" cy="40" r="6" fill="#f0f9ff" />
      </g>
      <g style={{ transformOrigin: '118px 120px', animation: 'pinch-thumb 0.7s ease-in-out infinite' }}>
        <path d="M130 120 L95 100 L78 88" stroke="#38bdf8" strokeWidth="6" strokeLinecap="round" fill="none" />
        <circle cx="78" cy="88" r="6" fill="#f0f9ff" />
      </g>
      <text x="22" y="30" fill="#94a3b8" fontSize="11">palac ↔ kažiprst</text>
    </svg>
  );
}

function Spiral() {
  const pts: string[] = [];
  for (let i = 0; i <= 300; i++) {
    const th = (i / 300) * Math.PI * 6;
    const r = 4 + (62 / (Math.PI * 6)) * th;
    pts.push(`${130 + r * Math.cos(th)},${80 + r * Math.sin(th)}`);
  }
  const d = `M${pts.join(' L')}`;
  return (
    <svg viewBox="0 0 260 160" className="h-full w-full" aria-hidden>
      <rect x="10" y="5" width="240" height="150" rx="16" fill="#f8fafc" stroke="#cbd5e1" />
      <path d={d} fill="none" stroke="#cbd5e1" strokeWidth="6" strokeLinecap="round" />
      <path d={d} fill="none" stroke="#4f46e5" strokeWidth="2.5" strokeDasharray="1000" style={{ animation: 'draw-spiral 4s linear infinite' }} />
      <circle cx="134" cy="80" r="4" fill="#16a34a" />
    </svg>
  );
}

function HandOpen() {
  const fingers = [
    { x: 100, h: 46 },
    { x: 118, h: 58 },
    { x: 136, h: 54 },
    { x: 154, h: 44 },
  ];
  return (
    <svg viewBox="0 0 260 170" className="h-full w-full" aria-hidden>
      <rect x="10" y="10" width="240" height="150" rx="16" fill="#0f172a" />
      <rect x="92" y="96" width="76" height="52" rx="18" fill="#164e63" stroke="#22d3ee" strokeWidth="2.5" />
      {fingers.map((f, i) => (
        <g key={i} style={{ transformOrigin: `${f.x + 7}px 100px`, animation: 'curl 1.1s ease-in-out infinite' }}>
          <rect x={f.x} y={100 - f.h} width="14" height={f.h + 6} rx="7" fill="#155e75" stroke="#22d3ee" strokeWidth="2.5" />
        </g>
      ))}
      <g style={{ transformOrigin: '92px 125px', animation: 'pinch-thumb 1.1s ease-in-out infinite' }}>
        <rect x="62" y="112" width="36" height="14" rx="7" fill="#155e75" stroke="#22d3ee" strokeWidth="2.5" />
      </g>
    </svg>
  );
}

function Stability() {
  return (
    <svg viewBox="0 0 260 170" className="h-full w-full" aria-hidden>
      <rect x="10" y="10" width="240" height="150" rx="16" fill="#f8fafc" stroke="#cbd5e1" />
      <rect x="20" y="132" width="220" height="10" rx="3" fill="#cbd5e1" />
      <path d="M40 130 L150 130 L170 118" stroke="#d6a284" strokeWidth="16" strokeLinecap="round" fill="none" />
      <g style={{ animation: 'steady 0.25s linear infinite' }}>
        <rect x="160" y="50" width="34" height="70" rx="14" fill="#fde7d7" stroke="#d6a284" strokeWidth="2" />
        <circle cx="177" cy="85" r="26" fill="none" stroke="#2563eb" strokeDasharray="4 4" className="animate-pulse-soft" />
      </g>
      <text x="22" y="30" fill="#64748b" fontSize="11">podlaktica oslonjena · šaka mirna 15 s</text>
    </svg>
  );
}

export default function Illustration({ type }: { type: TestType }) {
  switch (type) {
    case 'tapping':
      return <Tapping />;
    case 'fingerTap':
      return <FingerTap />;
    case 'spiral':
      return <Spiral />;
    case 'handOpen':
      return <HandOpen />;
    case 'stability':
      return <Stability />;
  }
}

export function TestIcon({ type, className = 'h-6 w-6' }: { type: TestType; className?: string }) {
  const common = { className, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true };
  switch (type) {
    case 'tapping':
      return (
        <svg {...common}>
          <circle cx="7" cy="12" r="4" />
          <circle cx="17" cy="12" r="4" />
        </svg>
      );
    case 'fingerTap':
      return (
        <svg {...common}>
          <path d="M8 20v-6l-3-5M8 14l4-9M8 14l7-3" />
          <circle cx="12" cy="5" r="1" />
          <circle cx="5" cy="9" r="1" />
        </svg>
      );
    case 'spiral':
      return (
        <svg {...common}>
          <path d="M12 12c0-1 1-1.5 1.8-1 1.3.8 1 3-.6 3.6-2.2.9-4.4-1-4.2-3.4.3-3.2 3.7-4.8 6.5-3.6 3.6 1.6 4.3 6.2 2 9.2-2.8 3.6-8.5 3.5-11.2-.2" />
        </svg>
      );
    case 'handOpen':
      return (
        <svg {...common}>
          <path d="M7 11V5.5a1.5 1.5 0 013 0V10m0-5.5V4a1.5 1.5 0 013 0v6m0-4.5a1.5 1.5 0 013 0V11m0-3a1.5 1.5 0 013 0v5c0 4-3 7-7 7s-6-2-7.5-5L4 12a1.5 1.5 0 012.6-1.4L8 13" />
        </svg>
      );
    case 'stability':
      return (
        <svg {...common}>
          <path d="M3 12h3l2-5 3 10 2-6 2 3h6" />
        </svg>
      );
  }
}
