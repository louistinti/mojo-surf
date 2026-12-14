// Vague « fluide » : un courant d'eau descend dans la marge, traverse la page entre chaque section,
// change de côté, et finit en mer au bas de la page. Il avance avec le défilement et s'écarte du curseur.
// Pur décor (aria-hidden) : WebGL, repli en canvas 2D, image fixe si le visiteur réduit les animations.

export const MAX_TURNS = 4;
const MAX_LANES = MAX_TURNS + 1;

/**
 * Tracé du courant à partir des boîtes des sections (coordonnées dans la page).
 * Une traversée par intervalle entre deux sections, des couloirs verticaux en alternance droite / gauche.
 * `s0` est l'abscisse curviligne au début de chaque morceau, pour faire avancer l'eau d'un seul tenant.
 */
export function riverPath({ W, H, top, sections, margin, houle }) {
  const T = Math.min(46 + 10 * houle, margin * 0.3 + 12, margin * 0.6);
  // Marge étroite (mobile) : le courant se colle au bord et déborde de l'écran plutôt que de passer sous le texte.
  const laneR = W - Math.max(margin * 0.45 - Math.max(0, 60 - margin) * 0.3, 5);
  const span = laneR - (W - laneR);
  const lanes = [], turns = [];
  let ya = top, s0 = 0, side = 1;
  for (let i = 0; i < sections.length - 1 && turns.length < MAX_TURNS; i++) {
    const a = sections[i].bottom, b = sections[i + 1].top;
    const r = Math.max(T + 8, Math.min(140, span / 2 - 1, (b - a) / 2 - T * 1.16 - 14));
    const yA = (a + b) / 2 - r, len = Math.PI * r + Math.max(0, span - 2 * r);
    lanes.push({ x: side > 0 ? laneR : W - laneR, ya, yb: yA, s0 });
    s0 += Math.max(0, yA - ya);
    turns.push({ yA, r, dir: side, s0, len });
    s0 += len; ya = yA + 2 * r; side = -side;
  }
  lanes.push({ x: side > 0 ? laneR : W - laneR, ya, yb: H, s0 });
  return { T, laneR, lanes, turns, total: s0 + Math.max(0, H - ya) };
}

