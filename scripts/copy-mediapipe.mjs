// Kopira MediaPipe WASM fajlove u public/ kako bi aplikacija radila bez CDN-a (i offline kao PWA).
import { cpSync, existsSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const src = resolve(root, 'node_modules/@mediapipe/tasks-vision/wasm');
const dest = resolve(root, 'public/mediapipe/wasm');
if (existsSync(src)) {
  mkdirSync(dest, { recursive: true });
  cpSync(src, dest, { recursive: true });
  console.log('[parkinson-screen] MediaPipe WASM kopiran u public/mediapipe/wasm');
} else {
  console.log('[parkinson-screen] @mediapipe/tasks-vision još nije instaliran – preskačem kopiranje.');
}
