import test from 'node:test';
import assert from 'node:assert/strict';
import { SPECIAUX_PAR_NIVEAU, speciauxRestants, speciauxIci, speciauxOuverts, SPECIAUX_PAR_CHAPITRE, depenserSpecial, noterAide, normaux } from '../js/indice.js';
import { vide, lire, ecrire, fusionner } from '../js/progression.js';

const riche = () => ({ ...vide(), speciaux: 20 });
const depenser = (p, cle, n) => Array.from({ length: n }).reduce((q) => depenserSpecial(q, cle), p);

test('indices spéciaux : aucun au départ, cinq au plus par niveau, le stock pour tous', () => {
  assert.deepEqual([speciauxRestants(vide()), speciauxIci(vide(), 'jeu/1')], [0, 0]);
  assert.equal(SPECIAUX_PAR_NIVEAU, 5);
  let p = depenser(riche(), 'jeu/1', 5);
  assert.deepEqual([speciauxRestants(p), speciauxIci(p, 'jeu/1'), speciauxIci(p, 'pal/1')], [15, 0, 5]);
  p = depenser(depenser(p, 'pal/1', 5), 'fra/1', 5);
  p = depenser(p, 'dou/1', 3);
  assert.deepEqual([speciauxRestants(p), speciauxIci(p, 'jeu/2')], [2, 2]);
  assert.equal(p.utilises, 0, 'les normaux ne bougent pas');
});

test('indices spéciaux : un Express avec un spécial ne compte pas pour le chapitre, le refaire seul le fait compter', () => {
  const min = () => 2;
  const express = { ...riche(), meilleurs: { 1: 2, 2: 2, 3: 2, 4: 2, 5: 2 } };
  assert.equal(normaux(express, min), 6); // 3 de départ, 2 à l’ouverture du colis du jour, 1 pour cinq Express
  const aide = noterAide(express, 'jeu/1', { avant: false, express: true, special: true });
  assert.equal(normaux(aide, min), 5);
  assert.equal(normaux(noterAide(aide, 'jeu/1', { avant: true, express: true, special: true }), min), 5);
  assert.equal(normaux(noterAide(aide, 'jeu/1', { avant: true, express: false, special: false }), min), 5, 'refait sans Express');
  const seul = noterAide(aide, 'jeu/1', { avant: true, express: true, special: false });
  assert.equal(normaux(seul, min), 6);
  // Déjà mérité : revoir ce niveau avec un spécial ne reprend pas l'indice.
  assert.equal(normaux(noterAide(seul, 'jeu/1', { avant: true, express: true, special: true }), min), 6);
  // Deux chapitres à quatre Express n’en donnent pas ; le colis du jour non plus.
  const epars = { ...riche(), meilleurs: { 1: 2, 2: 2, 3: 2, 4: 2, 21: 2, 22: 2, 23: 2, 24: 2 }, jour: { '2026-12-17': 2 } };
  assert.equal(normaux(epars, min), 5);
});

test('indices spéciaux : gardés dans la sauvegarde, jamais doublés ni rendus par un import', () => {
  const p = noterAide({ ...depenser(riche(), 'jeu/1', 5), meilleurs: { 1: 2 } }, 'jeu/1', { avant: false, express: true, special: true });
  assert.deepEqual(lire(ecrire(p)), p);
  assert.deepEqual([speciauxRestants(fusionner(p, p)), speciauxRestants(fusionner(p, riche())), speciauxRestants(fusionner(riche(), p))], [15, 15, 15]);
  assert.deepEqual(fusionner(vide(), p).aidees, ['jeu/1']);
  // Mérité seul dans l'une des deux sauvegardes : l'indice reste gagné.
  const seul = { ...riche(), meilleurs: { 1: 2 } };
  assert.deepEqual([fusionner(seul, p).aidees, fusionner(p, seul).aidees], [[], []]);
  // Livré en face, mais moins bien : cet Express-là vient toujours du spécial.
  assert.deepEqual(fusionner({ ...riche(), meilleurs: { 1: 9 } }, p).aidees, ['jeu/1']);
  const avant = lire('{"v":1,"meilleurs":{}}');
  assert.deepEqual([avant.speciaux, avant.speciales, avant.aidees], [0, {}, []]);
  for (const faux of [{ speciaux: -1 }, { speciaux: '20' }, { speciales: { 'jeu/1': 6 } }, { speciales: { 'jeu/1': 0 } }, { speciales: { '<b>': 1 } }, { speciales: [] }, { aidees: ['x/1'] }, { aidees: {} }]) {
    assert.throws(() => lire(JSON.stringify({ v: 1, meilleurs: {}, ...faux })), /illisible/, JSON.stringify(faux));
  }
});

test('indices spéciaux : cinq par chapitre fini, une fois, dans tous les modes et les deux dépôts ; le colis du jour n’en offre pas', () => {
  const chapitre = (debut, n = 20) => Object.fromEntries(Array.from({ length: n }, (_, i) => [debut + i, 9]));
  assert.equal(SPECIAUX_PAR_CHAPITRE, 5);
  const presque = { ...vide(), meilleurs: { ...chapitre(1, 19), ...chapitre(21, 19) } };
  assert.deepEqual([speciauxOuverts(vide()), speciauxOuverts(presque), speciauxRestants(presque)], [false, false, 0]);
  for (const champ of ['meilleurs', 'palettes', 'fragiles', 'doubles']) assert.deepEqual([speciauxOuverts({ ...vide(), [champ]: chapitre(1) }), speciauxRestants({ ...vide(), [champ]: chapitre(101) })], [true, 5], champ);
  const deux = { ...vide(), meilleurs: chapitre(1), doubles: chapitre(121) };
  assert.equal(speciauxRestants(deux), 10);
  assert.equal(speciauxRestants({ ...deux, meilleurs: { ...deux.meilleurs, 3: 2 } }), 10, 'refaire un colis ne redonne rien');
  assert.equal(speciauxOuverts(depenser(depenser(deux, 'jeu/1', 5), 'jeu/2', 5)), true, 'tout dépensé : ils restent ouverts');
  assert.equal(speciauxRestants(fusionner(deux, deux)), 10);
});

test('indices : les normaux fermés jusqu’au colis du jour, les spéciaux découverts par un chapitre ou par une prime qui en donne', () => {
  const un = { ...vide(), meilleurs: { 1: 2 } };
  const deux = { ...vide(), meilleurs: { 1: 2, 2: 2 } };
  assert.deepEqual([normaux(un, () => 2), normaux(deux, () => 2), speciauxOuverts(deux)], [0, 5, false]);
  assert.equal(speciauxOuverts({ ...deux, ouvertes: ['paire:2027-01-02'] }), false, 'une prime en indice normal ne dit rien des spéciaux');
  assert.equal(speciauxOuverts({ ...deux, ouvertes: ['m7:2027-01'] }), true);
});
