/* Vote Influencers v2 motion engine. Hand-written: ticker, text engine, sticky stack, WebGL hero,
   halftone map, ballot seam, timeline, contour fields. Lenis is the only library. */
(() => {
const d = document, $ = (s, c = d) => c.querySelector(s), $$ = (s, c = d) => [...c.querySelectorAll(s)];
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const coarse = matchMedia('(hover: none)').matches;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
history.scrollRestoration = 'manual';

/* ---------- ticker ---------- */
const subs = new Set(); let raf = 0;
const loop = t => { subs.forEach(s => { if (t - s.last >= s.every) { s.last = t; try { s.fn(t); } catch (err) { console.warn(err); } } }); raf = subs.size ? requestAnimationFrame(loop) : 0; };
const tick = (fn, every = 0) => { const s = { fn, every, last: -1e9 }; subs.add(s); if (!raf) raf = requestAnimationFrame(loop); return () => subs.delete(s); };

/* ---------- lenis ---------- */
let lenis = null;
if (window.Lenis && !reduce) { lenis = new Lenis({ smoothWheel: true }); tick(t => lenis.raf(t)); }
$$('a[href^="#"]').forEach(a => a.addEventListener('click', e => { const t = $(a.getAttribute('href')); if (!t) return; e.preventDefault(); closeSheet(); lenis ? lenis.scrollTo(t, { offset: -20 }) : t.scrollIntoView({ behavior: 'smooth' }); }));

/* ---------- text engine ---------- */
$$('[data-tx]').forEach(el => {
  const letters = el.dataset.tx === 'l', stagger = +(el.dataset.st || (letters ? 26 : 90)), delay = +(el.dataset.dl || 0);
  const plain = el.textContent.trim().replace(/\s+/g, ' ');
  const html = el.innerHTML; el.innerHTML = '';
  el.classList.add('tx'); if (letters) el.classList.add('l');
  const sr = d.createElement('span'); sr.className = 'sr'; sr.textContent = plain; el.append(sr);
  const tmp = d.createElement('div'); tmp.innerHTML = html; let i = 0;
  const walk = (node, wrapCls) => node.childNodes.forEach(c => {
    if (c.nodeType === 3) {
      c.textContent.split(/(\s+)/).forEach(w => {
        if (!w) return;
        if (/^\s+$/.test(w)) { if (letters) { const s = d.createElement('span'); s.className = 'sp'; s.setAttribute('aria-hidden', 'true'); el.append(s); } return; }
        const parts = letters ? [...w] : [w];
        parts.forEach(p => { const u = d.createElement('span'); u.className = 'u' + (wrapCls ? ' ' + wrapCls : ''); u.textContent = p; u.setAttribute('aria-hidden', 'true'); u.style.transitionDelay = (delay + i++ * stagger) + 'ms'; el.append(u); });
      });
    } else if (c.nodeType === 1) walk(c, c.className || 'r');
  });
  walk(tmp);
});
const inview = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); inview.unobserve(e.target); } }), { rootMargin: '0px 0px -12% 0px' });
const armReveals = () => $$('.tx:not([data-hold]),.fade:not([data-hold])').forEach(el => inview.observe(el));

/* ---------- mobile sheet ---------- */
const sheet = $('.sheet');
function closeSheet() { if (!sheet) return; sheet.classList.remove('on'); lenis?.start(); d.documentElement.style.overflow = ''; }
$('.burger')?.addEventListener('click', () => { sheet.classList.add('on'); lenis?.stop(); d.documentElement.style.overflow = 'hidden'; $$('nav a', sheet).forEach((a, i) => a.style.transitionDelay = (120 + i * 55) + 'ms'); $('.x', sheet).focus(); });
$('.sheet .x')?.addEventListener('click', closeSheet);
addEventListener('keydown', e => { if (e.key === 'Escape') closeSheet(); });

/* ---------- sticky stack recede ---------- */
const layers = $$('.stack > .layer');
const pinned = layers.slice(0, -1).map((l, i) => ({ inner: $('.inner', l), shade: $('.shade', l), next: layers[i + 1] }));
const phoneMQ = matchMedia('(max-width: 639px)');
const recede = () => {
  const vh = innerHeight || 1, shrink = phoneMQ.matches ? 0 : .1;
  for (const { inner, shade, next } of pinned) {
    const p = clamp(1 - next.getBoundingClientRect().top / vh, 0, 1);
    inner.style.transform = p > 0 && shrink ? `scale(${1 - shrink * p})` : '';
    shade.style.opacity = .55 * p;
    inner.style.visibility = p >= 1 ? 'hidden' : 'visible';
  }
};
if (pinned.length) { let q = 0; addEventListener('scroll', () => { if (!q) q = requestAnimationFrame(() => { q = 0; recede(); }); }, { passive: true }); recede(); }

