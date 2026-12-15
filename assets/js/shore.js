// Rivage animé : la mer occupe la droite de la page, sous l'ouverture.
// Le bord avance et recule avec le défilement, s'avance entre les sections et s'écarte du curseur.
// Dessin par la carte graphique (shore-gl.js) ; sans WebGL, rendu 2D à résolution réduite.
import { makeGpu } from './shore-gl.js';

/** Où passe le rivage et avec quelle force, selon la largeur et la place du sommaire. */
export function shoreLayout({ W, laneRight, sideLeft = null, houle = 0.3, vel = 0 }) {
  const h = Math.max(0, Math.min(2, houle));
  // Sommaire dans l'eau (grands écrans) : le rivage se cale à 40 px à gauche du menu.
  const framed = sideLeft != null && sideLeft > laneRight;
  const shore0 = framed ? Math.max(laneRight + 60, sideLeft - 40) : Math.max(laneRight + 110, W * 0.6);
  const free = Math.max(0, shore0 - laneRight - 70);
  const room = framed ? Math.min(26, free) : free;
  return {
    framed,
    shore0,
    visible: shore0 < W - 8,
    // Vitesse à laquelle l'eau s'assombrit : plus vite près du sommaire, pour que le texte blanc se lise.
    dk: framed ? 1.7 : 1.2,
    dkNear: framed ? 4 : 1.2,
    // Recul de l'eau devant le curseur : court quand le sommaire est dedans, pour ne pas le laisser à sec.
    push: framed ? 14 : 70,
    A: Math.min((20 + 55 * h) * (0.8 + Math.min(0.6, vel / 30)), room),
    hs: framed ? Math.min(0.4 + 0.3 * h, 0.5) : 0.4 + 0.3 * h,
    foam: framed ? 52 + 24 * h : 80 + 35 * h,
    foamNear: framed ? 20 + 8 * h : 80 + 35 * h,
    reach: Math.min(28 + 18 * h, Math.max(0, shore0 - laneRight - 60)),
  };
}

/** Entre deux blocs, la mer s'avance vers le texte : une bosse par intervalle assez haut. */
export function gapBulges({ edges, reach, t = 0, sy = 0, vh = 900, full = false }) {
  const out = [];
  edges.forEach(([a, b], i) => {
    const hgt = b - a;
    if (hgt < 80) return;
    const c = (a + b) / 2;
    let k;
    if (full) k = 0.62 + 0.22 * Math.sin(t * 0.6 + i * 1.7);
    else { const u = (c - sy - vh * 0.55) / (vh * 0.34); k = Math.exp(-u * u) * (0.85 + 0.15 * Math.sin(t * 0.8 + i)); }
    if (k > 0.01) out.push({ c, s: hgt / 2.6, b: reach * k });
  });
  return out;
}

// Couleur de l'eau selon la distance au bord : [distance, r, g, b, alpha].
// Le large est le bleu Mojo, #3f62a8 ; près du bord, le bleu clair du logo, #5880c0.
export const DEPTH = [[0, 190, 214, 238, 128], [12, 146, 180, 226, 175], [32, 112, 150, 212, 215], [60, 88, 128, 192, 245], [110, 63, 98, 168, 255], [640, 63, 98, 168, 255]];

function makeTables() {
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
  const lr = new Uint8Array(640), lg = new Uint8Array(640), lb = new Uint8Array(640), la = new Uint8Array(640);
  for (let d = 0, k = 0; d < 640; d++) {
    while (k < DEPTH.length - 2 && d >= DEPTH[k + 1][0]) k++;
    const a = DEPTH[k], b = DEPTH[k + 1], u = (d - a[0]) / (b[0] - a[0]);
    lr[d] = a[1] + (b[1] - a[1]) * u; lg[d] = a[2] + (b[2] - a[2]) * u; lb[d] = a[3] + (b[3] - a[3]) * u; la[d] = a[4] + (b[4] - a[4]) * u;
  }
  return { tex, lr, lg, lb, la };
}

function base(S, y) {
  const s = 0.5 - 0.5 * Math.cos(S.phi - y / 420), t = S.t;
  return S.shore0 - S.A * s + S.hs * (14 * Math.sin(y / 95 + t * 0.7) + 8 * Math.sin(y / 41 - t * 1.1) + 4 * Math.sin(y / 17 + t * 1.9));
}

function shoreX(S, y) {
  let x = base(S, y);
  for (const g of S.gaps) { const q = (y - g.c) / g.s, q2 = q * q; if (q2 < 9) x -= g.b * Math.exp(-q2 * q2); }
  if (S.mk > 0.01) { const dy = y - S.my, e = Math.exp(-dy * dy / 12800); if (e > 0.01) { const dx = x - S.mx; x += Math.min(S.push, S.mk * 70 * e * Math.tanh(dx / 60) * Math.exp(-dx * dx / 135200)); } }
  return x;
}

