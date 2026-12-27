import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { TRANCHES, tirer, duree } from '../js/chrono.js';
import { vide, lire, ecrire, fusionner } from '../js/progression.js';

const niveaux = JSON.parse(readFileSync(new URL('../levels.json', import.meta.url)));

test('cinq niveaux, un par tranche de difficulté, du plus facile au plus dur', () => {
  for (const alea of [() => 0, () => 0.5, () => 0.999]) {
    const t = tirer(niveaux, alea);
    assert.equal(t.length, 5);
    t.forEach((n, i) => assert.ok(niveaux[n - 1].m >= TRANCHES[i][0] && niveaux[n - 1].m <= TRANCHES[i][1], `${i} ${n}`));
  }
});

test('durée en minutes et secondes', () => {
  assert.deepEqual([duree(0), duree(9400), duree(83000)], ['0:00', '0:09', '1:23']);
});

test('record : sauvegardé, ancienne sauvegarde acceptée, meilleur gardé à l’import', () => {
  assert.equal(lire('{"v":1,"meilleurs":{}}').chrono, 0);
  assert.equal(lire(ecrire({ ...vide(), chrono: 90000 })).chrono, 90000);
  assert.throws(() => lire('{"v":1,"meilleurs":{},"chrono":-1}'), /sauvegarde/i);
  assert.equal(fusionner({ ...vide(), chrono: 90000 }, { ...vide(), chrono: 80000 }).chrono, 80000);
  assert.equal(fusionner({ ...vide(), chrono: 90000 }, vide()).chrono, 90000);
});
