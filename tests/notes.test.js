import test from 'node:test';
import assert from 'node:assert/strict';
import { tampon, seuilStandard } from '../js/notes.js';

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
