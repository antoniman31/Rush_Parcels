import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { repartir, INDICES_DEPART, MEDAILLE_DEPART } from '../js/depart.js';
import { medailles, IDENTIFIANTS } from '../js/medailles.js';
import { statistiques } from '../js/stats.js';
import { stock } from '../js/indice.js';
import { atteint, aAnnoncer } from '../js/paliers.js';
import { vide, lire, ecrire, fusionner } from '../js/progression.js';

const f = (nom) => JSON.parse(readFileSync(new URL(`../${nom}.json`, import.meta.url)));
const lots = { niveaux: f('levels'), palettes: f('levels-palettes'), fragiles: f('levels-fragiles'), doubles: f('levels-doubles'), colis: f('levels-jour') };
const JOUR = '2026-12-29';
const premiers = (lot, n) => Object.fromEntries(lot.slice(0, n).map((x, i) => [i + 1, x.m]));
const joueur = () => ({ ...vide(), meilleurs: premiers(lots.niveaux, 55), palettes: premiers(lots.palettes, 12), jour: { '2026-12-28': 99 }, series: { 'tournees-1': 5000 }, sans: { tournees: 12 }, utilises: 60, cadeaux: ['palettes'], refs: [], masquer: true });
const express = (p) => statistiques(p, lots, JOUR).express;
const gagnees = (p) => medailles(p, lots, JOUR).filter((m) => m.gagnee).map((m) => m.id);
const reste = (p) => stock(p.utilises, express(p), p.cadeaux.length, p.offerts);

test('nouveau départ : les scores des niveaux partent, le reste demeure', () => {
  const p = joueur();
  const q = repartir(p, express(p), gagnees(p));
  for (const champ of ['meilleurs', 'palettes', 'fragiles', 'doubles']) assert.deepEqual(q[champ], {}, champ);
  for (const champ of ['jour', 'series', 'sans', 'utilises', 'cadeaux', 'masquer']) assert.deepEqual(q[champ], p[champ], champ);
  assert.equal(express(q), 0);
});

test('nouveau départ : 50 indices de plus qu’avant, même après en avoir dépensé', () => {
  const p = joueur();
  assert.equal(INDICES_DEPART, 50);
  assert.equal(reste(repartir(p, express(p), gagnees(p))), reste(p) + 50);
});

test('nouveau départ : aucune médaille perdue, la sienne en plus, invisible pour les autres', () => {
  const p = joueur();
  const q = repartir(p, express(p), gagnees(p));
  assert.deepEqual(medailles(q, lots, JOUR).map((m) => m.id).filter((id) => !IDENTIFIANTS.includes(id)), []);
  assert.ok(gagnees(p).length > 5);
  assert.deepEqual(gagnees(p).filter((id) => !gagnees(q).includes(id)), []);
  assert.ok(gagnees(q).includes(MEDAILLE_DEPART));
  assert.equal(medailles(p, lots, JOUR).some((m) => m.id === MEDAILLE_DEPART), false);
  assert.equal(medailles(q, lots, JOUR).length, medailles(p, lots, JOUR).length + 1);
});

test('nouveau départ : aucun mode ne se referme ni ne s’annonce de nouveau', () => {
  // Le compteur de livraisons est plus récent que les premiers colis : ici il n'en a vu aucun.
  const p = joueur();
  const q = repartir(p, express(p), gagnees(p));
  for (const id of ['jour', 'palettes', 'chrono', 'fragiles', 'doubles', 'sans']) assert.ok(atteint(q, id), id);
  assert.equal(aAnnoncer(q), undefined);
});

test('nouveau départ : la sauvegarde garde le cadeau et la médaille, un import ne les double pas', () => {
  const p = joueur();
  const q = repartir(p, express(p), gagnees(p));
  assert.deepEqual(lire(ecrire(q)), q);
  assert.equal(fusionner(q, q).offerts, q.offerts);
  assert.equal(lire(JSON.stringify({ v: 1, meilleurs: {} })).offerts, 0);
  for (const offerts of [-1, 1.5, '50']) assert.throws(() => lire(JSON.stringify({ v: 1, meilleurs: {}, offerts })), /illisible/);
  assert.throws(() => lire(JSON.stringify({ v: 1, meilleurs: {}, acquises: ['<b>'] })), /illisible/);
});
