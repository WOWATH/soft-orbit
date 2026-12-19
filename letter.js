import { smooth } from './camera.js';

const mix = (a, b, t) => a + (b - a) * t;
const sealRim = Array.from({ length: 100 }, (_, i) => {
  const a = 2 * Math.PI * i / 100;
  const r = 51 + .94 * Math.cos(11 * a) + 1.35 * Math.sin(6 * a) + 1.24 * Math.cos(5 * a);
  return (56 + r * Math.cos(a)).toFixed(2) + ',' + (56 + r * Math.sin(a)).toFixed(2);
}).join(' ');
const snowflake = Array.from({length: 6}, (_, i) =>
  '<path d="M0 0V-24 M-6 -18L0 -13 6 -18 M-5 -11L0 -7 5 -11 M-2 -24L0 -27 2 -24 0 -21Z" transform="rotate(' + (i*60) + ')"/>'
).join('');

// The envelope back, letter, pocket, hinged flap and wax are separate layers.
// The paper can only pass in front of the pocket once its lower edge clears it.
const stationery = `
<span class="envelope">
  <svg aria-hidden="true" viewBox="0 0 600 400">
    <defs>
      <linearGradient id="lining" x2=".4" y2="1">
        <stop stop-color="#852330"/><stop offset=".5" stop-color="#4e0f23"/><stop offset="1" stop-color="#280d1c"/>
      </linearGradient>
      <linearGradient id="silk" x2=".68" y2="1">
        <stop stop-color="#db4f4d"/><stop offset=".25" stop-color="#b1273a"/><stop offset=".78" stop-color="#8c132c"/><stop offset="1" stop-color="#640f23"/>
      </linearGradient>
      <linearGradient id="foldShadow" x2="1" y2=".6">
        <stop stop-color="#690c1b"/><stop offset=".25" stop-color="#9c1c32"/><stop offset=".72" stop-color="#6b1227"/><stop offset="1" stop-color="#c73841"/>
      </linearGradient>
      <linearGradient id="gilt">
        <stop stop-color="#c27b32"/><stop offset=".25" stop-color="#ffedb0"/><stop offset=".55" stop-color="#d09340"/><stop offset=".81" stop-color="#fff7bb"/><stop offset="1" stop-color="#d08d3e"/>
      </linearGradient>
      <pattern id="stars" width="48" height="48" patternUnits="userSpaceOnUse">
        <path d="M24 15L26 22 32 24 26 26 24 33 22 26 16 24 22 22Z" fill="#ffc363"/>
        <path d="M0 0L24 24 48 0M0 48L24 24 48 48" fill="none" stroke="#ffdf8b" opacity=".22"/>
      </pattern>
      <pattern id="fibres" width="165" height="165" patternUnits="userSpaceOnUse">
        <filter id="stock"><feTurbulence type="fractalNoise" baseFrequency=".72" numOctaves="3" stitchTiles="stitch"/></filter>
        <rect width="165" height="165" opacity=".20" filter="url(#stock)"/>
      </pattern>
    </defs>
    <rect width="600" height="400" rx="5" fill="url(#lining)"/>
    <rect width="600" height="400" rx="5" fill="url(#stars)" opacity=".4"/>
    <path d="M0 0H600" stroke="#fbda84" stroke-width="3"/>
  </svg>
  <span class="greeting">
    <span class="gilding"></span>
  </span>
  <svg viewBox="0 0 600 400" class="pocket" aria-hidden="true">
    <path fill="url(#foldShadow)" d="M0 0L300 209 600 0V395Q600 400 594 400H6Q0 400 0 394Z"/>
    <path fill="none" stroke="#f09a83" stroke-width="1.5" d="M1 1L300 210 599 1"/>
    <path fill="#460e21" opacity=".4" d="M0 394L274 183Q297 166 326 183L600 394Z"/>
    <path fill="url(#silk)" d="M0 397L274 187Q300 169 326 187L600 397Q600 400 596 400H4Z"/>
    <path fill="none" stroke="url(#gilt)" stroke-width="1.6" d="M16 398L279 196Q300 180 321 196L584 398"/>
    <path fill="url(#fibres)" d="M0 0L272 190Q300 168 328 190L600 0V400H0Z"/>
    <g stroke="url(#gilt)" fill="none" opacity=".86">
      <path d="M16 345V370Q30 370 30 384H123M584 345V370Q570 370 570 384H477" stroke-width="2"/>
      <path d="M44 381Q46 368 68 371T82 366M556 381Q554 368 532 371T518 366"/>
    </g>
  </svg>
  <span class="fold">
    <svg viewBox="0 0 600 256" class="outer" aria-hidden="true">
      <path d="M0 0H600L321 240Q300 259 279 240Z" fill="url(#silk)"/>
      <path d="M0 0H600L321 240Q300 259 279 240Z" fill="url(#fibres)"/>
      <path d="M13 0L284 232Q300 246 316 232L587 0M26 0L291 226Q300 234 309 226L574 0" stroke="url(#gilt)" fill="none" stroke-width="1.8"/>
      <path d="M0 1H600" stroke="#ff9391" opacity=".8"/>
    </svg>
    <svg viewBox="0 0 600 256" class="inner" aria-hidden="true">
      <path d="M0 0H600L321 240Q300 259 279 240Z" fill="url(#lining)"/>
      <path d="M0 0H600L321 240Q300 259 279 240Z" fill="url(#stars)" opacity=".57"/>
      <path d="M8 0L284 234Q300 250 316 234L592 0" stroke="url(#gilt)" fill="none" stroke-width="5"/>
    </svg>
  </span>
  <svg viewBox="0 0 112 112" class="seal" aria-hidden="true">
    <defs>
      <linearGradient id="wax" x2=".5" y2="1">
        <stop stop-color="#ff9381"/><stop offset=".23" stop-color="#de3c31"/><stop offset=".52" stop-color="#a20f19"/><stop offset=".88" stop-color="#630414"/><stop offset="1" stop-color="#e94830"/>
      </linearGradient>
      <radialGradient id="stamp" cx=".32" cy=".28" r=".81">
        <stop stop-color="#d33a30"/><stop offset=".82" stop-color="#8e0f19"/><stop offset="1" stop-color="#510007"/>
      </radialGradient>
    </defs>
    <polygon points="${sealRim}" fill="url(#wax)" stroke="#6a0c0e" stroke-width="2"/>
    <circle cx="56" cy="56" r="42" fill="url(#stamp)" stroke="#ff8363" stroke-width="2"/>
    <circle cx="56" cy="56" r="36" fill="none" stroke="#ffcd75" stroke-width="1.2"/>
    <circle cx="56" cy="56" r="32" fill="none" stroke="#ffde9a" stroke-width="2.2" stroke-linecap="round" stroke-dasharray=".3 4.5"/>
    <g transform="translate(56 56)" stroke="#ffe19a" stroke-linecap="round" stroke-linejoin="round" stroke-width="2.4" fill="none">${snowflake}</g>
  </svg>
</span>`;

