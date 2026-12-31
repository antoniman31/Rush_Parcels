// Les médailles se déduisent de la progression : rien de plus à sauvegarder, et l'historique du joueur compte d'office.
import { statistiques } from './stats.js';
import { tournees, PAR_TOURNEE } from './tournees.js';
import { ONGLETS } from './chrono.js';
import { bornes, livresDepot, PAR_DEPOT } from './depots.js';
import { LOTS, cleDefi, lireCle } from './defis.js';
import { colisDu } from './jour.js';
import { REFS } from './dessins.js';
import { UNIVERS, idUnivers } from './refs.js';

const MODES = [['tournees', 'Tournées', 'local_shipping', 'meilleurs'], ['palettes', 'Palettes', 'pallet', 'palettes'], ['fragiles', 'Fragile', 'wine_bar', 'fragiles'], ['doubles', 'Double', 'move_group', 'doubles']];
const NOMS = { tournees: 'des Tournées', palettes: 'des Palettes', fragiles: 'de Caisse fragile', doubles: 'de Double livraison' };
const deuxFois = (d) => MODES.map(([mode, nom, icone]) => ({ id: `d${d}-${mode}`, nom, icone, palier: mode }));
// Les intercalaires du haut, et les pages de chacun dans la barre du bas. « palier » : le mode ou le défi qui les ouvre ; « depot » : le dépôt.
export const MEDAILLE_DEPART = 'nouveau-depart'; // ici plutôt que dans depart.js, qui dépend déjà de ce fichier par la sauvegarde

export const COTES = [
  { id: 'd1', nom: 'Dépôt 1', icone: 'warehouse', depot: 1, pages: deuxFois(1) },
  { id: 'd2', nom: 'Dépôt 2', icone: 'warehouse', depot: 2, pages: deuxFois(2) },
  { id: 'defis', nom: 'Missions', icone: 'flag', depot: 1, pages: [{ id: 'jour', nom: 'Colis du jour', icone: 'calendar_today', palier: 'jour' }, { id: 'camion', nom: 'Camion', icone: 'timer', palier: 'chrono' }, { id: 'sans', nom: 'Sans faute', icone: 'local_fire_department', palier: 'sans' }] },
  { id: 'ref', nom: 'Réfs', icone: 'movie', depot: 1, pages: [1, 2, 3].map((n) => ({ id: `univers-${n}`, nom: `Page ${n}`, icone: 'movie' })) },
];
const PAR_PAGE = 9; // univers par page, au plus

// Les mêmes dix objectifs dans chaque mode et chaque dépôt : seuls les noms changent.
const DURS = { tournees: 20, palettes: 20, fragiles: 15, doubles: 20 }; // les caisses fragiles demandent moins de coups
const NOMS_DEPOT = {
  'd1-tournees': ['Premier arrêt', 'Quartier livré', 'Ville traversée', 'Tournées bouclées', 'Bon départ', 'Bonne allure', 'Zéro détour', 'Rue parfaite', 'Cols difficiles', 'Dernier arrêt'],
  'd1-palettes': ['Première palette', 'Pile de vingt', 'Rayon rempli', 'Palettes bouclées', 'Bien calé', 'Pile droite', 'Zéro choc', 'Rangée parfaite', 'Murs épais', 'Dernière palette'],
  'd1-fragiles': ['Première caisse', 'Vingt intactes', 'Pas un éclat', 'Rien de cassé', 'Main légère', 'Doigts de fée', 'Zéro fêlure', 'Étagère parfaite', 'Cristal fin', 'Dernier verre'],
  'd1-doubles': ['Premier duo', 'Vingt paires', 'Deux par deux', 'Doublé', 'Bonne paire', 'Duo rodé', 'Zéro faux pas', 'Tandem parfait', 'Double casse-tête', 'Dernier duo'],
  'd2-tournees': ['Nouvelle route', 'Second quartier', 'Grande ceinture', 'Second tour', 'Démarrage net', 'Longue distance', 'Route idéale', 'Avenue parfaite', 'Virages serrés', 'Bout du monde'],
  'd2-palettes': ['Nouvelle pile', 'Vingt de plus', 'Allée pleine', 'Palettes rangées', 'Bon appui', 'Équilibre', 'Pile idéale', 'Allée parfaite', 'Labyrinthe', 'Clé de voûte'],
  'd2-fragiles': ['Nouveau verre', 'Bien emballé', 'Porcelaine', 'Mains de velours', 'Toucher doux', 'Souffle court', 'Soin idéal', 'Vitrine parfaite', 'Fil du rasoir', 'Pièce unique'],
  'd2-doubles': ['Nouveau tandem', 'Double équipe', 'Quatre mains', 'Duo de choc', 'Bien accordés', 'Synchronisés', 'Accord idéal', 'Ballet parfait', 'Nœud double', 'Final à deux'],
};
// L'icône, la case, la consigne en entier (« @ » : le mode et le dépôt), le but.
const objectifs = (dur) => [
  ['package_2', '1 niveau livré', 'Livre un niveau @.', 1],
  ['inventory_2', '20 niveaux livrés', 'Livre 20 niveaux @.', 20],
  ['warehouse', '60 niveaux livrés', 'Livre 60 niveaux @.', 60],
  ['trophy', 'Les 100 niveaux', 'Livre les 100 niveaux @.', PAR_DEPOT],
  ['bolt', '10 Express', 'Obtiens 10 tampons Express sur les niveaux @.', 10],
  ['stars', '40 Express', 'Obtiens 40 tampons Express sur les niveaux @.', 40],
  ['crown', 'Les 100 en Express', 'Obtiens l’Express sur les 100 niveaux @.', PAR_DEPOT],
  ['verified', 'Chapitre tout en Express', 'Obtiens l’Express sur les 20 colis d’un même chapitre @.', PAR_TOURNEE],
  ['psychology', `5 Express à ${dur} coups ou plus`, `Obtiens l’Express sur 5 niveaux @, dont le minimum est d’au moins ${dur} coups.`, 5],
  ['flag', 'Dernier niveau en Express', 'Obtiens l’Express sur le niveau 100 @.', 1],
];

