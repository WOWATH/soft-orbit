// Illustrated bear for the 4:3 gesture window. No camera or media input.
const mix = (a, b, u) => a + (b - a) * u;
const clamp = n => Math.max(0, Math.min(1, n));
const ease = n => clamp(n) ** 2 * (3 - 2 * clamp(n));
const tau = Math.PI * 2;

export function drawGuide(ctx, { time = 0, pose = 'fist', amount = 0, progress = 0, celebrate = false, reduced = false } = {}) {
  const t = reduced ? 0 : time;
  const lift = celebrate ? 1 : ease(amount);
  const point = pose === 'point' && !celebrate;
  const wave = pose === 'palm' || celebrate;
  const breath = Math.sin(t * 2.4);
  ctx.save();
  if (ctx.canvas) ctx.scale(ctx.canvas.width / 400, ctx.canvas.height / 300);
  ctx.lineJoin = ctx.lineCap = 'round';

  // Use only canvas drawing commands shared by mobile and desktop runtimes.
  function paint(fill, edge, weight) {
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (edge) { ctx.strokeStyle = edge; ctx.lineWidth = weight; ctx.stroke(); }
  }
  function path(points, fill, edge, weight) {
    ctx.beginPath();
    ctx.moveTo(...points[0]);
    for (let i = 1; i < points.length; i++) {
      const p = points[i];
      if (p.length === 2) ctx.lineTo(...p);
      else if (p.length === 4) ctx.quadraticCurveTo(...p);
      else ctx.bezierCurveTo(...p);
    }
    if (fill) ctx.closePath();
    paint(fill, edge, weight);
  }
  function oval(x, y, w, h, fill, angle = 0) {
    ctx.save();
    ctx.translate(x, y);
    if (angle) ctx.rotate(angle);
    ctx.scale(w, h);
    ctx.beginPath(); ctx.arc(0, 0, 1, 0, tau);
    ctx.restore();
    paint(fill);
  }
  function tint(gradient, colors) {
    colors.forEach((color, i) => gradient.addColorStop(i / (colors.length - 1), color));
    return gradient;
  }
  const linear = (x, y, u, v, ...colors) => tint(ctx.createLinearGradient(x, y, u, v), colors);
  const soft = (x, y, r, ...colors) => tint(ctx.createRadialGradient(x, y, 0, x, y, r), colors);
  function glow(x, y, r, color, clear) {
    oval(x, y, r, r, soft(x, y, r, color, clear));
  }
  function star(x, y, size) {
    ctx.save(); ctx.translate(x, y); ctx.scale(size, size);
    path([[0,-1.25],[.08,-.13,.96,0],[.08,.13,0,1.25],[-.08,.13,-.96,0],[-.08,-.13,0,-1.25]], '#fff5c3');
    ctx.restore();
  }
  const dark = '#50252a';
  const cream = '#fff4ce';
  const trim = '#ffd47e';
  const winter = linear(0,0,0,300,'#061b36','#17435e','#6ca5b8');
  ctx.fillStyle = winter; ctx.fillRect(0,0,400,300);
  glow(333,84,160,'rgba(38,173,166,.3)','rgba(38,173,166,0)');
  path([[0,229],[29,200],[77,227],[134,196],[180,216],[285,178],[330,198],[400,159],[400,300],[0,300]], '#59899e');
  for (let i = 0; i < 24; i++) {
    ctx.save();
    ctx.translate(i * 18, 266 + 11 * Math.sin(i * 43));
    const size = .4 + .24 * Math.cos(i * 7.1) + .45 * Math.abs(i / 12 - 1);
    ctx.scale(size, size);
    path([[-29,0],[-13,-24],[-24,-24],[-11,-52],[-19,-52],[-7,-80],[-13,-80],[0,-114],
      [13,-80],[7,-80],[19,-52],[11,-52],[24,-24],[13,-24],[29,0]], i % 2 ? '#153951' : '#25536b');
    ctx.restore();
  }
  path([[0,227],[220,294,400,241],[400,300],[0,300]], '#638ba1');
  for (let i = 0; i < 48; i++) {
    const x = (i * 153.7 + 18 * Math.sin(i + t * .92) + 400) % 400;
    const y = (i * i * 19.63 + t * (8 + i % 11)) % 305 - 2;
    const r = 1 + (i % 3) * .52;
    oval(x,y,r,r,i % 2 ? 'rgba(233,250,255,.57)' : 'rgba(218,240,254,.83)');
  }
  for (let i = 0; i < 6; i++) {
    const x = [12,121,262,360,381,15][i], y = [114,18,44,21,113,211][i];
    glow(x,y,20,'rgba(255,204,110,.38)','rgba(255,204,110,0)');
    star(x,y,5+2*Math.cos(t * 3.2 + i));
  }
  // Teddy's belly, broad shoulders and rounded ears.
  path([[9,312],[21,237,83,204],[181,204],[236,223,262,321]],
    linear(104,210,111,316,'#693127','#af522b','#de8241'),dark,4);
  oval(137,325,68,65,linear(137,268,137,311,'#da884b','#ffe1a3'));
  ctx.save();
  ctx.translate(130,219+2.3*breath);
  ctx.rotate(-.055 + .091*lift + .024*Math.sin(1.9*t));
  ctx.translate(-130,-219);
  for (const side of [-1,1]) {
    const x = 129+side*77, y = 64-side*3;
    ctx.save(); ctx.translate(x,y);
    ctx.rotate(side * (.18 + .035*Math.sin(t*4)));
    oval(0,0,44,46,dark);
    oval(0,0,40,42,soft(-5,-27,62,'#ffd680','#ca702d','#803421'));
    oval(2,3,29,30,'#8d3e28');
    oval(2,7,25,25,linear(0,-17,0,27,'#b3543c','#f3966b','#fcbb78'));
    path([[-32,-21],[-17,-42,6,-37]],null,'#ffdfa0',4);
    ctx.restore();
  }

  // Honey fur, warm cream muzzle and button eyes.
  path([[32,102],[44,53,100,40],[105,32],[127,37],[138,31],[149,39],[211,40,232,102],
    [233,116,242,134],[237,133],[256,188,209,216],[175,239,113,232],
    [24,229,12,177,24,138],[18,140],[30,123,32,102]],
    soft(119,80,155,'#ffca72','#e99442','#af532b'), dark,4);
  path([[44,89],[60,54,97,48]],null,'#ffd588',5);
  path([[173,49],[206,59,218,89]],null,'#ffbd66',4);
  path([[110,56],[117,64,124,58],[132,68,140,58],[147,62,153,56]],null,'#f4a553',4);
  const blink = Math.max(0,1-Math.abs((t+.93)%3.36-1.68)/.12);
  for (const side of [-1,1]) {
    const x = 136 + 50*side, y=133-2*side;
    glow(x+side*17,y+28,25,'rgba(255,104,76,.95)','rgba(255,104,76,0)');
    oval(x+side*17,y+29,16,8,'rgba(255,138,102,.79)',-.04);
    oval(x+side*16-4,y+27,3,2,cream);
    oval(x+side*16+4,y+27,2,1.5,'#ffefb8');
    ctx.save(); ctx.translate(x,y);
    if (blink > .74 || (celebrate && Math.cos(2.5*t)>-.35)) {
      path([[-12,3],[0,-12,12,3]],null,'#38191d',7);
    } else {
      ctx.scale(1, 1-blink);
      oval(0,1,15,17,'#e38841');
      oval(0,-1,14,16,linear(0,-12,0,14,'#301921','#24121a','#6b3121'));
      oval(-4,-7,5,5.6,'#fff');
      oval(6,1,2.3,2.5,'#fff8de');
      oval(2,10,4.4,1.7,'#ffb459');
    }
    ctx.restore();
  }
  oval(136,174,56,42,'rgba(133,55,25,.32)');
  oval(136,170,55,41,soft(131,155,63,'#fff9df','#ffe7b8','#f8b572'));
  path([[116,145],[119,134,154,134,157,144],[163,155,145,165,137,166],[128,165,111,156,116,145]],
    linear(136,138,136,166,'#68372e','#371b20','#22101b'),'#51212b',2.5);
  oval(129,144,7.4,3.3,'#ffe4ac',-.19);
  path([[120,178],[136,173],[152,178],[149,204,125,204,120,178]],'#702832');
  path([[126,190],[136,181,147,190],[137,203,126,190]],'#ff7c6b');
  path([[137,163],[137,173],[127,186,114,176],[108,169]],null,dark,4);
  path([[137,173],[147,185,159,176],[165,169]],null,dark,4);
  for (let i=0;i<3;i++) {
    const x=[32,24,34][i];
    oval(136-x,161+i%2*6,1.9,1.7,'#da914d');
    oval(136+x,161+i%2*6,1.9,1.7,'#da914d');
  }
  ctx.restore();

  // A bulky crimson scarf with golden edging and a snowflake pin.
  ctx.save(); ctx.translate(0,1.45*breath);
  path([[48,205],[111,243,209,202],[239,209,229,251],[157,301,38,251],[25,236,48,205]],
    linear(143,211,149,272,'#ff614d','#dd2430','#90112c'),'#641927',4);
  path([[58,220],[141,260,219,216],[58,220]],null,'rgba(97,21,43,.47)',3);
  path([[58,228],[132,264,224,223]],null,trim,5);
  path([[78,248],[148,274,224,235]],null,trim,3);
  for(let i=0;i<6;i++) {
    ctx.save(); ctx.translate(100+i*20,241 + Math.sin(.57*i)*5);
    path([[0,0],[4,6],[8,0]],null,'#ff7561',2.5);
    ctx.restore();
  }
  path([[102,246],[83,314],[18,312],[52,274,42,235],[57,220]],
    linear(26,272,86,300,'#fb443a','#cf172b','#980f28'),'#76152a',4);
  path([[44,273],[88,282],[44,273]],null,trim,6);
  path([[39,284],[84,294],[39,284]],null,trim,5);
  oval(65,242,35,30,'#79152c',.28);
  oval(65,240,32,28,linear(65,212,65,268,'#ff7150','#d62537','#8e1432'),.28);
  for(let i=0;i<6;i++){
    ctx.save(); ctx.translate(65,240); ctx.rotate(i*tau/6);
    path([[0,0],[0,-18]],null,cream,3);
    path([[-5,-13],[0,-8],[5,-13]],null,cream,2.4);
    ctx.restore();
  }
  ctx.restore();

  // The paw opens from a round fur ball into five short, padded toes.
  const swing = wave && !reduced ? Math.sin(t*(celebrate ? 5.6 : 4.3)) : 0;
  const x = mix(293,317,lift) + lift*swing*4;
  const y = mix(319,wave ? 174 : point ? 202-45*ease(progress) : 159,lift)+3*breath;
  const roll = -.29*(1-lift)+lift*(wave ? swing*.21 : point ? .03 : -.15);
  const arm = [[217,314],[300,327,x,y+23]];
  path(arm,null,dark,96);
  path(arm,null,linear(x-55,y,x+30,y+83,'#bf602f','#e18b43','#9f4729'),88);
  ctx.save(); ctx.translate(x,y); ctx.rotate(roll);
  glow(0,-12,105,'rgba(255,188,72,.39)','rgba(255,188,72,0)');
  const spread = wave ? ease((lift-.18)/.68) : 0;
  const fur = soft(-12,-44,103,'#ffd377','#e8903e','#a54c29');
  const pawEdge = '#61272a';
  const beans = linear(0,-25,0,33,'#f4937b','#e26a5f','#a03d43');
  const toes = [];
  for (let i=0;i<5;i++) {
    const raised = point && i===1;
    const stretch = raised ? ease((lift-.21)/.63) : spread;
    const u = mix([-40,-21,2,24,41][i],raised ? -20 : [-59,-35,0,35,57][i],stretch);
    const v = mix([-18,-32,-36,-29,-13][i],raised ? -103 : [-28,-60,-74,-60,-27][i],stretch);
    const r = [16,19,20,18,16][i];
    const stroke = [[(i-2)*12,-2],[u,v]];
    toes.push({u,v,r,stroke,stretch});
    path(stroke,null,pawEdge,2*r+7);
  }
  oval(0,1,57,56,pawEdge);
  oval(0,1,53,52,fur);
  for (const {stroke,r} of toes) path(stroke,null,fur,2*r);
  // When folded, the lower pads are tucked in under the curled toes.
  ctx.save();
  ctx.translate(0,13);
  ctx.scale(.82+spread*.18,.55+spread*.45);
  path([[-26,1],[-16,-22,-6,-19,0,-17],[15,-23,34,0,31,13],
    [26,32,7,14,0,17],[-26,31,-39,15,-26,1]],beans,'#9b4138',2.6);
  ctx.restore();
  for (const {u,v,r,stretch} of toes) {
    ctx.save(); ctx.translate(u,v);
    ctx.rotate(u*.007);
    const ratio=1-stretch;
    if (ratio>.01) {
      ctx.globalAlpha=ratio;
      oval(0,8,r+1,r+6,'#85402c');
      oval(0,5,r,r+6,linear(-r,-r,r,r+5,'#ffd27a','#ec9d4c','#bd6330'));
      ctx.globalAlpha=1;
    }
    if (stretch>.01) {
      ctx.globalAlpha=stretch;
      oval(0,1,r*.67,r*.79,'#923c35');
      oval(0,1,r*.57,r*.68,linear(-6,-10,2,14,'#ffafa2','#fa806d','#ca4d50'));
      oval(-3,-4,3,2.3,'#ffddd0',-.23);
      ctx.globalAlpha=1;
    }
    ctx.restore();
  }
  if(point && lift>.88){
    const tip = toes[1];
    glow(tip.u,tip.v-34,26,'rgba(255,191,67,.85)','rgba(255,191,67,0)');
    star(tip.u,tip.v-34,10+2.6*breath);
  }
  path([[-24,45],[-19,51,-14,47],[-10,54,-3,48]],null,'#e89747',4);
  ctx.restore();
  if (lift>.85) {
    star(255,79+3*breath,7+1.7*Math.sin(t*4));
    star(383,208-5*breath,8-2*Math.sin(t*4));
  }
  ctx.restore();
}
