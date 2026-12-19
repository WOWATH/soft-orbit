import { frameStory, smooth } from './camera.js'

// World-space point clouds. The same points travel between all four formations.
const TAU = Math.PI * 2
const STRIDE = 17
const modes = ['tree', 'grow', 'scatter', 'spiral']

function wirePosition(u, offset = 0) {
  const a = .73 + u * TAU * 6.35 + offset
  const y = .13 + 1.68*u + .021*Math.cos(a*3+.4)
  const radius = .71 * Math.pow(1 - y/2.01, .88) + .006*Math.sin(a*8)
  return [Math.cos(a)*radius, y, Math.sin(a)*radius]
}

function buildParticles() {
  let seed = 0x3bd89e5
  const random = () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return seed / 4294967296
  }
  const points = []
  function point(x, y, z, color, size, kind = 0, brightness = 1, tier = -1) {
    const a = random() * TAU
    const scatterBand = random() * 4
    const spread = scatterBand % 1 - .5
    const r = .12 + 1.32 * Math.sqrt(random())
    const swirl = Math.floor(scatterBand) * Math.PI / 2 + r * 3.6 + spread * spread * Math.sign(spread) * 2.8
    const elevation = .08 * Math.sin(swirl) * r + .13 * Math.sin(a) + .43 * spread
    const ring = .38 + .58 * Math.pow(random(), .6)
    const twist = a * 3 + ring * 14
    let birth=-1, joint=0
    if(tier>=0){
      const base=.105+.18*tier
      const length=.72*Math.pow(1-base/1.99,.87)
      const reach=Math.hypot(x,z)/length
      birth=.09*tier+.020*(1+Math.cos(3*Math.atan2(z,x)))+.024*reach
      joint=base+.072+.53*length+.04*reach
    }
    points.push(x, y, z,
      Math.cos(swirl) * r, 1.0 + elevation, Math.sin(swirl) * r,
      Math.cos(twist) * ring, .55 + .22 * (1 - ring) + .045 * Math.sin(twist * 2) + (random() - .5) * .075, Math.sin(twist) * ring,
      color[0] * brightness, color[1] * brightness, color[2] * brightness, size, kind, random() * TAU, birth, joint)
  }
  const green = [
    [.08,.45,.32], [.14,.65,.43], [.12,.75,.50], [.35,.88,.52],
    [.53,.90,.58], [.08,.54,.48], [.26,.73,.38], [.45,.81,.32]
  ]
  const ice = [.77,1,.86]
  const gold = [1,.72,.36]
  const ivory = [1,.9,.63]
  const bulbs = [ivory, gold, gold, [1,.17,.085], [1,.10,.27], [.18,.66,1], [.12,.99,.66], [.65,.35,1]]
  const pick = list => list[Math.floor(random()*list.length)]

  // Small branchlets grow away from a central rib. Varying each bough's
  // length and angle breaks up the rings when the tree is seen in profile.
  for (let level = 0; level < 10; level++) {
    const base = .105 + .18 * level
    const radius = .72 * Math.pow(1 - base / 1.99, .87)
    const rise = .072 + .53 * radius
    const count = Math.round(8 + 31 * radius)
    const levelOffset = level * 1.86
    for (let branch = 0; branch < count; branch++) {
      const az = TAU * (branch + random() * .38) / count + levelOffset
      const len = radius * (.83 + .20 * random())
      const lift = (random() - .5) * .071
      const bend = (random() - .5) * .27
      const shade = .63 + random() * .48
      const ribs = Math.round(9 + 30 * len)
      for (let k = 0; k < ribs; k++) {
        const u = .08 + .92 * k / (ribs - 1)
        const angle = az + bend * u
        const radial = len * u
        const stemY = base + rise * (1-u) * (1-u) + .027 * u*u*u + lift * u
        const breadth = len * (.27 * Math.sin(Math.PI * u) + .018)
        for (let side = -1; side <= 1; side += 2) {
          for (let n = 0; n < 2; n++) {
            const s = (n + random()) / 2
            const across = breadth * side * s
            const along = radial + (.018 + .061 * Math.sin(u * Math.PI)) * s
            const x = along*Math.cos(angle) - across*Math.sin(angle)
            const z = along*Math.sin(angle) + across*Math.cos(angle)
            const y = stemY + (.026 + .026 * u) * s + (random() - .5)*.022
            const color = random() < .092 && u > .68 ? ice : pick(green)
            point(x,y,z,color,1.48+random()*1.94,0,shade*(.59+.62*u),level)
          }
        }
      }
    }
  }
  for (let i=0; i<290; i++) {
    const y = .019 + random() * 1.91
    const angle = random() * TAU
    const radius = .042 * (1-y/2) * random()
    point(Math.cos(angle)*radius, y, Math.sin(angle)*radius, y < .18 ? [.63,.44,.24] : green[1], 1.3)
  }
  for(let i=0;i<290;i++){
    const u=random(), a=random()*TAU, r=.057*(1-u)*Math.sqrt(random())
    point(Math.cos(a)*r,1.79+.16*u,Math.sin(a)*r,pick(green),1.2+random()*.7,0,.95)
  }

  // Closely spaced pinpricks form the fine gold cable between the coloured bulbs.
  for(let i=0;i<1740;i++){
    const u = i/1739
    const p = wirePosition(u, .009 * Math.sin(u * 1610))
    point(...p, random()<.21 ? ivory : [1,.60,.19], 1.3+random()*.92, 1, .71+random()*.34)
  }
  for(let i=0;i<176;i++){
    const u = (i + .3*random())/176
    const p = wirePosition(u, 0)
    const color = pick(bulbs)
    const b = .8 + random()*.42
    const size = 5.4 + random()*5.1
    point(...p,color,size,2,b)
    if(i%3!==1) point(...p,color,20+random()*15,3,.35)
    if (i%6===0) point(...p,ivory,18+random()*11,4,.95)
  }
  // Suspended baubles are hollow point shells, so their highlights turn
  // with the branches and the lights behind them can shine through.
  const enamel = [[1,.055,.105], [1,.59,.11], [.12,.76,1], [1,.18,.055], [1,.77,.36]]
  for (let level=0;level<8;level++) {
    const count = 7 - Math.floor(level*.64)
    const base = .105 + .18*level
    for(let j=0;j<count;j++) {
      const az=level*2.34+TAU*(j+.28*random())/count
      const r=.70*Math.pow(1-base/2,.88)*(.89+.12*random())
      const x=r*Math.cos(az), z=r*Math.sin(az), y=base+.028+.07*random()
      const size=(.025+.013*random())*(1-.059*level)
      const color=enamel[(j+2*level)%enamel.length]
      for(let k=0;k<7;k++) point(x,y+size*(1+k*.21),z,gold,1.5,1,.72)
      for(let k=0;k<40;k++) {
        const h=k/20-.975, az=k*2.39996
        const dx=Math.sqrt(1-h*h)*Math.cos(az), dz=Math.sqrt(1-h*h)*Math.sin(az)
        const glint=h>.45 && dx<-.26 && dz>.05
        point(x+size*dx,y+size*h,z+size*dz,glint?ivory:color,glint?2.5:1.84,1,.83+.29*h)
      }
      point(x,y,z,color,11,2,.68)
      point(x,y,z,color,33,3,.46)
      point(x-.5*size,y+.5*size,z,ivory,14,4,.91)
    }
  }
  for (let i=0; i<220; i++) {
    const u=random()
    const radius=.60*Math.pow(1-u,.77)*(.68+.29*random())
    const az=random()*TAU
    point(Math.cos(az)*radius,.16+u*1.65,Math.sin(az)*radius,pick([ice,ivory,gold]),1.3+random()*1.6,1,.82)
  }

  // Sample the face, edges, and folds of a five-point star.
  const starY = 2.018, starR = .108
  function starPoint(i) {
    const a = Math.PI*.5 + i*Math.PI*.2
    const r = starR * (i%2===0 ? 1 : .43)
    return [r*Math.cos(a),r*Math.sin(a)]
  }
  for (let i=0; i<10; i++) {
    const a=starPoint(i), b=starPoint(i+1)
    for(let j=0;j<41;j++){
      const radius=Math.sqrt(random()), t=random()
      const x=radius*(a[0]*t+b[0]*(1-t)), y=radius*(a[1]*t+b[1]*(1-t))
      point(x,starY+y,(1-radius)*.037, i%2 ? gold : ivory, .9+random()*.8,5,.53+.38*random())
    }
    for(let j=0;j<17;j++){
      const t=j/17
      point(a[0]*(1-t)+b[0]*t,starY+a[1]*(1-t)+b[1]*t,0,ivory,1.45,5)
    }
  }
  point(0,starY,0,gold,154,6,.42)
  point(0,starY,0,ivory,69,8,1)

  // Ground points form interrupted ellipses around the foot of the tree.
  for(let i=0;i<2150;i++){
    const ring=Math.floor(random()*6)
    const a=random()*TAU
    const radius=.5+ring*.123 + .01*Math.sin(a*5+ring) + (random()-.5)*.018
    const bright=.11+.45*Math.pow(.5+.5*Math.sin(a*3+ring*.5),2)
    point(Math.cos(a)*radius,-.025,Math.sin(a)*radius,ring%2?gold:[.33,.94,.78],1.05+random()*1.23,9,bright)
  }
  for(let i=0;i<410;i++){
    // Normalised coordinates keep snow across the whole viewport at any aspect.
    point(random()*2-1,random()*2-1,random(),[.64+.23*random(),.74+.16*random(),.66+.16*random()],.63+random()**3*1.86,10,.23+random()*.66)
  }
  addReindeer(point, random)
  // Reuse a small constellation for each sweep of light.
  for (let i = 0; i < 192; i++) {
    const a = TAU * i / 192
    const radius = .74 + .26 * random()
    point(Math.cos(a)*radius, Math.sin(a)*radius, random(), pick([ivory, ice, gold]), 1.7+random()*2, 12)
  }
  addShoots(point, random)
  return new Float32Array(points)
}

