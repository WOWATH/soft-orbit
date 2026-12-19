import { createDelivery } from './delivery.js';

// A small lacquered parcel rendered on the transparent layer above the tree.
// All coordinates used for the wrapping and bow are in units of box width.
const TAU = Math.PI * 2;
const clamp = (value, min = 0, max = 1) => Math.min(max, Math.max(min, value));
const smooth = (start, end, value) => {
  const t = clamp((value - start) / (end - start));
  return t * t * (3 - 2 * t);
};
const project = (x, y, z) => [x * .93 - z * .5, x * .18 + z * .33 - y];

function seededRandom() {
  let seed = 845965;
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function surface(size) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  return canvas;
}

function polygon(ctx, points, fill, stroke, weight = .006) {
  ctx.beginPath();
  ctx.moveTo(...points[0]);
  for (let i = 1; i < points.length; i++) ctx.lineTo(...points[i]);
  ctx.closePath();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = weight; ctx.stroke(); }
}

function gradient(ctx, x1, y1, x2, y2, stops) {
  const paint = ctx.createLinearGradient(x1, y1, x2, y2);
  for (const [at, color] of stops) paint.addColorStop(at, color);
  return paint;
}

// Draw the foil in the surface's own UV coordinates so its motif, weave and
// specular stripe all follow the perspective of each visible face.
function wrapping(side, lid, top = false, color = 0) {
  const size = 256, tex = surface(size), ctx = tex.getContext('2d');
  ctx.scale(size, size);
  const palette = [
    null,
    ['#4bab80','#0f6657','#063543'],
    ['#78b0d2','#39609f','#222f54'],
    ['#ffcb86','#bd722b','#64301e']
  ][color];
  const tone = palette || (top ? ['#e64b5c', '#ad1a36', '#842039'] :
    side ? ['#9e2940', '#720e2c', '#3b1020'] : ['#d83c53', '#a51e3c', '#711c32']);
  ctx.fillStyle = gradient(ctx, 0, 0, 1, 1, [[0,tone[0]], [.45,tone[1]], [1,tone[2]]]);
  ctx.fillRect(0, 0, 1, 1);
  if(palette && side){ctx.fillStyle='#150f2c59';ctx.fillRect(0,0,1,1);}
  const rand = seededRandom();
  for (let i=0; i<3600; i++) {
    const x=rand(), y=rand();
    ctx.fillStyle = i % 4 ? 'rgba(255,179,162,.09)' : 'rgba(53,10,23,.17)';
    ctx.fillRect(x,y,.003+rand()*.004,.002+rand()*.004);
  }
  if (!lid || top) {
    for (let row=0;row<6;row++) for (let col=0;col<6;col++) {
      const x=(col+.27+(row%2)*.46)/5.7, y=(row+.48)/5.7;
      ctx.save(); ctx.translate(x,y);
      ctx.strokeStyle=side?'#ba74694d':'#edaa916b'; ctx.lineWidth=.003;
      ctx.beginPath();
      for(let ray=0;ray<6;ray++) {
        const a=ray*Math.PI/3;
        ctx.moveTo(0,0);ctx.lineTo(.029*Math.cos(a),.029*Math.sin(a));
        const stem=.016;
        ctx.moveTo(stem*Math.cos(a),stem*Math.sin(a));
        ctx.lineTo(stem*Math.cos(a)+.009*Math.cos(a-.7),stem*Math.sin(a)+.009*Math.sin(a-.7));
      }
      ctx.stroke();ctx.restore();
    }
  }
  function band() {
    const left=.402, right=.598;
    const colors=color===3 ? ['#791428','#ec5752','#ffad87','#c8122f','#841631'] : side?['#623e20','#c49a53','#f5d397','#bf9352','#8e6638']:
      ['#916431','#edca80','#ffedbe','#d9b06b','#a67a3a'];
    ctx.fillStyle='rgba(40,10,9,.29)'; ctx.fillRect(left-.005,0,right-left+.018,1);
    ctx.fillStyle=gradient(ctx,left,0,right,0,[[0,colors[0]],[.12,colors[1]],[.38,colors[2]],[.69,colors[3]],[1,colors[4]]]);
    ctx.fillRect(left,0,right-left,1);
    ctx.fillStyle='rgba(255,239,183,.8)';
    ctx.fillRect(left+.009,0,.004,1);ctx.fillRect(right-.014,0,.004,1);
    ctx.fillStyle='rgba(92,57,25,.12)';
    for(let l=0;l<90;l++) ctx.fillRect(left,l/90,right-left,.002);
  }
  band();
  if(top){ctx.save();ctx.translate(1,0);ctx.rotate(Math.PI/2);band();ctx.restore();}
  if (lid && !top) {
    ctx.fillStyle='rgba(252,183,134,.57)';ctx.fillRect(0,.026,1,.035);
    ctx.fillStyle='rgba(70,12,22,.45)';ctx.fillRect(0,.90,1,.085);
    ctx.fillStyle='rgba(244,185,112,.54)';ctx.fillRect(0,.85,1,.028);
  }
  return tex;
}

