import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { repartir, tropAncienne, dejaServi, SPECIAUX_DEPART, MEDAILLE_DEPART } from '../js/depart.js';
import { medailles, IDENTIFIANTS } from '../js/medailles.js';
import { normaux, speciauxRestants, speciauxOuverts } from '../js/indice.js';
import { atteint, aAnnoncer, tutosVus, rushOuvert, marque, visite, toutLivre, PALIERS } from '../js/paliers.js';
import { depotOuvert } from '../js/depots.js';
import { vide, lire, ecrire, fusionner, GOUTS } from '../js/progression.js';

const f = (nom) => JSON.parse(readFileSync(new URL(`../${nom}.json`, import.meta.url)));
const lots = { niveaux: f('levels'), palettes: f('levels-palettes'), fragiles: f('levels-fragiles'), doubles: f('levels-doubles'), colis: f('levels-jour') };
const JOUR = '2026-12-29';
const premiers = (lot, n) => Object.fromEntries(lot.slice(0, n).map((x, i) => [i + 1, x.m]));
const joueur = () => ({ ...vide(), classement: 1, meilleurs: premiers(lots.niveaux, 70), palettes: premiers(lots.palettes, 12), jour: { '2026-12-28': 9 }, series: { 'tournees-1': 5000 }, sans: { tournees: 12 }, utilises: 60, cadeaux: ['palettes'], refs: ['dc-2'], masquer: true, theme: 'sombre', son: false, ambiance: 'menuiserie', depuis: '2026-12-20', compteurs: { ...vide().compteurs, livraisons: 90 }, vus: ['tuto', 'pal', ...PALIERS.map(({ id }) => marque(id))] });

test('nouveau départ : tout s’efface, tutoriels compris ; seuls les réglages restent', () => {
  const p = joueur();
  const q = repartir(p);
  const gardes = GOUTS.filter((cle) => !['depuis', 'caisse', 'colis', 'ambiance'].includes(cle));
  for (const cle of gardes) assert.deepEqual(q[cle], p[cle], cle);
  assert.deepEqual({ ...q, ...Object.fromEntries(gardes.map((cle) => [cle, vide()[cle]])) }, { ...vide(), speciaux: 20, acquises: [MEDAILLE_DEPART] });
  assert.equal(toutLivre(q), 0);
  assert.equal(PALIERS.filter(({ id }) => atteint(q, id)).length, 0);
  assert.equal(depotOuvert(q, 2) || rushOuvert(q), false);
  assert.equal(aAnnoncer(q), undefined);
  assert.deepEqual(lire(ecrire(q)), q);
});

test('nouveau départ : 20 indices spéciaux et la médaille, les normaux avec le colis du jour ; rien pour qui n’avait rien fait', () => {
  const q = repartir(joueur());
  assert.deepEqual([SPECIAUX_DEPART, speciauxRestants(q), normaux(q, () => 2), speciauxOuverts(q)], [20, 20, 0, true]);
  assert.equal(normaux({ ...q, meilleurs: { 1: 9, 2: 9 } }, () => 2), 5);
  const gagnees = (p) => medailles(p, lots, JOUR).filter((m) => m.gagnee).map((m) => m.id);
  assert.deepEqual(gagnees(q), [MEDAILLE_DEPART]);
  assert.ok(IDENTIFIANTS.includes(MEDAILLE_DEPART));
  assert.equal(medailles(vide(), lots, JOUR).some((m) => m.id === MEDAILLE_DEPART), false);
  const neuf = repartir({ ...vide(), classement: 1, theme: 'clair' });
  assert.deepEqual([neuf.speciaux, neuf.acquises, neuf.theme, speciauxOuverts(neuf)], [0, [], 'clair', false]);
  for (const plus of [{ meilleurs: { 1: 2 } }, { jour: { '2026-12-28': 9 } }, { utilises: 1 }, { refs: ['dc-2'] }, { series: { 'tournees-1': 9 } }, { essais: { tournees: [] } }]) assert.equal(dejaServi({ ...vide(), ...plus }), true, JSON.stringify(plus));
});

test('sauvegardes d’avant la grande mise à jour : reconnues, celles d’après non', () => {
  assert.equal(tropAncienne(lire('{"v":1,"meilleurs":{"1":2}}')), true, 'sans numérotation');
  assert.equal(tropAncienne(lire('{"v":1,"classement":1,"meilleurs":{"1":2}}')), true);
  assert.equal(tropAncienne(lire(ecrire(vide()))), false);
  assert.equal(tropAncienne(repartir(joueur())), false, 'remise à zéro une seule fois');
});

test('nouveau départ : un import ne double ni le cadeau ni la médaille', () => {
  const q = repartir(joueur());
  assert.deepEqual([fusionner(q, q).speciaux, fusionner(q, q).acquises], [20, [MEDAILLE_DEPART]]);
  assert.throws(() => lire(JSON.stringify({ v: 1, meilleurs: {}, acquises: ['<b>'] })), /illisible/);
});

test('tout effacer : un tutoriel vu, ou un niveau 1 déjà livré, ne se remontre pas ; « Nouveau » et les annonces, si', () => {
  const p = { ...vide(), meilleurs: { 1: 2 }, palettes: { 1: 9 }, vus: ['tuto-fra', 'chrono', 'tuto-speciaux', 'ouvert-fragiles', visite('fragiles')] };
  assert.deepEqual(tutosVus(p).sort(), ['chrono', 'pal', 'tuto', 'tuto-fra', 'tuto-pal', 'tuto-speciaux']);
  assert.deepEqual(tutosVus(vide()), []);
});
