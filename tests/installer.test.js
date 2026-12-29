import test from 'node:test';
import assert from 'node:assert/strict';
import { surApple, lireVu, aProposer } from '../js/installer.js';

test('proposer l’installation : après 6 colis, puis une seule fois 7 jours plus tard', () => {
  const jour = 86400000;
  const quand = 1000 * jour;
  const propose = (livres, brut, maintenant = quand) => aProposer({ livres, vu: lireVu(brut), maintenant });
  assert.equal(propose(5, null), false);
  assert.equal(propose(6, null), true);
  assert.equal(propose(50, `1|${quand}`, quand + 7 * jour - 1), false);
  assert.equal(propose(50, `1|${quand}`, quand + 7 * jour), true);
  assert.equal(propose(50, `2|${quand}`, quand + 90 * jour), false);
  for (const abime of ['', 'x', '1', '1|x', '-1|5', '0.5|5']) assert.deepEqual(lireVu(abime), { fois: 0, quand: 0 }, abime);
});

test('iPhone et iPad reconnus, y compris l’iPad qui se dit Mac', () => {
  assert.equal(surApple({ userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X)', platform: 'iPhone', maxTouchPoints: 5 }), true);
  assert.equal(surApple({ userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', platform: 'MacIntel', maxTouchPoints: 5 }), true);
  assert.equal(surApple({ userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', platform: 'MacIntel', maxTouchPoints: 0 }), false);
  assert.equal(surApple({ userAgent: 'Mozilla/5.0 (Linux; Android 16)', platform: 'Linux armv81', maxTouchPoints: 5 }), false);
});
