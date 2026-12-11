// Preuzima MediaPipe Hand Landmarker model u public/models/ (opciono – bez njega se model učitava sa Google CDN-a).
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const URL =
  'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const dest = resolve(root, 'public/models/hand_landmarker.task');
mkdirSync(dirname(dest), { recursive: true });
const res = await fetch(URL);
if (!res.ok) throw new Error(`Preuzimanje nije uspjelo: ${res.status}`);
writeFileSync(dest, Buffer.from(await res.arrayBuffer()));
console.log('[parkinson-screen] Model sačuvan u', dest);