// Lecture lissée de la texture : sans elle, les reflets dessinent des carrés.
function smooth(tex, x, y) {
  const x0 = Math.floor(x), y0 = Math.floor(y), u = x - x0, v = y - y0;
  const a = (y0 & 255) << 8, b = ((y0 + 1) & 255) << 8, i = x0 & 255, j = (x0 + 1) & 255;
  const p = tex[a | i] + (tex[a | j] - tex[a | i]) * u, q = tex[b | i] + (tex[b | j] - tex[b | i]) * u;
  return p + (q - p) * v;
}

function paint(S, px, fw, fh, div, ox, oy) {
  px.fill(0);
  const { tex, lr, lg, lb, la, t, foamNear: FO, mk, mx, my } = S, wet = 46;
  for (let j = 0; j < fh; j++) {
    const y = (j + 0.5) * div - oy;
    if (y < S.top || y > S.H + 4) continue;
    const xs = shoreX(S, y), xb = base(S, y);
    const fo = FO * (0.55 + 0.9 * tex[((y * 0.13 + t * 1.5) & 255) << 8 | 77]);
    const sl = (shoreX(S, y + 3) - shoreX(S, y - 3)) / 6;
    const inv = 1 / Math.sqrt(1 + sl * sl);
    let i0 = Math.floor((xs - wet / inv + ox) / div);
    if (i0 < 0) i0 = 0;
    const row = j * fw, v1 = ((y * 0.3 + t * 3) & 255) << 8, v2 = ((y * 0.55 + 31) & 255) << 8;
    const ring = mk > 0.01 && Math.abs(y - my) < 170;
    for (let i = i0; i < fw; i++) {
      const x = (i + 0.5) * div - ox, d = (x - xs) * inv;
      // Bord adouci : part d'eau dans le pixel que le rivage traverse.
      const cov = d / div + 0.5;
      if (cov <= 0) { const k = 1 + d / wet; if (k > 0) px[row + i] = (((k * k * 72) | 0) << 24) | (40 << 16) | (84 << 8) | 122; continue; }
      const cap = 30 + (x > xb ? x - xb : 0), d0 = Math.max(0, x > xb ? x - xs : d), dd = d0 < cap ? d0 : cap;
      const dz = dd * S.dkNear, di = dz >= 639 ? 639 : (dz | 0);
      let r = lr[di], g = lg[di], b = lb[di], a = la[di];
      const n2 = smooth(tex, x * 0.12 + t * 3, y * 0.12 - t * 2), c = 1 - Math.abs(2 * n2 - 1);
      if (c > 0.8) { const k = (c - 0.8) * 70 * (dd > 60 ? 1 : dd / 60); r += k * 0.5; g += k; b += k; }
      // Écume.
      const df = Math.max(0, x > xb && x - xb > d ? x - xb : d);
      if (df < fo) {
        const n1 = 0.6 * tex[v1 | (((x - xs) * 0.3 + t * 1.5) & 255)] + 0.4 * tex[v2 | ((x * 0.55 - t * 4) & 255)];
        const q = df / fo;
        let f = (1 - Math.abs(2 * n1 - 1) - (0.3 + 0.66 * Math.pow(q, 0.55))) * 5;
        if (d < 7) { const e = 1 - d * 0.05; if (e > f) f = e; }
        if (f > 0) { if (f > 1) f = 1; f *= 1 - q * 0.35; r += (255 - r) * f; g += (255 - g) * f; b += (252 - b) * f; a += (255 - a) * f; }
      }
      // Ronds dans l'eau autour du curseur.
      if (ring && d > 4) {
        const dx = x - mx;
        if (dx < 170 && dx > -170) {
          const dy = y - my, rr = Math.sqrt(dx * dx + dy * dy);
          const w = rr < 10 ? 0 : Math.sin(rr / 8 - t * 6) * Math.exp(-rr / 70) * mk;
          if (w > 0.2) { const f = Math.min(0.75, (w - 0.2) * 1.8); r += (255 - r) * f; g += (255 - g) * f; b += (255 - b) * f; a += (255 - a) * f; }
        }
      }
      if (cov < 1) a *= cov;
      px[row + i] = ((a > 255 ? 255 : a | 0) << 24) | ((b > 255 ? 255 : b | 0) << 16) | ((g > 255 ? 255 : g | 0) << 8) | (r > 255 ? 255 : r | 0);
    }
  }
}

/**
 * Lance le rivage. root : bloc de la page ; canvas : toile fixe ; hero : ouverture ;
 * blocks : sections et pied de page dans l'ordre ; lane : colonne de texte ; side : sommaire.
 */
