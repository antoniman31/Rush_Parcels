import test from 'node:test';
import assert from 'node:assert/strict';
import { bordereau, tampon, seuilStandard , limite } from '../js/notes.js';

test('Express seulement au minimum', () => {
  assert.equal(tampon(9, 9).nom, 'Express');
  assert.equal(tampon(10, 9).nom, 'Standard');
});

test('Standard jusqu’au quart en plus, au moins 2 coups', () => {
  assert.equal(seuilStandard(2), 4);
  assert.equal(seuilStandard(9), 12);
  assert.equal(seuilStandard(41), 52);
  assert.equal(tampon(12, 9).nom, 'Standard');
  assert.equal(tampon(13, 9).nom, 'Différé');
});

test('les coups de trop sont comptés', () => {
  assert.equal(tampon(11, 9).deTrop, 2);
  assert.equal(tampon(9, 9).deTrop, 0);
});

test('bordereau : seuils affichés, case visée, cases perdues', () => {
  const b = bordereau(0, 3, false);
  assert.deepEqual(b.map((c) => c.texte), ['3 coups', '4 à 5', '6 et plus']);
  assert.deepEqual(b.map((c) => c.vise), [true, false, false]);
  assert.deepEqual(bordereau(4, 3, false).map((c) => c.perdu), [true, false, false]);
  assert.deepEqual(bordereau(6, 3, false).map((c) => c.vise), [false, false, true]);
  // Après un indice, l'Express n'est plus atteignable pour cet essai.
  assert.deepEqual(bordereau(0, 3, true).map((c) => [c.vise, c.perdu]), [[false, true], [true, false], [false, false]]);
});

test('limite de coups : dix de plus que le début du Différé', () => {
  assert.deepEqual([2, 10, 20, 41].map(limite), [15, 24, 36, 63]);
});