const DEFIS = {
  jour: [
    ['today', 'Premier jour', '1 colis du jour', 'Livre un colis du jour, dans l’onglet Missions.', 1],
    ['date_range', 'Semaine pleine', '7 jours d’affilée', 'Livre le colis du jour 7 jours d’affilée. Un jour sauvé avec un indice spécial compte.', 7],
    ['date_range', 'Quinzaine', '14 jours d’affilée', 'Livre le colis du jour 14 jours d’affilée. Un jour sauvé avec un indice spécial compte.', 14],
    ['calendar_month', 'Mois plein', '30 jours d’affilée', 'Livre le colis du jour 30 jours d’affilée. Un jour sauvé avec un indice spécial compte.', 30],
    ['event_available', 'Cent jours', '100 jours d’affilée', 'Livre le colis du jour 100 jours d’affilée. Un jour sauvé avec un indice spécial compte.', 100],
    ['inventory_2', 'Abonné', '30 colis du jour', 'Livre 30 colis du jour.', 30],
    ['trophy', 'Ancien', '365 colis du jour', 'Livre 365 colis du jour.', 365],
    ['bolt', 'Réveil Express', '10 jours en Express', 'Obtiens l’Express sur 10 colis du jour.', 10],
    ['crown', 'Aube parfaite', '100 jours en Express', 'Obtiens l’Express sur 100 colis du jour.', 100],
    ['wb_sunny', 'Samedi Express', 'Un samedi en Express', 'Obtiens l’Express sur un colis du jour du samedi, le plus dur de la semaine.', 1],
  ],
  camion: [
    ['timer', 'Premier départ', '1 série finie', 'Termine une série de 5 colis dans «\u00a0Le camion part\u00a0».', 1],
    ['local_shipping', 'Dix départs', '10 séries finies', 'Termine 10 séries différentes, tous dépôts réunis.', 10],
    ['speed', 'Longue route', '40 séries finies', 'Termine 40 séries différentes, tous dépôts réunis.', 40],
    ['sports_score', 'Terminus 1', 'Les 80 du Dépôt 1', 'Termine les 80 séries du Dépôt 1, dans les quatre modes.', 80],
    ['sports_score', 'Terminus 2', 'Les 80 du Dépôt 2', 'Termine les 80 séries du Dépôt 2, dans les quatre modes.', 80],
    ['swap_horiz', 'Chauffeur', '1 série par mode', 'Termine une série du camion dans chacun des quatre modes.', 4],
    ['category', 'Polyvalent', '5 séries par mode', 'Termine 5 séries du camion dans chacun des quatre modes.', 4],
    ['verified', 'Ligne bouclée', 'Les 20 séries d’un mode', 'Termine les 20 séries d’un mode dans un même dépôt.', 20],
    ['flag', 'Côte finale', 'Une série n° 20 finie', 'Termine une série n° 20, la plus dure de son mode.', 1],
    ['trophy', 'Quatre sommets', 'La série n° 20 par mode', 'Termine la série n° 20 dans chacun des quatre modes.', 4],
  ],
  sans: [
    ['flag', 'Échauffement', '10 colis de suite', 'Passe 10 colis dans un parcours «\u00a0Sans faute\u00a0».', 10],
    ['stars', 'Sang-froid', '25 colis de suite', 'Passe 25 colis dans un parcours «\u00a0Sans faute\u00a0».', 25],
    ['local_fire_department', 'Mi-parcours', '50 colis de suite', 'Passe 50 colis dans un parcours «\u00a0Sans faute\u00a0».', 50],
    ['military_tech', 'Trois quarts', '75 colis de suite', 'Passe 75 colis dans un parcours «\u00a0Sans faute\u00a0».', 75],
    ['crown', 'Sans faute', 'Un parcours bouclé', 'Boucle un parcours «\u00a0Sans faute\u00a0» de 100 colis, mode et dépôt au choix.', 100],
    ['swap_horiz', 'Quatre essais', '10 colis par mode', 'Passe 10 colis d’un parcours «\u00a0Sans faute\u00a0» dans chacun des quatre modes.', 4],
    ['route', 'Quatre routes', '25 colis par mode', 'Passe 25 colis d’un parcours «\u00a0Sans faute\u00a0» dans chacun des quatre modes.', 4],
    ['speed', 'Quatre moitiés', '50 colis par mode', 'Passe 50 colis d’un parcours «\u00a0Sans faute\u00a0» dans chacun des quatre modes.', 4],
    ['workspace_premium', 'Grand chelem 1', 'Les 4 du Dépôt 1', 'Boucle les quatre parcours «\u00a0Sans faute\u00a0» du Dépôt 1.', 4],
    ['workspace_premium', 'Grand chelem 2', 'Les 4 du Dépôt 2', 'Boucle les quatre parcours «\u00a0Sans faute\u00a0» du Dépôt 2.', 4],
  ],
};

