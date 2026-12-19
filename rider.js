// Minute points of light sampled along each articulated part. Cache the base
// starfields separately so the legs, neck, antlers, rider and sleeve can move.
const tau = 2 * Math.PI
const {sin, cos} = Math
const ice = ['#82e0ff','#dbfbff','#ffffff']
const mint = ['#54c8ba','#92ffef','#fffdd4']
const gold = ['#ffa64a','#ffda89','#fff9d9']
const pearl = ['#fff6d7','#ffede0','#ffffff']
const velvet = ['#fc1545','#ff462b','#ffab63']
const shade = ['#6190cf','#a2d5ff','#fff4cb']
let art
function series(seed) {
  return () => {
    seed = (Math.imul(seed,1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}
function circle(c,x,y,r,fill) {
  c.beginPath()
  c.arc(x,y,r,0,tau)
  c.fillStyle = fill
  c.fill()
}
function bloom(c,x,y,r,color) {
  const g=c.createRadialGradient(x,y,0,x,y,r)
  g.addColorStop(0,color+'ba')
  g.addColorStop(.3,color+'49')
  g.addColorStop(1,color+'00')
  circle(c,x,y,r,g)
}
function flash(c,x,y,r,ink) {
  bloom(c,x,y,r*2.55,ink)
  c.fillStyle = '#fffbe9'
  c.beginPath()
  c.moveTo(x,y-r)
  c.lineTo(x+r*.12,y-r*.12)
  c.lineTo(x+.82*r,y)
  c.lineTo(x+r*.12,y+r*.12)
  c.lineTo(x,y+r)
  c.lineTo(x-r*.12,y+r*.12)
  c.lineTo(x-.82*r,y)
  c.lineTo(x-r*.12,y-r*.12)
  c.fill()
}

// Flatten the absolute M/L/Q/C/Z curves once and space the lights by arc
// length. Repeated SVG getPointAtLength calls would retrace the same curve
// thousands of times on the first frame of the flyby.
function scatterAlong(d, random, place) {
  const tokens=d.match(/[MLQCZ]|-?[\d.]+/g)
  let j=0, x=0, y=0, startX=0, startY=0, left=0
  function segment(nx,ny) {
    const dx=nx-x, dy=ny-y
    const length=Math.hypot(dx,dy)
    while (left<length) {
      place(x+dx*left/length,y+dy*left/length)
      left+=1.75+random()*1.55
    }
    left-=length
    x=nx
    y=ny
  }
  while (j<tokens.length) {
    const op=tokens[j++]
    if (op==='Z'){segment(startX,startY);continue}
    const ax=+tokens[j++], ay=+tokens[j++]
    if (op==='M'){startX=x=ax;startY=y=ay;left=0;continue}
    if (op==='L'){segment(ax,ay);continue}
    const bx=+tokens[j++],by=+tokens[j++]
    const x0=x,y0=y
    const cx=op==='C'?+tokens[j++]:bx,cy=op==='C'?+tokens[j++]:by
    const n=Math.max(4,Math.ceil((Math.hypot(ax-x,ay-y)+Math.hypot(bx-ax,by-ay)+Math.hypot(cx-bx,cy-by))/3))
    for(let k=1;k<=n;k++){
      const t=k/n, u=1-t
      const a=op==='C'?u*u*u:u*u, b=op==='C'?3*u*u*t:2*u*t
      const c=op==='C'?3*u*t*t:0, e=op==='C'?t*t*t:t*t
      segment(a*x0+b*ax+c*bx+e*cx,a*y0+b*ay+c*by+e*cy)
    }
  }
}


function stars(bounds,build) {
  const [left,top,width,height]=bounds
  const surface=document.createElement('canvas')
  surface.width=width*2
  surface.height=height*2
  const c=surface.getContext('2d')
  const random=series(width+345*height)
  const glints=[]
  c.setTransform(2,0,0,2,-left*2,-top*2)
  function speck(x,y,palette,r,intensity) {
    const ink = palette[Math.floor(random()*3)]
    c.globalCompositeOperation='lighter'
    if(random()<.18) {
      c.globalAlpha=intensity*.37
      bloom(c,x,y,r*5,palette[0])
    }
    c.globalAlpha=intensity
    circle(c,x,y,r,ink)
    if (random()<.078) glints.push([x,y,palette[0],r,random()*tau])
  }
  function dust(d,palette,density=.08,veil=.1) {
    const path = new Path2D(d)
    // A Bézier curve stays within the bounds of its control points.
    const numbers=d.match(/-?[\d.]+/g).map(Number)
    let minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity
    for(let i=0;i<numbers.length;i+=2){
      minX=Math.min(minX,numbers[i]);maxX=Math.max(maxX,numbers[i])
      minY=Math.min(minY,numbers[i+1]);maxY=Math.max(maxY,numbers[i+1])
    }
    c.globalCompositeOperation='source-over'
    c.globalAlpha=.69
    c.fillStyle='#031934'
    c.fill(path)
    c.globalAlpha=veil
    c.fillStyle=palette[0]
    c.fill(path)
    const n=(maxX-minX)*(maxY-minY)*density
    for(let i=0;i<n;i++){
      const x=minX+random()*(maxX-minX),y=minY+random()*(maxY-minY)
      if(c.isPointInPath(path,2*(x-left),2*(y-top))) {
        speck(x,y,palette,.32+.95*random()**2,.4+.55*random())
      }
    }
  }
  function thread(d,palette,size=1,spread=.54,power=1) {
    c.globalCompositeOperation='lighter'
    c.globalAlpha=.21*power
    c.lineWidth=.8*size
    c.strokeStyle=palette[1]
    c.stroke(new Path2D(d))
    scatterAlong(d,random,(x,y)=>{
      const r=size*(.52+.88*random())
      speck(x+spread*(random()-.5),y+spread*(random()-.5),palette,r,power*(.76+random()*.24))
      if(random()<.59) {
        const radius=1+random()*4
        speck(x+radius*(random()-.5),y+radius*(random()-.5),palette,.3+random()*.52,.64*power)
      }
    })
  }
  function form(d,palette,density=.08,veil=.1,size=1) {
    dust(d,palette,density,veil)
    thread(d,palette,size)
  }
  function gem(x,y,r,palette=gold) {
    c.globalCompositeOperation='lighter'
    c.globalAlpha=.7
    bloom(c,x,y,r*3,palette[0])
    c.globalAlpha=1
    circle(c,x,y,r*.31,palette[2])
    glints.push([x,y,palette[0],r,random()*tau])
  }
  build({form,thread,gem,dust})
  return (ctx,time)=>{
    ctx.save()
    ctx.drawImage(surface,left,top,width,height)
    ctx.globalCompositeOperation='lighter'
    const opacity=ctx.globalAlpha
    for(const [x,y,color,size,phase] of glints){
      const v = .5+.5*sin(phase+time*(3+size))
      if(v<.48)continue
      ctx.globalAlpha=opacity*v*v
      if(size>1.28)flash(ctx,x,y,size*(1.65*v),color)
      else circle(ctx,x,y,size*(.74+.62*v),paletteWhite)
    }
    ctx.restore()
  }
}
const paletteWhite='#fffdeb'

function makeArt(){
  const body=stars([-163,-18,269,109],({form,thread,gem})=>{
    form('M-112 31 Q-131 27 -143 7 Q-124 9 -108 17 C-92 -10 -52 4 -23 6 Q36 10 66 -4 Q95 17 81 44 Q67 76 29 66 Q-24 52 -67 63 Q-104 69 -112 31Z',ice,.081,.065,1.25)
    thread('M-110 37 Q-110 8 -76 6 M-37 54 Q14 65 54 57',pearl,.81)
    form('M-63 3 Q-28 11 31 4 L39 27 Q-20 69 -74 33Z',mint,.058,.055,.82)
    thread('M-73 27 Q-22 60 36 22',gold,1.08)
    for(let i=0;i<5;i++)gem(-102+6*i,22+7*sin(i*2.3),1.4,pearl)
    gem(-36,43,2.8)
  })
  const head=stars([24,-171,181,259],({form,thread,gem,dust})=>{
    thread('M123 -63 Q140 -103 123 -144 M135 -88 Q151 -107 149 -140 M136 -94 Q164 -96 174 -124 M133 -80 Q159 -80 169 -96',gold,1.08,.8,.8)
    thread('M104 -55 Q105 -80 85 -98 C68 -115 69 -129 71 -146 M91 -90 Q65 -90 46 -126 M77 -105 Q54 -111 51 -138 M87 -98 Q95 -121 90 -154 M102 -79 Q117 -104 110 -136 M102 -73 Q119 -79 125 -93',gold,1.53,.87)
    thread('M109 -61 Q105 -87 89 -99 Q73 -115 71 -138 M141 -99 Q163 -101 173 -122',pearl,.78)
    for(const [x,y] of [[90,-154],[46,-126],[120,-87],[149,-139],[85,-98],[133,-82],[52,-137]])gem(x,y,3.35)
    dust('M35 9 Q70 -5 95 -60 Q123 -82 148 -51 L181 -42 Q195 -36 180 -22 Q160 -14 137 -18 Q125 -6 103 36 Q93 51 61 63 L45 56Z',ice,.104,.085)
    thread('M33 9 Q70 -5 95 -60 Q123 -82 148 -51 L181 -42 Q195 -36 180 -22 Q160 -14 137 -18 Q125 -6 103 36 Q93 51 61 63',ice,1.39)
    thread('M54 56 Q83 40 96 18 M114 -10 Q118 -22 122 -29 M151 -26 Q163 -21 175 -29',pearl,.87)
    form('M102 -57 Q83 -80 52 -74 Q68 -51 100 -49Z',ice,.08,.05,.99)
    thread('M93 -56 Q78 -60 65 -69 M101 -53 Q117 -24 149 -24 M151 -46 Q144 -32 155 -20 M151 -25 Q90 2 43 -16',gold,.81)
    dust('M118 -47 Q127 -59 140 -52 Q138 -34 118 -47Z',gold,0,0)
    thread('M119 -48 Q129 -56 139 -50 Q135 -39 123 -46',gold,1)
    gem(133,-49,2.45,pearl)
    thread('M66 -19 Q80 3 110 7 M72 -25 Q82 -5 114 0',gold,1.2)
    gem(106,13,5.5)
    gem(84,-8,2.7)
    form('M175 -45 Q193 -50 191 -37 Q189 -26 176 -31 Q172 -35 175 -45Z',velvet,.16,.21,1)
    gem(183,-38,4.85,velvet)
    gem(125,-69,2.45,ice)
  })
  const bag=stars([-75,-94,137,137],({form,thread,gem})=>{
    form('M-42 -25 L-51 -62 L-20 -71 L-12 -45Z',gold,.06,.08,.88)
    form('M-20 -38 L-14 -79 L15 -75 L17 -31Z',velvet,.13,.18,.96)
    thread('M-37 -66 L-30 -37 M-45 -53 L-20 -59 M2 -76 L-2 -36 M-15 -66 L18 -61',gold,.85)
    form('M-26 -38 C-65 -32 -71 20 -26 25 Q-8 29 43 17 Q61 -7 13 -33 L29 -52 L12 -48 L6 -60 L-16 -49 L-38 -47 Z',mint,.09,.075,1.11)
    thread('M-30 -36 Q2 -39 20 -28 M-28 -32 Q2 -31 19 -33 M-24 -32 Q-55 -21 -42 -14',gold,1)
    gem(-42,-13,3.8)
    gem(-34,4,2.8,ice)
  })
  const coat=stars([-86,-73,171,153],({form,thread,gem})=>{
    form('M-49 -55 Q-22 -74 9 -37 Q14 -26 38 -28 L41 -6 Q32 1 10 -10 L16 7 L-67 8 Q-58 -38 -49 -55Z',velvet,.19,.27,1.48)
    form('M-64 -7 Q-22 6 13 -5 L18 8 Q-14 23 -68 8Z',pearl,.142,.11,.99)
    thread('M-60 -26 Q-29 -8 11 -19 M-55 -30 Q-34 -17 8 -27',gold,.81)
    form('M-35 3 Q-23 -18 11 1 L7 34 L-14 30 L-8 19 Q-40 23 -35 3Z',velvet,.17,.22,1)
    form('M-13 26 L11 27 L8 53 Q25 57 19 68 L-17 63Z',shade,.05,.05,.78)
    thread('M-13 32 L11 34 M-13 36 L10 38 M-16 58 L16 61',gold,1.03)
    form('M36 -27 Q45 -33 53 -23 Q66 -27 60 -10 Q53 -4 39 -9Z',gold,.096,.08,.9)
    thread('M38 -30 L42 -6 M41 -29 L45 -7',pearl,1.2)
    gem(47,-12,3.2)
  })
  const face=stars([-116,-81,179,168],({form,thread,gem,dust})=>{
    form('M-35 -8 Q-32 -36 -46 -31 Q-65 -18 -88 -29 Q-72 -31 -65 -47 C-50 -75 22 -76 28 -21Z',velvet,.218,.29,1.48)
    thread('M-86 -29 Q-63 -35 -62 -48 C-41 -74 18 -68 28 -21',gold,.79)
    thread('M-22 -57 Q-51 -52 -62 -41 M16 -34 Q3 -47 -7 -47',velvet,1.14)
    form('M-94 -38 Q-79 -45 -76 -31 C-73 -16 -102 -11 -99 -28 Q-99 -35 -94 -38Z',pearl,.23,.18,1.1)
    gem(-91,-28,4.5)
    form('M-26 -18 Q-52 -3 -36 14 Q-50 19 -37 28 C-38 42 -50 37 -57 33 Q-57 46 -37 47 Q-44 56 -52 53 Q-30 65 -17 60 Q3 69 15 53 Q33 55 28 43 Q45 31 30 13 L30 -20Z',pearl,.15,.16,1.13)
    dust('M-25 -16 L29 -21 Q38 -3 26 11 Q13 6 -5 10 Q-26 15 -25 -16Z',gold,.052,.15)
    form('M-35 -10 Q-45 -14 -39 -26 Q-36 -36 -24 -36 Q-13 -43 0 -38 Q15 -42 27 -31 Q40 -25 32 -17 L29 -15 Q15 -21 10 -17 Q-2 -21 -10 -16 Q-18 -16 -35 -10Z',pearl,.20,.15,1.14)
    dust('M-16 0 Q-5 -8 2 -1 Q-6 4 -16 0 M15 -2 Q20 -10 27 -3 Q21 3 15 -2Z',gold,0,0)
    thread('M-16 -3 Q-9 -9 0 -5 M16 -7 Q22 -11 27 -5',pearl,.97)
    thread('M-15 0 Q-7 -5 0 0 M18 -2 Q22 -7 26 -2',gold,.75)
    dust('M-8 14 Q0 9 23 13 Q15 39 -8 14Z',gold,0,0)
    thread('M-4 17 Q10 33 21 15',gold,.73)
    thread('M-24 7 Q-25 22 -39 24 M6 9 Q-9 7 -13 14 Q-24 21 -28 15 Q-25 29 10 17 Q24 26 31 15 Q20 8 13 12',pearl,1.02)
    thread('M23 30 Q17 50 -17 48 M-14 30 Q-29 48 -43 35 M-35 51 Q-10 61 4 50',pearl,.8)
    form('M1 6 Q2 0 9 0 Q18 1 17 6 Q11 11 1 6Z',velvet,.20,.19,.79)
    gem(8,3,2)
    gem(-21,18,2.5)
    gem(-20,-32,3.7)
  })
  const glove=stars([-41,-30,65,60],({form,thread,gem})=>{
    form('M-13 -11 Q13 -19 11 0 Q15 6 4 6 Q2 19 -14 9Z',gold,.15,.11,1.24)
    thread('M-24 -16 Q-13 -6 -21 14 M-16 -14 Q-5 -6 -14 14',pearl,1.7)
    gem(-8,9,2.9)
  })
  return {body,head,bag,coat,face,glove}
}

// Specks on the moving bones stay at fixed fractions of each segment.
function limb(c,a,b,r1,r2,palette,time) {
  const dx=b.x-a.x,dy=b.y-a.y
  const length=Math.hypot(dx,dy)
  const n=Math.ceil(length/2.2)
  const alpha=c.globalAlpha
  c.save()
  c.translate(a.x,a.y)
  c.rotate(Math.atan2(dy,dx))
  c.beginPath()
  c.moveTo(0,-r1)
  c.lineTo(length,-r2)
  c.lineTo(length,r2)
  c.lineTo(0,r1)
  c.closePath()
  if(palette===velvet) {
    c.globalAlpha=alpha*.62
    c.fillStyle='#021627'
    c.fill()
  }
  c.globalAlpha=alpha*.13
  c.fillStyle=palette[0]
  c.fill()
  const random=series(441+n)
  for (let i=0;i<=n;i++){
    const u=i/n, w=r1+(r2-r1)*u
    for(let k=-1;k<=1;k+=2){
      c.globalAlpha=alpha*(.75+.25*sin(time*4+random()*tau))
      circle(c,length*u,k*w+random()-.5,.65+random()*.81,palette[Math.floor(random()*3)])
    }
    for(let j=0;j<.31*w;j++){
      c.globalAlpha=alpha*(.48+.52*random())
      circle(c,length*u,(2*random()-1)*w,.4+random()*.73,palette[0])
    }
  }
  c.restore()
}
function leg(c,phase,front,near){
  const extend=.5+.5*cos(phase), reach=sin(phase)
  c.save()
  c.translate(front?59:-80,front?37:34)
  if(!front)c.scale(-1,1)
  if(!near)c.globalAlpha*=.72
  const thigh=(front?1.27:1.93)-(front?1.26:1.52)*extend + .13*reach
  const second=(front?2.56:.63)*(1-extend)+(front?.11:-.17)*extend+.33*reach
  const third=(front?1.67:1.42)-(front?1.24:1.27)*extend+.42*reach
  let p={x:0,y:0}
  const move=(angle,len,r1,r2,palette)=>{
    const q={x:p.x+cos(angle)*len,y:p.y+sin(angle)*len}
    limb(c,p,q,r1,r2,palette,phase)
    p=q
  }
  move(thigh,front?35:42,front?11:14,5,ice)
  move(second,front?36:38,5,3,ice)
  move(third,25,3,3.7,ice)
  move(third+.3+.15*reach,14,4,2,gold)
  flash(c,p.x,p.y,2.8+sin(phase*2),gold[1])
  c.restore()
}

export function drawRider(ctx,seconds,toss=0,reduced=false) {
  if(!art)art=makeArt()
  const t=reduced?0:seconds
  const g=t*tau*1.08
  const action=Math.min(1,Math.max(0,toss))
  const bob=reduced?0:3.6*sin(g-.75)
  const bounce=2.4*sin(g+.2)
  const hand={x:-107-21*action,y:-45-57*action-bob*action+3*(1-action)*sin(g)}
  ctx.save()
  ctx.translate(0,bob)
  ctx.save()
  ctx.globalCompositeOperation='lighter'
  leg(ctx,g+1.05,true,false)
  leg(ctx,g+.74,false,false)
  leg(ctx,g-.55,true,true)
  leg(ctx,g-.77,false,true)
  ctx.restore()
  art.body(ctx,t)
  ctx.save()
  ctx.translate(68,24)
  ctx.rotate(.032*sin(g-.7))
  ctx.translate(-68,-24)
  art.head(ctx,t)
  ctx.restore()
  ctx.save()
  ctx.translate(-97,-6)
  ctx.rotate(.042*sin(t*4.3))
  art.bag(ctx,t)
  ctx.restore()
  const shoulder={x:-43,y:-51+bounce}
  const dx=hand.x-shoulder.x,dy=hand.y-shoulder.y
  const span=Math.hypot(dx,dy)
  const bend=Math.sqrt(Math.max(25,52*52-span*span*.25))
  const elbow={x:shoulder.x+.5*dx+bend*dy/span,y:shoulder.y+.5*dy-bend*dx/span}
  const angle=Math.atan2(hand.y-elbow.y,hand.x-elbow.x)
  limb(ctx,shoulder,elbow,15,13,velvet,t)
  limb(ctx,elbow,{x:hand.x-18*cos(angle),y:hand.y-18*sin(angle)},13,14,velvet,t)
  ctx.save()
  ctx.translate(hand.x,hand.y)
  ctx.rotate(angle)
  art.glove(ctx,t)
  ctx.restore()
  ctx.translate(0,bounce)
  art.coat(ctx,t)
  ctx.translate(-7,-82+2.2*sin(g-.3))
  ctx.rotate(.075*sin(g-.7)-.07*action)
  art.face(ctx,t)
  ctx.restore()
  return {x:hand.x,y:hand.y+bob}
}
