// Modes et défis ouverts un par un, sans DOM. Une « livraison » est un colis sorti, dans n'importe quel mode, colis refaits compris :
// ne compter que les niveaux neufs enfermerait dehors un joueur qui a déjà fini les tournées.
export const PALIERS = [
  { id: 'jour', seuil: 5, nom: 'Colis du jour', icone: 'calendar_month', texte: 'Un plateau par jour, de plus en plus dur du lundi au dimanche. Joue chaque jour pour allonger ta série.' },
  { id: 'palettes', seuil: 10, nom: 'Palettes', icone: 'pallet', texte: 'Des palettes fixes bloquent le passage : contourne-les.' },
  { id: 'chrono', seuil: 15, nom: 'Le camion part', icone: 'timer', texte: 'Cinq colis d’affilée, contre la montre. Ni tampon ni indice.' },
  { id: 'fragiles', seuil: 20, nom: 'Caisse fragile', icone: 'wine_bar', texte: 'Une caisse ne bouge qu’une fois. Choisis bien le moment.' },
  { id: 'doubles', seuil: 25, nom: 'Double livraison', icone: 'move_group', texte: 'Deux colis express, deux quais : le premier sorti part.' },
  { id: 'sans', seuil: 30, nom: 'Sans faute', icone: 'local_fire_department', texte: 'Cent colis d’affilée, tous en Express, avec trois vies.' },
];
export const INDICES_OFFERTS = 2;
export const marque = (id) => `ouvert-${id}`; // note « déjà annoncé » dans « vus »

export const palier = (id) => PALIERS.find((p) => p.id === id);
const CHAMPS = ['meilleurs', 'palettes', 'fragiles', 'doubles', 'jour'];
// Le compteur de livraisons est plus récent que les premiers colis : les niveaux notés rattrapent ceux qu'il n'a pas vus.
export const avance = (p) => Math.max(p.compteurs.livraisons, CHAMPS.reduce((n, champ) => n + Object.keys(p[champ]).length, 0));
export const atteint = (p, id) => !palier(id) || avance(p) >= palier(id).seuil;
// Un mode déjà joué n'a pas besoin d'être présenté : c'est le cas des sauvegardes d'avant les paliers.
const TRACES = { chrono: ['series'], sans: ['sans', 'essais'] };
const dejaJoue = (p, id) => (TRACES[id] ?? [id]).some((champ) => Object.keys(p[champ]).length > 0);
export const aAnnoncer = (p) => PALIERS.find(({ id }) => atteint(p, id) && !dejaJoue(p, id) && !p.vus.includes(marque(id)));

// Au premier colis livré dans un mode que l'on vient d'ouvrir.
export const offrir = (p, id) => (palier(id) && atteint(p, id) && !p.cadeaux.includes(id) ? { ...p, cadeaux: [...p.cadeaux, id] } : p);

// Ce qu'une remise à zéro garde : les tutoriels vus, pas les annonces de modes, qui se referment. Un niveau 1 livré avant
// l'arrivée des tutoriels vaut pour vu : sans son score, le sien s'ouvrirait.
export const tutosVus = (p) => [...new Set([
  ...p.vus.filter((c) => !PALIERS.some(({ id }) => marque(id) === c)),
  ...(p.meilleurs[1] === undefined ? [] : ['tuto']),
  ...[['pal', 'palettes'], ['fra', 'fragiles'], ['dou', 'doubles']].filter(([, champ]) => p[champ][1] !== undefined).flatMap(([m]) => [`tuto-${m}`, m]),
])];