function mappedFace(ctx, tex, a, b, d) {
  ctx.save();ctx.transform(b[0]-a[0],b[1]-a[1],d[0]-a[0],d[1]-a[1],...a);
  ctx.drawImage(tex,0,0,1,1);ctx.restore();
}

// Cache the three textured faces at higher resolution than their display size.
function boxLayer(lid,color=0) {
  const image=surface(384), ctx=image.getContext('2d');
  ctx.translate(192,250);ctx.scale(220,220);
  const half=lid?.533:.5, depth=lid?.432:.40;
  const high=lid?.81:.7, low=lid?.645:0;
  const frontLeft=project(-half,high,depth), corner=project(half,high,depth);
  const right=project(half,high,-depth), back=project(-half,high,-depth);
  mappedFace(ctx,wrapping(true,lid,false,color),corner,right,project(half,low,depth));
  mappedFace(ctx,wrapping(false,lid,false,color),frontLeft,corner,project(-half,low,depth));
  ctx.beginPath();ctx.moveTo(...project(half,low,depth));ctx.lineTo(...corner);
  ctx.strokeStyle='#e38e7277';ctx.lineWidth=.009;ctx.stroke();
  if(lid) {
    mappedFace(ctx,wrapping(false,true,true,color),back,right,frontLeft);
    polygon(ctx,[back,right,corner,frontLeft],null,'rgba(255,205,143,.65)',.008);
  }else{
    polygon(ctx,[back,right,corner,frontLeft],'#ca9860','#f7c77d',.012);
    polygon(ctx,[project(-.463,high,-.363),project(.463,high,-.363),project(.463,high,.363),project(-.463,high,.363)],
      gradient(ctx,0,-.91,.2,-.46,[[0,'#471325'],[.42,'#6c2a2a'],[1,'#e7ab59']]));
  }
  return image;
}

function paintLayer(ctx, layer) {
  ctx.drawImage(layer,-192/220,-250/220,384/220,384/220);
}