function addShoots(point, random) {
  for(let i=0;i<810;i++){
    const t=i/809, a=random()*TAU, r=(.0052-.002*t)*Math.sqrt(random())
    const x=.025*Math.sin(t*2.2)+r*Math.cos(a)
    const z=.006*Math.cos(t*3)+r*Math.sin(a)
    point(x,.235*t,z,[.49,.89,.42],1.74,19,.55+.36*Math.sin(a))
  }
  // A fine yellow-green edge, midrib and branching veins on each blade.
  for(const side of [-1,1]){
    for(let i=0;i<2700;i++){
      const edge=i<420
      const u=random(), v=edge?(i%2?1:-1):random()*2-1
      const spread=Math.sin(Math.PI*u)**.8
      const length=side>0?.305:.268
      const y=.215+.125*u+.11*Math.sin(Math.PI*u)-.033*v*v*spread
      const z=side*(.11*u+.064*spread*v)
      const vein=Math.abs(v)<.055 || Math.abs(Math.sin((u-.18*Math.abs(v))*Math.PI*7))<.11
      const ink=vein?[.86,.97,.52]:edge?[.74,.96,.59]:v>.15?[.27,.69,.32]:[.49,.81,.40]
      point(.023+side*(length*u+.017*v*spread),y+.052*v*spread,z,ink,vein?2.08:1.57,16,.56+random()*.39)
    }
  }
  // A small cluster of fresh needles connects each new whorl to the leader.
  for(let i=0;i<510;i++){
    const u=random(), angle=random()*TAU
    const r=.063*Math.sin(Math.PI*u)**.82*(1-.65*u)*Math.sqrt(random())
    const ink=u>.75?[.72,.88,.53]:[.39,.72,.41]
    point(Math.cos(angle)*r,u*.34,Math.sin(angle)*r,ink,1.3+random()*.6,20,.62+random()*.3)
  }
}

