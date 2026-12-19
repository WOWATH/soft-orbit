// Camera and light share world coordinates with the tree. The travelled
// distance is driven by the chapter, so letting go also stops the dolly.
const mix = (a, b, t) => a + (b - a) * t
const PI = Math.PI
const pitch = .137
const up = Math.sqrt(1 - pitch * pitch)
export function smooth(lo, hi, value) {
  const t = Math.min(1, Math.max(0, (value - lo) / (hi - lo)))
  return t * t * (3 - 2 * t)
}

export function flightPath(f) {
  const arc = Math.sin(PI * f)
  return {
    x: arc * (.06 + .43 * Math.sin(2 * PI * f)),
    y: mix(2.46, .014, f),
    z: .13 * arc
  }
}

// The tree and the letter share one composition, including while resizing.
export function deliveryLayout(width, height, seconds, reduced) {
  const wide = width > 520 && width / height > 1.45;
  const approach = smooth(4.85, 6.92, seconds);
  const sky = reduced ? 0 : smooth(.36, 2.18, seconds) * (1 - smooth(5.06, 7.15, seconds));
  const shift = wide ? .225 * approach : 0;
  return {
    wide, approach, sky,
    rootX: width * (.5 - shift),
    centerX: width * (wide ? .683 : .5),
    centerY: height * (wide ? .492 : .514),
    paperWidth: Math.min(wide ? .455 * width : .905 * width, height * .886, 630),
    treeScale: 1 - .416 * sky - (wide ? .10 : .12) * approach
  }
}

// At a fixed focal length the image scale varies inversely with distance.
function dolly(a, b, t) {
  return 1 / mix(1 / a, 1 / b, t)
}

export function frameStory(sequence, width, height, zoom, time, reduced) {
  const { step, charge, reveal, treeSize, treeAge } = sequence
  const dropping = step === 1 && reveal < 1
  const following = step === 1 && !dropping
  const crowning = step === 2 && reveal < 1
  const casting = step === 0
  const energy = casting ? charge : 1
  const flight = casting ? 0 : dropping ? smooth(0, .52, reveal) : 1
  const sprout = sequence.sproutSize
  const growth = casting || dropping ? 0 : following ? charge : 1
  const pull = step < 2 ? 0 : crowning ? smooth(.23, 1, reveal) : 1
  const rise = smooth(.05, 1, treeAge)
  const full = Math.min(height * .415, width * .60)
  const close = Math.min(height * 1.43, width * 1.26)
  const wide = full * zoom
  const star = flightPath(flight)
  const approach = mix(.96, 1.2, smooth(0, 1, energy))
  let ground = height * .91
  let scale = wide, pan = 0, orbit = 0
  let backdropZoom = 1, backdropX = 0, backdropY = 0
  if (casting) {
    const drift = reduced ? 0 : (1 - energy)
    star.x = .048 * Math.sin(time * .77) * drift
    star.y += -.11 * (1 - energy) + .025 * Math.sin(time * 1.31) * drift
  } else if (flight === 1 && step <= 2) {
    // A single spark travels out of the soil, then stays on the leader.
    const bud = (.382 + 1.81 * treeAge) * treeSize
    star.y = mix(.014 + .237 * sprout, Math.min(1.942, bud), smooth(.105, .31, growth))
    const winding = Math.sin(PI * smooth(.1, 1, treeAge))
    star.x = .039 * winding * Math.cos(treeAge * 23)
    star.z = .039 * winding * Math.sin(treeAge * 23)
  }

  if (reduced) {
    // Keep a stationary camera and a short, straight path.
    star.x = star.z = 0
    if (casting || dropping) star.y = Math.min(star.y, .014 + (1 - flight) * 1.18 + .237 * sprout)
  } else if (casting || dropping) {
    const near = close * Math.pow(zoom, .35)
    scale = dolly(full * approach * Math.pow(zoom, .48), near, flight)
    const framing = mix(.365, .695, flight)
    const initialY = casting ? 2.35 + .11 * energy : 2.46
    ground = height * (framing + .08 * sprout) + mix(initialY, .014, flight) * scale * up
    pan = star.x * .49
    // The distant treeline sweeps upward more slowly than the falling spark.
    backdropZoom = mix(1.22 + .055 * energy, 1.41, flight)
    backdropY = mix(.078, -.178, flight) + .041 * sprout
    backdropX = -.085 * pan
  } else if (following || crowning) {
    const near = close * Math.pow(zoom, .35) * (1 - .21 * smooth(.19, .92, growth))
    scale = dolly(near, wide, pull)
    // Pan up as the leader grows out of the seedling framing. During the
    // pullback, interpolate the tip in screen space so it never leaves frame.
    const start = height * .775 + .014 * scale * up
    const endTip = height * .91 - star.y * up * wide
    const track = mix(.335 * height, endTip, pull) + star.y * scale * up
    const blend = height * .09
    const delta = Math.max(0, blend - Math.abs(track - start))
    ground = mix(Math.max(start, track) + delta * delta / (4 * blend), track, pull)
    orbit = 1.05 * rise + .59 * pull
    pan = .055 * Math.sin(2 * PI * rise) * (1 - pull)
    backdropZoom = mix(1.41 - .08 * rise, 1, pull)
    backdropY = mix(mix(-.137, .128, rise), 0, pull)
    backdropX = -.041 * Math.sin(PI * rise) * (1 - pull)
  } else {
    orbit = 1.64
  }

  if (step === 4) {
    const layout = deliveryLayout(width, height, sequence.deliveryTime, reduced)
    scale *= layout.treeScale
    pan = (width * .5 - layout.rootX) / scale
    backdropZoom = 1 + .095 * layout.sky
    backdropY = .044 * layout.sky
  }

  const pivot = (ground - height * .5) / (up * scale)
  const depth = scale / wide
  // Same projection as the particle shader and the 2D fallback.
  function project(x, y, z = 0) {
    const unit = scale * 5.9 / (5.9 - .62 * z * depth)
    return { x: width * .5 + (x - pan) * unit, y: height * .5 - ((y - pivot) * up - z * pitch) * unit }
  }
  const focus = project(star.x, star.y, star.z)
  return {
    scale, ground, pivot, pan, depth, orbit, project, focus, crown: star.y, flight, energy,
    pull, backdropX, backdropY, backdropZoom,
    groundLight: step === 0 ? 0 : dropping ? smooth(.34, .54, reveal) : 1
  }
}
