import test from 'node:test';
import assert from 'node:assert/strict';
import { lireNiveau, jouer, estResolu } from '../js/engine.js';
import { resoudre } from '../js/solver.js';
import { indice, direCoup, scoreRetenu, stock, indicesDesChapitres } from '../js/indice.js';
import { vide, lire, ecrire, fusionner } from '../js/progression.js';
import niveaux from '../levels.json' with { type: 'json' };

const L = (...r) => r.join('');
const VIDE = '......';

test('l’indice dit quelle caisse, où et en quels mots', () => {
  const p = lireNiveau(L(VIDE, VIDE, 'AA.B..', '...B..', VIDE, VIDE));
  const i = indice(p);
  assert.equal(i.piece, 1);
  assert.equal(estResolu(jouer(jouer(p, i), { piece: 0, delta: 4 })), true);
  assert.deepEqual(i.cible, jouer(p, i)[1]);
  assert.equal(i.nom, 'Caisse 1');
  assert.match(i.texte, /^\d cases? vers le (haut|bas)\.$/);
});

test('mode gaucher : le plateau retourné échange gauche et droite, pas haut et bas', () => {
  const pieces = lireNiveau(niveaux[0].g);
  const h = pieces.findIndex((p) => !p.vertical);
  const v = pieces.findIndex((p) => p.vertical);
  assert.match(direCoup(pieces, { piece: h, delta: 1 }, true).texte, /vers la gauche\.$/);
  assert.match(direCoup(pieces, { piece: h, delta: -1 }, true).texte, /vers la droite\.$/);
  assert.match(direCoup(pieces, { piece: h, delta: 1 }).texte, /vers la droite\.$/);
  assert.match(direCoup(pieces, { piece: v, delta: 1 }, true).texte, /vers le bas\.$/);
});

test('suivre les indices résout au minimum', () => {
  let p = lireNiveau(niveaux[39].g);
  const min = resoudre(p).length;
  let coups = 0;
  while (!estResolu(p)) {
    p = jouer(p, indice(p));
    coups += 1;
  }
  assert.equal(coups, min);
});

test('pas d’indice une fois le colis sorti', () => {
  assert.equal(indice(lireNiveau(L(VIDE, VIDE, '....AA', VIDE, VIDE, VIDE))), null);
});

test('avec indice, le score retenu ne peut pas valoir Express', () => {
  assert.equal(scoreRetenu(9, 9, false), 9);
  assert.equal(scoreRetenu(9, 9, true), 10);
  assert.equal(scoreRetenu(14, 9, true), 14);
});

test('stock d’indices : 3 au départ, plus ceux gagnés, jamais négatif', () => {
  assert.equal(stock(0, 0), 3);
  assert.equal(stock(3, 0), 0);
  assert.equal(stock(3, 2), 2);
  assert.equal(stock(9, 0), 0);
});

test('les indices dépensés sont sauvegardés, et un import ne les rend pas', () => {
  const p = { ...vide(), utilises: 2 };
  assert.equal(lire(ecrire(p)).utilises, 2);
  assert.equal(lire('{"v":1,"meilleurs":{}}').utilises, 0);
  assert.throws(() => lire('{"v":1,"meilleurs":{},"utilises":-1}'), /sauvegarde/i);
  assert.equal(fusionner(p, vide()).utilises, 2);
  assert.equal(fusionner(vide(), p).utilises, 2);
});

test('un indice tous les cinq Express d’un même chapitre : deux chapitres à quatre n’en donnent pas', () => {
  assert.equal(indicesDesChapitres([4, 4, 0]), 0);
  assert.equal(indicesDesChapitres([5, 12, 20]), 1 + 2 + 4);
});
