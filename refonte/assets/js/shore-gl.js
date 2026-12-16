// Dessin de la mer par la carte graphique, à la résolution de l'écran.
// Rendu observé sur des vidéos de plage vues du ciel : festons, liseré, dentelle d'écume, sable mouillé, rides.
// Si WebGL manque, paint() dans shore.js prend le relais avec un rendu plus simple.

export const MAX_GAPS = 8;

const VERT = 'attribute vec2 p; void main() { gl_Position = vec4(p, 0., 1.); }';

const FRAG = `
precision highp float;
uniform sampler2D uRamp;
uniform vec2 uRes, uOff, uMouse;
uniform float uScale, uT, uPhi, uShore, uA, uHs, uFoam, uFoamNear, uDk, uDkNear, uTop, uH, uMk, uPush;
uniform vec3 uGap[${MAX_GAPS}];
uniform vec4 uBox;

const float PI = 3.14159265;

float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec2 hash2(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }
float noise(vec2 p) {
  vec2 i = floor(p), f = p - i;
  f = f * f * f * (f * (f * 6. - 15.) + 10.);
  return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + 1.), f.x), f.y);
}

// Mailles d'écume : 1 sur les fils entre les bulles, 0 au milieu d'une bulle.
float lace(vec2 p) {
  vec2 i = floor(p), f = p - i;
  float a = 8., b = 8.;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 g = vec2(float(x), float(y));
    vec2 r = g + .15 + .7 * hash2(i + g) - f;
    float d = dot(r, r);
    if (d < a) { b = a; a = d; } else if (d < b) b = d;
  }
  return 1. - clamp(sqrt(b) - sqrt(a), 0., 1.);
}

// Cycle de la vague : monte vite, redescend lentement.
float cycle(float y) { float p = uPhi - y / 420.; return p - .5 * cos(p); }

// Avancées entre les sections.
float gaps(float y) {
  float b = 0.;
  for (int i = 0; i < ${MAX_GAPS}; i++) {
    if (uGap[i].z <= 0.) continue;
    float q = (y - uGap[i].x) / uGap[i].y, q2 = min(q * q, 9.);
    b += uGap[i].z * exp(-q2 * q2);
  }
  return b;
}

float calm(float y) { return uShore - uA * (.5 - .5 * cos(cycle(y))); }

// Bord de l'eau : festons arrondis vers le sable, pointes vers le large.
float shoreX(float y) {
  float n = noise(vec2(y / 130., uT * .09)), m = noise(vec2(y / 47. + 40., uT * .15));
  float x = calm(y) - uHs * (34. * (abs(sin(y / 74. + 3.2 * n)) - .64) + 11. * (abs(sin(y / 23. + 3. * m)) - .64) + 16. * (n - .5));
  x -= gaps(y);
  if (uMk > .01) {
    float dy = y - uMouse.y, dx = x - uMouse.x, u = clamp(dx / 60., -4., 4.);
    float th = (exp(u) - exp(-u)) / (exp(u) + exp(-u));
    x += min(uPush, uMk * 70. * exp(-dy * dy / 12800.) * th * exp(-dx * dx / 135200.));
  }
  return x;
}

// Rides de surface, allongées le long du rivage, qui viennent vers le sable.
float swell(vec2 p) {
  float w = noise(vec2(p.x / 70. + uT * .06, p.y / 110.));
  return .62 * noise(vec2((p.x + uT * 11.) / 17. + 3.4 * w, p.y / 58. + p.x / 190.))
    + .28 * noise(vec2((p.x + uT * 7.) / 7.5 + 2. * w, p.y / 24. - p.x / 90. + 50.))
    + .10 * noise(vec2((p.x + uT * 5.) / 3.2, p.y / 9. + p.x / 14. + 90.));
}

// Écume : pleine quand elle est dense, en dentelle quand elle se défait.
float foamAt(vec2 p, float dense) {
  if (dense <= .01) return 0.;
  vec2 w = vec2(noise(p / 19.), noise(p / 19. + 60.)) * 1.1;
  float big = lace(p / vec2(15., 10.) + w), fine = lace(p / vec2(6., 4.4) + w * 1.6 + 30.);
  float net = .62 * big + .38 * fine;
  return smoothstep(1.02 - dense, 1.22 - dense * .86, net);
}

void main() {
  vec2 p = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y) / uScale - uOff;
  float x = p.x, y = p.y;
  gl_FragColor = vec4(0.);
  if (y < uTop || y > uH + 4.) return;

  float xs = shoreX(y), xb = calm(y);
  float sl = (shoreX(y + 2.) - shoreX(y - 2.)) / 4.;
  float d = (x - xs) / sqrt(1. + sl * sl);
  float cov = clamp(d * uScale + .5, 0., 1.);
  float turn = (cycle(y) - PI) / (2. * PI), age = fract(turn);

  // Sable mouillé jusqu'où la vague est montée ; il sèche avant la suivante.
  vec4 sand = vec4(0.);
  if (cov < 1.) {
    float reach = uShore - uA - gaps(y) + 4. - 26. * noise(vec2(y / 58., floor(turn) * 5.));
    float damp = noise(p / 11.) * .6 + noise(p / 3.) * .4;
    float wet = smoothstep(reach - 16., reach + 22., x + 14. * (damp - .5)) * mix(.26, .09, age);
    float k = clamp(1. + d / 30., 0., 1.);
    wet += k * k * (.36 - wet);
    sand = vec4(mix(vec3(.40, .29, .17), vec3(.36, .34, .36), k * .6), wet);
    sand.rgb *= sand.a;
    if (cov <= 0.) { gl_FragColor = sand; return; }
  }

  // Autour du sommaire, l'eau se calme pour laisser lire le texte.
  float near = 0.;
  if (uBox.z > uBox.x) {
    vec2 q = max(max(uBox.xy - p, p - uBox.zw), 0.);
    near = 1. - smoothstep(14., 110., length(q * vec2(1., .8)));
  }

  float over = max(x - xb, 0.);
  float dd = min(max(x > xb ? x - xs : d, 0.), 34. + over);
  float off = mix(max(d, 0.), over, smoothstep(10., 70., d));
  vec4 c = texture2D(uRamp, vec2((min(dd * mix(uDk, uDkNear, near), 639.) + .5) / 640., .5));

  // Relief : les pentes tournées vers la lumière s'éclaircissent, les autres foncent.
  float e = 1.5, slope = swell(p + vec2(e, e * .5)) - swell(p - vec2(e, e * .5));
  if (uMk > .01) {
    float r = distance(p, uMouse);
    slope += .16 * sin(r / 7. - uT * 5.) * exp(-r / 65.) * smoothstep(4., 18., r) * uMk * (1. - .6 * near);
  }
  float body = smoothstep(4., 46., dd);
  float shade = slope * mix(1.15, .5, near) + (noise(p / vec2(90., 150.) + uT * .03) - .5) * .12;
  c.rgb *= 1. + clamp(shade, -.3, mix(.34, .12, near)) * body;
  float glint = smoothstep(.2, .34, slope) * noise(p / 5. + uT * .7) * (1. - near) * body;
  c.rgb = mix(c.rgb, vec3(.80, .88, 1.), glint * .5);

  // Filets de lumière sur le fond, là où l'eau est mince.
  float thin = smoothstep(2., 14., dd) * (1. - smoothstep(20., 62., dd)) * (1. - near);
  if (thin > .01) {
    float l = lace(p / vec2(24., 30.) + vec2(uT * .12, noise(p / 40. + uT * .1) * 1.4));
    c.rgb += thin * .16 * smoothstep(.86, 1., l);
  }

  // Écume du bord : un liseré net, puis une nappe étirée vers le large.
  float fo = mix(uFoam, uFoamNear, near) * (.55 + .9 * noise(vec2(y / 52., uT * .12 + 7.)));
  float q = clamp(d / fo, 0., 1.);
  float fade = mix(1., .62, smoothstep(0., .5, age) * (1. - smoothstep(.55, .8, age)));
  float f = foamAt(vec2(d * .8 - uT * 1.2, y), (1. - pow(q, .8)) * .92 * fade);
  float bead = 1.6 + 2.6 * noise(vec2(y / 9., uT * .4));
  f = max(f, 1. - smoothstep(bead, bead + 2.2, d));

  // Une crête arrive du large, se brise par endroits et rejoint le bord.
  float go = fract(turn + .5), id = floor(turn + .5);
  float at = 175. * (1. - go) + 26. * (noise(vec2(y / 60., id * 7.)) - .5);
  float crest = off - at;
  if (near < .99 && crest > -16. && crest < 44.) {
    float part = smoothstep(.40, .72, noise(vec2(y / 95., id * 3. + 11.)) * .84 + noise(vec2(y / 13., id + uT * .2)) * .16) * smoothstep(0., .28, go) * (1. - near);
    c.rgb *= 1. - .16 * part * smoothstep(-16., -1., crest) * step(crest, 0.);
    float dens = sqrt(part) * smoothstep(-2., 3., crest) * (1. - clamp(crest / (6. + 36. * part), 0., 1.));
    f = max(f, foamAt(vec2(crest * .8, y) + id * 31., dens * .86));
  }

  // Voile blanc sous la dentelle, et un peu de matière dans le blanc.
  f = max(f, (1. - q) * (1. - q) * .34 * fade);
  float grain = .9 + .1 * noise(p / 2.6 + uT * .3);
  c = mix(c, vec4(mix(vec3(.80, .87, .97), vec3(1.), f * f) * grain, 1.), f * .96);
  vec4 water = vec4(c.rgb * c.a, c.a) * cov;
  gl_FragColor = water + sand * (1. - water.a);
}`;