// A side-on, leaping stag. Keep gaps between the pearl-like dots so the
// ornament reads as a constellation even when it crosses bright branches.
function addReindeer(point, random) {
  const silver = [.86, .94, 1]
  const white = [1, .98, .88]
  const outline = [
    [-.49,.13],[-.43,.095],[-.36,.137],[-.20,.16],[.04,.175],
    [.135,.20],[.235,.352],[.235,.424],[.299,.385],[.34,.384],
    [.385,.355],[.478,.352],[.496,.327],[.465,.303],[.367,.285],
    [.319,.276],[.269,.17],[.209,.081],[.161,.036],[.059,-.009],
    [-.073,-.015],[-.198,-.04],[-.299,-.072],[-.39,-.055],
    [-.431,.003],[-.444,.062]
  ]
  function sprinkle(x, y, bright = false, shade = 1) {
    const size = bright ? 3.3 + random() * .9 : 2.4 + random() * .85
    point(x * .79, y * .79, random() * .012, bright ? white : silver, size * 1.27, 11, shade)
  }
  function stroke(path, shade = 1, gap = .018) {
    for (let i = 1; i < path.length; i++) {
      const [x, y] = path[i-1]
      const dx = path[i][0]-x, dy = path[i][1]-y
      const steps = Math.max(1, Math.round(Math.hypot(dx,dy)/gap))
      for (let j=0; j<steps; j++) {
        sprinkle(x + dx*j/steps, y + dy*j/steps, random()<.23, shade)
      }
    }
    sprinkle(...path[path.length-1], true, shade)
  }
  stroke([...outline, outline[0]])
  for(let i = 0; i < 1050; i++) {
    const x = random() - .5, y = random() * .53 - .08
    let inside = false
    for(let j=0, k=outline.length-1; j<outline.length; k=j++) {
      const [ax,ay]=outline[j], [bx,by]=outline[k]
      if((ay>y)!==(by>y) && x<(bx-ax)*(y-ay)/(by-ay)+ax) inside=!inside
    }
    if(inside) sprinkle(x,y,false,.31+.51*random())
  }
  // Extended rear legs, folded forelegs, and split hooves.
  stroke([[-.34,-.03],[-.368,-.123],[-.507,-.165],[-.578,-.288],[-.606,-.298]])
  stroke([[-.266,-.055],[-.346,-.153],[-.482,-.191],[-.554,-.291],[-.578,-.288]],.65)
  stroke([[-.30,-.06],[-.29,-.145],[-.426,-.216],[-.481,-.34],[-.515,-.361]],.68)
  stroke([[.111,.03],[.163,-.071],[.319,-.132],[.284,-.226],[.298,-.258]])
  stroke([[.172,.052],[.199,-.043],[.346,-.109],[.347,-.144],[.307,-.231]],.74)
  stroke([[.075,.007],[.12,-.094],[.22,-.185],[.146,-.228],[.13,-.25]],.65)
  // Two branching antlers tilt back into the leap.
  stroke([[.278,.38],[.245,.466],[.159,.504],[.081,.57],[.024,.65]])
  stroke([[.207,.484],[.213,.552],[.197,.602]])
  stroke([[.123,.537],[.108,.604],[.119,.657]])
  stroke([[.073,.58],[.014,.587],[-.032,.623]])
  stroke([[.312,.383],[.314,.471],[.276,.541],[.236,.578],[.221,.659]],.82)
  stroke([[.297,.507],[.341,.551],[.35,.606]],.82)
  stroke([[.253,.562],[.268,.617],[.258,.662]],.82)
  sprinkle(.359,.348,true)
}

