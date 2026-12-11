import { Link } from 'react-router-dom';
import { TEST_TYPES } from '../lib/types';
import { TESTS } from '../lib/metrics';
import { TestIcon } from '../components/Illustrations';

export function TestCards({ extra }: { extra?: (t: (typeof TEST_TYPES)[number]) => React.ReactNode }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
      {TEST_TYPES.map((t, i) => {
        const info = TESTS[t];
        return (
          <div key={t} className="card group flex flex-col p-5 transition hover:-translate-y-0.5 hover:shadow-lg">
            <div className="flex items-center justify-between">
              <span className="grid h-11 w-11 place-items-center rounded-xl text-white shadow-sm" style={{ background: info.accent }}>
                <TestIcon type={t} />
              </span>
              <span className="text-xs font-semibold text-slate-400">Test {i + 1}</span>
            </div>
            <h3 className="mt-4 font-semibold text-slate-900">{info.title}</h3>
            <p className="text-xs font-medium text-slate-400">{info.short}</p>
            <p className="mt-2 flex-1 text-sm text-slate-600">{info.description}</p>
            <div className="mt-3 flex flex-wrap gap-1.5">
              <span className="chip bg-slate-100 text-slate-600">{info.durationLabel}</span>
              <span className={`chip ${info.usesCamera ? 'bg-teal-50 text-teal-700' : 'bg-sky-50 text-sky-700'}`}>{info.usesCamera ? 'Kamera + AI' : 'Ekran na dodir'}</span>
            </div>
            {extra?.(t)}
            <Link to={`/test/${t}`} className="btn-secondary mt-4 w-full group-hover:border-sky-300">
              Pokreni test
            </Link>
          </div>
        );
      })}
    </div>
  );
}

export default function TestsPage() {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Testovi motoričkih funkcija</h1>
          <p className="mt-1 max-w-2xl text-slate-600">
            Pet testova koristi ekran osjetljiv na dodir i kameru sa AI modelom za praćenje šake. Svaki test se izvodi zasebno za lijevu i desnu ruku.
          </p>
        </div>
        <Link to="/session" className="btn-primary">
          Pokreni kompletnu sesiju
        </Link>
      </div>
      <TestCards />
    </div>
  );
}
