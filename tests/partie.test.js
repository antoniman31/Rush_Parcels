import test from 'node:test';
import assert from 'node:assert/strict';
import { lireNiveau, coupsPossibles, jouer, versTexte } from '../js/engine.js';
import { noter, reprendre } from '../js/partie.js';

const g = JSON.parse((await import('node:fs')).readFileSync(new URL('../levels.json', import.meta.url)))[9].g;
const depart = lireNiveau(g);
const coup = coupsPossibles(depart)[0];
const apres = jouer(depart, coup);

test('une partie notée se reprend : position, historique, indice déjà payé', () => {
  const texte = noter({ cle: 'jeu/10', g, historique: [depart], pieces: apres, aide: true, paye: 'x' });
  const r = reprendre(texte, 'jeu/10', g);
  assert.equal(versTexte(r.pieces), versTexte(apres));
  assert.deepEqual(r.historique.map(versTexte), [versTexte(depart)]);
  assert.deepEqual([r.aide, r.paye, r.special, r.payeSpecial], [true, 'x', false, false]);
  const s = reprendre(noter({ cle: 'jeu/10', g, historique: [], pieces: depart, aide: false, paye: 'x', special: true, payeSpecial: true }), 'jeu/10', g);
  assert.deepEqual([s.aide, s.special, s.payeSpecial], [false, true, true]);
});

test('refusée pour un autre niveau, un plateau changé ou un contenu abîmé', () => {
  const texte = noter({ cle: 'jeu/10', g, historique: [depart], pieces: apres, aide: false, paye: '' });
  assert.equal(reprendre(texte, 'jeu/11', g), null);
  assert.equal(reprendre(texte, 'jeu/10', g.split('').reverse().join('')), null);
  for (const abime of ['', 'x', '{}', 'null', JSON.stringify({ cle: 'jeu/10', g, coups: [[99, 1]] })]) {
    assert.equal(reprendre(abime, 'jeu/10', g), null, abime);
  }
});

test('une partie gardée par une ancienne version, avec ses coups annulés, se reprend sans eux', () => {
  const texte = noter({ cle: 'jeu/10', g, historique: [], pieces: lireNiveau(g), aide: false, paye: '' });
  const reprise = reprendre(JSON.stringify({ ...JSON.parse(texte), annules: 4 }), 'jeu/10', g);
  assert.equal(reprise.historique.length, 0);
  assert.equal('annules' in reprise, false);
});
