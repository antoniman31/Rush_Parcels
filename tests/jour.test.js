import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { lireNiveau } from '../js/engine.js';
import { resoudre } from '../js/solver.js';
import { dateParis, colisDu, serie, libelleDate, mois, libelleMois, livrer, aTemps, bilanSerie, voisin, dateCourte, jourCourt } from '../js/jour.js';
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

test('mois : cases vides jusqu’au premier jour, puis toutes les dates', () => {
  assert.deepEqual(mois('2026-12-27').slice(0, 3), [null, '2026-12-01', '2026-12-02']); // le 1er est un mardi
  assert.equal(mois('2026-12-27').length, 32);
  assert.equal(mois('2027-02-10').filter(Boolean).length, 28);
  assert.equal(libelleMois('2026-12-27'), 'Décembre 2026');
});

test('un jour rattrapé garde son score mais ne compte pas dans la série', () => {
  let p = livrer(vide(), '2026-12-27', 3, '2026-12-27');
  p = livrer(p, '2026-12-26', 4, '2026-12-27');
  assert.deepEqual(p.rattrapes, ['2026-12-26']);
  assert.equal(p.jour['2026-12-26'], 4);
  assert.equal(serie(aTemps(p), '2026-12-27'), 1);
  // Rejouer un jour fait à l'heure ne le transforme pas en rattrapage.
  assert.deepEqual(livrer(p, '2026-12-27', 3, '2026-12-29').rattrapes, ['2026-12-26']);
});

test('rattrapages sauvegardés, validés et fusionnés ; fait à l’heure quelque part, il le reste', () => {
  const tard = livrer(vide(), '2026-12-26', 4, '2026-12-27');
  const heure = livrer(vide(), '2026-12-26', 6, '2026-12-26');
  assert.deepEqual(lire(ecrire(tard)), tard);
  assert.deepEqual(fusionner(vide(), tard).rattrapes, ['2026-12-26']);
  assert.deepEqual(fusionner(heure, tard).rattrapes, []);
  assert.deepEqual(fusionner(tard, heure).rattrapes, []);
  assert.throws(() => lire('{"v":1,"meilleurs":{},"rattrapes":["hier"]}'), /sauvegarde/i);
});

const jours = (...liste) => Object.fromEntries(liste.map((n) => [`2027-01-${String(n).padStart(2, '0')}`, 3]));

test('joker : gagné tous les 7 jours d’affilée, 2 au plus, dépensé tout seul', () => {
  const sept = jours(1, 2, 3, 4, 5, 6, 7);
  assert.deepEqual(bilanSerie(sept, '2027-01-07'), { serie: 7, jokers: 1, record: 7, dernierJoker: '' });
  // Le 8 est raté : le joker le couvre, sans compter comme un jour livré.
  assert.deepEqual(bilanSerie({ ...sept, ...jours(9) }, '2027-01-09'), { serie: 8, jokers: 0, record: 8, dernierJoker: '2027-01-08' });
  // Deux jours ratés pour un joker : la série repart.
  assert.deepEqual(bilanSerie({ ...sept, ...jours(10) }, '2027-01-10'), { serie: 1, jokers: 0, record: 7, dernierJoker: '2027-01-08' });
  const vingtEtUn = jours(...Array.from({ length: 21 }, (_, i) => i + 1));
  assert.equal(bilanSerie(vingtEtUn, '2027-01-21').jokers, 2);
  // Aujourd'hui pas encore fait : rien n'est dépensé.
  assert.equal(bilanSerie(sept, '2027-01-08').jokers, 1);
});

test('jour voisin et date courte : mois, année et changement d’heure', () => {
  assert.equal(voisin('2026-12-31', 1), '2027-01-01');
  assert.equal(voisin('2026-03-01', -1), '2026-02-28');
  assert.equal(voisin('2026-03-29', -1), '2026-03-28');
  assert.equal(voisin('2026-10-25', 1), '2026-10-26');
  assert.equal(dateCourte('2026-12-01'), '1 déc.');
  assert.equal(dateCourte('2026-05-27'), '27 mai');
});

test('date courte d’un essai : heure de Paris, des deux côtés des changements d’heure', () => {
  assert.equal(jourCourt(Date.parse('2027-03-27T23:30:00Z')), '28 mars'); // hiver : +1 h
  assert.equal(jourCourt(Date.parse('2027-03-28T22:30:00Z')), '29 mars'); // été : +2 h
  assert.equal(jourCourt(Date.parse('2027-10-30T22:30:00Z')), '31 oct.');
  assert.equal(jourCourt(Date.parse('2027-10-31T22:30:00Z')), '31 oct.');
});