const vertex = `
attribute vec3 aTree, aCloud, aRing, aColor, aStyle;
attribute vec2 aBud;
uniform vec2 uViewport;
uniform float uScale, uAngle, uClock, uDpr, uScatter, uSpiral, uLights, uGrowth;
uniform vec3 uDeer;
uniform vec2 uBuildFrom;
uniform vec4 uPulse;
uniform vec4 uCamera, uPlant; // pivot, pan, relative depth, ground light
uniform vec2 uBotany;
uniform vec2 uScene;
uniform vec4 uGesture; // scene NDC x,y, smoothed pressure, motion enabled
varying vec3 vColor;
varying float vKind;
float perspectiveAt(float depth) {
  return 5.9 / (5.9 - .62 * depth * uCamera.z);
}
void main() {
  float kind = aStyle.y, phase = aStyle.z;
  vKind = kind;
  float radius = aStyle.x;
  vColor = aColor;
  vec2 screen;
  float fixedStar = step(4.5,kind)*(1.-step(8.5,kind));
  if((kind<8.5 && uScene.y>.5 && (uPlant.y<=.001 || (kind>.5 && uLights<=.001))) ||
      (kind>10.5 && kind<11.5 && uDeer.z<=0.) ||
      (kind>11.5 && kind<12.5 && uPulse.z>=1.) ||
      (kind>19.5 && (uBotany.x<=.02 || uBotany.x>=1.))) {
    gl_Position=vec4(2.,2.,0.,1.);
    gl_PointSize=1.;
    return;
  }
  if(kind > 19.5){
    float age=uBotany.x;
    vec3 p=aTree;
    p.y+=.10+1.81*age;
    p*=uPlant.x;
    float cs=cos(uAngle), sn=sin(uAngle);
    vec2 ground=vec2(p.x*cs+p.z*sn,p.z*cs-p.x*sn);
    screen=vec2(ground.x-uCamera.y,(p.y-uCamera.x)*.99057-ground.y*.137)*perspectiveAt(ground.y)*2.*uScale/uViewport;
    vColor*=uPlant.y*uScene.y*smoothstep(.02,.13,age)*(1.-smoothstep(.89,1.,age));
  }else if(kind > 12.5){
    bool stem=kind>18.5;
    if(uPlant.w<=.001){
      gl_Position=vec4(2.,2.,0.,1.);
      gl_PointSize=1.;
      return;
    }
    vec3 p=aTree;
    float theta=.48+.69*sin(uAngle-.54);
    if(!stem){
      float reach=smoothstep(0.,.32,length(p.xz));
      p.y=mix(p.y,.215+.27*(p.y-.215)-.13*reach,uBotany.y);
      p.xz*=1.+.22*uBotany.y;
      float glimmer=.5+.5*cos(phase*4.+uClock*2.1-reach*7.);
      glimmer*=glimmer; glimmer*=glimmer; glimmer*=glimmer;
      vColor+=vec3(.32,.30,.115)*glimmer;
      radius*=1.06+.52*glimmer;
    }else{
      vColor*=1.-.28*uBotany.y;
    }
    p*=uPlant.z;
    p.xz*=.4+.6*min(1.,uPlant.z);
    float cs=cos(theta),sn=sin(theta);
    vec3 view=vec3(p.x*cs+p.z*sn-uCamera.y, p.y-uCamera.x, p.z*cs-p.x*sn);
    float perspective=perspectiveAt(view.z);
    screen=vec2(view.x,view.y*.99057-view.z*.137)*perspective*uScale*2./uViewport;
    vColor*=uPlant.w*.86;
    radius*=perspective*max(.52,min(1.,uPlant.z));
  } else if(kind > 11.5){
    float p=uPulse.z;
    float reach=.2+(.95-p*.38)*p;
    float scale=mix(1.05,.32,uPulse.w);
    vec2 offset=aTree.xy*vec2(1.,mix(.18,1.,uPulse.w))*reach*scale;
    offset.y+=.065*p*aTree.z;
    screen=(uPulse.xy+offset)*uScale*2./uViewport;
    vColor*=smoothstep(0.,.12,p)*(1.-smoothstep(.18,1.,p))*(.4+.6*aTree.z);
  } else if(kind > 10.5){
    screen = (aTree.xy + uDeer.xy) * uScale * 2. / uViewport;
    vColor *= uDeer.z * (1.16+.17*sin(phase+uClock*2.7));
  } else if(kind > 9.5){
    screen = aTree.xy;
    screen.y = fract((screen.y+1.)*.5-uClock*(.0007+.001*aTree.z))*2.-1.;
    screen.x += .006*sin(phase + uClock*.12);
    vColor *= .78 + .22*sin(uClock*.7+phase);
  } else {
    float theta = uAngle;
    vec3 pos = aTree;
    if(kind < 8.5){
      vec3 cloud = aCloud;
      cloud.y += .055*sin(uClock*.54+phase);
      vec3 ring = aRing;
      ring.y += .022*sin(uClock*1.6+phase);
      pos = aTree*(1.-uScatter-uSpiral) + cloud*uScatter + ring*uSpiral;
      if (uGrowth < 1.) {
        float arrived=smoothstep(0.,.36,uGrowth*2.56-aTree.y+.034*sin(phase));
        float flight=sin(arrived*3.14159);
        vec3 origin=cloud*uBuildFrom.x+ring*uBuildFrom.y;
        float retained=uBuildFrom.x+uBuildFrom.y;
        if (retained>.01) {
          vec3 from=origin/max(.01,retained);
          pos=mix(from,aTree,arrived);
          pos.xz+=.10*flight*vec2(cos(phase+uClock),sin(phase+uClock));
          pos.y+=.12*flight;
        } else {
          pos.y-=(1.-arrived)*.16;
        }
        vColor*=mix(retained,1.,arrived)*(1.+.6*flight);
      }
      theta *= 1. - fixedStar*(1.-uScatter-uSpiral);
      // The topper turns gently while still showing its silhouette.
      theta += fixedStar*.32*sin(uAngle);
      if(uScene.y>.5){
        if(kind<.5 && uBotany.x<1.){
          if(aBud.x>=0.){
            float age=uBotany.x-aBud.x;
            if(age<-.08) {
              gl_Position=vec4(2.,2.,0.,1.);
              gl_PointSize=1.;
              return;
            }
            float birth=smoothstep(0.,.108,age);
            float edge=4.*birth*(1.-birth);
            vec3 bud=vec3(0.,aBud.y-.17,0.);
            pos=mix(bud,pos,birth);
            pos.y+=.047*edge;
            float glow=smoothstep(.14+.035*phase,.68,birth);
            // Some needles approach from outside, spiralling around the
            // leader before becoming part of the branch they belong to.
            if(phase<1.85 && uGesture.w>.5 && age<.108){
              float join=smoothstep(-.072,.105,age);
              float turn=phase*3.40+join*3.55+uClock*.72;
              float flight=(1.-join)*(.54+.28*aRing.y);
              pos.xz+=flight*vec2(cos(turn),sin(turn));
              pos.y+=(1.-join)*(.36*aCloud.x+.12)+.12*edge;
              glow=max(glow,smoothstep(-.072,-.01,age)*.84);
              vColor=mix(vec3(1.,.67,.28),vColor,join);
            }
            vColor=(vColor+vec3(.9,.46,.065)*edge)*glow;
            radius*=.83+.17*birth+.29*edge;
          }else{
            vColor*=smoothstep(0.,.11,.44+1.63*uBotany.x-pos.y);
          }
        }
        pos*=uPlant.x;
        float retained=smoothstep(.0,.10,uPlant.x*1.16-phase/6.284);
        vColor*=uPlant.y*retained;
        radius*=max(.47,pow(uPlant.x,.40));
      }
    }
    float cs=cos(theta), sn=sin(theta);
    vec3 view=vec3(pos.x*cs+pos.z*sn-uCamera.y,pos.y-uCamera.x,pos.z*cs-pos.x*sn);
    float perspective=perspectiveAt(view.z);
    float pitch=mix(.137,.67,uScatter*(1.-step(8.5,kind)));
    screen=vec2(view.x,view.y*sqrt(1.-pitch*pitch)-view.z*pitch)*perspective*uScale*2./uViewport;
    if (uDeer.z>0. && kind<8.5) {
      // Let the bright tree recede behind the foreground constellation.
      vec2 offset=screen*uViewport/(2.*uScale)-uDeer.xy-vec2(-.04,.10);
      float mask=1.-smoothstep(.45,1.26,length(offset/vec2(.48,.44)));
      vColor*=1.-uDeer.z*(.16+.78*mask);
    }
    float nearFace = smoothstep(-.44,.47,view.z);
    if(kind < .5) {
      float light=.34+.74*nearFace+.16*clamp(.58-view.x,0.,1.);
      float shimmer=.5+.5*sin(phase*4.+uClock*2.27+7.5*pos.y);
      float gleam=shimmer*shimmer;
      gleam*=gleam;
      gleam*=gleam;
      float rim=smoothstep(.29,.67,length(pos.xz)+.31*pos.y);
      float fire=gleam*rim*step(.88,fract(phase*12.));
      vColor=mix(vColor,vec3(1.,.94,.66),fire*min(1.,vColor.g*2.));
      vColor*=light*(.78+.22*shimmer+.31*gleam)*(1.-.32*uScatter-.20*uSpiral);
      radius*=.77+.23*nearFace+.12*gleam+.98*fire;
      screen.y+=.006*rim*sin(2.1*uClock+6.*pos.x+5.*pos.z)*uGesture.w;
    } else if(kind<8.5){
      float visibility = (kind>4.5) ? .98 : .21+.79*nearFace;
      float beat=.5+.5*sin(phase+uClock*2.4);
      vColor*=visibility*(.79+.31*beat);
      if(kind<4.5) {
        float height=clamp((aTree.y-.13)/1.68,0.,1.);
        float wave=smoothstep(0.,.30,uLights-.08-2.02*height);
        vColor*=max(wave*(1.+1.6*(1.-wave)),.55*(uScatter+uSpiral));
        float chase=.5+.5*cos(14.*height-2.5*uClock);
        chase*=chase; chase*=chase; chase*=chase;
        vColor*=1.+.72*chase;
        if(kind>1.5) radius*=.88+.24*beat+.27*chase;
      } else {
        vColor*=smoothstep(2.40,2.80,uLights);
        if(kind>5.5) radius*=1.+.12*sin(uClock*2.);
      }
      if(kind>2.5 && kind<4.5 || kind>5.5) {
        vColor*=1.-max(uScatter,uSpiral)*.98;
      }
    } else {
      float arc=.5+.5*sin(7.*pos.x+5.*pos.z-2.*uClock);
      vColor*=(1.-.87*uScatter)*uCamera.w*(.54+.86*arc);
    }
    radius*=perspective;
  }
  if(kind>10.5 && kind<12.5)screen.y+=uScene.x;
  // Offset the projected needles locally, leaving the original cloud intact.
  // A shallow vortex lifts them toward a fingertip and releases them smoothly.
  if(uGesture.z>.004 && (kind<.5 || kind>12.5)) {
    vec2 d=(screen-uGesture.xy)*uViewport*.5;
    float near=1.-smoothstep(0.,clamp(uScale*.50,55.,136.),length(d));
    float amount=near*uGesture.z;
    vec2 twist=vec2(-d.y,d.x)*.61-d*.36;
    screen+=amount*(twist+vec2(sin(phase),cos(phase))*8.)*2./uViewport;
    radius*=1.+.52*amount;
    vColor=mix(vColor,vec3(1.,.84,.36)*max(vColor.g,vColor.r)*1.42,amount);
  }
  gl_Position=vec4(screen,0.,1.);
  // Very small viewports have more needles per pixel. Compensate for
  // additive overlap without dimming individual lights and flakes.
  if(kind<.5 || abs(kind-16.)<.5) {
    float density=clamp(uScale/182.,.46,1.);
    vColor*=density*density;
  }
  float relativeSize=clamp(uScale/290.,.68,1.42);
  gl_PointSize=max(1.0,radius*relativeSize*uDpr);
}`

