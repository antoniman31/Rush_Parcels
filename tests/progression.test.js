import test from 'node:test';
import assert from 'node:assert/strict';
import { vide, lire, ecrire, reussir, debloque, courant, fusionner } from '../js/progression.js';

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
