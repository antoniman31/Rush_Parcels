// Modes et défis ouverts un par un, sans DOM. Une « livraison » est un colis sorti, dans n'importe quel mode, colis refaits compris :
// Aucun palier ne tombe sur celui d'un article de la Collection : deux ouvertures sous le même nombre se confondraient.
// ne compter que les niveaux neufs enfermerait dehors un joueur qui a déjà fini les tournées.
import { depotOuvert, SEUIL_DEPOT } from './depots.js';
import { PAR_TOURNEE } from './tournees.js';

export const PALIERS = [
  { id: 'jour', seuil: 3, nom: 'Colis du jour', icone: 'calendar_month', texte: 'Un plateau par jour, de plus en plus dur du lundi au dimanche. Joue chaque jour pour allonger ta série.' },
  { id: 'palettes', seuil: 8, nom: 'Palettes', icone: 'pallet', texte: 'Des palettes fixes bloquent le passage : contourne-les.' },
  { id: 'chrono', seuil: 13, nom: 'Le camion part', icone: 'timer', texte: 'Cinq colis d’affilée, contre la montre. Ni tampon ni indice.' },
  { id: 'fragiles', seuil: 18, nom: 'Caisse fragile', icone: 'wine_bar', texte: 'Une caisse ne bouge qu’une fois. Choisis bien le moment.' },
  { id: 'doubles', seuil: 23, nom: 'Double livraison', icone: 'move_group', texte: 'Deux colis express, deux quais : le premier sorti part.' },
  { id: 'sans', seuil: 28, nom: 'Sans faute', icone: 'local_fire_department', texte: 'Cent colis d’affilée, tous en Express, avec trois vies.' },
];
export const INDICES_OFFERTS = 2;
export const marque = (id) => `ouvert-${id}`; // note « déjà annoncé » dans « vus »

// Deux ouvertures qui ne se comptent pas en colis livrés.
export const DEPOT_2 = { id: 'depot-2', nom: 'Dépôt 2', icone: 'warehouse', sujet: 'Nouveau dépôt', note: `${SEUIL_DEPOT} Tournées`, texte: 'Cent niveaux de plus dans chaque mode, repartis du plus simple, et de nouveaux défis au camion et au Sans faute.' };
export const RUSH = { id: 'rush', nom: 'Rush d’amélioration', icone: 'stars', sujet: 'Nouveau', note: 'Chapitre fini', texte: '« À améliorer », sur la page d’un chapitre, enchaîne ses colis sans Express.' };
// À la fin du premier chapitre, quel que soit le mode ou le dépôt : avant, il n'y a rien à reprendre.
const chapitreFini = (scores) => { const n = {}; for (const k of Object.keys(scores)) { const c = Math.ceil(k / PAR_TOURNEE); n[c] = (n[c] ?? 0) + 1; } return Object.values(n).some((x) => x >= PAR_TOURNEE); };
export const rushOuvert = (p) => NIVEAUX.some((champ) => chapitreFini(p[champ]));

export const palier = (id) => PALIERS.find((p) => p.id === id);
const NIVEAUX = ['meilleurs', 'palettes', 'fragiles', 'doubles'];
const CHAMPS = [...NIVEAUX, 'jour'];
// Le compteur de livraisons est plus récent que les premiers colis : les niveaux notés rattrapent ceux qu'il n'a pas vus.
const notes = (p, champs) => champs.reduce((n, champ) => n + Object.keys(p[champ]).length, 0);
export const toutLivre = (p) => Math.max(p.compteurs.livraisons, notes(p, CHAMPS));
// « reparti » : ce que ce compte valait au nouveau départ. Les modes se rejouent depuis zéro, les statistiques gardent leur total.
export const avance = (p) => (p.reparti ? Math.max(toutLivre(p) - p.reparti, notes(p, NIVEAUX)) : toutLivre(p));
// Après un import, l'avancée est la meilleure des deux : ni un mode refermé, ni tout ouvert d'un coup sur un téléphone neuf.
export const reparti = (p, a, b) => (a.reparti || b.reparti ? Math.max(0, toutLivre(p) - Math.max(avance(a), avance(b))) : 0);
export const atteint = (p, id) => !palier(id) || avance(p) >= palier(id).seuil;
// Un mode déjà joué n'a pas besoin d'être présenté : c'est le cas des sauvegardes d'avant les paliers.
const TRACES = { chrono: ['series'], sans: ['sans', 'essais'] };
const dejaJoue = (p, id) => (TRACES[id] ?? [id]).some((champ) => Object.keys(p[champ]).length > 0);
const neuf = (p, id) => !p.vus.includes(marque(id));
// Après un nouveau départ, les traces d'avant ne disent plus rien : chaque mode s'annonce de nouveau.
// Les modes d'abord, puis le Dépôt 2, puis le rush, qui peut s'ouvrir sur le même colis qu'eux.
export const aAnnoncer = (p) => (PALIERS.find(({ id }) => atteint(p, id) && (p.reparti || !dejaJoue(p, id)) && neuf(p, id))
  ?? [[DEPOT_2, depotOuvert(p, 2)], [RUSH, rushOuvert(p)]].find(([x, ouvert]) => ouvert && neuf(p, x.id))?.[0]);

// Au premier colis livré dans un mode que l'on vient d'ouvrir.
export const offrir = (p, id) => (palier(id) && atteint(p, id) && !p.cadeaux.includes(id) ? { ...p, cadeaux: [...p.cadeaux, id] } : p);

// Ce qu'une remise à zéro garde : les tutoriels vus, pas les annonces de modes, qui se referment. Un niveau 1 livré avant
// l'arrivée des tutoriels vaut pour vu : sans son score, le sien s'ouvrirait.
export const tutosVus = (p) => [...new Set([
  ...p.vus.filter((c) => !c.startsWith(marque(''))),
  ...(p.meilleurs[1] === undefined ? [] : ['tuto']),
  ...[['pal', 'palettes'], ['fra', 'fragiles'], ['dou', 'doubles']].filter(([, champ]) => p[champ][1] !== undefined).flatMap(([m]) => [`tuto-${m}`, m]),
])];
