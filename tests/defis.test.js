import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ONGLETS, series } from '../js/chrono.js';
import { LOTS, MIXTE, CLES_DEFIS, defi, nomLot, cleDefi, lireCle, cleSerieValable, chapitresFinis, seriesOuvertes } from '../js/defis.js';
import { lireParcours } from '../js/sansfaute.js';
import { vide, lire, ecrire, fusionner, noterEssai } from '../js/progression.js';

const f = (nom) => JSON.parse(readFileSync(new URL(`../${nom}.json`, import.meta.url)));
const TOUS = ['levels', 'levels-palettes', 'levels-fragiles', 'levels-doubles'].map((nom) => [nom, [...f(nom), ...f(`${nom}-2`)]]);
const montent = (l) => assert.deepEqual(l, [...l].sort((a, b) => a - b));

test('Dépôt 1 et Dépôt 2 : cent niveaux chacun, les séries du premier inchangées', () => {
  for (const [nom, tous] of TOUS) {
    assert.deepEqual(defi(tous, 1).series, series(tous.slice(0, 100)), nom);
    for (const d of [1, 2]) {
      const { niveaux, ordre } = defi(tous, d);
      assert.deepEqual(niveaux, tous.slice((d - 1) * 100, d * 100), nom);
      assert.equal(new Set(ordre).size, 100);
      montent(ordre.map((n) => niveaux[n - 1].m));
    }
  }
});

test('Dépôt 1 + 2 : cinquante de chaque, deux ou trois par série, de plus en plus dures, les mêmes pour tous', () => {
  for (const [nom, tous] of TOUS) {
    const premier = new Set(tous.slice(0, 100).map((x) => x.g));
    const d = defi(tous, MIXTE);
    assert.equal(new Set(d.niveaux.map((x) => x.g)).size, 100, nom);
    assert.equal(d.niveaux.filter((x) => premier.has(x.g)).length, 50, nom);
    assert.equal(d.series.length, 20);
    for (const s of d.series) assert.ok([2, 3].includes(s.filter((n) => premier.has(d.niveaux[n - 1].g)).length), nom);
    montent(d.series.map((s) => s.reduce((n, x) => n + d.niveaux[x - 1].m, 0)));
    for (const s of d.series) montent(s.map((n) => d.niveaux[n - 1].m));
    montent(d.ordre.map((n) => d.niveaux[n - 1].m));
    assert.equal(new Set(d.ordre).size, 100);
    assert.equal(Math.max(...d.niveaux.map((x) => x.m)), Math.max(...tous.map((x) => x.m)), `${nom} : le plus dur en est`);
    assert.deepEqual(defi(tous, MIXTE), d);
  }
});

test('records à part, par dépôt : clés d’avant gardées, sauvegardés, réunis à l’import, tout écart refusé', () => {
  assert.deepEqual(LOTS.map(nomLot), ['Dépôt 1', 'Dépôt 2', 'Dépôt 1 + 2']);
  assert.equal(new Set(CLES_DEFIS).size, 12);
  assert.deepEqual(CLES_DEFIS.slice(0, 4), ONGLETS.map(([id]) => id));
  for (const lot of LOTS) assert.deepEqual(lireCle(cleDefi('palettes', lot)), ['palettes', lot]);
  assert.deepEqual(['tournees@2-20', 'doubles@1+2-1', 'tournees-21', 'tournees@3-1', 'x-1', 'tournees'].map(cleSerieValable), [true, true, false, false, false, false]);
  const p = noterEssai({ ...vide(), series: { 'tournees-1': 9000, 'tournees@2-1': 8000 }, sans: { 'palettes@1+2': 40 }, lotChrono: 2, lotSans: 3 }, 'palettes@1+2', 40, 5);
  assert.deepEqual(lire(ecrire(p)), p);
  assert.deepEqual(fusionner(vide(), p).series, p.series);
  assert.deepEqual([lire('{"v":1,"meilleurs":{}}').lotChrono, lire('{"v":1,"meilleurs":{}}').lotSans], [1, 1]);
  for (const t of ['"sans":{"tournees@3":4}', '"series":{"tournees@2-21":4}', '"essais":{"x@2":[]}', '"lotChrono":4', '"lotSans":"2"']) assert.throws(() => lire(`{"v":1,"meilleurs":{},${t}}`), /illisible/, t);
  assert.deepEqual(lireParcours('{"tournees@2":{"n":3,"vies":2}}'), { 'tournees@2': { n: 3, vies: 2 } });
  assert.deepEqual(lireParcours('{"tournees@4":{"n":3,"vies":2}}'), {});
});

// Décidé par Antoni : au camion et au Sans faute, quatre séries au départ, quatre de plus par chapitre fini du mode et du dépôt.
test('paliers des missions : quatre séries, puis quatre par chapitre fini, jusqu’aux vingt', () => {
  const livres = (de, a) => Object.fromEntries(Array.from({ length: a - de + 1 }, (_, i) => [de + i, 9]));
  const p = (champs) => ({ ...vide(), ...champs });
  assert.equal(seriesOuvertes(p({}), 'tournees', 1), 4);
  assert.equal(seriesOuvertes(p({ meilleurs: livres(1, 19) }), 'tournees', 1), 4, 'un chapitre presque fini ne compte pas');
  assert.equal(seriesOuvertes(p({ meilleurs: livres(1, 20) }), 'tournees', 1), 8);
  assert.equal(seriesOuvertes(p({ meilleurs: livres(1, 59) }), 'tournees', 1), 12);
  assert.equal(seriesOuvertes(p({ meilleurs: livres(1, 80) }), 'tournees', 1), 20);
  assert.equal(seriesOuvertes(p({ meilleurs: livres(1, 100) }), 'tournees', 1), 20, 'pas plus de vingt séries');
  assert.equal(seriesOuvertes(p({ meilleurs: livres(1, 40) }), 'palettes', 1), 4, 'chaque mode compte les siens');
  assert.equal(chapitresFinis(p({ palettes: livres(101, 140) }), 'palettes', 2), 2);
  assert.equal(seriesOuvertes(p({ palettes: livres(101, 140) }), 'palettes', 1), 4, 'chaque dépôt compte les siens');
  assert.equal(seriesOuvertes(p({ fragiles: { ...livres(1, 60), ...livres(101, 120) } }), 'fragiles', MIXTE), 8, '« 1 + 2 » suit le moins avancé');
});