/** Prépare le dessin WebGL. Renvoie une fonction draw(), ou null si la machine ne suit pas. */
export function makeGpu(canvas, { lr, lg, lb, la }) {
  const gl = canvas.getContext('webgl', { alpha: true, antialias: false, powerPreference: 'low-power' });
  if (!gl) return null;
  const shader = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
  const prog = gl.createProgram();
  gl.attachShader(prog, shader(gl.VERTEX_SHADER, VERT));
  gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, FRAG));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
  gl.useProgram(prog);

  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'p');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

  const texture = (unit, w, h, format, data, wrap) => {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, format, w, h, 0, format, gl.UNSIGNED_BYTE, data);
    [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER].forEach(f => gl.texParameteri(gl.TEXTURE_2D, f, gl.LINEAR));
    [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T].forEach(f => gl.texParameteri(gl.TEXTURE_2D, f, wrap));
  };
  const ramp = new Uint8Array(640 * 4);
  for (let i = 0; i < 640; i++) ramp.set([lr[i], lg[i], lb[i], la[i]], i * 4);
  texture(0, 640, 1, gl.RGBA, ramp, gl.CLAMP_TO_EDGE);

  const u = name => gl.getUniformLocation(prog, name);
  gl.uniform1i(u('uRamp'), 0);
  const at = Object.fromEntries(['uRes', 'uOff', 'uMouse', 'uScale', 'uT', 'uPhi', 'uShore', 'uA', 'uHs', 'uFoam', 'uFoamNear', 'uDk', 'uDkNear', 'uBox', 'uTop', 'uH', 'uMk', 'uPush', 'uGap'].map(n => [n, u(n)]));
  const gaps = new Float32Array(MAX_GAPS * 3);

  return function draw(S, scale, ox, oy) {
    const { width: w, height: h } = canvas;
    gl.viewport(0, 0, w, h);
    gl.disable(gl.SCISSOR_TEST);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    // Rien à calculer à gauche du point le plus avancé de la mer.
    const x0 = Math.max(0, Math.floor((S.shore0 - S.A - S.reach - 150 + ox) * scale));
    if (x0 >= w) return;
    gl.enable(gl.SCISSOR_TEST);
    gl.scissor(x0, 0, w - x0, h);

    gaps.fill(0);
    S.gaps.slice(0, MAX_GAPS).forEach((g, i) => gaps.set([g.c, g.s, g.b], i * 3));
    gl.uniform3fv(at.uGap, gaps);
    gl.uniform2f(at.uRes, w, h);
    gl.uniform2f(at.uOff, ox, oy);
    gl.uniform2f(at.uMouse, S.mx, S.my);
    gl.uniform4f(at.uBox, ...(S.box || [0, 0, 0, 0]));
    const set = { uScale: scale, uT: S.t, uPhi: S.phi, uShore: S.shore0, uA: S.A, uHs: S.hs, uFoam: S.foam, uFoamNear: S.foamNear, uDk: S.dk, uDkNear: S.dkNear, uTop: S.top, uH: S.H, uMk: S.mk, uPush: S.push };
    for (const n in set) gl.uniform1f(at[n], set[n]);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
}
