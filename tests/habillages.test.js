import test from 'node:test';
import assert from 'node:assert/strict';
import { CATEGORIES, actif, ouvert, nouveautes, assortir } from '../js/habillages.js';
import { vide, lire, ecrire, fusionner } from '../js/progression.js';

test('trois catégories de huit : caisses et colis de 0 à 90 Express, thèmes de 0 à 100', () => {
  assert.deepEqual(CATEGORIES.map((c) => c.cle), ['caisse', 'colis', 'ambiance']);
  assert.deepEqual(CATEGORIES.map((c) => c.choix.map((h) => h.seuil)), [[0, 5, 15, 25, 40, 55, 70, 90], [0, 5, 15, 25, 40, 55, 70, 90], [0, 10, 20, 30, 45, 60, 80, 100]]);
});

test('un choix pas encore débloqué retombe sur celui offert', () => {
  const p = { ...vide(), caisse: 'frigo' };
  assert.equal(actif(p, 'caisse', 54).id, 'carton');
  assert.equal(actif(p, 'caisse', 55).id, 'frigo');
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
  assert.deepEqual(CATEGORIES[1].choix.map((h) => h.id), ['orange', 'recommande', 'douane', 'avion', 'danger', 'medical', 'prioritaire', 'confidentiel']);
  assert.equal(lire('{"v":1,"meilleurs":{},"colis":"cadeau"}').colis, 'confidentiel');
  assert.equal(lire('{"v":1,"meilleurs":{},"colis":"lingot"}').colis, 'medical');
});

test('caisses et colis s’ouvrent dans l’ordre des thèmes', () => {
  const [caisses, colis, themes] = CATEGORIES.map((c) => c.choix.map((h) => h.id));
  assert.deepEqual(themes.map((t, i) => [t, caisses[i], colis[i]]), [
    ['entrepot', 'carton', 'orange'], ['tri', 'postal', 'recommande'], ['port', 'conteneur', 'douane'], ['aero', 'bagage', 'avion'],
    ['labo', 'chimie', 'danger'], ['froid', 'frigo', 'medical'], ['verrerie', 'fragile', 'prioritaire'], ['menuiserie', 'bois', 'confidentiel'],
  ]);
  // Le thème juste après ses caisses et son colis, jamais avant (demande d'Antoni).
  for (let i = 1; i < 8; i++) { const [c, k, t] = CATEGORIES.map((x) => x.choix[i].seuil); assert.ok(c === k && c < t && (i === 7 || t < CATEGORIES[0].choix[i + 1].seuil), `rang ${i}`); }
});

test('seul le nombre d’Express ouvre un article : une ancienne liste d’articles gardés est oubliée', () => {
  const p = lire('{"v":1,"meilleurs":{},"caisse":"fragile","ordre":2,"gardes":["caisse:fragile","ambiance:froid"]}');
  assert.deepEqual(['gardes', 'ordre'].filter((k) => k in p || k in vide() || k in lire(ecrire(p))), []);
  for (const { cle, choix } of CATEGORIES) for (const h of choix) for (const n of [0, h.seuil - 1, h.seuil]) assert.equal(ouvert(h, n), n >= h.seuil, `${cle}:${h.id} à ${n}`);
  assert.equal(actif(p, 'caisse', 69).id, 'carton');
  assert.equal(actif(p, 'caisse', 70).id, 'fragile');
  // Une vieille valeur, même abîmée, ne fait plus refuser la sauvegarde : elle n'est plus lue.
  assert.equal(lire('{"v":1,"meilleurs":{},"gardes":"x","ordre":9}').v, 1);
  assert.equal('gardes' in fusionner(vide(), p), false);
});

test('assortir : caisses et colis du thème, seulement s’ils sont ouverts, avec le palier de ce qui manque', () => {
  const p = vide();
  assert.deepEqual(assortir('froid', 60), { famille: { caisse: 'frigo', colis: 'medical' }, porter: { caisse: 'frigo', colis: 'medical' }, manque: null });
  assert.deepEqual(assortir('port', 14), { famille: { caisse: 'conteneur', colis: 'douane' }, porter: {}, manque: { quoi: ['caisse', 'colis'], seuil: 15 } });
});

test('nouveautés : un palier à la fois, caisses et colis ensemble', () => {
  const dit = (...a) => { const { seuil, articles } = nouveautes(...a); return [seuil, articles.map((h) => `${h.cle}:${h.id}`)]; };
  assert.deepEqual(dit(4, 5), [5, ['caisse:postal', 'colis:recommande']]);
  assert.deepEqual(dit(5, 9), [Infinity, []]);
  assert.deepEqual(dit(5, 15), [10, ['ambiance:tri']], 'le plus bas d’abord');
  assert.deepEqual(dit(0, 0), [Infinity, []], 'rien d’offert au départ n’est une nouveauté');
});
