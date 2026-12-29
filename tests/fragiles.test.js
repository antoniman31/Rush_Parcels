import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { lireNiveau, coupsPossibles, jouer, versTexte } from '../js/engine.js';
import { resoudre } from '../js/solver.js';
import { indice } from '../js/indice.js';
import { noter, reprendre } from '../js/partie.js';
import { vide, lire, ecrire, fusionner } from '../js/progression.js';

const L = (...r) => r.join('');
const VIDE = '......';
// « b » : la caisse fragile, en minuscule.
const AVEC = L(VIDE, VIDE, 'AA.b..', '...b..', VIDE, VIDE);
const niveaux = JSON.parse(readFileSync(new URL('../levels-fragiles.json', import.meta.url)));
const solide = (g) => g.replace(/[a-z]/g, (c) => c.toUpperCase());

test('la caisse fragile ne bouge qu’une fois', () => {
  const p = lireNiveau(AVEC);
  const b = p.findIndex((x) => x.fragile);
  assert.ok(b > 0 && p[0].id === 'A');
  const coup = coupsPossibles(p).find((c) => c.piece === b);
  const apres = jouer(p, coup);
  assert.equal(coupsPossibles(apres).filter((c) => c.piece === b).length, 0);
  // Position et usure comptent : revenue au même endroit ou non, une caisse usée n'est pas une caisse neuve.
  assert.notEqual(versTexte(apres), versTexte(lireNiveau(versTexte(apres).replace('*', 'b').replaceAll('*', 'b'))));
});

test('plateau sans issue : l’indice ne propose rien', () => {
  // La fragile montée d'une case barre encore la route et ne peut plus bouger.
  const p = lireNiveau(L(VIDE, VIDE, 'AA.b..', '...b..', VIDE, VIDE));
  const b = p.findIndex((x) => x.fragile);
  const coince = jouer(p, { piece: b, delta: -1 });
  assert.equal(resoudre(coince), null);
  assert.equal(indice(coince), null);
});

test('une partie avec caisse usée se reprend', () => {
  const g = niveaux[0].g;
  const depart = lireNiveau(g);
  const coup = resoudre(depart)[0];
  const apres = jouer(depart, coup);
  const r = reprendre(noter({ cle: 'fra/1', g, historique: [depart], pieces: apres, aide: false, paye: '' }), 'fra/1', g);
  assert.equal(versTexte(r.pieces), versTexte(apres));
});

// Plateaux gardés dont la caisse fragile a été changée pour devenir indispensable (choix d'Antoni, 29/12/2026) : leur minimum
// a baissé sur place, sans changer de numéro. Eux seuls échappent à la montée, et à la fragilité qui allonge la solution.
const RECHOISIS = new Set([1, 3, 5, 6, 22, 29, 31, 32, 44, 49, 55, 61, 68, 77, 78, 89, 90, 93]);

test('100 niveaux à une caisse fragile, par minimum croissant, et la fragilité compte', () => {
  assert.equal(niveaux.length, 100);
  assert.equal(new Set(niveaux.map((n) => n.g)).size, 100);
  let dernier = 0;
  const respire = (n) => n >= 10 && n <= 95 && n % 5 === 0;
  niveaux.forEach((n, i) => {
    assert.equal(n.g.match(/[a-z]/g).length >= 2, true, `niveau ${i + 1}`);
    assert.equal(new Set(n.g.match(/[a-z]/g)).size, 1, `niveau ${i + 1}`);
    assert.equal(resoudre(lireNiveau(n.g))?.length, n.m, `niveau ${i + 1}`);
    assert.ok(resoudre(lireNiveau(solide(n.g))).length < n.m || RECHOISIS.has(i + 1), `niveau ${i + 1}`);
    if (!respire(i + 1) && !RECHOISIS.has(i + 1)) {
      assert.ok(n.m >= dernier, `niveau ${i + 1}`);
      dernier = n.m;
    }
  });
});

// Figée à sa place de départ, la fragile doit rendre le niveau impossible : sinon elle ne sert que de mur.
test('sans déplacer la caisse fragile, aucun des 100 niveaux ne se finit', () => {
  const inutiles = niveaux.flatMap(({ g }, i) => (resoudre(lireNiveau(g).map((p) => (p.fragile ? { ...p, use: true } : p))) ? [i + 1] : []));
  assert.deepEqual(inutiles, []);
});

test('progression des fragiles : à part, anciennes sauvegardes acceptées', () => {
  const p = { ...vide(), fragiles: { 1: 4 } };
  assert.deepEqual(lire(ecrire(p)), p);
  assert.deepEqual(fusionner(vide(), p).fragiles, { 1: 4 });
  assert.deepEqual(lire('{"v":1,"meilleurs":{}}').fragiles, {});
  assert.throws(() => lire('{"v":1,"meilleurs":{},"fragiles":{"1":0}}'), /sauvegarde/i);
});
