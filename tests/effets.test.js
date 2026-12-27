import test from 'node:test';
import assert from 'node:assert/strict';
import { vide, lire, ecrire } from '../js/progression.js';

test('sons et vibrations : activés au départ, choix sauvegardé', () => {
  assert.deepEqual([vide().son, vide().vibre], [true, true]);
  assert.equal(lire(ecrire({ ...vide(), son: false })).son, false);
  assert.deepEqual([lire('{"v":1,"meilleurs":{}}').son, lire('{"v":1,"meilleurs":{}}').vibre], [true, true]);
  assert.throws(() => lire('{"v":1,"meilleurs":{},"son":"oui"}'), /sauvegarde/i);
});
