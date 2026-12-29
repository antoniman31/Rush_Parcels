import { repartir } from '../js/depart.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { lireNiveau } from '../js/engine.js';
import { resoudre } from '../js/solver.js';
import { depotDe, numeroAffiche, bornes, livresDepot, depotOuvert, nomDepot, dernierDuDepot, SEUIL_DEPOT } from '../js/depots.js';
import { vide, lire, ecrire, debloque, courant } from '../js/progression.js';
import { tournees } from '../js/tournees.js';

const lot = (f) => JSON.parse(readFileSync(new URL(`../${f}.json`, import.meta.url)));
const FICHIERS = { meilleurs: 'levels', palettes: 'levels-palettes', fragiles: 'levels-fragiles', doubles: 'levels-doubles' };
const livres = (n, debut = 1) => Object.fromEntries(Array.from({ length: n }, (_, i) => [debut + i, 9]));

test('dépôt 2 : cent niveaux par mode, la même courbe qu’au premier, repartie du plus simple', () => {
  for (const [champ, f] of Object.entries(FICHIERS)) {
    const l = lot(`${f}-2`);
    assert.equal(l.length, 100, champ);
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
    assert.equal(m[0], Math.min(...m), `${champ} : le premier est le plus simple`);
  }
});

test('dépôt 2 : aucun plateau en double, ni entre eux ni avec le premier dépôt', () => {
  const tous = Object.values(FICHIERS).flatMap((f) => [...lot(f), ...lot(`${f}-2`)].map((n) => n.g));
  assert.equal(tous.length, 800);
  assert.equal(new Set(tous).size, 800);
});

test('dépôt 2 : le minimum noté est exact, palettes et caisse fragile servent vraiment', () => {
  for (const f of Object.values(FICHIERS)) for (const [i, { g, m }] of lot(`${f}-2`).entries()) assert.equal(resoudre(lireNiveau(g))?.length, m, `${f}-2 n° ${i + 1}`);
  for (const [i, { g, m }] of lot('levels-palettes-2').entries()) {
    assert.match(g, /#/);
    assert.ok(resoudre(lireNiveau(g.replaceAll('#', '.'))).length < m, `palettes n° ${i + 1} : décor`);
  }
  for (const [i, { g }] of lot('levels-fragiles-2').entries()) {
    const pieces = lireNiveau(g);
    assert.equal(pieces.filter((p) => p.fragile).length, 1);
    assert.ok(!resoudre(pieces.map((p) => (p.fragile ? { ...p, use: true } : p))), `fragiles n° ${i + 1} : on s’en passe`);
  }
});

test('à la soixantième Tournée, tout le Dépôt 2 s’ouvre d’un coup', () => {
  assert.equal(SEUIL_DEPOT, 60);
  const p = { ...vide(), meilleurs: livres(59) };
  assert.equal(depotOuvert(p, 1), true);
  assert.equal(depotOuvert(p, 2), false);
  assert.equal(debloque(p, 101), false);
  // Livrer le centième n'ouvre rien à lui seul.
  assert.equal(debloque({ ...vide(), meilleurs: { 100: 9 } }, 101), false);
  const q = { ...p, meilleurs: livres(60) };
  assert.equal(debloque(q, 101), true);
  assert.equal(debloque(q, 102), false);
  for (const champ of ['palettes', 'fragiles', 'doubles']) assert.equal(debloque(q, 101, champ), true, champ);
  // Les autres modes n'ouvrent rien, si nombreux soient-ils.
  assert.equal(depotOuvert({ ...vide(), palettes: livres(100), doubles: livres(100) }, 2), false);
  assert.equal(debloque({ ...vide(), meilleurs: { 101: 9 } }, 101), true, 'un niveau livré le reste');
  assert.equal(livresDepot({ ...vide(), meilleurs: { ...livres(3), ...livres(2, 101) } }, 'meilleurs', 2), 2);
});

test('numéros : 101 s’affiche 1, et « Livrer » cherche dans son dépôt', () => {
  assert.deepEqual([1, 100, 101, 200].map(numeroAffiche), [1, 100, 1, 100]);
  assert.deepEqual([1, 100, 101, 200].map(depotDe), [1, 1, 2, 2]);
  assert.deepEqual([99, 100, 101, 200].map(dernierDuDepot), [false, true, false, true]);
  const p = { ...vide(), meilleurs: { ...livres(60), 101: 9 } };
  const dans = (d) => { const { debut, fin } = bornes(d); return courant(p, fin, 'meilleurs', debut); };
  assert.equal(dans(1), 61);
  assert.equal(dans(2), 102);
  assert.deepEqual([nomDepot(1, 2), nomDepot(3, 3)], ['Dépôt 1', 'D3']);
  const t = tournees(Array.from({ length: 200 }, () => ({ m: 9 })), p);
  assert.deepEqual([t[5].numero, t[5].rang, t[5].depot, t[5].livres], [6, 1, 2, 1]);
});

test('le dépôt choisi est gardé dans la sauvegarde ; une ancienne ouvre le premier', () => {
  assert.equal(lire('{"v":1,"meilleurs":{}}').depot, 1);
  assert.equal(lire(ecrire({ ...vide(), depot: 2 })).depot, 2);
  for (const depot of [0, 1.5, '2', 100]) assert.throws(() => lire(JSON.stringify({ v: 1, meilleurs: {}, depot })), /illisible/);
});

test('repartir de zéro ramène au Dépôt 1 : le 2 vient de se refermer', () => {
  assert.equal(repartir({ ...vide(), depot: 2, meilleurs: { 1: 2 } }, 0, []).depot, 1);
});
