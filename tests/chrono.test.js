import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ONGLETS, series, cleSerie, duree, parColis, noterSerie, PENALITE } from '../js/chrono.js';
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

test('colis raté : une série avec un raté se voit dans la liste, mais ne sert jamais de temps', () => {
  const k = 'fragiles-2';
  const p1 = noterSerie(vide(), k, 98000, [2]);
  assert.deepEqual([p1.series, p1.ratees], [{}, { [k]: { t: 98000, r: [2] } }]);
  // Entre deux séries ratées : le moins de ratés d'abord, le temps ensuite.
  assert.deepEqual(noterSerie(p1, k, 60000, [1, 4]).ratees[k], { t: 98000, r: [2] });
  assert.deepEqual(noterSerie(p1, k, 90000, [3]).ratees[k], { t: 90000, r: [3] });
  assert.deepEqual(noterSerie(noterSerie(vide(), k, 60000, [1, 4]), k, 98000, [2]).ratees[k], { t: 98000, r: [2] });
  // Sans raté, elle prend la place, même plus lente ; ratée ensuite, elle la garde.
  const p2 = noterSerie(p1, k, 110000, []);
  assert.deepEqual([p2.series, p2.ratees], [{ [k]: 110000 }, {}]);
  assert.equal(noterSerie(p2, k, 50000, [1]), p2);
  assert.equal(noterSerie(p2, k, 120000, []), p2);
  assert.deepEqual(noterSerie(p2, k, 100000, []).series, { [k]: 100000 });
});

test('colis raté : gardé dans la sauvegarde, une forme fausse est refusée, l’import garde le meilleur', () => {
  const ratees = { 'fragiles-2': { t: 98000, r: [2, 4] } };
  assert.deepEqual(lire('{"v":1,"meilleurs":{}}').ratees, {});
  assert.deepEqual(lire(ecrire({ ...vide(), ratees })).ratees, ratees);
  for (const mauvais of ['[1]', '{"x-1":{"t":5,"r":[1]}}', '{"fragiles-2":5}', '{"fragiles-2":{"t":0,"r":[1]}}', '{"fragiles-2":{"t":5,"r":[]}}', '{"fragiles-2":{"t":5,"r":[6]}}', '{"fragiles-2":{"t":5,"r":[1,1]}}', '{"fragiles-2":{"t":5}}']) {
    assert.throws(() => lire(`{"v":1,"meilleurs":{},"ratees":${mauvais}}`), /sauvegarde/i, mauvais);
  }
  const avec = (x) => ({ ...vide(), ...x });
  assert.deepEqual(fusionner(avec({ ratees }), avec({ ratees: { 'fragiles-2': { t: 120000, r: [1] }, 'fragiles-3': { t: 7, r: [5] } } })).ratees, { 'fragiles-2': { t: 120000, r: [1] }, 'fragiles-3': { t: 7, r: [5] } });
  for (const [a, b] of [[{ ratees }, { series: { 'fragiles-2': 200000 } }], [{ series: { 'fragiles-2': 200000 } }, { ratees }]]) {
    const f = fusionner(avec(a), avec(b));
    assert.deepEqual([f.series, f.ratees], [{ 'fragiles-2': 200000 }, {}]);
  }
});

test('colis raté : trente secondes de pénalité', () => assert.equal(PENALITE, 30000));
