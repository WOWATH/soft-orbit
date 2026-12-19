const emptyFrame = () => ({ landmarks: [], mode: null, heart: false, x: null, zoom: null, pointer: null });
const clamp = (value, min = 0, max = 1) => Math.max(min, Math.min(max, value));

function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
}

function gesture(world, image, aspect) {
  const screenDistance = (a, b) => Math.hypot((a.x - b.x) * aspect, a.y - b.y);
  const palmLength = Math.max(0.001, screenDistance(image[0], image[9]));
  const reach = [];
  const extended = [5, 9, 13, 17].map(base => {
    const tip = image[base + 3];
    const joint = image[base + 1];
    const reachPastJoint = (screenDistance(image[0], tip) - screenDistance(image[0], joint)) / palmLength;
    reach.push(reachPastJoint);
    const inPlaneSpan = screenDistance(image[base], tip);
    const inPlaneLength = screenDistance(image[base], joint) + screenDistance(joint, tip);
    const straightInImage = reachPastJoint > 0.22 && inPlaneSpan > 0.91 * inPlaneLength;
    if (!world) return straightInImage;
    const a = world[base], b = world[base + 1], c = world[base + 3];
    const straightInSpace = distance(a, c) > 0.89 * (distance(a, b) + distance(b, c)) &&
      distance(world[0], c) > distance(world[0], b) * 1.09;
    // A clearly folded fingertip in the camera image helps resolve a spurious
    // straight-finger depth estimate on an occluded hand.
    return straightInImage || (straightInSpace && reachPastJoint > -0.14);
  });
  const [index, middle, ring, pinky] = extended;
  const foldedOuter = !ring && !pinky;
  if (index && middle && (ring || pinky)) return 'tree';
  if (index && middle && foldedOuter) {
    // MediaPipe sometimes places an occluded middle tip on the visible index.
    return screenDistance(image[8], image[12]) < palmLength * 0.19 ? 'grow' : 'spiral';
  }
  if (index && !middle && (foldedOuter || (reach[0] > 0.30 && reach[2] < 0.10 && reach[3] < 0.10))) return 'grow';
  if (!index && !middle && foldedOuter) return 'scatter';
  return null;
}

function palm(hand) {
  const bases = [0, 5, 9, 13, 17];
  return {
    x: bases.reduce((sum, i) => sum + hand[i].x, 0) / bases.length,
    y: bases.reduce((sum, i) => sum + hand[i].y, 0) / bases.length,
  };
}

function heartCenter(hands, palms, aspect, held) {
  if (hands.length !== 2) return null;
  const order = palms[0].x < palms[1].x ? [0, 1] : [1, 0];
  const [left, right] = order.map(i => hands[i]);
  const [a, b] = order.map(i => palms[i]);
  const gap = (p, q) => Math.hypot((q.x - p.x) * aspect, q.y - p.y);
  const sizeLeft = gap(left[0], left[9]), sizeRight = gap(right[0], right[9]);
  const size = (sizeLeft + sizeRight) / 2;
  const span = gap(a, b);
  if (size < 0.012 || span < size || Math.min(sizeLeft, sizeRight) < Math.max(sizeLeft, sizeRight) * 0.48) return null;
  // Measure height perpendicular to the line between palms. A tilted pair or
  // crossing index tips can still enclose the heart.
  const ux = (b.x - a.x) * aspect / span, uy = (b.y - a.y) / span;
  if (ux < 0.65) return null;
  const along = (p, q) => (q.x - p.x) * aspect * ux + (q.y - p.y) * uy;
  const middle = (p, q) => ({x: (p.x + q.x) / 2, y: (p.y + q.y) / 2});
  const top = middle(left[8], right[8]), bottom = middle(left[4], right[4]);
  const height = (bottom.y - top.y) * ux - (bottom.x - top.x) * aspect * uy;
  const margin = held ? 0.15 : 0;
  if (gap(left[8], right[8]) > size * (0.65 + margin) || gap(left[4], right[4]) > size * (0.72 + margin) ||
      height < size * 0.33 || height > size * 2.4 || Math.abs(along(top, bottom)) > size * 0.68 ||
      along(left[6], left[8]) < size * 0.14 || along(right[8], right[6]) < size * 0.14 ||
      along(a, bottom) < size * 0.24 || along(bottom, b) < size * 0.24) return null;
  return middle(top, bottom);
}

