import test from 'node:test';
import assert from 'node:assert/strict';
import { statistiques } from '../js/stats.js';
import { vide } from '../js/progression.js';

const niveaux = [{ m: 4 }, { m: 4 }, { m: 4 }];
const colis = Array.from({ length: 7 }, () => [{ m: 5 }]);

test('totaux, tampons et express par mode', () => {
  const p = { ...vide(), meilleurs: { 1: 4, 2: 6 }, palettes: { 1: 9 }, jour: { '2027-01-01': 5, '2027-01-02': 5 }, utilises: 2 };
  assert.deepEqual(statistiques(p, { niveaux, palettes: niveaux, colis }, '2027-01-02'), {
    livres: 5, express: 3, standard: 1, differe: 1, record: 2, indices: 2,
    modes: [['Tournées', 1, 3], ['Palettes', 0, 3], ['Caisse fragile', 0, 0], ['Double livraison', 0, 0], ['Colis du jour', 2, 2]],
  });
});
