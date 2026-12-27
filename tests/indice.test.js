import test from 'node:test';
import assert from 'node:assert/strict';
import { lireNiveau, jouer, estResolu } from '../js/engine.js';
import { resoudre } from '../js/solver.js';
import { indice, scoreRetenu } from '../js/indice.js';
import niveaux from '../levels.json' with { type: 'json' };

const L = (...r) => r.join('');
const VIDE = '......';

test('l’indice dit quelle caisse, où et en quels mots', () => {
  const p = lireNiveau(L(VIDE, VIDE, 'AA.B..', '...B..', VIDE, VIDE));
  const i = indice(p);
  assert.equal(i.piece, 1);
  assert.equal(estResolu(jouer(jouer(p, i), { piece: 0, delta: 4 })), true);
  assert.deepEqual(i.cible, jouer(p, i)[1]);
  assert.match(i.texte, /^Caisse 1 : \d cases? vers le (haut|bas)\.$/);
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
