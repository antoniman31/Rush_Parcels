// Parcours en largeur : la première position résolue rencontrée l'est avec le moins de coups possible.
import { coupsPossibles, deplacer, estResolu, versTexte } from './engine.js';

// Rend la liste des coups d'une solution minimale, ou null si le plateau est sans issue.
export function resoudre(depart) {
  const vus = new Set([versTexte(depart)]);
  const file = [{ pieces: depart, coup: null, parent: null }];
  for (let i = 0; i < file.length; i++) {
    const noeud = file[i];
    if (estResolu(noeud.pieces)) {
      const solution = [];
      for (let n = noeud; n.parent; n = n.parent) solution.unshift(n.coup);
      return solution;
    }
    for (const coup of coupsPossibles(noeud.pieces)) {
      const pieces = deplacer(noeud.pieces, coup);
      const cle = versTexte(pieces);
      if (vus.has(cle)) continue;
      vus.add(cle);
      file.push({ pieces, coup, parent: noeud });
    }
  }
  return null;
}
