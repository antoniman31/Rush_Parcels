// Mesure le contraste des jetons de couleur de la feuille de style, dans les deux thèmes (WCAG 2.x).
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const lineaire = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);

function luminance(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => lineaire(parseInt(hex.slice(i, i + 2), 16) / 255));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function ratio(a, b) {
  const [haut, bas] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (haut + 0.05) / (bas + 0.05);
}

export function lireJetons(css) {
  const jetons = {};
  for (const [, nom, clair, sombre] of css.matchAll(/--([\w-]+):\s*light-dark\((#[0-9a-f]{6}),\s*(#[0-9a-f]{6})\)/g)) {
    jetons[nom] = { clair, sombre };
  }
  return jetons;
}

// 4,5 pour le texte ; 3 pour les formes à distinguer (WCAG 1.4.11).
const PAIRES = [
  ['texte', 'fond', 4.5],
  ['texte', 'carte', 4.5],
  ['accent', 'fond', 4.5],
  ['sur-accent', 'accent', 4.5],
  ['danger', 'carte', 4.5],
  ['danger', 'fond', 4.5],
  ['accent', 'sol', 3],
  ['cadre', 'fond', 3],
  ['encre', 'etiquette', 4.5],
  ['encre-accent', 'etiquette', 4.5],
];

export function verifier(jetons) {
  return ['clair', 'sombre'].flatMap((theme) =>
    PAIRES.map(([a, b, seuil]) => {
      if (!jetons[a] || !jetons[b]) throw new Error(`Jeton manquant : ${a} ou ${b}.`);
      return { theme, paire: `${a}/${b}`, seuil, ratio: ratio(jetons[a][theme], jetons[b][theme]) };
    }),
  );
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  for (const r of verifier(lireJetons(readFileSync('css/style.css', 'utf8')))) {
    console.log(`${r.theme}\t${r.paire}\t${r.ratio.toFixed(2)} (min ${r.seuil})`);
  }
}
