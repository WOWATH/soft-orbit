// The guide feeds poses to the same state machine as the live tracker.
// Use time within each chapter so the paw never gets ahead after a pause.
import { chapters } from './journey.js';

const poses = ['fist', 'point', 'palm', 'point'];
const prompts = ['握拳', '竖起食指', '张开手掌', '再竖起食指'];
const waits = [1.28, 1.02, 1, 2.16];
const clamp = t => Math.max(0, Math.min(1,t));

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
    const celebrate = step === 4 && elapsed > 2.2;
    const amount = active ? lifting : 1 - clamp((elapsed - .28) / .65);
    const pose = poses[index];
    const gesture = active && age >= waits[index] ? chapters[index].gesture : null;
    let focus = null;
    if (active && amount > .3) {
      if (!index) focus = {x:.5 + .145*Math.sin(6*age)*(1-progress), y:.37-.065*Math.cos(6*age)*(1-progress)};
      if (index === 1) focus = {x:.5+.09*Math.sin(9*progress), y:.68-.39*progress};
      if (index === 2) focus = {x:.5+.24*Math.sin(8*progress), y:.65-.41*progress};
      if (index === 3) focus = {x:.74, y:.64-.04*progress};
    }
    return {time, pose, amount, gesture, focus, progress:active ? progress : 1, celebrate,
      label:active ? prompts[index] : (step === 4 ? (elapsed > 7.6 ? '圣诞快乐' : '雪夜来信') : ['星光落地','枝叶舒展','星星亮了'][index])};
  };
}
