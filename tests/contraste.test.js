import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ratio, lireJetons, verifier } from '../tools/contraste.mjs';

test('le calcul suit la définition WCAG', () => {
  assert.equal(ratio('#000000', '#ffffff').toFixed(1), '21.0');
  assert.equal(ratio('#777777', '#ffffff').toFixed(2), '4.48');
});

test('les deux thèmes respectent les seuils', () => {
  const css = readFileSync(new URL('../css/style.css', import.meta.url), 'utf8');
  for (const ambiance of ['entrepot', 'froid', 'verrerie', 'menuiserie', 'port', 'labo', 'tri', 'aero']) {
    const resultats = verifier(lireJetons(css, ambiance));
    assert.ok(resultats.length >= 16);
    for (const r of resultats) assert.ok(r.ratio >= r.seuil, `${ambiance} ${r.theme} ${r.paire} : ${r.ratio.toFixed(2)}`);
  }
  // Une ambiance doit vraiment changer le fond, sinon on mesurerait quatre fois la même.
  assert.equal(new Set(['entrepot', 'froid', 'verrerie', 'menuiserie', 'port', 'labo', 'tri', 'aero'].map((a) => lireJetons(css, a).fond.clair)).size, 8);
});

// « Sombre doux » : le sol garde la couleur du thème au lieu de tomber au noir.
test('thèmes sombres : sol teinté, pas presque noir, pour les huit ambiances', () => {
  const css = readFileSync('css/style.css', 'utf8');
  for (const a of ['entrepot', 'froid', 'verrerie', 'menuiserie', 'port', 'labo', 'tri', 'aero']) {
    const { sol } = lireJetons(css, a);
    assert.ok(ratio(sol.sombre, '#000000') > 1.5, `${a} : sol sombre trop noir (${sol.sombre})`);
  }
});
