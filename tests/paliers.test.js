import test from 'node:test';
import assert from 'node:assert/strict';
import { PALIERS, RUSH_MANQUES, VISITABLES, toutLivre, atteint, aAnnoncer, offrir, marque, visite, nouveau, rushOuvert } from '../js/paliers.js';
import { PAR_TOURNEE } from '../js/tournees.js';
import { CATEGORIES, nouveautes } from '../js/habillages.js';
import { depotOuvert, SEUIL_DEPOT } from '../js/depots.js';
import { vide, lire, ecrire, fusionner } from '../js/progression.js';
import { stock } from '../js/indice.js';

const avec = (livraisons, plus = {}) => { const p = vide(); return { ...p, compteurs: { ...p.compteurs, livraisons }, ...plus }; };

test('les modes puis les missions avant la fin du premier chapitre, jamais au palier d’un article', () => {
  assert.deepEqual(PALIERS.map((p) => [p.id, p.seuil]), [['jour', 2], ['palettes', 4], ['fragiles', 8], ['doubles', 12], ['chrono', 16], ['sans', 19]]);
  // Au 20e colis d’un même mode, le chapitre fini doit agrandir des missions déjà ouvertes : sinon le palier ne se voit pas.
  assert.ok(PALIERS.every((p) => p.seuil < PAR_TOURNEE));
  const articles = CATEGORIES.flatMap((c) => c.choix.map((h) => h.seuil));
  assert.deepEqual([...PALIERS.map((p) => p.seuil), 20, SEUIL_DEPOT].filter((n) => articles.includes(n) && n !== 20), []);
  assert.deepEqual([0, 1, 2, 11, 12, 19].map((n) => PALIERS.filter((x) => atteint(avec(n), x.id)).length), [0, 0, 1, 3, 4, 6]);
  assert.equal(atteint(vide(), 'tournees'), true, 'les tournées ne se ferment jamais');
});

test('les colis livrés avant les paliers comptent, même sur la version qui avait tout refermé', () => {
  const p = lire('{"v":1,"meilleurs":{"1":2},"palettes":{"1":3},"depart":87,"compteurs":{"livraisons":87}}');
  assert.equal(toutLivre(p), 87);
  assert.ok(PALIERS.every(({ id }) => atteint(p, id)));
  assert.equal('depart' in p, false);
  assert.deepEqual(lire(ecrire(p)), p);
  // Le compteur de livraisons est plus récent que les premiers colis : les niveaux notés font alors foi.
  const vieux = lire(JSON.stringify({ v: 1, meilleurs: { 1: 2, 2: 2, 3: 4 }, palettes: { 1: 3 }, jour: { '2026-12-27': 9 }, compteurs: { livraisons: 2 } }));
  assert.equal(toutLivre(vieux), 5);
});

test('aucune annonce pour un mode déjà joué', () => {
  const p = avec(87, { palettes: { 1: 3 }, jour: { '2026-12-27': 9 }, series: { 'tournees-1': 48000 }, sans: { tournees: 4 } });
  assert.equal(aAnnoncer(p).id, 'fragiles');
  assert.equal(aAnnoncer({ ...p, vus: [marque('fragiles')] }).id, 'doubles');
  assert.equal(aAnnoncer({ ...p, vus: [marque('fragiles'), marque('doubles')] }).id, 'refs', 'rien à ouvrir : les réf se présentent');
  assert.equal(aAnnoncer({ ...p, refs: ['dc-2'], vus: [marque('fragiles'), marque('doubles')] }), undefined, 'déjà trouvée : rien à dire');
  assert.equal(aAnnoncer({ ...p, series: {}, vus: [marque('fragiles'), marque('doubles')] }).id, 'chrono');
});

test('une annonce à la fois, une seule fois, et 2 indices au premier colis du mode', () => {
  let p = avec(11);
  assert.equal(aAnnoncer(p).id, 'jour');
  p = { ...p, vus: [marque('jour')] };
  assert.equal(aAnnoncer(p).id, 'palettes');
  p = { ...p, vus: [...p.vus, marque('palettes')] };
  assert.equal(aAnnoncer(p).id, 'fragiles');
  p = { ...p, vus: [...p.vus, marque('fragiles')] };
  assert.equal(aAnnoncer(p).id, 'refs');
  p = { ...p, vus: [...p.vus, 'tuto-refs'] };
  assert.equal(aAnnoncer(p), undefined);
  assert.equal(offrir(p, 'chrono'), p, 'mode encore fermé : pas de cadeau');
  const q = offrir(p, 'palettes');
  assert.deepEqual(q.cadeaux, ['palettes']);
  assert.equal(offrir(q, 'palettes'), q, 'une seule fois');
  assert.equal(stock(0, 0, q.cadeaux.length), 5);
  assert.deepEqual(lire(ecrire(q)), q);
});

