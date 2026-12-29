import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { reclasser } from '../js/classement.js';
import { series } from '../js/chrono.js';
import { medailles } from '../js/medailles.js';
import { vide, lire, ecrire, fusionner, debloque, courant } from '../js/progression.js';

const lot = (f) => JSON.parse(readFileSync(new URL(`../${f}.json`, import.meta.url)));
const FICHIERS = { meilleurs: 'levels', palettes: 'levels-palettes', fragiles: 'levels-fragiles', doubles: 'levels-doubles' };
const lots = Object.fromEntries(Object.entries(FICHIERS).map(([champ, f]) => [champ, lot(f)]));
const anciens = Object.fromEntries(Object.entries(lots).map(([champ, l]) => [champ, [...l].sort((a, b) => a.a - b.a)]));
const ancienne = (plus) => lire(JSON.stringify({ v: 1, meilleurs: {}, ...plus }));

test('courbe des quatre modes : montée par chapitre, trois respirations, un final, et un chapitre repart plus facile', () => {
  for (const [champ, l] of Object.entries(lots)) {
    const m = l.map((n) => n.m);
    for (let c = 0; c < 5; c++) {
      const ch = m.slice(c * 20, c * 20 + 20);
      const ou = `${champ}, chapitre ${c + 1}`;
      for (const k of [4, 9, 14]) assert.ok(ch[k] < ch[k - 1] && ch[k] < ch[k + 1], `${ou} : le ${k + 1}e ne souffle pas`);
      const monte = ch.filter((_, k) => ![4, 9, 14].includes(k));
      assert.deepEqual(monte, [...monte].sort((a, b) => a - b), ou);
      assert.equal(ch[19], Math.max(...ch), `${ou} : le final n’est pas le plus dur`);
      if (c) assert.ok(ch[0] < m[c * 20 - 1], `${ou} : ne repart pas plus facile`);
    }
    assert.equal(l[0].a, 1, `${champ} : le premier niveau porte le tutoriel, il ne bouge pas`);
  }
});

test('reclassement : chaque score suit son plateau, dans les quatre modes, une seule fois', () => {
  const p = ancienne(Object.fromEntries(Object.keys(lots).map((champ, k) => [champ, Object.fromEntries(anciens[champ].slice(0, 30 + k).map((n, i) => [i + 1, n.m + (i % 3)]))])));
  const r = reclasser(p, lots);
  for (const champ of Object.keys(lots)) {
    assert.equal(Object.keys(r[champ]).length, Object.keys(p[champ]).length, champ);
    for (const [n, coups] of Object.entries(p[champ])) {
      const nouveau = lots[champ].findIndex((x) => x.g === anciens[champ][n - 1].g) + 1;
      assert.equal(r[champ][nouveau], coups, `${champ} ${n}`);
    }
  }
  assert.deepEqual(reclasser(r, lots), r);
  assert.deepEqual(reclasser(lire(ecrire(r)), lots), r);
  assert.deepEqual(reclasser(vide(), lots), vide());
  // Des niveaux d'avant le reclassement, encore en cache : on attend les bons plutôt que de mélanger les scores.
  assert.equal(reclasser(p, { ...lots, doubles: lots.doubles.map(({ g, m }) => ({ g, m })) }), p);
});

test('reclassement : une sauvegarde importée d’avant se fusionne avec une d’après', () => {
  const p = reclasser(ancienne({ meilleurs: { 1: 2, 40: 9 } }), lots);
  assert.deepEqual(fusionner(p, reclasser(ancienne({ meilleurs: { 1: 2, 40: 9 } }), lots)).meilleurs, p.meilleurs);
  assert.throws(() => lire('{"v":1,"meilleurs":{},"classement":"x"}'), /sauvegarde/i);
  assert.throws(() => lire('{"v":1,"meilleurs":{},"acquises":["perfection"]}'), /sauvegarde/i);
});

test('reclassement : une médaille « Parfaite » déjà gagnée le reste', () => {
  const plein = (champ) => Object.fromEntries(anciens[champ].slice(0, 20).map((n, i) => [i + 1, n.m]));
  const jeux = { niveaux: lots.meilleurs, palettes: lots.palettes, fragiles: lots.fragiles, doubles: lots.doubles, colis: lot('levels-jour') };
  const gagnees = (p) => medailles(p, jeux, '2026-12-29').filter((m) => m.gagnee && m.id.startsWith('parfaite')).map((m) => m.id);
  const une = reclasser(ancienne({ meilleurs: plein('meilleurs') }), lots);
  assert.deepEqual(gagnees(une), ['parfaite']);
  const quatre = reclasser(ancienne(Object.fromEntries(Object.keys(lots).map((c) => [c, plein(c)]))), lots);
  assert.deepEqual(gagnees(quatre), ['parfaite', 'parfaites']);
  assert.deepEqual(gagnees(fusionner(vide(), lire(ecrire(quatre)))), ['parfaite', 'parfaites']);
  assert.deepEqual(gagnees(reclasser(ancienne({ meilleurs: { 1: 2 } }), lots)), []);
});

test('un niveau déjà livré reste ouvert, même après un trou ; « Livrer » mène au premier trou', () => {
  const p = { ...vide(), meilleurs: { 1: 2, 2: 2, 7: 4 } };
  assert.deepEqual([1, 2, 3, 4, 7, 8, 9].map((n) => debloque(p, n)), [true, true, true, false, true, true, false]);
  assert.equal(courant(p, 100), 3);
});

test('camion et sans faute : les mêmes séries qu’avant le reclassement, plateau par plateau', () => {
  for (const champ of Object.keys(lots)) {
    const avant = anciens[champ].map(({ g, m }) => ({ g, m }));
    assert.deepEqual(series(lots[champ]).map((s) => s.map((n) => lots[champ][n - 1].g)), series(avant).map((s) => s.map((n) => avant[n - 1].g)), champ);
  }
});
