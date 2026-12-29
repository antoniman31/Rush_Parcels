// « Sans faute » : par mode, un parcours fixe de tous ses niveaux, le même pour tous, chacun en Express. Sans DOM.
// Le parcours en cours est gardé à part de la progression, comme la partie en cours : seul le record est sauvegardé.
import { series } from './chrono.js';
import { CLES_DEFIS } from './defis.js';

export const VIES = 3;

// Le même classement que les séries du camion, d'une traite.
export const ordre = (niveaux) => series(niveaux).flat();

// n : colis passés ; le colis en cours est donc le n + 1.
export const neuf = () => ({ n: 0, vies: VIES });
export const passer = (p) => ({ ...p, n: p.n + 1 });
export const rater = (p) => ({ ...p, vies: p.vies - 1 });

// Le texte vient du stockage : au moindre écart, pas de parcours en cours.
export function lireParcours(texte) {
  try {
    const o = JSON.parse(texte);
    const juste = ([id, p]) => CLES_DEFIS.includes(id) && Number.isInteger(p.n) && p.n >= 0 && p.n < 100 && Number.isInteger(p.vies) && p.vies >= 0 && p.vies <= VIES;
    if (typeof o !== 'object' || Array.isArray(o) || !Object.entries(o).every(juste)) return {};
    return Object.fromEntries(Object.entries(o).map(([id, { n, vies }]) => [id, { n, vies }]));
  } catch {
    return {};
  }
}
