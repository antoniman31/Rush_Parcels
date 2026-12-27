import test from 'node:test';
import assert from 'node:assert/strict';
import { dessinCaisse, dessinExpress, variantes, dessinCamion } from '../js/dessins.js';
import { CATEGORIES } from '../js/habillages.js';

const ids = (cle) => CATEGORIES.find((c) => c.cle === cle).choix.map((h) => h.id);

test('trois variantes différentes par habillage et par taille', () => {
  for (const id of ids('caisse')) {
    for (const long of [2, 3]) {
      assert.equal(new Set([0, 1, 2].map((v) => dessinCaisse(id, long, v, false))).size, 3, `${id} ${long}`);
    }
  }
});

test('les quatre colis express diffèrent ; debout, le dessin est tourné', () => {
  assert.equal(new Set(ids('colis').map((id) => dessinExpress(id))).size, 4);
  assert.match(dessinCaisse('carton', 3, 0, false), /viewBox="0 0 180 56"/);
  assert.match(dessinCaisse('carton', 3, 0, true), /viewBox="0 0 56 180".*rotate\(90\)/s);
});

test('dans un niveau, les caisses d’une même taille alternent leurs variantes', () => {
  const pieces = [{ long: 2 }, { long: 2 }, { long: 3 }, { long: 2 }, { long: 1, fixe: true }, { long: 2 }, { long: 2 }];
  // La première pièce est le colis express, les palettes n'ont pas de variante.
  assert.deepEqual(variantes(pieces), [null, 0, 0, 1, null, 2, 0]);
});

test('le camion emporte le colis express choisi', () => {
  assert.match(dessinCamion('avion'), /PAR AVION/);
  assert.notEqual(dessinCamion('cadeau'), dessinCamion('orange'));
});

test('carton : pas de pastille ronde rouge sur les adhésifs', () => {
  for (const variante of [0, 1, 2]) assert.doesNotMatch(dessinCaisse('carton', 2, variante, false), /<circle[^>]*fill="#c81e14"/);
});
