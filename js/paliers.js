// Modes et missions (« mission : true », l'onglet qui les porte) ouverts un par un, sans DOM. Une « livraison » est un colis sorti, dans n'importe quel mode, colis refaits compris :
// ne compter que les niveaux neufs enfermerait dehors un joueur qui a déjà fini les tournées.
// Aucun palier ne tombe sur celui d'un article de la Collection : deux ouvertures sous le même nombre se confondraient.
import { depotOuvert, SEUIL_DEPOT } from './depots.js';
import { PAR_TOURNEE } from './tournees.js';
import { CATEGORIES } from './habillages.js';

export const PALIERS = [
  { id: 'jour', seuil: 2, mission: true, nom: 'Colis du jour', icone: 'calendar_month', texte: 'Un plateau par jour, de plus en plus dur jusqu’au samedi. Reviens chaque jour pour allonger ta série.' },
  { id: 'palettes', seuil: 8, nom: 'Palettes', icone: 'pallet', texte: 'Des palettes fixes bloquent le passage\u00a0: contourne\u2011les.', aussi: '«\u00a0Au hasard\u00a0» s’ouvre aussi\u00a0: il tire un niveau dans un de tes modes.' },
  { id: 'fragiles', seuil: 13, nom: 'Caisse fragile', icone: 'wine_bar', texte: 'Une caisse ne bouge qu’une fois. Choisis bien le moment.' },
  { id: 'doubles', seuil: 18, nom: 'Double livraison', icone: 'move_group', texte: 'Deux colis express, deux quais\u00a0: le premier sorti part.' },
  { id: 'chrono', seuil: 23, mission: true, nom: 'Le camion part', icone: 'timer', texte: 'Cinq colis d’affilée, contre la montre. Ni tampon ni indice.', regles: [['package_2', 'Cinq colis d’affilée'], ['timer', 'Contre la montre'], ['lightbulb', 'Ni tampon ni indice']] },
  { id: 'sans', seuil: 28, mission: true, nom: 'Sans faute', icone: 'local_fire_department', texte: 'Jusqu’à cent colis d’affilée, tous en Express, avec trois vies.', regles: [['package_2', 'Jusqu’à cent colis d’affilée'], ['bolt', 'Tous en Express'], ['local_fire_department', 'Trois vies']] },
];
export const INDICES_OFFERTS = 2;
export const marque = (id) => `ouvert-${id}`; // note « déjà annoncé » dans « vus »
// Avec un seul mode ouvert, tirer un niveau au hasard n'apporte rien : il s'ouvre avec le deuxième.
export const HASARD = { id: 'hasard', seuil: PALIERS.find(({ id }) => id === 'palettes').seuil, nom: 'Au hasard', texte: 'Tire un niveau dans un de tes modes ouverts.' };
// La Collection s'ouvre avec son premier article à gagner : avant, il n'y a rien à y choisir.
export const SEUIL_COLLECTION = Math.min(...CATEGORIES.flatMap((c) => c.choix.map((h) => h.seuil)).filter(Boolean));
export const collectionOuverte = (express) => express >= SEUIL_COLLECTION;

// Rien à ouvrir : dire une fois que les réf existent, à qui n'en a trouvé aucune.
export const REFS_CACHEES = { id: 'refs', vu: 'tuto-refs', seuil: 11 };
export const TUTO_RUSH = 'tuto-rush';

