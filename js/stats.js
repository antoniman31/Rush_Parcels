// Bilan de la progression, sans DOM.
import { tampon } from './notes.js';
import { colisDu } from './jour.js';
import { rejouer } from './primes.js';
import { CATEGORIES, ouvert } from './habillages.js';
import { semaine } from './compteurs.js';
import { tournees } from './tournees.js';
import { PAR_DEPOT, depotDe } from './depots.js';

export function statistiques(p, { niveaux, palettes, colis, fragiles = [], doubles = [] }, aujourdhui, ouverts = Infinity) {
  // Un dépôt fermé ne gonfle pas le total ; des colis déjà livrés dedans (mode test) le font compter quand même.
  const vu = (d) => d <= ouverts || ['meilleurs', 'palettes', 'fragiles', 'doubles'].some((champ) => Object.keys(p[champ]).some((n) => depotDe(Number(n)) === d));
  const nombre = Math.max(1, ...[niveaux, palettes, fragiles, doubles].map((lot) => depotDe(lot.length)));
  const depots = Array.from({ length: nombre }, () => ({ livres: 0, express: 0, total: 0, parfaits: 0, chapitres: 0 }));
  const taille = (lot, d) => Math.max(0, Math.min(PAR_DEPOT, lot.length - (d - 1) * PAR_DEPOT));
  const compte = { express: 0, standard: 0, differe: 0 };
  const durs = []; // minimums des niveaux tenus en Express
  let deTrop = 0;
  const modes = [
    ['Tournées', 'local_shipping', p.meilleurs, (n) => niveaux[n - 1], niveaux],
    ['Palettes', 'pallet', p.palettes, (n) => palettes[n - 1], palettes],
    ['Caisse fragile', 'wine_bar', p.fragiles, (n) => fragiles[n - 1], fragiles],
    ['Double livraison', 'move_group', p.doubles, (n) => doubles[n - 1], doubles],
    // Un colis de plus chaque jour : pas de total à atteindre.
    ['Colis du jour', 'calendar_today', p.jour, (date) => colisDu(colis, date), null],
  ].map(([nom, icone, scores, niveau, lot]) => {
    const total = lot && depots.reduce((n, _, i) => n + (vu(i + 1) ? taille(lot, i + 1) : 0), 0);
    if (lot) depots.forEach((x, i) => { x.total += taille(lot, i + 1); });
    const parDepot = depots.map(() => 0);
    let [livres, express] = [0, 0];
    for (const [cle, coups] of Object.entries(scores)) {
      const m = niveau(cle)?.m;
      if (m === undefined) continue;
      const { id } = tampon(coups, m);
      compte[id] += 1;
      livres += 1;
      const d = depotDe(Number(cle)) - 1;
      if (lot) { parDepot[d] += 1; depots[d].livres += 1; if (id === 'express') depots[d].express += 1; }
      deTrop += Math.max(0, coups - m);
      if (id === 'express') { express += 1; if (total !== null) durs.push(m); }
    }
    return { nom, icone, livres, express, total, parDepot };
  });
  const chapitres = [[niveaux, 'meilleurs'], [palettes, 'palettes'], [fragiles, 'fragiles'], [doubles, 'doubles']].flatMap(([lot, champ]) => tournees(lot, p, champ));
  const parfait = (t) => t.express === t.fin - t.debut + 1;
  for (const t of chapitres) { const x = depots[depotDe(t.debut) - 1]; x.chapitres += 1; if (parfait(t)) x.parfaits += 1; }
  const speciaux = Object.values(p.speciales).reduce((s, n) => s + n, 0);
  const part = (a, b) => (b ? a / b : 0);
  const livres = modes.reduce((n, m) => n + m.livres, 0);
  const { jours } = p.compteurs;
  const jour = Object.values(jours);
  const temps = Object.values(p.series);
  const bornes = modes.filter((m) => m.total !== null);
  const serie = rejouer(p, colis, aujourdhui);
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
    indices: p.utilises + speciaux,
    normaux: p.utilises,
    speciaux,
    depots,
    series: temps.length,
    meilleureSerie: temps.length ? Math.min(...temps) : 0,
    taux: livres ? Math.round(compte.express / livres * 100) : 0,
    trop: livres ? deTrop / livres : 0,
    dur: Math.max(0, ...durs),
    durs20: durs.filter((m) => m >= 20).length,
    chapitres: chapitres.filter((t) => vu(depotDe(t.debut))).length,
    parfaits: chapitres.filter(parfait).length,
    ...p.compteurs,
    joursJoues: jour.length,
    parJour: part(p.compteurs.livraisons, jour.length),
    tempsParColis: part(p.compteurs.temps, p.compteurs.livraisons),
    coupsParColis: part(p.compteurs.coups, p.compteurs.livraisons),
    grosseJournee: Math.max(0, ...jour),
    cetteSemaine: semaine(jours, aujourdhui).reduce((n, [, x]) => n + x, 0),
    prochain: prochain ?? null,
    modes,
  };
}
