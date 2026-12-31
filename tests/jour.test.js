import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { lireNiveau } from '../js/engine.js';
import { resoudre } from '../js/solver.js';
import { dateParis, colisDu, libelleDate, mois, libelleMois, moisVoisin, duMois, voisin, jourCourt } from '../js/jour.js';
import { vide, lire, ecrire, fusionner } from '../js/progression.js';

const colis = JSON.parse(readFileSync(new URL('../levels-jour.json', import.meta.url)));

test('le jour change à minuit heure de Paris, été comme hiver et au changement d’heure', () => {
  assert.equal(dateParis(new Date('2026-12-27T22:59:59Z')), '2026-12-27');
  assert.equal(dateParis(new Date('2026-12-27T23:00:00Z')), '2026-12-28');
  assert.equal(dateParis(new Date('2027-06-30T22:00:00Z')), '2027-07-01');
  assert.equal(dateParis(new Date('2027-03-28T21:59:59Z')), '2027-03-28');
  assert.equal(dateParis(new Date('2027-10-31T22:59:59Z')), '2027-10-31');
  assert.equal(libelleDate('2026-12-27'), 'Dimanche 27/12');
});

test('sept listes : de plus en plus dur du lundi au samedi, et un dimanche calme', () => {
  assert.equal(colis.length, 7);
  for (const liste of colis) assert.equal(liste.length, 53);
  assert.deepEqual(colis.map((l) => l[0].m), [4, 6, 8, 10, 12, 14, 9]);
  for (const liste of colis) assert.ok(liste.every((n) => n.m === liste[0].m));
  assert.equal(new Set(colis.flat().map((n) => n.g)).size, 7 * 53);
});

test('chaque colis du jour a le minimum annoncé', () => {
  for (const n of colis.flat()) assert.equal(resoudre(lireNiveau(n.g))?.length, n.m, n.g);
});

test('le colis suit la date : même jour même colis, semaine suivante un autre', () => {
  assert.equal(colisDu(colis, '2026-12-28'), colisDu(colis, '2026-12-28'));
  assert.ok(colis[0].includes(colisDu(colis, '2026-12-28'))); // un lundi
  assert.ok(colis[6].includes(colisDu(colis, '2026-12-27'))); // un dimanche
  assert.notEqual(colisDu(colis, '2026-12-28'), colisDu(colis, '2027-01-04'));
});

test('les colis du jour sont sauvegardés et fusionnés', () => {
  const p = { ...vide(), jour: { '2026-12-27': 7 } };
  assert.deepEqual(lire(ecrire(p)), p);
  assert.deepEqual(fusionner(vide(), p).jour, { '2026-12-27': 7 });
  assert.deepEqual(lire('{"v":1,"meilleurs":{}}').jour, {});
  assert.throws(() => lire('{"v":1,"meilleurs":{},"jour":{"hier":3}}'), /sauvegarde/i);
});

test('mois : cases vides jusqu’au premier jour, puis toutes les dates', () => {
  assert.deepEqual(mois('2026-12-27').slice(0, 3), [null, '2026-12-01', '2026-12-02']); // le 1er est un mardi
  assert.equal(mois('2026-12-27').length, 32);
  assert.equal(mois('2027-02-10').filter(Boolean).length, 28);
  assert.equal(libelleMois('2026-12-27'), 'Décembre 2026');
});

test('jour voisin : mois, année et changement d’heure', () => {
  assert.equal(voisin('2026-12-31', 1), '2027-01-01');
  assert.equal(voisin('2026-03-01', -1), '2026-02-28');
  assert.equal(voisin('2026-03-29', -1), '2026-03-28');
  assert.equal(voisin('2026-10-25', 1), '2026-10-26');
});

test('date courte d’un essai : heure de Paris, des deux côtés des changements d’heure', () => {
  assert.equal(jourCourt(Date.parse('2027-03-27T23:30:00Z')), '28 mars'); // hiver : +1 h
  assert.equal(jourCourt(Date.parse('2027-03-28T22:30:00Z')), '29 mars'); // été : +2 h
  assert.equal(jourCourt(Date.parse('2027-10-30T22:30:00Z')), '31 oct.');
  assert.equal(jourCourt(Date.parse('2027-10-31T22:30:00Z')), '31 oct.');
});

test('mois voisin : d’une année à l’autre, et jamais un jour qui n’existe pas', () => {
  assert.equal(moisVoisin('2027-01-31', -1).slice(0, 7), '2026-12');
  assert.equal(moisVoisin('2027-01-31', 1).slice(0, 7), '2027-02');
  assert.equal(moisVoisin('2026-12-31', 1).slice(0, 7), '2027-01');
  assert.equal(duMois('2026-12-05'), 'de décembre');
  assert.equal(duMois('2027-08-05'), 'd’août');
});
