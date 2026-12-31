// Chaque situation de l'atelier doit donner une sauvegarde lisible, à un colis de l'événement annoncé.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fabriquer, GROUPE_JOUR, GROUPE_JEU } from '../js/situations.js';
import { lire, ecrire } from '../js/progression.js';
import { livrerJour, aOuvrir, aSauver } from '../js/primes.js';
import { aAnnoncer, PALIERS } from '../js/paliers.js';
import { colisDu } from '../js/jour.js';
import { medailles } from '../js/medailles.js';

const lis = (f) => JSON.parse(readFileSync(new URL(`../${f}.json`, import.meta.url)));
const deux = (f) => [...lis(f), ...lis(`${f}-2`)];
const lots = { niveaux: deux('levels'), palettes: deux('levels-palettes'), fragiles: deux('levels-fragiles'), doubles: deux('levels-doubles'), colis: lis('levels-jour') };
const DATE = '2027-01-01';
const f = (id) => fabriquer(id, lots, DATE, { theme: 'sombre' });
const unDePlus = (p) => {
  const n = Object.keys(p.meilleurs).length + 1;
  return { ...p, meilleurs: { ...p.meilleurs, [n]: lots.niveaux[n - 1].m }, compteurs: { ...p.compteurs, livraisons: p.compteurs.livraisons + 1 } };
};

test('atelier : toutes les situations donnent une sauvegarde lisible, les goûts gardés', () => {
  for (const [id] of [...GROUPE_JOUR, ...GROUPE_JEU]) {
    const o = f(id);
    assert.doesNotThrow(() => lire(ecrire(o.p)), id);
    assert.equal(o.p.theme, 'sombre', id);
  }
});

test('atelier : au colis du jour, livrer le plateau donne la prime annoncée', () => {
  for (const [id, prefixe] of [['serie', 'paire:'], ['mois-7', 'm7:'], ['mois-14', 'm14:'], ['mois-21', 'm21:'], ['mois-complet', 'mois:'], ['express-7', 'exp:']]) {
    const { p, date } = f(id);
    assert.deepEqual(aOuvrir(p, lots.colis, date).filter((g) => g.startsWith(prefixe)), [], `${id} : rien avant de jouer`);
    const apres = livrerJour(p, date, colisDu(lots.colis, date).m);
    assert.ok(aOuvrir(apres, lots.colis, date).some((g) => g.startsWith(prefixe)), id);
  }
  for (const [id, n] of [['rate-1', 1], ['rate-2', 2]]) assert.equal(aSauver(f(id).p, DATE, 5).length, n, id);
  assert.equal(f('dernier-essai').p.tentatives[DATE].n, 3);
});

test('atelier : un colis de plus ouvre le mode visé, ou vaut une médaille', () => {
  for (const { id } of PALIERS) {
    const { p } = f(`palier-${id}`);
    assert.equal(aAnnoncer(unDePlus(p))?.id, id, id);
  }
  const { p } = f('medaille');
  const gagnees = (x) => medailles(x, lots, DATE).filter((m) => m.gagnee).length;
  assert.ok(gagnees(unDePlus(p)) > gagnees(p));
});