/* ---------- veil + hero scene ---------- */
const veil = $('.veil'), hero = $('.hero');
let veilProg = 0, veilTarget = .7, sceneReady = false, introStart = 0;
const handover = () => {
  armReveals();
  $$('.hero [data-hold]').forEach(el => { const dl = +(el.dataset.hold || 0); setTimeout(() => el.classList.add('in'), dl); });
};
if (veil) {
  const fill = $('.fill', veil), meter = $('.meter i', veil);
  const stop = tick(() => {
    veilProg = lerp(veilProg, veilTarget, veilTarget > .9 ? .14 : .05);
    fill.style.transform = `scaleY(${veilProg})`; meter.style.transform = `scaleX(${veilProg})`;
    if (sceneReady && veilProg > .985) {
      stop(); veil.classList.add('done');
      setTimeout(() => { veil.classList.add('lift'); introStart = performance.now(); handover(); }, 450);
      const rm = () => { if (+getComputedStyle(veil).opacity <= .004) veil.remove(); else requestAnimationFrame(rm); };
      setTimeout(rm, 900); setTimeout(() => veil.remove(), 3200);
    }
  });
  setTimeout(() => { sceneReady = true; veilTarget = 1; }, 3500); // backstop
} else { armReveals(); }
const markReady = () => { sceneReady = true; veilTarget = 1; if (!veil) introStart = performance.now(); };