const fragment = `
precision mediump float;
varying vec3 vColor;
varying float vKind;
void main() {
  vec2 p=abs(gl_PointCoord*2.-1.);
  float r2=dot(p,p);
  float alpha;
  if (abs(vKind-3.) < .2 || abs(vKind-6.) < .2) {
    alpha=exp2(-7.*r2)*(1.-smoothstep(.4,1.,r2));
  } else if(abs(vKind-4.)<.2 || abs(vKind-8.)<.2) {
    float rays = exp(-22.*min(p.x,p.y)) * pow(max(0.,1.-max(p.x,p.y)),2.);
    alpha = max(rays,.28*exp(-7.*sqrt(r2)));
  } else if(abs(vKind-2.)<.2){
    alpha=exp2(-5.*r2)*(1.-smoothstep(.50,1.,r2));
  } else if(vKind<.5) {
    alpha=1.-smoothstep(.008,.735,r2);
  } else {
    alpha=1.-smoothstep(.34,1.05,sqrt(r2));
  }
  vec3 color=vColor*alpha;
  gl_FragColor=vec4(color, max(max(color.r,color.g),color.b));
}`

function webGLRenderer(canvas, data) {
  const gl=canvas.getContext('webgl',{alpha:true, premultipliedAlpha:true, antialias:false, depth:false, powerPreference:'low-power'})
  if(!gl) return null
  // The static cloud is grouped at creation, so hidden chapters cost
  // neither a vertex shader invocation nor a second particle buffer.
  const count=data.length/STRIDE
  const firstKind=limit=>{
    for(let i=0;i<count;i++) if(data[i*STRIDE+13]>=limit)return i
    return count
  }
  const lamps=firstKind(1),ground=firstKind(9),stag=firstKind(11),pulse=firstKind(12)
  const shoot=firstKind(13),tip=firstKind(20)
  function makeShader(type,source){
    const shader=gl.createShader(type)
    gl.shaderSource(shader,source)
    gl.compileShader(shader)
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader))
    return shader
  }
  const program=gl.createProgram()
  const shaders=[makeShader(gl.VERTEX_SHADER,vertex),makeShader(gl.FRAGMENT_SHADER,fragment)]
  shaders.forEach(shader=>gl.attachShader(program,shader))
  gl.linkProgram(program)
  if(!gl.getProgramParameter(program,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program))
  gl.useProgram(program)
  const buffer=gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER,buffer)
  gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW)
  ;['aTree','aCloud','aRing','aColor','aStyle'].forEach((name,i)=>{
    const loc=gl.getAttribLocation(program,name)
    gl.enableVertexAttribArray(loc)
    gl.vertexAttribPointer(loc,3,gl.FLOAT,false,STRIDE*4,i*12)
  })
  const bud=gl.getAttribLocation(program,'aBud')
  gl.enableVertexAttribArray(bud)
  gl.vertexAttribPointer(bud,2,gl.FLOAT,false,STRIDE*4,15*4)
  const uniforms=Object.fromEntries(['Viewport','Scale','Angle','Clock','Dpr','Scatter','Spiral','Lights','Growth','Deer','BuildFrom','Pulse','Camera','Plant','Scene','Botany','Gesture'].map(k=>[k,gl.getUniformLocation(program,'u'+k)]))
  gl.enable(gl.BLEND)
  gl.blendFunc(gl.ONE,gl.ONE)
  gl.clearColor(0,0,0,0)
  return {
    draw(w,h,dpr,scale,angle,t,cloud,ring,lights,growth,deerX,deerY,deerAlpha,sequence) {
      gl.viewport(0,0,canvas.width,canvas.height)
      gl.clear(gl.COLOR_BUFFER_BIT)
      gl.uniform2f(uniforms.Viewport,w,h)
      gl.uniform1f(uniforms.Scale,scale)
      gl.uniform1f(uniforms.Dpr,dpr)
      gl.uniform1f(uniforms.Angle,angle)
      gl.uniform1f(uniforms.Clock,t)
      gl.uniform1f(uniforms.Scatter,cloud)
      gl.uniform1f(uniforms.Spiral,ring)
      gl.uniform1f(uniforms.Lights,lights)
      gl.uniform1f(uniforms.Growth,growth)
      gl.uniform3f(uniforms.Deer,deerX,deerY,deerAlpha)
      gl.uniform2f(uniforms.BuildFrom,sequence.fromCloud,sequence.fromRing)
      gl.uniform4f(uniforms.Pulse,sequence.pulseX,sequence.pulseY,sequence.pulse,sequence.radial)
      const camera=sequence.camera
      gl.uniform4f(uniforms.Camera,camera.pivot,camera.pan,camera.depth,camera.groundLight)
      gl.uniform4f(uniforms.Plant,sequence.treeSize,sequence.treeAlpha,sequence.sproutSize,sequence.sproutAlpha)
      gl.uniform2f(uniforms.Botany,sequence.treeAge,sequence.leafTurn)
      gl.uniform4f(uniforms.Gesture,sequence.pointerX,sequence.pointerY,sequence.pressure,sequence.motion)
      gl.uniform2f(uniforms.Scene,sequence.anchor*2/h,Number(sequence.story))
      if(!sequence.story) {
        gl.drawArrays(gl.POINTS,0,shoot)
        return
      }
      const visible=sequence.treeAlpha>.001
      if(visible && lights<=.001)gl.drawArrays(gl.POINTS,0,lamps)
      const start=visible && lights>.001 ? 0 : ground
      gl.drawArrays(gl.POINTS,start,(deerAlpha>0?pulse:stag)-start)
      if(sequence.pulse<1)gl.drawArrays(gl.POINTS,pulse,shoot-pulse)
      if(sequence.sproutAlpha>.001)gl.drawArrays(gl.POINTS,shoot,tip-shoot)
      if(sequence.treeAge>.02 && sequence.treeAge<1)gl.drawArrays(gl.POINTS,tip,count-tip)
    },
    dispose() {
      gl.deleteBuffer(buffer)
      gl.deleteProgram(program)
      shaders.forEach(shader=>gl.deleteShader(shader))
    }
  }
}

