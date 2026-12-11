# ParkinsonScreen – AI sistem za digitalnu analizu motoričkih funkcija

Web aplikacija (PWA) koja pomoću kamere, ekrana osjetljivog na dodir i modela za praćenje šake (MediaPipe Hand Landmarker) mjeri karakteristike pokreta inspirisane motoričkim simptomima Parkinsonove bolesti: brzinu, amplitudu, ritam, koordinaciju i stabilnost.

> **Edukativni i istraživački prototip – nije medicinski dijagnostički sistem.** Aplikacija ne prikazuje vjerovatnoću bolesti niti kategorije „zdrav / obolio“.

## Pokretanje

Potrebno: Node.js 20+.

```bash
npm install          # instalira pakete i kopira MediaPipe WASM u public/mediapipe/wasm
npm run dev          # razvojni server (http://localhost:5173)
npm test             # unit testovi algoritama (Vitest, sintetički podaci)
npm run build        # produkcijski build u dist/ (+ service worker za PWA)
npm run preview      # pregled produkcijskog builda
npm run fetch-model  # opciono: lokalna kopija modela (inače se učitava sa Google CDN-a)
```

Kamera u browseru radi samo na `localhost` ili preko HTTPS-a. Za testiranje na telefonu u lokalnoj mreži koristite `npm run dev -- --host` uz HTTPS tunel (npr. `cloudflared`/`ngrok`) ili postavite `dist/` na bilo koji statički hosting sa HTTPS-om.

## Funkcionalnosti

| # | Test | Senzor | Glavne metrike |
|---|---|---|---|
| 1 | Alternating Finger Tapping | ekran na dodir | dodira/s, prosječan interval, varijabilnost ritma (CV), promjena brzine, greške, tačnost |
| 2 | AI Finger Tapping | kamera + AI | frekvencija, amplituda, promjena amplitude, nepravilnost ritma, zastoji, brzina otvaranja/zatvaranja |
| 3 | Spiral Drawing | ekran / olovka | prosječno i maks. odstupanje od spirale, varijabilnost brzine, glatkoća (SPARC), prekidi, pritisak |
| 4 | Hand Opening and Closing | kamera + AI | isto kao test 2, na indeksu otvorenosti šake |
| 5 | Hand Stability | kamera + AI | prosječno pomjeranje, varijabilnost položaja, RMS i raspon oscilacija, dominantna frekvencija (FFT) |

Svaki test se izvodi posebno za lijevu i desnu ruku i ima: uputstvo sa animacijom, odbrojavanje od 3 s, indikator napretka, provjeru kvaliteta podataka i opciju ponavljanja.

Ostalo:
- **Dashboard** – pregled testova, posljednji rezultati, trend ključne metrike kroz vrijeme, poređenje L/D, pregled po domenima (brzina, koordinacija, stabilnost, amplituda), istorija.
- **Kompletna sesija** – svih 5 testova redom, za obje ruke.
- **Izvještaj** za svaki test (metrike, grafikoni, automatska objašnjenja, kvalitet, L/D, poređenje sa prethodnim) i **izvještaj za štampu** (`/report`).
- **Izvoz** u JSON i CSV (svi rezultati ili vremenska serija jednog testa).
- **Demo režim** – 5 simuliranih scenarija, poređenje grafikonima i tabelom, učitavanje sintetičke istorije. Sintetički podaci su svuda označeni.
- **Privatnost** – saglasnost za čuvanje i potpuno brisanje istorije.

## Arhitektura