const max = (l) => Math.max(0, ...l);
const nombre = (l, test) => l.filter(test).length;

// Où en est le joueur, dans l'ordre des objectifs ci-dessus.
function avanceeDepot(p, lot, champ, d, dur) {
  const { debut, fin } = bornes(d);
  const express = lot.slice(debut - 1, fin).map(({ m }, i) => [m, p[champ][debut + i] <= m]).filter(([, ok]) => ok);
  const livres = livresDepot(p, champ, d);
  const chapitre = max(tournees(lot, p, champ).filter((t) => t.depot === d).map((t) => t.express));
  return [livres, livres, livres, livres, express.length, express.length, express.length, chapitre, nombre(express, ([m]) => m >= dur), lot[fin - 1] && p[champ][fin] <= lot[fin - 1].m ? 1 : 0];
}

function avanceeDefis(p, lots, record) {
  const jours = Object.entries(p.jour);
  const enExpress = jours.filter(([d, c]) => c <= colisDu(lots.colis, d).m);
  const samedi = enExpress.some(([d]) => new Date(`${d}T12:00:00Z`).getUTCDay() === 6);
  const series = Object.keys(p.series).map((k) => { const i = k.lastIndexOf('-'); return [...lireCle(k.slice(0, i)), Number(k.slice(i + 1))]; });
  const parMode = (test) => ONGLETS.map(([id]) => nombre(series, (s) => s[0] === id && test(s)));
  const lignes = LOTS.flatMap((lot) => parMode((s) => s[1] === lot));
  const sommets = parMode((s) => s[2] === 20);
  const meilleur = ONGLETS.map(([id]) => max(LOTS.map((lot) => p.sans[cleDefi(id, lot)] ?? 0)));
  const passes = (n) => nombre(meilleur, (r) => r >= n);
  const boucles = (lot) => nombre(ONGLETS, ([id]) => p.sans[cleDefi(id, lot)] >= 100);
  return {
    jour: [jours.length, record, record, record, record, jours.length, jours.length, enExpress.length, enExpress.length, samedi ? 1 : 0],
    camion: [series.length, series.length, series.length, nombre(series, (s) => s[1] === 1), nombre(series, (s) => s[1] === 2), nombre(parMode(() => true), (n) => n >= 1), nombre(parMode(() => true), (n) => n >= 5), max(lignes), max(sommets), nombre(sommets, (n) => n)],
    sans: [...Array(5).fill(max(meilleur)), passes(10), passes(25), passes(50), boucles(1), boucles(2)],
  };
}

