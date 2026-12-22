// A chapter has two parts: the visitor controls growth, then a short
// reveal finishes the movement and hands control to the next gesture.
export const chapters = [
  {
    gesture: 'scatter', holdMs: 1150, revealMs: 3300,
    title: '今晚，许个愿吧', action: '长按播种',
    revealTitle: '一颗星，落进雪里'
  },
  {
    gesture: 'grow', holdMs: 3800, revealMs: 2900,
    title: '心愿悄悄发芽', action: '长按育树'
  },
  {
    gesture: 'tree', holdMs: 2050, revealMs: 1600,
    title: '愿你一路有光', action: '长按点灯'
  },
  {
    gesture: 'grow', alternateGesture: 'heart', holdMs: 1550, revealMs: 10800,
    title: '这份惊喜，留给你', action: '长按拆礼物',
    revealTitle: '听，雪夜里的铃声'
  }
];
export const deliveryDuration = chapters[3].revealMs / 1000;

export function createJourney() {
  let step = 0;
  let phase = 'waiting';
  let progress = 0;
  let reveal = 1;
  let gesture = null;
  let observedAt = -Infinity;
  let motionBoost = 0;
  let held = false;
  let pressedAt = 0;
  let lockPose = null;
  let releasedAt = null;
  let charging = false;
  let unlockPose = null;

  function matchesAction(pose) {
    if (!pose) return false;
    if (phase === 'complete') return pose === 'scatter';
    const chapter = chapters[step];
    return pose === chapter?.gesture || pose === chapter?.alternateGesture;
  }

  function setGesture(pose, time, boost = 0) {
    gesture = pose;
    observedAt = time;
    motionBoost = Math.min(1, Math.max(0, boost));
  }

  function clearInput() {
    held = false;
    gesture = null;
    observedAt = -Infinity;
    charging = false;
    motionBoost = 0;
    if (phase === 'complete') progress = 0;
  }

  function hold(active, time = performance.now()) {
    if (!active) held = false;
    else if (!held && phase !== 'revealing') {
      held = true;
      pressedAt = time;
    }
  }

  function tick(now, elapsedMs) {
    const pose = now - observedAt < 340 ? gesture : null;
    const replay = phase === 'complete';
    if (lockPose && pose !== lockPose) {
      releasedAt ??= now;
      if (now - releasedAt > 170) lockPose = null;
    } else releasedAt = null;

    if (phase === 'revealing') {
      reveal = Math.min(1, reveal + elapsedMs / chapters[step - 1].revealMs);
      if (reveal === 1) {
        phase = step === chapters.length ? 'complete' : 'waiting';
        // After lighting with a real open palm, a visitor may already have
        // folded it down to one finger. Charging still starts after the reveal.
        const foldedToPoint = step === 3 && unlockPose === 'tree' && pose === 'grow';
        lockPose = foldedToPoint ? null : pose;
        releasedAt = null;
      }
    } else {
      const cameraMatch = matchesAction(pose) && pose !== lockPose;
      charging = held || cameraMatch;
      if (charging) {
        const speed = cameraMatch && (step === 1 || step === 2) ? 1 + motionBoost : 1;
        // A short tap should not inadvertently move the seed when beginning a drag.
        const activeTime = held ? Math.max(0, Math.min(elapsedMs, now - pressedAt)) : elapsedMs;
        const duration = replay ? (held ? 1250 : 2200) : chapters[step].holdMs;
        progress = Math.min(1, progress + activeTime * speed / duration);
      } else if (replay) progress = 0;

      if (progress === 1) {
        progress = 0;
        held = false;
        charging = false;
        if (replay) {
          step = 0;
          phase = 'waiting';
          lockPose = pose;
          releasedAt = null;
        } else {
          unlockPose = cameraMatch ? pose : null;
          step++;
          phase = 'revealing';
          reveal = 0;
        }
      }
    }
    return {
      step, phase, progress, reveal, charging,
      needsRelease: !held && phase !== 'revealing' && pose !== null &&
        pose === lockPose && matchesAction(pose)
    };
  }
  function replayDelivery() {
    if (phase !== 'complete' || held) return;
    clearInput();
    phase = 'revealing';
    reveal = 0;
  }

  function unseal() {
    if (step === 4 && phase === 'revealing' && reveal * deliveryDuration >= 6.72) {
      reveal = Math.max(reveal, 7.6 / deliveryDuration);
    }
  }
  return { tick, setGesture, hold, clearInput, replayDelivery, unseal };
}
