import { flightPath, smooth } from './camera.js';

const TAU = Math.PI * 2;
const random = Math.random;

function glow(color, center) {
  const sprite = document.createElement('canvas');
  sprite.width = sprite.height = 96;
  const context = sprite.getContext('2d');
  const gradient = context.createRadialGradient(48, 48, 0, 48, 48, 48);
  gradient.addColorStop(0, center);
  gradient.addColorStop(.14, color + 'c9');
  gradient.addColorStop(.37, color + '4a');
  gradient.addColorStop(1, color + '00');
  context.fillStyle = gradient;
  context.fillRect(0, 0, 96, 96);
  return sprite;
}

function flare(ctx, x, y, size, opacity) {
  ctx.globalAlpha = opacity;
  ctx.fillStyle = '#fff5cd';
  ctx.beginPath();
  ctx.moveTo(x, y - size);
  ctx.lineTo(x + size * .12, y - size * .12);
  ctx.lineTo(x + size * .72, y);
  ctx.lineTo(x + size * .12, y + size * .12);
  ctx.lineTo(x, y + size);
  ctx.lineTo(x - size * .12, y + size * .12);
  ctx.lineTo(x - size * .72, y);
  ctx.lineTo(x - size * .12, y - size * .12);
  ctx.fill();
}

function light(ctx, sprite, x, y, radius, opacity, height = radius) {
  ctx.globalAlpha = opacity;
  ctx.drawImage(sprite, x - radius, y - height, radius * 2, height * 2);
}

// Paint a nearby snowbank once. Its crest sits just behind the seed in the
// same world plane as the root, independently of the far mountains.
function snowbank() {
  const surface = document.createElement('canvas');
  surface.width = 1500;
  surface.height = 380;
  const ctx = surface.getContext('2d');
  for (let layer = 0; layer < 3; layer++) {
    const base = 68 + 57 * layer;
    const tint = ctx.createLinearGradient(0, base, 0, base + 104);
    tint.addColorStop(0, ['#5d89a8','#34566f','#284661'][layer]);
    tint.addColorStop(.42, '#254863');
    tint.addColorStop(1, '#10293f');
    ctx.fillStyle = tint;
    ctx.beginPath();
    ctx.moveTo(0, 380);
    for (let i = 0; i <= 1500; i++) {
      const d = (i - 750) / 750;
      const ridge = base + 55 * d * d + 6 * Math.sin(d * 10 + layer * 3) + 2 * Math.sin(d * 27);
      ctx.lineTo(i, ridge + random() * 1.5);
    }
    ctx.lineTo(1500, 380);
    ctx.fill();
    ctx.fillStyle = '#deefff';
    for (let i = 0; i < 9500; i++) {
      const d = 2 * random() - 1;
      const r = .5 + 1.4 * random();
      ctx.globalAlpha = .18 * random() ** 3;
      ctx.fillRect((1 + d) * 750, base + 9 + 55 * d * d + random() * 72, r, r * .73);
    }
    ctx.globalAlpha = 1;
  }
  ctx.globalCompositeOperation = 'destination-in';
  const fade = ctx.createRadialGradient(750, 96, 35, 750, 96, 712);
  fade.addColorStop(0, '#fff');
  fade.addColorStop(.40, '#ffffffe3');
  fade.addColorStop(1, '#fff0');
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, 1500, 380);
  const tail = ctx.createLinearGradient(0, 113, 0, 380);
  tail.addColorStop(0, '#fff');
  tail.addColorStop(1, '#fff0');
  ctx.fillStyle = tail;
  ctx.fillRect(0, 0, 1500, 380);
  return surface;
}

