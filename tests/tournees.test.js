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

test('chaque tournée compte aussi ses Standard et Différé', () => {
  const niveaux = Array.from({ length: 3 }, () => ({ m: 8 }));
  const [t] = tournees(niveaux, { meilleurs: { 1: 8, 2: 9, 3: 30 } });
  assert.deepEqual([t.express, t.standard, t.differe], [1, 1, 1]);
});

test('les autres modes se groupent sur leur propre progression', () => {
  const p = reussir(reussir(vide(), 1, 4, 'palettes'), 2, 9);
  const [a] = tournees(niveaux, p, 'palettes');
  assert.deepEqual([a.livres, a.express], [1, 1]);
});
