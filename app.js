import { createScene } from './scene.js';
import { createGift } from './gift.js';
import { createHandTracker } from './hand-tracking.js';
import { chapters, createJourney, deliveryDuration } from './journey.js';
import { createAtmosphere } from './atmosphere.js';
import { mountWishes } from './wishes.js';
import { createMusic } from './music.js';

const byId = id => document.getElementById(id);
const stage = byId('stage');
const canvas = byId('tree-canvas');
const guide = byId('guide-dialog');
const action = byId('journey-action');
const cameraButton = byId('camera-button');
const audioButton = byId('audio-button');
const music = createMusic(enabled => {
  audioButton.setAttribute('aria-pressed', String(enabled));
  label(audioButton, (enabled ? '关闭音乐' : '播放音乐') + ' · 雪花落进拿铁里', enabled ? 'sound' : 'mute');
});
const journey = createJourney();
const scene = createScene(canvas, { autoDeer: false, externalClock: true });
const letter = byId('letter');
const gift = createGift(byId('gift-canvas'),letter);
const atmosphere = createAtmosphere(byId('weather'), byId('trails'), canvas.parentElement, document.querySelector('.landscape'));
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const milestones = Array.from(document.querySelectorAll('[data-step]'));
const caption = document.querySelector('.caption');
const progressBar = byId('journey-progress');
const actionText = byId('action-label');
const fill = byId('journey-fill');
let cameraState = 'idle';
let zoom = 1;
let time = 0;
let previousTime;
let current;
let paused = false;
let frameId;
let noticeTimer;
let previousHand = null;
let heartReleased = false;

function notify(message) {
  const notice = byId('camera-message');
  notice.hidden = !message;
  notice.textContent = message;
  clearTimeout(noticeTimer);
  if (message) noticeTimer = setTimeout(() => { notice.hidden = true; }, 6200);
}

function label(button, text, symbol) {
  button.setAttribute('aria-label', text);
  button.title = text;
  button.querySelector('use').setAttribute('href', '#' + symbol);
}

function setZoom(value) {
  zoom = Math.max(.6, Math.min(1.6, value));
  scene.setZoom(zoom);
  byId('zoom-value').value = Math.round(zoom * 100) + '%';
}

function resetView() {
  setZoom(1);
  scene.setRotation(.46);
}

function describe(state) {
  const { phase, step, charging, needsRelease } = state;
  if (phase === 'complete') {
    return ['圣诞快乐', charging ? '松开即可留在雪夜里' : '愿你种下的心愿，在这个冬天发光', '长按再种一次'];
  }
  if (phase === 'revealing') {
    const chapter = chapters[step - 1];
    if (step === 1 && state.reveal < .61) return ['一颗星，落进雪里', '它会在这里生根发芽', '星光播种'];
    if (step === 3 && state.reveal < .6) return ['最后一盏灯', '沿着树枝，一直亮到树顶', '正在点灯'];
    if (step === 4) {
      if (state.deliveryTime < 1.65) return ['听，雪夜里的铃声', '有一份祝福正穿过夜空', '礼物打开了'];
      if (state.deliveryTime < 5.16) return ['圣诞老人来啦', '他沿着星光，撒下一路礼物', '礼物在路上'];
      if (state.deliveryTime < 7.62) return ['有一封信，寄给你', '等信封飘近，轻点封蜡也能拆信', '雪夜来信'];
      return ['来自圣诞老人的信', '愿你种下的心愿，在这个冬天发光', '正在拆信'];
    }
    return [chapter.revealTitle, chapter.revealHint, ['生根发芽','枝叶舒展','星光闪耀','心愿送达'][step - 1]];
  }
  const chapter = chapters[step];
  let hint = chapter.hint;
  if (needsRelease) hint = '先松开手，再跟着提示做一次';
  else if (charging) hint = ['星尘正向掌心靠拢', '星光正沿着新枝向上蔓延', '一盏一盏，点亮整棵树', '再保持一下，丝带就要松开了'][step];
  else if (state.progress > 0) hint = ['再次握拳，让星光落进雪里', '再竖起食指，小树就会接着长', '再次张开手掌，继续点亮彩灯', '再竖起食指，继续解开丝带'][step];
  return [chapter.title, hint, chapter.action];
}

