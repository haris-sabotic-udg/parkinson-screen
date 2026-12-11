import type { ReactNode } from 'react';
import type { MetricDef } from '../lib/metrics';
import { formatMetric } from '../lib/metrics';

export function Card({ children, className = '', title, action, subtitle }: { children: ReactNode; className?: string; title?: ReactNode; subtitle?: ReactNode; action?: ReactNode }) {
  return (
    <section className={`card p-5 sm:p-6 ${className}`}>
      {(title || action) && (
        <header className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div>
            {title && <h2 className="text-base font-semibold text-slate-900">{title}</h2>}
            {subtitle && <p className="mt-0.5 text-sm text-slate-500">{subtitle}</p>}
          </div>
          {action}
        </header>
      )}
      {children}
    </section>
  );
}

export function StatCard({ label, value, unit, hint, accent = 'text-slate-900', trend }: { label: string; value: string; unit?: string; hint?: string; accent?: string; trend?: ReactNode }) {
  return (
    <div className="card p-4 sm:p-5" title={hint}>
      <div className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</div>
      <div className="mt-2 flex items-baseline gap-1.5">
        <span className={`big-number ${accent}`}>{value}</span>
        {unit && <span className="text-sm font-medium text-slate-500">{unit}</span>}
      </div>
      {trend && <div className="mt-1.5 text-xs">{trend}</div>}
    </div>
  );
}

export function MetricStat({ def, value, trend }: { def: MetricDef; value: number | null | undefined; trend?: ReactNode }) {
  return <StatCard label={def.label} value={formatMetric(value, def)} unit={def.unit} hint={def.help} trend={trend} />;
}

export function SyntheticBadge({ className = '' }: { className?: string }) {
  return (
    <span className={`chip bg-amber-100 text-amber-800 ring-1 ring-amber-300 ${className}`} title="Simulirani podaci – ne potiču od stvarnog mjerenja">
      ⚗ Sintetički podaci
    </span>
  );
}

export function HandBadge({ hand }: { hand: 'left' | 'right' }) {
  return hand === 'left' ? (
    <span className="chip bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200">L · Lijeva</span>
  ) : (
    <span className="chip bg-teal-50 text-teal-700 ring-1 ring-teal-200">D · Desna</span>
  );
}

export function ProgressBar({ value, className = '', label }: { value: number; className?: string; label?: string }) {
  const v = Math.max(0, Math.min(1, value));
  return (
    <div className={className} role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(v * 100)} aria-label={label ?? 'Napredak'}>
      <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200">
        <div className="h-full rounded-full bg-linear-to-r from-sky-500 to-teal-500 transition-[width] duration-150" style={{ width: `${v * 100}%` }} />
      </div>
    </div>
  );
}

export function Disclaimer({ compact = false }: { compact?: boolean }) {
  return (
    <div className={`rounded-xl border border-sky-200 bg-sky-50/70 text-sky-900 ${compact ? 'p-3 text-xs' : 'p-4 text-sm'}`}>
      <strong className="font-semibold">Napomena:</strong> ParkinsonScreen je edukativni i istraživački prototip, a ne medicinski
      dijagnostički sistem. Rezultati opisuju izmjerene karakteristike pokreta i ne predstavljaju dijagnozu niti procjenu
      vjerovatnoće bolesti. Za zdravstvene nedoumice obratite se ljekaru.
    </div>
  );
}

export function EmptyState({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white/60 px-6 py-10 text-center">
      <div className="mb-3 grid h-12 w-12 place-items-center rounded-full bg-sky-100 text-2xl">📈</div>
      <h3 className="font-semibold text-slate-800">{title}</h3>
      {children && <div className="mt-1 max-w-md text-sm text-slate-500">{children}</div>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

/** Neutralni prikaz promjene u odnosu na prethodno mjerenje (bez vrednovanja "dobro/loše"). */
export function Delta({ current, previous, def }: { current: number | null | undefined; previous: number | null | undefined; def?: MetricDef }) {
  if (current == null || previous == null || !Number.isFinite(current) || !Number.isFinite(previous) || previous === 0) return null;
  const ch = ((current - previous) / Math.abs(previous)) * 100;
  const same = Math.abs(ch) < 5;
  return (
    <span className={same ? 'text-slate-500' : 'text-sky-700'} title={`Prethodno: ${formatMetric(previous, def)}`}>
      {same ? '≈ kao prethodno' : `${ch > 0 ? '▲' : '▼'} ${Math.abs(ch).toFixed(0)} % u odnosu na prethodno`}
    </span>
  );
}
