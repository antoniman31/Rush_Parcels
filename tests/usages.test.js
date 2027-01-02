import { test } from 'node:test';
import assert from 'node:assert/strict';
import { noterUsage } from '../js/indice.js';
import { vide, lire, ecrire, fusionner } from '../js/progression.js';

test('indices du record : un meilleur essai les remplace, un moins bon non, à égalité le moins aidé', () => {
  const p = noterUsage(vide(), 'jeu/1', undefined, 5, [1, 0]);
  assert.deepEqual(p.usages['jeu/1'], [1, 0]);
  assert.equal(noterUsage(p, 'jeu/1', 5, 6, [0, 0]), p);
  assert.deepEqual(noterUsage(p, 'jeu/1', 5, 4, [0, 2]).usages['jeu/1'], [0, 2]);
  assert.deepEqual(noterUsage(p, 'jeu/1', 5, 5, [0, 0]).usages['jeu/1'], [0, 0]);
  assert.equal(noterUsage(p, 'jeu/1', 5, 5, [2, 0]), p);
});

test('indices du record : gardés par la sauvegarde, et l’import suit le meilleur score', () => {
  const ici = { ...vide(), meilleurs: { 1: 5, 2: 9 }, usages: { 'jeu/1': [1, 0], 'jeu/2': [1, 0] } };
  assert.deepEqual(lire(ecrire(ici)).usages, ici.usages);
  // Le niveau 2 est meilleur dans le fichier, qui ne sait pas quels indices ont servi : on ne garde pas ceux d'un score dépassé.
  const fichier = { ...vide(), meilleurs: { 1: 7, 2: 6 }, usages: { 'jeu/1': [0, 0] } };
  assert.deepEqual(fusionner(ici, fichier).usages, { 'jeu/1': [1, 0] });
  assert.throws(() => lire(ecrire({ ...ici, usages: { 'jeu/1': [1] } })));
});
