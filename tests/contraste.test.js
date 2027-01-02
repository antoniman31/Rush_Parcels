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

test('bandeau : un tampon perdu, pâli, se lit encore', () => {
  const css = readFileSync(new URL('../css/style.css', import.meta.url), 'utf8');
  const part = Number(css.match(/\.zones \.perdu \{ color: color-mix\(in srgb, var\(--texte\) (\d+)%, var\(--carte\)\)/)?.[1]) / 100;
  const canaux = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
  for (const a of ['entrepot', 'froid', 'verrerie', 'menuiserie', 'port', 'labo', 'tri', 'aero']) for (const theme of ['clair', 'sombre']) {
    const { texte, carte } = lireJetons(css, a);
    const [t, c] = [texte[theme], carte[theme]].map(canaux);
    const pale = `#${t.map((v, i) => Math.round(v * part + c[i] * (1 - part)).toString(16).padStart(2, '0')).join('')}`;
    assert.ok(ratio(pale, carte[theme]) >= 4.5, `${a} ${theme} : ${ratio(pale, carte[theme]).toFixed(2)}`);
  }
});

// « Sombre doux » : le sol garde la couleur du thème au lieu de tomber au noir.
test('thèmes sombres : sol teinté, pas presque noir, pour les huit ambiances', () => {
  const css = readFileSync('css/style.css', 'utf8');
  for (const a of ['entrepot', 'froid', 'verrerie', 'menuiserie', 'port', 'labo', 'tri', 'aero']) {
    const { sol } = lireJetons(css, a);
    assert.ok(ratio(sol.sombre, '#000000') > 1.5, `${a} : sol sombre trop noir (${sol.sombre})`);
  }
});

test('étiquettes : le même blanc pur dans les huit thèmes, en clair comme en sombre', () => {
  const css = readFileSync(new URL('../css/style.css', import.meta.url), 'utf8');
  for (const a of ['entrepot', 'froid', 'verrerie', 'menuiserie', 'port', 'labo', 'tri', 'aero']) assert.deepEqual(lireJetons(css, a).bande, { clair: '#ffffff', sombre: '#ffffff' }, a);
});

test('l’accent, parfois clair, ne sert jamais de texte ni de contour', () => {
  const css = readFileSync(new URL('../css/style.css', import.meta.url), 'utf8');
  assert.deepEqual(css.match(/(?<![\w-])(?:border[\w-]*|outline[\w-]*|color|stroke):[^;{}]*var\(--accent\)/g) ?? [], []);
});

test('Entrepôt porte le caramel en clair et le kraft en sombre, Menuiserie l’orange ; la barre de notification suit le thème de départ', () => {
  const css = readFileSync(new URL('../css/style.css', import.meta.url), 'utf8');
  const [entrepot, menuiserie] = ['entrepot', 'menuiserie'].map((a) => lireJetons(css, a));
  assert.deepEqual([entrepot.accent.clair, entrepot.accent.sombre], ['#e0a45a', '#ead2a0']);
  assert.deepEqual([menuiserie.accent.clair, menuiserie.accent.sombre], ['#b83c0a', '#f97316']);
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  for (const c of [entrepot.fond.clair, entrepot.fond.sombre]) assert.ok(html.includes(`content="${c}"`), c);
  const manifeste = JSON.parse(readFileSync(new URL('../manifest.webmanifest', import.meta.url), 'utf8'));
  assert.deepEqual([manifeste.theme_color, manifeste.background_color], [entrepot.fond.sombre, entrepot.fond.sombre]);
});