function heroScene() {
  const cv = $('canvas.scene', hero); if (!cv) return markReady();
  const gl = cv.getContext('webgl2', { antialias: false, premultipliedAlpha: false, alpha: false });
  if (!gl) { heroScene.tries = (heroScene.tries || 0) + 1; if (heroScene.tries < 4) { setTimeout(heroScene, 400); return; } d.documentElement.classList.add('no-gl'); return markReady(); }
  const VS = `#version 300 es
in vec2 p; void main(){gl_Position=vec4(p,0.,1.);}`;
  const FS = `#version 300 es
precision highp float;
uniform sampler2D tP,tV,tT; uniform vec2 uRes,uPtr; uniform vec4 uRect; uniform float uTime,uIntro,uPace,uDpr,uReveal,uFace;
out vec4 o;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){return .55*n2(p)+.3*n2(p*2.1+7.)+.15*n2(p*4.3+3.);}
void main(){
  vec2 px=vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y);
  vec2 su=px/uRes; float t=uTime*.001;
  vec3 paper=vec3(.051,.102,.29), ink=vec3(.027,.05,.17), red=vec3(.886,.145,.227), hair=vec3(.12,.2,.46), cream=vec3(.97,.96,.93);
  // contour field
  vec2 q=px/uRes.y*3.8; q+=.37*vec2(sin(q.y*1.1+t*1.66*.6),cos(q.x*.9-t*1.66*.5));
  float f=sin(q.x*1.3+t*.4)+sin(q.y*1.7-t*.3)+sin((q.x+q.y)*.9+t*.25)+sin(length(q-vec2(2.,1.))*1.6-t*.35);
  float v=f*1.25; float dd=abs(fract(v+.5)-.5); float w=fwidth(v);
  float line=1.-smoothstep(w*.5,w*1.4,dd);
  vec3 col=mix(paper,hair,line*.85);
  // trail mask, warped so the edge crawls
  float nw=fbm(px/(70.*uDpr)+vec2(t*.6,-t*.4));
  vec2 tu=su+(vec2(fbm(px/(55.*uDpr)+t),fbm(px/(55.*uDpr)-t))-.5)*.035;
  float tr=texture(tT,tu).r;
  float mask=smoothstep(.075,.085,tr+(nw-.5)*.09)*uPace*uReveal;
  // VOTE stencil plate behind the subject
  vec4 vt=texture(tV,su);
  float par=mod(floor(v),2.);
  col=mix(col,mix(vec3(.10,.17,.44),vec3(.07,.13,.35),par),mask*.7);
  col=mix(col,vec3(.55,.62,1.),vt.g*.28);
  col=mix(col,red,vt.r*mask);
  // subject
  vec2 pu=(px-uRect.xy)/uRect.zw;
  if(pu.x>=0.&&pu.x<=1.&&pu.y>=0.&&pu.y<=1.){
    vec4 pc=texture(tP,pu);
    float cz=30.*uDpr; if((1.-pu.x)*uRect.z+pu.y*uRect.w<cz || pu.x*uRect.z+(1.-pu.y)*uRect.w<cz) pc.a=0.;
    if(pc.a>.002){
      float lum=dot(pc.rgb,vec3(.299,.587,.114));
      float a=.6; mat2 R=mat2(cos(a),-sin(a),sin(a),cos(a));
      vec2 cell=R*px/(6.5*uDpr); vec2 cc=fract(cell)-.5;
      float rad=sqrt(clamp(1.-lum,0.,1.))*.62; float aa=.9/(6.5*uDpr)*uDpr*.35;
      float dotm=1.-smoothstep(rad-.07,rad+.07,length(cc));
      vec3 poster=mix(cream,red,dotm);
      poster=mix(poster,ink,smoothstep(.12,.02,lum)*dotm);
      float face=smoothstep(uFace,uFace+.07,pu.y);
      float y01=px.y/uRes.y;
      float nb=fbm(px/(90.*uDpr));
      float th=mix(y01,nb,.45);
      float front=smoothstep(.14,1.,uIntro)*1.2-.08;
      float intact=smoothstep(front-.02,front+.02,th);
      float glow=4.*intact*(1.-intact);
      intact*=face; glow*=face;
      float show=max(intact,mask*face);
      vec3 pcol=pc.rgb;
      float lit=1.-clamp(distance(px,uPtr)/(uRes.y*.9),0.,1.);
      pcol*=.95+.12*lit;
      float s=fract(uTime/3100.); float wave=exp(-pow((pu.y-s)/.035,2.))*.09*(1.-show);
      pcol=mix(pcol,red,wave);
      pcol=mix(pcol,poster,show);
      col=mix(col,pcol,pc.a);
      col+=red*glow*1.1*pc.a;
    }
  }
  o=vec4(col,1.);
}`;
  const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) console.warn(gl.getShaderInfoLog(x)); return x; };
  const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr); gl.useProgram(pr);
  const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const U = n => gl.getUniformLocation(pr, n);
  const mkTex = (unit, src) => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); if (src) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); return t; };
  gl.uniform1i(U('tP'), 0); gl.uniform1i(U('tV'), 1); gl.uniform1i(U('tT'), 2);
  const vc = d.createElement('canvas'), vx = vc.getContext('2d');
  const tc = d.createElement('canvas'), tx = tc.getContext('2d');
  let W = 0, H = 0, dpr = 1, rect = [0, 0, 1, 1], img = null, tV = null, tT = null, cur = 0, swapAt = 0, swapping = 0;
  const xlMQ = matchMedia('(min-width: 1280px)');
  const drawVote = () => {
    vc.width = Math.round(W / 2); vc.height = Math.round(H / 2);
    vx.clearRect(0, 0, vc.width, vc.height);
    const fs = xlMQ.matches ? vc.height * .62 : vc.width * .36;
    vx.font = `900 ${fs}px "Big Shoulders Stencil Display"`; vx.textAlign = 'center'; vx.textBaseline = 'middle';
    const y = xlMQ.matches ? vc.height * .5 : W < 640 ? vc.height * .3 : vc.height * .56;
    vx.fillStyle = 'rgb(255,0,0)'; vx.fillText('VOTE', vc.width / 2, y);
    vx.globalCompositeOperation = 'lighter'; vx.strokeStyle = 'rgb(0,255,0)'; vx.lineWidth = 1.2; vx.strokeText('VOTE', vc.width / 2, y); vx.globalCompositeOperation = 'source-over';
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tV); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, vc);
  };
  const resize = () => {
    dpr = Math.min(devicePixelRatio || 1, 2); W = cv.clientWidth; H = cv.clientHeight;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); gl.viewport(0, 0, cv.width, cv.height);
    tc.width = 256; tc.height = Math.max(64, Math.round(256 * H / W)); tx.fillStyle = '#000'; tx.fillRect(0, 0, tc.width, tc.height);
    if (img) fit();
    if (tV) drawVote();
  };
  const frameEl = d.querySelector('.hframe');
  const fit = () => {
    const c = cv.getBoundingClientRect(), f = frameEl ? frameEl.getBoundingClientRect() : null;
    rect = f && f.width ? [f.left - c.left, f.top - c.top, f.width, f.height] : [W * .3, H * .1, W * .4, H * .8];
  };
  // pointer + trail
  let px = W * .5, py = H * .4, lx = px, ly = py, pace = 0, moved = false;
  if (!coarse) addEventListener('pointermove', e => { const r = cv.getBoundingClientRect(); px = e.clientX - r.left; py = e.clientY - r.top; moved = true; }, { passive: true });
  const stamp = (x0, y0, x1, y1, r) => {
    const sx = tc.width / W, sy = tc.height / H, steps = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 6));
    for (let i = 0; i <= steps; i++) { const k = i / steps, x = lerp(x0, x1, k) * sx, y = lerp(y0, y1, k) * sy; const g = tx.createRadialGradient(x, y, 0, x, y, r * sx); g.addColorStop(0, 'rgba(255,255,255,.9)'); g.addColorStop(1, 'rgba(255,255,255,0)'); tx.fillStyle = g; tx.beginPath(); tx.arc(x, y, r * sx, 0, 7); tx.fill(); }
  };
  const t0 = performance.now();
  const frame = now => {
    if (scrollY > innerHeight * 1.15 || d.hidden) return;
    const t = now - t0;
    // trail fade
    tx.fillStyle = 'rgba(0,0,0,.05)'; tx.fillRect(0, 0, tc.width, tc.height);
    if (coarse || W < 1024) { const k = t * .0004; px = W * .5 + Math.sin(k * 1.3) * W * .22; py = H * .55 + Math.sin(k * 2.1) * H * .22; moved = true; }
    const sp = Math.hypot(px - lx, py - ly) / Math.max(W, 1);
    pace = lerp(pace, clamp(sp / .012, 0, 1), sp > pace ? .09 : .02);
    if (moved) stamp(lx, ly, px, py, Math.min(W, H) * (.07 + .06 * pace));
    lx = lerp(lx, px, .35); ly = lerp(ly, py, .35);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, tT); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, tc);
    let intro = introStart ? clamp((now - introStart) / 1900, 0, 1) : 0;
    // cycle subjects: hold, cover with the print, swap, burn it off again
    if (intro >= 1 && subjects.length > 1 && !reduce) {
      if (!swapAt) swapAt = now + 1800;
      const k = now - swapAt;
      if (k > 0) {
        if (k < 450) intro = 1 - k / 450;
        else {
          const nx = (cur + 1) % subjects.length;
          if (swapping !== 2) { if (subjects[nx].img) { useSubject(nx); swapping = 2; } else { swapAt = now - 450; intro = 0; } }
          if (swapping === 2) intro = clamp((k - 450) / 900, 0, 1);
          if (k > 1350) { swapAt = now + 1800; swapping = 0; }
        }
      }
    }
    const riseK = introStart ? clamp((now - introStart) / 2000, 0, 1) : 0;
    const rise = 40 * (1 - (1 - (1 - riseK) * (1 - riseK)));
    const par = 0;
    gl.uniform2f(U('uRes'), cv.width, cv.height);
    gl.uniform4f(U('uRect'), (rect[0] + par) * dpr, (rect[1] + rise) * dpr, rect[2] * dpr, rect[3] * dpr);
    gl.uniform2f(U('uPtr'), px * dpr, py * dpr);
    gl.uniform1f(U('uTime'), t); gl.uniform1f(U('uIntro'), reduce ? 1 : intro); gl.uniform1f(U('uDpr'), dpr);
    gl.uniform1f(U('uPace'), W < 768 ? 0 : coarse || W < 1024 ? .85 : clamp(.25 + pace * 1.6, 0, 1));
    gl.uniform1f(U('uReveal'), introStart && now - introStart > 1900 ? 1 : 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  const ro = new ResizeObserver(() => requestAnimationFrame(resize)); ro.observe(cv);
  resize();
  const subjects = JSON.parse(cv.dataset.subjects || '[]');
  const ld = s => { const i = new Image(); i.decoding = 'async'; i.src = s.src; return i.decode().then(() => (s.img = i)); };
  const tP = gl.createTexture();
  const onstage = k => { const st = $('[data-onstage]'); if (!st) return; const S = subjects[k];
    $('dt', st).textContent = S.name; $('.ev', st).textContent = S.event; $('.wh', st).textContent = S.where;
    st.classList.remove('flash'); void st.offsetWidth; st.classList.add('flash');
    $$('.dots i', st).forEach((x, j) => x.classList.toggle('on', j === k)); };
  const useSubject = k => { cur = k; img = subjects[k].img;
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tP);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img); fit(); gl.uniform1f(U('uFace'), subjects[k].face); onstage(k); };
  Promise.all([ld(subjects[0]), d.fonts.load('900 100px "Big Shoulders Stencil Display"').catch(() => {})]).then(() => {
    useSubject(0); tV = mkTex(1, null); tT = mkTex(2, tc); drawVote(); frame(performance.now()); markReady();
    tick(frame, coarse ? 16 : 0);
    subjects.slice(1).forEach(s => ld(s).catch(() => {}));
  }).catch(err => { console.warn('hero', err); d.documentElement.classList.add('no-gl'); markReady(); });
}
if (hero) heroScene(); else markReady();