// The projector also works on devices with GPU acceleration disabled.
function canvasRenderer(canvas,data) {
  const ctx=canvas.getContext('2d')
  const inks=[]
  for(let i=0;i<data.length;i+=STRIDE) {
    const rgb=[9,10,11].map(j=>Math.min(255,Math.round(data[i+j]*255)))
    inks.push('rgb('+rgb.join(',')+')')
  }
  return {
    draw(w,h,dpr,scale,angle,t,cloud,ring,lights,growth,deerX,deerY,deerAlpha,sequence) {
      ctx.setTransform(dpr,0,0,dpr,0,0)
      ctx.clearRect(0,0,w,h)
      const {pivot,pan,depth,groundLight}=sequence.camera
      const tree=1-cloud-ring
      const retained=sequence.fromCloud+sequence.fromRing
      const topper=smooth(2.40,2.80,lights)
      const density=Math.max(.46,Math.min(1,scale/182))**2
      const reach=Math.max(55,Math.min(scale*.50,136))
      const focusX=w*(.5+.5*sequence.pointerX), focusY=h*(.5-.5*sequence.pointerY)
      const cs=Math.cos(angle),sn=Math.sin(angle)
      for(let i=0,idx=0;i<data.length;i+=STRIDE,idx++) {
        const k=data[i+13],phase=data[i+14]
        if(sequence.story && k<9 && (sequence.treeAlpha<=.001 || (k>0 && !lights)))continue
        if(k===0 && idx%3===0)continue
        let x,y,z,alpha=.9
        let size=data[i+12]*Math.max(.68,Math.min(1.42,scale/290))
        if(k===20){
          const age=sequence.treeAge
          if(!sequence.story || age<=.02 || age>=1)continue
          const px=data[i]*sequence.treeSize, pz=data[i+2]*sequence.treeSize
          const py=(data[i+1]+.10+1.81*age)*sequence.treeSize
          const vz=pz*cs-px*sn, s=scale*5.9/(5.9-.62*vz*depth)
          x=w*.5+(px*cs+pz*sn-pan)*s
          y=h*.5-((py-pivot)*.99057-vz*.137)*s
          alpha=sequence.treeAlpha*smooth(.02,.13,age)*(1-smooth(.89,1,age))
        }else if(k>=13){
          if(sequence.sproutAlpha<=.001)continue
          let px=data[i], py=data[i+1], pz=data[i+2]
          const theta=.48+.69*Math.sin(angle-.54)
          alpha=sequence.sproutAlpha*.86
          if(k===19)alpha*=1-.28*sequence.leafTurn
          else{
            const reach=smooth(0,.32,Math.hypot(px,pz))
            const unfold=sequence.leafTurn
            py=py*(1-unfold)+(.215+.27*(py-.215)-.13*reach)*unfold
            px*=1+.22*unfold
            pz*=1+.22*unfold
          }
          const width=sequence.sproutSize*(.4+.6*Math.min(1,sequence.sproutSize))
          px*=width
          pz*=width
          py*=sequence.sproutSize
          const c=Math.cos(theta), s=Math.sin(theta)
          const vx=px*c+pz*s-pan, vz=pz*c-px*s, perspective=5.9/(5.9-vz*.62*depth)
          x=w*.5+vx*scale*perspective
          y=h*.5-((py-pivot)*.99057-vz*.137)*scale*perspective
          size*=perspective*Math.max(.52,Math.min(1,sequence.sproutSize))
        } else if(k===12){
          const p=sequence.pulse
          if(p>=1)continue
          const reach=(.2+(.95-p*.38)*p)*(sequence.radial?.32:1.05)
          x=w*.5+(sequence.pulseX+data[i]*reach)*scale
          y=h*.5-(sequence.pulseY+data[i+1]*reach*(sequence.radial?1:.18)+.065*p*data[i+2])*scale
          alpha=smooth(0,.12,p)*(1-smooth(.18,1,p))*(.4+.6*data[i+2])
        } else if(k===11) {
          if(deerAlpha===0)continue
          x=w*.5+(data[i]+deerX)*scale
          y=h*.5-(data[i+1]+deerY)*scale
          alpha=Math.min(1,deerAlpha*(1.16+.17*Math.sin(phase+t*2.7)))
        } else if(k===10) {
          x=w*(.5+.5*data[i]); y=((1-data[i+1])*.5*h+t*(.0007+.001*data[i+2])*h)%h
        } else {
          const ground=k===9
          let px=ground?data[i]:data[i]*tree+data[i+3]*cloud+data[i+6]*ring
          let py=ground?data[i+1]:data[i+1]*tree+data[i+4]*cloud+data[i+7]*ring
          let pz=ground?data[i+2]:data[i+2]*tree+data[i+5]*cloud+data[i+8]*ring
          let revealed=1
          if(!ground && growth<1){
            const arrived=smooth(0,.36,growth*2.56-data[i+1]+.034*Math.sin(phase))
            const flight=Math.sin(arrived*Math.PI)
            if(retained>.01){
              const cloudMix=(1-arrived)*sequence.fromCloud/retained
              const ringMix=(1-arrived)*sequence.fromRing/retained
              px=data[i]*arrived+data[i+3]*cloudMix+data[i+6]*ringMix+.10*flight*Math.cos(phase+t)
              py=data[i+1]*arrived+data[i+4]*cloudMix+data[i+7]*ringMix+.12*flight
              pz=data[i+2]*arrived+data[i+5]*cloudMix+data[i+8]*ringMix+.10*flight*Math.sin(phase+t)
            }else py-=(1-arrived)*.16
            revealed=(retained+(1-retained)*arrived)*(1+.6*flight)
            if(revealed===0)continue
          }
          if(sequence.story && !ground){
            if(k===0 && sequence.treeAge<1){
              const start=data[i+15]
              if(start>=0){
                const age=sequence.treeAge-start
                if(age<-.08)continue
                const birth=smooth(0,.108,age)
                let reveal=smooth(.14+.035*phase,.68,birth)
                px*=birth
                pz*=birth
                py=(data[i+16]-.17)*(1-birth)+py*birth+.188*birth*(1-birth)
                if(phase<1.85 && sequence.motion && age<.108){
                  const join=smooth(-.072,.105,age)
                  const turn=phase*3.40+join*3.55+t*.72
                  const flight=(1-join)*(.54+.28*data[i+7])
                  px+=flight*Math.cos(turn)
                  pz+=flight*Math.sin(turn)
                  py+=(1-join)*(.36*data[i+3]+.12)+.48*birth*(1-birth)
                  reveal=Math.max(reveal,smooth(-.072,-.01,age)*.84)
                }
                revealed*=reveal
                if(revealed<=.001)continue
                size*=.83+.17*birth+1.16*birth*(1-birth)
              }else revealed*=smooth(0,.11,.44+1.63*sequence.treeAge-py)
            }
            const kept=smooth(0,.10,sequence.treeSize*1.16-phase/TAU)
            revealed*=sequence.treeAlpha*kept
            if(revealed<=.001)continue
            px*=sequence.treeSize
            py*=sequence.treeSize
            pz*=sequence.treeSize
            size*=Math.max(.47,sequence.treeSize**.40)
          }
          const isStar=k>=5 && k<=8 && tree>.9
          z=isStar?pz:pz*cs-px*sn
          const s=scale*5.9/(5.9-z*.62*depth)
          x=w*.5+((isStar?px:px*cs+pz*sn)-pan)*s
          const pitch=ground?.137:.137+.533*cloud
          y=h*.5-((py-pivot)*Math.sqrt(1-pitch*pitch)-z*pitch)*s
          if(k<5)alpha=Math.min(1,Math.max(.2,.65+z*.9))
          if(k>0 && k<5){
            const lampHeight=Math.max(0,Math.min(1,(data[i+1]-.13)/1.68))
            const wave=smooth(0,.30,lights-.08-2.02*lampHeight)
            alpha*=Math.max(wave*(1+1.6*(1-wave)),.55*(cloud+ring))*(.9+.14*Math.sin(phase+t*2.4))
            if(k>=2)size*=1+.28*Math.max(0,Math.cos(lampHeight*14-2.5*t))**6
          }
          if(k>=5 && k<=8)alpha*=topper
          if(ground)alpha*=(1-.87*cloud)*groundLight
          if(deerAlpha>0 && !ground){
            const dx=((x-w*.5)/scale-deerX+.04)/.48
            const dy=((h*.5-y)/scale-deerY-.10)/.44
            const mask=1-smooth(.45,1.26,Math.hypot(dx,dy))
            alpha*=1-deerAlpha*(.16+.78*mask)
          }
          alpha=Math.min(1,alpha*revealed)
          if(alpha<=.001)continue
        }
        if(k===11 || k===12)y-=sequence.anchor
        if(k===0 || k===16){
          alpha*=density
          if(sequence.pressure>.004){
            const dx=x-focusX,dy=y-focusY
            const drag=(1-smooth(0,reach,Math.hypot(dx,dy)))*sequence.pressure
            x+=drag*(.61*dy-.36*dx+Math.sin(phase)*8)
            y-=drag*(.61*dx+.36*dy+Math.cos(phase)*8)
            size*=1+.52*drag
          }
        }
        if(k===3 || k===6) {
          // Low-cost luminous haloes on the CPU path.
          ctx.fillStyle=inks[idx]
          for(let j=3;j>=1;j--){
            ctx.globalAlpha=alpha*(k===6?.08:.15)
            ctx.beginPath();ctx.arc(x,y,size*.12*j,0,TAU);ctx.fill()
          }
        } else if(k===4 || k===8) {
          ctx.globalAlpha=alpha*.63
          ctx.fillStyle=inks[idx]
          ctx.fillRect(x-size*.32,y-.45,size*.64,.9)
          ctx.fillRect(x-.45,y-size*.32,.9,size*.64)
        } else {
          if(k===2)size*=.51
          ctx.globalAlpha=alpha
          ctx.fillStyle=inks[idx]
          ctx.fillRect(x-size*.5,y-size*.5,size,size)
        }
      }
      ctx.globalAlpha=1
    },
    dispose(){}
  }
}

