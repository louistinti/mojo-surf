import { test } from 'node:test';
import assert from 'node:assert/strict';
import { clipSources, canPlayMontage, bringForward, makeHold } from '../assets/js/hero.js';

test('chaîne simple : même source sur grand et petit écran', () => {
  assert.deepEqual(clipSources(['a.mp4'], false), ['a.mp4']);
  assert.deepEqual(clipSources(['a.mp4'], true), ['a.mp4']);
});

test('objet {src, small} : la version légère sur petit écran', () => {
  const clips = [{ src: 'a-720.mp4', small: 'a-360.mp4' }, { src: 'b-720.mp4' }];
  assert.deepEqual(clipSources(clips, true), ['a-360.mp4', 'b-720.mp4']);
  assert.deepEqual(clipSources(clips, false), ['a-720.mp4', 'b-720.mp4']);
});

test('pas de montage sans clip, en mouvement réduit ou en économie de données', () => {
  assert.equal(canPlayMontage({ count: 0, reducedMotion: false, saveData: false }), false);
  assert.equal(canPlayMontage({ count: 4, reducedMotion: true, saveData: false }), false);
  assert.equal(canPlayMontage({ count: 4, reducedMotion: false, saveData: true }), false);
  assert.equal(canPlayMontage({ count: 4, reducedMotion: false, saveData: false }), true);
});

test('fondu : le clip précédent reste plein sous le nouveau, la photo ne se voit jamais', () => {
  const clip = () => { const s = new Set(); return { classList: { contains: c => s.has(c), toggle: (c, on) => (on ? s.add(c) : s.delete(c)) }, s }; };
  const videos = [clip(), clip(), clip(), clip()];
  assert.equal(bringForward(videos, videos[0]), null);
  // Un tour complet et le retour au premier clip.
  for (const i of [1, 2, 3, 0]) {
    const before = videos[(i + 3) % 4];
    assert.equal(bringForward(videos, videos[i]), before);
    assert.deepEqual(videos.map(v => [...v.s].join()), videos.map(v => (v === videos[i] ? 'is-active' : v === before ? 'is-under' : '')));
  }
});

test('pause : le montage ne repart que lorsque plus rien ne le retient', () => {
  const calls = [];
  const hold = makeHold(on => calls.push(on));
  hold('visiteur', true);
  hold('hors-ecran', true);
  hold('hors-ecran', false);
  assert.deepEqual(calls, [true]);
  hold('visiteur', false);
  hold('visiteur', false);
  assert.deepEqual(calls, [true, false]);
});