function updatePrompt(state) {
  const { step, progress, phase } = state;
  const revealing = phase === 'revealing';
  const changed = step !== current?.step || phase !== current?.phase;
  if (changed) {
    stage.dataset.chapter = step;
    stage.toggleAttribute('data-delivered', phase === 'complete');
    byId('journey-panel').dataset.phase = phase;
    action.dataset.replay = String(phase === 'complete');
    action.setAttribute('aria-disabled', String(revealing));
    const icon = revealing ? ['seed','pine','light','gift'][step - 1] : phase === 'complete' ? 'reset' : 'finger';
    action.querySelector('use').setAttribute('href', '#' + icon);
    for (const item of milestones) {
      const index = Number(item.dataset.step);
      const active = index === (revealing ? step : step + 1);
      item.dataset.state = active ? 'current' : index <= step ? 'done' : 'locked';
      if (active) item.setAttribute('aria-current', 'step');
      else item.removeAttribute('aria-current');
    }
  }
  const [title, hint, buttonLabel] = describe(state);
  if (byId('journey-title').textContent !== title) {
    byId('journey-title').textContent = title;
    caption.classList.remove('in');
    void caption.offsetWidth;
    caption.classList.add('in');
  }
  if (byId('journey-description').textContent !== hint) byId('journey-description').textContent = hint;
  if (actionText.textContent !== buttonLabel) actionText.textContent = buttonLabel;
  if (progress !== current?.progress || changed) {
    fill.style.transform = 'scaleX(' + progress + ')';
    progressBar.setAttribute('aria-valuenow', Math.round(progress * 100));
    stage.style.setProperty('--hold', (progress * 100) + '%');
  }
}

const {readLetter} = mountWishes({ syncPause, notify });
byId('delivery-repeat').addEventListener('click', journey.replayDelivery);
letter.addEventListener('click', () => {
  if (current.phase === 'complete') readLetter();
  else journey.unseal();
});

function animate(now) {
  frameId = requestAnimationFrame(animate);
  if (paused) return;
  const elapsed = previousTime === undefined ? 0 : Math.min(90, now - previousTime);
  time += elapsed / 1000;
  previousTime = now;
  const state = journey.tick(now, elapsed);
  state.deliveryTime = state.step === 4 ? state.reveal * deliveryDuration : 0;
  if (current?.step === 4 && state.step === 0) resetView();
  if (state.step === 2 && current?.step !== 2) setZoom(1);
  if (state.step === 4 && (current?.step !== 4 || current.phase === 'complete' && state.phase === 'revealing')) {
    setZoom(1);
    heartReleased = false;
  }
  scene.setStory(state);
  scene.render(now);
  const story = { ...state, time, zoom: scene.zoom, camera: scene.camera, reduced: reduced.matches };
  const bow = gift.draw(story);
  atmosphere.draw(story, state.step < 3 ? scene.storyFocus() : bow);
  scene.pointAt(atmosphere.pointer());
  music.update(story);
  if (!current || current.step !== state.step || current.phase !== state.phase ||
      current.progress !== state.progress || current.charging !== state.charging ||
      current.needsRelease !== state.needsRelease || state.phase === 'revealing') updatePrompt(state);
  current = state;
}

const pointers = new Map();
let holdTimer;
let holdOwner;
function startHolding(owner) {
  if (holdOwner !== undefined || paused || current?.phase === 'revealing') return;
  holdOwner = owner;
  journey.hold(true);
}
function releaseHold(owner) {
  if (holdOwner !== owner) return;
  holdOwner = undefined;
  journey.hold(false);
}
function clearControls() {
  clearTimeout(holdTimer);
  pointers.clear();
  previousHand = null;
  holdOwner = undefined;
  atmosphere.aim(null);
  journey.clearInput();
}
function syncPause() {
  paused = document.hidden || guide.open || byId('write-dialog').open || byId('read-dialog').open;
  previousTime = undefined;
  clearControls();
  scene.setPaused(paused);
  music.setPaused(document.hidden || guide.open);
}
function aimAt(event) {
  atmosphere.aim({ x: event.clientX / stage.clientWidth, y: event.clientY / stage.clientHeight });
}
function pinchDistance() {
  const [a, b] = pointers.values();
  return Math.hypot(a.x - b.x, a.y - b.y);
}

