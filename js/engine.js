// Moteur du jeu, sans DOM : le même code sert au navigateur, au générateur et aux tests.
// Un niveau est un texte de 36 caractères, rangée après rangée : « . » vide, « A » colis express, autre majuscule : caisse, « # » palette fixe,
// minuscule : caisse fragile, qui ne bouge qu'une fois. Une fragile déjà déplacée s'écrit « * » (positions en cours seulement).
export const TAILLE = 6;
export const RANGEE_SORTIE = 2;

export function lireNiveau(texte) {
  // Le texte peut venir d'un fichier ou du stockage : on refuse tout ce qui n'est pas un plateau légal.
  if (typeof texte !== 'string' || !/^[A-Za-z.#]{36}$/.test(texte)) throw new Error('Niveau illisible : 36 cases attendues.');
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
  const pieces = [...cases.keys()].sort().map((id) => {
    const c = cases.get(id);
    const vertical = c[1] - c[0] === TAILLE;
    const pas = vertical ? TAILLE : 1;
    const x = c[0] % TAILLE;
    const y = Math.floor(c[0] / TAILLE);
    const droite = c.every((v, i) => v === c[0] + i * pas) && (vertical || x + c.length <= TAILLE);
    if (c.length < 2 || c.length > 3 || !droite) throw new Error(`Niveau invalide : caisse ${id} mal formée.`);
    return /[a-z]/.test(id) ? { id, x, y, long: c.length, vertical, fragile: true } : { id, x, y, long: c.length, vertical };
  });
  const express = pieces[0];
  if (express?.id !== 'A' || express.vertical || express.long !== 2 || express.y !== RANGEE_SORTIE) {
    throw new Error('Niveau invalide : colis express absent ou mal placé.');
  }
  // Une caisse horizontale devant la sortie ne pourrait jamais s'écarter.
  const bouche = (p) => p !== express && !p.vertical && p.y === RANGEE_SORTIE && p.x > express.x;
  if ([...pieces, ...palettes].some(bouche)) throw new Error('Niveau invalide : la sortie est condamnée.');
  // Les palettes en dernier : la pièce 0 reste le colis express.
  return [...pieces, ...palettes];
}

function grille(pieces) {
  const g = Array(TAILLE * TAILLE).fill('.');
  for (const p of pieces) {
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
    if (p.fixe || p.use) return;
    const debut = p.vertical ? p.y : p.x;
    const libre = (n) => n >= 0 && n < TAILLE && g[p.vertical ? n * TAILLE + p.x : p.y * TAILLE + n] === '.';
    for (let d = 1; libre(debut - d); d++) coups.push({ piece, delta: -d });
    for (let d = 1; libre(debut + p.long - 1 + d); d++) coups.push({ piece, delta: d });
  });
  return coups;
}

export const deplacer = (pieces, { piece, delta }) =>
  pieces.map((p, i) => {
    if (i !== piece) return p;
    const usee = p.fragile ? { use: true } : {};
    return p.vertical ? { ...p, ...usee, y: p.y + delta } : { ...p, ...usee, x: p.x + delta };
  });

export function jouer(pieces, coup) {
  if (!coupsPossibles(pieces).some((c) => c.piece === coup.piece && c.delta === coup.delta)) {
    throw new Error('Coup impossible.');
  }
  return deplacer(pieces, coup);
}

export const estResolu = (pieces) => pieces[0].x + pieces[0].long === TAILLE;
