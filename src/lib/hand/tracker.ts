// Učitavanje MediaPipe Hand Landmarker modela. Model i WASM se izvršavaju
// lokalno u browseru – video frejmovi nikada ne napuštaju uređaj.
import { FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision';

const REMOTE_MODEL =
  'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';

let promise: Promise<HandLandmarker> | null = null;

async function resolveModelPath(): Promise<string> {
  const local = `${import.meta.env.BASE_URL}models/hand_landmarker.task`;
  try {
    const res = await fetch(local, { method: 'HEAD' });
    const ct = res.headers.get('content-type') ?? '';
    if (res.ok && !ct.includes('text/html')) return local;
  } catch {
    /* lokalni model ne postoji */
  }
  return REMOTE_MODEL;
}

export function loadHandLandmarker(): Promise<HandLandmarker> {
  if (promise) return promise;
  promise = (async () => {
    const fileset = await FilesetResolver.forVisionTasks(`${import.meta.env.BASE_URL}mediapipe/wasm`);
    const modelAssetPath = await resolveModelPath();
    const options = {
      runningMode: 'VIDEO' as const,
      numHands: 1,
      minHandDetectionConfidence: 0.6,
      minHandPresenceConfidence: 0.6,
      minTrackingConfidence: 0.6,
    };
    try {
      return await HandLandmarker.createFromOptions(fileset, { ...options, baseOptions: { modelAssetPath, delegate: 'GPU' } });
    } catch {
      return await HandLandmarker.createFromOptions(fileset, { ...options, baseOptions: { modelAssetPath, delegate: 'CPU' } });
    }
  })().catch((e) => {
    promise = null;
    throw e;
  });
  return promise;
}
