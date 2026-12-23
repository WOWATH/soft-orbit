// The guide feeds poses to the same state machine as the live tracker.
// Use time within each chapter so the paw never gets ahead after a pause.
import { chapters } from './journey.js';

// The two index-finger cues have different actions in the bear's story.
const poses = ['fist', 'point', 'palm', 'gift'];
const waits = [1.28, 1.02, 1, 2.16];
const clamp = t => Math.max(0, Math.min(1,t));

// Keep the cue on screen while the bear lowers its paw, even after a pause.
const cues = [
  ['01 · 握紧拳头', '把星光种进雪里'],
  ['02 · 竖起食指', '向上抬，让树长大'],
  ['03 · 张开手掌', '挥挥手，点亮彩灯'],
  ['04 · 再竖起食指', '打开树下的礼物']
];
export function guideCaption({step, phase, reveal, deliveryTime}) {
  if (phase === 'waiting') return cues[step];
  if (step === 1) return reveal < .42 ? cues[0] : ['星光落地', '心愿悄悄发芽'];
  if (step === 2) return reveal < .23 ? cues[1] : ['枝叶舒展', '小树长大啦'];
  if (step === 3) return cues[2];
  if (deliveryTime < 1.1) return cues[3];
  if (deliveryTime < 5.15) return ['圣诞老人来啦', '礼物从天而降'];
  if (deliveryTime < 7.65) return ['雪夜来信', '信封里藏着祝福'];
  return ['圣诞快乐', '愿你岁岁平安'];
}

export function createDirector() {
  let entry = 0, last = -1, time = 0;
  return (state, seconds) => {
    time += seconds;
    const {step, progress, phase, reveal} = state;
    const active = phase === 'waiting';
    const index = active ? step : step - 1;
    if (index !== last) { entry = time; last = index; }
    const age = time - entry;
    const lifting = clamp((age - .18) / Math.min(.65, waits[index] - .22));
    const elapsed = active ? 0 : reveal * chapters[index].revealMs / 1000;
    // Raise the tucked paw before the bear starts waving at the sleigh.
    const greeting = step === 4 ? clamp((elapsed-1.66)/.54) : 0;
    const celebrate = greeting === 1;
    const amount = active ? lifting : greeting || 1 - clamp((elapsed - .28) / .65);
    const pose = greeting ? 'palm' : poses[index];
    const gesture = active && age >= waits[index] ? chapters[index].gesture : null;
    let focus = null;
    if (active && amount > .3) {
      if (!index) focus = {x:.5 + .145*Math.sin(6*age)*(1-progress), y:.37-.065*Math.cos(6*age)*(1-progress)};
      if (index === 1) focus = {x:.5+.09*Math.sin(9*progress), y:.68-.39*progress};
      if (index === 2) focus = {x:.5+.24*Math.sin(8*progress), y:.65-.41*progress};
      if (index === 3) focus = {x:.74, y:.64-.04*progress};
    }
    return {time, pose, amount, gesture, focus, progress:active ? progress : 1, celebrate};
  };
}
