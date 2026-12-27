import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { lireNiveau, coupsPossibles, jouer, estResolu, versTexte } from '../js/engine.js';
import { resoudre } from '../js/solver.js';
import { noter, reprendre } from '../js/partie.js';
import { distances } from '../tools/generate.mjs';
import { vide, lire, ecrire, fusionner } from '../js/progression.js';

const L = (...r) => r.join('');
const VIDE = '......';
// « 2 » : le second colis express. Ses quais sont aux rangées 1 et 4 (à partir de 0).
const AVEC = L(VIDE, 'AA.B..', '...B..', VIDE, '22....', VIDE);
const niveaux = JSON.parse(readFileSync(new URL('../levels-doubles.json', import.meta.url)));

test('deux colis express : chacun part à son quai et libère ses cases', () => {
  let p = lireNiveau(AVEC);
  assert.deepEqual([p[0].id, p[1].id, p[0].y, p[1].y], ['A', '2', 1, 4]);
  p = jouer(p, { piece: 1, delta: 4 });
  assert.equal(p[1].parti, true);
  assert.equal(estResolu(p), false);
  assert.ok(!versTexte(p).includes('2'));
  assert.ok(coupsPossibles(p).every((c) => c.piece !== 1));
  assert.equal(resoudre(p).length, 2);
  for (const c of resoudre(p)) p = jouer(p, c);
  assert.equal(estResolu(p), true);
});

test('quais condamnés ou colis hors de leur rangée : refusés', () => {
  for (const t of [
    L(VIDE, 'AA.CC.', VIDE, VIDE, '22....', VIDE),
    L(VIDE, 'AA....', VIDE, VIDE, '22.CC.', VIDE),
    L(VIDE, VIDE, 'AA....', VIDE, '22....', VIDE),
    L(VIDE, 'AA....', VIDE, '22....', VIDE, VIDE),
  ]) assert.throws(() => lireNiveau(t), /niveau/i, t);
});

test('le générateur et le solveur trouvent le même minimum', () => {
  const loin = distances(lireNiveau(AVEC), 100000).find((n) => versTexte(n.pieces) === AVEC);
  assert.equal(loin.d, resoudre(lireNiveau(AVEC)).length);
});

test('une partie avec un colis déjà parti se reprend', () => {
  const depart = lireNiveau(AVEC);
  const apres = jouer(depart, { piece: 1, delta: 4 });
  const r = reprendre(noter({ cle: 'dou/1', g: AVEC, historique: [depart], pieces: apres, aide: false, paye: '' }), 'dou/1', AVEC);
  assert.equal(r.pieces[1].parti, true);
});

test('100 niveaux à deux colis, montée avec respiration, minimum exact', () => {
  assert.equal(niveaux.length, 100);
  assert.equal(new Set(niveaux.map((n) => n.g)).size, 100);
  const respire = (n) => n >= 10 && n <= 95 && n % 5 === 0;
  let dernier = 0;
  niveaux.forEach((n, i) => {
    assert.equal(n.g.split('2').length - 1, 2, `niveau ${i + 1}`);
    assert.equal(resoudre(lireNiveau(n.g))?.length, n.m, `niveau ${i + 1}`);
    if (!respire(i + 1)) {
      assert.ok(n.m >= dernier, `niveau ${i + 1}`);
      dernier = n.m;
    }
  });
});

test('progression des doubles : à part, anciennes sauvegardes acceptées', () => {
  const p = { ...vide(), doubles: { 1: 4 } };
  assert.deepEqual(lire(ecrire(p)), p);
  assert.deepEqual(fusionner(vide(), p).doubles, { 1: 4 });
  assert.deepEqual(lire('{"v":1,"meilleurs":{}}').doubles, {});
  assert.throws(() => lire('{"v":1,"meilleurs":{},"doubles":{"1":0}}'), /sauvegarde/i);
});
