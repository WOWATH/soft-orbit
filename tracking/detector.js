import { FilesetResolver, HandLandmarker } from './vision_bundle.mjs';

export async function loadModel() {
  const asset = (name) => new URL(name, import.meta.url).href;
  const files = await FilesetResolver.forVisionTasks(asset('wasm'));
  return HandLandmarker.createFromOptions(files, {
    baseOptions: { modelAssetPath: asset('hand_landmarker.task'), delegate: 'CPU' },
    runningMode: 'VIDEO',
    numHands: 2,
  });
}