test('importer ne referme pas un mode ouvert et n’en offre pas deux fois', () => {
  const p = fusionner(avec(12, { cadeaux: ['jour'] }), avec(9, { cadeaux: ['jour'] }));
  assert.equal(toutLivre(p), 12);
  assert.deepEqual(p.cadeaux, ['jour']);
  assert.equal(toutLivre(fusionner(vide(), avec(40))), 40);
});

test('paliers abîmés refusés', () => {
  for (const t of ['"cadeaux":["x"]', '"cadeaux":3']) assert.throws(() => lire(`{"v":1,"meilleurs":{},${t}}`), /illisible/, t);
});

test('le rush s’ouvre à quatre colis sans Express dans un chapitre, ou au premier chapitre fini, et reste ouvert', () => {
  const chapitre = (debut, n = 20) => Object.fromEntries(Array.from({ length: n }, (_, i) => [debut + i, 9]));
  assert.equal(rushOuvert({ ...vide(), meilleurs: { ...chapitre(1, 19), ...chapitre(21, 19) } }), false, 'deux chapitres entamés');
  for (const champ of ['meilleurs', 'palettes', 'fragiles', 'doubles']) assert.equal(rushOuvert({ ...vide(), [champ]: chapitre(41) }), true, champ);
  assert.equal(rushOuvert({ ...vide(), palettes: chapitre(101) }), true);
  assert.equal(RUSH_MANQUES, 4);
  assert.deepEqual([3, 4].map((n) => rushOuvert(vide(), n)), [false, true]);
  assert.equal(aAnnoncer(vide(), 4).id, 'rush');
  assert.equal(rushOuvert({ ...vide(), vus: [marque('rush')] }, 0), true, 'tout repassé en Express : il ne se referme pas');
});

test('« Nouveau » : ouvert mais jamais visité ; une visite ou un colis déjà livré suffit', () => {
  assert.deepEqual(VISITABLES, [...PALIERS.map(({ id }) => id), 'collection', 'depot-2']);
  for (const id of VISITABLES) assert.deepEqual([nouveau(vide(), id), nouveau({ ...vide(), vus: [visite(id)] }, id)], [true, false], id);
  assert.equal(nouveau({ ...vide(), palettes: { 1: 9 } }, 'palettes'), false);
  assert.equal(nouveau(vide(), 'tournees'), false, 'le mode de départ n’est jamais nouveau');
  assert.deepEqual(lire(ecrire({ ...vide(), vus: VISITABLES.map(visite) })).vus, VISITABLES.map(visite));
});

// La frise validée par Antoni, jouée livraison par livraison par des joueurs tirés au sort (graine fixe).
test('frise : le Dépôt 2 après tous les modes du premier, une seule annonce par livraison, rien d’oublié', () => {
  let graine = 7;
  const hasard = () => { graine = (graine * 48271) % 2147483647; return graine / 2147483647; };
  const CHAMPS = [['meilleurs', null], ['palettes', 'palettes'], ['fragiles', 'fragiles'], ['doubles', 'doubles']];
  for (let partie = 0; partie < 60; partie++) {
    const [envie, adresse] = [CHAMPS.map(() => 0.2 + 0.8 * hasard()), 0.3 + 0.7 * hasard()];
    let p = vide(); let express = 0; let dits = 0; const ordre = []; const rates = {};
    for (let livraison = 1; livraison <= 900 && ordre.filter((x) => !x.startsWith('article')).length < 9; livraison++) {
      const ouverts = CHAMPS.map(([, id], i) => (!id || atteint(p, id) ? envie[i] : 0));
      let t = hasard() * ouverts.reduce((a, b) => a + b, 0);
      const k = Math.max(0, ouverts.findIndex((x) => (t -= x) <= 0));
      const champ = CHAMPS[k][0];
      p = { ...p, [champ]: { ...p[champ], [Object.keys(p[champ]).length + 1]: 9 }, compteurs: { ...p.compteurs, livraisons: livraison } };
      const chapitre = `${champ}-${Math.ceil(Object.keys(p[champ]).length / 20)}`;
      if (hasard() < adresse) express += 1; else rates[chapitre] = (rates[chapitre] ?? 0) + 1;
      const nouveau = aAnnoncer(p, Math.max(0, ...Object.values(rates)));
      const { seuil, articles } = nouveautes(dits, express);
      if (nouveau) { ordre.push(nouveau.id); p = { ...p, vus: [...p.vus, nouveau.vu ?? marque(nouveau.id)] }; } else if (articles.length) { ordre.push(`article-${seuil}`); dits = seuil; }
      if (depotOuvert(p, 2)) assert.ok(PALIERS.every(({ id }) => atteint(p, id)), `partie ${partie} : Dépôt 2 trop tôt`);
    }
    const modes = ordre.filter((x) => !x.startsWith('article'));
    assert.deepEqual(modes.filter((x) => !['rush', 'depot-2', 'refs'].includes(x)), PALIERS.map(({ id }) => id), `partie ${partie}`);
    assert.equal(modes.length, 9, `partie ${partie} : ${modes}`);
    assert.equal(new Set(ordre).size, ordre.length);
  }
});
