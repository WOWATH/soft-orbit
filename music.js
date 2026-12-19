const bellInterval = .69;
const hz = note => 440 * 2 ** ((note - 69) / 12);

// Each milestone is expressed in the progress of its own animation.
const waitCues = [
  [],
  [[0.27, [60]], [0.60, [64]], [0.87, [67, 72]]],
  [[0.23, [72]], [0.52, [76]], [0.83, [79, 84]]],
  [[0.38, [67]], [0.80, [71, 74]]],
];
const revealCues = [
  [],
  [[0.52, [48, 60]], [0.70, [67, 72]]],
  [[0.48, [60, 67]], [0.92, [72, 76]]],
  [[0.62, [79, 84, 88]]],
];

// Seconds in the delivery, notes, pan and touch. The falling pairs reverse
// direction for the letter that lifts out of the stream of presents.
const deliverySeconds = 10.8;
const deliveryNotes = [
  [.33, [48, 55, 64], .24, .061],
  [2.50, [79, 76], -.46, .035],
  [3.45, [84, 79], -.24, .036],
  [4.40, [76, 79, 84], .06, .041],
  [5.45, [81, 76], .37, .035],
  [6.90, [67, 72], 0, .038],
  [8.91, [60, 67, 72], -.08, .055],
  [9.90, [76, 79, 84], .08, .054],
];

