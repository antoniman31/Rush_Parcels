// Génère levels.json, levels-palettes.json, levels-fragiles.json, levels-doubles.json, leurs quatre jumeaux du Dépôt 2 (levels-2.json…) et levels-jour.json. Graine fixe : relancer le script redonne exactement les mêmes niveaux.
import { readFileSync, writeFileSync } from 'node:fs';
import { resoudre } from '../js/solver.js';
import { pathToFileURL } from 'node:url';
import { TAILLE, RANGEE_SORTIE, RANGEES_DOUBLE, coupsPossibles, deplacer, estResolu, lireNiveau, versTexte } from '../js/engine.js';

const NOMBRE = 100;
const GRAINE = 2026;
const TIRAGES = 6000;
const FAMILLE_MAX = 60000;
const DOUBLES = { nombre: 100, tirages: 6000, graine: 514, depart: 3, murs: false, double: true };
const PALETTES = { nombre: 100, tirages: 9000, graine: 1227, depart: 3, murs: true };

// Générateur mulberry32 : Math.random ne se laisse pas semer.
export function hasard(graine) {
  let a = graine >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function plateauAuHasard(alea, murs = false, double = false) {
  const entier = (n) => Math.floor(alea() * n);
  const occupees = new Set();
  const rangees = double ? RANGEES_DOUBLE : [RANGEE_SORTIE];
  const pieces = rangees.map((y, i) => ({ id: i ? '2' : 'A', x: entier(3), y, long: 2, vertical: false }));
  const casesDe = (p) =>
    Array.from({ length: p.long }, (_, i) => (p.vertical ? (p.y + i) * TAILLE + p.x : p.y * TAILLE + p.x + i));
  pieces.forEach((p) => casesDe(p).forEach((c) => occupees.add(c)));
  const voulues = 5 + entier(9);
  const palettes = [];
  // Tirage réservé aux palettes : sans elles, la suite de nombres (et donc levels.json) ne change pas.
  for (let reste = murs ? 1 + entier(2) : 0; reste > 0; ) {
    const x = entier(TAILLE);
    const y = entier(TAILLE);
    if (y === RANGEE_SORTIE || occupees.has(y * TAILLE + x)) continue;
    occupees.add(y * TAILLE + x);
    palettes.push({ id: '#', x, y, long: 1, vertical: false, fixe: true });
    reste -= 1;
  }
  for (let essai = 0; essai < 80 && pieces.length <= voulues; essai++) {
    const vertical = alea() < 0.55;
    const long = alea() < 0.25 ? 3 : 2;
    const x = entier(vertical ? TAILLE : TAILLE - long + 1);
    const y = entier(vertical ? TAILLE - long + 1 : TAILLE);
    if (!vertical && rangees.includes(y)) continue;
    const p = { id: String.fromCharCode(66 + pieces.length - rangees.length), x, y, long, vertical };
    const c = casesDe(p);
    if (c.some((k) => occupees.has(k))) continue;
    c.forEach((k) => occupees.add(k));
    pieces.push(p);
  }
  return [...pieces, ...palettes];
}

// Toutes les positions atteignables, chacune avec son minimum de coups jusqu'au quai, de la plus proche à la plus loin.
// Les coups étant réversibles, un seul parcours parti de toutes les positions résolues suffit.
// Une position est codée en un nombre (un chiffre de base 6 par pièce) : des textes seraient bien trop lents ici.
export function distances(depart, max) {
  const n = depart.length; // 14 pièces au plus : 6^14 reste un entier exact
  const poids = depart.map((_, i) => TAILLE ** i);
  const pas = depart.map((p) => (p.vertical ? TAILLE : 1));
  const base = depart.map((p) => (p.vertical ? p.x : p.y * TAILLE));
  const long = depart.map((p) => p.long);
  // Double livraison : la position 4 d'un express veut dire « parti » (cases libres, plus aucun coup).
  const double = depart[1]?.id === '2';
  const express = depart.map((_, i) => double && i < 2);
  const parti = TAILLE - 2;
  const codes = [depart.reduce((s, p, i) => s + (p.vertical ? p.y : p.x) * poids[i], 0)];
  const index = new Map([[codes[0], 0]]);
  const aretes = [];
  const debuts = [0];
  const occupe = new Uint8Array(TAILLE * TAILLE);
  const pos = new Array(n);
  for (let k = 0; k < codes.length; k++) {
    const code = codes[k];
    occupe.fill(0);
    for (let i = 0; i < n; i++) {
      pos[i] = Math.floor(code / poids[i]) % TAILLE;
      if (express[i] && pos[i] === parti) continue;
      for (let j = 0; j < long[i]; j++) occupe[base[i] + (pos[i] + j) * pas[i]] = 1;
    }
    for (let i = 0; i < n; i++) {
      if (depart[i].fixe || (express[i] && pos[i] === parti)) continue;
      for (const sens of [-1, 1]) {
        for (let d = 1; ; d++) {
          const bout = sens < 0 ? pos[i] - d : pos[i] + long[i] - 1 + d;
          if (bout < 0 || bout >= TAILLE || occupe[base[i] + bout * pas[i]]) break;
          const voisin = code + sens * d * poids[i];
          let v = index.get(voisin);
          if (v === undefined) {
            if (codes.length >= max) return []; // famille trop grosse : on l'abandonne
            v = codes.push(voisin) - 1;
            index.set(voisin, v);
          }
          aretes.push(v);
        }
      }
    }
    debuts.push(aretes.length);
  }
  const dist = new Int32Array(codes.length).fill(-1);
  const sortie = TAILLE - long[0];
  const file = [];
  codes.forEach((c, k) => {
    if (c % TAILLE === sortie && (!double || Math.floor(c / TAILLE) % TAILLE === parti)) file.push(k);
  });
  // Un départ ne s'annule pas : on remonte alors les arêtes à l'envers. Sinon les coups sont réversibles.
  let antecedents = null;
  if (double) {
    antecedents = codes.map(() => []);
    for (let k = 0; k < codes.length; k++) for (let a = debuts[k]; a < debuts[k + 1]; a++) antecedents[aretes[a]].push(k);
  }
  file.forEach((k) => (dist[k] = 0));
  for (let i = 0; i < file.length; i++) {
    for (const v of antecedents ? antecedents[file[i]] : aretes.slice(debuts[file[i]], debuts[file[i] + 1])) {
      if (dist[v] >= 0) continue;
      dist[v] = dist[file[i]] + 1;
      file.push(v);
    }
  }
  const pieces = (code) =>
    depart.map((p, i) => {
      const q = Math.floor(code / poids[i]) % TAILLE;
      return p.vertical ? { ...p, y: q } : { ...p, x: q };
    });
  // Une position où un colis est déjà parti ne peut pas être un niveau.
  const entiere = (k) => !double || (codes[k] % TAILLE !== parti && Math.floor(codes[k] / TAILLE) % TAILLE !== parti);
  return file.filter(entiere).map((k) => ({
    d: dist[k],
    get pieces() {
      return pieces(codes[k]);
    },
  }));
}

// Un niveau sur cinq (du 10e au 95e) reprend un plateau bien plus facile, pris vers la moitié du rang.
export function respirer(tries) {
  const places = new Map();
  for (let n = 10; n <= tries.length - 5; n += 5) places.set(n - 1, Math.floor(n / 2) - 1);
  const pris = new Set(places.values());
  const reste = tries.filter((_, i) => !pris.has(i));
  return tries.map((_, i) => (places.has(i) ? tries[places.get(i)] : reste.shift()));
}

// Ordre final, en dents de scie : dans chaque chapitre de vingt, une montée, une respiration aux 5e, 10e et 15e, le plus dur en dernier ;
// le chapitre suivant repart plus bas. À minimum égal, le plateau dont une même caisse bouge le plus souvent vient après.
// « a » garde le numéro d'avant : les scores des joueurs s'y rapportent, et le premier niveau, celui du tutoriel, ne bouge pas.
export function ranger(niveaux) {
  const vise = (i) => {
    if (i === 0) return -Infinity;
    const [chapitre, k] = [Math.floor(i / 20), i % 20];
    return chapitre * 15 + k * 2 - ([4, 9, 14].includes(k) ? 16 + chapitre * 8 : 0) + (k === 19 ? 10 : 0);
  };
  const detours = (g) => { const coups = resoudre(lireNiveau(g)); return coups.length - new Set(coups.map((c) => c.piece)).size; };
  const tries = niveaux.map((n, i) => ({ ...n, a: i + 1, d: detours(n.g) }))
    .sort((x, y) => (x.a === 1 ? -1 : y.a === 1 ? 1 : x.m - y.m || x.d - y.d || x.a - y.a));
  const places = niveaux.map((_, i) => i).sort((i, j) => (vise(i) < vise(j) ? -1 : vise(i) > vise(j) ? 1 : i - j));
  const rendu = [];
  places.forEach((place, rang) => { const { g, m, a } = tries[rang]; rendu[place] = { g, m, a }; });
  return rendu;
}

// Une palette qui ne change rien au minimum ne sert à rien : ces positions sont écartées.
const gene = (g, m) => resoudre(lireNiveau(g.replaceAll('#', '.'))).length < m;

function chercher(alea, tirages, murs, double) {
  const familles = [];
  const connues = new Set();
  for (let i = 0; i < tirages; i++) {
    const famille = distances(plateauAuHasard(alea, murs, double), FAMILLE_MAX);
    if (!famille.length) continue;
    // La file est rangée par distance croissante : la dernière position est la plus dure de la famille.
    const max = famille.at(-1).d;
    // Les familles ne sont pas gardées en mémoire : on les recalcule pour les seuls plateaux retenus.
    const empreinte = `${famille.length}:${max}:${famille.at(-1).pieces.map((p) => `${p.x}${p.y}`).sort()}`;
    if (connues.has(empreinte)) continue;
    connues.add(empreinte);
    if (max >= 2) familles.push({ depart: famille.at(-1).pieces, max, rang: familles.length });
  }
  return familles;
}

function generer({ nombre, tirages, graine, depart, murs, double, evites = new Set() }) {
  const alea = hasard(graine);
  const familles = chercher(alea, tirages, murs, double);
  // Courbe visée : de 2 coups jusqu'au plus dur trouvé, montée douce au début.
  const sommet = Math.max(...familles.map((f) => f.max));
  const cibles = Array.from({ length: nombre }, (_, i) => Math.round(depart + (sommet - depart) * (i / (nombre - 1)) ** 1.3));
  // Une seule position par famille, sinon des niveaux se ressembleraient. Les plus durs sont servis en premier.
  const prises = new Set();
  const niveaux = [];
  for (let i = nombre - 1; i >= 0; ) {
    const libres = familles.filter((x) => !prises.has(x.rang));
    const f =
      libres.filter((x) => x.max >= cibles[i]).sort((a, b) => a.max - b.max || a.rang - b.rang)[0] ??
      libres.sort((a, b) => b.max - a.max || a.rang - b.rang)[0];
    if (!f) throw new Error('Pas assez de familles : augmenter le nombre de tirages.');
    prises.add(f.rang);
    const m = Math.min(cibles[i], f.max);
    const choix = distances(f.depart, FAMILLE_MAX).filter((n) => n.d === m);
    let g = versTexte(choix[Math.floor(alea() * choix.length)].pieces);
    for (let essai = 0; murs && !gene(g, m) && essai < 40; essai++) g = versTexte(choix[Math.floor(alea() * choix.length)].pieces);
    if (murs && !gene(g, m)) continue; // famille sans position intéressante : on en prend une autre
    if (evites.has(g)) continue; // déjà dans un autre dépôt
    niveaux.push({ g, m });
    i--;
  }
  return niveaux.sort((a, b) => a.m - b.m);
}

// Caisse fragile : un coup n'est plus réversible, donc « distances » ne suffit pas. On part d'une position
// ordinaire, on rend une caisse fragile, et on ne garde que les cas où cela allonge la solution.
// Dépôt 2 : cent autres plateaux par mode, tirés d'autres graines, jamais un plateau du Dépôt 1. Plus de tirages, pour moins de paliers.
// « stricte » : la caisse fragile est indispensable dès le tirage, sans plateau à corriger ensuite.
const DEPOT_2 = {
  'levels.json': { nombre: 100, tirages: 14000, graine: 90210, depart: 2, murs: false },
  'levels-palettes.json': { nombre: 100, tirages: 20000, graine: 90211, depart: 3, murs: true },
  'levels-fragiles.json': { nombre: 100, tirages: 14000, graine: 90212, essais: 8, stricte: true },
  'levels-doubles.json': { nombre: 100, tirages: 9000, graine: 90213, depart: 3, murs: false, double: true },
};

const FRAGILES = { nombre: 100, tirages: 6500, graine: 731, essais: 8 };

function genererFragiles({ nombre, tirages, graine, essais, stricte = false, evites = new Set() }) {
  const alea = hasard(graine);
  const trouves = [];
  for (const f of chercher(alea, tirages, false)) {
    const famille = distances(f.depart, FAMILLE_MAX);
    const cible = 1 + Math.floor(alea() ** 0.8 * f.max);
    const choix = famille.filter((n) => n.d === cible);
    for (let essai = 0; essai < essais && choix.length; essai++) {
      const pieces = choix[Math.floor(alea() * choix.length)].pieces;
      // Seules les caisses que la solution ordinaire déplace deux fois peuvent être gênées par la règle :
      // en tirer une au hasard ne donnait presque jamais un niveau (14 sur 100 voulus).
      const fois = new Map();
      for (const c of resoudre(pieces)) if (c.piece > 0) fois.set(c.piece, (fois.get(c.piece) ?? 0) + 1);
      const deux = [...fois].filter(([, n]) => n > 1).map(([piece]) => piece);
      if (!deux.length) continue;
      const i = deux[Math.floor(alea() * deux.length)];
      const fragiles = pieces.map((p, k) => (k === i ? { ...p, id: p.id.toLowerCase(), fragile: true } : p));
      const m = resoudre(fragiles)?.length;
      if (m === undefined || m <= cible) continue;
      if (stricte && (!indispensable(fragiles) || evites.has(versTexte(fragiles)))) continue;
      trouves.push({ g: versTexte(fragiles), m, rang: trouves.length });
      break;
    }
  }
  if (trouves.length < nombre) throw new Error(`${trouves.length} niveaux fragiles seulement : augmenter les tirages.`);
  // Courbe visée, comme pour les autres lots : du plus court au plus long, montée douce au début.
  trouves.sort((a, b) => a.m - b.m || a.rang - b.rang);
  const bas = trouves[0].m;
  const haut = trouves.at(-1).m;
  const libres = [...trouves];
  const niveaux = [];
  for (let i = nombre - 1; i >= 0; i--) {
    const cible = Math.round(bas + (haut - bas) * (i / (nombre - 1)) ** 1.3);
    let k = libres.findIndex((x) => x.m >= cible);
    if (k < 0) k = libres.length - 1;
    const [{ g, m }] = libres.splice(k, 1);
    niveaux.push({ g, m });
  }
  return niveaux.sort((a, b) => a.m - b.m);
}

// Figée à sa place de départ, la fragile rend-elle le niveau impossible ? Sinon elle ne sert que de mur.
const indispensable = (pieces) => !resoudre(pieces.map((p) => (p.fragile ? { ...p, use: true } : p)));

// Part des déplacements de la fragile qui condamnent le colis : plus elle est haute, plus il faut réfléchir avant d'y toucher.
function piege(depart) {
  const positions = [depart];
  const index = new Map([[versTexte(depart), 0]]);
  const antecedents = [[]];
  const essais = []; // positions juste après un déplacement de la fragile
  for (let k = 0; k < positions.length; k++) {
    for (const coup of coupsPossibles(positions[k])) {
      const apres = deplacer(positions[k], coup);
      const cle = versTexte(apres);
      let v = index.get(cle);
      if (v === undefined) {
        v = positions.push(apres) - 1;
        index.set(cle, v);
        antecedents.push([]);
      }
      antecedents[v].push(k);
      if (depart[coup.piece].fragile) essais.push(v);
    }
  }
  const sauves = new Set(positions.flatMap((p, k) => (estResolu(p) ? [k] : [])));
  for (const k of sauves) for (const a of antecedents[k]) sauves.add(a);
  return essais.filter((v) => !sauves.has(v)).length / essais.length;
}

// Demande d'Antoni : la fragile est indispensable. Quand elle ne l'est pas, le plateau reste, une autre caisse devient fragile :
// celle qui allonge le plus la solution, puis celle dont un mauvais déplacement bloque le plus souvent.
export function rendreIndispensable({ g, m }) {
  if (indispensable(lireNiveau(g))) return { g, m };
  const solide = g.toUpperCase();
  const choix = [...new Set(solide.replace(/[.A#]/g, ''))].flatMap((id) => {
    const texte = solide.replaceAll(id, id.toLowerCase());
    const pieces = lireNiveau(texte);
    const solution = resoudre(pieces);
    return solution && indispensable(pieces) ? [{ g: texte, m: solution.length, piege: piege(pieces) }] : [];
  });
  if (!choix.length) throw new Error(`Aucune caisse indispensable dans ${g}`);
  choix.sort((a, b) => b.m - a.m || b.piege - a.piege || (a.g < b.g ? -1 : 1));
  return { g: choix[0].g, m: choix[0].m };
}

// Colis du jour : une liste par jour de la semaine, 53 semaines, un minimum fixe du lundi au dimanche. Le dimanche redescend (décidé par Antoni) : un raté coûte cher, la semaine finit sur un colis qu'on réussit.
const JOUR = { minimums: [4, 6, 8, 10, 12, 14, 9], semaines: 53, tirages: 6000, graine: 409 };

function genererJour({ minimums, semaines, tirages, graine }) {
  const alea = hasard(graine);
  const familles = chercher(alea, tirages, false).sort((a, b) => a.max - b.max || a.rang - b.rang);
  const prises = new Set();
  const listes = [];
  for (let j = minimums.length - 1; j >= 0; j--) {
    const m = minimums[j];
    const retenues = familles.filter((f) => !prises.has(f.rang) && f.max >= m).slice(0, semaines);
    if (retenues.length < semaines) throw new Error(`Pas assez de familles à ${m} coups : augmenter les tirages.`);
    listes[j] = retenues.map((f) => {
      prises.add(f.rang);
      const choix = distances(f.depart, FAMILLE_MAX).filter((n) => n.d === m);
      return { g: versTexte(choix[Math.floor(alea() * choix.length)].pieces), m };
    });
  }
  return listes;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const lots = {
    'levels.json': { nombre: NOMBRE, tirages: TIRAGES, graine: GRAINE, depart: 2, murs: false },
    'levels-palettes.json': PALETTES,
    'levels-doubles.json': DOUBLES,
  };
  const ecrireLot = (fichier, reglages) => {
    const niveaux = ranger(respirer(generer(reglages)));
    writeFileSync(fichier, `[\n${niveaux.map((n) => JSON.stringify(n)).join(',\n')}\n]\n`);
    console.log(`${fichier} : ${niveaux.length} niveaux, de ${niveaux[0].m} à ${niveaux.at(-1).m} coups`);
  };
  const ecrireFragiles = () => {
    const niveaux = ranger(respirer(genererFragiles(FRAGILES)).map(rendreIndispensable));
    writeFileSync('levels-fragiles.json', `[\n${niveaux.map((n) => JSON.stringify(n)).join(',\n')}\n]\n`);
    console.log(`levels-fragiles.json : ${niveaux.length} niveaux, de ${niveaux[0].m} à ${niveaux.at(-1).m} coups`);
  };
  const ecrireJour = () => {
    const listes = genererJour(JOUR).map((l) => `[\n${l.map((n) => JSON.stringify(n)).join(',\n')}\n]`);
    writeFileSync('levels-jour.json', `[\n${listes.join(',\n')}\n]\n`);
    console.log(`levels-jour.json : ${listes.length} listes de ${JOUR.semaines}`);
  };
  // « node tools/generate.mjs depot2 levels.json » : un seul fichier du Dépôt 2, pour en lancer quatre de front.
  if (process.argv[2] === 'depot2') {
    for (const fichier of process.argv[3] ? [process.argv[3]] : Object.keys(DEPOT_2)) {
      const evites = new Set(JSON.parse(readFileSync(fichier, 'utf8')).map((n) => n.g));
      const faire = fichier.includes('fragiles') ? genererFragiles : generer;
      // « a » ne sert qu'au Dépôt 1, dont les niveaux ont changé de numéro.
      const niveaux = ranger(faire({ ...DEPOT_2[fichier], evites })).map(({ g, m }) => ({ g, m }));
      const sortie = fichier.replace('.json', '-2.json');
      writeFileSync(sortie, `[\n${niveaux.map((n) => JSON.stringify(n)).join(',\n')}\n]\n`);
      console.log(`${sortie} : ${niveaux.length} niveaux, ${niveaux.map((n) => n.m).join(' ')}`);
    }
    process.exit(0);
  }
  // « node tools/generate.mjs doubles », « fragiles » ou « jour » ne refait que ce lot.
  if (process.argv[2] === 'doubles') {
    ecrireLot('levels-doubles.json', DOUBLES);
    process.exit(0);
  }
  if (process.argv[2] === 'jour') {
    ecrireJour();
    process.exit(0);
  }
  if (process.argv[2] === 'fragiles') {
    ecrireFragiles();
    process.exit(0);
  }
  ecrireFragiles();
  for (const [fichier, reglages] of Object.entries(lots)) ecrireLot(fichier, reglages);
  ecrireJour();
}
