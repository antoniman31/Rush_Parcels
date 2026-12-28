import test from 'node:test';
import assert from 'node:assert/strict';
import { statistiques } from '../js/stats.js';
import { vide } from '../js/progression.js';

const niveaux = [{ m: 4 }, { m: 4 }, { m: 4 }];
const colis = Array.from({ length: 7 }, () => [{ m: 5 }]);
const lots = { niveaux, palettes: niveaux, colis };

test('totaux, tampons et livraisons par mode, colis du jour compris', () => {
  const p = { ...vide(), meilleurs: { 1: 4, 2: 6 }, palettes: { 1: 9 }, jour: { '2027-01-01': 5, '2027-01-02': 5 }, utilises: 2, series: { 'tournees-1': 102000 } };
  const s = statistiques(p, lots, '2027-01-02');
  assert.deepEqual([s.livres, s.niveaux, s.total, s.express, s.standard, s.differe], [5, 3, 6, 3, 1, 1]);
  assert.deepEqual([s.serie, s.record, s.indices, s.series], [2, 2, 2, 1]);
  assert.deepEqual(s.modes.map((m) => [m.nom, m.livres, m.express, m.total]),
    [['Tournées', 2, 1, 3], ['Palettes', 1, 0, 3], ['Caisse fragile', 0, 0, 0], ['Double livraison', 0, 0, 0], ['Colis du jour', 2, 2, null]]);
});

test('le prochain déblocage est le seuil le plus proche, puis plus rien', () => {
  assert.deepEqual(statistiques(vide(), lots, '2027-01-02').prochain, { titre: 'Thèmes', nom: 'Chambre froide', seuil: 5 });
  const tout = { ...vide(), meilleurs: Object.fromEntries(Array.from({ length: 200 }, (_, i) => [i + 1, 1])) };
  assert.equal(statistiques(tout, { ...lots, niveaux: Array.from({ length: 200 }, () => ({ m: 1 })) }, '2027-01-02').prochain, null);
});
