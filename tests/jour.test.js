import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { lireNiveau } from '../js/engine.js';
import { resoudre } from '../js/solver.js';
import { dateParis, colisDu, serie, libelleDate } from '../js/jour.js';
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

test('sept listes, du lundi facile au dimanche dur', () => {
  assert.equal(colis.length, 7);
  for (const liste of colis) assert.equal(liste.length, 53);
  const minimum = colis.map((l) => l[0].m);
  assert.deepEqual(minimum, [...minimum].sort((a, b) => a - b));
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

test('la série compte les jours d’affilée, aujourd’hui pouvant encore être à faire', () => {
  const faits = { '2026-12-30': 4, '2026-12-31': 5, '2027-01-01': 6 };
  assert.equal(serie(faits, '2027-01-01'), 3);
  assert.equal(serie(faits, '2027-01-02'), 3);
  assert.equal(serie(faits, '2027-01-03'), 0);
  assert.equal(serie({}, '2027-01-01'), 0);
});

test('les colis du jour sont sauvegardés et fusionnés', () => {
  const p = { ...vide(), jour: { '2026-12-27': 7 } };
  assert.deepEqual(lire(ecrire(p)), p);
  assert.deepEqual(fusionner(vide(), p).jour, { '2026-12-27': 7 });
  assert.deepEqual(lire('{"v":1,"meilleurs":{}}').jour, {});
  assert.throws(() => lire('{"v":1,"meilleurs":{},"jour":{"hier":3}}'), /sauvegarde/i);
});
