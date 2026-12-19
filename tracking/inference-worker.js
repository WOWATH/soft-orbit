let model;

self.onmessage = async ({ data }) => {
  try {
    if (data.action === 'init') {
      const { loadModel } = await import('./detector.js');
      model = await loadModel();
      self.postMessage({ ready: true });
    } else {
      const { landmarks, worldLandmarks } = model.detectForVideo(data.bitmap, data.timestamp);
      self.postMessage({ landmarks, worldLandmarks });
    }
  } catch (error) {
    self.postMessage({ error: error.message || String(error) });
  } finally {
    data.bitmap?.close();
  }
};