export function createLetter(root) {
  root.innerHTML = stationery;
  const find = selector => root.querySelector(selector);
  const envelope = find('.envelope'), fold = find('.fold'), seal = find('.seal');
  const card = find('.greeting'), inner = find('.inner'), outer = find('.outer');
  const gilding = find('.gilding');
  function hide() {
    if (!root.hidden) root.hidden = true;
  }

  function draw(t, position, reduced, complete) {
    if (t < 4.4) return hide();
    root.hidden = false;
    const {x, y, size, angle, pitch, yaw} = position;
    const access = (t >= 6.72 && t < 7.6) || complete;
    if (root.classList.contains('ready') !== access) {
      root.classList.toggle('ready', access);
      root.disabled = !access;
      root.setAttribute('aria-label', complete ? '展开阅读圣诞来信' : '打开圣诞老人的信');
    }
    const unseal = smooth(7.62, 8.12, t);
    const flip = smooth(8.03, 8.95, t);
    const slide = smooth(8.85, 9.86, t);
    const show = smooth(9.73, 10.75, t);
    const glint = smooth(9.48, 10.76, t);
    // Physical flaps rotate at their crease. When the flap is vertical,
    // change the stacking order to expose the liner behind the letter.
    const es = .83 - .13 * flip + .15 * show;
    const tilt = reduced ? 0 : 7.5 * show;
    const drop = 16 + 63 * flip + 60 * slide - 25 * show;
    root.style.transform = 'translate3d('+(x-300)+'px,'+(y-200)+'px,0) perspective(1150px) rotateZ('+angle+'deg) rotateY('+yaw+'deg) rotateX('+pitch+'deg) scale('+size / 600+')';
    root.style.opacity = smooth(4.4,4.56,t);
    envelope.style.transform = 'translateY('+drop+'px) rotate('+tilt+'deg) scale('+es+')';
    seal.style.transform = reduced ? 'none' : 'translate('+(-33*unseal)+'px,'+(140*unseal)+'px) rotate('+(-5-32*unseal)+'deg) scale('+(1+.24*Math.sin(unseal*Math.PI))+')';
    seal.style.opacity = 1 - smooth(.24,1,unseal);
    seal.style.zIndex = 5;
    inner.style.display = flip < .5 ? 'none' : 'block';
    outer.style.display = flip >= .5 ? 'none' : 'block';
    fold.style.zIndex = flip < .5 ? 4 : 0;
    const foldedBack = smooth(9.61, 10.65, t);
    fold.style.transform = 'perspective(1050px) rotateX('+(reduced ? (flip<.5?0:240) : flip*180+64*foldedBack)+'deg)';
    card.style.visibility = flip > .49 ? 'visible' : 'hidden';
    card.style.zIndex = slide < .98 ? 1 : 3;
    // Once clear of the pocket the folded sheet opens to its full length.
    const unfold = smooth(9.81,10.73,t);
    card.style.height = (400 + 230 * unfold) + 'px';
    card.style.top = (-115 * unfold) + 'px';
    card.style.setProperty('--unfold', unfold);
    const lift = reduced ? mix(0,-drop,slide) : -273 * slide + (273-drop) * show;
    const relativeAngle = reduced ? 0 : -3.8 * slide + 3.15 * show - tilt;
    card.style.transform = 'translateY('+lift/es+'px) rotate('+relativeAngle+'deg) scale('+mix(.925, 1/es,show)+')';
    gilding.style.transform = 'translateX('+(-91 + glint*182)+'%)';
    gilding.style.opacity = reduced ? 0 : Math.sin(glint * Math.PI);
  }
  find('.pocket').style.zIndex = 2;
  root.disabled = true;
  return {draw, hide};
}
