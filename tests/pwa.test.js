import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const lire = (f) => readFileSync(new URL(`../${f}`, import.meta.url));

test('le service worker met en cache tous les fichiers du jeu', () => {
  const sw = lire('sw.js').toString();
  const attendus = ['index.html', 'manifest.webmanifest', 'levels.json', 'levels-palettes.json', 'levels-fragiles.json', 'levels-doubles.json', 'levels-jour.json', 'levels-2.json', 'levels-palettes-2.json', 'levels-fragiles-2.json', 'levels-doubles-2.json',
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

test('manifeste : captures pour la fiche d’installation, tailles annoncées justes', () => {
  const { screenshots } = JSON.parse(lire('manifest.webmanifest'));
  assert.deepEqual(screenshots.map((s) => s.form_factor), ['narrow', 'narrow', 'narrow', 'wide']);
  for (const s of screenshots) {
    const png = lire(s.src);
    const [l, h] = [png.readUInt32BE(16), png.readUInt32BE(20)];
    assert.equal(`${l}x${h}`, s.sizes, s.src);
    assert.ok(Math.min(l, h) >= 320 && Math.max(l, h) <= Math.min(3840, 2.3 * Math.min(l, h)), `${s.src} : refusée par le navigateur`);
    assert.ok(s.label, s.src);
    // Hors du cache de l'appli : seul le magasin du navigateur les montre. Mais bien mises en ligne.
    assert.ok(lire('.github/workflows/deploy.yml').toString().includes(` ${s.src.split('/')[0]} `), `${s.src} : pas déployée`);
  }
});
