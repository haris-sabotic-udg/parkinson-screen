import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { Marker, TapRecord, TimePoint } from '../../lib/types';

const axis = { fontSize: 11, fill: '#64748b' };
const grid = <CartesianGrid stroke="#e2e8f0" strokeDasharray="3 3" />;
const tooltipStyle = { borderRadius: 12, border: '1px solid #e2e8f0', fontSize: 12 };
const fmt = (v: unknown, d = 2) => (typeof v === 'number' ? v.toFixed(d) : String(v));

/** Vremenska serija: originalni signal, filtrirani signal i označeni događaji. */
export function SignalChart({
  data,
  markers = [],
  label,
  color = '#0d9488',
  height = 260,
  showRaw = true,
}: {
  data: TimePoint[];
  markers?: Marker[];
  label: string;
  color?: string;
  height?: number;
  showRaw?: boolean;
}) {
  const hasF = data.some((d) => d.f !== undefined);
  const thin = data.length > 1200 ? data.filter((_, i) => i % Math.ceil(data.length / 1200) === 0) : data;
  return (
    <div style={{ height }} role="img" aria-label={label}>
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={thin} margin={{ top: 10, right: 12, bottom: 4, left: -8 }}>
          {grid}
          <XAxis dataKey="t" type="number" domain={['dataMin', 'dataMax']} tick={axis} tickFormatter={(v) => `${Number(v).toFixed(0)}s`} />
          <YAxis tick={axis} width={48} tickFormatter={(v) => fmt(v, 1)} />
          <Tooltip contentStyle={tooltipStyle} labelFormatter={(v) => `t = ${fmt(v)} s`} formatter={(v, n) => [fmt(v, 3), n === 'f' ? 'Filtrirano' : 'Original']} />
          {showRaw && <Line dataKey="v" stroke={hasF ? '#cbd5e1' : color} strokeWidth={hasF ? 1.2 : 2} dot={false} isAnimationActive={false} name="v" />}
          {hasF && <Line dataKey="f" stroke={color} strokeWidth={2.2} dot={false} isAnimationActive={false} name="f" />}
          {markers
            .filter((m) => m.kind === 'peak' || m.kind === 'pause')
            .map((m, i) => (
              <ReferenceLine
                key={i}
                x={m.t}
                stroke={m.kind === 'pause' ? '#f43f5e' : '#94a3b8'}
                strokeDasharray={m.kind === 'pause' ? '4 2' : '2 4'}
                label={m.kind === 'peak' ? { value: m.label, position: 'top', fontSize: 10, fill: '#64748b' } : { value: '⏸', position: 'insideTop', fontSize: 11, fill: '#f43f5e' }}
              />
            ))}
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Brzina dodirivanja kroz vrijeme (dodira po sekundi + trenutna brzina). */
export function TapRateChart({ binned, instant, height = 260 }: { binned: TimePoint[]; instant: TimePoint[]; height?: number }) {
  const data = [...binned.map((b) => ({ t: b.t, bin: b.v })), ...instant.map((p) => ({ t: p.t, inst: p.v }))].sort((a, b) => a.t - b.t);
  return (
    <div style={{ height }} role="img" aria-label="Brzina dodirivanja tokom vremena">
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={data} margin={{ top: 10, right: 12, bottom: 4, left: -8 }}>
          {grid}
          <XAxis dataKey="t" type="number" domain={[0, 'dataMax']} tick={axis} tickFormatter={(v) => `${Number(v).toFixed(0)}s`} />
          <YAxis tick={axis} width={40} />
          <Tooltip contentStyle={tooltipStyle} labelFormatter={(v) => `t = ${fmt(v, 1)} s`} formatter={(v, n) => [fmt(v, 2), n === 'bin' ? 'Dodira u sekundi' : 'Trenutna brzina (/s)']} />
          <Legend formatter={(v) => (v === 'bin' ? 'Dodira u sekundi' : 'Trenutna brzina')} wrapperStyle={{ fontSize: 12 }} />
          <Bar dataKey="bin" fill="#bae6fd" barSize={22} isAnimationActive={false} />
          <Line dataKey="inst" stroke="#0369a1" strokeWidth={2} dot={{ r: 2 }} connectNulls isAnimationActive={false} />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Koordinate dodira u odnosu na ciljna polja. */
export function TapScatter({ taps, targets, area }: { taps: TapRecord[]; targets: { x: number; y: number; r: number }[]; area: { w: number; h: number } }) {
  return (
    <svg viewBox={`0 0 ${area.w} ${area.h}`} className="h-auto w-full rounded-xl border border-slate-200 bg-slate-50" role="img" aria-label="Koordinate dodira">
      {targets.map((c, i) => (
        <circle key={i} cx={c.x} cy={c.y} r={c.r} fill={i === 0 ? '#e0f2fe' : '#ccfbf1'} stroke={i === 0 ? '#0284c7' : '#0d9488'} strokeWidth={3} />
      ))}
      {taps.map((t, i) => (
        <circle key={i} cx={t.x} cy={t.y} r={Math.max(4, area.w / 120)} fill={t.correct ? '#0f766e' : '#e11d48'} fillOpacity={0.7} />
      ))}
    </svg>
  );
}

export function AmplitudeBars({ amplitudes, color = '#0891b2', height = 200 }: { amplitudes: number[]; color?: string; height?: number }) {
  const data = amplitudes.map((a, i) => ({ rep: i + 1, a }));
  return (
    <div style={{ height }} role="img" aria-label="Amplituda po ponavljanju">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 10, right: 12, bottom: 4, left: -8 }}>
          {grid}
          <XAxis dataKey="rep" tick={axis} />
          <YAxis tick={axis} width={40} tickFormatter={(v) => fmt(v, 1)} />
          <Tooltip contentStyle={tooltipStyle} labelFormatter={(v) => `Ponavljanje ${v}`} formatter={(v) => [fmt(v, 3), 'Amplituda']} />
          <Bar dataKey="a" fill={color} radius={[6, 6, 0, 0]} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function SpectrumChart({ spectrum, dominant, height = 220 }: { spectrum: { f: number; p: number }[]; dominant?: number | null; height?: number }) {
  return (
    <div style={{ height }} role="img" aria-label="Spektar snage oscilacija">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={spectrum} margin={{ top: 10, right: 12, bottom: 4, left: -8 }}>
          {grid}
          <XAxis dataKey="f" type="number" domain={[0, 'dataMax']} tick={axis} tickFormatter={(v) => `${Number(v).toFixed(0)} Hz`} />
          <YAxis tick={axis} width={48} tickFormatter={(v) => Number(v).toExponential(0)} />
          <Tooltip contentStyle={tooltipStyle} labelFormatter={(v) => `${fmt(v, 2)} Hz`} formatter={(v) => [Number(v).toExponential(2), 'Snaga']} />
          <ReferenceLine x={2} stroke="#cbd5e1" />
          <ReferenceLine x={12} stroke="#cbd5e1" />
          <Area dataKey="p" stroke="#2563eb" fill="#bfdbfe" isAnimationActive={false} />
          {dominant != null && <ReferenceLine x={dominant} stroke="#e11d48" strokeWidth={2} label={{ value: `${dominant.toFixed(1)} Hz`, fill: '#e11d48', fontSize: 11, position: 'top' }} />}
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export interface TrendRow {
  t: number;
  left?: number | null;
  right?: number | null;
}

/** Promjena ključne metrike kroz vrijeme (lijeva i desna ruka). */
export function TrendChart({ data, unit, height = 260 }: { data: TrendRow[]; unit?: string; height?: number }) {
  return (
    <div style={{ height }} role="img" aria-label="Promjena rezultata kroz vrijeme">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 10, right: 16, bottom: 4, left: -8 }}>
          {grid}
          <XAxis dataKey="t" type="number" scale="time" domain={['dataMin', 'dataMax']} tick={axis} tickFormatter={(v) => new Date(v).toLocaleDateString('bs-BA', { day: 'numeric', month: 'numeric' })} />
          <YAxis tick={axis} width={48} tickFormatter={(v) => fmt(v, 1)} />
          <Tooltip
            contentStyle={tooltipStyle}
            labelFormatter={(v) => new Date(Number(v)).toLocaleString('bs-BA')}
            formatter={(v, n) => [`${fmt(v, 2)}${unit ? ' ' + unit : ''}`, n === 'left' ? 'Lijeva' : 'Desna']}
          />
          <Legend formatter={(v) => (v === 'left' ? 'Lijeva ruka' : 'Desna ruka')} wrapperStyle={{ fontSize: 12 }} />
          <Line dataKey="left" stroke="#6366f1" strokeWidth={2.2} dot={{ r: 3 }} connectNulls isAnimationActive={false} />
          <Line dataKey="right" stroke="#0d9488" strokeWidth={2.2} dot={{ r: 3 }} connectNulls isAnimationActive={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Poređenje više serija (demo scenariji). */
export function MultiSeriesChart({
  series,
  height = 280,
  yLabel,
}: {
  series: { name: string; color: string; data: { t: number; v: number }[] }[];
  height?: number;
  yLabel?: string;
}) {
  return (
    <div style={{ height }} role="img" aria-label={yLabel ?? 'Poređenje scenarija'}>
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart margin={{ top: 10, right: 12, bottom: 4, left: -8 }}>
          {grid}
          <XAxis dataKey="t" type="number" domain={['dataMin', 'dataMax']} tick={axis} tickFormatter={(v) => `${Number(v).toFixed(0)}s`} allowDuplicatedCategory={false} />
          <YAxis tick={axis} width={48} tickFormatter={(v) => fmt(v, 1)} />
          <Tooltip contentStyle={tooltipStyle} labelFormatter={(v) => `t = ${fmt(v)} s`} formatter={(v) => fmt(v, 3)} />
          <Legend wrapperStyle={{ fontSize: 12 }} />
          {series.map((s) => (
            <Line key={s.name} data={s.data} dataKey="v" name={s.name} stroke={s.color} strokeWidth={1.8} dot={false} isAnimationActive={false} />
          ))}
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}

export function GroupedBars({
  data,
  keys,
  height = 260,
  unit,
}: {
  data: Record<string, string | number | null>[];
  keys: { key: string; label: string; color: string }[];
  height?: number;
  unit?: string;
}) {
  return (
    <div style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 10, right: 12, bottom: 4, left: -8 }}>
          {grid}
          <XAxis dataKey="name" tick={{ ...axis, fontSize: 10 }} interval={0} />
          <YAxis tick={axis} width={48} tickFormatter={(v) => fmt(v, 1)} />
          <Tooltip contentStyle={tooltipStyle} formatter={(v, n) => [`${fmt(v, 2)}${unit ? ' ' + unit : ''}`, keys.find((k) => k.key === n)?.label ?? n]} />
          <Legend formatter={(v) => keys.find((k) => k.key === v)?.label ?? v} wrapperStyle={{ fontSize: 12 }} />
          {keys.map((k) => (
            <Bar key={k.key} dataKey={k.key} fill={k.color} radius={[5, 5, 0, 0]} isAnimationActive={false} />
          ))}
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
