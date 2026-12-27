// Génère levels.json, levels-palettes.json et levels-jour.json. Graine fixe : relancer le script redonne exactement les mêmes niveaux.
import { writeFileSync } from 'node:fs';
import { resoudre } from '../js/solver.js';
import { pathToFileURL } from 'node:url';
import { TAILLE, RANGEE_SORTIE, lireNiveau, versTexte } from '../js/engine.js';

const NOMBRE = 100;
const GRAINE = 2026;
const TIRAGES = 6000;
const FAMILLE_MAX = 60000;
const PALETTES = { nombre: 20, tirages: 2500, graine: 1227, depart: 3, murs: true };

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

export function plateauAuHasard(alea, murs = false) {
  const entier = (n) => Math.floor(alea() * n);
  const occupees = new Set();
  const pieces = [{ id: 'A', x: entier(3), y: RANGEE_SORTIE, long: 2, vertical: false }];
  const casesDe = (p) =>
    Array.from({ length: p.long }, (_, i) => (p.vertical ? (p.y + i) * TAILLE + p.x : p.y * TAILLE + p.x + i));
  casesDe(pieces[0]).forEach((c) => occupees.add(c));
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
    if (!vertical && y === RANGEE_SORTIE) continue;
    const p = { id: String.fromCharCode(65 + pieces.length), x, y, long, vertical };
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
      for (let j = 0; j < long[i]; j++) occupe[base[i] + (pos[i] + j) * pas[i]] = 1;
    }
    for (let i = 0; i < n; i++) {
      if (depart[i].fixe) continue;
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
    if (c % TAILLE === sortie) file.push(k);
  });
  file.forEach((k) => (dist[k] = 0));
  for (let i = 0; i < file.length; i++) {
    for (let a = debuts[file[i]]; a < debuts[file[i] + 1]; a++) {
      const v = aretes[a];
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
  return file.map((k) => ({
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

// Une palette qui ne change rien au minimum ne sert à rien : ces positions sont écartées.
const gene = (g, m) => resoudre(lireNiveau(g.replaceAll('#', '.'))).length < m;

function chercher(alea, tirages, murs) {
  const familles = [];
  const connues = new Set();
  for (let i = 0; i < tirages; i++) {
    const famille = distances(plateauAuHasard(alea, murs), FAMILLE_MAX);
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

function generer({ nombre, tirages, graine, depart, murs }) {
  const alea = hasard(graine);
  const familles = chercher(alea, tirages, murs);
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
    niveaux.push({ g, m });
    i--;
  }
  return niveaux.sort((a, b) => a.m - b.m);
}

// Colis du jour : une liste par jour de la semaine, 53 semaines, un minimum fixe du lundi au dimanche.
const JOUR = { minimums: [3, 5, 7, 9, 11, 13, 15], semaines: 53, tirages: 6000, graine: 409 };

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
  };
  for (const [fichier, reglages] of Object.entries(lots)) {
    const tries = generer(reglages);
    const niveaux = reglages.murs ? tries : respirer(tries);
    writeFileSync(fichier, `[\n${niveaux.map((n) => JSON.stringify(n)).join(',\n')}\n]\n`);
    console.log(`${fichier} : ${niveaux.length} niveaux, de ${niveaux[0].m} à ${niveaux.at(-1).m} coups`);
  }
  const listes = genererJour(JOUR).map((l) => `[\n${l.map((n) => JSON.stringify(n)).join(',\n')}\n]`);
  writeFileSync('levels-jour.json', `[\n${listes.join(',\n')}\n]\n`);
  console.log(`levels-jour.json : ${listes.length} listes de ${JOUR.semaines}`);
}