export function createScene(canvas, options = {}) {
  const data=buildParticles()
  const externalClock=options.externalClock===true
  const fixedCamera={pivot:1.05,pan:0,depth:1,groundLight:1,orbit:0}
  const makeRenderer=()=>webGLRenderer(canvas,data)||canvasRenderer(canvas,data)
  let renderer=makeRenderer()
  let mode=modes.includes(options.initialMode)?options.initialMode:'tree'
  const autoDeer=options.autoDeer!==false
  let width=1,height=1,dpr=1,angle=.46,angleTarget=.46
  let cloud=mode==='scatter'?1:0, ring=mode==='spiral'?1:0, lights=mode==='tree'?2.8:0
  let zoom=1,zoomTarget=1,time=0,last=0,frame=0,stopped=false,lost=false
  let growth=1, deerElapsed=4, deerCountdown=14
  const sequence={
    fromCloud:0,fromRing:0,pulseX:0,pulseY:0,pulse:1,radial:0,
    story:false,step:0,anchor:0,charge:0,reveal:1,camera:fixedCamera,
    treeSize:1,treeAlpha:1,sproutSize:0,sproutAlpha:0,treeAge:1,leafTurn:0,
    pointerX:0,pointerY:0,pressure:0,motion:1
  }
  let pointer=null
  let paused=false, needsDraw=true
  const reduced=window.matchMedia('(prefers-reduced-motion: reduce)')
  function sparkle(x,y,radial){
    sequence.pulseX=x
    sequence.pulseY=y
    sequence.pulse=reduced.matches?1:0
    sequence.radial=radial?1:0
  }
  function resize() {
    const bounds=canvas.getBoundingClientRect()
    width=Math.max(1,bounds.width);height=Math.max(1,bounds.height)
    dpr=Math.min(2,window.devicePixelRatio||1)
    const pw=Math.round(width*dpr), ph=Math.round(height*dpr)
    if(canvas.width!==pw)canvas.width=pw
    if(canvas.height!==ph)canvas.height=ph
    needsDraw=true
  }
  function setStory({step=0,progress=0,reveal=1,phase='waiting',deliveryTime=0}={}) {
    if(paused && sequence.story)return
    step=Math.max(0,Math.min(4,Math.floor(step)||0))
    const charge=Math.min(1,Math.max(0,Number(progress)||0))
    const r=phase==='revealing'?Math.min(1,Math.max(0,Number(reveal)||0)):1
    if(!sequence.story || step<sequence.step){
      deerElapsed=4
      sequence.pulse=1
    }
    sequence.story=true
    sequence.step=step
    mode=step>=2?'tree':'grow'
    cloud=0
    ring=0
    growth=1
    const previousLights=lights
    lights=step<2?0:step===2?1.75*charge:step===3?1.75+1.05*smooth(0,1,r):2.8
    if(step===3 && previousLights<2.4 && lights>=2.4)sparkle(0,.968,true)
    sequence.charge=charge
    sequence.reveal=r
    sequence.deliveryTime=deliveryTime
    const dropping=step===1 && phase==='revealing'
    const germinate=step===1?smooth(.55,.99,r):step>=2?1:0
    const growing=step===1 && !dropping?charge:0
    sequence.leafTurn=smooth(.03,.29,growing)
    sequence.sproutSize=germinate*(1+.13*sequence.leafTurn)
    sequence.sproutAlpha=germinate*(1-smooth(.17,.35,growing))
    if(step!==1)sequence.sproutAlpha=0
    // A bud begins at its joint on the trunk, then extends outwards and
    // lowers into its mature position before the next tier finishes opening.
    sequence.treeAge=step<2?.70*smooth(.06,1,growing):step===2?.70+.30*smooth(0,.48,r):1
    sequence.treeSize=.59+.41*Math.pow(sequence.treeAge,1.4)
    sequence.treeAlpha=step===1?smooth(.14,.26,growing):step>1?1:0
    if(dropping){
      sequence.pulseX=0
      sequence.pulseY=-1.04
      sequence.radial=0
      sequence.pulse=reduced.matches||r<.52?1:Math.min(1,(r-.52)/.46)
    }
  }
  function render(now) {
    if(stopped||lost)return
    if(!externalClock)frame=requestAnimationFrame(render)
    if(document.hidden || (paused && !needsDraw)){last=0;return}
    const dt=last && !paused ? Math.min(.07,(now-last)/1000) : 0
    last=now
    needsDraw=false
    const blend = 1-Math.exp(-dt*(reduced.matches?12:2.9))
    sequence.motion=Number(!reduced.matches)
    if(pointer && sequence.motion && sequence.step<4) {
      const follow=sequence.pressure<.01 ? 1 : 1-Math.exp(-dt*19)
      sequence.pointerX+=(pointer.x-sequence.pointerX)*follow
      sequence.pointerY+=(pointer.y-sequence.pointerY)*follow
      sequence.pressure+=(1-sequence.pressure)*(1-Math.exp(-dt*10))
    }else sequence.pressure=sequence.motion ? sequence.pressure*Math.exp(-dt*6) : 0
    time+=dt*(reduced.matches?.1:1)
    angleTarget+=dt*(reduced.matches?0:mode==='spiral'?.22:.105)
    angle+=(angleTarget-angle)*(1-Math.exp(-dt*9))
    zoom+=(zoomTarget-zoom)*blend
    cloud+=((mode==='scatter'?1:0)-cloud)*blend
    ring+=((mode==='spiral'?1:0)-ring)*blend
    sequence.pulse=Math.min(1,sequence.pulse+dt/.92)
    if(growth<1)growth=Math.min(1,growth+dt*(reduced.matches?2.4:mode==='grow'?.50:1.7))
    if(mode==='tree' && !sequence.story){
      const previousLights=lights
      lights=Math.min(2.8,lights+dt*(reduced.matches?4:1))
      if(previousLights<2.4 && lights>=2.4)sparkle(0,.968,true)
      deerElapsed=Math.min(4,deerElapsed+dt)
      deerCountdown-=dt
      if(deerCountdown<=0 && autoDeer && !reduced.matches)showDeer()
    }
    if(sequence.story)deerElapsed=Math.min(4,deerElapsed+dt)
    const flight = Math.min(1,deerElapsed/4)
    const deerX = reduced.matches ? .43 : 1.83*flight-.91
    const deerY = reduced.matches ? -.39 : -.68+.32*Math.sin(flight*Math.PI)+.033*Math.sin(flight*TAU*2)
    const deerAlpha = mode==='tree' ? Math.min(1, flight*7, (1-flight)*7) : 0
    const camera=sequence.story?frameStory(sequence,width,height,zoom,time,reduced.matches):fixedCamera
    camera.turn=angle+camera.orbit
    camera.lights=lights
    sequence.camera=camera
    const scale=sequence.story?camera.scale:Math.min(height*.415,width*(.5-.19*cloud))*zoom
    sequence.anchor=sequence.story?height*.5-camera.ground+1.05*.99057*scale:0
    renderer.draw(width,height,dpr,scale,angle+camera.orbit,time,cloud,ring,lights,growth,deerX,deerY,deerAlpha,sequence)
  }
  function storyFocus(){
    const camera=sequence.camera
    if(sequence.step!==2 || sequence.reveal<1)return camera.focus
    const u=Math.max(0,Math.min(1,(lights-.20)/2.02))
    const [x,y,z]=wirePosition(u)
    const a=angle+camera.orbit
    return camera.project(x*Math.cos(a)+z*Math.sin(a),y,z*Math.cos(a)-x*Math.sin(a))
  }
  function showDeer(){
    if(mode==='tree' && deerElapsed>=4){
      deerElapsed=0
      deerCountdown=30
      sparkle(-.79,-.53,true)
    }
  }
  function onLost(event){event.preventDefault();lost=true;cancelAnimationFrame(frame)}
  function onRestored(){if(stopped)return;renderer=makeRenderer();lost=false;last=0;if(!externalClock)frame=requestAnimationFrame(render)}
  canvas.addEventListener('webglcontextlost',onLost)
  canvas.addEventListener('webglcontextrestored',onRestored)
  const observer=new ResizeObserver(resize)
  observer.observe(canvas)
  resize()
  if(!externalClock)frame=requestAnimationFrame(render)
  return {
    setStory,
    render,
    get camera(){return sequence.camera},
    pointAt(value){pointer=value},
    storyFocus,
    get zoom(){return zoom},
    setPaused(value){
      const next=Boolean(value)
      if(paused===next)return
      paused=next
      last=0
    },
    setMode(value){
      if(!modes.includes(value) || (!sequence.story && mode===value))return
      if(sequence.story){
        sequence.story=false
        sequence.sproutAlpha=0
        sequence.treeSize=1
        sequence.treeAlpha=1
      }
      mode=value
      lights=0
      if(mode==='grow'){
        sequence.fromCloud=cloud
        sequence.fromRing=ring
        growth=0
        sparkle(0,-.50,false)
      }else if(mode==='tree'){
        sparkle(0,-.91,false)
      }else{
        growth=1
        if(mode==='spiral')sparkle(0,-.48,false)
        else sequence.pulse=1
      }
      deerElapsed=4
      deerCountdown=14
    },
    showDeer,
    setRotation(value){if(Number.isFinite(value))angleTarget=value},
    rotateBy(delta){if(Number.isFinite(delta))angleTarget+=delta},
    setZoom(scale){if(Number.isFinite(scale))zoomTarget=Math.max(.58,Math.min(1.6,scale))},
    resize,
    destroy(){
      stopped=true
      cancelAnimationFrame(frame)
      observer.disconnect()
      canvas.removeEventListener('webglcontextlost',onLost)
      canvas.removeEventListener('webglcontextrestored',onRestored)
      if(!lost)renderer.dispose()
    }
  }
}
