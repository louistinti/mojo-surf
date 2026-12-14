import { test } from 'node:test';
import assert from 'node:assert/strict';
import { riverPath, sAtY, MAX_TURNS } from '../assets/js/wave.js';

const sections = [{ top: 1020, bottom: 1600 }, { top: 1920, bottom: 2500 }, { top: 2820, bottom: 3400 }, { top: 3720, bottom: 4200 }];
const base = { W: 1440, H: 4800, top: 880, sections, margin: 200, houle: 2 };

test('une traversée entre chaque section, couloirs en alternance droite puis gauche', () => {
  const p = riverPath(base);
  assert.equal(p.turns.length, 3);
  assert.equal(p.lanes.length, 4);
  assert.deepEqual(p.lanes.map(l => l.x > base.W / 2), [true, false, true, false]);
  assert.deepEqual(p.turns.map(t => t.dir), [1, -1, 1]);
});

test('le courant tient dans la marge et chaque traversée dans son intervalle', () => {
  const p = riverPath(base);
  assert.ok(p.T <= base.margin * 0.3 + 12);
  assert.ok(base.W - p.laneR + p.T <= base.margin, 'le courant ne mord pas sur le texte');
  p.turns.forEach((t, i) => {
    assert.ok(t.yA >= sections[i].bottom, `traversée ${i} sous la section`);
    assert.ok(t.yA + 2 * t.r <= sections[i + 1].top, `traversée ${i} avant la section suivante`);
  });
});

test('abscisse curviligne continue et croissante du haut au bas de la page', () => {
  const p = riverPath(base);
  let prev = -1;
  for (let y = base.top; y <= base.H; y += 7) {
    const s = sAtY(p, y);
    assert.ok(s >= prev - 1e-6, `recul à y=${y}`);
    prev = s;
  }
  assert.ok(Math.abs(sAtY(p, base.H) - p.total) < 1e-6);
});

test(`au plus ${MAX_TURNS} traversées, même avec beaucoup de sections`, () => {
  const many = Array.from({ length: 9 }, (_, i) => ({ top: 1000 + i * 600, bottom: 1300 + i * 600 }));
  assert.equal(riverPath({ ...base, H: 7000, sections: many }).turns.length, MAX_TURNS);
});

test('sur mobile, le courant reste collé au bord pour ne pas passer sous le texte', () => {
  const p = riverPath({ ...base, W: 375, margin: 28 });
  const inner = Math.min(...p.lanes.map(l => (l.x > 187 ? 375 - l.x : l.x)));
  assert.ok(inner <= 6, `axe du courant à ${inner}px du bord`);
  assert.ok(375 - p.laneR + p.T <= 28, 'le corps du courant reste dans la marge de 28px');
});
