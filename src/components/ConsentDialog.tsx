import { setConsent, useConsent } from '../lib/storage/settings';

export default function ConsentDialog() {
  const consent = useConsent();
  if (consent !== null) return null;
  return (
    <div className="no-print fixed inset-0 z-50 grid place-items-center bg-slate-900/40 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-labelledby="consent-title">
      <div className="card w-full max-w-lg animate-fade-up p-6">
        <h2 id="consent-title" className="text-lg font-semibold text-slate-900">
          Dobro došli u ParkinsonScreen
        </h2>
        <div className="mt-3 space-y-3 text-sm text-slate-600">
          <p>
            Ovo je <strong>edukativni i istraživački prototip</strong> koji mjeri karakteristike pokreta pomoću kamere i ekrana
            osjetljivog na dodir. <strong>Nije medicinski dijagnostički sistem.</strong>
          </p>
          <ul className="list-disc space-y-1 pl-5">
            <li>Snimak kamere obrađuje se isključivo lokalno na vašem uređaju i nikada se ne snima niti šalje.</li>
            <li>Ništa se ne šalje na eksterni server.</li>
            <li>Uz vašu saglasnost, lokalno (u browseru) se čuvaju samo numerički rezultati i vremenske serije, radi poređenja kroz vrijeme.</li>
            <li>Istoriju možete u svakom trenutku potpuno izbrisati u odjeljku „Privatnost".</li>
          </ul>
        </div>
        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button className="btn-secondary" onClick={() => setConsent('denied')}>
            Ne čuvaj rezultate
          </button>
          <button className="btn-primary" onClick={() => setConsent('granted')}>
            Saglasan/na sam – čuvaj lokalno
          </button>
        </div>
      </div>
    </div>
  );
}
