import test from 'node:test';
import assert from 'node:assert/strict';
import { VIES, neuf, passer, rater, ordre, lireParcours } from '../js/sansfaute.js';
import niveaux from '../levels.json' with { type: 'json' };
import palettes from '../levels-palettes.json' with { type: 'json' };
import fragiles from '../levels-fragiles.json' with { type: 'json' };
import doubles from '../levels-doubles.json' with { type: 'json' };

test('un parcours : les cent niveaux du mode, une fois chacun, du plus facile au plus dur, toujours le même', () => {
  for (const lot of [niveaux, palettes, fragiles, doubles]) {
    const o = ordre(lot);
    assert.equal(o.length, 100);
    assert.equal(new Set(o).size, 100);
    assert.ok(o.every((n, i) => i === 0 || lot[n - 1].m >= lot[o[i - 1] - 1].m));
    assert.deepEqual(ordre(lot), o);
  }
});

test('trois vies : un raté garde le colis en cours, le troisième vide les vies', () => {
  assert.equal(VIES, 3);
  let p = passer(passer(neuf()));
  assert.deepEqual(p, { n: 2, vies: 3 });
  p = rater(rater(p));
  assert.deepEqual(p, { n: 2, vies: 1 });
  assert.equal(rater(p).vies, 0);
});

test('parcours gardés : relus par mode, tout écart est ignoré', () => {
  assert.deepEqual(lireParcours('{"tournees":{"n":12,"vies":2},"doubles":{"n":0,"vies":1}}'), { tournees: { n: 12, vies: 2 }, doubles: { n: 0, vies: 1 } });
  for (const abime of [null, '', 'x', 'null', '[]', '{"autre":{"n":1,"vies":1}}', '{"tournees":{"n":100,"vies":3}}', '{"tournees":{"n":-1,"vies":3}}', '{"tournees":{"n":2,"vies":4}}', '{"tournees":{"n":2.5,"vies":1}}', '{"tournees":null}']) {
    assert.deepEqual(lireParcours(abime), {}, String(abime));
  }
});
