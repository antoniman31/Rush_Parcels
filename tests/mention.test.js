import test from 'node:test';
import assert from 'node:assert/strict';
import { MENTION, versionTexte, estDoubleClic } from '../js/mention.js';
import { COMMIT, DATE_BUILD } from '../js/version.js';

test('la mention est exacte', () => assert.equal(MENTION, 'Fait par AntoniMan31/Claude Code'));

test('la version n’est jamais vide', () => {
  assert.match(versionTexte(COMMIT, DATE_BUILD), /^version \S+/);
  assert.equal(versionTexte('', ''), 'version inconnue');
});

test('la date du build est lue en heure de Paris, été comme hiver', () => {
  assert.equal(versionTexte('abc', '2026-12-31T23:30:00Z'), 'version abc · 01/01/2027');
  assert.equal(versionTexte('abc', '2026-06-30T22:30:00Z'), 'version abc · 01/07/2026');
  assert.equal(versionTexte('abc', '2026-12-31T22:30:00Z'), 'version abc · 31/12/2026');
});

test('deux appuis rapprochés font un double clic', () => {
  assert.equal(estDoubleClic(1000, 1200), true);
  assert.equal(estDoubleClic(1000, 2000), false);
  assert.equal(estDoubleClic(0, 10), false);
});