canvas.addEventListener('pointerdown', event => {
  if (event.button !== 0) return;
  canvas.setPointerCapture(event.pointerId);
  pointers.set(event.pointerId, { x: event.clientX, y: event.clientY, originX: event.clientX, originY: event.clientY, dragging: false });
  aimAt(event);
  atmosphere.touch();
  clearTimeout(holdTimer);
  if (pointers.size === 1 && current.phase !== 'revealing') {
    holdTimer = setTimeout(() => startHolding(event.pointerId), 170);
  } else {
    for (const [id, point] of pointers) {
      point.dragging = true;
      releaseHold(id);
    }
  }
});
canvas.addEventListener('pointermove', event => {
  const point = pointers.get(event.pointerId);
  if (!point) {
    if (event.pointerType === 'mouse' && cameraState !== 'active') aimAt(event);
    return;
  }
  const distance = pointers.size === 2 ? pinchDistance() : 0;
  const dx = event.clientX - point.x;
  point.x = event.clientX;
  point.y = event.clientY;
  if (distance > 2) setZoom(zoom * pinchDistance() / distance);
  if (pointers.size !== 1) return;
  aimAt(event);
  if (Math.hypot(point.x - point.originX, point.y - point.originY) > 9) {
    clearTimeout(holdTimer);
    // A long press can paint light across the scene; an immediate drag rotates it.
    if (holdOwner !== event.pointerId) point.dragging = true;
  }
  if (point.dragging) scene.rotateBy(dx * .009);
});
function endPointer(event) {
  clearTimeout(holdTimer);
  const point = pointers.get(event.pointerId);
  if (event.type === 'pointerup' && current.phase === 'complete' && point &&
      !point.dragging && holdOwner !== event.pointerId) journey.replayDelivery();
  pointers.delete(event.pointerId);
  releaseHold(event.pointerId);
  if (!pointers.size) atmosphere.aim(null);
}
canvas.addEventListener('pointerleave', () => {
  if (!pointers.size && cameraState !== 'active') atmosphere.aim(null);
});
action.addEventListener('pointerdown', event => {
  if (event.button !== 0 || !event.isPrimary || current.phase === 'revealing') return;
  event.preventDefault();
  action.setPointerCapture(event.pointerId);
  atmosphere.aim(null);
  startHolding(event.pointerId);
});
for (const element of [action, canvas]) {
  for (const name of ['pointerup','pointercancel','lostpointercapture']) element.addEventListener(name, endPointer);
  element.addEventListener('contextmenu', event => event.preventDefault());
  element.addEventListener('keydown', event => {
    if (event.key !== ' ' && event.key !== 'Enter') return;
    event.preventDefault();
    if (!event.repeat) startHolding('keyboard');
  });
  element.addEventListener('keyup', event => {
    if (event.key === ' ' || event.key === 'Enter') releaseHold('keyboard');
  });
  element.addEventListener('blur', () => releaseHold('keyboard'));
}
byId('zoom-in').addEventListener('click', () => setZoom(zoom + .1));
byId('zoom-out').addEventListener('click', () => setZoom(zoom - .1));
byId('reset-view').addEventListener('click', resetView);
canvas.addEventListener('wheel', event => {
  event.preventDefault();
  const unit = [1,16,canvas.clientHeight][event.deltaMode] || 1;
  setZoom(zoom * Math.exp(-event.deltaY * unit * .0013));
}, { passive: false });
canvas.addEventListener('keydown', event => {
  const actions = {
    ArrowLeft: () => scene.rotateBy(-.18), ArrowRight: () => scene.rotateBy(.18),
    '+': () => setZoom(zoom + .1), '=': () => setZoom(zoom + .1),
    '-': () => setZoom(zoom - .1), Home: resetView
  };
  if (actions[event.key]) { event.preventDefault(); actions[event.key](); }
});

const video = byId('camera-video');
const overlay = byId('hand-overlay');
const pen = overlay.getContext('2d');
const fingerChains = [[0,1,2,3,4], [0,5,6,7,8], [5,9,10,11,12], [9,13,14,15,16], [13,17,18,19,20], [17,0]];
function drawHands(hands) {
  if (video.videoWidth && (overlay.width !== video.videoWidth || overlay.height !== video.videoHeight)) {
    overlay.width = video.videoWidth;
    overlay.height = video.videoHeight;
  }
  pen.clearRect(0, 0, overlay.width, overlay.height);
  for (const hand of hands) {
    const points = hand.map(p => [(1 - p.x) * overlay.width, p.y * overlay.height]);
    pen.lineWidth = overlay.width / 330;
    pen.strokeStyle = 'rgba(225,255,218,.86)';
    pen.beginPath();
    for (const chain of fingerChains) {
      pen.moveTo(...points[chain[0]]);
      for (const index of chain.slice(1)) pen.lineTo(...points[index]);
    }
    pen.stroke();
    pen.fillStyle = '#f3ffe8';
    for (const [x,y] of points) {
      pen.beginPath(); pen.arc(x, y, overlay.width / 195, 0, Math.PI * 2); pen.fill();
    }
  }
}