const idDe = (page, i) => `${page}-${i + 1}`;
// Les rangs qui se suivent : la fiche d'une médaille gagnée montre la suivante de la même famille.
const FAMILLES = {
  depot: [[0, 1, 2, 3], [4, 5, 6]],
  jour: [[0, 5, 6], [1, 2, 3, 4], [7, 8]],
  camion: [[0, 1, 2], [3, 4], [5, 6], [8, 9]],
  sans: [[0, 1, 2, 3, 4], [5, 6, 7], [8, 9]],
};
export function suivante(id, toutes) {
  const page = toutes.find((m) => m.id === id)?.page;
  const rang = Number(id.slice(id.lastIndexOf('-') + 1)) - 1;
  const famille = FAMILLES[/^d[12]-/.test(page) ? 'depot' : page]?.find((f) => f.includes(rang));
  if (!famille) return null; // médaille seule dans son genre, ou de réf
  return famille.slice(famille.indexOf(rang) + 1).map((i) => toutes.find((m) => m.id === idDe(page, i))).find((m) => m && !m.gagnee) ?? null;
}
// Tous les identifiants possibles.
export const IDENTIFIANTS = [...[...Object.keys(NOMS_DEPOT), ...Object.keys(DEFIS)].flatMap((page) => Array.from({ length: 10 }, (_, i) => idDe(page, i))), MEDAILLE_DEPART, ...Object.keys(UNIVERS).map(idUnivers)];

export function medailles(p, lots, aujourdhui) {
  const s = statistiques(p, lots, aujourdhui);
  const lotDe = { tournees: lots.niveaux, palettes: lots.palettes, fragiles: lots.fragiles, doubles: lots.doubles };
  const faire = (page, i, [icone, nom, texte, detail, but], fait) => ({ page, id: idDe(page, i), icone, nom, texte, detail, fait: Math.min(fait, but), but, gagnee: fait >= but, cachee: false });
  const depots = [1, 2].flatMap((d) => MODES.flatMap(([mode, , , champ]) => {
    const page = `d${d}-${mode}`;
    const faits = avanceeDepot(p, lotDe[mode], champ, d, DURS[mode]);
    return objectifs(DURS[mode]).map(([icone, texte, detail, but], i) => faire(page, i, [icone, NOMS_DEPOT[page][i], texte, detail.replace('@', `${NOMS[mode]}, au Dépôt ${d}`), but], faits[i]));
  }));
  const defis = avanceeDefis(p, lots, s.record);
  const deLUnivers = (u) => REFS.filter((r) => r.univers === u);
  const refs = Object.entries(UNIVERS).map(([u, [nom, medaille, icone]], i) => {
    const [but, fait] = [deLUnivers(u).length, nombre(deLUnivers(u), (r) => p.refs.includes(r.id))];
    // La première réf d'un univers le dévoile.
    return { page: `univers-${Math.floor(i / PAR_PAGE) + 1}`, id: idUnivers(u), icone, nom: medaille, texte: nom, but, detail: `Trouve les ${but} réfs ${nom}\u00a0: appui long sur leur caisse.`, fait, gagnee: fait >= but, cachee: !fait };
  });
  // Elle ne se gagne qu'à la mise à jour qui a reclassé les niveaux : montrée seulement à qui l'a, sinon elle serait impossible à gagner.
  const depart = p.acquises.includes(MEDAILLE_DEPART) ? [{ page: 'd1-tournees', id: MEDAILLE_DEPART, icone: 'military_tech', nom: 'Nouveau départ', texte: 'Repartir de zéro', detail: 'Repars de zéro avec les niveaux reclassés.', fait: 1, but: 1, gagnee: true, cachee: false }] : [];
  return [...depots, ...Object.entries(DEFIS).flatMap(([page, l]) => l.map((o, i) => faire(page, i, o, defis[page][i]))), ...depart, ...refs];
}

// Les médailles déjà annoncées, ou null si le jeu n'en a jamais tenu la liste (elles sont alors acquises en silence).
export function lireAnnoncees(texte) {
  try {
    const l = JSON.parse(texte);
    return Array.isArray(l) && l.every((id) => typeof id === 'string') ? l : null;
  } catch {
    return null;
  }
}