export function createAtmosphere(sky, foreground, sceneFrame, landscape) {
  const back = sky.getContext('2d');
  const front = foreground.getContext('2d');
  const gold = glow('#ffc161', '#fffada');
  const frost = glow('#bbdcef', '#fff');
  const mint = glow('#6eeaba', '#daffd9');
  const drift = snowbank();
  let width, height, fieldTop, fieldHeight;
  let cursor = null;
  let lure = null;
  let streamPhase = 0;
  let focus = null;
  let sparks = [];
  let lastDraw = -1;
  const flakes = Array.from({length: 300}, () => ({
    x: random(), y: random(), drift: random() * TAU, depth: random() ** 2
  }));
  const stars = Array.from({length: 45}, () => ({
    x: random(), y: random() * .68, phase: random() * TAU, rate: .4 + random() * .6
  }));

  function resize() {
    width = sky.clientWidth;
    height = sky.clientHeight;
    fieldTop = sceneFrame.offsetTop;
    fieldHeight = sceneFrame.clientHeight;
    const ratio = Math.min(devicePixelRatio, width < 800 ? 1.75 : 1.25);
    for (const ctx of [back, front]) {
      ctx.canvas.width = Math.round(width * ratio);
      ctx.canvas.height = Math.round(height * ratio);
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      ctx.globalCompositeOperation = 'lighter';
    }
    lastDraw = -1;
  }
  const observer = new ResizeObserver(resize);
  observer.observe(sky);
  observer.observe(sceneFrame);
  resize();

  function aim(point) {
    if (!point) { cursor = null; return; }
    const x = point.x * width;
    const y = point.y * height;
    if (cursor) {
      const d = Math.hypot(x - cursor.x, y - cursor.y);
      if (d < 1) return;
      if (d < width * .35) {
        const n = Math.min(9, Math.ceil(d / 5));
        for (let i = 0; i < n; i++) {
          emit(cursor.x + (x - cursor.x) * i / n, cursor.y + (y - cursor.y) * i / n);
        }
      }
    }
    cursor = { x, y };
  }
  function emit(x, y, target = null) {
    if (sparks.length >= 150) return;
    sparks.push({
      x, y, age: 0, life: target ? .55 + .27 * random() : .42 + random() * .55,
      drift: random() * TAU, size: 2.3 + random() * 6, target,
      sprite: random() < .3 ? mint : gold
    });
  }
  function touch() {
    if (!cursor) return;
    for (let i = 0; i < 17; i++) emit(cursor.x, cursor.y);
  }

  // A four-point light with much softer secondary diffraction spikes.
  function starburst(x, y, unit, power, pulse) {
    if (power < .001) return;
    light(front, gold, x, y, unit * 3.6, power * .28);
    light(front, gold, x, y, unit * 1.32, power * .62);
    light(front, gold, x, y, unit * .57, power);
    light(front, frost, x, y, unit * .19, power);
    light(front, gold, x, y, unit * 3.3, power * .39, unit * .034);
    front.save();
    front.translate(x, y);
    front.rotate(.07 * pulse);
    for (let i = 0; i < 8; i++) {
      const length = unit * (i % 2 ? .54 : i % 4 ? 1.46 : 1.04);
      const radius = unit * (i % 2 ? .055 : .112);
      front.globalAlpha = power * (i % 2 ? .48 : .92);
      front.fillStyle = i % 2 ? '#ffd386' : '#fff9db';
      front.beginPath();
      front.moveTo(0, -radius);
      front.quadraticCurveTo(radius, -radius * .08, length, 0);
      front.quadraticCurveTo(radius, radius * .08, 0, radius);
      front.fill();
      front.rotate(Math.PI * .25);
    }
    front.restore();
  }

  const dust = Array.from({length: 2100}, () => ({
    u: random(), spin: random() * TAU, spread: random() ** 2, flicker: random() * 4 + 2,
    seed: random(), drift: random() - .5
  }));
  function speck(x, y, i, strength, shimmer, ctx = front, cool = false) {
    if (strength < .025 || x < 0 || x > width || y < 0 || y > height) return;
    const bright = i % 23 === 0;
    const size = bright ? 2.18 : .8 + 1.12 * shimmer;
    const color = cool || i%11===0 ? mint : gold;
    ctx.globalAlpha = Math.min(1,strength);
    ctx.fillStyle = i%4===0 ? '#fff9df' : color===mint ? '#88ffe1' : '#ffbb61';
    ctx.fillRect(x - size*.5, y - size*.5, size, size);
    if (bright) {
      light(ctx, color, x, y, 9 + 9 * shimmer, strength * .53);
      flare(ctx, x, y, 2 + 5 * shimmer, strength);
    } else if (i%5===0) light(ctx, color, x, y, 3 + 4 * shimmer, strength*.41);
  }

  // Two winding streams feed a single point. Tilt the plane of their orbits
  // towards the viewer and use the depth for both parallax and brightness.
  function galaxy(x, y, t, energy, opacity) {
    const radius = Math.min(width*.434,fieldHeight*.65)*(1-.77*energy)*opacity;
    const spin = t*.34 + 3.26*energy;
    const tilt = -.34 + .08*Math.sin(.44*t);
    const drift = t*.046 + energy*.64;
    const n = width < 550 ? 1240 : dust.length;
    light(front,mint,x,y,radius*.88,opacity*.11,radius*.52);
    // Put the faint, elliptic glow on the very same curves as the grains.
    for (let arm=0;arm<2;arm++) {
      for(let k=1;k<=76;k++){
        const u=k/77, a=spin+arm*Math.PI+6.4*(1-u);
        const r=radius*u/(1-.22*u*Math.sin(a));
        const dx=r*Math.cos(a);
        light(front,arm?gold:mint,x+dx,y+dx*tilt+r*.38*Math.sin(a),
          radius*(.067+.15*u), .046*opacity*(1-u*u));
      }
    }
    for (let i=0;i<n;i++) {
      const p=dust[i], u=(p.u-drift%1+1)%1;
      const a=spin+(i%2)*Math.PI+(1-u)*6.4+.085*p.drift;
      const z=Math.sin(a)*u, r=radius*u/(1-.22*z);
      const widthFactor=i%7===0 ? .65 : .21;
      const scatter=radius*(.014+u*widthFactor)*p.spread;
      let dx=r*Math.cos(a)+scatter*Math.cos(p.spin+t*.4);
      let dy=dx*tilt + r*.38*Math.sin(a)+scatter*Math.sin(p.spin+t*.4);
      if (lure) {
        const vx=lure.x-x-dx, vy=lure.y-y-dy;
        const tug=(1-smooth(0,15500,vx*vx+vy*vy))*lure.strength;
        dx+=tug*(vx*.62+vy*.55);
        dy+=tug*(vy*.62-vx*.55);
      }
      const blink=.5+.5*Math.sin(p.spin+t*p.flicker);
      const power=opacity*(.39+.6*blink)*(1-u**5)*(.83+.24*z)*smooth(0,fieldTop*.92,y+dy);
      speck(x+dx,y+dy,i,power,blink,front,i%2===0 && p.seed<.72);
    }
  }

  function drawStarlight({step, phase, reveal, camera, reduced}, t) {
    const {energy, flight, pull, focus, project} = camera;
    const x = focus.x, y = fieldTop + focus.y;
    const pulse = Math.sin(t * 2.1);
    const unit = Math.max(22, Math.min(59, fieldHeight * .094, width * .104));
    const fall = step === 0 ? 0 : step === 1 && phase === 'revealing' ? reveal : 1;
    const forming = 1 - smooth(0, .18, fall);
    const landing = smooth(.44, .52, fall) * (1 - smooth(.52, .72, fall));
    const ascending = smooth(.55, .95, fall);
    const brightness = 1 - smooth(.38, .92, pull);

    if (forming > 0) {
      galaxy(x,y,t,energy,forming);
    }
    if (!reduced && fall > 0 && fall < .74) {
      // Reproject the past orbit through the live camera rather than tracing
      // the star in screen coordinates, since the camera follows it down.
      for (let i = 0; i < 1280; i++) {
        const p = dust[i], age = p.u * .22;
        const then = fall - age;
        if (then < 0 || then > .52) continue;
        const pos = flightPath(smooth(0, .52, then));
        const spread = (.012 + .14 * p.u) * p.spread;
        const a = p.spin + t * 2.4, w = p.u * (.036+.038*p.seed);
        const turn = p.u*16 + t*2.6 + (i%3)*TAU/3;
        const tail = project(pos.x + Math.cos(a) * spread + w*Math.sin(turn),
          pos.y + Math.sin(a) * spread, pos.z + w*Math.cos(turn));
        const fade=smooth(-fieldTop*.66,fieldTop*.24,tail.y);
        speck(tail.x, fieldTop + tail.y, i, (1 - p.u) * .86*fade, .75, front, i%3===1);
        if (i%11===0) light(front,gold,tail.x,fieldTop+tail.y,23,.107*(1-p.u)*fade);
      }
    }
    if (!reduced && fall >= .52 && fall < .96) {
      const age = (fall - .52) / .44;
      const radius = Math.min(width * .5, fieldHeight * .57);
      for (let i = 0; i < 540; i++) {
        const p = dust[i];
        const wave = i%3===0;
        const r = radius * age * (1.73 - .6 * age) * (wave ? .92+p.spread*.08 : .23 + .8 * p.u);
        const h = radius * age * (1 - age) * p.spread * (wave ? .05 : 1.32);
        speck(x + r * Math.cos(p.spin), fieldTop + camera.ground + r * .15 * Math.sin(p.spin) - h,
          i, (1 - age) ** .86, p.u, front, wave);
      }
    }
    if (ascending && brightness) {
      const size = Math.min(fieldHeight, width);
      for (let i = 0; i < 154; i++) {
        const p = dust[i], u = (p.u + t * .36) % 1;
        const a = p.spin + u * 2 + t * .8;
        const w = u * size * (.035 + .11 * p.spread);
        speck(x + w * Math.cos(a), y + u * size * (.17 + .05 * Math.sin(a)), i,
          (1 - u) * ascending * brightness * .86, p.spread);
      }
    }
    const radius = unit * ((.86 + .13 * pulse + energy * .28) * (1 - ascending * .76) + landing * .42);
    starburst(x, y, radius, brightness * (1 - .28 * ascending), pulse);
  }

  let crownedAt = null;
  function canopy(story, t, target) {
    const {step, phase, camera, reduced, deliveryTime} = story;
    const {project, lights, crown, pull, scale} = camera;
    if (lights < 2.4) crownedAt = null;
    if (!step || reduced || (step === 1 && phase === 'revealing' && story.reveal < .75)) return;
    const unfolding = 1 - pull;
    const seed = step === 1 && phase === 'revealing' ? smooth(.75,1,story.reveal) : 1;
    const fade = step === 4 ? 1 - .76*smooth(0,1.9,deliveryTime) : 1;
    const n = (width<560 ? 540 : 870) * (step===4 ? .5+.5*fade : 1);
    const glow = .51*unfolding + .33 + .17*smooth(0,1,lights);
    const peak = Math.max(.03, crown);
    const wind = .19*t + .35*camera.turn;
    // Grains run up two helices. Project the far half behind the needles
    // and the near half in front so they wrap around the growing crown.
    for (let i=0;i<n;i++) {
      const p=dust[i];
      const u=(p.u + streamPhase + .18*(step===1?story.progress:1))%1;
      const h=u*peak;
      const loose=i%5===0;
      const lane=i%3 === 1;
      const a=wind+u*(10.3+unfolding*2.9)+(lane?Math.PI:0)+p.drift*.19;
      const r=(.611+.35*pull)*Math.min(.84,.24+peak*.6)*Math.pow(1-u,.76);
      const spread=(.025+.11*(1-u))*(loose?2.9:1)*p.spread*Math.min(peak*2,1);
      const z=r*Math.sin(a), side=r*Math.cos(a);
      const v=project(side+spread*Math.sin(p.spin+t),h+spread*Math.cos(p.spin+t),z);
      const y=fieldTop+v.y;
      if (y<fieldTop-5 || y>fieldTop+fieldHeight) continue;
      const blink=.5+.5*Math.sin(p.flicker*t+p.spin);
      const arc=.55+.45*Math.cos(7*u-t*1.5);
      const strength=glow*seed*fade*(.32+.64*blink)*(.55+.63*arc)*smooth(0,.08,u)*(1-smooth(.91,1,u));
      speck(v.x,y,i,strength,blink,z>0 && step<4 ? front : back,lane);
    }
    if (lights>0 && lights<2.28 && target) {
      const rise = smooth(0,.2,lights)*(1-smooth(1.98,2.28,lights));
      const y=fieldTop+target.y;
      starburst(target.x,y,Math.min(17,scale*.07),rise*.74,t);
    }
    if (lights>=2.4) {
      crownedAt ??= t;
      const age=t-crownedAt;
      const pos=project(0,2.018,0), y=fieldTop+pos.y;
      const size=Math.min(1,scale/238);
      const shine=smooth(0,.48,age)*fade;
      light(back,gold,pos.x,y,104*size,shine*(.39+.07*Math.sin(t*2)));
      if (age<2.45) {
        starburst(pos.x,y,54*size,Math.sin(Math.PI*smooth(0,1.18,age))*.68,t);
        for(let i=0;i<480;i++) {
          const p=dust[i];
          const u=(age-p.seed*.37)/1.98;
          if(u<0 || u>1) continue;
          const d=(.22+.78*p.u)*(1-(1-u)**3)*size;
          const x=pos.x+Math.cos(p.spin)*d*205;
          const fy=y+size*220*u*u+Math.sin(p.spin)*d*103;
          if (fy<fieldTop+12) continue;
          speck(x,fy,i,(1-u)*smooth(0,.10,u),p.u);
        }
      }
    }
    // Warm pinpricks rising from the snow, each at its own depth.
    if(pull>0){
      for(let i=0;i<175;i++) {
        const p=dust[i];
        const u=(p.u+t*(.065+.14*p.seed))%1;
        const a=p.spin+wind*.72;
        const r=(.56+.7*p.spread)*(1-.39*u);
        const v=project(r*Math.cos(a)+.057*Math.sin(5*u+p.spin),1.94*u,r*Math.sin(a));
        const amount=Math.sin(Math.PI*u)*pull*fade;
        const twinkle=.5+.5*Math.cos(t*p.flicker+p.spin);
        if(i%5===0) light(back, i%2?gold:mint,v.x,fieldTop+v.y,5+11*p.u,amount*twinkle*.31);
        speck(v.x,fieldTop+v.y,i,amount*(.17+.58*twinkle),twinkle,back,i%3===1);
      }
    }
  }

  function snow(t, dt, motion, camera) {
    const wind = Math.cos(t * .25) * 8;
    const count = Math.max(68, Math.min(300, width * height / 4700));
    for (let i = 0; i < count; i++) {
      const flake = flakes[i];
      if (motion) {
        flake.x += dt * (wind + (6 + flake.depth * 7) * Math.sin(t * .51 + flake.drift)) / width;
        flake.y += dt * (11 + flake.depth * 40) / height;
        if (flake.y > 1.03) { flake.y = -.025; flake.x = random(); }
        if (flake.x < -.02) flake.x += 1.04;
        if (flake.x > 1.02) flake.x -= 1.04;
      }
      const parallax = .32 + flake.depth * 1.42;
      const x = ((flake.x + camera.backdropX * parallax + 1.06) % 1.04 - .02) * width;
      const y = ((flake.y + camera.backdropY * parallax + 1.06) % 1.04 - .02) * height;
      const opacity = .32 + .13 * Math.sin(t * .8 + flake.drift);
      if (flake.depth > .83) {
        light(back, frost, x, y, 4 + 12 * (flake.depth - .83), opacity * .72);
      } else {
        back.fillStyle = '#e0f6ff';
        back.globalAlpha = opacity + .17 * flake.depth;
        back.beginPath();
        back.arc(x, y, .55 + flake.depth * 1.35, 0, TAU);
        back.fill();
      }
    }
    for (const star of stars) {
      const pulse = Math.max(0, Math.sin(t * star.rate + star.phase)) ** 12;
      if (pulse < .025) continue;
      const x = (star.x + camera.backdropX * .6) * width, y = (star.y + camera.backdropY * .6) * height;
      light(back, gold, x, y, 9, pulse * .22);
      flare(back, x, y, 1 + 4 * pulse, pulse * .76);
    }
  }
  function draw(story, target) {
    const {step, progress, time, camera, charging, reduced} = story;
    if (!camera.focus) return;
    const dt = lastDraw < 0 ? 0 : time - lastDraw;
    lastDraw = time;
    const t = reduced ? 0 : time;
    streamPhase=(streamPhase+dt*(.055+.095*(1-camera.pull)))%1;
    if (reduced) lure=null;
    else if (cursor) {
      lure ??= {x:cursor.x,y:cursor.y,strength:0};
      const follow=1-Math.exp(-dt*16);
      lure.x+=(cursor.x-lure.x)*follow;
      lure.y+=(cursor.y-lure.y)*follow;
      lure.strength+=(1-lure.strength)*follow;
    } else if (lure) {
      lure.strength*=Math.exp(-dt*6);
      if (lure.strength<.01) lure=null;
    }
    back.clearRect(0, 0, width, height);
    front.clearRect(0, 0, width, height);
    const {backdropX, backdropY, backdropZoom} = camera;
    const transform = backdropZoom === 1 ? 'none' :
      'translate3d(' + backdropX * 100 + '%, ' + backdropY * 100 + '%, 0) scale(' + backdropZoom + ')';
    if (landscape.style.transform !== transform) landscape.style.transform = transform;
    const ground = fieldTop + camera.ground;
    const rootX = width * .5 - camera.pan * camera.scale;
    const size = Math.min(camera.scale, width * .86);
    const visible = 1 - smooth(.86, 1.04, camera.ground / fieldHeight);
    const groundLight = camera.groundLight * (step === 1 ? visible : 1);
    if (visible && step > 0 && camera.pull < 1 && !reduced) {
      const span = Math.min(camera.scale * 2.25, width * 2.3);
      back.globalCompositeOperation = 'source-over';
      back.globalAlpha = .86 * visible * (1 - camera.pull) * smooth(.20, .40, step === 1 ? story.reveal : 1);
      back.drawImage(drift, rootX - span * .5, ground - span * .067, span, span * .254);
      back.globalCompositeOperation = 'lighter';
    }
    snow(t, dt, !reduced, camera);
    const lit = step > 2 ? 1 : step === 2 ? progress : 0;
    light(back, mint, rootX, ground - 2, size * 1.14, groundLight * (.13 + lit * .08), size * .18);
    light(back, gold, rootX, ground, size * .78, groundLight * (.17 + lit * .23), size * .07);
    if (step === 1 && groundLight > 0) {
      light(back, gold, rootX, ground, size * .19, groundLight * .47, size * .028);
      light(back, mint, rootX, ground, size * .08, groundLight * .38, size * .014);
    }
    if (step > 0) {
      const growing = step === 1 ? .2 + progress * .69 : 1;
      light(back, mint, rootX, ground - size * .7 * growing, size * .75 * growing, .08 * groundLight, size * 1.1 * growing);
    }
    if (step < 2 || (step === 2 && camera.pull < 1)) drawStarlight(story, t);
    canopy(story, t, target);
    if (reduced) { sparks.length = 0; return; }

    // In-flight specks finish at their own chapter's destination.
    if (target) {
      if (focus?.step !== step) focus = {step};
      focus.x = target.x;
      focus.y = fieldTop + target.y;
    }
    const pointer = cursor || { x: width / 2, y: Math.min(ground + 9, fieldTop + fieldHeight * .94) };
    const feeding = charging && story.phase === 'waiting' && target;
    if (feeding) {
      for (let i = 0; i < Math.min(4, Math.ceil(dt * 80)); i++) emit(pointer.x, pointer.y, focus);
      // A smaller stream connects a moving fingertip to the next light.
      const vx=focus.x-pointer.x, vy=focus.y-pointer.y;
      const distance=Math.hypot(vx,vy);
      if (distance>30) {
        const reach=Math.min(49,distance*.138);
        for(let i=0;i<145;i++) {
          const p=dust[i], u=(p.u+time*1.37)%1;
          const bend=Math.sin(u*Math.PI);
          const side=reach*bend*(Math.sin(u*8-time*4+(i%2)*Math.PI)+p.drift*.65);
          const x=pointer.x+vx*u+side*vy/distance;
          const y=pointer.y+vy*u-side*vx/distance;
          speck(x,y,i,bend*(.28+.59*p.seed),p.spread,front,i%2===0);
        }
      }
      light(front, gold, pointer.x, pointer.y, 35, .3);
      flare(front, pointer.x, pointer.y, 8, .95);
      light(front, step === 1 ? mint : gold, focus.x, focus.y, 23, .52);
      flare(front, focus.x, focus.y, 5 + 2 * Math.sin(time * 8), .88);
    }
    for (const spark of sparks) {
      spark.age += dt;
      const u = Math.min(1, spark.age / spark.life);
      const bend = Math.sin(u * Math.PI);
      let x, y;
      if (spark.target) {
        const arc = Math.min(160, width * .21);
        x = spark.x + (spark.target.x - spark.x) * u + bend * arc * Math.cos(spark.drift + u * 2);
        y = spark.y + (spark.target.y - spark.y) * u - bend * arc * .72;
      } else {
        x = spark.x + u * 24 * Math.sin(spark.drift);
        y = spark.y + u * 24 * Math.cos(spark.drift) + u * u * 36;
      }
      light(front, spark.sprite, x, y, spark.size, (spark.target ? bend : 1 - u) * .8);
      if (spark.size > 7.3) flare(front, x, y, 4.5 * (1 - u), .9 * (1 - u));
    }
    if (sparks.length) sparks = sparks.filter(spark => spark.age < spark.life);
  }
  function pointer() {
    if (!cursor || fieldHeight < 1 || width < 1) return null;
    return { x: cursor.x * 2 / width - 1, y: 1 - (cursor.y - fieldTop) * 2 / fieldHeight };
  }
  return { aim, touch, draw, pointer, destroy: () => observer.disconnect() };
}