/* ---------- halftone map + ballot seam ---------- */
function mapScene() {
  const sec = $('.mapsec'); if (!sec || !window.VI_MAP) return;
  const M = window.VI_MAP, cv = $('canvas.map', sec), cx = cv.getContext('2d');
  const seam = $('canvas.seam', sec), sx = seam.getContext('2d');
  const plate = $$('.plate li', sec);
  const order = ['dc', 'fl1', 'fl6', 'bcu'];
  const stops = order.map(id => M.stops.find(s => s.id === id));
  const ctrl = [...stops, stops[0]].map(s => s.at);
  // catmull-rom route, closed
  const pts = [];
  for (let i = 0; i < ctrl.length - 1; i++) {
    const p0 = ctrl[(i - 1 + ctrl.length - 1) % (ctrl.length - 1)], p1 = ctrl[i], p2 = ctrl[i + 1], p3 = ctrl[(i + 2) % (ctrl.length - 1)];
    for (let k = 0; k < 40; k++) { const t = k / 40, t2 = t * t, t3 = t2 * t;
      pts.push([.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
                .5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3)]); }
  }
  pts.push(ctrl[0]);
  const cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const total = cum[cum.length - 1];
  const stopAt = stops.map(s => { let bi = 0, bd = 1e9; pts.forEach((p, i) => { const dd = Math.hypot(p[0] - s.at[0], p[1] - s.at[1]); if (dd < bd) { bd = dd; bi = i; } }); return cum[bi] / total; });
  // dot -> route proximity
  const near = M.dots.map(([x, y]) => { let bi = 0, bd = 1e9; for (let i = 0; i < pts.length; i += 2) { const dd = (pts[i][0] - x) ** 2 + (pts[i][1] - y) ** 2; if (dd < bd) { bd = dd; bi = i; } } return bd < 12 * 12 ? cum[bi] / total : -1; });
  const borders = new Path2D(M.borders);
  let W, H, dpr, S, OX, OY, stat = d.createElement('canvas'), stx = stat.getContext('2d');
  const hub = stops.find(s => s.id === 'bcu').at;
  const toS = ([x, y]) => [OX + x * S, OY + y * S];
  const layout = () => {
    dpr = Math.min(devicePixelRatio || 1, 2); W = cv.clientWidth; H = cv.clientHeight;
    for (const c of [cv, stat]) { c.width = W * dpr; c.height = H * dpr; }
    const mobile = W < 1024;
    const reg = [500, 150, 975, 560];
    const box = W < 768 ? [W * .04, H * .25, W * .96, H * .54] : mobile ? [W * .02, H * .22, W * .98, H * .62] : [W * .28, H * .06, W * .86, H * .98];
    S = Math.min((box[2] - box[0]) / (reg[2] - reg[0]), (box[3] - box[1]) / (reg[3] - reg[1]));
    OX = box[0] + ((box[2] - box[0]) - (reg[2] - reg[0]) * S) / 2 - reg[0] * S;
    OY = box[1] + ((box[3] - box[1]) - (reg[3] - reg[1]) * S) / 2 - reg[1] * S;
    stx.setTransform(dpr, 0, 0, dpr, 0, 0); stx.clearRect(0, 0, W, H);
    const r = Math.max(.7, M.step * S * .2);
    stx.fillStyle = 'rgba(122,126,140,.62)';
    M.dots.forEach(([x, y]) => { const [a, b] = toS([x, y]); if (a < -4 || a > W + 4 || b < -4 || b > H + 4) return; stx.beginPath(); stx.arc(a, b, r, 0, 7); stx.fill(); });
    stx.save(); stx.translate(OX, OY); stx.scale(S, S); stx.strokeStyle = 'rgba(255,255,255,.07)'; stx.lineWidth = 1 / S; stx.stroke(borders); stx.restore();
    // seam
    seam.width = seam.clientWidth * dpr; seam.height = seam.clientHeight * dpr;
  };
  layout(); new ResizeObserver(() => requestAnimationFrame(layout)).observe(cv);
  let lapStart = 0, lapDone = false, mx = -1e4, my = -1e4, fcur = 0, stage = -1;
  const wrap = sec.closest('.mapwrap');
  const card = sec.querySelector('.mapcard'), cardImg = card && card.querySelector('img');
  const steps = [...sec.querySelectorAll('.mstep i')];
  const setStage = k => {
    if (k === stage) return; stage = k;
    plate.forEach((li, j) => li.classList.toggle('now', j === k));
    steps.forEach((x, j) => x.classList.toggle('on', j <= k));
    const li = plate[k]; if (!card || !li) return;
    card.classList.remove('in'); void card.offsetWidth;
    cardImg.src = li.dataset.img; cardImg.style.objectPosition = li.dataset.pos || '50% 30%'; cardImg.alt = li.dataset.alt || '';
    card.querySelector('.mc-n').textContent = `Stop 0${k + 1} / 0${plate.length}`;
    card.querySelector('h3').textContent = li.dataset.title; card.querySelector('p').textContent = li.dataset.body;
    card.classList.add('in');
  };
  sec.addEventListener('pointermove', e => { const r = cv.getBoundingClientRect(); mx = e.clientX - r.left; my = e.clientY - r.top; });
  sec.addEventListener('pointerleave', () => { mx = my = -1e4; });

  const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  const posAt = f => { const L = f * total; let i = 1; while (i < cum.length && cum[i] < L) i++; i = Math.min(i, cum.length - 1); const k = (L - cum[i - 1]) / Math.max(1e-6, cum[i] - cum[i - 1]); return [lerp(pts[i - 1][0], pts[i][0], k), lerp(pts[i - 1][1], pts[i][1], k)]; };
  const seamRand = Array.from({ length: 4000 }, () => Math.random());
  let visible = false; new IntersectionObserver(es => visible = es[0].isIntersecting).observe(sec);
  tick(now => {
    if (!visible) return;
    const vh = innerHeight;
    // seam: ballot squares coming apart as the block takes the screen
    const top = sec.getBoundingClientRect().top; const p = clamp(1 - top / (vh * .95), 0, 1);
    const sw = seam.clientWidth, shh = seam.clientHeight, cs = Math.max(18, sw / 48), cols = Math.ceil(sw / cs), rows = Math.ceil(shh / cs);
    sx.setTransform(dpr, 0, 0, dpr, 0, 0); sx.clearRect(0, 0, sw, shh);
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const rnd = seamRand[(r * cols + c) % seamRand.length], v = (1 - r / rows) * .72 + rnd * .28 + ((r + c) % 2) * .04;
      const gap = v - p * 1.08;
      if (gap > .06) { sx.fillStyle = '#0d1a4a'; sx.fillRect(c * cs, r * cs, cs + .5, cs + .5); }
      else if (gap > 0) { sx.strokeStyle = 'rgba(150,172,255,.5)'; sx.lineWidth = 1; sx.strokeRect(c * cs + 3, r * cs + 3, cs - 6, cs - 6); if (rnd > .86) { sx.strokeStyle = '#e2253a'; sx.lineWidth = 2; sx.beginPath(); sx.moveTo(c * cs + cs * .25, r * cs + cs * .55); sx.lineTo(c * cs + cs * .45, r * cs + cs * .72); sx.lineTo(c * cs + cs * .78, r * cs + cs * .3); sx.stroke(); } }
    }
    // map
    cx.setTransform(dpr, 0, 0, dpr, 0, 0); cx.clearRect(0, 0, W, H);
    if (!stat.width || !W) { layout(); if (!W) return; }
    cx.drawImage(stat, 0, 0, W, H);
    const [hx, hy] = toS(hub), t = now / 1000;
    cx.save(); cx.setLineDash([2, 6]); cx.lineDashOffset = -t * 14; cx.strokeStyle = 'rgba(122,126,140,.45)'; cx.lineWidth = 1;
    cx.beginPath(); cx.moveTo(0, hy); cx.lineTo(W, hy); cx.moveTo(hx, 0); cx.lineTo(hx, H); cx.stroke(); cx.restore();
    cx.strokeStyle = 'rgba(77,77,77,.9)'; [70, 140].forEach(rr => { cx.beginPath(); cx.arc(hx, hy, rr * S / 2.2, 0, 7); cx.stroke(); });
    cx.strokeStyle = 'rgba(122,126,140,.6)'; cx.beginPath(); cx.arc(hx, hy, 24 * S / 2.2, 0, 7); cx.stroke();
    const pk = (t % 2.6) / 2.6; cx.strokeStyle = `rgba(226,37,58,${.5 * (1 - pk)})`; cx.beginPath(); cx.arc(hx, hy, (10 + pk * 120) * S / 2.2, 0, 7); cx.stroke();
    // route base
    cx.save(); cx.setLineDash([3, 5]); cx.strokeStyle = 'rgba(255,255,255,.16)'; cx.lineWidth = 1.2; cx.beginPath(); pts.forEach((q, i) => { const [a, b] = toS(q); i ? cx.lineTo(a, b) : cx.moveTo(a, b); }); cx.stroke(); cx.restore();
    // lap
    // scroll-stepped lap: progress through the pinned wrapper picks the stop
    let target = 0;
    if (wrap) {
      const wr = wrap.getBoundingClientRect(), span = Math.max(1, wr.height - vh);
      const P = clamp(-wr.top / span, 0, 1), n = stops.length, seg = 1 / n;
      const k = Math.min(n - 1, Math.floor(P / seg)), u = (P - k * seg) / seg;
      target = k === 0 ? .001 : stopAt[k - 1] + (stopAt[k] - stopAt[k - 1]) * ease(clamp(u / .5, 0, 1));
      if (wr.top < vh * .5) setStage(k);
      lapDone = P > .97;
    }
    fcur = reduce ? target : lerp(fcur, target, .12);
    let f = fcur > .0005 ? fcur : 0;
    if (f > 0) {
      // lit dots along the trace
      const r = Math.max(.9, M.step * S * .24);
      cx.fillStyle = 'rgba(255,255,255,.5)';
      for (let i = 0; i < M.dots.length; i++) { const nf = near[i]; if (nf >= 0 && nf <= f) { const [a, b] = toS(M.dots[i]); cx.fillRect(a - r, b - r, r * 2, r * 2); } }
      const L = f * total;
      cx.save(); cx.globalCompositeOperation = 'lighter'; cx.lineCap = 'round'; cx.lineJoin = 'round';
      const path = () => { cx.beginPath(); let started = false; for (let i = 0; i < pts.length; i++) { if (cum[i] > L) break; const [a, b] = toS(pts[i]); started ? cx.lineTo(a, b) : (cx.moveTo(a, b), started = true); } const [ea, eb] = toS(posAt(f)); cx.lineTo(ea, eb); };
      cx.shadowColor = '#e2253a'; cx.shadowBlur = lapDone ? 8 : 22; cx.strokeStyle = 'rgba(226,37,58,.95)'; cx.lineWidth = 2.6; path(); cx.stroke();
      cx.restore();
      if (!lapDone) { const [ea, eb] = toS(posAt(f)); cx.fillStyle = '#fff'; cx.shadowColor = '#fff'; cx.shadowBlur = 14; cx.beginPath(); cx.arc(ea, eb, 3.2, 0, 7); cx.fill(); cx.shadowBlur = 0; }
      else { const cf = (t % 7) / 7, [ca, cb] = toS(posAt(cf)); cx.fillStyle = 'rgba(255,255,255,.9)'; cx.beginPath(); cx.arc(ca, cb, 2.2, 0, 7); cx.fill(); }
    }
    // markers
    cx.textBaseline = 'middle';
    stops.forEach((s, i) => {
      const lit = f >= stopAt[i] - .002 || (i === 0 && f > 0); const [a, b] = toS(s.at);
      plate[i]?.classList.toggle('lit', lit);
      cx.fillStyle = lit ? '#e2253a' : 'rgba(255,255,255,.5)'; cx.fillRect(a - 4, b - 4, 8, 8);
      if (lit) { const k = ((t + i * .4) % 2) / 2; cx.strokeStyle = `rgba(226,37,58,${.6 * (1 - k)})`; cx.strokeRect(a - 4 - k * 14, b - 4 - k * 14, 8 + k * 28, 8 + k * 28); }
      const left = s.id === 'fl6' || s.id === 'fl1';
      cx.textAlign = left ? 'right' : 'left'; const dx = left ? -14 : 14, dy = s.id === 'fl6' ? 10 : s.id === 'bcu' ? -10 : 0;
      cx.font = `700 ${Math.round(Math.max(15, 20 * Math.min(1, S / 2.2)))}px Antonio, Oswald, sans-serif`; const lw = Math.max(cx.measureText(s.label).width, s.city.length * 6.4) + 14; cx.fillStyle = 'rgba(10,11,18,.82)'; cx.fillRect(left ? a + dx - lw + 7 : a + dx - 7, b + dy - 20, lw, 38); cx.fillStyle = lit ? '#fff' : 'rgba(255,255,255,.45)'; cx.font = `700 ${Math.round(Math.max(15, 20 * Math.min(1, S / 2.2)))}px Antonio, Oswald, sans-serif`; cx.fillText(s.label, a + dx, b + dy - 7);
      cx.fillStyle = lit ? 'rgba(255,255,255,.7)' : 'rgba(255,255,255,.3)'; cx.font = '500 10px "Geist Mono", monospace'; cx.fillText(s.city.toUpperCase(), a + dx, b + dy + 10);
    });
    // reticle
    if (lapDone && mx > -1e3) {
      cx.strokeStyle = 'rgba(255,255,255,.22)'; cx.lineWidth = 1; cx.beginPath(); cx.moveTo(mx - 160, my); cx.lineTo(mx + 160, my); cx.moveTo(mx, my - 160); cx.lineTo(mx, my + 160); cx.stroke();
      const r = Math.max(1.2, M.step * S * .32); cx.fillStyle = '#fff';
      for (const q of M.dots) { const [a, b] = toS(q); const ddx = Math.abs(a - mx), ddy = Math.abs(b - my); if ((ddx < M.step * S * .5 && ddy < 160) || (ddy < M.step * S * .5 && ddx < 160)) cx.fillRect(a - r, b - r, r * 2, r * 2); }
    }
  });
}
mapScene();