// A folded ribbon has different highlights on the turned-back lining and on
// the outer satin. The spline endpoints can move while its knot stays pinned.
function bow(ctx, loosen, time) {
  const flutter=Math.sin(time*2.25)*.018;
  const spread=1+.27*loosen;
  ctx.save();ctx.translate(.008,-.82);
  // A small pressed-gold tag on a thread gives the loop scale and weight.
  ctx.beginPath(); ctx.moveTo(-.02,0);
  ctx.bezierCurveTo(-.13,.06,-.29,.053,-.35,.175);
  ctx.strokeStyle='#efcd85';ctx.lineWidth=.008;ctx.stroke();
  ctx.save();ctx.translate(-.35,.175);ctx.rotate(.25+.06*Math.sin(time*1.65));
  polygon(ctx,[[-.017,0],[.02,0],[.061,.055],[.061,.19],[-.061,.19],[-.061,.055]],
    gradient(ctx,-.06,0,.06,.17,[[0,'#ffdfa0'],[.47,'#d8ad71'],[1,'#b98957']]),'#f6d396',.005);
  ctx.fillStyle='#835835';ctx.beginPath();ctx.arc(0,.026,.009,0,TAU);ctx.fill();
  polygon(ctx,[[0,.071],[.008,.098],[.031,.108],[.008,.117],[0,.153],[-.007,.117],[-.03,.108],[-.007,.098]],'#9f653c');
  ctx.restore();
  for(const side of [-1,1]){
    ctx.save();ctx.scale(side*spread,1);
    const rise=(side===1?.018:-.028)+flutter*side+.075*loosen;
    // Loose, forked tail, running over the edge toward the viewer.
    const fall=.30+.12*side+.08*loosen;
    ctx.beginPath();ctx.moveTo(0,-.035);
    ctx.bezierCurveTo(.12,-.005,.22,.10,.29,fall-.12);
    ctx.quadraticCurveTo(.31+.07*loosen,fall-.03,.36,fall+.035);
    ctx.lineTo(.294,fall+.018);ctx.lineTo(.263,fall+.067);
    ctx.bezierCurveTo(.17,fall-.055,.24,.12,0,.023);
    ctx.closePath();
    ctx.fillStyle=gradient(ctx,.04,0,.29,fall,[[0,'#8b5626'],[.32,'#f4ca78'],[.56,'#fff0bd'],[.74,'#b6813f'],[1,'#e4b868']]);ctx.fill();
    ctx.strokeStyle='#f5d495b3';ctx.lineWidth=.006;ctx.stroke();
    ctx.beginPath();ctx.moveTo(.017,-.045);
    ctx.bezierCurveTo(.125,-.245+rise,.33,-.34+rise,.37,-.27+rise);
    ctx.bezierCurveTo(.42,-.16+rise,.22,-.065,.047,-.018);
    ctx.bezierCurveTo(.20,-.134,.315,-.21+rise,.31,-.24+rise);
    ctx.bezierCurveTo(.245,-.26+rise,.098,-.135,.045,-.015);
    ctx.closePath();
    ctx.fillStyle=gradient(ctx,.1,-.34+rise,.33,-.008,[[0,'#b18b46'],[.18,'#fff0c2'],[.40,'#dfb76f'],[.61,'#fbe2a0'],[.80,'#a67539'],[1,'#674726']]);ctx.fill();
    ctx.strokeStyle='#ffe8a8';ctx.lineWidth=.008;ctx.stroke();
    ctx.beginPath();ctx.moveTo(.046,-.04);ctx.bezierCurveTo(.16,-.19,.27,-.265+rise,.325,-.25+rise);
    ctx.strokeStyle='#fff5d9c0';ctx.lineWidth=.009;ctx.stroke();
    ctx.restore();
  }
  ctx.rotate(-.16+flutter);
  ctx.fillStyle=gradient(ctx,-.055,0,.055,0,[[0,'#a77430'],[.4,'#ffedb2'],[.7,'#dcb371'],[1,'#8c5c2e']]);
  ctx.fillRect(-.06,-.075,.12,.095);ctx.restore();
}

function glowSprite(rgb) {
  const image=surface(64),ctx=image.getContext('2d');
  const g=ctx.createRadialGradient(32,32,0,32,32,32);
  [[0,1],[.035,1],[.11,.72],[.26,.28],[.52,.08],[1,0]].forEach(([s,a])=>g.addColorStop(s,'rgba('+rgb+','+a+')'));
  ctx.fillStyle=g;ctx.fillRect(0,0,64,64);return image;
}
function light(ctx,img,x,y,r,alpha) {
  if(alpha<=.005||r<.12)return;
  ctx.globalAlpha=clamp(alpha);ctx.drawImage(img,x-r,y-r,2*r,2*r);
}
function cross(ctx,x,y,r,alpha) {
  ctx.globalAlpha=clamp(alpha);ctx.fillStyle='#fff2c3';
  ctx.beginPath();ctx.moveTo(x,y-r);ctx.lineTo(x+r*.08,y-r*.08);
  ctx.lineTo(x+r*.78,y);ctx.lineTo(x+r*.08,y+r*.08);ctx.lineTo(x,y+r);
  ctx.lineTo(x-r*.08,y+r*.08);ctx.lineTo(x-r*.78,y);ctx.lineTo(x-r*.08,y-r*.08);
  ctx.closePath();ctx.fill();
}
function tinyParcel(color) {
  const sprite=surface(192), ctx=sprite.getContext('2d');
  ctx.translate(96,129.6);ctx.scale(96,96);
  paintLayer(ctx,boxLayer(false,color));
  paintLayer(ctx,boxLayer(true,color));
  bow(ctx,0,color);
  return sprite;
}

