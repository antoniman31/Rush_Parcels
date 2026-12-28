// Bilan de la progression, sans DOM.
import { tampon } from './notes.js';
import { colisDu, aTemps, bilanSerie } from './jour.js';
import { CATEGORIES } from './habillages.js';

export function statistiques(p, { niveaux, palettes, colis, fragiles = [], doubles = [] }, aujourdhui) {
  const compte = { express: 0, standard: 0, differe: 0 };
  const modes = [
    ['Tournées', 'local_shipping', p.meilleurs, (n) => niveaux[n - 1], niveaux.length],
    ['Palettes', 'pallet', p.palettes, (n) => palettes[n - 1], palettes.length],
    ['Caisse fragile', 'wine_bar', p.fragiles, (n) => fragiles[n - 1], fragiles.length],
    ['Double livraison', 'move_group', p.doubles, (n) => doubles[n - 1], doubles.length],
    // Un colis de plus chaque jour : pas de total à atteindre.
    ['Colis du jour', 'calendar_today', p.jour, (date) => colisDu(colis, date), null],
  ].map(([nom, icone, scores, niveau, total]) => {
    let [livres, express] = [0, 0];
    for (const [cle, coups] of Object.entries(scores)) {
      const m = niveau(cle)?.m;
      if (m === undefined) continue;
      const { id } = tampon(coups, m);
      compte[id] += 1;
      livres += 1;
      if (id === 'express') express += 1;
    }
    return { nom, icone, livres, express, total };
  });
  const bornes = modes.filter((m) => m.total !== null);
  const serie = bilanSerie(aTemps(p), aujourdhui);
  const [prochain] = CATEGORIES.flatMap((c) => c.choix.map(({ nom, seuil }) => ({ titre: c.titre, nom, seuil })))
    .filter((h) => h.seuil > compte.express)
    .sort((a, b) => a.seuil - b.seuil);
  return {
    livres: modes.reduce((n, m) => n + m.livres, 0),
    // Les niveaux seulement : le colis du jour n'a pas de total auquel se rapporter.
    niveaux: bornes.reduce((n, m) => n + m.livres, 0),
    total: bornes.reduce((n, m) => n + m.total, 0),
    ...compte,
    serie: serie.serie,
    record: serie.record,
    indices: p.utilises,
    series: Object.keys(p.series).length,
    prochain: prochain ?? null,
    modes,
  };
}