/* ---------- timeline ---------- */
(() => {
  const tl = $('.tl'); if (!tl) return;
  const rail = $('.rail', tl), thread = $('i', rail), mark = $('b', rail), rows = $$('.row', tl), imgs = $$('.step img', tl);
  const rio = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { const r = e.target; $$('.yr', r).forEach(y => y.classList.add('in')); $$('.fade', r).forEach(y => y.classList.add('in')); setTimeout(() => r.classList.add('settled'), 1800); rio.unobserve(r); } }), { rootMargin: '0px 0px -25% 0px' });
  rows.forEach(r => rio.observe(r));
  tick(() => {
    const vh = innerHeight, rr = $('.rows', tl).getBoundingClientRect();
    const p = clamp((vh * .5 - rr.top) / rr.height, 0, 1);
    thread.style.transform = `scaleY(${p})`; mark.style.top = p * 100 + '%'; mark.style.transform = `translate(-50%,-50%) rotate(${p * 1800}deg)`;
    imgs.forEach(im => { const b = im.parentElement.getBoundingClientRect(); if (b.bottom < -100 || b.top > vh + 100) return; const c = (b.top + b.height / 2 - vh / 2) / vh; im.style.transform = `translateY(${-c * 8}%)`; });
  }, 10);
})();

/* ---------- contour fields (marching squares) ---------- */
$$('canvas.contour').forEach(cv => {
  const cx = cv.getContext('2d'), color = cv.dataset.color || 'rgba(150,172,255,.11)', cell = 22;
  let W, H, dpr, vis = false;
  const size = () => { dpr = Math.min(devicePixelRatio || 1, 2); W = cv.clientWidth; H = cv.clientHeight; cv.width = W * dpr; cv.height = H * dpr; };
  size(); new ResizeObserver(size).observe(cv);
  new IntersectionObserver(e => vis = e[0].isIntersecting).observe(cv);
  const F = (x, y, t) => { const qx = x / 260, qy = y / 260; return Math.sin(qx * 1.3 + t * .4) + Math.sin(qy * 1.7 - t * .3) + Math.sin((qx + qy) * .9 + t * .25) + Math.sin(Math.hypot(qx - 2, qy - 1) * 1.6 - t * .35); };
  const draw = now => {
    if (!vis && cv._drawn) return; cv._drawn = 1;
    const t = reduce ? 0 : now / 1000, cols = Math.ceil(W / cell) + 1, rows = Math.ceil(H / cell) + 1;
    const g = new Float32Array(cols * rows); for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) g[j * cols + i] = F(i * cell, j * cell, t);
    cx.setTransform(dpr, 0, 0, dpr, 0, 0); cx.clearRect(0, 0, W, H); cx.strokeStyle = color; cx.lineWidth = 1; cx.beginPath();
    for (let L = -3; L <= 3; L += .5) {
      for (let j = 0; j < rows - 1; j++) for (let i = 0; i < cols - 1; i++) {
        const a = g[j * cols + i] - L, b = g[j * cols + i + 1] - L, c = g[(j + 1) * cols + i + 1] - L, e = g[(j + 1) * cols + i] - L;
        const k = (a > 0) | (b > 0) << 1 | (c > 0) << 2 | (e > 0) << 3; if (k === 0 || k === 15) continue;
        const x = i * cell, y = j * cell, ip = (p, q) => p / (p - q);
        const T = [x + cell * ip(a, b), y], R = [x + cell, y + cell * ip(b, c)], B = [x + cell * ip(e, c), y + cell], Lf = [x, y + cell * ip(a, e)];
        const seg = (P, Q) => { cx.moveTo(P[0], P[1]); cx.lineTo(Q[0], Q[1]); };
        switch (k) { case 1: case 14: seg(Lf, T); break; case 2: case 13: seg(T, R); break; case 3: case 12: seg(Lf, R); break; case 4: case 11: seg(R, B); break; case 5: seg(Lf, T); seg(R, B); break; case 6: case 9: seg(T, B); break; case 7: case 8: seg(Lf, B); break; case 10: seg(T, R); seg(Lf, B); break; }
      }
    }
    cx.stroke();
  };
  tick(draw, 50);
});

