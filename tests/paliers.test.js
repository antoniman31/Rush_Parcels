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

test('une sauvegarde d’avant les paliers se referme sans rien perdre', () => {
  const p = lire('{"v":1,"meilleurs":{"1":2},"palettes":{"1":3},"compteurs":{"livraisons":87}}');
  assert.equal(p.depart, 87);
  assert.equal(avance(p), 0);
  assert.deepEqual([p.meilleurs, p.palettes], [{ 1: 2 }, { 1: 3 }]);
  assert.equal(atteint({ ...p, compteurs: { ...p.compteurs, livraisons: 97 } }, 'palettes'), true);
  assert.deepEqual(lire(ecrire(p)), p);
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
  const ici = avec(12, { depart: 2, cadeaux: ['jour'] });
  const fichier = avec(90, { depart: 87, cadeaux: ['jour'] });
  const p = fusionner(ici, fichier);
  assert.equal(avance(p), 10);
  assert.deepEqual(p.cadeaux, ['jour']);
  assert.equal(avance(fusionner(vide(), avec(40, { depart: 40 }))), 0);
});

test('paliers abîmés refusés', () => {
  for (const t of ['"depart":-1', '"depart":"3"', '"cadeaux":["x"]', '"cadeaux":3']) assert.throws(() => lire(`{"v":1,"meilleurs":{},${t}}`), /illisible/, t);
});
