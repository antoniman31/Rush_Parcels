import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { lireNiveau, coupsPossibles, versTexte } from '../js/engine.js';
import { resoudre } from '../js/solver.js';
import { distances } from '../tools/generate.mjs';
import { vide, lire, ecrire, reussir, debloque, courant, fusionner } from '../js/progression.js';

const L = (...r) => r.join('');
const VIDE = '......';
const AVEC = L(VIDE, VIDE, 'AA.B..', '...B..', '...#..', VIDE);
const niveaux = JSON.parse(readFileSync(new URL('../levels-palettes.json', import.meta.url)));
const sansPalettes = (g) => g.replaceAll('#', '.');

test('une palette occupe sa case et ne bouge jamais', () => {
  const p = lireNiveau(AVEC);
  assert.equal(versTexte(p), AVEC);
  assert.equal(p[0].id, 'A');
  const fixe = p.findIndex((x) => x.fixe);
  assert.ok(fixe > 0);
  assert.ok(coupsPossibles(p).every((c) => c.piece !== fixe));
  // B ne peut plus descendre que d'une case vide : la palette l'arrête, il doit monter.
  assert.deepEqual(resoudre(p).map((c) => c.delta), [-2, 4]);
  assert.equal(distances(p, 1000).find((n) => versTexte(n.pieces) === AVEC).d, 2);
});

test('une palette devant la sortie est refusée', () => {
  assert.throws(() => lireNiveau(L(VIDE, VIDE, 'AA.#..', VIDE, VIDE, VIDE)), /sortie/);
});

test('100 niveaux à 1 ou 2 palettes, montée avec respiration, minimum exact', () => {
  assert.equal(niveaux.length, 100);
  assert.equal(new Set(niveaux.map((n) => n.g)).size, 100);
  const respire = (n) => n >= 10 && n <= 95 && n % 5 === 0;
  let dernier = 0;
  niveaux.forEach((n, i) => {
    const murs = n.g.split('#').length - 1;
    assert.ok(murs === 1 || murs === 2, `niveau ${i + 1}`);
    assert.equal(resoudre(lireNiveau(n.g))?.length, n.m, `niveau ${i + 1}`);
    if (respire(i + 1)) assert.ok(n.m < niveaux[i - 1].m && n.m < niveaux[i + 1].m, `niveau ${i + 1}`);
    else {
      assert.ok(n.m >= dernier, `niveau ${i + 1}`);
      dernier = n.m;
    }
  });
});

test('les palettes comptent : sans elles, le niveau serait plus court', () => {
  niveaux.forEach((n, i) => {
    assert.ok(resoudre(lireNiveau(sansPalettes(n.g))).length < n.m, `niveau ${i + 1}`);
  });
});

test('la progression des palettes est à part, ouverte au niveau 1', () => {
  let p = vide();
  assert.equal(debloque(p, 1, 'palettes'), true);
  assert.equal(debloque(p, 2, 'palettes'), false);
  p = reussir(p, 1, 5, 'palettes');
  assert.deepEqual([p.palettes[1], p.meilleurs[1]], [5, undefined]);
  assert.equal(courant(p, 20, 'palettes'), 2);
  assert.deepEqual(lire(ecrire(p)), p);
  assert.deepEqual(fusionner(vide(), p).palettes, { 1: 5 });
  // Les sauvegardes d'avant les palettes restent lisibles.
  assert.deepEqual(lire('{"v":1,"meilleurs":{"1":3}}').palettes, {});
  assert.throws(() => lire('{"v":1,"meilleurs":{},"palettes":{"1":0}}'), /sauvegarde/i);
});