/** Abscisse curviligne du courant à la hauteur `y`. */
export function sAtY({ lanes, turns }, y) {
  for (let k = 0; k < lanes.length; k++) {
    if (y <= lanes[k].yb || k === lanes.length - 1) return lanes[k].s0 + Math.max(0, y - lanes[k].ya);
    const tr = turns[k];
    if (y <= tr.yA + 2 * tr.r) return tr.s0 + tr.len * (y - tr.yA) / (2 * tr.r);
  }
  return 0;
}

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/** Démarre la vague. `sections` : les blocs entre lesquels l'eau traverse, dans l'ordre. */
export function startWave({ root, canvas: cv, hero, sections, lane, houle = 2 }) {
  if (!root || !cv || !hero || !lane || sections.length < 2) return;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const m = { x: 0, y: 0, tx: 0, ty: 0, on: false, k: 0 };
  const H0 = clamp(houle, 0, 2);
  let S = null, G, q = 1, cost = 0, hs = null, last = '', prev = 0;
  let ctx = null, img = null, px = null, D = null, U = null, V = null;

  const onMove = e => {
    m.tx = e.clientX; m.ty = e.clientY;
    if (!m.on) { m.x = e.clientX; m.y = e.clientY; }
    m.on = e.pointerType !== 'touch' || e.buttons > 0;
  };
  const onOut = () => { m.on = false; };
  window.addEventListener('pointermove', onMove, { passive: true });
  window.addEventListener('pointerup', e => { if (e.pointerType === 'touch') onOut(); }, { passive: true });
  window.addEventListener('pointercancel', onOut, { passive: true });
  document.documentElement.addEventListener('pointerleave', onOut);
  window.addEventListener('blur', onOut);

  const frame = now => {
    const cr = cv.getBoundingClientRect(), rr = root.getBoundingClientRect();
    const cw = cr.width, ch = cr.height;
    if (cw < 2 || ch < 2) return;
    // Lissages indépendants de la fréquence d'images (≈ 0,1 par image à 60 i/s).
    const dt = prev ? Math.min(0.25, (now - prev) / 1000) : 1 / 60;
    prev = now;
    const ease = r => 1 - Math.pow(1 - r, dt * 60);
    if (!S) S = noiseAndColors();
    if (G === undefined) G = setupGL(cv, S);
    const W = rr.width, H = rr.height, vh = window.innerHeight || ch;
    const sy = -rr.top;
    const key = `${sy}|${W}|${H}|${cw}|${ch}|${Math.round(m.x)}|${Math.round(m.y)}|${m.k.toFixed(3)}`;
    // Image fixe : on ne redessine que si la page a bougé.
    if (reduce && key === last) return;
    last = key;

    const box = el => { const r = el.getBoundingClientRect(); return { top: r.top - rr.top, bottom: r.bottom - rr.top, left: r.left - rr.left }; };
    const heroBox = box(hero), laneBox = box(lane), boxes = sections.map(box);
    m.x += (m.tx - m.x) * ease(0.18); m.y += (m.ty - m.y) * ease(0.18);
    m.k += ((m.on && !reduce ? 1 : 0) - m.k) * ease(0.08);

    const path = riverPath({ W, H, top: heroBox.bottom, sections: boxes, margin: Math.max(0, laneBox.left), houle: H0 });
    Object.assign(S, path);
    S.t = reduce ? 0 : now / 1000;
    S.W = W; S.H = H; S.top = heroBox.bottom;
    // Ondulation du courant, réduite quand la marge est étroite.
    S.hs = (0.4 + 0.3 * H0) * clamp(laneBox.left / 150, 0.25, 1); S.wave = 10 + 12 * H0; S.foam = S.T * (0.3 + 0.12 * H0);
    S.ph = S.t * 1.4 + sy / 120; S.flow = S.t * 12 + sy * 0.25;
    S.mx = m.x - rr.left; S.my = m.y - rr.top; S.mk = m.k;
    S.poolH = 200;
    if (H - vh < 200) { S.heads = 1e9; S.pool = 1; hs = null; }
    else {
      // Le front de l'eau suit le défilement, un peu en avance sur le bas de l'écran.
      const p = clamp(sy / Math.max(1, H - vh), 0, 1);
      const target = sAtY(S, sy + vh * (0.62 + 0.38 * p));
      if (hs == null || reduce) hs = target;
      hs += (target - hs) * ease(0.1);
      S.heads = hs;
      S.pool = clamp((S.heads - (S.total - 260)) / 200, 0, 1);
    }

    if (G) { drawGL(G, S, cv, cw, ch, rr.left - cr.left, rr.top - cr.top); return; }

    const div = Math.max(2.8, Math.sqrt(cw * ch / 200000)) * q;
    const fw = Math.max(2, Math.round(cw / div)), fh = Math.max(2, Math.round(ch / div));
    if (cv.width !== fw || cv.height !== fh || !img) {
      cv.width = fw; cv.height = fh;
      ctx = cv.getContext('2d');
      if (!ctx) return;
      img = ctx.createImageData(fw, fh);
      px = new Uint32Array(img.data.buffer);
      D = new Float32Array(fw * fh); U = new Float32Array(fw * fh); V = new Float32Array(fw * fh);
    }
    const t0 = performance.now();
    paint2D(S, px, D, U, V, fw, fh, cw / fw, rr.left - cr.left, rr.top - cr.top);
    ctx.putImageData(img, 0, 0);
    cost += (performance.now() - t0 - cost) * 0.1;
    if (cost > 13 && q < 2) q *= 1.15;
  };

  const tick = now => {
    requestAnimationFrame(tick);
    try { frame(now); } catch (e) { /* décor : une erreur ne doit jamais casser la page */ }
  };
  requestAnimationFrame(tick);
}

