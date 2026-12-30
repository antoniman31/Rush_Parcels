import { test } from 'node:test';
import assert from 'node:assert/strict';
import { piste, pisteRecord, pisteSans, pisteCourse, pisteSolution } from '../js/piste.js';
import { bordereau, limite, seuilStandard } from '../js/notes.js';

test('piste : le colis reste dans la zone du tampon qu’on vise, et avance à chaque coup', () => {
  for (const min of [1, 2, 7, 17, 40]) {
    let avant = -1;
    for (let coups = 0; coups <= limite(min); coups++) {
      const { zones, x } = piste(coups, min, false);
      const rang = bordereau(coups, min, false).findIndex((z) => z.vise);
      assert.ok(x >= rang / 3 && x <= (rang + 1) / 3, `minimum ${min}, ${coups} coups : ${x}`);
      assert.ok(x > avant, `minimum ${min} : pas d’avancée au coup ${coups}`);
      assert.equal(zones.length, 3);
      avant = x;
    }
  }
});

test('piste : seuils courts, zones perdues, et Express perdu dès l’indice', () => {
  const { zones } = piste(8, 7, false);
  assert.deepEqual(zones.map((z) => [z.nom, z.texte]), [['Express', '7 max'], ['Standard', `${seuilStandard(7)} max`], ['Différé', '10 et plus']]);
  assert.deepEqual(zones.map((z) => z.perdu), [true, false, false]);
  const aide = piste(0, 7, true);
  assert.ok(aide.x >= 1 / 3, 'un indice sort le colis de la zone Express');
  assert.equal(aide.zones[0].perdu, true);
});

test('piste, minimum masqué : la course au record ne dépend que du record', () => {
  assert.deepEqual(pisteRecord(5, undefined).zones.map((z) => z.nom), ['Premier essai']);
  assert.equal(pisteRecord(5, undefined).x, 0);
  assert.equal(pisteRecord(0, 18).x, 0);
  assert.ok(pisteRecord(18, 18).x < 0.8 && pisteRecord(19, 18).x > 0.8);
  assert.equal(pisteRecord(99, 18).x, 1);
  assert.equal(pisteRecord(5, 18).zones[0].nom, 'Ton record\u00a0: 18');
});

test('piste du Sans faute : masquée, elle ne trahit pas le minimum', () => {
  assert.deepEqual(pisteSans(2, 8, false).zones.map((z) => [z.nom, z.texte]), [['Express', '8 max'], ['Raté', 'une vie']]);
  assert.ok(pisteSans(8, 8, false).x < 0.75 && pisteSans(9, 8, false).x >= 0.75);
  assert.equal(pisteSans(2, 8, true).x, pisteSans(9, 8, true).x);
  assert.doesNotMatch(JSON.stringify(pisteSans(2, 8, true)), /8/);
});

test('piste du camion et de la solution', () => {
  const c = pisteCourse(2, ['0:12', '0:15'], 5);
  assert.deepEqual(c.zones.map((z) => z.nom), ['0:12', '0:15', 'ici', '4', '5']);
  assert.deepEqual(c.zones.map((z) => Boolean(z.vise)), [false, false, true, false, false]);
  assert.equal(c.x, 0.5);
  assert.equal(pisteSolution(0, 4).x, 0);
  assert.equal(pisteSolution(4, 4).x, 1);
  assert.deepEqual([pisteSolution(1, 4, 7), pisteSolution(1, 4)].map((p) => p.zones[0].nom), ['Ton record\u00a0: 7', 'Solution']);
});

test('piste du camion : un colis raté est barré, le suivant prend sa place une fois le jeu repris', () => {
  const arret = pisteCourse(1, ['0:14', '0:44'], 5, [2]);
  assert.deepEqual(arret.zones.map((z) => [z.id, z.nom]), [['express', '0:14'], ['manque', 'raté'], ['vide', '3'], ['vide', '4'], ['vide', '5']]);
  assert.equal(arret.x, 0.3);
  const reprise = pisteCourse(2, ['0:14', '0:44'], 5, [2]);
  assert.deepEqual(reprise.zones.map((z) => [z.id, z.nom]), [['express', '0:14'], ['manque', 'raté'], ['vide', 'ici'], ['vide', '4'], ['vide', '5']]);
});
