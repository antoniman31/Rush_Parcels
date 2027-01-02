// Atelier de test : des parties fabriquées à la veille de chaque événement, sans DOM. Le joueur n'a plus qu'un colis à sortir.
import { vide, CONSIGNES } from './progression.js';
import { PALIERS, DEPOT_2, marque, visite, SEUIL_COLLECTION } from './paliers.js';
import { colisDu, voisin, mois } from './jour.js';
import { rejouer } from './primes.js';
import { medailles } from './medailles.js';
import { PAR_DEPOT, SEUIL_DEPOT } from './depots.js';
import { PAR_TOURNEE } from './tournees.js';

export const GROUPE_JOUR = [
  ['serie', 'Série de 2 jours'], ['mois-7', '7 jours du mois'], ['mois-14', '14 jours du mois'], ['mois-21', '21 jours du mois'],
  ['mois-complet', 'Mois complet'], ['express-7', '7 Express d’affilée'], ['rate-1', 'Un jour raté'], ['rate-2', 'Deux jours ratés'], ['dernier-essai', 'Dernier essai'],
];
export const GROUPE_JEU = [
  ['chapitre', 'Fin de chapitre'], ['depot-2', 'Veille du Dépôt 2'], ...PALIERS.map(({ id, nom }) => [`palier-${id}`, `Avant ${nom}`]),
  ['collection', 'Avant un article'], ['medaille', 'Avant une médaille'], ['indice', 'Avant un indice'], ['sans-indice', 'Plus d’indice'],
  ['bloquee', 'Fragile bloquée'], ['tout-ouvert', 'Tout ouvert'], ['neuf', 'Jeu tout neuf'],
];

// « jours » : les n jours qui précèdent « date », livrés au minimum.
const avant = (date, n) => Array.from({ length: n }, (_, i) => voisin(date, -(i + 1)));
const jours = (colis, dates) => Object.fromEntries(dates.map((d) => [d, colisDu(colis, d).m]));
const livres = (lot, n) => Object.fromEntries(lot.slice(0, n).map((x, i) => [i + 1, x.m]));

function partie(lots, gouts, n, plus = {}) {
  const p = vide();
  return {
    ...p, ...gouts, vus: CONSIGNES.filter((c) => c !== marque(DEPOT_2.id) && c !== visite(DEPOT_2.id)),
    meilleurs: livres(lots.niveaux, n), compteurs: { ...p.compteurs, livraisons: n }, ...plus,
  };
}

// Une partie au colis du jour : les primes déjà méritées sont ouvertes, seule la nouvelle arrivera.
function auJour(lots, gouts, date, dates, plus = {}) {
  const p = partie(lots, gouts, 2, { jour: jours(lots.colis, dates), depuis: voisin(date, -60), ...plus });
  return { p: { ...p, ouvertes: rejouer(p, lots.colis, date).gains }, date, hash: `jour/${date}` };
}

// Le premier nombre de Tournées en Express après lequel la suivante vaut une médaille.
function veilleDeMedaille(lots, gouts, date) {
  const tout = { niveaux: lots.niveaux, palettes: lots.palettes, fragiles: lots.fragiles, doubles: lots.doubles, colis: lots.colis };
  const compte = (n) => medailles(partie(lots, gouts, n), tout, date).filter((m) => m.gagnee).length;
  for (let n = 1; n < 50; n++) if (compte(n + 1) > compte(n)) return n;
  return 9;
}

// Rend { p : la sauvegarde fabriquée, date : le jour à faire croire, hash : où aller, apres : geste à jouer seul }.
export function fabriquer(id, lots, aujourdhui, gouts = {}) {
  const dansLeMois = (n) => `${aujourdhui.slice(0, 7)}-${String(n).padStart(2, '0')}`;
  const jeu = (n, plus, hash = `jeu/${n + 1}`) => ({ p: partie(lots, gouts, n, plus), date: null, hash });
  if (id === 'serie') return auJour(lots, gouts, aujourdhui, avant(aujourdhui, 1));
  if (id.startsWith('mois-') && id !== 'mois-complet') {
    const n = Number(id.slice(5));
    return auJour(lots, gouts, dansLeMois(n), avant(dansLeMois(n), n - 1));
  }
  if (id === 'mois-complet') {
    const dernier = mois(aujourdhui).filter(Boolean).at(-1);
    return auJour(lots, gouts, dernier, avant(dernier, Number(dernier.slice(8)) - 1));
  }
  if (id === 'express-7') return auJour(lots, gouts, aujourdhui, avant(aujourdhui, 6));
  if (id === 'rate-1' || id === 'rate-2') {
    const trous = Number(id.slice(5));
    const o = auJour(lots, gouts, aujourdhui, avant(voisin(aujourdhui, -trous), 5), { speciaux: 5 });
    return { ...o, hash: '' }; // la question se pose à l'accueil
  }
  if (id === 'dernier-essai') return auJour(lots, gouts, aujourdhui, [], { tentatives: { [aujourdhui]: { n: 3 } } });
  if (id === 'chapitre') return jeu(PAR_TOURNEE - 1);
  if (id === 'depot-2') return jeu(SEUIL_DEPOT - 1);
  if (id.startsWith('palier-')) {
    const palier = PALIERS.find((x) => `palier-${x.id}` === id);
    const n = palier.seuil - 1;
    const p = partie(lots, gouts, n);
    // Le colis du jour donne les premiers indices : leur fiche doit pouvoir se rejouer avec lui.
    const vues = [marque(palier.id), visite(palier.id), ...(palier.id === 'jour' ? ['tuto-indices'] : [])];
    return { p: { ...p, vus: p.vus.filter((c) => !vues.includes(c)) }, date: null, hash: `jeu/${n + 1}` };
  }
  if (id === 'collection') return jeu(SEUIL_COLLECTION - 1);
  if (id === 'medaille') return jeu(veilleDeMedaille(lots, gouts, aujourdhui));
  if (id === 'indice') return jeu(4);
  if (id === 'sans-indice') return jeu(3, { utilises: 999 });
  if (id === 'bloquee') return { ...jeu(18, {}, 'fra/1'), apres: 'bloquer' };
  if (id === 'tout-ouvert') {
    const tout = 4 * PAR_DEPOT;
    const p = partie(lots, gouts, PAR_DEPOT, { palettes: livres(lots.palettes, PAR_DEPOT), fragiles: livres(lots.fragiles, PAR_DEPOT), doubles: livres(lots.doubles, PAR_DEPOT) });
    return { p: { ...p, vus: CONSIGNES, compteurs: { ...p.compteurs, livraisons: tout } }, date: null, hash: '' };
  }
  if (id === 'neuf') return { p: { ...vide(), ...gouts }, date: null, hash: '' };
  throw new Error(`Situation inconnue\u00a0: ${id}`);
}
