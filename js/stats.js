// Bilan de la progression, sans DOM.
import { tampon } from './notes.js';
import { colisDu, aTemps, bilanSerie } from './jour.js';
import { CATEGORIES, ouvert } from './habillages.js';
import { semaine } from './compteurs.js';
import { tournees } from './tournees.js';

export function statistiques(p, { niveaux, palettes, colis, fragiles = [], doubles = [] }, aujourdhui) {
  const compte = { express: 0, standard: 0, differe: 0 };
  const durs = []; // minimums des niveaux tenus en Express
  let deTrop = 0;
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
      deTrop += Math.max(0, coups - m);
      if (id === 'express') { express += 1; if (total !== null) durs.push(m); }
    }
    return { nom, icone, livres, express, total };
  });
  const chapitres = [[niveaux, 'meilleurs'], [palettes, 'palettes'], [fragiles, 'fragiles'], [doubles, 'doubles']].flatMap(([lot, champ]) => tournees(lot, p, champ));
  const livres = modes.reduce((n, m) => n + m.livres, 0);
  const { jours } = p.compteurs;
  const jour = Object.values(jours);
  const temps = Object.values(p.series);
  const bornes = modes.filter((m) => m.total !== null);
  const serie = bilanSerie(aTemps(p), aujourdhui);
  const [prochain] = CATEGORIES.flatMap((c) => c.choix.filter((h) => !ouvert(h, compte.express)).map(({ nom, seuil }) => ({ titre: c.titre, nom, seuil })))
    .sort((a, b) => a.seuil - b.seuil);
  return {
    livres,
    // Les niveaux seulement : le colis du jour n'a pas de total auquel se rapporter.
    niveaux: bornes.reduce((n, m) => n + m.livres, 0),
    total: bornes.reduce((n, m) => n + m.total, 0),
    ...compte,
    serie: serie.serie,
    record: serie.record,
    indices: p.utilises + Object.values(p.speciales).reduce((s, n) => s + n, 0),
    series: temps.length,
    meilleureSerie: temps.length ? Math.min(...temps) : 0,
    taux: livres ? Math.round(compte.express / livres * 100) : 0,
    trop: livres ? deTrop / livres : 0,
    dur: Math.max(0, ...durs),
    durs20: durs.filter((m) => m >= 20).length,
    chapitres: chapitres.length,
    parfaits: chapitres.filter((t) => t.express === t.fin - t.debut + 1).length,
    ...p.compteurs,
    joursJoues: jour.length,
    grosseJournee: Math.max(0, ...jour),
    cetteSemaine: semaine(jours, aujourdhui).reduce((n, [, x]) => n + x, 0),
    prochain: prochain ?? null,
    modes,
  };
}
