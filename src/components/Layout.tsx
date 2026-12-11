import { useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import ConsentDialog from './ConsentDialog';

const NAV = [
  { to: '/', label: 'Dashboard', end: true },
  { to: '/tests', label: 'Testovi' },
  { to: '/session', label: 'Kompletna sesija' },
  { to: '/history', label: 'Istorija' },
  { to: '/demo', label: 'Demo režim' },
  { to: '/privacy', label: 'Privatnost' },
];

export function Logo() {
  return (
    <span className="flex items-center gap-2.5">
      <img src="/favicon.svg" alt="" className="h-9 w-9" />
      <span className="leading-tight">
        <span className="block text-[15px] font-bold tracking-tight text-slate-900">ParkinsonScreen</span>
        <span className="block text-[11px] font-medium text-slate-500">AI analiza motoričkih funkcija</span>
      </span>
    </span>
  );
}

export default function Layout() {
  const [open, setOpen] = useState(false);
  const loc = useLocation();
  const immersive = loc.pathname.startsWith('/test/') || loc.pathname === '/session';

  const link = ({ isActive }: { isActive: boolean }) =>
    `rounded-lg px-3 py-2 text-sm font-medium transition ${isActive ? 'bg-sky-50 text-sky-800' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'}`;

  return (
    <div className="flex min-h-dvh flex-col">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-white focus:px-3 focus:py-2">
        Preskoči na sadržaj
      </a>
      <header className="no-print sticky top-0 z-30 border-b border-slate-200/70 bg-white/85 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
          <NavLink to="/" aria-label="ParkinsonScreen početna">
            <Logo />
          </NavLink>
          <nav className="hidden items-center gap-1 lg:flex" aria-label="Glavna navigacija">
            {NAV.map((n) => (
              <NavLink key={n.to} to={n.to} end={n.end} className={link}>
                {n.label}
              </NavLink>
            ))}
          </nav>
          <button className="btn-ghost lg:hidden" aria-expanded={open} aria-controls="mobile-nav" onClick={() => setOpen((o) => !o)}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
              {open ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
            </svg>
            <span className="sr-only">Meni</span>
          </button>
        </div>
        {open && (
          <nav id="mobile-nav" className="border-t border-slate-100 bg-white px-4 py-3 lg:hidden" aria-label="Mobilna navigacija">
            <div className="grid gap-1">
              {NAV.map((n) => (
                <NavLink key={n.to} to={n.to} end={n.end} className={link} onClick={() => setOpen(false)}>
                  {n.label}
                </NavLink>
              ))}
            </div>
          </nav>
        )}
      </header>

      <main id="main" className={`mx-auto w-full max-w-7xl flex-1 px-4 sm:px-6 ${immersive ? 'py-4 sm:py-6' : 'py-6 sm:py-10'}`}>
        <Outlet />
      </main>

      <footer className="no-print border-t border-slate-200/70 bg-white/60">
        <div className="mx-auto flex max-w-7xl flex-col gap-2 px-4 py-5 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <span>ParkinsonScreen · edukativni i istraživački prototip – nije medicinski uređaj niti dijagnostički sistem.</span>
          <span>Sva obrada se odvija lokalno na vašem uređaju.</span>
        </div>
      </footer>
      <ConsentDialog />
    </div>
  );
}
