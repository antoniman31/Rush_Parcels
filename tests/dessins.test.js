import test from 'node:test';
import assert from 'node:assert/strict';
import { dessinCaisse, dessinExpress, variantes } from '../js/dessins.js';
import { CATEGORIES } from '../js/habillages.js';

const ids = (cle) => CATEGORIES.find((c) => c.cle === cle).choix.map((h) => h.id);

test('trois variantes différentes par habillage et par taille', () => {
  for (const id of ids('caisse')) {
    for (const long of [2, 3]) {
      assert.equal(new Set([0, 1, 2].map((v) => dessinCaisse(id, long, v, false))).size, 3, `${id} ${long}`);
    }
  }
});

test('les huit colis express diffèrent ; debout, le dessin est tourné', () => {
  assert.equal(new Set(ids('colis').map((id) => dessinExpress(id))).size, 8);
  assert.match(dessinCaisse('carton', 3, 0, false), /viewBox="0 0 180 56"/);
  assert.match(dessinCaisse('carton', 3, 0, true), /viewBox="0 0 56 180".*rotate\(90\)/s);
});

test('dans un niveau, les caisses d’une même taille alternent leurs variantes', () => {
  const pieces = [{ long: 2 }, { long: 2 }, { long: 3 }, { long: 2 }, { long: 1, fixe: true }, { long: 2 }, { long: 2 }];
  // La première pièce est le colis express, les palettes n'ont pas de variante.
  assert.deepEqual(variantes(pieces), [null, 0, 0, 1, null, 2, 0]);
});


test('carton : pas de pastille ronde rouge sur les adhésifs', () => {
  for (const variante of [0, 1, 2]) assert.doesNotMatch(dessinCaisse('carton', 2, variante, false), /<circle[^>]*fill="#c81e14"/);
});

test('second colis express : même habillage, couleurs inversées', async () => {
  const { dessinExpress: d, dessinSecond } = await import('../js/dessins.js');
  for (const id of ['orange', 'confidentiel', 'avion', 'medical', 'douane', 'danger', 'recommande', 'prioritaire']) {
    const [un, deux] = [d(id), dessinSecond(id)];
    assert.notEqual(deux, un, id);
    // Corps couleur papier, et la couleur de l'habillage passe sur l'adhésif.
    const fond = un.match(/fill="(#[0-9a-f]{6})"/)[1];
    assert.ok(!deux.startsWith(un.slice(0, un.indexOf(fond))) || deux.match(/fill="(#[0-9a-f]{6})"/)[1] !== fond, id);
    assert.ok(deux.includes(fond), id);
  }
});

test('colis express : huit constructions différentes, dans une boîte au trait des caisses', () => {
  // Sans les couleurs, deux colis seulement recolorés donneraient le même dessin.
  const nu = (d) => d.replace(/#[0-9a-f]{3,6}/g, '');
  assert.equal(new Set(ids('colis').map((id) => nu(dessinExpress(id)))).size, 8);
  for (const id of ids('colis')) assert.match(dessinExpress(id), /<rect x="1" y="1" width="116" height="54" fill="#[0-9a-f]{6}" rx="7" stroke="#[0-9a-f]{6}" stroke-width="2"/, id);
});
