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
  const resultats = verifier(lireJetons(css));
  assert.ok(resultats.length >= 16);
  for (const r of resultats) assert.ok(r.ratio >= r.seuil, `${r.theme} ${r.paire} : ${r.ratio.toFixed(2)}`);
});
