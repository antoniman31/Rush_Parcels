import test from 'node:test';
import assert from 'node:assert/strict';
import { statistiques, bilanJour, bilanDetails } from '../js/stats.js';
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
  assert.deepEqual(statistiques(vide(), lots, '2027-01-02').prochain, { titre: 'Caisses', nom: 'Courrier', seuil: 5 });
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

test('les deux dépôts se comptent à part, et leur somme fait le total', () => {
  const deux = Array.from({ length: 200 }, () => ({ m: 4 }));
  const p = { ...vide(), meilleurs: { 1: 4, 2: 5, 101: 4, 102: 4 }, palettes: { 100: 4, 200: 9 } };
  const s = statistiques(p, { niveaux: deux, palettes: deux, colis }, '2027-01-02', 2);
  assert.deepEqual(s.depots, [{ livres: 3, express: 2, total: 200, parfaits: 0, chapitres: 10 }, { livres: 3, express: 2, total: 200, parfaits: 0, chapitres: 10 }]);
  assert.deepEqual(s.modes.slice(0, 2).map((m) => m.parDepot), [[2, 2], [1, 1]]);
  assert.equal(s.depots[0].livres + s.depots[1].livres, s.niveaux);
  assert.equal(s.total, 400);
});

test('Dépôt 2 fermé : ni son total ni ses chapitres ne comptent, sauf s’il a déjà des colis livrés', () => {
  const deux = Array.from({ length: 200 }, () => ({ m: 4 }));
  const lire = (meilleurs) => { const s = statistiques({ ...vide(), meilleurs }, { niveaux: deux, palettes: deux, colis }, '2027-01-02', 1); return [s.niveaux, s.total, s.chapitres, s.modes[0].total]; };
  assert.deepEqual(lire({ 1: 4 }), [1, 200, 10, 100]);
  assert.deepEqual(lire({ 1: 4, 101: 4 }), [2, 400, 20, 200]);
});

test('indices séparés et rythme', () => {
  const p = { ...vide(), meilleurs: { 1: 4 }, utilises: 3, speciales: { 'jeu/1': 2 }, compteurs: { ...vide().compteurs, livraisons: 4, coups: 30, temps: 120000, jours: { '2027-01-01': 1, '2027-01-02': 3 } } };
  const s = statistiques(p, lots, '2027-01-02');
  assert.deepEqual([s.indices, s.normaux, s.speciaux], [5, 3, 2]);
  assert.deepEqual([s.parJour, s.tempsParColis, s.coupsParColis], [2, 30000, 7.5]);
  const rien = statistiques(vide(), lots, '2027-01-02');
  assert.deepEqual([rien.parJour, rien.tempsParColis, rien.coupsParColis], [0, 0, 0]);
});

test('jour et détails : série et essais du colis du jour, semaine contre semaine, bête noire sans Express', () => {
  const p = { ...vide(), tentatives: { '2027-01-04': { n: 1, r: 1 }, '2027-01-05': { n: 3, r: 3 }, '2027-01-02': { n: 4 } }, payes: ['2027-01-03'], ouvertes: ['paire:2027-01-05', 'm7:2027-01'] };
  p.compteurs = { ...p.compteurs, jours: { '2027-01-05': 6, '2026-12-28': 2 }, essais: { 'jeu/1': 9, 'jeu/2': 4, 'pal/3': 1 }, cases: 9, glisses: 5 };
  const j = bilanJour(p, { colis: [] }, '2027-01-06');
  assert.deepEqual([j.primes, j.normaux, j.speciaux, j.sauves, j.premier, j.moyenne, j.perdus], [2, 1, 2, 1, 50, 2, 1]);
  const d = bilanDetails(p, '2027-01-06', (cle) => cle === 'jeu/1');
  assert.deepEqual([d.cette, d.passee, d.prefere, d.parCoup, d.bete], [6, 2, 'Mardi', 1.8, { cle: 'jeu/2', fois: 4 }]);
});
