import type { AnalysisOutput, CameraInput } from '../types';
import { analyzeCyclic } from './cyclic';
import { buildQuality } from './quality';

function downsampleFrames(input: CameraInput, fps = 15) {
  const out: { t: number; lm: number[] }[] = [];
  let next = 0;
  for (const s of input.samples) {
    if (!s.present || !s.lm || s.t < next) continue;
    out.push({ t: s.t / 1000, lm: s.lm.map((v) => Math.round(v * 1000) / 1000) });
    next = s.t + 1000 / fps;
  }
  return out;
}

/** Test 2 – AI Finger Tapping (rastojanje palac–kažiprst normalizovano veličinom šake). */
export function analyzeFingerTap(input: CameraInput): AnalysisOutput {
  const r = analyzeCyclic(input, { minRange: 0.15 });
  return {
    metrics: r.metrics,
    quality: buildQuality(r.issues, { sampleRate: r.sampleRate, validRatio: r.validRatio }),
    series: {
      main: r.main,
      mainLabel: 'Rastojanje palac–kažiprst (× veličina šake)',
      markers: r.markers,
      cycleAmplitudes: r.cycleAmplitudes,
      frames: downsampleFrames(input),
    },
  };
}

/** Test 4 – otvaranje i zatvaranje šake (indeks otvorenosti). */
export function analyzeHandOpen(input: CameraInput): AnalysisOutput {
  const r = analyzeCyclic(input, { minRange: 0.12 });
  return {
    metrics: r.metrics,
    quality: buildQuality(r.issues, { sampleRate: r.sampleRate, validRatio: r.validRatio }),
    series: {
      main: r.main,
      mainLabel: 'Indeks otvorenosti šake',
      markers: r.markers,
      cycleAmplitudes: r.cycleAmplitudes,
      frames: downsampleFrames(input),
    },
  };
}
