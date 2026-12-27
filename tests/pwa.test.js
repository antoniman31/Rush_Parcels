import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const lire = (f) => readFileSync(new URL(`../${f}`, import.meta.url));

test('le service worker met en cache tous les fichiers du jeu', () => {
  const sw = lire('sw.js').toString();
  const attendus = ['index.html', 'manifest.webmanifest', 'levels.json', 'levels-palettes.json', 'levels-fragiles.json', 'levels-doubles.json', 'levels-jour.json',
    ...['js', 'css', 'assets', 'logo', 'icons'].flatMap((d) => readdirSync(new URL(`../${d}`, import.meta.url)).map((f) => `${d}/${f}`))];
  for (const f of attendus) assert.ok(sw.includes(`'${f}'`), f);
});

test('manifeste : plein écran autonome et icônes aux bonnes tailles', () => {
  const m = JSON.parse(lire('manifest.webmanifest'));
  assert.equal(m.display, 'standalone');
  assert.deepEqual(m.icons.map((i) => `${i.sizes} ${i.purpose}`), ['192x192 any', '512x512 any', '512x512 maskable']);
  for (const i of m.icons) {
    const png = lire(i.src);
    assert.equal(`${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`, i.sizes, i.src);
  }
});
