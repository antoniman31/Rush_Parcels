import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { lireNiveau, versTexte } from '../js/engine.js';
import { resoudre } from '../js/solver.js';
import { hasard, distances, plateauAuHasard } from '../tools/generate.mjs';

test('même graine, même suite', () => {
  const a = hasard(7);
  const b = hasard(7);
  assert.deepEqual([a(), a(), a()], [b(), b(), b()]);
});

test('les plateaux tirés au hasard sont légaux', () => {
  const alea = hasard(1);
  for (let i = 0; i < 200; i++) lireNiveau(versTexte(plateauAuHasard(alea)));
});

test('les distances d’une famille de positions concordent avec le solveur', () => {
  const famille = distances(plateauAuHasard(hasard(3)), 20000);
  for (const { pieces, d } of famille.filter((_, i) => i % 97 === 0)) {
    assert.equal(resoudre(pieces).length, d);
  }
});

const niveaux = JSON.parse(readFileSync(new URL('../levels.json', import.meta.url)));

test('100 niveaux distincts, du plus simple au plus dur', () => {
  assert.equal(niveaux.length, 100);
  assert.equal(new Set(niveaux.map((n) => n.g)).size, 100);
  assert.ok(niveaux[0].m <= 3, 'le premier niveau doit être basique');
  for (let i = 1; i < niveaux.length; i++) assert.ok(niveaux[i].m >= niveaux[i - 1].m, `niveau ${i + 1}`);
});

test('le minimum annoncé de chaque niveau est exact', () => {
  niveaux.forEach((n, i) => assert.equal(resoudre(lireNiveau(n.g))?.length, n.m, `niveau ${i + 1}`));
});
