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

// The sprites are small enough to reuse for every drifting ember and halo.
// Their cores stay bright even when the tail narrows on a phone.
function starSprite(rgb) {
  const image = document.createElement('canvas');
  image.width = image.height = 64;
  const ctx = image.getContext('2d');
  const gradient = ctx.createRadialGradient(32,32,0,32,32,32);
  gradient.addColorStop(0,'#fffef0');
  gradient.addColorStop(.10,'rgba('+rgb+',1)');
  gradient.addColorStop(.18,'rgba('+rgb+',.65)');
  gradient.addColorStop(.34,'rgba('+rgb+',.24)');
  gradient.addColorStop(.60,'rgba('+rgb+',.065)');
  gradient.addColorStop(1,'rgba('+rgb+',0)');
  ctx.fillStyle=gradient;
  ctx.fillRect(0,0,64,64);
  return {image,ink:'rgb('+rgb+')'};
}

function point(ctx,sprite,x,y,size,alpha,glint=false) {
  if(alpha<.018 || size<=0) return;
  // Keep the finest dust to a single pixel-scale fill. Larger lights
  // use the cached soft sprite, reserving extra work for visible halos.
  if(!glint && size<2.35 && size*alpha<1.35){
    ctx.fillStyle=sprite.ink;
    ctx.globalAlpha=clamp(alpha*1.16);
    ctx.fillRect(x-size*.5,y-size*.5,size,size);
    return;
  }
  const r=size*(glint?5.2:2.7);
  ctx.globalAlpha=clamp(alpha);
  ctx.drawImage(sprite.image,x-r,y-r,r*2,r*2);
  if(glint){
    const a=r*.62;
    ctx.fillStyle='#fffbe6';
    ctx.beginPath();
    ctx.moveTo(x-a,y);ctx.lineTo(x-a*.105,y-a*.085);
    ctx.lineTo(x,y-a*1.34);ctx.lineTo(x+a*.105,y-a*.085);
    ctx.lineTo(x+a,y);ctx.lineTo(x+a*.105,y+a*.085);
    ctx.lineTo(x,y+a*1.34);ctx.lineTo(x-a*.105,y+a*.085);
    ctx.fill();
  }
}