/* ---------- audience strip ---------- */
(() => {
  const strip = $('.strip'); if (!strip) return;
  const nodes = $$('.node', strip); let i = 0, hold = false;
  const set = k => nodes.forEach((n, j) => n.classList.toggle('live', j === k));
  nodes.forEach((n, k) => { n.addEventListener('mouseenter', () => { hold = true; i = k; set(k); }); n.addEventListener('mouseleave', () => hold = false); });
  set(0); setInterval(() => { if (!hold) { i = (i + 1) % nodes.length; set(i); } }, 3200);
  const svg = $('svg.conn', strip);
  const draw = () => { const sb = strip.getBoundingClientRect(); if (getComputedStyle(strip).gridTemplateColumns.split(' ').length < 4) { svg.innerHTML = ''; return; }
    let dpath = ''; nodes.slice(0, -1).forEach((n, k) => { const a = n.getBoundingClientRect(), b = nodes[k + 1].getBoundingClientRect(); const y = a.top - sb.top + 28; dpath += `M${a.right - sb.left - 40} ${y} H${b.left - sb.left + 120}`; });
    svg.innerHTML = `<path d="${dpath}"/>`; };
  draw(); addEventListener('resize', draw);
})();

/* ---------- footer figure ---------- */
(() => {
  const ftr = $('.ftr'), fig = $('.ftr .figure'); if (!fig) return;
  tick(() => { const r = ftr.getBoundingClientRect(), vh = innerHeight; if (r.top > vh) return; const p = clamp((vh - r.top) / r.height, 0, 1); fig.style.transform = `translateY(${(1 - p) * 30}%)`; }, 10);
})();