export function createMusic(onChange = () => {}) {
  let song, ctx, mix, paper;
  let enabled = false, muted = false, paused = false, destroyed = false;
  let suspendTimer, revision = 0;
  let charge, chargeLevel = 0, stageKey = '', highWater = 0;

  function stereo(node, pan) {
    if (!ctx.createStereoPanner) { node.connect(mix); return node; }
    const position = ctx.createStereoPanner();
    position.pan.value = pan;
    node.connect(position).connect(mix);
    return position;
  }

  function initialize() {
    // Stream the full song without decoding six minutes of PCM into memory.
    // Keep the score separate from the Web Audio effects and their reverb.
    song = new Audio('./latte.mp3');
    song.loop = true;
    song.volume = .56;
    song.onerror = () => { if (!destroyed && enabled) stop(); };
    const Context = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!Context) return;
    try { ctx = new Context({ latencyHint: 'interactive' }); }
    catch { return; } // Music can still play without the optional chimes.
    mix = ctx.createGain();
    mix.gain.value = 0;
    mix.connect(ctx.destination);
    // Two quiet, single reflections give the dry tines a sense of distance.
    for (const [delayTime, volume] of [[0.113, 0.14], [0.237, 0.075]]) {
      const delay = ctx.createDelay(1);
      delay.delayTime.value = delayTime;
      const gain = ctx.createGain();
      gain.gain.value = volume;
      mix.connect(delay).connect(gain).connect(ctx.destination);
    }
  }

  function voice(frequency, when, length, attack, level, type, pan) {
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = type;
    osc.frequency.value = frequency;
    osc.connect(env);
    const out = stereo(env, pan);
    const peak = when + attack;
    env.gain.setValueAtTime(0.00001, when);
    env.gain.exponentialRampToValueAtTime(level, peak);
    env.gain.exponentialRampToValueAtTime(0.00001, when + length);
    osc.onended = () => {
      osc.disconnect();
      env.disconnect();
      if (out !== env) out.disconnect();
    };
    osc.start(when);
    osc.stop(when + length + 0.02);
  }

  function tine(note, when, level, pan = 0, length = 1.8) {
    const frequency = hz(note);
    voice(frequency, when, length, 0.008, level, 'sine', pan);
    voice(frequency * 2.718, when, length * 0.22, 0.004, level * 0.19, 'sine', pan);
  }

  function jingle(when, pass) {
    const pan = 1.62 * (pass - .5);
    const level = .005 + .018 * Math.sin(Math.PI * pass) ** 2;
    const pitch = hz(84) * (1.014 - .028 * pass);
    // Two moving clappers, with an inharmonic rim that dies away first.
    voice(pitch, when, .42, .003, level, 'sine', pan);
    voice(pitch * 2.41, when, .23, .002, level * .51, 'sine', pan);
    voice(pitch * 1.52, when + .026, .32, .004, level * .68, 'sine', pan);
    voice(pitch * 1.98, when + .152, .27, .003, level * .64, 'sine', pan);
    voice(pitch * 3.19, when + .16, .16, .002, level * .24, 'sine', pan);
  }

  function rustle(when, length, frequency, level, pan) {
    if (!paper) {
      paper = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * .48), ctx.sampleRate);
      const data = paper.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    const source = ctx.createBufferSource();
    source.buffer = paper;
    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.Q.value = .8;
    band.frequency.setValueAtTime(frequency, when);
    band.frequency.exponentialRampToValueAtTime(frequency * .57, when + length);
    const env = ctx.createGain();
    env.gain.setValueAtTime(.00001, when);
    env.gain.exponentialRampToValueAtTime(level, when + length * .15);
    env.gain.exponentialRampToValueAtTime(.00001, when + length);
    source.connect(band).connect(env);
    const out = stereo(env, pan);
    source.onended = () => {
      source.disconnect();
      band.disconnect();
      env.disconnect();
      if (out !== env) out.disconnect();
    };
    source.start(when, Math.random() * (.48 - length), length);
  }

  function delivery(previous, seconds) {
    // Only trigger crossings, including after a pause or a replay. Skip
    // stale beats instead of stacking them when a frame was delayed.
    const crossed = at => previous < at && at <= seconds && seconds - at < .17;
    const now = ctx.currentTime + .01;
    for (let at = 1.02; at < 7.3; at += bellInterval) {
      if (crossed(at)) jingle(now, (at - 1) / 6.3);
    }
    for (const [at, notes, pan, level] of deliveryNotes) {
      if (!crossed(at)) continue;
      const card = at > 8.9;
      notes.forEach((note, i) => {
        const offset = (i - (notes.length - 1) / 2) * .12;
        tine(note, now + i * (card ? .16 : .095), level, pan + offset, card ? 2.7 : 1.35);
      });
    }
    if (crossed(7.65)) {
      rustle(now, .069, 2650, .10, 0);
      voice(345, now + .005, .12, .003, .052, 'triangle', 0);
    }
    if (crossed(8.05)) {
      rustle(now, .34, 1850, .044, -.15);
      rustle(now + .13, .37, 1260, .047, .12);
    }
    if (crossed(8.89)) rustle(now, .46, 1560, .038, 0);
  }

  function setCharge(level) {
    if (!ctx || (!charge && level <= 0)) return;
    const now = ctx.currentTime;
    if (level <= 0) {
      const fading = charge;
      fading.gain.gain.cancelScheduledValues(now);
      fading.gain.gain.setTargetAtTime(0, now, 0.045);
      fading.osc.stop(now + 0.24);
      charge = null;
      chargeLevel = 0;
      return;
    }
    if (!charge) {
      const osc = ctx.createOscillator(), gain = ctx.createGain();
      gain.gain.value = 0;
      osc.frequency.value = hz(48);
      osc.connect(gain).connect(mix);
      osc.onended = () => { osc.disconnect(); gain.disconnect(); };
      osc.start();
      charge = { osc, gain };
    }
    if (Math.abs(level - chargeLevel) < 0.015) return;
    chargeLevel = level;
    charge.osc.frequency.setTargetAtTime(hz(48) * (1 + level * 0.5), now, 0.10);
    charge.gain.gain.setTargetAtTime(0.015 + 0.038 * level, now, 0.09);
  }

  function update({ step, phase, progress, reveal, charging }) {
    if (destroyed) return;
    const key = step + '/' + phase;
    if (key !== stageKey) { stageKey = key; highWater = 0; }
    const audible = enabled && !paused && ctx?.state === 'running';
    const revealing = phase === 'revealing';
    const value = revealing ? reveal : progress;
    if (revealing && step === 4 && audible && value > highWater) {
      delivery(highWater * deliverySeconds, value * deliverySeconds);
    }
    const cues = revealing ? revealCues[step] : phase === 'waiting' ? waitCues[step] : [];
    let latest;
    for (const [at, notes] of cues || []) {
      if (highWater < at && value >= at) latest = notes;
    }
    highWater = Math.max(highWater, value);
    setCharge(audible && charging && step === 0 && phase === 'waiting' ? progress : 0);
    if (!audible || !latest) return;
    latest.forEach((note, i) => {
      const time = ctx.currentTime + 0.012 + i * .081;
      tine(note, time, revealing ? 0.085 : 0.047, (i - (latest.length - 1) / 2) * .20, 1.7);
    });
  }

  function pauseAudio() {
    song?.pause();
    if (!ctx) return;
    setCharge(0);
    mix.gain.cancelScheduledValues(ctx.currentTime);
    mix.gain.setTargetAtTime(0, ctx.currentTime, .025);
    suspendTimer = setTimeout(() => {
      if (ctx?.state === 'running') ctx.suspend().catch(() => {});
    }, 175);
  }

  function stop() {
    ++revision;
    clearTimeout(suspendTimer);
    enabled = false;
    pauseAudio();
    onChange(false);
  }

  async function play() {
    const version = ++revision;
    clearTimeout(suspendTimer);
    try {
      if (!song) initialize();
      else if (song.error) song.load();
      if (!enabled) {
        enabled = true;
        onChange(true);
      }
      // Both calls must happen inside the gesture, before the first await.
      const playing = song.play();
      if (ctx) {
        ctx.resume().catch(() => {});
        mix.gain.cancelScheduledValues(ctx.currentTime);
        mix.gain.setTargetAtTime(.46, ctx.currentTime, .07);
      }
      await playing;
    } catch (error) {
      // A pending play can be superseded by hiding the page or muting it.
      if (version !== revision || destroyed) return enabled;
      stop();
      throw error;
    }
    return enabled;
  }

  return {
    async start() {
      if (destroyed || paused || muted || enabled) return enabled;
      return play();
    },
    async toggle() {
      if (destroyed) return false;
      muted = enabled;
      if (muted) {
        stop();
        return false;
      }
      if (paused) {
        enabled = true;
        onChange(true);
        return true;
      }
      return play();
    },
    setPaused(value) {
      if (destroyed || paused === value) return;
      paused = value;
      if (!enabled) return;
      if (paused) {
        ++revision;
        pauseAudio();
      } else play().catch(() => {});
    },
    update,
    destroy() {
      if (destroyed) return;
      destroyed = true;
      ++revision;
      enabled = false;
      clearTimeout(suspendTimer);
      if (song) {
        song.onerror = null;
        song.pause();
        song.removeAttribute('src');
        song.load();
      }
      setCharge(0);
      if (ctx && ctx.state !== 'closed') ctx.close().catch(() => {});
    },
  };
}