export function createDelivery(element, parcelSprites) {
  const letter = createLetter(element);
  const gold=starSprite('255,179,73'), pearl=starSprite('255,232,168'), ice=starSprite('140,237,248');
  const sparks = Array.from({length:1200},()=>({
    age: Math.random(), phase: Math.random()*tau, drift: Math.random()-.5,
    depth: Math.random(), size:.64+1.64*Math.random()
  }));
  const samples=92;
  const pathX=new Float32Array(samples+1), pathY=new Float32Array(samples+1);
  const strands=[
    {tone:gold, ink:'#ffc057', length:2.91, strength:.96},
    {tone:pearl, ink:'#fff1b9', length:2.55, strength:.76},
    {tone:ice, ink:'#a6f5ff', length:2.31, strength:.49}
  ];

  function tail(ctx,t,w,h) {
    const visibility = smooth(1.4,2.3,t) * (1-smooth(5.76,7.94,t));
    if (visibility<=0) return;
    const span = Math.min(h*.215,w*.20,208);
    const scale=Math.min(1.17,Math.max(.68,span/160));
    const count=w<550?216:392;
    const rider=flight(t,w,h,false);
    const angle=rider.angle, c=Math.cos(angle), s=Math.sin(angle);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    // Each hind hoof starts a strand. The steps dissolve into a slower
    // current as older dust drifts down through the wake.
    for(let j=0;j<strands.length;j++){
      const phase=(t-1)*tau*1.08+(j===0?-.77:.74);
      const hx=-.356-.128*Math.cos(phase+.32);
      const hy=.246-.116*Math.cos(phase+.58);
      const hoofX=rider.x+rider.width*(hx*c-hy*s);
      const hoofY=rider.y+rider.width*(hx*s+hy*c);
      const {tone,ink,length,strength}=strands[j];
      const gain=visibility*strength;
      for(let i=0;i<=samples;i++){
        const u=i/samples;
        const f=flight(t-u*length,w,h,false);
        const link=1-smooth(0,.27,u);
        const curl=Math.sin(11*u+1.16*t+2.09*j)*(.022+.23*u);
        const flow=.10*Math.sin(6.3*u-1.77*t)+u*(.46+.27*u);
        const x=pathX[i]=f.x-.356*f.width-span*(.54*u+.46*u*u)+link*(hoofX-rider.x+.356*rider.width);
        const y=pathY[i]=f.y+.246*f.width+span*(flow+curl)*(1-link)+link*(hoofY-rider.y-.246*rider.width);
        if(x<0 || x>w) continue;
        // Low-density haze under the fine filaments, brightest at the hooves.
        point(ctx,tone,x,y,scale*(6+u*9),gain*.105*(1-u));
      }
      const gradient=ctx.createLinearGradient(pathX[samples],0,hoofX,0);
      gradient.addColorStop(0,ink+'00');
      gradient.addColorStop(.65,ink+'ac');
      gradient.addColorStop(1,ink);
      ctx.globalAlpha=gain*.56;
      ctx.strokeStyle=gradient;
      ctx.lineWidth=scale*(j===0?1.05:.74);
      ctx.beginPath();
      for(let i=0;i<=samples;i++)ctx.lineTo(pathX[i],pathY[i]);
      ctx.stroke();

      for(let i=0;i<count;i++){
        const p=sparks[i*3+j];
        const u=(p.age+t/length)%1;
        const d=u*samples, n=Math.floor(d);
        const spray=span*(.024+u*.39)*p.depth*p.depth*(i%3===0?2.4:.87);
        const x=mix(pathX[n],pathX[n+1],d-n)+spray*Math.cos(p.phase+t*.68);
        if(x<0 || x>w) continue;
        const y=mix(pathY[n],pathY[n+1],d-n)+spray*Math.sin(p.phase+t*.68)+span*p.drift*.045;
        const blink=.54+.46*Math.sin(5.7*t+p.phase+3*u);
        const intensity=gain*(1-u*u)*(.32+.74*blink);
        const glint=i%28===2;
        point(ctx,i%7?tone:pearl,x,y,scale*(glint?1.1+1.25*blink:p.size),intensity,glint);
      }
      point(ctx,pearl,hoofX,hoofY,2.4*scale,gain,true);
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
    const bendX=extent*sign*(.31+id%3*.29), bendY=-h*(.244+.038*(id%3));
    const x=reduced?endX:mix(a.x,endX,u)+arc*bendX;
    const y=reduced?endY:mix(a.y,endY,u)+arc*bendY-span*bounce*.63;
    const angle=reduced?0:sign*(1.7+.44*(id%3))*Math.sin(u*Math.PI)*(1-u*.3) + .25*sign*bounce;
    const size=span*(reduced?1:.49+.51*smooth(0,.78,u)+arc*.26);
    const lifetime=.72;
    if(!reduced && elapsed<duration+lifetime){
      const scale=Math.max(.65,Math.min(1,span/56));
      const tone=color===2?ice:gold;
      ctx.save();
      ctx.globalCompositeOperation='lighter';
      // Use the parcel's actual parabolic trajectory. Every particle stays
      // at its release point, then slowly curls away from the arc.
      const count=w<550?82:117;
      for(let i=0;i<count;i++){
        const p=sparks[id*117+i];
        const age=(p.age+elapsed/lifetime)%1;
        const at=(elapsed-age*lifetime)/duration;
        if(at<0 || at>1) continue;
        const curve=4*at*(1-at);
        const spread=span*(.022+.54*age)*(.23+p.depth)*(i%2?.36:1);
        const across=p.phase+sign*age*2.4;
        const px=mix(a.x,endX,at)+bendX*curve+spread*Math.cos(across);
        const py=mix(a.y,endY,at)+bendY*curve+spread*(Math.sin(across)+age*.34);
        const shimmer=.68+.32*Math.sin(7.2*t+p.phase);
        point(ctx,i%4?tone:pearl,px,py,scale*(i%21===0?2.45:p.size*1.28),
          (1-age*age)*shimmer*1.16,i%21===0);
      }
      if(elapsed<duration){
        point(ctx,tone,x,y-size*.26,size*.44,smooth(0,.12,elapsed)*.37);
      }else{
        const glow=1-smooth(.01,.43,elapsed-duration);
        ctx.translate(endX,endY+span*.17);
        ctx.scale(1,.22);
        point(ctx,gold,0,0,span*(.44+landing*.45),glow*.88);
        point(ctx,pearl,0,0,span*.34,glow*.71);
      }
      ctx.restore();
    }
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
    if(reduced || elapsed<duration || elapsed>duration+.72) return;
    ctx.save();
    ctx.globalCompositeOperation='lighter';
    for(let j=0;j<56;j++){
      const p=sparks[id*77+j];
      const age=(elapsed-duration-p.age*.083)/(.45+p.depth*.18);
      if(age<0 || age>1) continue;
      const side=j%2?1:-1;
      const dx=side*span*(.38+.31*p.drift+(.45+.92*p.depth)*age);
      const dy=span*(.11+.129*Math.cos(p.phase)-(.16+.58*p.age)*4*age*(1-age));
      point(ctx,j%6===0?ice:j%3?gold:pearl,endX+dx,endY+dy,j%13===1?2.08:p.size,
        smooth(0,.07,age)*(1-age*age),j%13===1);
    }
    ctx.restore();
  }
  function widthSafe(x,w){return mix(w*.076,w*.924,clamp((x/w-.076)/.848));}

  // Smaller packages fall away into the distant forest behind the tree.
  function shower(ctx,t,w,h) {
    for(let i=0;i<8;i++){
      const start=tosses[i%4] + .055*(i%3);
      const duration=1.46+.31*(i%3);
      const u=(t-start)/duration;
      if(u<=0 || u>=1) continue;
      const a=handAt(start,w,h,false);
      const end=w*(i<4 ? .085+.26*i : .21+.235*(i-4));
      const fall=Math.sin(Math.PI*u);
      const swing=Math.min(w*.14,136)*(i<4?.82:-.71), rise=h*(.24+.05*(i%3));
      const x=mix(a.x,end,u)-fall*swing;
      const y=mix(a.y,h*.83,u)-fall*rise;
      const size=Math.min(h*.057,w*.052)*(1.15-.72*u);
      ctx.save();
      const visibility=smooth(0,.12,u)*(1-smooth(.68,1,u));
      ctx.globalCompositeOperation='lighter';
      for(let j=0;j<28;j++){
        const p=sparks[i*36+j];
        const age=(p.age+(t-start)/.46)%1;
        const at=u-age*.46/duration;
        if(at<0)continue;
        const arc=Math.sin(Math.PI*at);
        const px=mix(a.x,end,at)-arc*swing;
        const py=mix(a.y,h*.83,at)-arc*rise;
        point(ctx,j%3?gold:pearl,px+p.drift*size*.52,py+Math.sin(p.phase)*size*.21,
          p.size,visibility*(1-age)*.71,j===1);
      }
      ctx.globalCompositeOperation='source-over';
      ctx.globalAlpha=visibility;
      ctx.translate(x,y);ctx.rotate((i%2?1:-1)*u*5.6);
      ctx.drawImage(parcelSprites[(i*3)%4],-size,-size,2*size,2*size);
      ctx.restore();
    }
  }

  function letterDust(ctx,t,time,w,h,layout,current) {
    const {x,y,size}=current;
    const scale=Math.max(.68,Math.min(1,size/276));
    ctx.save();
    ctx.globalCompositeOperation='lighter';
    if(t<7.6) {
      // Wind carries thin strands off each corner, even through the turn.
      const count=w<550?170:282;
      const steps=38;
      for(let i=0;i<=steps;i++){
        const pos=letterPath(t-.83*i/steps,w,h,layout,false);
        pathX[i]=pos.x;
        pathY[i]=pos.y;
      }
      for(let i=0;i<count;i++){
        const p=sparks[i+499];
        const age=(p.age+t/.83)%1;
        if(t-age*.83<4.4) continue;
        const d=age*steps,n=Math.floor(d);
        const wave=age*7.8+t*3.9;
        const side=i%2?1:-1;
        const spread=size*(.10+.40*age)*p.depth;
        const px=mix(pathX[n],pathX[n+1],d-n)+side*size*(.35-.30*age)+spread*p.drift;
        const py=mix(pathY[n],pathY[n+1],d-n)+side*size*.118*Math.sin(wave)+spread*Math.cos(p.phase+age);
        const pulse=.76+.24*Math.sin(p.phase+8*t);
        point(ctx,i%5?gold:ice,px,py,scale*(i%17===0?2.43:p.size*1.25),
          (1-age*age)*pulse*(1-smooth(6.67,7.6,t)),i%17===0);
      }
    }
    // Float behind the paper, leaving the typography completely clear.
    const unfold=smooth(8.55,10.6,t);
    const intensity=smooth(4.49,6.2,t)*(1-.31*unfold);
    for(let i=0;i<214;i++){
      const p=sparks[i+90], a=p.phase+.09*time;
      const pulse=.5+.5*Math.sin(p.phase*10+time*(1.9+p.depth));
      const reach=.49+.36*p.depth+.023*pulse;
      const dx=Math.cos(a)*size*reach, dy=Math.sin(a)*size*(.71+.40*unfold)*reach;
      point(ctx,i%7===0?ice:i%3?gold:pearl,x+dx,y+dy,scale*(i%16===0?1.1+1.56*pulse:p.size),
        intensity*(1-.71*p.depth)*pulse,i%16===0);
    }
    ctx.restore();
  }

  // This layer is local to the envelope so the seal and its dust travel
  // together through the CSS perspective transform, independent of screen size.
  const wax=document.createElement('canvas');
  wax.width=600;
  wax.height=400;
  wax.setAttribute('aria-hidden','true');
  wax.style.cssText='z-index:6;pointer-events:none;display:none';
  element.querySelector('.envelope').append(wax);
  const dust=wax.getContext('2d');
  function sealDust(t,reduced) {
    if(!dust || reduced || t<6.47 || t>=8.46){
      if(wax.style.display!=='none')wax.style.display='none';
      return;
    }
    if(wax.style.display!=='block')wax.style.display='block';
    dust.clearRect(0,0,600,400);
    dust.globalCompositeOperation='lighter';
    const gather=smooth(6.47,7.62,t);
    const pop=smooth(7.60,7.76,t)*(1-smooth(7.8,8.13,t));
    const glow=smooth(6.47,6.93,t);
    point(dust,gold,300,237,50,pop*.57);
    point(dust,pearl,300,237,7.4,pop*.99,true);
    for(let i=0;i<172;i++){
      const p=sparks[i+711];
      const age=clamp((t-7.62-.078*p.age)/.75);
      const angle=p.phase+2.14*gather+p.drift*age;
      const burst=1-(1-age)**2;
      const radius=53+11*p.drift+(1-gather)*94*p.depth+(48+124*p.depth)*burst;
      const x=300+radius*Math.cos(angle);
      const y=237+radius*Math.sin(angle)*(.76+.24*(1-burst))-age*28;
      const blink=.67+.33*Math.sin(p.phase*6+7*t);
      const power=glow*(.20+.39*gather+.42*pop)*(1-smooth(.18,1,age))*blink;
      point(dust,i%6?gold:pearl,x,y,i%14===0?3.5:p.size*1.42,power,i%14===0);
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
    if(!reduced && t>=4.4) letterDust(ctx,t,time,w,h,layout,letterAt);
    sealDust(t,reduced);
    letter.draw(t,letterAt,reduced,done);
  }
  return {draw,hide:letter.hide};
}
