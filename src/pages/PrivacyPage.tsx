import { useState } from 'react';
import { Card } from '../components/ui';
import { setConsent, useConsent } from '../lib/storage/settings';
import { clearAll } from '../lib/storage/db';
import { exportJson } from '../lib/storage/export';
import { useResults } from '../hooks/useResults';

export default function PrivacyPage() {
  const consent = useConsent();
  const { results } = useResults();
  const [confirming, setConfirming] = useState(false);
  const [done, setDone] = useState(false);

  const wipe = async () => {
    await clearAll();
    setConfirming(false);
    setDone(true);
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Privatnost i podaci</h1>
        <p className="mt-1 text-slate-600">ParkinsonScreen sve obrađuje lokalno, u vašem browseru.</p>
      </div>

      <Card title="Kako se postupa sa podacima">
        <ul className="list-disc space-y-1.5 pl-5 text-sm text-slate-700">
          <li>Snimak kamere se obrađuje u realnom vremenu na uređaju (MediaPipe u browseru) i <strong>nikada se ne snima niti šalje</strong>.</li>
          <li>Ne postoji server niti korisnički nalog – nijedan rezultat ne napušta vaš uređaj.</li>
          <li>Čuvaju se samo numerički rezultati i vremenske serije (IndexedDB), i to samo uz vašu saglasnost.</li>
          <li>Izvoz u JSON/CSV pokrećete isključivo vi.</li>
        </ul>
      </Card>

      <Card title="Saglasnost za čuvanje rezultata">
        <p className="text-sm text-slate-700">
          Trenutni status:{' '}
          <strong className={consent === 'granted' ? 'text-emerald-700' : 'text-slate-900'}>
            {consent === 'granted' ? 'rezultati se čuvaju lokalno' : consent === 'denied' ? 'rezultati se ne čuvaju' : 'nije odabrano'}
          </strong>
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <button className={consent === 'granted' ? 'btn-primary' : 'btn-secondary'} onClick={() => setConsent('granted')}>Dozvoli čuvanje</button>
          <button className={consent === 'denied' ? 'btn-primary' : 'btn-secondary'} onClick={() => setConsent('denied')}>Ne čuvaj rezultate</button>
        </div>
      </Card>

      <Card title="Brisanje istorije" subtitle={`Trenutno sačuvano: ${results.length} rezultata`}>
        {done && <p className="mb-3 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">Istorija je u potpunosti obrisana.</p>}
        {!confirming ? (
          <div className="flex flex-wrap gap-2">
            <button className="btn-ghost" disabled={!results.length} onClick={() => exportJson(results)}>⤓ Prvo izvezi (JSON)</button>
            <button className="btn-danger" disabled={!results.length} onClick={() => { setDone(false); setConfirming(true); }}>Obriši svu istoriju</button>
          </div>
        ) : (
          <div className="rounded-xl border border-rose-200 bg-rose-50 p-4">
            <p className="text-sm text-rose-900">Da li ste sigurni? Svih {results.length} rezultata biće trajno obrisano i ovo se ne može poništiti.</p>
            <div className="mt-3 flex gap-2">
              <button className="btn-danger" onClick={wipe}>Da, obriši sve</button>
              <button className="btn-secondary" onClick={() => setConfirming(false)}>Odustani</button>
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}