/* ---------- players, modal, lightbox, voices, form ---------- */
$$('[data-player]').forEach(box => { const v = $('video', box); $('.cov', box)?.addEventListener('click', () => { if (!v.src) v.src = v.dataset.src; v.controls = true; box.classList.add('playing'); v.play().catch(() => {}); }); });
const vm = $('.vm');
if (vm) { const mv = $('video', vm); const close = () => { mv.pause(); vm.classList.remove('on'); lenis?.start(); };
  $$('[data-reel]').forEach(b => b.addEventListener('click', e => { e.preventDefault(); mv.src = mv.dataset.src; vm.classList.add('on'); lenis?.stop(); mv.play().catch(() => {}); }));
  $('.x', vm).onclick = close; vm.addEventListener('click', e => { if (e.target === vm) close(); }); addEventListener('keydown', e => { if (e.key === 'Escape' && vm.classList.contains('on')) close(); }); }
const lb = $('.lb');
if (lb) { const figs = $$('.gal figure'), im = $('img', lb), cap = $('.cap', lb); let k = 0;
  const show = i => { k = (i + figs.length) % figs.length; im.src = figs[k].dataset.full; im.alt = $('img', figs[k]).alt; cap.textContent = $('figcaption', figs[k])?.textContent || ''; };
  figs.forEach((f, i) => f.addEventListener('click', () => { show(i); lb.classList.add('on'); lenis?.stop(); }));
  const close = () => { lb.classList.remove('on'); lenis?.start(); };
  $('.x', lb).onclick = close; $('.pv', lb).onclick = () => show(k - 1); $('.nx', lb).onclick = () => show(k + 1);
  lb.addEventListener('click', e => { if (e.target === lb) close(); });
  addEventListener('keydown', e => { if (!lb.classList.contains('on')) return; if (e.key === 'Escape') close(); if (e.key === 'ArrowLeft') show(k - 1); if (e.key === 'ArrowRight') show(k + 1); }); }
