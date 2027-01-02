import test from 'node:test';
import assert from 'node:assert/strict';
import { vide, lire, ecrire, reussir, debloque, courant, fusionner, noterEssai, rappelDu, dorigine } from '../js/progression.js';
import { secousses } from '../js/effets.js';

test('au départ, seul le niveau 1 est ouvert', () => {
  const p = vide();
  assert.equal(debloque(p, 1), true);
  assert.equal(debloque(p, 2), false);
  assert.equal(courant(p, 100), 1);
});

test('réussir un niveau ouvre le suivant et garde le meilleur score', () => {
  let p = reussir(vide(), 1, 5);
  assert.equal(debloque(p, 2), true);
  p = reussir(p, 1, 9);
  assert.equal(p.meilleurs[1], 5);
  p = reussir(p, 1, 2);
  assert.equal(p.meilleurs[1], 2);
  assert.equal(courant(p, 100), 2);
});

test('écrire puis lire rend la même progression', () => {
  const p = { ...reussir(vide(), 1, 3), theme: 'sombre' };
  assert.deepEqual(lire(ecrire(p)), p);
});

test('une sauvegarde abîmée ou étrangère est refusée', () => {
  for (const t of ['', 'x', 'null', '[]', '{}', '{"v":2,"meilleurs":{}}', '{"v":1,"meilleurs":[]}',
    '{"v":1,"meilleurs":{"0":3}}', '{"v":1,"meilleurs":{"1":-1}}', '{"v":1,"meilleurs":{"1":"3"}}',
    '{"v":1,"meilleurs":{},"theme":"rose"}']) {
    assert.throws(() => lire(t), /sauvegarde/i, t);
  }
});

test('importer ne fait jamais perdre un résultat', () => {
  const ici = reussir(reussir(vide(), 1, 4), 2, 8);
  const fichier = reussir(reussir(vide(), 1, 3), 3, 6);
  assert.deepEqual(fusionner(ici, fichier).meilleurs, { 1: 3, 2: 8, 3: 6 });
});

test('consignes vues : gardées, réunies à l’import, et les inconnues refusées', () => {
  assert.deepEqual(lire(ecrire({ ...vide(), vus: ['tuto'] })).vus, ['tuto']);
  assert.deepEqual(fusionner({ ...vide(), vus: ['tuto'] }, { ...vide(), vus: ['dou'] }).vus, ['tuto', 'dou']);
  assert.throws(() => lire(ecrire({ ...vide(), vus: ['nimporte'] })));
});

test('premier usage : daté une fois, depuis le plus ancien colis du jour sinon aujourd’hui ; l’import garde le plus ancien', async () => {
  const { dater } = await import('../js/progression.js');
  assert.equal(dater(vide(), '2027-03-02').depuis, '2027-03-02');
  assert.equal(dater({ ...vide(), jour: { '2027-02-10': 4, '2027-01-05': 6 } }, '2027-03-02').depuis, '2027-01-05');
  assert.equal(dater({ ...vide(), depuis: '2027-01-01' }, '2027-03-02').depuis, '2027-01-01');
  assert.equal(lire(ecrire({ ...vide(), depuis: '2027-01-01' })).depuis, '2027-01-01');
  assert.throws(() => lire('{"v":1,"meilleurs":{},"depuis":"hier"}'), /sauvegarde/i);
  assert.equal(fusionner({ ...vide(), depuis: '2027-03-01' }, { ...vide(), depuis: '2027-01-01' }).depuis, '2027-01-01');
  assert.equal(fusionner({ ...vide(), depuis: '2027-03-01' }, vide()).depuis, '2027-03-01');
});

test('records de « Sans faute » : un par mode, le meilleur à l’import, une valeur trafiquée est refusée', () => {
  assert.deepEqual(lire('{"v":1,"meilleurs":{}}').sans, {});
  assert.deepEqual(fusionner({ ...vide(), sans: { tournees: 4, palettes: 9 } }, { ...vide(), sans: { tournees: 7, palettes: 2 } }).sans, { tournees: 7, palettes: 9 });
  for (const sans of ['4', '{"tournees":-1}', '{"tournees":101}', '{"tournees":0}', '{"pirate":3}', '[]']) assert.throws(() => lire(`{"v":1,"meilleurs":{},"sans":${sans}}`), sans);
});