function noiseAndColors() {
  const N = 256, tex = new Float32Array(N * N);
  const oct = (g, w) => {
    const G = N / g, r = new Float32Array(G * G);
    for (let i = 0; i < r.length; i++) r[i] = Math.random();
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const fx = x / g, fy = y / g, x0 = fx | 0, y0 = fy | 0, x1 = (x0 + 1) % G, y1 = (y0 + 1) % G;
      let tx = fx - x0, ty = fy - y0; tx = tx * tx * (3 - 2 * tx); ty = ty * ty * (3 - 2 * ty);
      const a = r[y0 * G + x0] + (r[y0 * G + x1] - r[y0 * G + x0]) * tx, b = r[y1 * G + x0] + (r[y1 * G + x1] - r[y1 * G + x0]) * tx;
      tex[y * N + x] += (a + (b - a) * ty) * w;
    }
  };
  oct(8, 0.65); oct(4, 0.35);
  for (let i = 0; i < tex.length; i++) { const v = (tex[i] - 0.5) * 2.4 + 0.5; tex[i] = v < 0 ? 0 : v > 1 ? 1 : v; }
  // Couleur selon la profondeur (distance au bord) : écume turquoise claire, puis bleu nuit Mojo.
  const st = [[0, 184, 205, 234, 128], [14, 138, 170, 222, 168], [40, 96, 132, 198, 208], [90, 63, 98, 168, 240], [160, 46, 72, 138, 255], [260, 34, 50, 108, 255], [400, 27, 33, 80, 255], [640, 20, 24, 62, 255]];
  const lr = new Uint8Array(640), lg = new Uint8Array(640), lb = new Uint8Array(640), la = new Uint8Array(640);
  for (let d = 0, k = 0; d < 640; d++) {
    while (k < st.length - 2 && d >= st[k + 1][0]) k++;
    const a = st[k], b = st[k + 1], u = (d - a[0]) / (b[0] - a[0]);
    lr[d] = a[1] + (b[1] - a[1]) * u; lg[d] = a[2] + (b[2] - a[2]) * u; lb[d] = a[3] + (b[3] - a[3]) * u; la[d] = a[4] + (b[4] - a[4]) * u;
  }
  return { tex, lr, lg, lb, la };
}