// Deux ouvertures qui ne se comptent pas en colis livrés.
export const DEPOT_2 = { id: 'depot-2', nom: 'Dépôt 2', icone: 'warehouse', sujet: 'Nouveau dépôt', note: `${SEUIL_DEPOT} niveaux`, texte: 'Cent niveaux de plus dans chaque mode, en repartant du plus simple, et de nouvelles missions au camion et au Sans faute.' };
export const RUSH = { id: 'rush', nom: 'Rush d’amélioration', icone: 'stars', sujet: 'Nouveau', note: '', texte: 'Il te redonne tes colis sans Express, l’un après l’autre. Fais le minimum de coups pour gagner le tampon.' };
// Quatre colis sans Express dans un même chapitre, ou un premier chapitre fini : le second cas sert les bons joueurs, qui n'en laissent jamais quatre.
export const RUSH_MANQUES = 4;
const parChapitre = (scores) => { const n = {}; for (const k of Object.keys(scores)) { const c = Math.ceil(k / PAR_TOURNEE); n[c] = (n[c] ?? 0) + 1; } return n; };
// Les colis livrés du chapitre le plus avancé, tous modes confondus.
export const meilleurChapitre = (p) => Math.max(0, ...NIVEAUX.flatMap((champ) => Object.values(parChapitre(p[champ]))));
// Chapitres finis, tous modes et dépôts : chacun donne ses indices spéciaux.
export const chapitresFinis = (p) => NIVEAUX.flatMap((champ) => Object.values(parChapitre(p[champ]))).filter((n) => n >= PAR_TOURNEE).length;
// « manques » : le plus grand nombre de colis sans Express d'un chapitre. Une fois annoncé, le rush reste ouvert, même si tout est repassé en Express.
export const rushOuvert = (p, manques = 0) => p.vus.includes(marque(RUSH.id)) || manques >= RUSH_MANQUES || meilleurChapitre(p) >= PAR_TOURNEE;

export const palier = (id) => PALIERS.find((p) => p.id === id);
const NIVEAUX = ['meilleurs', 'palettes', 'fragiles', 'doubles'];
const CHAMPS = [...NIVEAUX, 'jour'];
// Le compteur de livraisons est plus récent que les premiers colis : les niveaux notés rattrapent ceux qu'il n'a pas vus.
const notes = (p, champs) => champs.reduce((n, champ) => n + Object.keys(p[champ]).length, 0);
export const toutLivre = (p) => Math.max(p.compteurs.livraisons, notes(p, CHAMPS));
export const atteint = (p, id) => !palier(id) || toutLivre(p) >= palier(id).seuil;
// Un mode déjà joué n'a pas besoin d'être présenté : c'est le cas des sauvegardes d'avant les paliers.
const TRACES = { chrono: ['series', 'ratees'], sans: ['sans', 'essais'] };
const dejaJoue = (p, id) => (TRACES[id] ?? [id]).some((champ) => Object.keys(p[champ]).length > 0);
const neuf = (p, id) => !p.vus.includes(marque(id));

// « Nouveau » : ouvert, mais jamais visité. L'annonce ne compte pas : on peut l'avoir fermée d'un geste.
export const VISITABLES = [...PALIERS.map(({ id }) => id), 'collection', 'depot-2'];
export const visite = (id) => `visite-${id}`;
export const nouveau = (p, id) => VISITABLES.includes(id) && !p.vus.includes(visite(id)) && !(palier(id) && dejaJoue(p, id));
// Les modes d'abord, puis le Dépôt 2, puis le rush, qui peut s'ouvrir sur le même colis qu'eux, et les réf quand rien ne s'ouvre.
export const aAnnoncer = (p, manques = 0) => (PALIERS.find(({ id }) => atteint(p, id) && !dejaJoue(p, id) && neuf(p, id))
  ?? [[DEPOT_2, depotOuvert(p, 2)], [RUSH, rushOuvert(p, manques)]].find(([x, ouvert]) => ouvert && neuf(p, x.id))?.[0]
  ?? (toutLivre(p) >= REFS_CACHEES.seuil && !p.refs.length && !p.vus.includes(REFS_CACHEES.vu) ? REFS_CACHEES : undefined));

// Au premier colis livré dans un mode que l'on vient d'ouvrir.
export const offrir = (p, id) => (palier(id) && atteint(p, id) && !p.cadeaux.includes(id) ? { ...p, cadeaux: [...p.cadeaux, id] } : p);

// Ce qu'une remise à zéro garde : les tutoriels vus, pas les annonces de modes, qui se referment. Un niveau 1 livré avant
// l'arrivée des tutoriels vaut pour vu : sans son score, le sien s'ouvrirait.
export const tutosVus = (p) => [...new Set([
  ...p.vus.filter((c) => !c.startsWith(marque('')) && !c.startsWith(visite(''))),
  ...(p.meilleurs[1] === undefined ? [] : ['tuto']),
  ...[['pal', 'palettes'], ['fra', 'fragiles'], ['dou', 'doubles']].filter(([, champ]) => p[champ][1] !== undefined).flatMap(([m]) => [`tuto-${m}`, m]),
])];
