// Bilan de la progression, sans DOM.
import { tampon } from './notes.js';
import { colisDu, aTemps, bilanSerie } from './jour.js';

export function statistiques(p, { niveaux, palettes, colis, fragiles = [], doubles = [] }, aujourdhui) {
  const compte = { express: 0, standard: 0, differe: 0 };
  const modes = [
    ['Tournées', p.meilleurs, (n) => niveaux[n - 1], niveaux.length],
    ['Palettes', p.palettes, (n) => palettes[n - 1], palettes.length],
    ['Caisse fragile', p.fragiles, (n) => fragiles[n - 1], fragiles.length],
    ['Double livraison', p.doubles, (n) => doubles[n - 1], doubles.length],
    // Pas de total connu pour le colis du jour : on rapporte aux jours livrés.
    ['Colis du jour', p.jour, (date) => colisDu(colis, date), Object.keys(p.jour).length],
  ].map(([nom, scores, niveau, total]) => {
    let express = 0;
    for (const [cle, coups] of Object.entries(scores)) {
      const m = niveau(cle)?.m;
      if (m === undefined) continue;
      const { id } = tampon(coups, m);
      compte[id] += 1;
      if (id === 'express') express += 1;
    }
    return [nom, express, total];
  });
  return {
    livres: compte.express + compte.standard + compte.differe,
    ...compte,
    record: bilanSerie(aTemps(p), aujourdhui).record,
    indices: p.utilises,
    modes,
  };
}
