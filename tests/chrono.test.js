import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ONGLETS, series, cleSerie, duree, parColis } from '../js/chrono.js';
import { vide, lire, ecrire, fusionner } from '../js/progression.js';

const lot = (f) => JSON.parse(readFileSync(new URL(`../${f}.json`, import.meta.url)));

test('par mode : vingt séries fixes de cinq, chaque niveau une fois, de plus en plus dures', () => {
  assert.deepEqual(ONGLETS.map(([id]) => id), ['tournees', 'palettes', 'fragiles', 'doubles']);
  for (const f of ['levels', 'levels-palettes', 'levels-fragiles', 'levels-doubles']) {
    const niveaux = lot(f);
    const s = series(niveaux);
    assert.equal(s.length, 20, f);
    assert.ok(s.every((x) => x.length === 5), f);
    assert.equal(new Set(s.flat()).size, 100, f);
    const minimums = s.flat().map((n) => niveaux[n - 1].m);
    assert.deepEqual(minimums, [...minimums].sort((a, b) => a - b), f);
    assert.deepEqual(series(niveaux), s, f); // la même pour tout le monde
  }
});

test('durée en minutes et secondes', () => {
  assert.deepEqual([duree(0), duree(9400), duree(83000)], ['0:00', '0:09', '1:23']);
});

test('temps par série : sauvegardés, ancienne sauvegarde acceptée, meilleur gardé à l’import', () => {
  const k = cleSerie('palettes', 4);
  assert.deepEqual(lire('{"v":1,"meilleurs":{}}').series, {});
  assert.deepEqual(lire(ecrire({ ...vide(), series: { [k]: 90000 } })).series, { [k]: 90000 });
  for (const mauvais of ['{"x-1":5}', '{"tournees-21":5}', '{"tournees-1":-1}', '[1]']) {
    assert.throws(() => lire(`{"v":1,"meilleurs":{},"series":${mauvais}}`), /sauvegarde/i, mauvais);
  }
  const f = fusionner({ ...vide(), series: { 'tournees-1': 90000 } }, { ...vide(), series: { 'tournees-1': 80000, 'doubles-2': 70000 } });
  assert.deepEqual(f.series, { 'tournees-1': 80000, 'doubles-2': 70000 });
});

test('temps par colis : leur somme est toujours le temps affiché, malgré les fractions de seconde', () => {
  const secondes = (d) => { const [m, s] = d.split(':').map(Number); return m * 60 + s; };
  assert.deepEqual(parColis([10600, 10600, 10600, 10600, 10600]), ['0:10', '0:11', '0:10', '0:11', '0:11']);
  for (const temps of [[999, 999, 999, 999, 999], [61500, 700, 59900, 1, 3000]]) {
    assert.equal(parColis(temps).reduce((n, d) => n + secondes(d), 0), secondes(duree(temps.reduce((a, b) => a + b))));
  }
  assert.deepEqual(parColis([]), []);
});