function setupGL(cv, S) {
  let gl = null;
  try { gl = cv.getContext('webgl', { premultipliedAlpha: true, alpha: true, antialias: false }); } catch (e) { /* pas de WebGL */ }
  if (!gl) return null;
  const vs = 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
  const fs = [
    '#ifdef GL_FRAGMENT_PRECISION_HIGH', 'precision highp float;', '#else', 'precision mediump float;', '#endif',
    'uniform vec2 uOff;uniform vec3 uM;uniform float uPx,uRh,uT,uW,uH,uTop,uTt,uLaneR,uHs,uWave,uFoam,uPh,uFlow,uHeads,uPool,uPoolH;',
    `uniform vec4 uLane[${MAX_LANES}];uniform vec4 uTurn[${MAX_TURNS}];uniform sampler2D uTex,uLut;`,
    'float tx(float u,float v){return texture2D(uTex,vec2(u,v)/256.).r;}',
    'float th(float x){float e=exp(2.*clamp(x,-8.,8.));return (e-1.)/(e+1.);}',
    'float Ts(float s){float hd=uHeads-s;if(hd<=0.)return 0.;float T=uTt*(1.+.16*sin(s/170.-uPh));float q=hd/(uTt*1.4);if(q<1.)T*=sqrt(1.-(1.-q)*(1.-q));return T;}',
    'void main(){',
    'vec2 p=vec2(gl_FragCoord.x,uRh-gl_FragCoord.y)*uPx-uOff;',
    'if(p.y<uTop||p.y>uH+2.){gl_FragColor=vec4(0.);return;}',
    'vec3 b=vec3(-99.,0.,0.);',
    `for(int k=0;k<${MAX_LANES};k++){vec4 L=uLane[k];if(L.z>L.y&&p.y>=L.y&&p.y<=L.z){float s=L.w+p.y-L.y;float T=Ts(s);if(T>.5){`,
    'float fd=min(1.,min(p.y-L.y,L.z-p.y)/110.);float f2=fd*fd*(3.-2.*fd);',
    'float c=L.x+f2*uHs*(12.*sin(p.y/110.+uT*.6)+6.*sin(p.y/47.-uT));',
    'float dy=p.y-uM.y;float dx=c-uM.x;c+=f2*uM.z*46.*exp(-dy*dy/12800.)*th(dx/50.)*exp(-dx*dx/96800.);',
    'float lat=p.x-c;float d=T-abs(lat);if(d>b.x)b=vec3(d,lat,s);}}}',
    `for(int k=0;k<${MAX_TURNS};k++){vec4 Q=uTurn[k];float r=Q.y;if(r>0.&&p.y>Q.x-uTt*1.3-40.&&p.y<Q.x+2.*r+uTt*1.3+40.){`,
    'float Lx=uW-uLaneR;float cx1=uLaneR-r;float cy1=Q.x;float cx2=Lx+r;float cy2=Q.x+2.*r;float yr=Q.x+r;float run=cx1-cx2;',
    'float xm=Q.z>0.?p.x:uW-p.x;float lat=0.;float s=0.;bool ok=true;',
    'if(xm>=cx1){if(p.y<cy1)ok=false;vec2 q=vec2(xm-cx1,p.y-cy1)+1e-4;lat=length(q)-r;s=Q.w+r*atan(q.y,q.x);}',
    'else if(xm<=cx2){if(p.y>cy2)ok=false;vec2 q=vec2(cx2-xm,cy2-p.y)+1e-4;lat=r-length(q);s=Q.w+r*1.5707963+run+r*atan(q.x,q.y);}',
    'else{float e=min(1.,min(cx1-xm,xm-cx2)/140.);float w=e*e*(3.-2.*e);lat=p.y-(yr+w*uWave*sin(xm/130.+uT*1.2+float(k)*2.));s=Q.w+r*1.5707963+(cx1-xm);}',
    'if(ok){float T=Ts(s);if(T>.5){float d=T-abs(lat);if(d>b.x)b=vec3(d,lat,s);}}}}',
    'if(uPool>.01){float pt=uH-uPoolH*uPool+10.*sin(p.x/120.+uT*.8)+6.*sin(p.x/47.-uT*1.2);float dp=(p.y-pt)*.45;if(dp>b.x)b=vec3(dp,dp*2.,p.x);}',
    'float d=b.x;if(d<-26.){gl_FragColor=vec4(0.);return;}',
    'float wq=clamp(1.+d/26.,0.,1.);float wa=wq*wq*.28;vec4 wet=vec4(vec3(.478,.329,.157)*wa,wa);',
    'if(d<=0.){gl_FragColor=wet;return;}',
    'float u=b.y,v=b.z;',
    'vec4 c=texture2D(uLut,vec2((d*230./uTt+.5)/640.,.5));vec3 col=c.rgb;float al=c.a;',
    'float n2=tx(u*.12+40.,(v-uFlow*2.)*.12);float cc=1.-abs(2.*n2-1.);',
    'col+=vec3(.5,1.,1.)*max(0.,cc-.78)*.35*min(1.,d/14.);',
    'float gl1=tx(p.x*3.1+uT*9.,p.y*3.1-uT*6.)*tx(p.x*1.9-uT*5.,p.y*1.9+uT*8.);',
    'col+=vec3(.8,.95,1.)*smoothstep(.7,.82,gl1)*.22*smoothstep(10.,26.,d);',
    'float fo=uFoam*(.5+tx(77.,(v-uFlow*3.)*.1));',
    'if(d<fo){float n1=.52*tx(u*.3+11.,(v-uFlow*3.)*.3)+.33*tx(u*.5+90.,(v-uFlow*5.)*.5+31.)+.15*tx(u*1.3+7.,(v-uFlow*6.)*1.3+60.);',
    'float q=d/fo;float f=(1.-abs(2.*n1-1.)-(.3+.66*pow(q,.55)))*5.;',
    'f=max(f,1.-d*.09);f=clamp(f,0.,1.)*(1.-q*.35);col=mix(col,vec3(1.,1.,.99),f);al=mix(al,1.,f);}',
    'if(uM.z>.01&&d>3.){float rr=length(p-uM.xy);if(rr>10.&&rr<240.){float w=sin(rr/8.-uT*6.)*exp(-rr/70.)*uM.z;float f=clamp((w-.2)*1.8,0.,.75);col=mix(col,vec3(1.),f);al=mix(al,1.,f);}}',
    'col=min(col,vec3(1.));vec4 wat=vec4(col*al,al);',
    'gl_FragColor=mix(wet,wat,smoothstep(0.,1.5,d));}'].join('\n');
  const sh = (ty, src) => { const o = gl.createShader(ty); gl.shaderSource(o, src); gl.compileShader(o); return gl.getShaderParameter(o, gl.COMPILE_STATUS) ? o : null; };
  const a = sh(gl.VERTEX_SHADER, vs), b = sh(gl.FRAGMENT_SHADER, fs);
  if (!a || !b) return null;
  const pr = gl.createProgram(); gl.attachShader(pr, a); gl.attachShader(pr, b); gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return null;
  gl.useProgram(pr);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(pr, 'a'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const nz = new Uint8Array(65536); for (let i = 0; i < 65536; i++) nz[i] = Math.round(S.tex[i] * 255);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  const texture = (unit, w, fmt, data, wrap) => {
    gl.activeTexture(unit); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, fmt, w, data.length / w / (fmt === gl.RGBA ? 4 : 1), 0, fmt, gl.UNSIGNED_BYTE, data);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
  };
  texture(gl.TEXTURE0, 256, gl.LUMINANCE, nz, gl.REPEAT);
  const lut = new Uint8Array(640 * 4); for (let i = 0; i < 640; i++) { lut[i * 4] = S.lr[i]; lut[i * 4 + 1] = S.lg[i]; lut[i * 4 + 2] = S.lb[i]; lut[i * 4 + 3] = S.la[i]; }
  texture(gl.TEXTURE1, 640, gl.RGBA, lut, gl.CLAMP_TO_EDGE);
  const U = {};
  ['uOff', 'uM', 'uPx', 'uRh', 'uT', 'uW', 'uH', 'uTop', 'uTt', 'uLaneR', 'uHs', 'uWave', 'uFoam', 'uPh', 'uFlow', 'uHeads', 'uPool', 'uPoolH', 'uLane', 'uTurn', 'uTex', 'uLut'].forEach(n => { U[n] = gl.getUniformLocation(pr, n); });
  gl.uniform1i(U.uTex, 0); gl.uniform1i(U.uLut, 1);
  gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST);
  return { gl, U, lane: new Float32Array(MAX_LANES * 4), turn: new Float32Array(MAX_TURNS * 4) };
}

