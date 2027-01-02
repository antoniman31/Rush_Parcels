// Bilan de la progression, sans DOM.
import { tampon } from './notes.js';
import { colisDu } from './jour.js';
import { rejouer, normauxGagnes, valeur, ESSAIS_PAR_JOUR } from './primes.js';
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

// Le colis du jour en chiffres : ses primes, sa série, ses essais.
export function bilanJour(p, colis, aujourdhui) {
  const { serie, record } = rejouer(p, colis, aujourdhui);
  const rangs = Object.values(p.tentatives).map((e) => e.r).filter(Boolean);
  return {
    primes: p.ouvertes.length,
    depuis: Object.keys(p.jour).sort()[0] ?? '',
    mois: p.ouvertes.filter((id) => id.startsWith('mois:')).length,
    normaux: normauxGagnes(p),
    speciaux: p.ouvertes.reduce((n, id) => n + (valeur(id).special ?? 0), 0),
    serie, record,
    sauves: p.payes.length,
    premier: rangs.length ? Math.round((rangs.filter((r) => r === 1).length / rangs.length) * 100) : null,
    moyenne: rangs.length ? rangs.reduce((a, b) => a + b, 0) / rangs.length : null,
    perdus: Object.entries(p.tentatives).filter(([d, e]) => d < aujourdhui && e.n >= ESSAIS_PAR_JOUR && p.jour[d] === undefined).length,
  };
}

const JOURS = ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'];
// Le rythme du joueur et ce qui lui résiste. « express » : dit si un niveau « mode/n » est tenu en Express.
export function bilanDetails(p, aujourdhui, express) {
  const { jours, essais, cases, glisses } = p.compteurs;
  const total = (date) => semaine(jours, date).reduce((n, [, x]) => n + x, 0);
  const avant = new Date(`${aujourdhui}T12:00:00Z`);
  avant.setUTCDate(avant.getUTCDate() - 7);
  const [cette, passee] = [total(aujourdhui), total(avant.toISOString().slice(0, 10))];
  const parJour = JOURS.map(() => 0);
  for (const [d, n] of Object.entries(jours)) parJour[new Date(`${d}T12:00:00Z`).getUTCDay()] += n;
  const haut = Math.max(...parJour);
  // La bête noire : le niveau sans Express le plus souvent recommencé, à partir de deux essais.
  const [cle, fois] = Object.entries(essais).filter(([k, n]) => n >= 2 && !express(k)).sort((a, b) => b[1] - a[1])[0] ?? [];
  return {
    cette, passee,
    prefere: haut ? JOURS[parJour.indexOf(haut)] : '',
    cases,
    parCoup: glisses ? cases / glisses : null,
    bete: cle ? { cle, fois } : null,
  };
}
