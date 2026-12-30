import test from 'node:test';
import assert from 'node:assert/strict';
import { lignesVictoire, lignesDefaite } from '../js/accuse.js';
import { suivant } from '../js/habillages.js';
import { teintesExpress, dessinExpress } from '../js/dessins.js';
import { CATEGORIES } from '../js/habillages.js';

const dire = (l) => l.map(({ titre, sous }) => [titre, sous]);

test('victoire : un indice gagné, des coups en trop, une aide ou un Express gardé, une seule de ces lignes', () => {
  assert.deepEqual(dire(lignesVictoire({ express: true, gagne: 1, reserve: 4 })), [['+ 1 indice', 'Tu en as 4']]);
  assert.deepEqual(dire(lignesVictoire({ express: true, gagne: 3, reserve: 6 })), [['+ 3 indices', 'Tu en as 6']]);
  assert.deepEqual(dire(lignesVictoire({ express: false, deTrop: 1 })), [['1 coup de trop', 'pour décrocher l’Express']]);
  assert.deepEqual(dire(lignesVictoire({ express: false, aide: true, deTrop: 2 })), [['Pas d’Express', 'Tu as pris un indice']]);
  assert.deepEqual(dire(lignesVictoire({ express: true, special: true })), [['Express gardé', 'Indice spécial : pas d’indice gagné']]);
  assert.deepEqual(lignesVictoire({ express: true }), [], 'un Express refait n’a rien à dire');
});

test('victoire : le record ne se montre que battu', () => {
  assert.equal(lignesVictoire({ express: false, deTrop: 2, avant: 5, record: 4 })[0].sous, 'Record battu : 5 → 4');
  assert.equal(lignesVictoire({ express: false, deTrop: 2, avant: 4, record: 4 })[0].sous, 'pour décrocher l’Express');
  assert.equal(lignesVictoire({ express: false, deTrop: 2, avant: undefined, record: 4 })[0].sous, 'pour décrocher l’Express');
});

test('victoire : le prochain article, sauf quand un chapitre se termine ; jamais plus de deux lignes', () => {
  const prochain = suivant(1);
  assert.deepEqual([prochain.cle, prochain.nom, prochain.reste, prochain.part], ['caisse', 'Courrier', 4, 0.2]);
  assert.deepEqual(dire(lignesVictoire({ express: true, gagne: 1, reserve: 4, prochain })), [['+ 1 indice', 'Tu en as 4'], ['Caisses Courrier', 'encore 4 Express']]);
  assert.deepEqual(dire(lignesVictoire({ express: true, gagne: 1, reserve: 4, prochain, speciaux: 5 })), [['+ 1 indice', 'Tu en as 4'], ['+ 5 indices spéciaux', 'Chapitre terminé']]);
  assert.equal(suivant(5).cle, 'ambiance');
  assert.equal(suivant(1000), null);
});

test('défaite : le minimum se tait s’il est masqué, le « Sans faute » dit ses vies', () => {
  assert.deepEqual(dire(lignesDefaite({ minimum: 2 })), [['Faisable en 2 coups', undefined]]);
  assert.deepEqual(lignesDefaite({ minimum: 2, masquer: true }), []);
  assert.deepEqual(dire(lignesDefaite({ minimum: 2, vies: 1 })), [['Il reste 1 vie', 'Faisable en 2 coups']]);
  assert.deepEqual(dire(lignesDefaite({ minimum: 2, vies: 2, masquer: true })), [['Il reste 2 vies', '']]);
  assert.deepEqual(dire(lignesDefaite({ minimum: 2, vies: 0, livres: 2, record: 7 })), [['2 colis livrés', 'Ton record : 7 colis']]);
  assert.deepEqual([0, 1].map((livres) => lignesDefaite({ minimum: 2, vies: 0, livres })[0].titre), ['Aucun colis livré', '1 colis livré']);
});

test('colis géant : il a les couleurs du colis express porté', () => {
  for (const { id } of CATEGORIES.find((c) => c.cle === 'colis').choix) {
    const [fond, bord] = teintesExpress(id);
    assert.ok(dessinExpress(id).includes(`fill="${fond}" rx="7" stroke="${bord}"`), id);
  }
});