function drawGL(G, S, cv, cw, ch, ox, oy) {
  const { gl, U } = G;
  let sc = Math.min(window.devicePixelRatio || 1, 2);
  if (cw * ch * sc * sc > 4000000) sc = Math.sqrt(4000000 / (cw * ch));
  const pw = Math.max(2, Math.round(cw * sc)), ph = Math.max(2, Math.round(ch * sc));
  if (cv.width !== pw || cv.height !== ph) { cv.width = pw; cv.height = ph; }
  gl.viewport(0, 0, pw, ph);
  G.lane.fill(0); G.turn.fill(0);
  S.lanes.slice(0, MAX_LANES).forEach((L, k) => G.lane.set([L.x, L.ya, L.yb, L.s0], k * 4));
  S.turns.slice(0, MAX_TURNS).forEach((Q, k) => G.turn.set([Q.yA, Q.r, Q.dir, Q.s0], k * 4));
  gl.uniform4fv(U.uLane, G.lane); gl.uniform4fv(U.uTurn, G.turn);
  gl.uniform2f(U.uOff, ox, oy); gl.uniform3f(U.uM, S.mx, S.my, S.mk);
  gl.uniform1f(U.uPx, cw / pw); gl.uniform1f(U.uRh, ph);
  gl.uniform1f(U.uT, S.t % 3600); gl.uniform1f(U.uW, S.W); gl.uniform1f(U.uH, S.H); gl.uniform1f(U.uTop, S.top);
  gl.uniform1f(U.uTt, Math.max(1, S.T)); gl.uniform1f(U.uLaneR, S.laneR); gl.uniform1f(U.uHs, S.hs); gl.uniform1f(U.uWave, S.wave); gl.uniform1f(U.uFoam, S.foam);
  gl.uniform1f(U.uPh, S.ph % 6.283185307); gl.uniform1f(U.uFlow, S.flow % 15360); gl.uniform1f(U.uHeads, Math.min(S.heads, 1e7)); gl.uniform1f(U.uPool, S.pool); gl.uniform1f(U.uPoolH, S.poolH);
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
}

