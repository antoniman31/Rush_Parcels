import test from 'node:test';
import assert from 'node:assert/strict';
import { PALIERS, avance, atteint, aAnnoncer, offrir, marque } from '../js/paliers.js';
import { vide, lire, ecrire, fusionner } from '../js/progression.js';
import { stock } from '../js/indice.js';

const avec = (livraisons, plus = {}) => { const p = vide(); return { ...p, compteurs: { ...p.compteurs, livraisons }, ...plus }; };

test('un mode tous les cinq colis, dans l’ordre choisi', () => {
  assert.deepEqual(PALIERS.map((p) => [p.id, p.seuil]), [['jour', 5], ['palettes', 10], ['chrono', 15], ['fragiles', 20], ['doubles', 25], ['sans', 30]]);
  assert.deepEqual([0, 4, 5, 14, 15, 30].map((n) => PALIERS.filter((x) => atteint(avec(n), x.id)).length), [0, 0, 1, 2, 3, 6]);
  assert.equal(atteint(vide(), 'tournees'), true, 'les tournées ne se ferment jamais');
});

test('les colis livrés avant les paliers comptent, même sur la version qui avait tout refermé', () => {
  const p = lire('{"v":1,"meilleurs":{"1":2},"palettes":{"1":3},"depart":87,"compteurs":{"livraisons":87}}');
  assert.equal(avance(p), 87);
  assert.ok(PALIERS.every(({ id }) => atteint(p, id)));
  assert.equal('depart' in p, false);
  assert.deepEqual(lire(ecrire(p)), p);
  // Le compteur de livraisons est plus récent que les premiers colis : les niveaux notés font alors foi.
  const vieux = lire(JSON.stringify({ v: 1, meilleurs: { 1: 2, 2: 2, 3: 4 }, palettes: { 1: 3 }, jour: { '2026-12-27': 9 }, compteurs: { livraisons: 2 } }));
  assert.equal(avance(vieux), 5);
});

test('aucune annonce pour un mode déjà joué', () => {
  const p = avec(87, { palettes: { 1: 3 }, jour: { '2026-12-27': 9 }, series: { 'tournees-1': 48000 }, sans: { tournees: 4 } });
  assert.equal(aAnnoncer(p).id, 'fragiles');
  assert.equal(aAnnoncer({ ...p, vus: [marque('fragiles')] }).id, 'doubles');
  assert.equal(aAnnoncer({ ...p, vus: [marque('fragiles'), marque('doubles')] }), undefined);
  assert.equal(aAnnoncer({ ...p, series: {}, vus: [marque('fragiles'), marque('doubles')] }).id, 'chrono');
});

test('une annonce à la fois, une seule fois, et 2 indices au premier colis du mode', () => {
  let p = avec(11);
  assert.equal(aAnnoncer(p).id, 'jour');
  p = { ...p, vus: [marque('jour')] };
  assert.equal(aAnnoncer(p).id, 'palettes');
  p = { ...p, vus: [...p.vus, marque('palettes')] };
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
  assert.equal(avance(p), 12);
  assert.deepEqual(p.cadeaux, ['jour']);
  assert.equal(avance(fusionner(vide(), avec(40))), 40);
});

test('paliers abîmés refusés', () => {
  for (const t of ['"cadeaux":["x"]', '"cadeaux":3']) assert.throws(() => lire(`{"v":1,"meilleurs":{},${t}}`), /illisible/, t);
});