```
src/
├── lib/
│   ├── signal/      # čista matematika: filteri, resampling, FFT, peak/histereza, SPARC
│   ├── analysis/    # analiza svakog testa + provjera kvaliteta (quality.ts)
│   ├── hand/        # MediaPipe tracker i geometrija 21 tačke šake
│   ├── ml/          # Isolation Forest
│   ├── storage/     # IndexedDB, saglasnost, izvoz JSON/CSV
│   ├── insights.ts  # automatska objašnjenja iz izmjerenih vrijednosti
│   ├── metrics.ts   # definicije metrika (naziv, jedinica, opis) i testova
│   ├── synthetic.ts # generatori sintetičkih podataka i demo scenariji
│   └── demoData.ts  # sintetički rezultati i demo istorija
├── workers/         # Web Worker za analizu (rezerva: glavna nit)
├── components/      # UI, testovi (Tapping/Spiral/Camera), grafikoni (Recharts, Canvas)
└── pages/           # Dashboard, Testovi, Sesija, Rezultat, Istorija, Demo, Izvještaj, Privatnost
```

Stack: React 19 + TypeScript, Vite, Tailwind CSS 4, Recharts, MediaPipe Tasks Vision, Canvas API, IndexedDB, Web Workers, vite-plugin-pwa, Vitest.

### Tok obrade (kamera)

1. Frejm sa kamere (`requestAnimationFrame` petlja nad `<video>` elementom).
2. MediaPipe Hand Landmarker (GPU, rezerva CPU) → 21 tačka šake + oznaka lijeva/desna.
3. **Normalizacija**: veličina šake = rastojanje zglob → MCP srednjeg prsta. Rastojanje palac–kažiprst (test 2), indeks otvorenosti (test 4) i položaj (test 5) dijele se ovom veličinom, pa udaljenost od kamere ne utiče značajno na rezultat.
4. Vremenska serija sa stvarnim vremenskim oznakama; mjeri se **stvarna brzina uzorkovanja**.
5. **Ravnomjerno uzorkovanje** linearnom interpolacijom (30 Hz), praznine > 300 ms se označavaju.
6. **Filtriranje**: Savitzky–Golay (prozor 7, polinom 2); originalne vrijednosti se čuvaju uz filtrirane.
7. **Detekcija ponavljanja**: pragovi sa histerezom (30 % / 65 % lokalnog raspona) – otporno na šum oko praga.
8. Ekstrakcija karakteristika → metrike.
9. Provjera kvaliteta, objašnjenja, vizualizacija i (uz saglasnost) čuvanje.

## Algoritmi

| Algoritam | Gdje | Opis |
|---|---|---|
| Savitzky–Golay filter | `signal/filters.ts` | glađenje koje čuva oblik vrhova (bolje od moving average za amplitudu) |
| Moving average, detrend, high-pass | `signal/filters.ts` | uklanjanje sporog drifta kod testa stabilnosti |
| Histereza | `signal/peaks.ts` | brojanje ciklusa: ciklus se broji tek kada signal pređe gornji pa donji prag |
| Peak detection sa istaknutošću | `signal/peaks.ts` | pomoćna detekcija vrhova |
| FFT (radix-2) + Hann prozor | `signal/fft.ts` | spektar snage, dominantna frekvencija 2–12 Hz sa paraboličnom interpolacijom |
| SPARC | `signal/smoothness.ts` | glatkoća putanje spirale (spectral arc length profila brzine) |
| Linearna regresija | `signal/math.ts` | trend amplitude (dekrement) |
| Isolation Forest | `ml/isolationForest.ts` | detekcija neuobičajene promjene u odnosu na prethodna mjerenja istog korisnika (≥ 8 prethodnih) |

Spirala: tačke se prevode u polarne koordinate; ugao se „odmotava“ i za svaku tačku se računa radijalno odstupanje od Arhimedove spirale `r = r0 + b·θ` (u % radijusa). Ispisuju se sektori sa najvećim odstupanjem.

## Objašnjenje metrika

Detaljan opis svake metrike je u `src/lib/metrics.ts` (polje `help`) i prikazuje se u aplikaciji kao tooltip. Ukratko:

