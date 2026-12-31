import { test } from 'node:test';
import assert from 'node:assert/strict';
import { syncSvgMotion, watchReducedMotion } from '../assets/js/motion.js';

const fakeSvg = () => {
  const s = { paused: false, time: null };
  s.pauseAnimations = () => { s.paused = true; };
  s.unpauseAnimations = () => { s.paused = false; };
  s.setCurrentTime = t => { s.time = t; };
  return s;
};

test('mouvement réduit : les houles sont figées sur leur forme de départ', () => {
  const svgs = [fakeSvg(), fakeSvg()];
  syncSvgMotion(svgs, true);
  assert.ok(svgs.every(s => s.paused && s.time === 0));
});

test('sans préférence, les houles ondulent', () => {
  const svgs = [fakeSvg()];
  svgs[0].paused = true;
  syncSvgMotion(svgs, false);
  assert.equal(svgs[0].paused, false);
});

test('la préférence est suivie quand le visiteur la change', () => {
  const svg = fakeSvg();
  let listener = null;
  const mq = { matches: false, addEventListener: (type, fn) => { if (type === 'change') listener = fn; } };
  watchReducedMotion([svg], mq);
  assert.equal(svg.paused, false);
  mq.matches = true;
  listener();
  assert.equal(svg.paused, true);
});

test('un élément sans API d’animation SVG est ignoré sans erreur', () => {
  assert.doesNotThrow(() => syncSvgMotion([{}], true));
});

test('pause du visiteur : figé sur place, et la reprise respecte les animations réduites', () => {
  const svg = fakeSvg();
  const mq = { matches: false, addEventListener: () => {} };
  const motion = watchReducedMotion([svg], mq);
  motion.pause(true);
  assert.equal(svg.paused, true);
  assert.equal(svg.time, null, 'pas de saut à la forme de départ');
  motion.pause(false);
  assert.equal(svg.paused, false);
  mq.matches = true;
  motion.pause(false);
  assert.equal(svg.paused, true);
});