const cameraStates = {
  idle: '开启手势', requesting: '取消授权', loading: '取消加载', active: '关闭手势', error: '重试手势'
};
const cameraStatus = byId('camera-status');
const tracker = createHandTracker({
  video,
  onStatus(status) {
    cameraState = status;
    stage.dataset.camera = status;
    byId('camera-label').textContent = cameraStates[status];
    byId('camera-preview').hidden = !['active','loading'].includes(status);
    cameraButton.setAttribute('aria-pressed', String(status === 'active'));
    cameraStatus.textContent = status === 'loading' ? '正在载入手势…' : '请举起手';
    if (status !== 'active') {
      previousHand = null;
      journey.setGesture(null, performance.now());
      atmosphere.aim(null);
    }
    if (status === 'requesting') notify('请在浏览器中允许使用摄像头，画面仅在本机处理。');
    else notify('');
  },
  onError(error) {
    const messages = {
      NotAllowedError: '请在浏览器地址栏允许摄像头权限，或长按画面继续。',
      NotFoundError: '未找到摄像头。连接后可重试，或长按画面继续。',
      NotReadableError: '摄像头正在被占用。请关闭占用它的程序后重试。',
      NotSupportedError: '浏览器暂时无法使用摄像头，长按画面也能继续。'
    };
    notify(messages[error.name] || (/[\u3400-\u9fff]/u.test(error.message) ? error.message : '手势开启失败，请重新开启或长按画面继续。'));
  },
  onFrame(frame) {
    drawHands(frame.landmarks);
    if (paused || cameraState !== 'active') return;
    const now = performance.now();
    const pointer = frame.pointer;
    const pose = frame.heart ? 'heart' : frame.mode;
    if (current.phase === 'complete') {
      if (!frame.heart) heartReleased = true;
      else if (heartReleased) {
        journey.replayDelivery();
        heartReleased = false;
      }
    }
    const last = previousHand;
    let boost = 0;
    if (last && pointer && now - last.time < 350 && last.count === frame.landmarks.length) {
      const elapsed = Math.max(40, now - last.time);
      if (last.pose === pose && pose === 'grow') boost = (last.pointer.y - pointer.y) * 1700 / elapsed;
      if (last.pose === pose && pose === 'tree') boost = Math.abs(last.x - frame.x) * 1200 / elapsed;
      if (!pointers.size && current.phase !== 'revealing' && !frame.heart) {
        scene.rotateBy((frame.x - last.x) * 3.4);
      }
    }
    if (!pointers.size) atmosphere.aim(pointer);
    if (frame.zoom !== null && !frame.heart && current.phase !== 'revealing' && current.step < 3) {
      setZoom(frame.zoom);
    }
    previousHand = pointer ? { pointer, pose, x: frame.x, time: now, count: frame.landmarks.length } : null;
    journey.setGesture(pose, now, boost);
    const hint = !pointer ? '请举起手' : current.needsRelease ? '先放松双手' :
      current.phase === 'revealing' ? '已完成' : current.charging ? '保持手势' :
        current.phase === 'complete' ? '握拳再种一次' : ['握拳','竖起食指','张开手掌','再竖起食指'][current.step];
    if (cameraStatus.textContent !== hint) cameraStatus.textContent = hint;
  }
});
cameraButton.addEventListener('click', async () => {
  if (['requesting','loading','active'].includes(cameraState)) return tracker.stop();
  try { await tracker.start(); } catch { /* The tracker reports errors for the active request. */ }
});

byId('guide-button').addEventListener('click', () => { guide.showModal(); syncPause(); });
byId('guide-close').addEventListener('click', () => guide.close());
guide.addEventListener('close', syncPause);
guide.addEventListener('click', event => { if (event.target === guide) guide.close(); });
const fullButton = byId('fullscreen-button');
fullButton.hidden = !document.fullscreenEnabled;
fullButton.addEventListener('click', async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch { notify('当前窗口无法全屏'); }
});
document.addEventListener('fullscreenchange', () => {
  if (document.fullscreenElement) label(fullButton, '退出全屏', 'exit-full');
  else label(fullButton, '全屏显示', 'full');
});
audioButton.hidden = typeof window.Audio !== 'function';
function musicError() {
  notify('暂时无法播放《雪花落进拿铁里》，请点扬声器重试。');
}
function startMusic() {
  music.start().catch(musicError);
}
for (const target of [canvas, action, cameraButton]) {
  target.addEventListener('pointerdown', event => {
    if (event.button === 0 && event.isPrimary) startMusic();
  });
  target.addEventListener('pointerup', event => {
    if (event.isPrimary && event.pointerType !== 'mouse') startMusic();
  });
  target.addEventListener('keydown', event => {
    if (!event.repeat && (event.key === ' ' || event.key === 'Enter')) startMusic();
  });
}
cameraButton.addEventListener('click', startMusic);
audioButton.addEventListener('click', async () => {
  audioButton.disabled = true;
  try { await music.toggle(); } catch { musicError(); }
  finally { audioButton.disabled = false; }
});

window.addEventListener('blur', clearControls);
document.addEventListener('visibilitychange', syncPause);
window.addEventListener('pageshow', event => { if (event.persisted) syncPause(); });
window.addEventListener('pagehide', event => {
  tracker.stop();
  clearControls();
  if (event.persisted) {
    music.setPaused(true);
    return;
  }
  cancelAnimationFrame(frameId);
  scene.destroy();
  gift.destroy();
  atmosphere.destroy();
  music.destroy();
});
animate(performance.now());
