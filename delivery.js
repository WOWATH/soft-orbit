import { deliveryLayout, smooth } from './camera.js';
import { drawRider } from './rider.js';
import { createLetter } from './letter.js';

const tau = Math.PI * 2;
const mix = (a, b, u) => a + (b - a) * u;
const clamp = x => Math.max(0, Math.min(1, x));
const tosses = [2.5, 3.45, 4.4, 5.45];
// Time, flight duration, landing offset in tree units, size, wrapping,
// spin, and distance in front of the tree. Draw back to front.
const presents = [
  [3.45, 1.86, -.26, .164, 3, -1,-.02],
  [4.44, 1.89, .79, .195, 2, 1,-.01],
  [2.58, 1.99, -.62, .29, 0, 1,.008],
  [3.51, 1.63, .51, .25, 1, 1,.012],
  [2.50, 1.66, -.88, .136, 1, -1,.026],
  [5.45, 1.80, .94, .14, 0, 1,.035],
  [5.53, 1.99, .31, .16, 3, -1,.050],
  [5.57, 1.71, -.44, .14, 2, -1,.046]
];

function flight(seconds, w, h, reduced) {
  const u = clamp((seconds - 1) / 6.3);
  const wave = Math.sin(Math.PI * u);
  const width = Math.min(h * .65, w * .59, 476) * (.56 + .44 * wave);
  const exit = smooth(.79,1,u) - (1 - smooth(0,.21,u));
  const x = reduced ? w*.52 : w*(u+.055*Math.sin(tau*u)) + exit * width * .66;
  const y = reduced ? h*.34 : h * (.34 + .123 * Math.cos(u*4.65) + .096*wave - .095*smooth(.70,1,u));
  const angle = reduced ? 0 : -.16 + .22 * wave - .14 * smooth(.66,1,u);
  return {x, y, width, angle};
}

function handAt(t, w, h, reduced) {
  const f = flight(t,w,h,reduced);
  const k = f.width/400, c = Math.cos(f.angle), s = Math.sin(f.angle);
  return {x:f.x + (-128*c + 102*s)*k, y:f.y - (128*s+102*c)*k};
}

function letterPath(t, w, h, layout, reduced) {
  const toss = handAt(4.4,w,h,reduced);
  const u = clamp((t - 4.4) / 2.5);
  const flutter = Math.sin(Math.PI*u);
  const swoop = smooth(.015,1,u);
  const size = mix(Math.min(w*.118,h*.088), layout.paperWidth, smooth(.18,1,u)**1.75);
  const dx = Math.min(w*.25,h*.47) * flutter;
  let x = mix(toss.x,layout.centerX,swoop) - dx*(.5+.40*Math.cos(5.1*u));
  let y = mix(toss.y,layout.centerY,swoop) - h*.13*Math.sin(u*tau)*flutter;
  if (reduced) {
    x = layout.centerX;
    y = layout.centerY;
  }
  return {
    x,y,size,
    angle: reduced ? 0 : -31*(1-u)+45*Math.sin(tau*1.27*u)*flutter,
    yaw: reduced ? 0 : 55*Math.sin(tau*1.66*u)*flutter,
    pitch: reduced ? 0 : -49*Math.cos(tau*1.49*u)*flutter
  };
}

function point(ctx,x,y,r,alpha,cross=false) {
  if(alpha<.01 || r<=0) return;
  ctx.globalAlpha=clamp(alpha);
  ctx.fillStyle=cross ? '#fffbd7' : '#ffcf72';
  if(cross){
    ctx.beginPath();
    ctx.moveTo(x-r,y);ctx.lineTo(x-r*.12,y-r*.11);
    ctx.lineTo(x,y-r*1.32);ctx.lineTo(x+r*.12,y-r*.11);
    ctx.lineTo(x+r,y);ctx.lineTo(x+r*.12,y+r*.11);
    ctx.lineTo(x,y+r*1.32);ctx.lineTo(x-r*.12,y+r*.11);
    ctx.fill();
  }else ctx.fillRect(x-r/2,y-r/2,r,r);
}

