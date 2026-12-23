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

async function createDetector(signal) {
  async function useMainThread() {
    const { loadModel } = await import('./tracking/detector.js');
    if (signal.aborted) throw cancelled();
    return loadModel();
  }
  return openDetector(signal, new URL('./tracking/inference-worker.js', import.meta.url), { action: 'init' }, useMainThread);
}

const cancelled = () => new DOMException('手势识别已停止。', 'AbortError');

// Shared by the hosted page and the embedded worker in an offline gift.
async function openDetector(signal, url, init, useMainThread) {
  if (typeof Worker === 'undefined' || typeof OffscreenCanvas === 'undefined' ||
      typeof createImageBitmap !== 'function') {
    return useMainThread();
  }
  // Only one request can be in flight. Keeping inference off the animation
  // thread lets the tree continue moving on phones and software-rendered GPUs.
  let worker;
  let rejectRequest;
  function close() {
    worker?.terminate();
    worker = null;
    rejectRequest?.(cancelled());
    rejectRequest = null;
  }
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
    worker = new Worker(url);
    signal.addEventListener('abort', close, { once: true });
    await request(init);
  } catch {
    close();
    if (signal.aborted) throw cancelled();
    return useMainThread();
  } finally {
    signal.removeEventListener('abort', close);
  }
  return {
    async detectForVideo(video, timestamp) {
      const bitmap = await createImageBitmap(video);
      if (!worker) {
        bitmap.close();
        throw cancelled();
      }
      return request({ action: 'frame', bitmap, timestamp }, [bitmap]);
    },
    close,
  };
}

export function createHandTracker({ video, onFrame, onStatus, onError }) {
  let stream = null;
  let model = null;
  let session = null;
  let watchdog;
  let pending = null;
  let scheduled = 0;
  let previousVideoTime = -1;
  let lastInference = -Infinity;
  let interpret = createFrameInterpreter();
  let destroyed = false;

  function watch(milliseconds, message) {
    clearTimeout(watchdog);
    watchdog = setTimeout(() => fail(new Error(message)), milliseconds);
  }

  function release(error) {
    clearTimeout(watchdog);
    session?.abort(error);
    session = null;
    pending = null;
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
    release(error);
    onStatus?.('error');
    onError?.(error);
  }

  async function tick(time) {
    if (!stream || !model) return;
    const { signal } = session;
    if (video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA &&
        video.currentTime !== previousVideoTime && time - lastInference >= 65) {
      lastInference = time;
      previousVideoTime = video.currentTime;
      try {
        watch(12000, '手势识别无响应，请重新开启');
        const { landmarks, worldLandmarks } = await model.detectForVideo(video, time);
        if (signal.aborted) return;
        clearTimeout(watchdog);
        onFrame?.(interpret(landmarks, worldLandmarks, video.videoWidth / video.videoHeight, time));
      } catch (error) {
        if (!signal.aborted) fail(error);
        return;
      }
    } else if (Number.isFinite(lastInference) && time - lastInference > 450) {
      lastInference = -Infinity;
      interpret = createFrameInterpreter();
      onFrame?.(emptyFrame());
    }
    if (!signal.aborted) scheduled = requestAnimationFrame(tick);
  }

  async function connect(signal) {
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error('请通过 localhost 或 HTTPS 打开网页，并使用支持摄像头的浏览器。');
    }
    onStatus?.('requesting');
    watch(45000, '等待摄像头授权超时，请重新开启');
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
    if (signal.aborted) {
      acquired.getTracks().forEach((track) => track.stop());
      throw cancelled();
    }
    stream = acquired;
    const [track] = acquired.getVideoTracks();
    track.addEventListener('ended', () => {
      if (!signal.aborted) fail(new Error('摄像头已断开，请重新连接。'));
    }, { once: true });
    video.muted = true;
    video.playsInline = true;
    video.srcObject = acquired;
    // Receiving a MediaStream does not mean a frame can be displayed yet.
    watch(9000, '未收到摄像头画面，请检查摄像头后重试');
    await video.play();
    while (!signal.aborted && (!video.videoWidth || !video.videoHeight || track.muted ||
        video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA)) {
      await new Promise(resolve => requestAnimationFrame(resolve));
    }
    if (signal.aborted) throw cancelled();
    watch(35000, '手势载入超时，请重试或长按画面继续');
    onStatus?.('loading');
    const loaded = await createDetector(signal);
    if (signal.aborted) {
      loaded.close();
      throw cancelled();
    }
    clearTimeout(watchdog);
    model = loaded;
    onStatus?.('active');
    if (!signal.aborted) scheduled = requestAnimationFrame(tick);
  }

  function start() {
    if (destroyed) return Promise.reject(new Error('手势识别器已关闭。'));
    if (pending) return pending;
    if (model) return Promise.resolve();
    session = new AbortController();
    const { signal } = session;
    // A permission dialog, play() or a third-party loader can stay pending.
    // Unblock the caller immediately even if the browser resolves them later.
    const stopped = new Promise((_, reject) => {
      signal.addEventListener('abort', () => reject(signal.reason || cancelled()), { once: true });
    });
    pending = Promise.race([connect(signal), stopped]).catch((error) => {
      if (!signal.aborted) fail(error);
      throw error;
    }).finally(() => {
      if (!signal.aborted) pending = null;
    });
    return pending;
  }

  function stop() {
    release(cancelled());
    onStatus?.('idle');
  }

  return { start, stop, destroy() { destroyed = true; stop(); } };
}