(() => { const qs = $$('.voices .q'); if (!qs.length) return; let i = 0, to; const cnt = $('.voices .cnt');
  const show = n => { i = (n + qs.length) % qs.length; qs.forEach((q, j) => q.classList.toggle('on', j === i)); if (cnt) cnt.textContent = `0${i + 1} / 0${qs.length}`; clearTimeout(to); to = setTimeout(() => show(i + 1), 9000); };
  $('.voices .pv')?.addEventListener('click', () => show(i - 1)); $('.voices .nx')?.addEventListener('click', () => show(i + 1)); show(0); })();
const form = $('#inquiry');
form?.addEventListener('submit', e => { e.preventDefault(); const f = new FormData(form); const type = f.getAll('type').join(', ') || 'General';
  const body = `Name: ${f.get('name')}\nEmail: ${f.get('email')}\nOrganization: ${f.get('org') || ''}\nWe are a: ${type}\n\n${f.get('msg')}`;
  location.href = `mailto:Chris@VoteInfluencers.com?subject=${encodeURIComponent('Vote Influencers inquiry: ' + (f.get('org') || f.get('name')))}&body=${encodeURIComponent(body)}`;
  $('.note', form).textContent = 'Your email app is opening with the message ready to send.'; });
const pt = new URLSearchParams(location.search).get('type'); if (pt) { const c = $(`.chips input[value="${pt}"]`); if (c) c.checked = true; }
})();

/* ---------- v3: talent hover preview ---------- */
(() => {
  const list = document.querySelector('.tlist'), peek = document.querySelector('.peek');
  if (!list || !peek || matchMedia('(hover: none)').matches) return;
  let x = 0, y = 0, px = 0, py = 0, on = false;
  list.querySelectorAll('.tr').forEach(r => {
    r.addEventListener('mouseenter', () => { if (!r.dataset.img) return; peek.src = r.dataset.img; peek.classList.add('on'); on = true; });
    r.addEventListener('mouseleave', () => { peek.classList.remove('on'); on = false; });
  });
  addEventListener('pointermove', e => { x = e.clientX; y = e.clientY; }, { passive: true });
  const loop = () => { px += (x - px) * .14; py += (y - py) * .14; if (on || peek.classList.contains('on')) { const w = peek.offsetWidth || 300, h = peek.offsetHeight || 300; let L = px + 48, T = py - h / 2; if (L + w > innerWidth - 16) L = px - w - 48; T = Math.max(16, Math.min(innerHeight - h - 16, T)); peek.style.left = L + 'px'; peek.style.top = T + 'px'; } requestAnimationFrame(loop); };
  loop();
})();
