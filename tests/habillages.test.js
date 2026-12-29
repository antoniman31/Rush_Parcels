import test from 'node:test';
import assert from 'node:assert/strict';
import { CATEGORIES, ORDRE, GARDABLES, actif, ouvert, ouvertsAvant, nouveautes, assortir } from '../js/habillages.js';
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

test('un article ouvert sous l’ancien ordre le reste, même si son palier a reculé', () => {
  // Ordre du 28/12/2026 (1) : ce qu'il ouvrait à ce nombre d'Express et que le nouveau ouvre plus tard.
  assert.deepEqual([4, 5, 10].map((n) => ouvertsAvant(n, 1).sort()), [[], ['ambiance:froid'], ['ambiance:froid', 'ambiance:verrerie', 'caisse:frigo', 'colis:medical']]);
  // Tout ce qui était ouvert l'est encore, à chaque nombre d'Express possible.
  const avant = { caisse: ['carton', 'frigo', 'fragile', 'bois', 'conteneur', 'chimie', 'postal', 'bagage'], colis: ['orange', 'medical', 'prioritaire', 'confidentiel', 'douane', 'danger', 'recommande', 'avion'], ambiance: ['entrepot', 'froid', 'verrerie', 'menuiserie', 'port', 'labo', 'tri', 'aero'] };
  const paliers = { caisse: [0, 10, 25, 50, 75, 100, 150, 200], colis: [0, 10, 25, 50, 75, 100, 150, 200], ambiance: [0, 5, 10, 20, 30, 40, 60, 80] };
  for (let n = 0; n <= 210; n++) {
    const p = { ...vide(), gardes: ouvertsAvant(n, 1) };
    for (const { cle, choix } of CATEGORIES) for (const h of choix) if (n >= paliers[cle][avant[cle].indexOf(h.id)]) assert.ok(ouvert(p, cle, h, n), `${cle}:${h.id} à ${n}`);
  }
  const p = { ...vide(), caisse: 'frigo', gardes: ouvertsAvant(10, 1) };
  assert.equal(actif(p, 'caisse', 10).id, 'frigo');
  assert.equal(actif({ ...p, gardes: [] }, 'caisse', 10).id, 'carton');
  assert.deepEqual(ouvertsAvant(200, ORDRE), []);
  // La toute première collection ouvrait la Valise à 25.
  assert.ok(ouvertsAvant(25).includes('colis:avion'));
});

test('articles gardés : ancienne sauvegarde à compléter, import réuni, valeur inconnue refusée', () => {
  assert.equal(lire('{"v":1,"meilleurs":{}}').gardes, null);
  assert.deepEqual(vide().gardes, []);
  assert.deepEqual(lire(ecrire({ ...vide(), gardes: ['colis:avion'] })).gardes, ['colis:avion']);
  assert.deepEqual(fusionner({ ...vide(), gardes: ['colis:avion'] }, { ...vide(), gardes: ['caisse:fragile', 'colis:avion'] }).gardes, ['colis:avion', 'caisse:fragile']);
  for (const mauvais of ['"x"', '["colis:douane"]', '[3]', '["ambiance:tri"]']) assert.throws(() => lire(`{"v":1,"meilleurs":{},"gardes":${mauvais}}`), /sauvegarde/i);
});

test('assortir : caisses et colis du thème, seulement s’ils sont ouverts, avec le palier de ce qui manque', () => {
  const p = vide();
  assert.deepEqual(assortir(p, 'froid', 60), { famille: { caisse: 'frigo', colis: 'medical' }, porter: { caisse: 'frigo', colis: 'medical' }, manque: null });
  assert.deepEqual(assortir(p, 'port', 14), { famille: { caisse: 'conteneur', colis: 'douane' }, porter: {}, manque: { quoi: ['caisse', 'colis'], seuil: 15 } });
  // Un article gardé malgré son palier compte comme ouvert.
  assert.deepEqual(assortir({ ...p, gardes: ['colis:avion'] }, 'aero', 20), { famille: { caisse: 'bagage', colis: 'avion' }, porter: { colis: 'avion' }, manque: { quoi: ['caisse'], seuil: 25 } });
});

test('ordre de la collection : une sauvegarde dit lequel elle connaît, une valeur inconnue est refusée', () => {
  assert.equal(vide().ordre, ORDRE);
  assert.equal(lire('{"v":1,"meilleurs":{}}').ordre, 0); // d'avant les articles gardés
  assert.equal(lire('{"v":1,"meilleurs":{},"gardes":[]}').ordre, 1);
  assert.equal(lire(ecrire(vide())).ordre, ORDRE);
  for (const mauvais of ['-1', '9', '"x"', '1.5']) assert.throws(() => lire(`{"v":1,"meilleurs":{},"ordre":${mauvais}}`), /sauvegarde/i);
  assert.deepEqual(lire(ecrire({ ...vide(), gardes: GARDABLES })).gardes, GARDABLES);
});

test('nouveautés : un palier à la fois, caisses et colis ensemble, jamais un article déjà gardé', () => {
  const p = vide();
  const dit = (...a) => { const { seuil, articles } = nouveautes(...a); return [seuil, articles.map((h) => `${h.cle}:${h.id}`)]; };
  assert.deepEqual(dit(p, 4, 5), [5, ['caisse:postal', 'colis:recommande']]);
  assert.deepEqual(dit(p, 5, 9), [Infinity, []]);
  assert.deepEqual(dit(p, 5, 15), [10, ['ambiance:tri']], 'le plus bas d’abord');
  assert.deepEqual(dit({ ...p, gardes: ['caisse:frigo'] }, 54, 55), [55, ['colis:medical']]);
  assert.deepEqual(dit(p, 0, 0), [Infinity, []], 'rien d’offert au départ n’est une nouveauté');
});
