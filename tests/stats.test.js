import test from 'node:test';
import assert from 'node:assert/strict';
import { statistiques } from '../js/stats.js';
import { vide } from '../js/progression.js';

const niveaux = [{ m: 4 }, { m: 4 }, { m: 4 }];
const colis = Array.from({ length: 7 }, () => [{ m: 5 }]);
const lots = { niveaux, palettes: niveaux, colis };

test('totaux, tampons et livraisons par mode, colis du jour compris', () => {
  const p = { ...vide(), meilleurs: { 1: 4, 2: 6 }, palettes: { 1: 9 }, jour: { '2027-01-01': 5, '2027-01-02': 5 }, utilises: 2, series: { 'tournees-1': 102000 } };
  const s = statistiques(p, lots, '2027-01-02');
  assert.deepEqual([s.livres, s.niveaux, s.total, s.express, s.standard, s.differe], [5, 3, 6, 3, 1, 1]);
  assert.deepEqual([s.serie, s.record, s.indices, s.series], [2, 2, 2, 1]);
  assert.deepEqual(s.modes.map((m) => [m.nom, m.livres, m.express, m.total]),
    [['Tournées', 2, 1, 3], ['Palettes', 1, 0, 3], ['Caisse fragile', 0, 0, 0], ['Double livraison', 0, 0, 0], ['Colis du jour', 2, 2, null]]);
});

test('le prochain déblocage est le seuil le plus proche, puis plus rien', () => {
  assert.deepEqual(statistiques(vide(), lots, '2027-01-02').prochain, { titre: 'Thèmes', nom: 'Chambre froide', seuil: 5 });
  const tout = { ...vide(), meilleurs: Object.fromEntries(Array.from({ length: 200 }, (_, i) => [i + 1, 1])) };
  assert.equal(statistiques(tout, { ...lots, niveaux: Array.from({ length: 200 }, () => ({ m: 1 })) }, '2027-01-02').prochain, null);
});

test('précision, exploits et activité', () => {
  const p = { ...vide(), meilleurs: { 1: 4, 2: 6 }, palettes: { 1: 9 }, series: { 'tournees-1': 102000, 'palettes-2': 48000 }, compteurs: { ...vide().compteurs, affilee: 9, jours: { '2027-01-01': 3, '2027-01-02': 7 } } };
  const s = statistiques(p, lots, '2027-01-02');
  assert.equal(s.taux, 33);
  assert.equal(s.trop.toFixed(2), '2.33'); // 0, 2 et 5 coups de trop
  assert.deepEqual([s.dur, s.durs20, s.parfaits, s.chapitres, s.meilleureSerie], [4, 0, 0, 2, 48000]);
  assert.deepEqual([s.affilee, s.joursJoues, s.grosseJournee, s.cetteSemaine], [9, 2, 7, 10]);
  const rien = statistiques(vide(), lots, '2027-01-02');
  assert.deepEqual([rien.taux, rien.trop, rien.dur, rien.meilleureSerie, rien.grosseJournee], [0, 0, 0, 0, 0]);
});

test('chapitre parfait : les 20 en Express', () => {
  const vingt = Array.from({ length: 20 }, () => ({ m: 4 }));
  const tout = Object.fromEntries(vingt.map((_, i) => [i + 1, 4]));
  assert.equal(statistiques({ ...vide(), meilleurs: tout }, { ...lots, niveaux: vingt }, '2027-01-02').parfaits, 1);
});