export function startShore({ root, canvas, hero, blocks, lane, side, houle = 0.3 }) {
  if (!root || !canvas || !hero || !lane || !blocks.length) return;
  const S = makeTables();
  let draw = makeGpu(canvas, S), ctx = null;
  if (!draw) {
    // Une toile déjà ouverte en WebGL ne peut plus passer en 2D : on repart d'une neuve.
    const fresh = canvas.cloneNode();
    canvas.replaceWith(fresh);
    canvas = fresh;
    ctx = canvas.getContext('2d');
    if (!ctx) return;
  }
  // Le sommaire passe en texte clair dans l'eau seulement si la mer est bien dessinée.
  root.classList.add('has-shore');
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  const m = { x: 0, y: 0, tx: 0, ty: 0, on: false, k: 0 };
  let img = null, px = null, q = 1, cost = 0, lastSy = null, vel = 0, lastKey = '', last = 0, pace = 16;

  // Le navigateur peut reprendre la carte graphique (veille, onglets nombreux) : on redessine au retour.
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); draw = null; });
  canvas.addEventListener('webglcontextrestored', () => { draw = makeGpu(canvas, S); lastKey = ''; });

  // Seule une vraie souris fait réagir l'eau : au doigt, le rond resterait figé là où on a touché.
  window.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse') return;
    m.tx = e.clientX; m.ty = e.clientY;
    if (!m.on) { m.x = e.clientX; m.y = e.clientY; }
    m.on = true;
  }, { passive: true });
  const off = () => { m.on = false; };
  document.documentElement.addEventListener('pointerleave', off);
  window.addEventListener('blur', off);

  const rel = (el, rr) => { const r = el.getBoundingClientRect(); return { top: r.top - rr.top, bottom: r.bottom - rr.top, left: r.left - rr.left, right: r.right - rr.left }; };

  // Largeur réelle du texte du sommaire, plus étroit que sa colonne.
  const links = side ? [...side.querySelectorAll('a')] : [];
  const menuWidth = () => links.reduce((w, a) => Math.max(w, a.offsetWidth), 0);

  function frame(now) {
    requestAnimationFrame(frame);
    if (!draw && !ctx) return;
    const cr = canvas.getBoundingClientRect(), rr = root.getBoundingClientRect();
    const cw = cr.width, ch = cr.height;
    if (cw < 2 || ch < 2) return;
    const still = reduce.matches;
    const W = rr.width, H = rr.height, vh = window.innerHeight || ch;
    const sy = -rr.top;
    if (lastSy == null) lastSy = sy;
    vel += (Math.abs(sy - lastSy) - vel) * 0.1;
    lastSy = sy;

    const l = rel(lane, rr), h = rel(hero, rr);
    const sideBox = side && side.offsetParent ? rel(side, rr) : null;
    const lay = shoreLayout({ W, laneRight: l.right, sideLeft: sideBox ? sideBox.left : null, houle, vel });

    // Pas de mer visible (écran étroit) : toile vide, rien à calculer.
    if (!lay.visible) { if (lastKey !== 'empty') { canvas.width = canvas.height = 1; img = null; lastKey = 'empty'; } return; }
    // Sans animation, on ne redessine que si la page a bougé.
    const dpr = window.devicePixelRatio || 1;
    const key = `${Math.round(sy)}|${W}|${H}|${cw}|${ch}|${dpr}`;
    if (still && key === lastKey) return;
    lastKey = key;

    let fw, fh;
    if (draw) {
      // Pleine résolution de l'écran, jusqu'à 2x. Si l'animation saccade, on descend, jamais sous 1x.
      const dt = now - last; last = now;
      if (!still && dt > 0 && dt < 100) pace += (dt - pace) * 0.03;
      if (pace > 28) { q *= 0.85; pace = 16; }
      const scale = Math.max(1, Math.min(dpr, 2) * q);
      fw = Math.round(cw * scale); fh = Math.round(ch * scale);
    } else {
      // Seule la partie mer est calculée, c'est elle qui compte.
      const sea = Math.min(cw, W - lay.shore0 + 80);
      const div = Math.max(2, Math.sqrt(sea * ch / 110000)) * q;
      fw = Math.max(2, Math.round(cw / div)); fh = Math.max(2, Math.round(ch / div));
    }
    if (canvas.width !== fw || canvas.height !== fh) { canvas.width = fw; canvas.height = fh; img = null; }
    if (ctx && !img) { img = ctx.createImageData(fw, fh); px = new Uint32Array(img.data.buffer); }

    m.x += (m.tx - m.x) * 0.18; m.y += (m.ty - m.y) * 0.18;
    m.k += ((m.on && !still ? 1 : 0) - m.k) * 0.08;
    S.t = still ? 0 : now / 1000;
    S.phi = S.t * 0.55 + sy / 200;
    S.W = W; S.H = H; S.top = h.bottom;
    Object.assign(S, lay);
    S.box = lay.framed ? [sideBox.left, sideBox.top, sideBox.left + menuWidth(), sideBox.bottom] : null;
    S.mx = m.x - rr.left; S.my = m.y - rr.top; S.mk = m.k;
    const boxes = [h, ...blocks.map(b => rel(b, rr))];
    const edges = boxes.slice(1).map((b, i) => [boxes[i].bottom, b.top]);
    S.gaps = gapBulges({ edges, reach: lay.reach, t: S.t, sy, vh, full: H - vh < 200 });

    if (draw) { draw(S, fw / cw, rr.left - cr.left, rr.top - cr.top); return; }

    const t0 = performance.now();
    paint(S, px, fw, fh, cw / fw, rr.left - cr.left, rr.top - cr.top);
    ctx.putImageData(img, 0, 0);
    // Si la machine peine, on calcule moins de pixels.
    cost += (performance.now() - t0 - cost) * 0.1;
    if (cost > 13 && q < 2) q *= 1.15;
  }
  requestAnimationFrame(frame);
}
