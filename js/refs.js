// Les réf cachées dans les caisses : le nom de leur univers, sa médaille, et une phrase pour chacune. Rien ne raconte la fin d'une œuvre.
import { REFS } from './dessins.js';

// univers : [nom affiché, médaille, icône, phrase de la caisse à 2 cases, phrase de celle à 3 cases], par ordre alphabétique du nom.
export const UNIVERS = {
  asterix: ['Astérix', 'Tombé dedans petit', 'wine_bar', 'Celle du druide donne une force surhumaine.', 'La réplique favorite du livreur de menhirs.'],
  dc: ['DC', 'Meilleur détective', 'psychology', 'La ville du héros le plus rapide.', 'La réplique du justicier masqué de Gotham.'],
  fallout: ['Fallout', 'Monnaie en capsules', 'inventory_2', 'Un abri d’où l’on sort pour la première fois.', 'La phrase qui ouvre les épisodes de la série.'],
  gremlins: ['Gremlins', 'Ne pas mouiller', 'wb_sunny', 'Une des trois règles : jamais d’eau.', 'La règle à ne surtout pas oublier.'],
  gta: ['GTA', 'Voiture empruntée', 'local_shipping', 'Ce qui s’affiche quand ça tourne mal.', 'La phrase de CJ, de retour dans son quartier.'],
  halo: ['Halo', 'Finir le combat', 'military_tech', 'Le nom et le matricule du Major.', 'Le mot d’ordre du troisième épisode.'],
  potter: ['Harry Potter', 'Courrier par hibou', 'approval', 'Un quai qui se cache derrière un mur.', 'Méfait accompli : la carte redevient vierge.'],
  indiana: ['Indiana Jones', 'Fouet et chapeau', 'route', 'Un archéologue qui a peur des serpents.', 'La relique que tout le monde cherche.'],
  ironman: ['Iron Man', 'Bricolé dans une grotte', 'bolt', 'Des mots tendres, trois mille fois.', 'Gravé sur un cadeau de Pepper.'],
  jurassic: ['Jurassic Park', 'Conservé dans l’ambre', 'neurology', 'De quoi réveiller des créatures disparues.', 'L’île où se trouve le parc.'],
  element: ['Le Cinquième Élément', 'Quatre pierres', 'category', 'Le papier que Leeloo montre à tout le monde.', 'Le grand boum, avec les mots de Leeloo.'],
  anneaux: ['Le Seigneur des anneaux', 'L’Anneau unique', 'stars', 'Le petit nom que Gollum donne à l’anneau.', 'Un magicien barre le passage sur un pont.'],
  marvel: ['Marvel', 'Rassemblement', 'move_group', 'Le cri de ralliement de l’équipe.', 'Un marteau que seul un cœur digne soulève.'],
  minecraft: ['Minecraft', 'Encore un bloc', 'add_box', 'Le bruit à ne pas entendre dans son dos.', 'Les deux premiers visages du jeu.'],
  monopoly: ['Monopoly', 'Case départ', 'home', 'La case où personne ne veut finir.', 'La carte qui envoie droit en prison.'],
  pacman: ['Pac-Man', 'Avaleur de pastilles', 'timer', 'Le bruit d’un rond jaune affamé.', 'Deux des quatre fantômes.'],
  pokemon: ['Pokémon', 'Attrapez-les tous', 'verified', 'Le cri de la souris électrique.', 'Le message d’une attaque bien choisie.'],
  portal: ['Portal', 'Salle de test', 'swap_horiz', 'Là où chaque essai commence.', 'Un message griffonné sur un mur.'],
  futur: ['Retour vers le futur', '88 miles à l’heure', 'speed', 'La vitesse à atteindre.', 'La puissance qu’il faut pour partir.'],
  sonic: ['Sonic', 'Course aux anneaux', 'sports_score', 'La devise du hérisson bleu.', 'Un anneau en poche, et la course continue.'],
  fantomes: ['SOS Fantômes', 'Effluves croisés', 'local_fire_department', 'La question posée par la chanson.', 'La consigne à respecter quand on tire à plusieurs.'],
  spiderman: ['Spider-Man', 'Voisin sympa', 'today', 'Un photographe de presse très discret.', 'La leçon de l’oncle Ben.'],
  starwars: ['Star Wars', 'La Force est là', 'workspace_premium', 'La réponse la plus célèbre à « je t’aime ».', 'Ce ne sont pas ceux que vous recherchez.'],
  mario: ['Super Mario', 'Une pièce de plus', 'flag', 'Là où l’aventure commence.', 'La princesse n’est jamais dans le bon.'],
  tetris: ['Tetris', 'Ligne complète', 'calendar_month', 'Le meilleur coup : quatre lignes d’un seul.', 'Le créateur du jeu.'],
  zelda: ['Zelda', 'Coffre ouvert', 'package_2', 'Partir seul est dangereux : un cadeau s’impose.', 'Un instrument de musique, à manier avec soin.'],
};
export const PALIERS_REFS = [
  [1, 'Bien vu', 'package_2'], [10, 'Œil ouvert', 'lightbulb'], [15, 'Curieux', 'psychology'], [20, 'Bon observateur', 'verified'], [25, 'Fin limier', 'route'],
  [30, 'Cinéphile', 'stars'], [35, 'Joueur confirmé', 'sports_score'], [40, 'Encyclopédie', 'neurology'], [45, 'Presque tout', 'military_tech'], [REFS.length, 'Rien ne t’échappe', 'diamond'],
];
export const idUnivers = (univers) => `ref-${univers}`;
// Médailles du jeu dont le nom reste secret jusqu'à ce qu'on les gagne ou qu'on les dévoile.
export const CACHEES = ['fragiles', 'niveaux', 'casse-tete', 'genie', 'dimanche', 'jours-100', 'grosse-journee', 'affilee-50'];
export const DEVOILABLES = [...CACHEES, ...Object.keys(UNIVERS).map(idUnivers)];

export const trouver = (p, id) => (p.refs.includes(id) ? p : { ...p, refs: [...p.refs, id] });
export const devoiler = (p, id) => (p.revelees.includes(id) ? p : { ...p, revelees: [...p.revelees, id] });

// Ce que dit la fiche d'une réf trouvée.
export function raconter(p, ref) {
  const [nom, , , deux, trois] = UNIVERS[ref.univers];
  const reste = REFS.filter((r) => r.univers === ref.univers && !p.refs.includes(r.id)).length;
  return { nom, texte: `${ref.long === 2 ? deux : trois} ${reste ? `Encore ${reste} réf à trouver pour cet univers.` : 'Univers complet.'}` };
}
