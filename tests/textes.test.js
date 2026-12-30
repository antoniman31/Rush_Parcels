import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { FICHIERS, morceauxJs, verifier } from '../tools/textes.mjs';

test('textes : aucun « ? », « : » ni guillemet ne peut partir seul à la ligne', () => {
  const fautes = FICHIERS.flatMap((f) => verifier(readFileSync(new URL(`../${f}`, import.meta.url), 'utf8'), f.endsWith('.html')).fautes.map(([l, t]) => `${f}:${l} ${t}`));
  assert.deepEqual(fautes, []);
});

test('textes : le contrôle lit les phrases, pas le code ni les commentaires', () => {
  const source = "// Quoi ?\nconst a = b ? 'Oui !' : /« ?/; `Reste : ${n ? 'x' : `« ${n} »`} fin ?`;";
  assert.deepEqual(morceauxJs(source).map(([a, b]) => source.slice(a, b)), ['Oui !', 'Reste : ', 'x', '', '« ', ' »', ' fin ?'].filter((x, i) => i !== 3));
  assert.equal(verifier(source, false).fautes.length, 5);
  assert.equal(verifier('<p title="A : b">Prêt ?</p><!-- x ? -->', true).corrige, '<p title="A&nbsp;: b">Prêt&nbsp;?</p><!-- x ? -->');
});