export function createDelivery(element, parcelSprites) {
  const letter = createLetter(element);
  const sparks = Array.from({length:690},(_, i)=>({
    age: (i+Math.random())/690, phase: Math.random()*tau, drift: Math.random()-.5,
    depth: Math.random(), size:.45+1.8*Math.random()
  }));

  function tail(ctx,t,w,h) {
    const visibility = smooth(1.4,2.3,t) * (1-smooth(6.55,8.45,t));
    if (visibility<=0) return;
    const span = Math.min(h*.22,w*.18);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    // Samples follow the hoofbeats in world time. They linger in the sky
    // for a moment, rolling and falling away independently of the rider.
    const path = [];
    for(let i=0;i<=100;i++){
      const u=i/100;
      const f=flight(t-u*2.28,w,h,false);
      path.push({x:f.x-.32*f.width, y:f.y+.27*f.width+span*(.61*u*u+.075*Math.sin(t*5-u*12))});
    }
    for(let j=0;j<4;j++){
      const grad=ctx.createLinearGradient(path[100].x,0,path[0].x,0);
      grad.addColorStop(0,'#ffbe5a00');grad.addColorStop(.67,'#eda357');grad.addColorStop(1,'#ffe8b7');
      ctx.globalAlpha=visibility*(j===0?.085:.43);
      ctx.strokeStyle=grad;
      ctx.lineWidth=j===0?span*.086:Math.max(.66,span*.009);
      ctx.beginPath();
      path.forEach(({x,y},i)=>{
        const u=i/100;
        ctx.lineTo(x,y+span*(u+.04)*.23*Math.sin(14*u+.8*t+j*2));
      });
      ctx.stroke();
    }
    for(let i=0;i<sparks.length;i++){
      const s=sparks[i],u=s.age;
      const a=path[Math.floor(100*u)];
      const breath=span*(.055+u*.74)*s.depth;
      const twinkle=.65+.35*Math.sin(4*t+s.phase);
      point(ctx,a.x+breath*Math.sin(s.phase+t),a.y+breath*Math.cos(s.phase+t)+s.drift*span*.16,
        i%29===0?4.8*twinkle:s.size,visibility*(1-u)*twinkle,i%29===0);
    }
    ctx.restore();
  }

  function parcel(ctx, parcel, id, t, w, h, camera, reduced) {
    const [start,duration,lane,side,color,sign,front]=parcel;
    const elapsed=t-start;
    if(elapsed<0) return;
    const u=clamp(elapsed/duration);
    const a=handAt(start,w,h,reduced);
    const reach=Math.min(camera.scale,w*.31);
    const endX=widthSafe(w*.5-camera.pan*camera.scale + lane*reach,w);
    const endY=camera.ground+front*h;
    const landing=clamp((elapsed-duration)/.52);
    const bounce=Math.abs(Math.sin(landing*tau)) * (1-landing)**2;
    const arc=4*u*(1-u);
    const extent=Math.min(.165*h,.22*w);
    const span=Math.min(w*.135,Math.max(17,side*Math.min(h*.43,w*.46)));
    const x=reduced?endX:mix(a.x,endX,u)+extent*sign*arc*(.31+id%3*.29);
    const y=reduced?endY:mix(a.y,endY,u)-arc*h*(.244+.038*(id%3))-span*bounce*.63;
    const angle=reduced?0:sign*(1.7+.44*(id%3))*Math.sin(u*Math.PI)*(1-u*.3) + .25*sign*bounce;
    const size=span*(reduced?1:.49+.51*smooth(0,.78,u)+arc*.26);
    if(u>.7){
      ctx.save();
      ctx.translate(endX,endY+span*.1);
      ctx.scale(span*1.14,span*.31);
      const shadow=ctx.createRadialGradient(0,0,.07,0,0,1);
      shadow.addColorStop(0,'#030710dd');shadow.addColorStop(1,'#07111c00');
      ctx.globalAlpha=smooth(.7,1,u);
      ctx.fillStyle=shadow;ctx.fillRect(-1,-1,2,2);
      ctx.restore();
    }
    ctx.save();
    ctx.globalAlpha=smooth(0,.08,u);
    ctx.translate(x,y);
    ctx.rotate(angle);
    ctx.scale(size,size);
    ctx.drawImage(parcelSprites[color],-1,-1.35,2,2);
    ctx.restore();
    if(reduced || elapsed>duration+.52) return;
    ctx.save();ctx.globalCompositeOperation='lighter';
    for(let j=0;j<22;j++){
      const s=sparks[id*22+j];
      const alpha=u<1 ? s.age : 1-landing;
      const dx=u<1 ? s.drift*size : Math.cos(s.phase)*span*landing;
      const dy=u<1 ? -size*(1.9-s.age*1.65) : -Math.sin(Math.PI*landing)*s.depth*span*.6;
      point(ctx,x+dx,y+dy,s.size*(j%5===0?2:1),alpha*.91,j%5===0);
    }
    ctx.restore();
  }
  function widthSafe(x,w){return mix(w*.076,w*.924,clamp((x/w-.076)/.848));}

  // Smaller packages fall away into the distant forest behind the tree.
  function shower(ctx,t,w,h) {
    for(let i=0;i<8;i++){
      const start=tosses[i%4] + .055*(i%3);
      const u=(t-start)/(1.46+.31*(i%3));
      if(u<=0 || u>=1) continue;
      const a=handAt(start,w,h,false);
      const end=w*(i<4 ? .085+.26*i : .21+.235*(i-4));
      const fall=Math.sin(Math.PI*u);
      const x=mix(a.x,end,u) - fall*Math.min(w*.14,136)*(i<4?.82:-.71);
      const y=mix(a.y,h*.83,u) - fall*h*(.24+.05*(i%3));
      const size=Math.min(h*.057,w*.052)*(1.15-.72*u);
      ctx.save();
      ctx.globalAlpha=smooth(0,.12,u)*(1-smooth(.68,1,u));
      ctx.translate(x,y);ctx.rotate((i%2?1:-1)*u*5.6);
      ctx.drawImage(parcelSprites[(i*3)%4],-size,-size,2*size,2*size);
      ctx.restore();
    }
  }

  function draw(ctx, story, w,h) {
    const {deliveryTime:t, reduced, camera, time, phase} = story;
    const layout = deliveryLayout(w,h,t,reduced);
    const done = phase==='complete';
    if (!reduced) {
      tail(ctx,t,w,h);
      shower(ctx,t,w,h);
    }
    for (let i=0;i<presents.length;i++) parcel(ctx,presents[i],i,t,w,h,camera,reduced);
    if(t>=1 && t<7.3){
      const f=flight(t,w,h,reduced);
      const toss = Math.max(...tosses.map(at=>smooth(at-.30,at,t)*(1-smooth(at,at+.36,t))));
      ctx.save();
      ctx.globalAlpha=smooth(1,1.54,t)*(1-smooth(6.76,7.3,t));
      ctx.translate(f.x,f.y);
      ctx.rotate(f.angle);
      ctx.scale(f.width/400,f.width/400);
      drawRider(ctx,t-1,toss,reduced);
      ctx.restore();
    }

    const letterAt=letterPath(t,w,h,layout,reduced);
    if(t>=4.4){
      ctx.save();
      ctx.globalCompositeOperation='lighter';
      const intensity = smooth(4.4,5.6,t);
      const r = letterAt.size;
      const {x,y}=letterAt;
      if(!reduced){
        for(let i=0;i<170;i++){
          const s=sparks[i], a=s.phase+.10*time;
          const pulse=.5+.5*Math.sin(s.phase*10+time*2);
          const reach=.36+.51*s.depth+.04*pulse;
          const dx=Math.cos(a)*r*reach, dy=Math.sin(a)*r*.75*reach;
          point(ctx,x+dx,y+dy,i%10===0?pulse*5:s.size,intensity*(1-s.depth)*pulse,i%10===0);
        }
        if(t<7.7) for(let i=0;i<160;i++){
          const s=sparks[i], prior=t-.76*s.age;
          if(prior<4.4) continue;
          const p=letterPath(prior,w,h,layout,false);
          point(ctx,p.x+s.drift*r*.31,p.y+s.drift*r*.09,s.size*1.45,(1-s.age)*.92,i%11===0);
        }
      }
      ctx.restore();
    }
    letter.draw(t,letterAt,reduced,done);
  }
  return {draw,hide:letter.hide};
}
