import test from 'node:test';
import assert from 'node:assert/strict';
import { lireNiveau, coupsPossibles, jouer, estResolu, versTexte, filer } from '../js/engine.js';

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

test('double appui : au bout du seul côté libre, rien si les deux le sont ou si la caisse est coincée', () => {
  const p = lireNiveau([
    'B..C..',
    'B..C..',
    'AA...D',
    '.EE..D',
    'F.....',
    'FGG...'].join(''));
  const de = (id) => filer(p, p.findIndex((x) => x.id === id));
  assert.equal(de('B'), 0, 'coincée entre le mur et le colis');
  assert.equal(de('C'), 4, 'file jusqu’au mur');
  assert.equal(de('E'), 0, 'deux côtés libres');
  assert.equal(de('F'), -1);
  assert.equal(de('G'), 3);
});

test('double appui : le colis express va au quai si le chemin est libre, sinon au bout du seul côté libre', () => {
  const niveau = (r) => lireNiveau(['......', '......', r, '......', '......', '......'].join(''));
  assert.equal(filer(niveau('..AA..'), 0), 2, 'le quai passe avant l’ambiguïté');
  assert.equal(filer(lireNiveau(['.....B', '.....B', 'AA...B', '......', '......', '......'].join('')), 0), 3);
  assert.equal(filer(lireNiveau(['.....B', '.....B', '.AA..B', '......', '......', '......'].join('')), 0), 0);
});

test('double appui : la caisse fragile ne bouge qu’en glissant', () => {
  const p = lireNiveau(['c.....', 'c.....', 'AA....', '......', '......', '......'].join(''));
  const f = p.findIndex((x) => x.fragile);
  assert.ok(f > 0);
  assert.equal(filer(p, f), 0);
});