- **Frekvencija / dodira u sekundi** – brzina ponavljanja pokreta.
- **Amplituda** – raspon pokreta unutar ciklusa, normalizovan veličinom šake (bezdimenzionalno).
- **Promjena amplitude** – nagib linearnog trenda amplitude kroz ponavljanja, u %. Negativno = smanjenje tokom testa.
- **Promjena brzine** – razlika brzine između početka i kraja testa, u %.
- **Nepravilnost / varijabilnost ritma** – koeficijent varijacije intervala (SD / prosjek).
- **Zastoji** – intervali duži od 1,8× medijane ili periodi bez pokreta > 350 ms.
- **Odstupanje od spirale** – prosječno/maksimalno radijalno odstupanje u % radijusa spirale.
- **SPARC** – glatkoća; vrijednosti bliže nuli znače glađi pokret.
- **Oscilacije (RMS)** – pomak šake nakon uklanjanja sporog drifta; mm su približni (pretpostavka: zglob–MCP ≈ 90 mm).
- **Dominantna frekvencija** – prikazuje se samo kada je vrh spektra jasno izražen i brzina uzorkovanja dovoljna.

Automatska objašnjenja (`insights.ts`) nastaju isključivo iz ovih vrijednosti (npr. „Brzina pokreta se smanjivala tokom testa“), bez medicinskih zaključaka.

## Kvalitet podataka

Prije prikaza rezultata provjerava se: odsustvo šake u kadru, prekidi praćenja, niska brzina uzorkovanja, nepotpun test, promjena ruke tokom testa, nedovoljno validnih podataka, previše grešaka (tapping), pretjerano pomjeranje (stabilnost). Ako kvalitet nije zadovoljavajući, rezultat se **ne čuva** i korisnik dobija poruku da ponovi test.

## Testiranje

`npm test` pokreće unit testove (`src/lib/**/*.test.ts`) nad sintetičkim signalima sa poznatim parametrima: različite brzine, amplitude, oscilacije (FFT mora pronaći zadatu frekvenciju), prekidi, šum, nedostajući frejmovi, provjera kvaliteta, Isolation Forest i demo scenariji.

Takvo testiranje potvrđuje **tehničku ispravnost algoritama, ali ne i medicinsku validnost** sistema.

## Privatnost

- Video se obrađuje lokalno u browseru i nikad se ne snima niti šalje.
- Nema servera ni registracije; rezultati (samo brojevi i vremenske serije) se čuvaju u IndexedDB samo uz saglasnost.
- Na stranici „Privatnost“ moguće je potpuno obrisati istoriju.
- Jedini mrežni zahtjev je preuzimanje AI modela sa Google CDN-a (ako nije lokalno preuzet sa `npm run fetch-model`).

## Ograničenja

- Nije dijagnostički sistem; nije klinički validiran i ne smije se koristiti za donošenje medicinskih odluka.
- Rezultati zavise od kamere, osvjetljenja, ugla snimanja, fps-a i uređaja – poređenja imaju smisla prvenstveno na istom uređaju i u sličnim uslovima.
- Kamera snima 2D projekciju – pokreti prema kameri/od nje se slabo vide.
- Pomjeranje kamere/uređaja se ne može potpuno odvojiti od pomjeranja šake (djelimično se uklanja kao spori drift).
- Šum MediaPipe modela (~0,5–1 % veličine šake) ograničava osjetljivost testa stabilnosti; mm vrijednosti su približne.
- Dominantna frekvencija iznad ~polovine stvarne brzine uzorkovanja (Nyquist) se ne može izmjeriti.
- Odstupanje od spirale ne znači nužno tremor – može nastati i zbog žurbe, veličine prsta ili ugla gledanja.
- Oznaka lijeve/desne ruke iz MediaPipe-a može biti pogrešna (zavisi od ogledalnog prikaza), pa se koristi samo kao upozorenje.
- Isolation Forest zahtijeva najmanje 8 prethodnih mjerenja i daje samo indikaciju „neuobičajenog“ u odnosu na lična mjerenja.
