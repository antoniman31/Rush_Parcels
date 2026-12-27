import test from 'node:test';
import assert from 'node:assert/strict';
import { lireNiveau, coupsPossibles, jouer, estResolu, versTexte } from '../js/engine.js';
import { resoudre } from '../js/solver.js';

const L = (...r) => r.join('');
const VIDE = '......';
// Minimums comptés à la main.
const CAS = [
  ['déjà sorti', L(VIDE, VIDE, '....AA', VIDE, VIDE, VIDE), 0],
  ['voie libre', L(VIDE, VIDE, 'AA....', VIDE, VIDE, VIDE), 1],
  ['une caisse à pousser', L(VIDE, VIDE, 'AA.B..', '...B..', VIDE, VIDE), 2],
  ['deux caisses à pousser', L(VIDE, VIDE, 'AA.B.C', '...B.C', VIDE, VIDE), 3],
  ['caisse à libérer d’abord', L(VIDE, VIDE, 'AA.B..', '...B..', '...B..', VIDE), 2],
  // B doit descendre tout en bas, mais C l’en empêche : C, puis B, puis A.
  ['blocage en chaîne', L(VIDE, VIDE, 'AA.B..', '...B..', '...B..', '..CC..'), 3],
];

for (const [nom, texte, minimum] of CAS) {
  test(`minimum exact : ${nom}`, () => {
    let pieces = lireNiveau(texte);
    const solution = resoudre(pieces);
    assert.equal(solution.length, minimum);
    for (const coup of solution) pieces = jouer(pieces, coup); // lève si un coup est interdit
    assert.equal(estResolu(pieces), true);
  });
}

test('sans solution : null', () => {
  // Deux caisses verticales de 3 cases remplissent la colonne : aucune ne peut bouger.
  const bloque = L('...B..', '...B..', 'AA.B..', '...C..', '...C..', '...C..');
  assert.equal(resoudre(lireNiveau(bloque)), null);
});

// Contre-épreuve : une exploration naïve par profondeur croissante doit trouver le même minimum.
function minimumNaif(depart, max) {
  let couche = [depart];
  const vus = new Set([versTexte(depart)]);
  for (let n = 0; n <= max; n++) {
    if (couche.some(estResolu)) return n;
    couche = couche.flatMap((p) =>
      coupsPossibles(p).map((c) => jouer(p, c)).filter((s) => {
        const cle = versTexte(s);
        if (vus.has(cle)) return false;
        vus.add(cle);
        return true;
      }),
    );
  }
  return null;
}

test('même résultat que l’exploration naïve sur un plateau chargé', () => {
  const p = lireNiveau(L('BB.C..', 'D..C.E', 'DAAC.E', 'D..FFF', '..G...', 'HHG.II'));
  const attendu = minimumNaif(p, 80);
  assert.equal(resoudre(p)?.length ?? null, attendu);
});
