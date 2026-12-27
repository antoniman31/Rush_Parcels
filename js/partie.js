// Partie en cours, sans DOM : seuls les coups sont gardés, puis rejoués avec les règles du moteur.
import { lireNiveau, coupsPossibles, jouer, versTexte } from './engine.js';

// Retrouve le coup qui mène d'une position à la suivante.
function coupEntre(avant, apres) {
  const but = versTexte(apres);
  const c = coupsPossibles(avant).find((x) => versTexte(jouer(avant, x)) === but);
  return [c.piece, c.delta];
}

export function noter({ cle, g, historique, pieces, aide, paye, annules = 0 }) {
  const positions = [...historique, pieces];
  const coups = historique.map((p, i) => coupEntre(p, positions[i + 1]));
  return JSON.stringify({ cle, g, coups, aide, paye, annules });
}

// Le texte vient du stockage : au moindre écart (autre niveau, plateau régénéré, coup impossible), on repart de zéro.
export function reprendre(texte, cle, g) {
  try {
    const o = JSON.parse(texte);
    const annules = o.annules ?? 0;
    if (o.cle !== cle || o.g !== g || !Number.isInteger(annules) || annules < 0) return null;
    let pieces = lireNiveau(g);
    const historique = [];
    for (const [piece, delta] of o.coups) {
      if (!coupsPossibles(pieces).some((c) => c.piece === piece && c.delta === delta)) return null;
      historique.push(pieces);
      pieces = jouer(pieces, { piece, delta });
    }
    return { pieces, historique, aide: o.aide === true, paye: typeof o.paye === 'string' ? o.paye : '', annules };
  } catch {
    return null;
  }
}
