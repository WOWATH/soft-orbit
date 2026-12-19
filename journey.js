// A chapter has two parts: the visitor controls growth, then a short
// reveal finishes the movement and hands control to the next gesture.
export const chapters = [
  {
    gesture: 'scatter', holdMs: 1150, revealMs: 3300,
    title: '种下一棵圣诞树', action: '长按播种',
    hint: '握拳聚拢星尘，让种子落进雪里',
    revealTitle: '雪地里冒出了新芽', revealHint: '一颗小小的心愿，悄悄扎下了根'
  },
  {
    gesture: 'grow', holdMs: 3800, revealMs: 2900,
    title: '让小树慢慢长大', action: '长按育树',
    hint: '竖起食指，向上抬手能让小树长得更快',
    revealTitle: '新枝迎着雪花舒展', revealHint: '最后一簇松针，长到了树梢'
  },
  {
    gesture: 'tree', holdMs: 2050, revealMs: 1600,
    title: '为它点一树星光', action: '长按点灯',
    hint: '张开五指，轻轻挥动手掌点亮彩灯',
    revealTitle: '树顶的星星亮了', revealHint: '看看树下，多了一份什么？'
  },
  {
    gesture: 'grow', alternateGesture: 'heart', holdMs: 1550, revealMs: 10800,
    title: '拆开树下的礼物', action: '长按拆礼物',
    hint: '单手竖起食指解开丝带，也可以双手比心',
    revealTitle: '来自圣诞老人的信', revealHint: '一张贺卡，带着雪夜的祝福'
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
