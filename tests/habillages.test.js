import test from 'node:test';
import assert from 'node:assert/strict';
import { CATEGORIES, actif } from '../js/habillages.js';
import { vide, lire, ecrire } from '../js/progression.js';

test('trois catégories de huit : habillages de 0 à 200 Express, thèmes de 0 à 80', () => {
  assert.deepEqual(CATEGORIES.map((c) => c.cle), ['caisse', 'colis', 'ambiance']);
  assert.deepEqual(CATEGORIES.map((c) => c.choix.map((h) => h.seuil)), [[0, 10, 25, 50, 75, 100, 150, 200], [0, 10, 25, 50, 75, 100, 150, 200], [0, 5, 10, 20, 30, 40, 60, 80]]);
});

test('un choix pas encore débloqué retombe sur celui offert', () => {
  const p = { ...vide(), caisse: 'frigo' };
  assert.equal(actif(p, 'caisse', 24).id, 'carton');
  assert.equal(actif(p, 'caisse', 25).id, 'frigo');
});

test('choix sauvegardés ; ancienne sauvegarde complétée ; valeur inconnue refusée', () => {
  const ancienne = lire('{"v":1,"meilleurs":{}}');
  assert.deepEqual([ancienne.caisse, ancienne.colis, ancienne.ambiance], ['carton', 'orange', 'entrepot']);
  assert.equal(lire(ecrire({ ...vide(), colis: 'avion' })).colis, 'avion');
  assert.throws(() => lire('{"v":1,"meilleurs":{},"ambiance":"x"}'), /sauvegarde/i);
});

test('les anciens thèmes retirés sont convertis, pas refusés', () => {
  assert.equal(lire('{"v":1,"meilleurs":{},"ambiance":"chantier"}').ambiance, 'verrerie');
  assert.equal(lire('{"v":1,"meilleurs":{},"ambiance":"foret"}').ambiance, 'menuiserie');
});

test('les anciens colis express retirés sont convertis, pas refusés', () => {
  assert.deepEqual(CATEGORIES[1].choix.map((h) => h.id), ['orange', 'confidentiel', 'avion', 'medical', 'douane', 'danger', 'recommande', 'prioritaire']);
  assert.equal(lire('{"v":1,"meilleurs":{},"colis":"cadeau"}').colis, 'confidentiel');
  assert.equal(lire('{"v":1,"meilleurs":{},"colis":"lingot"}').colis, 'medical');
});