function riverT(S, s) {
  const hd = S.heads - s;
  if (hd <= 0) return 0;
  let T = S.T * (1 + 0.16 * Math.sin(s / 170 - S.ph));
  const q = hd / (S.T * 1.4);
  if (q < 1) T *= Math.sqrt(1 - (1 - q) * (1 - q));
  return T;
}

// Repli sans WebGL : même dessin, calculé sur une grille plus grossière.
function paint2D(S, px, D, U, V, fw, fh, div, ox, oy) {
  px.fill(0); D.fill(-99);
  const { tex, lr, lg, lb, la, t, mk, mx, my, W } = S;
  const wet = 26, ext = S.T * 1.2 + wet, HP = Math.PI / 2;
  const yOf = j => (j + 0.5) * div - oy, jOf = y => Math.floor((y + oy) / div);
  for (const L of S.lanes) {
    const j0 = Math.max(0, jOf(L.ya)), j1 = Math.min(fh - 1, jOf(L.yb));
    for (let j = j0; j <= j1; j++) {
      const y = yOf(j);
      if (y < L.ya || y > L.yb) continue;
      const s = L.s0 + y - L.ya, T = riverT(S, s);
      if (T <= 0.5) continue;
      const fd = Math.min(1, Math.min(y - L.ya, L.yb - y) / 110), f2 = fd * fd * (3 - 2 * fd);
      let c = L.x + f2 * S.hs * (12 * Math.sin(y / 110 + t * 0.6) + 6 * Math.sin(y / 47 - t));
      if (mk > 0.01) { const dy = y - my, e = Math.exp(-dy * dy / 12800); if (e > 0.01) { const dx = c - mx; c += f2 * mk * 46 * e * Math.tanh(dx / 50) * Math.exp(-dx * dx / 96800); } }
      let a = Math.floor((c - T - wet + ox) / div), b = Math.ceil((c + T + wet + ox) / div);
      if (a < 0) a = 0; if (b > fw - 1) b = fw - 1;
      const row = j * fw;
      for (let i = a; i <= b; i++) { const lat = (i + 0.5) * div - ox - c, d = T - Math.abs(lat); if (d > D[row + i]) { D[row + i] = d; U[row + i] = lat; V[row + i] = s; } }
    }
  }
  S.turns.forEach((Q, k) => {
    const r = Q.r, R = S.laneR, Lx = W - S.laneR;
    const cx1 = R - r, cy1 = Q.yA, cx2 = Lx + r, cy2 = Q.yA + 2 * r, yr = Q.yA + r, run = cx1 - cx2;
    const j0 = Math.max(0, jOf(cy1 - ext)), j1 = Math.min(fh - 1, jOf(cy2 + ext));
    let a = Math.floor((Lx - ext + ox) / div), b = Math.ceil((R + ext + ox) / div);
    if (a < 0) a = 0; if (b > fw - 1) b = fw - 1;
    for (let j = j0; j <= j1; j++) {
      const y = yOf(j), row = j * fw;
      for (let i = a; i <= b; i++) {
        const x = (i + 0.5) * div - ox, xm = Q.dir > 0 ? x : W - x;
        let lat, s;
        if (xm >= cx1) { if (y < cy1) continue; const dx = xm - cx1, dy = y - cy1; lat = Math.sqrt(dx * dx + dy * dy) - r; if (lat > ext || lat < -ext) continue; s = Q.s0 + r * Math.atan2(dy, dx); }
        else if (xm <= cx2) { if (y > cy2) continue; const dx = cx2 - xm, dy = cy2 - y; lat = r - Math.sqrt(dx * dx + dy * dy); if (lat > ext || lat < -ext) continue; s = Q.s0 + r * HP + run + r * Math.atan2(dx, dy); }
        else { lat = y - yr; if (lat > ext + S.wave || lat < -ext - S.wave) continue; const e = Math.min(1, Math.min(cx1 - xm, xm - cx2) / 140), w = e * e * (3 - 2 * e); lat -= w * S.wave * Math.sin(xm / 130 + t * 1.2 + k * 2); s = Q.s0 + r * HP + (cx1 - xm); }
        const Tq = riverT(S, s);
        if (Tq <= 0.5) continue;
        const d = Tq - Math.abs(lat);
        if (d > D[row + i]) { D[row + i] = d; U[row + i] = lat; V[row + i] = s; }
      }
    }
  });
  if (S.pool > 0.01) {
    const top = S.H - S.poolH * S.pool, j0 = Math.max(0, jOf(top - 60));
    for (let i = 0; i < fw; i++) {
      const x = (i + 0.5) * div - ox, pt = top + 10 * Math.sin(x / 120 + t * 0.8) + 6 * Math.sin(x / 47 - t * 1.2);
      for (let j = j0; j < fh; j++) { const y = yOf(j); if (y > S.H + 2) break; const dp = (y - pt) * 0.45; if (dp > D[j * fw + i]) { D[j * fw + i] = dp; U[j * fw + i] = dp * 2; V[j * fw + i] = x; } }
    }
  }
  const cs = 230 / S.T, FO = S.foam, fl = S.flow, n = fw * fh;
  for (let p = Math.max(0, jOf(S.top)) * fw; p < n; p++) {
    const d = D[p];
    if (d < -wet) continue;
    if (d < 0) { const q = 1 + d / wet; px[p] = (((q * q * 72) | 0) << 24) | (40 << 16) | (84 << 8) | 122; continue; }
    const u = U[p], v = V[p];
    let di = (d * cs) | 0; if (di > 639) di = 639;
    let r = lr[di], g = lg[di], bl = lb[di], al = la[di];
    const n2 = tex[(((v - fl * 2) * 0.12) & 255) << 8 | ((u * 0.12 + 40) & 255)], cc = 1 - Math.abs(2 * n2 - 1);
    if (cc > 0.78) { const q = (cc - 0.78) * 90 * (d > 14 ? 1 : d / 14); r += q * 0.5; g += q; bl += q; }
    const fo = FO * (0.5 + tex[(((v - fl * 3) * 0.1) & 255) << 8 | 77]);
    if (d < fo) {
      const n1 = 0.6 * tex[(((v - fl * 3) * 0.3) & 255) << 8 | ((u * 0.3 + 11) & 255)] + 0.4 * tex[(((v - fl * 5) * 0.5 + 31) & 255) << 8 | ((u * 0.5 + 90) & 255)];
      const q = d / fo;
      let f = (1 - Math.abs(2 * n1 - 1) - (0.3 + 0.66 * Math.pow(q, 0.55))) * 5;
      if (d < 5) { const e = 1 - d * 0.07; if (e > f) f = e; }
      if (f > 0) { if (f > 1) f = 1; f *= 1 - q * 0.35; r += (255 - r) * f; g += (255 - g) * f; bl += (252 - bl) * f; al += (255 - al) * f; }
    }
    if (mk > 0.01 && d > 3) {
      const j = (p / fw) | 0, dy = (j + 0.5) * div - oy - my;
      if (dy < 170 && dy > -170) { const dx = (p - j * fw + 0.5) * div - ox - mx; if (dx < 170 && dx > -170) { const rr = Math.sqrt(dx * dx + dy * dy), w = rr < 10 ? 0 : Math.sin(rr / 8 - t * 6) * Math.exp(-rr / 70) * mk; if (w > 0.2) { const f = Math.min(0.75, (w - 0.2) * 1.8); r += (255 - r) * f; g += (255 - g) * f; bl += (255 - bl) * f; al += (255 - al) * f; } } }
    }
    px[p] = ((al > 255 ? 255 : al | 0) << 24) | ((bl > 255 ? 255 : bl | 0) << 16) | ((g > 255 ? 255 : g | 0) << 8) | (r > 255 ? 255 : r | 0);
  }
}
