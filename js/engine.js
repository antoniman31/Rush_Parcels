// Moteur du jeu, sans DOM : le même code sert au navigateur, au générateur et aux tests.
// Un niveau est un texte de 36 caractères, rangée après rangée : « . » vide, « A » colis express, autre majuscule : caisse, « # » palette fixe,
// minuscule : caisse fragile, qui ne bouge qu'une fois. Une fragile déjà déplacée s'écrit « * » (positions en cours seulement).
export const TAILLE = 6;
export const RANGEE_SORTIE = 2;
// Double livraison : « A » et « 2 » ont chacun leur quai, et partent dès qu'ils l'atteignent.
export const RANGEES_DOUBLE = [1, 4];
export const estExpress = (p) => p.id === 'A' || p.id === '2';

export function lireNiveau(texte) {
  // Le texte peut venir d'un fichier ou du stockage : on refuse tout ce qui n'est pas un plateau légal.
  if (typeof texte !== 'string' || !/^[A-Za-z2.#]{36}$/.test(texte)) throw new Error('Niveau illisible\u00a0: 36 cases attendues.');
  const cases = new Map();
  const palettes = [];
  [...texte].forEach((lettre, i) => {
    if (lettre === '.') return;
    if (lettre === '#') {
      palettes.push({ id: '#', x: i % TAILLE, y: Math.floor(i / TAILLE), long: 1, vertical: false, fixe: true });
      return;
    }
    if (!cases.has(lettre)) cases.set(lettre, []);
    cases.get(lettre).push(i);
  });
  // Les express en tête (pièces 0 et 1), les caisses ensuite par lettre.
  const ordre = (id) => (id === 'A' ? '0' : id === '2' ? '1' : id);
  const pieces = [...cases.keys()].sort((a, b) => (ordre(a) < ordre(b) ? -1 : 1)).map((id) => {
    const c = cases.get(id);
    const vertical = c[1] - c[0] === TAILLE;
    const pas = vertical ? TAILLE : 1;
    const x = c[0] % TAILLE;
    const y = Math.floor(c[0] / TAILLE);
    const droite = c.every((v, i) => v === c[0] + i * pas) && (vertical || x + c.length <= TAILLE);
    if (c.length < 2 || c.length > 3 || !droite) throw new Error(`Niveau invalide\u00a0: caisse ${id} mal formée.`);
    return /[a-z]/.test(id) ? { id, x, y, long: c.length, vertical, fragile: true } : { id, x, y, long: c.length, vertical };
  });
  const express = pieces.filter(estExpress);
  const rangees = express.length === 2 ? RANGEES_DOUBLE : [RANGEE_SORTIE];
  const bienPlaces = express[0]?.id === 'A'
    && express.every((p, i) => !p.vertical && p.long === 2 && p.y === rangees[i] && (express.length === 1 || p.x + p.long < TAILLE));
  if (!bienPlaces) throw new Error('Niveau invalide\u00a0: colis express absent ou mal placé.');
  // Une caisse horizontale devant une sortie ne pourrait jamais s'écarter.
  const bouche = (p) => !estExpress(p) && !p.vertical && express.some((e) => p.y === e.y && p.x > e.x);
  if ([...pieces, ...palettes].some(bouche)) throw new Error('Niveau invalide\u00a0: la sortie est condamnée.');
  // Les palettes en dernier : la pièce 0 reste le colis express.
  return [...pieces, ...palettes];
}

function grille(pieces) {
  const g = Array(TAILLE * TAILLE).fill('.');
  for (const p of pieces) {
    if (p.parti) continue;
    for (let i = 0; i < p.long; i++) {
      // Usée, la fragile doit donner un autre texte : le solveur confondrait sinon deux positions différentes.
      g[p.vertical ? (p.y + i) * TAILLE + p.x : p.y * TAILLE + p.x + i] = p.use ? '*' : p.id;
    }
  }
  return g;
}

export const versTexte = (pieces) => grille(pieces).join('');

// Un coup = une pièce glissée d'autant de cases qu'on veut ; delta négatif vers la gauche ou le haut.
export function coupsPossibles(pieces) {
  const g = grille(pieces);
  const coups = [];
  pieces.forEach((p, piece) => {
    if (p.fixe || p.use || p.parti) return;
    const debut = p.vertical ? p.y : p.x;
    const libre = (n) => n >= 0 && n < TAILLE && g[p.vertical ? n * TAILLE + p.x : p.y * TAILLE + n] === '.';
    for (let d = 1; libre(debut - d); d++) coups.push({ piece, delta: -d });
    for (let d = 1; libre(debut + p.long - 1 + d); d++) coups.push({ piece, delta: d });
  });
  return coups;
}

export const deplacer = (pieces, { piece, delta }) => {
  const double = pieces[1]?.id === '2';
  return pieces.map((p, i) => {
    if (i !== piece) return p;
    const usee = p.fragile ? { use: true } : {};
    const apres = p.vertical ? { ...p, ...usee, y: p.y + delta } : { ...p, ...usee, x: p.x + delta };
    if (double && estExpress(p) && apres.x + apres.long === TAILLE) apres.parti = true;
    return apres;
  });
};

export function jouer(pieces, coup) {
  if (!coupsPossibles(pieces).some((c) => c.piece === coup.piece && c.delta === coup.delta)) {
    throw new Error('Coup impossible.');
  }
  return deplacer(pieces, coup);
}

export const estResolu = (pieces) => pieces.every((p) => !estExpress(p) || p.x + p.long === TAILLE);

// Double appui : le glissement évident d'une pièce, ou 0. Au quai s'il est atteignable, sinon au bout du seul côté libre ;
// deux côtés libres seraient ambigus, et une caisse fragile ne doit pas perdre son unique déplacement sur un appui de trop.
export function filer(pieces, piece) {
  const p = pieces[piece];
  if (p.fragile) return 0;
  const deltas = coupsPossibles(pieces).filter((c) => c.piece === piece).map((c) => c.delta);
  const quai = TAILLE - p.long - p.x;
  if ((p.id === 'A' || p.id === '2') && deltas.includes(quai)) return quai;
  const [min, max] = [Math.min(0, ...deltas), Math.max(0, ...deltas)];
  return min && max ? 0 : min + max;
}
