import type { AnalysisOutput, CameraInput, SpiralInput, TappingInput, TestType } from '../types';
import { analyzeTapping } from './tapping';
import { analyzeFingerTap, analyzeHandOpen } from './camera';
import { analyzeSpiral } from './spiral';
import { analyzeStability } from './stability';

/** Jedinstvena ulazna tačka za analizu bilo kojeg testa (koristi je i Web Worker). */
export function analyze(type: TestType, input: unknown): AnalysisOutput {
  switch (type) {
    case 'tapping':
      return analyzeTapping(input as TappingInput);
    case 'fingerTap':
      return analyzeFingerTap(input as CameraInput);
    case 'handOpen':
      return analyzeHandOpen(input as CameraInput);
    case 'spiral':
      return analyzeSpiral(input as SpiralInput);
    case 'stability':
      return analyzeStability(input as CameraInput);
  }
}