export function createGift(canvas, letter) {
  const ctx=canvas.getContext('2d');
  if(!ctx)return {draw(){},destroy(){}};
  const body=boxLayer(false), lid=boxLayer(true);
  const gold=glowSprite('255,193,88'), ivory=glowSprite('255,246,204');
  const sprites=[0,1,2,3].map(tinyParcel);
  const delivery=createDelivery(letter,sprites);
  const rand=seededRandom();
  const motes=Array.from({length:120},()=>({
    offset:rand()*2-1,depth:rand(),width:.5+rand()*.9,spin:rand()*TAU,phase:rand()*TAU,lag:rand()*.19
  }));
  const formation=[];
  const random=seededRandom(), cellSize=.041;
  for(let row=0;row<41;row++)for(let col=0;col<40;col++){
    formation.push({x:-.81+col*cellSize,y:-1.29+row*cellSize,
      arrival:.045+.61*(1-row/40)+.14*(col/39)+.20*random()});
  }
  const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
  let width=0,height=0,dpr=1,visible=false,destroyed=false;
  let tease=0,lastStep=-1;
  function resize(){
    width=canvas.clientWidth;height=canvas.clientHeight;dpr=clamp(window.devicePixelRatio||1,1,2);
    const w=Math.round(width*dpr),h=Math.round(height*dpr);
    if(canvas.width!==w)canvas.width=w;
    if(canvas.height!==h)canvas.height=h;
  }
  const observer=new ResizeObserver(resize);observer.observe(canvas);resize();
  function clear(){
    ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,canvas.width,canvas.height);visible=false;
  }
  function draw(story) {
    const {step,progress,phase,reveal,time,zoom,camera,deliveryTime:ending}=story;
    if(destroyed)return;
    if(step<3 || step<lastStep)tease=0;
    lastStep=step;
    if(step!==4)delivery.hide();
    if(step<3 || !width || !height){
      if(visible)clear();return;
    }
    const t=reduced.matches?time*.23:time;
    const birth=step===3 && phase==='revealing'?smooth(.43,.99,reveal):1;
    if(birth<=0){if(visible)clear();return;}
    if(step===3 && phase!=='revealing')tease=Math.max(tease,clamp(progress));
    const scale=Math.min(height*.415,width*.50)*clamp(zoom,.6,1.6);
    const unit=Math.min(scale*.36,width*.182,height*.183);
    const x=clamp(width*.5-camera.pan*camera.scale+scale*.59,unit*.75,width-unit*.83);
    // The tree stays rooted at 91% of the viewport even when it is zoomed.
    const y=height*.91-unit*.07;
    const sourceY=y-unit*.71;
    const bodyAlpha=smooth(.18,.86,birth)*(1-smooth(1.26,2.8,ending));
    clear();visible=true;ctx.setTransform(dpr,0,0,dpr,0,0);
    ctx.save();
    if(ending < 3.6) {
      // Diffuse grounding and the warm light bouncing off the ground beneath the parcel.
      ctx.globalAlpha=.54*bodyAlpha;ctx.save();ctx.translate(x,y+unit*.16);ctx.scale(unit*.94,unit*.23);
      const shadow=ctx.createRadialGradient(0,0,.08,0,0,1);
      shadow.addColorStop(0,'#040306');shadow.addColorStop(.64,'rgba(10,4,8,.6)');shadow.addColorStop(1,'rgba(10,4,8,0)');
      ctx.fillStyle=shadow;ctx.fillRect(-1,-1,2,2);ctx.restore();
      const open=step===4?smooth(0,1.12,ending):0;
      ctx.save();ctx.translate(x,y);ctx.scale(unit,unit);ctx.globalAlpha=bodyAlpha;
      if(birth<.999){
        ctx.beginPath();
        for(const cell of formation){
          if(birth>cell.arrival)ctx.rect(cell.x,cell.y,cellSize+.009,cellSize+.009);
        }
        ctx.clip();
      }
      paintLayer(ctx,body);
      const lidRise=.07*tease+open*(.69+.14*smooth(1.1,2.1,ending));
      const lit=bodyAlpha*(.05+.19*tease+.73*open)*(1-.78*smooth(1.8,3.25,ending));
      ctx.save();ctx.globalCompositeOperation='lighter';
      ctx.scale(1,.40);light(ctx,gold,.008,-.70/.40,1.07,lit);ctx.restore();
      ctx.save();
      const lidAlpha=bodyAlpha*(1-smooth(.83,2.1,ending));
      ctx.globalAlpha=lidAlpha;
      ctx.translate(.24*open,-lidRise);
      ctx.translate(.01,-.74);ctx.rotate(-.035*tease-.37*open);ctx.translate(-.01,.74);
      paintLayer(ctx,lid);bow(ctx,tease*.77+open*.23,t);ctx.restore();
      ctx.restore();

      ctx.globalCompositeOperation='lighter';
      if(birth<1){
        const a=Math.sin(birth*Math.PI);
        for(let i=0;i<120;i++) {
          const m=motes[i],radius=(1-birth)*(1.55+m.depth*1.4);
          const px=x+unit*(m.offset*.59+radius*Math.cos(m.spin+birth*2.6));
          const py=y-unit*(.42+m.depth*.4+radius*.48*Math.sin(m.spin+birth*2.6));
          light(ctx,i%5?gold:ivory,px,py,Math.max(1.3,unit*.029*m.width),a*.85);
        }
      }
      if(step===3 && birth>.8 || step===4 && ending<1.35) {
        const strength=(step===4?1-smooth(.37,1.35,ending):1)*birth;
        for(let i=0;i<22;i++){
          const m=motes[i],rise=(m.depth+t*(.075+.08*m.width))%1;
          const px=x+unit*(m.offset*(.43+.32*rise)+.065*Math.sin(t*1.5+m.spin+rise*4));
          const py=sourceY-unit*(rise*(.47+.53*tease)+.04);
          light(ctx,i%5?gold:ivory,px,py,unit*(.012+.021*m.width),strength*Math.sin(Math.PI*rise)*(.50+.5*tease));
        }
        cross(ctx,x+unit*(.31+.013*Math.sin(t*2)),sourceY-unit*(.29+.07*tease),
          Math.max(2,unit*.065),strength*(.15+.50*Math.pow(.5+.5*Math.sin(t*2.4),8)));
      }

      // Gather around the bow as the hand opens. The two strands lift
      // out of the box when the lid clears, then disperse into the night.
      if(!reduced.matches && !story.reduced && ending<2.46 && (tease>0 || ending>0)){
        const rise=smooth(.24,1.86,ending);
        const power=(step===4?1:tease)*(1-smooth(1.19,2.46,ending));
        for(let i=0;i<motes.length;i++){
          const m=motes[i], age=(m.depth+t*.41)%1;
          const a=age*5.6-t*3.13+(i%2?Math.PI:0);
          const radius=(.50+.096*m.offset)*(.78+.32*age)+rise*(.38+age*.40);
          const px=x+unit*(Math.cos(a)*radius+m.offset*(.08+rise*.28)-age*rise*.49);
          const py=sourceY-unit*(.24+.18*age+.16*Math.sin(a)+rise*(.12+2.72*age));
          const pulse=.72+.28*Math.sin(t*6+m.phase);
          const alpha=power*pulse*Math.sin(Math.PI*age)*(.75+rise*.25);
          const r=Math.max(2.45,unit*.042*m.width);
          light(ctx,i%4?gold:ivory,px,py,r,alpha);
          if(i%17===0)cross(ctx,px,py,r*1.42,alpha);
        }
      }
      if(ending>0){
        const up=smooth(0,.57,ending)*(1-smooth(.69,1.63,ending));
        light(ctx,gold,x,sourceY,unit*1.7,up*.96);
        if(!reduced.matches && !story.reduced)for(let i=0;i<62;i++){
          const m=motes[i],age=ending-.48-m.lag*6;
          if(age<=0)continue;
          const px=x+unit*(m.offset*(.75+m.depth)*age+.11*Math.sin(age*2+m.phase));
          const py=sourceY+unit*(-(2.05+m.depth*1.05)*age+.87*age*age);
          const a=smooth(0,.18,age)*(1-smooth(2.2,3.95,age));
          if(a<=0||py>height)continue;
          ctx.save();ctx.translate(px,py);ctx.rotate(m.phase+age*(1.7+m.depth));
          ctx.globalAlpha=a*(.37+.57*Math.abs(Math.sin(age*3+m.spin)));
          ctx.fillStyle=i%6===0?'#f6b49e':'#ffdd91';
          ctx.fillRect(-.5,-unit*.018,Math.max(.55,unit*.013*Math.abs(Math.cos(age*2+i))),Math.max(1.8,unit*.041*m.width));ctx.restore();
        }
      }
    }
    ctx.restore();
    if (step===4) {
      delivery.draw(ctx,story,width,height);
      return;
    }
    return {x, y:sourceY-unit*.26};
  }
  return {draw,destroy(){
    if(destroyed)return;
    destroyed=true;observer.disconnect();clear();
    for(const image of [body,lid,gold,ivory,...sprites])image.width=image.height=1;
  }};
}
