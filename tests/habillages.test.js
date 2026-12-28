import test from 'node:test';
import assert from 'node:assert/strict';
import { CATEGORIES, actif, ouvert, ouvertsAvant, assortir } from '../js/habillages.js';
import { vide, lire, ecrire, fusionner } from '../js/progression.js';

test('trois catégories de huit : habillages de 0 à 200 Express, thèmes de 0 à 80', () => {
  assert.deepEqual(CATEGORIES.map((c) => c.cle), ['caisse', 'colis', 'ambiance']);
  assert.deepEqual(CATEGORIES.map((c) => c.choix.map((h) => h.seuil)), [[0, 10, 25, 50, 75, 100, 150, 200], [0, 10, 25, 50, 75, 100, 150, 200], [0, 5, 10, 20, 30, 40, 60, 80]]);
});

test('un choix pas encore débloqué retombe sur celui offert', () => {
  const p = { ...vide(), caisse: 'frigo' };
  assert.equal(actif(p, 'caisse', 9).id, 'carton');
  assert.equal(actif(p, 'caisse', 10).id, 'frigo');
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
  assert.deepEqual(CATEGORIES[1].choix.map((h) => h.id), ['orange', 'medical', 'prioritaire', 'confidentiel', 'douane', 'danger', 'recommande', 'avion']);
  assert.equal(lire('{"v":1,"meilleurs":{},"colis":"cadeau"}').colis, 'confidentiel');
  assert.equal(lire('{"v":1,"meilleurs":{},"colis":"lingot"}').colis, 'medical');
});

test('caisses et colis s’ouvrent dans l’ordre des thèmes', () => {
  const [caisses, colis, themes] = CATEGORIES.map((c) => c.choix.map((h) => h.id));
  assert.deepEqual(themes.map((t, i) => [t, caisses[i], colis[i]]), [
    ['entrepot', 'carton', 'orange'], ['froid', 'frigo', 'medical'], ['verrerie', 'fragile', 'prioritaire'], ['menuiserie', 'bois', 'confidentiel'],
    ['port', 'conteneur', 'douane'], ['labo', 'chimie', 'danger'], ['tri', 'postal', 'recommande'], ['aero', 'bagage', 'avion'],
  ]);
});

test('un article ouvert sous l’ancien ordre le reste, même si son palier a reculé', () => {
  assert.deepEqual([9, 10, 25].map(ouvertsAvant), [[], ['caisse:fragile', 'colis:confidentiel'], ['caisse:fragile', 'colis:confidentiel', 'colis:avion']]);
  const p = { ...vide(), colis: 'avion', gardes: ouvertsAvant(25) };
  const avion = CATEGORIES[1].choix.find((h) => h.id === 'avion');
  assert.equal(ouvert(p, 'colis', avion, 25), true);
  assert.equal(actif(p, 'colis', 25).id, 'avion');
  assert.equal(actif({ ...p, gardes: [] }, 'colis', 25).id, 'orange');
});

test('articles gardés : ancienne sauvegarde à compléter, import réuni, valeur inconnue refusée', () => {
  assert.equal(lire('{"v":1,"meilleurs":{}}').gardes, null);
  assert.deepEqual(vide().gardes, []);
  assert.deepEqual(lire(ecrire({ ...vide(), gardes: ['colis:avion'] })).gardes, ['colis:avion']);
  assert.deepEqual(fusionner({ ...vide(), gardes: ['colis:avion'] }, { ...vide(), gardes: ['caisse:fragile', 'colis:avion'] }).gardes, ['colis:avion', 'caisse:fragile']);
  for (const mauvais of ['"x"', '["colis:douane"]', '[3]']) assert.throws(() => lire(`{"v":1,"meilleurs":{},"gardes":${mauvais}}`), /sauvegarde/i);
});

test('assortir : caisses et colis du thème, seulement s’ils sont ouverts, avec le palier de ce qui manque', () => {
  const p = vide();
  assert.deepEqual(assortir(p, 'froid', 10), { famille: { caisse: 'frigo', colis: 'medical' }, porter: { caisse: 'frigo', colis: 'medical' }, manque: null });
  assert.deepEqual(assortir(p, 'port', 74), { famille: { caisse: 'conteneur', colis: 'douane' }, porter: {}, manque: { quoi: ['caisse', 'colis'], seuil: 75 } });
  // Un article gardé malgré son palier compte comme ouvert.
  assert.deepEqual(assortir({ ...p, gardes: ['colis:avion'] }, 'aero', 80), { famille: { caisse: 'bagage', colis: 'avion' }, porter: { colis: 'avion' }, manque: { quoi: ['caisse'], seuil: 200 } });
});
