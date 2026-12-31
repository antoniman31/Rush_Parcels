import test from 'node:test';
import assert from 'node:assert/strict';
import { lignesVictoire, lignesDefaite, lignesArrivee } from '../js/accuse.js';
import { suivant } from '../js/habillages.js';
import { teintesExpress, dessinExpress } from '../js/dessins.js';
import { CATEGORIES } from '../js/habillages.js';

const dire = (l) => l.map(({ titre, sous }) => [titre, sous]);

test('victoire : la jauge du prochain indice, puis le cinquième Express du chapitre', () => {
  assert.deepEqual(dire(lignesVictoire({ express: true, chapitre: 2 })), [['Prochain indice', 'encore 3 Express']]);
  assert.equal(lignesVictoire({ express: true, chapitre: 2 })[0].part, 0.4);
  assert.deepEqual(dire(lignesVictoire({ express: true, chapitre: 7, avant: 5, record: 4 })), [['Indice dans 3 Express', 'Record battu\u00a0: 5 → 4']]);
  assert.deepEqual(dire(lignesVictoire({ express: true, chapitre: 10, gagne: 1, reserve: 4 })), [['+1 indice', '10 Express dans ce chapitre']]);
  // Les indices offerts au premier colis d’un mode gardent leurs mots.
  assert.deepEqual(dire(lignesVictoire({ express: true, chapitre: 1, gagne: 2, reserve: 5 })), [['+2 indices', 'Tu en as 5']]);
});

test('victoire : un indice gagné, des coups en trop, une aide ou un Express gardé, une seule de ces lignes', () => {
  assert.deepEqual(dire(lignesVictoire({ express: true, gagne: 1, reserve: 4 })), [['+1 indice', 'Tu en as 4']]);
  assert.deepEqual(dire(lignesVictoire({ express: true, gagne: 3, reserve: 6 })), [['+3 indices', 'Tu en as 6']]);
  assert.deepEqual(dire(lignesVictoire({ express: false, deTrop: 1 })), [['1 coup de trop', 'pour décrocher l’Express']]);
  assert.deepEqual(dire(lignesVictoire({ express: false, aide: true, deTrop: 2 })), [['Pas d’Express', 'Tu as pris un indice']]);
  assert.deepEqual(dire(lignesVictoire({ express: true, special: true })), [['Express gardé', 'Mais pas d’indice gagné']]);
  assert.deepEqual(lignesVictoire({ express: true }), [], 'un Express refait n’a rien à dire');
});

test('victoire : le record ne se montre que battu', () => {
  assert.equal(lignesVictoire({ express: false, deTrop: 2, avant: 5, record: 4 })[0].sous, 'Record battu\u00a0: 5 → 4');
  assert.equal(lignesVictoire({ express: false, deTrop: 2, avant: 4, record: 4 })[0].sous, 'pour décrocher l’Express');
  assert.equal(lignesVictoire({ express: false, deTrop: 2, avant: undefined, record: 4 })[0].sous, 'pour décrocher l’Express');
});

test('victoire : le prochain article, sauf quand un chapitre se termine ; jamais plus de deux lignes', () => {
  const prochain = suivant(1);
  assert.deepEqual([prochain.cle, prochain.nom, prochain.reste, prochain.part], ['caisse', 'Courrier', 4, 0.2]);
  assert.deepEqual(dire(lignesVictoire({ express: true, gagne: 1, reserve: 4, prochain })), [['+1 indice', 'Tu en as 4'], ['Caisses «\u00a0Courrier\u00a0»', 'encore 4 Express']]);
  assert.deepEqual(dire(lignesVictoire({ express: true, gagne: 1, reserve: 4, prochain, speciaux: 5 })), [['+1 indice', 'Tu en as 4'], ['+5 indices spéciaux', 'Chapitre terminé']]);
  assert.equal(suivant(5).cle, 'ambiance');
  assert.equal(suivant(1000), null);
});

test('défaite : le minimum se tait s’il est masqué, le « Sans faute » dit ses vies', () => {
  assert.deepEqual(dire(lignesDefaite({ minimum: 2 })), [['Faisable en 2 coups', undefined]]);
  assert.deepEqual(lignesDefaite({ minimum: 2, masquer: true }), []);
  assert.deepEqual(dire(lignesDefaite({ minimum: 2, vies: 1 })), [['Il reste 1 vie', 'Le colis devait sortir en 2 coups']]);
  assert.deepEqual(dire(lignesDefaite({ minimum: 2, vies: 2, masquer: true })), [['Il reste 2 vies', '']]);
  assert.deepEqual(dire(lignesDefaite({ minimum: 2, vies: 0, livres: 2, record: 7 })), [['2 colis livrés', 'Ton record\u00a0: 7 colis']]);
  assert.deepEqual([0, 1].map((livres) => lignesDefaite({ minimum: 2, vies: 0, livres })[0].titre), ['Aucun colis livré', '1 colis livré']);
});

test('colis géant : il a les couleurs du colis express porté', () => {
  for (const { id } of CATEGORIES.find((c) => c.cle === 'colis').choix) {
    const [fond, bord] = teintesExpress(id);
    assert.ok(dessinExpress(id).includes(`fill="${fond}" rx="7" stroke="${bord}"`), id);
  }
});

test('arrivée du camion : l’écart suit les secondes affichées, le cadeau ne se dit qu’à la première série', () => {
  const colis = ['0:10', '0:10', '0:10', '0:10', '0:12'];
  const l = (temps, avant, offerts) => lignesArrivee({ colis, temps, avant, offerts });
  assert.deepEqual(l(52000)[0], { colis });
  assert.deepEqual(dire(l(58000, 0, 2)).slice(1), [['Premier temps', 'à battre la prochaine fois'], ['+2 indices', 'offerts pour ta première série']]);
  assert.deepEqual(dire(l(52900, 61100)).slice(1), [['9 s de mieux', 'ancien temps\u00a0: 1:01']]);
  assert.deepEqual(dire(l(62000, 61900)).slice(1), [['1 s de trop', 'ton record\u00a0: 1:01']]);
  assert.deepEqual(dire(l(61000, 61900)).slice(1), [['Moins d’une seconde de mieux', 'ancien temps\u00a0: 1:01']]);
  assert.deepEqual(dire(l(61900, 61900)).slice(1), [['Moins d’une seconde de trop', 'ton record\u00a0: 1:01']]);
  assert.deepEqual(dire(l(130000, 65000)).slice(1), [['1 min 05 s de trop', 'ton record\u00a0: 1:05']]);
});

test('arrivée du camion avec un raté : la pénalité, les colis bloqués, et un temps non retenu', () => {
  const colis = ['0:10', '0:40', '0:10', '0:10', '0:12'];
  const l = (rates, avant) => lignesArrivee({ colis, temps: 82000, avant, rates });
  assert.deepEqual(l([2])[0], { colis: ['0:10', 'raté', '0:10', '0:10', '0:12'], rates: [2] });
  assert.deepEqual(dire(l([2])).slice(1), [['+0:30 de pénalité', 'Colis 2 bloqué par la caisse fragile'], ['Temps non retenu', 'Refais la série sans raté']]);
  assert.deepEqual(dire(l([2, 4], 71000)).slice(1), [['+1:00 de pénalité', 'Colis 2 et 4 bloqués par la caisse fragile'], ['Temps non retenu', 'ton record reste 1:11']]);
  assert.equal(dire(l([1, 3, 5]))[1][1], 'Colis 1, 3 et 5 bloqués par la caisse fragile');
  assert.equal(dire(l([1, 2, 3, 4, 5]))[1][0], '+2:30 de pénalité');
});