test('sans faute : les cinq derniers essais de chaque mode, gardés, vérifiés et fusionnés', () => {
  assert.deepEqual(lire('{"v":1,"meilleurs":{}}').essais, {});
  let p = vide();
  for (let i = 1; i <= 7; i++) p = noterEssai(p, 'palettes', i, i * 1000);
  assert.deepEqual(p.essais.palettes.map((e) => e.n), [7, 6, 5, 4, 3], 'le plus récent d’abord');
  assert.deepEqual(lire(ecrire(p)).essais, p.essais);
  const fichier = noterEssai(noterEssai(vide(), 'palettes', 60, 6500), 'doubles', 0, 1);
  const tout = fusionner(p, fichier).essais;
  assert.deepEqual(tout.palettes.map((e) => e.n), [7, 60, 6, 5, 4]);
  assert.deepEqual(tout.doubles, [{ n: 0, t: 1 }]);
  assert.deepEqual(fusionner(p, p).essais, p.essais, 'réimporter ne double rien');
  const un = '{"n":1,"t":1}';
  for (const essais of ['4', '[]', '{"pirate":[]}', '{"palettes":3}', '{"palettes":[null]}', '{"palettes":[{"n":101,"t":1}]}', '{"palettes":[{"n":-1,"t":1}]}', '{"palettes":[{"n":1,"t":"x"}]}', '{"palettes":[{"n":1,"t":9e15}]}', `{"palettes":[${Array(6).fill(un)}]}`]) {
    assert.throws(() => lire(`{"v":1,"meilleurs":{},"essais":${essais}}`), /illisible/, essais);
  }
});

test('rappel de sauvegarde : trente jours après le dernier export, « Plus tard » ou le premier jour', () => {
  assert.equal(rappelDu('2027-02-01', {}, '2027-01-02'), true);
  assert.equal(rappelDu('2027-02-01', {}, '2027-01-03'), false);
  assert.equal(rappelDu('2027-02-01', { exporte: '2027-01-20' }, '2026-01-01'), false);
  assert.equal(rappelDu('2027-02-01', { vu: '2027-01-20', exporte: '2026-01-01' }, ''), false);
  assert.equal(rappelDu('2027-02-01', {}, ''), false);
});

test('indice « Auto » : « Manuel » au départ, gardé, remis par les réglages d’origine ; autre valeur refusée', () => {
  const { coupIndice, ...ancienne } = vide();
  assert.equal(coupIndice, 'manuel');
  assert.equal(lire(JSON.stringify(ancienne)).coupIndice, 'manuel');
  const p = { ...vide(), coupIndice: 'auto' };
  assert.equal(lire(JSON.stringify(p)).coupIndice, 'auto');
  assert.equal(dorigine(p, false).coupIndice, 'manuel');
  assert.throws(() => lire(JSON.stringify({ ...vide(), coupIndice: 'x' })));
});

test('réglages d’origine : goûts au départ, habillage sur demande, scores intacts ; choix inconnus refusés', () => {
  const p = { ...vide(), meilleurs: { 1: 3 }, gaucher: true, appui: 'long', ambiance: 'menuiserie', depuis: '2027-01-01' };
  assert.deepEqual([dorigine(p, false).gaucher, dorigine(p, false).appui, dorigine(p, false).ambiance, dorigine(p, false).depuis, dorigine(p, false).meilleurs], [false, 'normal', 'menuiserie', '2027-01-01', { 1: 3 }]);
  assert.equal(dorigine(p, true).ambiance, vide().ambiance);
  for (const faux of [{ appui: 'x' }, { vibrations: 'x' }, { ouvrir: 'x' }, { discretes: 'oui' }]) assert.throws(() => lire(JSON.stringify({ ...vide(), ...faux })));
});

test('vibrations longues : les secousses s’allongent, pas les silences', () => {
  assert.equal(secousses(12, false), 12);
  assert.deepEqual(secousses(12, true), [30]);
  assert.deepEqual(secousses([30, 60, 80], true), [75, 60, 200]);
});
