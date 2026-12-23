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

  // Tuck the paw against the scarf at rest. Lead the wave with the paw,
  // leaving the elbow low so the little foreleg stays close to the body.
  const swing = wave && !reduced ? Math.sin(t*(celebrate ? 5.6 : 4.3)) : 0;
  const open = wave ? ease((lift-.22)/.61) : 0;
  const reach = point ? ease((lift-.26)/.64) : 0;
  const bounce = Math.sin(lift*Math.PI);
  const x = mix(226,304,lift)+lift*swing*10+14*bounce;
  const y = mix(264,point ? 204-41*ease(progress) : wave ? 169 : 178,lift)+breath*2.6-7*bounce;
  const angle = mix(-.56,wave ? .06+swing*.27 : point ? .045 : -.045,lift);
  const wristX = x-11*lift-swing*5*lift;
  const wristY = y+37;
  path([[173,334],[177,295,201,273,230,268+26*(1-lift)],
    [wristX-38,260+48*(1-lift),wristX-32,wristY+14,wristX-30,wristY-14],
    [wristX+34,wristY-13],
    [wristX+41,wristY+41,303,313,255,336]],
    linear(wristX-60,wristY+17,wristX+16,wristY+57,'#ffc466','#ed9741','#a24628'),dark,4);
  path([[194,295],[203,281,226,276+23*(1-lift)]],null,'#ffda8c',4);

  // Short knitted wristband in the same colours as the scarf.
  ctx.save(); ctx.translate(wristX,wristY+11); ctx.rotate(.24*lift); ctx.scale(1,.79);
  path([[-40,-9],[-40,-18,-30,-18,0,-17],[37,-18,41,-16,40,-7],
    [40,13],[40,21,33,25,0,25],[-37,24,-40,21,-40,13]],
    linear(-40,0,40,0,'#e82d34','#fc5450','#a4132a'),'#70222b',4);
  path([[-38,8],[-21,15,18,15,38,8]],null,'#ffdd87',4);
  ctx.restore();

  ctx.save(); ctx.translate(x,y); ctx.rotate(angle);
  const scale = .86 + .14*lift;
  ctx.scale(scale,scale);
  glow(0,-5,79,'rgba(255,205,126,.28)','rgba(255,205,126,0)');
  const fur = soft(-13,-27,87,'#ffe49a','#ffb751','#c05b29');
  const blush = '#a74446';
  function bean(u,v,w,h,r,spread) {
    ctx.save(); ctx.translate(u,v); ctx.rotate(r);
    const rim=mix(1.25,2.5,spread);
    oval(0,0,w,h,spread===1?blush:linear(0,-h,0,h,'#f29e72',blush));
    oval(0,-.3,w-rim,h-rim,linear(0,-h,0,h,'#ffcbc0','#ff978d','#ea6771'));
    oval(-w*.25,-h*.36,w*.28,h*.18,'#fff4da',-.49);
    ctx.restore();
  }
  // Each folded toe uses one slot. The tip takes a little more room
  // as it lifts, leaving three equally spaced slots beside it.
  const left = -50, right = 50;
  const split = -25+6*reach;
  const pitch = (right-split)/3;
  const edges = [left,split,split+pitch,split+2*pitch,right];
  const tops = [-27-35*reach,-36+8*reach,-36+4*reach,-27];
  const valleys = [0,-18,-24+4*reach,-18,0];
  const tipX = (left+split)/2+4*reach;
  const grip = [[left+2,0]];
  for (let i=0;i<4;i++) {
    const a=edges[i], b=edges[i+1], mid=i ? (a+b)/2 : tipX;
    const top=tops[i], start=valleys[i], end=valleys[i+1];
    const k=(b-a)*.33;
    const tilt = i===0 ? -6 : 0;
    grip.push([a+tilt,mix(start,top,.69),mid-k,top,mid,top],
      [mid+k,top,b+(i===3?6:0),mix(end,top,.69),i===3?b-2:b,end]);
  }
  grip.push([45,31,26,46,0,46],[-26,46,-45,31,-48,0]);
  const palm = [[-51,4],[-63,-18,-52,-39,-32,-33],
    [-31,-44,-26,-50,-20,-51],[-14,-53,-6,-52,0,-45],
    [10,-58,30,-55,32,-33],[43,-37,53,-32,55,-21],
    [57,-14,55,-3,51,4],[50,35,29,51,0,51],[-29,51,-50,35,-51,4]];
  function unfurl(from,to) {
    if (!open) return from;
    if (open === 1) return to;
    return from.map((v,i)=>mix(v,to[i],open));
  }
  // Split a cubic at its midpoint so both outlines have the same toe anchors.
  function bisect(start,curve) {
    const [x,y]=start.slice(-2), [a,b,c,d,e,f]=curve;
    const u=(x+3*a+3*c+e)/8, v=(y+3*b+3*d+f)/8;
    return [[(x+a)/2,(y+b)/2,(x+2*a+c)/4,(y+2*b+d)/4,u,v],
      [(a+2*c+e)/4,(b+2*d+f)/4,(c+e)/2,(d+f)/2,e,f]];
  }
  let contour = open===1 ? palm : grip;
  if (open>0 && open<1) {
    const out=[palm[0],...bisect(palm[0],palm[1]),palm[2],palm[3],
      ...bisect(palm[3],palm[4]),...palm.slice(5)];
    contour = grip.map((p,i)=>unfurl(p,out[i]));
  }
  path(contour,fur,dark,4.6);
  oval(0,13-4*open,38+5*open,25+10*open,soft(0,6,36+8*open,'#fff9dc','#ffe9ad','#ffcd75'));

  // The heart peeks out from beneath the curled toes.
  ctx.save(); ctx.translate(0,19-3*open); ctx.scale(.78+.22*open,.68+.32*open);
  path([[0,-9],[-13,-24,-33,-10,-25,7],[-21,15,-6,22,0,22],
    [6,22,21,15,25,7],[33,-10,13,-24,0,-9]],
    soft(-7,-12,35,'#ffb5aa','#ff8c88','#e85b68'),blush,3.2);
  oval(-14,-6,5,3.4,'#fff0d5',-.46);
  ctx.restore();

  // The fold, highlight and pad all share the same centre. Each pad
  // travels with its own toe as it opens, including the one pointing up.
  const fold = 1-ease(open/.6);
  for (let i=0;i<4;i++) {
    const a=edges[i], b=edges[i+1], mid=(a+b)/2;
    const outer=i===0 || i===3, side=i<2 ? -1 : 1;
    const base=mix(outer ? 4 : -4, i===2 ? -1 : 3, reach);
    const up=i===0 ? reach : 0;
    if (fold>0 && up<1) {
      ctx.save(); ctx.globalAlpha=fold*(1-up);
      ctx.translate(0,-16*open);
      const l=a+(i===0?1:0), r=b-(i===3?1:0);
      const lower=[
        [l,base-13],[l,base-2,l+6,base+3,mid,base+3],
        [r-6,base+3,r,base-2,r,base-13]
      ];
      path([[l,base-20],...lower,[r,base-20]],
        linear(0,base-20,0,base+3,'#ffbb5a00','#ffb250','#ed9146'));
      path(lower,null,'#ab522e',3);
      if (i>1) {
        path([[mid-7,tops[i]+9],[mid-5,tops[i]+5,mid-1,tops[i]+5]],null,'#ffe299',3.8);
      }
      ctx.restore();
    }
    const padX=mix(mid+.45*up,side*(outer?36:14),open);
    const padY=mix(mix(base-6,tops[0]+17.5,up),outer?-13:-31,open);
    const sizeX=mix(7.2+2.2*up,outer?10.8:11.5,open);
    const sizeY=mix(6.1+4.9*up,outer?13.1:14,open);
    bean(padX,padY,sizeX,sizeY,side*(outer ? .47 : .18)*open,open+up);
  }
  const top=tops[0];
  path([unfurl([split+5,tops[1]+10],[-27,-37]),
    unfurl([split+7,tops[1]+5,split+11,tops[1]+5],[-24,-48,-15,-47])],null,'#fff1b8',4.2);
  path([unfurl([tipX-8,top+10],[-51,-20]),
    unfurl([tipX-7,top+6,tipX-2,top+5],[-48,-29,-39,-29])],null,'#fff1b2',3.8);
  if (reach>.6) {
    ctx.globalAlpha=ease((reach-.6)/.4);
    glow(tipX,top-22,29,'rgba(255,188,53,1)','rgba(255,179,30,0)');
    star(tipX,top-22,13+1.6*breath);
    star(tipX+22,top-11,5-.8*breath);
  }
  ctx.restore();
  if (lift>.62) {
    ctx.globalAlpha=ease((lift-.62)/.38);
    star(255,86+3*breath,6+1.6*Math.sin(t*4));
    star(374,191-5*breath,7-1.8*Math.sin(t*4));
  }
  ctx.restore();
}
