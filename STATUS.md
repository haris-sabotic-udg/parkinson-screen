# ParkinsonScreen – status projekta

Stanje na dan 11.12.2026. Ovaj fajl opisuje šta je urađeno i šta treba uraditi da bi se nastavio rad.

## Pokretanje na novom računaru

```bash
npm install        # instalira pakete i (postinstall) kopira MediaPipe WASM u public/mediapipe/wasm
npm test           # 55 unit testova – svi prolaze
npm run fetch-model   # opciono: preuzima hand_landmarker.task u public/models (inače se učitava sa Google CDN-a)
npm run dev
```

> ✅ Typecheck, build i 55 unit testova prolaze. Sve stranice provjerene u browseru (sa demo istorijom).

Stack: React 19, TypeScript 7, Vite 8, Tailwind 4 (`@tailwindcss/vite`, prilagođene klase kao `@utility` u `src/index.css`), Recharts 3, @mediapipe/tasks-vision, vite-plugin-pwa, Vitest.

---

## ✅ Gotovo

### Algoritmi i obrada signala – `src/lib/signal/`
| Fajl | Sadržaj |
|---|---|
| `math.ts` | mean, std, CV, percentil, linearna regresija, relativna promjena, seeded RNG, Gauss |
| `filters.ts` | moving average, Savitzky–Golay (sa asimetričnim ivicama), detrend, high-pass, derivacija |
| `resample.ts` | procjena stvarne brzine uzorkovanja, ravnomjerno uzorkovanje sa označavanjem praznina |
| `fft.ts` | radix-2 FFT, Hann prozor, spektar snage, dominantna frekvencija (parabolična interpolacija) |
| `peaks.ts` | detekcija ciklusa histerezom, findPeaks sa istaknutošću |
| `smoothness.ts` | SPARC (glatkoća pokreta) |
| `online.ts` | brojač ponavljanja u realnom vremenu (prikaz tokom testa) |

### Analiza testova – `src/lib/analysis/`
- `tapping.ts` – Test 1 (dodiri/s, intervali, varijabilnost ritma, promjena brzine, greške, tačnost)
- `cyclic.ts` + `camera.ts` – Test 2 (AI finger tapping) i Test 4 (otvaranje/zatvaranje šake): frekvencija, amplituda, dekrement amplitude, ritam, brzina otvaranja/zatvaranja, zastoji
- `spiral.ts` – Test 3: radijalno odstupanje od Arhimedove spirale, max odstupanje, pređeni dio, brzina, SPARC, podizanja prsta, zastoji, pritisak (ako je podržan), sektori najvećeg odstupanja
- `stability.ts` – Test 5: pomjeranje, varijabilnost položaja, RMS i raspon oscilacija, drift, FFT dominantna frekvencija (prijavljuje se samo kada je pouzdana); mm su približni (pretpostavka 9 cm šaka)
- `quality.ts` – provjera kvaliteta: odsustvo šake, prekid praćenja, nizak fps, nepotpun test, promjena ruke, nedovoljno podataka
- `index.ts` – `analyze(type, input)`; `run.ts` – analiza u Web Workeru (`src/workers/analysis.worker.ts`) sa rezervom na glavnoj niti, `buildResult`

### Ostala logika
- `src/lib/types.ts` – svi tipovi (TestResult, CameraSample, TappingInput, SpiralInput…)
- `src/lib/metrics.ts` – definicije metrika svih testova (naziv, jedinica, opis, domen), uputstva, `DOMAIN_METRICS` za dashboard
- `src/lib/insights.ts` – automatska objašnjenja iz podataka, poređenje lijeva/desna, poređenje sa prethodnim, Isolation Forest (≥ 8 prethodnih mjerenja)
- `src/lib/ml/isolationForest.ts` – Isolation Forest implementacija
- `src/lib/synthetic.ts` – generatori sintetičkih podataka + 5 demo scenarija (`SCENARIOS`, `scenarioInput`)
- `src/lib/hand/landmarks.ts` – geometrija 21 tačke (veličina šake, rastojanje palac–kažiprst, indeks otvorenosti)
- `src/lib/hand/tracker.ts` – učitavanje MediaPipe modela (lokalni model → CDN; GPU → CPU)
- `src/lib/storage/db.ts` (IndexedDB), `settings.ts` (saglasnost), `export.ts` (JSON, CSV, CSV vremenske serije)
- `src/hooks/useResults.ts` – učitavanje rezultata, `findOpposite`, `findPrevious`

### Unit testovi
- `src/lib/signal/signal.test.ts`, `src/lib/analysis/analysis.test.ts` – 53 testa na sintetičkim podacima (različite brzine, amplitude, oscilacije, prekidi, kvalitet podataka, IF)

### UI – `src/components/` i `src/pages/`
- `Layout.tsx` (navigacija, footer), `ConsentDialog.tsx`, `ui.tsx` (Card, StatCard, ProgressBar, bedževi, Disclaimer, Delta)
- `Illustrations.tsx` – animirane SVG ilustracije uputstava + ikone testova
- `Countdown.tsx` – odbrojavanje 3 s
- `tests/TappingTest.tsx`, `tests/SpiralTest.tsx` (Canvas, coalesced events, pritisak), `tests/CameraTest.tsx` (kamera + MediaPipe, crtanje skeleta, fps, brojač ponavljanja)
- `TestRunner.tsx` – tok: uputstvo → test → analiza → izvještaj → ponavljanje / sljedeća ruka
- `ResultReport.tsx` – izvještaj (kvalitet, metrike, grafikoni, objašnjenja, L/D poređenje, IF, tabela svih metrika, izvoz)
- `SessionSummary.tsx`
- `charts/Charts.tsx` (SignalChart, TapRateChart, TapScatter, AmplitudeBars, SpectrumChart, TrendChart, MultiSeriesChart, GroupedBars), `charts/SpiralOverlay.tsx`, `charts/SkeletonReplay.tsx`
- Stranice: `TestsPage.tsx` (eksportuje i `TestCards`), `TestPage.tsx`, `SessionPage.tsx`, `ResultPage.tsx`, `NotFound.tsx`

### Konfiguracija
- `vite.config.ts` (PWA manifest + workbox), `vitest.config.ts`, `tsconfig.json`, `index.html`
- `scripts/copy-mediapipe.mjs`, `scripts/fetch-model.mjs`, `scripts/gen-icons.mjs`; ikone u `public/icons/`, `public/favicon.svg`

---

## ✅ Dodano 11.12. (druga sesija)
- `src/lib/demoData.ts` (+ `demoData.test.ts`), stranice `Dashboard`, `HistoryPage`, `DemoPage`, `ReportPage`, `PrivacyPage`
- Ispravke iz Charts.tsx / CameraTest.tsx, `README.md`

## ❌ Preostalo (opciono)
- Ručna provjera kamere i MediaPipe testova uživo, tapping na touch uređaju, spirala olovkom, PWA instalacija.
- Bundle je ~1 MB (moglo bi se podijeliti `React.lazy` po stranicama) – nije neophodno.

## Napomene o dizajnu
- Nepouzdani rezultati (`quality.ok === false`) se **ne čuvaju** i ne prikazuju metrike – korisnik dobija poruku da ponovi test.
- Rezultati se čuvaju lokalno samo uz saglasnost (`localStorage` ključ `ps-consent`). Ništa se ne šalje na server.
- Nema procenata vjerovatnoće bolesti niti kategorija „zdrav/obolio"; trendovi su prikazani neutralno (`Delta`).