// Movement over a long distance follows quickly; close stationary points have
// a longer time constant. Delta time keeps the filter usable at low camera FPS.
function smooth(previous, next, elapsed, tolerance = 0.07) {
  if (next === null || previous === null) return next;
  const speed = Math.min(1, Math.abs(previous - next) / tolerance);
  const alpha = 1 - Math.exp(-elapsed / (150 - 115 * speed));
  return previous + (next - previous) * alpha;
}

function createFrameInterpreter() {
  let candidate = null, since = 0, samples = 0;
  let stable = null, lastMatch = -Infinity, previousTime = -Infinity;
  let pointer = null, x = null, zoom = null;
  return (landmarks, worldLandmarks, aspect, time) => {
    const elapsed = time - previousTime;
    previousTime = time;
    if (elapsed > 450) {
      candidate = stable = pointer = x = zoom = null;
      samples = 0;
    }
    const palms = landmarks.map(palm);
    const heart = heartCenter(landmarks, palms, aspect, stable === 'heart');
    const poses = landmarks.map((hand, i) => gesture(worldLandmarks?.[i], hand, aspect));
    const next = heart ? 'heart' : ['grow', 'spiral', 'tree', 'scatter'].find(pose => poses.includes(pose)) ?? null;
    if (next !== candidate) { candidate = next; since = time; samples = 0; }
    samples++;
    if (next && samples >= 2 && time - since >= (next === 'heart' ? 165 : 115)) stable = next;
    if (next && next === stable) lastMatch = time;
    if (time - lastMatch > (stable === 'heart' ? 210 : 150)) stable = null;

    const center = palms.length ? {
      x: palms.reduce((sum, p) => sum + p.x, 0) / palms.length,
      y: palms.reduce((sum, p) => sum + p.y, 0) / palms.length,
    } : null;
    let target = heart ?? center;
    if (!heart && center && (next === 'grow' || stable === 'grow')) {
      const pointing = landmarks.filter((_, i) => poses[i] === 'grow');
      const hands = pointing.length ? pointing : landmarks;
      // Track the nearest tip even if a two-hand detection changes order.
      const fromPointer = p => pointer ? Math.hypot(1 - p.x - pointer.x, p.y - pointer.y) : 0;
      target = hands[0][8];
      for (const hand of hands) {
        if (fromPointer(hand[8]) < fromPointer(target)) target = hand[8];
      }
    } else if (!heart && center && pointer && stable === 'heart') {
      // One edge of the heart can disappear behind the other hand for a frame.
      target = { x: 1 - pointer.x, y: pointer.y };
    }
    pointer = target ? {
      x: smooth(pointer?.x ?? null, clamp(1 - target.x), elapsed),
      y: smooth(pointer?.y ?? null, clamp(target.y), elapsed),
    } : null;
    x = smooth(x, center ? clamp(1 - center.x) : null, elapsed);
    zoom = smooth(zoom, palms.length === 2 ? clamp(0.68 + Math.abs(palms[0].x - palms[1].x), 0.78, 1.4) : null, elapsed, 0.16);
    return { landmarks, mode: stable === 'heart' ? null : stable, heart: stable === 'heart', x, zoom, pointer };
  };
}

async function createDetector() {
  async function useMainThread() {
    const { loadModel } = await import('./tracking/detector.js');
    return loadModel();
  }
  if (typeof Worker === 'undefined' || typeof OffscreenCanvas === 'undefined' ||
      typeof createImageBitmap !== 'function') {
    return useMainThread();
  }
  // Only one request can be in flight. Keeping inference off the animation
  // thread lets the tree continue moving on phones and software-rendered GPUs.
  let worker;
  let rejectRequest;
  let closed = false;
  function request(message, transfers = []) {
    return new Promise((resolve, reject) => {
      rejectRequest = reject;
      worker.onmessage = ({ data }) => {
        rejectRequest = null;
        if (data.error) reject(new Error(data.error));
        else resolve(data);
      };
      worker.onerror = (event) => reject(new Error(event.message || '手势识别线程启动失败。'));
      worker.postMessage(message, transfers);
    });
  }
  try {
    worker = new Worker(new URL('./tracking/inference-worker.js', import.meta.url));
    await request({ action: 'init' });
  } catch {
    worker?.terminate();
    return useMainThread();
  }
  return {
    async detectForVideo(video, timestamp) {
      const bitmap = await createImageBitmap(video);
      if (closed) {
        bitmap.close();
        throw new DOMException('手势识别已停止。', 'AbortError');
      }
      return request({ action: 'frame', bitmap, timestamp }, [bitmap]);
    },
    close() {
      closed = true;
      rejectRequest?.(new DOMException('手势识别已停止。', 'AbortError'));
      worker.terminate();
    },
  };
}

