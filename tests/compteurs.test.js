import test from 'node:test';
import assert from 'node:assert/strict';
import { neufs, noterCoup, noterLivraison, noterExpress, noterGlissement, noterDebut, ajouter, tempsDepuis, semaine, semaines, lireCompteurs, fusionnerCompteurs, PAUSE } from '../js/compteurs.js';
import { vide, lire, ecrire, fusionner } from '../js/progression.js';

const J = '2026-12-28'; // un lundi

test('coups, temps et jours : le jour joué compte dès le premier coup', () => {
  const c = noterCoup(noterCoup(neufs(), J, 3000), J, 2000);
  assert.deepEqual([c.coups, c.temps, c.jours], [2, 5000, { [J]: 0 }]);
  const d = noterLivraison(c, J);
  assert.deepEqual([d.livraisons, d.jours[J]], [1, 1]);
  assert.equal(ajouter(d, 'annulations').annulations, 1);
});

test('temps de jeu : une longue pause ne compte pas', () => {
  assert.equal(tempsDepuis(1000, 5000), 4000);
  assert.equal(tempsDepuis(1000, 1000 + PAUSE + 1), 0);
  assert.equal(tempsDepuis(null, 5000), 0);
  assert.equal(tempsDepuis(5000, 1000), 0, 'horloge reculée');
});

test('Express d’affilée : le record survit à la fin de la suite', () => {
  let c = neufs();
  for (const ok of [true, true, true, false, true]) c = noterExpress(c, ok);
  assert.deepEqual([c.suite, c.affilee], [1, 3]);
});

test('semaine : du lundi au dimanche, même au changement d’heure et d’année', () => {
  assert.deepEqual(semaine({ [J]: 4 }, '2027-01-01').map(([d, n]) => `${d}:${n}`), ['2026-12-28:4', '2026-12-29:0', '2026-12-30:0', '2026-12-31:0', '2027-01-01:0', '2027-01-02:0', '2027-01-03:0']);
  assert.deepEqual(semaine({}, '2027-03-28').map(([d]) => d).at(-1), '2027-03-28');
  assert.deepEqual(semaine({}, '2027-03-29')[0][0], '2027-03-29');
});

test('sauvegarde : anciens fichiers acceptés, compteurs abîmés refusés, import sans double compte', () => {
  assert.deepEqual(lire('{"v":1,"meilleurs":{}}').compteurs, neufs());
  const p = { ...vide(), compteurs: noterLivraison(noterCoup(neufs(), J, 900), J) };
  assert.deepEqual(lire(ecrire(p)), p);
  for (const faux of [[], 3, { coups: -1 }, { coups: 1.5 }, { temps: 'x' }, { jours: { hier: 1 } }, { jours: { [J]: -1 } }]) {
    assert.throws(() => lire(JSON.stringify({ v: 1, meilleurs: {}, compteurs: faux })), /sauvegarde/i, JSON.stringify(faux));
  }
  assert.deepEqual(fusionner(p, p).compteurs, p.compteurs, 'réimporter le même fichier ne double rien');
  const deux = fusionnerCompteurs({ ...neufs(), coups: 5, jours: { a: 1 } }, { ...neufs(), coups: 3, affilee: 7, jours: { a: 4, b: 2 } });
  assert.deepEqual([deux.coups, deux.affilee, deux.jours], [5, 7, { a: 4, b: 2 }]);
  assert.equal(lireCompteurs({ inconnu: 1 }).inconnu, undefined);
});

test('nouveaux réglages : valeurs de départ, gardés, valeurs inconnues refusées', () => {
  const v = vide();
  assert.deepEqual([v.double, v.confirmerIndice, v.rideau, v.enchainer, v.gaucher, v.petites, v.animations, v.volume], [true, true, true, false, false, true, 'normales', 'moyen']);
  const p = { ...v, double: false, enchainer: true, animations: 'lentes', petites: false, volume: 'fort' };
  assert.deepEqual(lire(ecrire(p)), p);
  // « Coupées » n'existe plus : qui l'avait choisi garde un jeu sans mouvement, par les interrupteurs.
  const avant = lire(JSON.stringify({ ...JSON.parse(ecrire(v)), animations: 'coupees' }));
  assert.deepEqual([avant.animations, avant.petites, avant.rideau, avant.rideauLancement, avant.rideauDepot], ['normales', false, false, false, false]);
  for (const faux of [{ double: 1 }, { enchainer: 'oui' }, { animations: 'folles' }, { volume: 11 }]) {
    assert.throws(() => lire(JSON.stringify({ v: 1, meilleurs: {}, ...faux })), /sauvegarde/i, JSON.stringify(faux));
  }
});

test('huit semaines entières, du lundi au dimanche, changement d’heure et d’année compris', () => {
  const l = semaines({ '2027-01-02': 4, '2026-11-09': 2, '2026-11-08': 9 }, '2027-01-02', 8);
  assert.equal(l.length, 56);
  assert.deepEqual([l[0], l[55][0]], [['2026-11-09', 2], '2027-01-03']);
  assert.equal(l.reduce((n, [, x]) => n + x, 0), 6);
  assert.equal(new Set(semaines({}, '2027-03-31', 8).map(([d]) => d)).size, 56);
});

test('détails : cases et débuts de niveau comptés, gardés à l’import au plus grand des deux', () => {
  const a = noterDebut(noterGlissement(noterGlissement(neufs(), 2), -3), 'jeu/34');
  assert.deepEqual([a.cases, a.glisses, a.essais], [5, 2, { 'jeu/34': 1 }]);
  const b = noterDebut(noterDebut(neufs(), 'jeu/34'), 'jeu/34');
  assert.deepEqual(fusionnerCompteurs(a, b).essais, { 'jeu/34': 2 });
  assert.equal(lireCompteurs({ essais: { 'x/1': 1 } }), null);
  assert.deepEqual(lireCompteurs({}).essais, {});
});
