import test from 'node:test';
import assert from 'node:assert/strict';
import { lireNiveau, coupsPossibles, jouer, estResolu, versTexte } from '../js/engine.js';

const L = (...r) => r.join('');
const VIDE = '......';
const SIMPLE = L(VIDE, VIDE, 'AA.B..', '...B..', VIDE, VIDE);

test('lecture puis écriture rendent le même texte', () => {
  assert.equal(versTexte(lireNiveau(SIMPLE)), SIMPLE);
});

test('le colis express est toujours la première pièce', () => {
  const [a] = lireNiveau(L('BB....', VIDE, '..AA..', VIDE, VIDE, VIDE));
  assert.deepEqual(a, { id: 'A', x: 2, y: 2, long: 2, vertical: false });
});

test('les niveaux mal formés sont refusés', () => {
  const mauvais = [
    42,
    'AA',
    L(VIDE, VIDE, VIDE, VIDE, VIDE, VIDE), // pas de colis express
    L(VIDE, 'AA....', VIDE, VIDE, VIDE, VIDE), // express hors de la rangée de sortie
    L(VIDE, VIDE, 'AAA...', VIDE, VIDE, VIDE), // express de 3 cases
    L('B.....', VIDE, 'AA....', VIDE, VIDE, VIDE), // caisse d'une case
    L('BBBB..', VIDE, 'AA....', VIDE, VIDE, VIDE), // caisse de 4 cases
    L('B.B...', VIDE, 'AA....', VIDE, VIDE, VIDE), // caisse trouée
    L('BB....', 'B.....', 'AA....', VIDE, VIDE, VIDE), // caisse coudée
    L('11....', VIDE, 'AA....', VIDE, VIDE, VIDE), // signe non admis (les minuscules sont les caisses fragiles)
    L(VIDE, VIDE, 'AACC..', VIDE, VIDE, VIDE), // caisse horizontale devant la sortie
  ];
  for (const t of mauvais) assert.throws(() => lireNiveau(t), /niveau/i, String(t));
});

test('les coups possibles s’arrêtent au premier obstacle', () => {
  const coups = coupsPossibles(lireNiveau(SIMPLE));
  const de = (i) => coups.filter((c) => c.piece === i).map((c) => c.delta).sort((a, b) => a - b);
  assert.deepEqual(de(0), [1]);
  assert.deepEqual(de(1), [-2, -1, 1, 2]);
});

test('jouer un coup ne modifie pas l’état d’origine', () => {
  const avant = lireNiveau(SIMPLE);
  const apres = jouer(avant, { piece: 1, delta: 2 });
  assert.equal(versTexte(avant), SIMPLE);
  assert.equal(apres[1].y, 4);
});

test('un coup interdit est refusé', () => {
  const p = lireNiveau(SIMPLE);
  for (const c of [{ piece: 0, delta: 2 }, { piece: 0, delta: -1 }, { piece: 0, delta: 0 }, { piece: 9, delta: 1 }]) {
    assert.throws(() => jouer(p, c), /coup/i);
  }
});

test('résolu quand le colis express touche le quai', () => {
  assert.equal(estResolu(lireNiveau(SIMPLE)), false);
  assert.equal(estResolu(lireNiveau(L(VIDE, VIDE, '....AA', VIDE, VIDE, VIDE))), true);
});