export function createHandTracker({ video, onFrame, onStatus, onError }) {
  let stream = null;
  let model = null;
  let generation = 0;
  let pending = null;
  let scheduled = 0;
  let previousVideoTime = -1;
  let lastInference = -Infinity;
  let interpret = createFrameInterpreter();
  let destroyed = false;

  function release() {
    cancelAnimationFrame(scheduled);
    stream?.getTracks().forEach((track) => track.stop());
    stream = null;
    video.pause();
    video.srcObject = null;
    model?.close();
    model = null;
    interpret = createFrameInterpreter();
    previousVideoTime = -1;
    lastInference = -Infinity;
    onFrame?.(emptyFrame());
  }

  function fail(error) {
    ++generation;
    pending = null;
    release();
    onStatus?.('error');
    onError?.(error);
  }

  async function tick(time) {
    if (!stream || !model) return;
    const token = generation;
    if (video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA &&
        video.currentTime !== previousVideoTime && time - lastInference >= 65) {
      lastInference = time;
      previousVideoTime = video.currentTime;
      try {
        const { landmarks, worldLandmarks } = await model.detectForVideo(video, time);
        if (token !== generation) return;
        onFrame?.(interpret(landmarks, worldLandmarks, video.videoWidth / video.videoHeight, time));
      } catch (error) {
        if (token === generation) fail(error);
        return;
      }
    } else if (Number.isFinite(lastInference) && time - lastInference > 450) {
      lastInference = -Infinity;
      interpret = createFrameInterpreter();
      onFrame?.(emptyFrame());
    }
    if (token === generation) scheduled = requestAnimationFrame(tick);
  }

  async function connect(token) {
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error('请通过 localhost 或 HTTPS 打开网页，并使用支持摄像头的浏览器。');
    }
    onStatus?.('requesting');
    const acquired = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 24 } },
      audio: false,
    }).catch(async (error) => {
      if (error.name === 'NotSupportedError' && navigator.permissions?.query) {
        const permission = await navigator.permissions.query({ name: 'camera' }).catch(() => null);
        if (permission?.state === 'denied') throw new DOMException('摄像头权限未开启。', 'NotAllowedError');
      }
      throw error;
    });
    if (token !== generation) {
      acquired.getTracks().forEach((track) => track.stop());
      throw new DOMException('摄像头启动已取消。', 'AbortError');
    }
    stream = acquired;
    const [track] = acquired.getVideoTracks();
    track.addEventListener('ended', () => {
      if (generation === token) fail(new Error('摄像头已断开，请重新连接。'));
    }, { once: true });
    video.muted = true;
    video.playsInline = true;
    video.srcObject = acquired;
    onStatus?.('loading');
    await video.play();
    if (token !== generation) throw new DOMException('摄像头启动已取消。', 'AbortError');
    const loaded = await createDetector();
    if (token !== generation) {
      loaded.close();
      throw new DOMException('摄像头启动已取消。', 'AbortError');
    }
    model = loaded;
    onStatus?.('active');
    scheduled = requestAnimationFrame(tick);
  }

  function start() {
    if (destroyed) return Promise.reject(new Error('手势识别器已关闭。'));
    if (pending) return pending;
    if (model) return Promise.resolve();
    const token = ++generation;
    pending = connect(token).catch((error) => {
      if (token === generation) fail(error);
      throw error;
    }).finally(() => {
      if (token === generation) pending = null;
    });
    return pending;
  }

  function stop() {
    ++generation;
    pending = null;
    release();
    onStatus?.('idle');
  }

  return { start, stop, destroy() { destroyed = true; stop(); } };
}
