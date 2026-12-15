import { test } from 'node:test';
import assert from 'node:assert/strict';
import { shoreLayout, gapBulges, DEPTH } from '../assets/js/shore.js';
import { MAX_GAPS } from '../assets/js/shore-gl.js';

test('grand écran : le rivage se cale à gauche du sommaire, sans toucher la colonne de texte', () => {
  const l = shoreLayout({ W: 1440, laneRight: 1046, sideLeft: 1218, houle: 0.3 });
  assert.equal(l.framed, true);
  assert.equal(l.shore0, 1178);
  assert.ok(l.visible);
  assert.ok(l.A <= 26, `va-et-vient ${l.A} > 26 px`);
  assert.ok(l.shore0 - l.A - l.reach > 1046 + 20, 'la mer mord sur le texte');
});

test('très grand écran : la mer reste une bande étroite autour du sommaire', () => {
  const l = shoreLayout({ W: 2493, laneRight: 2111, sideLeft: 2271, houle: 0.3 });
  assert.equal(2493 - l.shore0, 262);
  assert.equal(l.shore0 - 2111, 120);
  assert.ok(l.shore0 - l.A - 2111 >= 90, 'la mer vient trop près du texte');
});

test('autour du sommaire : moins d\u2019écume et une eau plus vite profonde', () => {
  const l = shoreLayout({ W: 1845, laneRight: 1463, sideLeft: 1623, houle: 0.3 });
  assert.ok(l.foamNear < l.foam / 2);
  assert.ok(l.dkNear > l.dk);
});

test('sans sommaire à droite : la mer prend la place qui reste, au-delà de 60 % de la largeur', () => {
  const l = shoreLayout({ W: 1200, laneRight: 900, houle: 0.3 });
  assert.equal(l.framed, false);
  assert.equal(l.shore0, 1010);
  assert.ok(l.shore0 - l.A > 900 + 60);
});

test('écran étroit : pas de mer du tout', () => {
  assert.equal(shoreLayout({ W: 1024, laneRight: 992, houle: 0.3 }).visible, false);
  assert.equal(shoreLayout({ W: 375, laneRight: 347, houle: 2 }).visible, false);
});

test('la houle est bornée entre 0 et 2', () => {
  assert.deepEqual(shoreLayout({ W: 1600, laneRight: 900, houle: 9 }), shoreLayout({ W: 1600, laneRight: 900, houle: 2 }));
  assert.deepEqual(shoreLayout({ W: 1600, laneRight: 900, houle: -1 }), shoreLayout({ W: 1600, laneRight: 900, houle: 0 }));
});

test('entre les sections : une avancée par intervalle assez haut, seulement près de l\u2019écran', () => {
  const edges = [[900, 1040], [2000, 2040], [3000, 3140]];
  const all = gapBulges({ edges, reach: 40, full: true });
  assert.equal(all.length, 2, 'un intervalle de 40 px ne doit pas créer d\u2019avancée');
  assert.deepEqual(all.map(b => b.c), [970, 3070]);
  all.forEach(b => assert.ok(b.b > 0 && b.b <= 40));
  // Page qui défile : l'intervalle loin de l'écran ne bouge pas.
  const near = gapBulges({ edges, reach: 40, sy: 0, vh: 1800 });
  assert.deepEqual(near.map(b => b.c), [970]);
});

test('couleur : le large est exactement le bleu Mojo, atteint avant le texte du sommaire', () => {
  const deep = DEPTH.filter(([d]) => d >= 110);
  deep.forEach(([, r, g, b, a]) => assert.deepEqual([r, g, b, a], [0x3f, 0x62, 0xa8, 255]));
  // Le sommaire est à 40 px du rivage au repos ; l'eau y avance 4 fois plus vite en profondeur.
  const { dkNear } = shoreLayout({ W: 1845, laneRight: 1463, sideLeft: 1623 });
  assert.ok(deep[0][0] / dkNear <= 30);
});

test('la carte graphique a assez de place pour toutes les avancées de la page', () => {
  assert.ok(MAX_GAPS >= 6);
});
