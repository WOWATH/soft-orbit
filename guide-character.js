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
  const hugging = pose === 'fist' && !celebrate;
  const looking = point || pose === 'gift';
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
  // Lean into the wish, then make room for the rising star beside the bear.
  const lean = mix(32,hugging ? 59 : 0,lift);
  ctx.translate(lean,hugging ? -5*lift : 0);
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
    if (looking) ctx.translate(4*lift, (1-4*progress)*lift);
    if ((hugging && progress>.2 && lift>.92) || blink > .74 || (celebrate && Math.cos(2.5*t)>-.35)) {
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

  // The paw is a solid mitten seen from the back. It can hold things
  // without stretching an individual toe to match a human gesture.
  function mitten() {
    path([[-42,10],[-48,-11,-37,-33,-21,-33],[-12,-43,8,-43,16,-34],
      [37,-35,50,-7,41,12],[36,29,22,39,0,39],[-23,39,-36,30,-42,10]],
      soft(-9,-20,66,'#ffe599','#ffb856','#bb572c'),dark,4.5);
    path([[-34,-11],[-32,-22,-23,-25]],null,'#fff2bb',4);
    path([[-14,-30],[-6,-36,5,-32]],null,'#fff2bb',4);
    path([[-21,-30],[-18,-25,-18,-21]],null,'#d88038',2.8);
    path([[15,-31],[12,-26,12,-21]],null,'#d88038',2.8);
    path([[-21,20],[-14,28,-7,23],[-2,30,6,25],[11,30,20,21]],null,'#ffd078',3.5);
  }
  function cuff(x,y,angle) {
    ctx.save(); ctx.translate(x,y); ctx.rotate(angle); ctx.scale(1,.79);
    path([[-40,-9],[-40,-18,-30,-18,0,-17],[37,-18,41,-16,40,-7],
      [40,13],[40,21,33,25,0,25],[-37,24,-40,21,-40,13]],
      linear(-40,0,40,0,'#e82d34','#fc5450','#a4132a'),'#70222b',4);
    path([[-38,8],[-21,15,18,15,38,8]],null,'#ffdd87',4);
    ctx.restore();
  }
  // A five-pointed star with softly rounded tips and little glints.
  function wish(x,y,r,rotation) {
    glow(x,y,r*2.3,'rgba(255,184,52,.87)','rgba(255,181,42,0)');
    ctx.save(); ctx.translate(x,y); ctx.rotate(rotation); ctx.scale(r/42,r/42);
    path([[-6,-38],[0,-50,6,-38],[16,-17],[39,-14],[51,-12,42,-3],
      [25,13],[29,36],[31,48,20,42],[0,31],[-20,42],[-31,48,-29,36],
      [-25,13],[-42,-3],[-51,-12,-39,-14],[-16,-17]],
      linear(-5,-39,5,45,'#fffbd4','#ffdf61','#ff9b24'),'#a95623',4);
    path([[-36,-7],[-12,-11],[0,-35],[11,-11],[36,-7]],null,'#fff9c3',4.7);
    path([[-20,33],[0,22],[20,33]],null,'#ffc23f',4);
    star(-10,-7,8);
    ctx.restore();
  }

  function holdClose() {
    const hug=lift*ease(progress);
    const x=136, y=370-118*lift+2*breath;
    const pad=92-32*lift-10*hug;
    const r=36+2*breath+2*hug;
    wish(x,y-7,r,-.07+.08*breath);
    for (const side of [-1,1]) {
      ctx.save(); ctx.translate(x+side*pad,y+20-5*hug);
      ctx.rotate(-side*.56);
      path([[-31,12],[-47,39,-47,90,-8,106],[32,115,49,63,29,11]],
        linear(-40,0,39,0,'#ee963a','#cb672c','#9d4927'),dark,4);
      cuff(0,41,0);
      mitten();
      ctx.restore();
      star(x+side*(39-4*hug),y-38,6+1.6*side*breath);
    }
  }

  function present(x,y,ribbon) {
    ctx.save(); ctx.translate(x,y); ctx.rotate(.09*breath);
    glow(0,0,83,'#ffc038bc','#ffb23300');
    path([[-33,-17],[33,-17],[33,29],[30,35,24,35],[-27,35],[-33,35,-33,29]],
      linear(-24,-24,35,24,'#ff6654','#eb2836','#94162c'),'#641c28',4);
    path([[-6,-17],[7,-17],[7,34],[-6,34]],'#ffd360');
    ctx.save();ctx.translate(0,-15*ribbon);ctx.rotate(-.17*ribbon);
    for(const side of [-1,1]) {
      ctx.save(); ctx.scale(side,1);
      path([[0,-25],[6,-57,33,-50,24,-35],[21,-29,13,-26,0,-25]],null,'#a55522',11);
      path([[0,-25],[6,-57,33,-50,24,-35],[21,-29,13,-26,0,-25]],null,'#ffe379',7);
      ctx.restore();
    }
    path([[-38,-24],[38,-24],[38,-6],[-38,-6]],linear(0,-24,0,-6,'#ff8270','#f53039'),'#821d24',4);
    path([[-8,-24],[8,-24],[8,-6],[-8,-6]],'#ffe482');
    oval(0,-27,9,7,'#ffbc36');
    ctx.restore();
    if (ribbon>0) {
      glow(0,-20,49*ribbon,'#fff1a9','#ffcf4200');
      star(-12,-20,14*ribbon);
    }
    ctx.restore();
  }

  function carry() {
    const rising=point ? ease(progress) : 0;
    const x=299+9*rising, y=229-35*rising+2.4*breath;
    const hover=y-82-33*rising+4*Math.sin(t*3);
    const sx=x+4*Math.sin(t*1.9);
    // Move the arm as one piece, with the elbow behind the frame.
    ctx.save(); ctx.translate(-lean+6*Math.sin(Math.PI*lift),162*(1-lift));
    path([[175,362],[166,300,218,281,247,y+42],[261,y+26,x-28,y+16],
      [x+33,y+16],[x+32,y+75,270,337,248,356]],
      linear(x-63,y+10,x+9,y+58,'#ffca6c','#ea903c','#a24c2b'),dark,4);
    cuff(x-8,y+35,.24);
    ctx.save();ctx.translate(x,y);ctx.rotate(-.06+.05*breath);
    // A side view of the cupped paw. The whole rounded paw supports the gift.
    path([[-55,-11],[-56,-26,-41,-33,-31,-24],[-24,-36,-6,-36,0,-24],
      [7,-35,25,-34,31,-22],[45,-29,58,-15,53,0],
      [48,21,20,31,-5,31],[-31,30,-55,15,-55,-11]],
      soft(-13,-19,66,'#ffe69c','#ffb651','#ba572d'),dark,4.5);
    path([[-44,-15],[-40,-23,-34,-19]],null,'#fff1bb',4);
    path([[-30,-23],[-26,-18,-27,-14]],null,'#d58034',3);
    path([[1,-23],[2,-19,1,-14]],null,'#d58034',3);
    path([[31,-20],[29,-17,29,-13]],null,'#d58034',3);
    path([[-25,9],[-13,18,-5,12],[4,21,15,10]],null,'#ffd077',3);
    ctx.restore();
    ctx.restore();

    // Let the star drift upwards as the arm lowers. The parcel stays on the paw.
    const depart = progress>.99 ? 1-lift : 0;
    const propY = point ? hover-90*depart+42*(1-lift-depart) : hover+162*(1-lift)+15;
    const alpha = ease((lift-.12)/.74);
    if (!alpha) return;
    ctx.save(); ctx.translate(-lean,0); ctx.globalAlpha = alpha;
    if (point) wish(sx,propY,(36+2*breath)*(.55+.45*alpha),.13*Math.sin(2.5*t));
    else present(sx,propY,ease((progress-.55)/.45));
    for(let i=0;i<8;i++) {
      const phase=(t*.62+i*.125)%1;
      const px=sx+Math.cos(i*4.38+phase)*57;
      const py=propY+51-112*phase;
      star(px,py,(i%2?3:7)*Math.sin(phase*Math.PI));
    }
    ctx.restore();
  }

  function waveHello() {
    // The red cuff, foreleg and open palm rise together. No toe interpolation.
    const swing = reduced ? 0 : Math.sin(t*(celebrate ? 5.6 : 4.3));
    const x=304+swing*10, y=169+2.6*breath;
    const wristX=x-11-swing*5, wristY=y+37;
    ctx.save(); ctx.translate(-lean+6*Math.sin(Math.PI*lift),207*(1-lift));
    path([[173,334],[177,295,201,273,230,268],
      [wristX-38,260,wristX-32,wristY+14,wristX-30,wristY-14],
      [wristX+34,wristY-13],[wristX+41,wristY+41,303,313,255,336]],
      linear(wristX-60,wristY+17,wristX+16,wristY+57,'#ffc466','#ed9741','#a24628'),dark,4);
    path([[194,295],[203,281,226,276]],null,'#ffda8c',4);
    cuff(wristX,wristY+11,.24);
    ctx.save(); ctx.translate(x,y); ctx.rotate(.06+swing*.27);
    glow(0,-5,79,'rgba(255,205,126,.28)','rgba(255,205,126,0)');
    const fur=soft(-13,-27,87,'#ffe49a','#ffb751','#c05b29');
    const blush='#a74446';
    path([[-51,4],[-63,-18,-52,-39,-32,-33],
      [-31,-44,-26,-50,-20,-51],[-14,-53,-6,-52,0,-45],
      [10,-58,30,-55,32,-33],[43,-37,53,-32,55,-21],
      [57,-14,55,-3,51,4],[50,35,29,51,0,51],[-29,51,-50,35,-51,4]],fur,dark,4.6);
    oval(0,9,43,35,soft(0,6,44,'#fff9dc','#ffe9ad','#ffcd75'));
    ctx.save(); ctx.translate(0,16);
    path([[0,-9],[-13,-24,-33,-10,-25,7],[-21,15,-6,22,0,22],
      [6,22,21,15,25,7],[33,-10,13,-24,0,-9]],
      soft(-7,-12,35,'#ffb5aa','#ff8c88','#e85b68'),blush,3.2);
    oval(-14,-6,5,3.4,'#fff0d5',-.46);
    ctx.restore();
    for(const side of [-1,1]) {
      for(const outer of [true,false]) {
        const w=outer?10.8:11.5, h=outer?13.1:14;
        ctx.save();ctx.translate(side*(outer?36:14),outer?-13:-31);
        ctx.rotate(side*(outer ? .47 : .18));
        oval(0,0,w,h,blush);
        oval(0,-.3,w-2.5,h-2.5,linear(0,-h,0,h,'#ffcbc0','#ff978d','#ea6771'));
        oval(-w*.25,-h*.36,w*.28,h*.18,'#fff4da',-.49);
        ctx.restore();
      }
    }
    path([[-27,-37],[-24,-48,-15,-47]],null,'#fff1b8',4.2);
    path([[-51,-20],[-48,-29,-39,-29]],null,'#fff1b2',3.8);
    ctx.restore();
    ctx.globalAlpha=ease((lift-.62)/.38);
    star(255,86+3*breath,6+1.6*Math.sin(t*4));
    star(374,191-5*breath,7-1.8*Math.sin(t*4));
    ctx.restore();
  }
  if (lift>0) {
    if (wave) waveHello();
    else if (hugging) holdClose();
    else carry();
  }
  ctx.restore();
}
