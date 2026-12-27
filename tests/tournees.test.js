import test from 'node:test';
import assert from 'node:assert/strict';
import { tournees } from '../js/tournees.js';
import { vide, reussir } from '../js/progression.js';

const niveaux = Array.from({ length: 100 }, () => ({ m: 4 }));

test('cinq tournées de vingt niveaux', () => {
  const t = tournees(niveaux, vide());
  assert.equal(t.length, 5);
  assert.deepEqual([t[0].debut, t[0].fin, t[4].debut, t[4].fin], [1, 20, 81, 100]);
});

test('chaque tournée compte ses livraisons et ses Express', () => {
  const p = reussir(reussir(reussir(vide(), 1, 4), 2, 9), 21, 4);
  const [a, b] = tournees(niveaux, p);
  assert.deepEqual([a.livres, a.express], [2, 1]);
  assert.deepEqual([b.livres, b.express], [1, 1]);
});
