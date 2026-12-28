import test from 'node:test';
import assert from 'node:assert/strict';
import { neuve, plafond, tirer, lireSerie } from '../js/sansfaute.js';

const lots = [{ cle: 'jeu/1', m: 2 }, { cle: 'jeu/2', m: 6 }, { cle: 'fra/1', m: 8 }, { cle: 'dou/9', m: 30 }];

test('tirage : sous le plafond du moment, jamais un colis déjà livré dans la série', () => {
  assert.equal(plafond(0), 6);
  assert.equal(plafond(3), 12);
  const tous = (serie) => new Set([0, 0.3, 0.6, 0.99].map((h) => tirer(lots, serie, () => h)));
  assert.deepEqual(tous(neuve()), new Set(['jeu/1', 'jeu/2']));
  assert.deepEqual(tous({ ...neuve(), n: 1, faits: ['jeu/1'] }), new Set(['jeu/2', 'fra/1']));
});

test('tirage : plus rien sous le plafond, le plus court des restants ; tout livré, on reprend dans tous', () => {
  assert.equal(tirer(lots, { ...neuve(), faits: ['jeu/1', 'jeu/2'] }, () => 0.99), 'fra/1');
  assert.ok(tirer(lots, { ...neuve(), faits: lots.map((l) => l.cle) }, () => 0));
});

test('une série neuve ne redonne pas le colis qui a arrêté la précédente', () => {
  assert.equal(tirer(lots, neuve('jeu/1'), () => 0), 'jeu/2');
});

test('série gardée : relue telle quelle, refusée au moindre écart', () => {
  const s = { n: 2, faits: ['jeu/1', 'fra/3'], ici: 'dou/4', fini: false };
  assert.deepEqual(lireSerie(JSON.stringify(s)), s);
  for (const abime of [null, '', 'x', '{}', JSON.stringify({ ...s, n: -1 }), JSON.stringify({ ...s, ici: 'jour/2' }), JSON.stringify({ ...s, faits: [3] }), JSON.stringify({ ...s, fini: 'non' })]) {
    assert.equal(lireSerie(abime), null, String(abime));
  }
});
