// Progression, sans DOM ni stockage : { v, meilleurs, palettes, fragiles et doubles : { numéro: coups }, theme, utilises : indices dépensés, jour : { date : coups }, son, vibre, confirmer : demander avant « Recommencer », veille : écran allumé en partie, masquer : cacher le minimum, caisse, colis, ambiance, tentatives : { date : { n : essais faits, r : essai qui a livré } } du colis du jour, payes : jours ratés sauvés avec un indice spécial, refus : dernier jour raté que le joueur n'a pas voulu sauver, ouvertes : primes déjà ouvertes, cadeaux : modes dont les indices offerts sont reçus, refs : réf trouvées, revelees : médailles cachées dévoilées, speciaux : indices spéciaux reçus, speciales : { mode/niveau: spéciaux pris }, aidees : Express obtenus avec un spécial, ratees : { série: { t : temps, r : rangs des colis ratés } } }.
import { CATEGORIES, defauts, connu } from './habillages.js';
import { PALIERS, DEPOT_2, RUSH, marque, REFS_CACHEES, TUTO_RUSH, VISITABLES, visite } from './paliers.js';
import { REFS } from './dessins.js';
import { DEVOILABLES } from './refs.js';
import { depotDe, depotOuvert, numeroAffiche } from './depots.js';
import { CLES_DEFIS, LOTS, cleSerieValable } from './defis.js';
import { noterSerie } from './chrono.js';
import { IDENTIFIANTS } from './medailles.js';
import { SPECIAUX_PAR_NIVEAU } from './indice.js';
import { ESSAIS_PAR_JOUR, gainValable } from './primes.js';
import { neufs, lireCompteurs, fusionnerCompteurs } from './compteurs.js';

export const THEMES = ['systeme', 'clair', 'sombre'];
export const ANIMATIONS = ['lentes', 'normales', 'rapides'];
export const VOLUMES = ['bas', 'moyen', 'fort'];
export const VIBRATIONS = ['courtes', 'longues'];
export const APPUIS = ['court', 'normal', 'long'];
export const OUVERTURES = ['accueil', 'jour'];
export const COUPS_INDICE = ['manuel', 'auto'];
const CHOIX = { animations: ANIMATIONS, volume: VOLUMES, vibrations: VIBRATIONS, appui: APPUIS, ouvrir: OUVERTURES, coupIndice: COUPS_INDICE };

// Une fois par mois : compté depuis le dernier export, le dernier « Plus tard » ou, à défaut, le premier jour de jeu.
export const rappelDu = (aujourdhui, { exporte = '', vu = '' }, depuis) => {
  const repere = [exporte, vu, depuis].filter(Boolean).sort().at(-1);
  return Boolean(repere) && (Date.parse(aujourdhui) - Date.parse(repere)) / 86400000 >= 30;
};
// Réglages ajoutés après coup : une ancienne sauvegarde prend ces valeurs de départ.
// double : double appui sur une caisse ; rideau, rideauLancement, rideauDepot : le rideau à lames en fin de chapitre, au démarrage, à l'ouverture du Dépôt 2 ; surprise : ouverture animée des primes ; petites : caisses, quai et tampon ; enchainer : niveau suivant tout seul ; gaucher : barre du bas inversée.
const REGLAGES = { double: true, confirmerIndice: true, coupIndice: 'manuel', surprise: true, rideau: true, rideauLancement: true, rideauDepot: true, petites: true, medailles: true, enchainer: false, gaucher: false, animations: 'normales', volume: 'moyen', fete: true, vibrations: 'courtes', appui: 'normal', ouvrir: 'accueil', discretes: false, rappel: true };

// « Réglages d'origine » : tout ce que montre l'écran Réglages revient au départ ; l'habillage choisi seulement sur demande. Ni score ni médaille.
export function dorigine(p, habillage) {
  const depart = vide();
  const cles = GOUTS.filter((c) => c !== 'depuis' && (habillage || !(c in defauts())));
  return { ...p, ...Object.fromEntries(cles.map((c) => [c, depart[c]])) };
}
// Ce que « Tout effacer » garde : les goûts du joueur, pas ses scores.
export const GOUTS = ['theme', 'son', 'vibre', 'confirmer', 'veille', 'masquer', 'caisse', 'colis', 'ambiance', 'depuis', ...Object.keys(REGLAGES)];
// Le tutoriel et les consignes de mode : une fois vus (ou passés), ils ne reviennent pas seuls.
export const CONSIGNES = ['tuto', 'tuto-pal', 'tuto-fra', 'tuto-dou', 'pal', 'fra', 'dou', 'jour', 'chrono', ...[...PALIERS, DEPOT_2, RUSH].map(({ id }) => marque(id)), ...VISITABLES.map(visite), REFS_CACHEES.vu, TUTO_RUSH, 'tuto-speciaux', 'tuto-indices', 'anim-medailles', 'anim-surprise']; // les deux derniers : le bandeau « désactivable » déjà montré

// La numérotation des niveaux, notée dans la sauvegarde : 2 depuis la grande mise à jour. Une plus petite ne se reprend pas (depart.js).
export const CLASSEMENT = 2;
export const vide = () => ({ v: 1, meilleurs: {}, palettes: {}, fragiles: {}, doubles: {}, theme: 'systeme', usages: {}, utilises: 0, jour: {}, son: true, vibre: true, confirmer: true, veille: false, masquer: false, ...REGLAGES, compteurs: neufs(), ...defauts(), tentatives: {}, payes: [], refus: '', ouvertes: [], chrono: 0, series: {}, ratees: {}, sans: {}, essais: {}, vus: [], depuis: '', cadeaux: [], refs: [], revelees: [], classement: CLASSEMENT, acquises: [], speciaux: 0, speciales: {}, aidees: [], depot: 1, lotChrono: 1, lotSans: 1 });

const CHAMP_DE = { jeu: 'meilleurs', pal: 'palettes', fra: 'fragiles', dou: 'doubles', jour: 'jour' };
const cleNiveau = (cle) => /^((jeu|pal|fra|dou)\/[1-9]\d{0,3}|jour\/\d{4}-\d{2}-\d{2})$/.test(cle);
const scoreDe = (p, cle) => p[CHAMP_DE[cle.split('/')[0]]][cle.split('/')[1]];


const estObjet = (o) => typeof o === 'object' && o !== null && !Array.isArray(o);

// Le texte vient du stockage ou d'un fichier importé : tout ce qui n'a pas la forme attendue est refusé.
export function lire(texte) {
  const refus = () => new Error('Sauvegarde illisible\u00a0: choisis un fichier exporté par Rush Parcels.');
  let o;
  try {
    o = JSON.parse(texte);
  } catch {
    throw refus();
  }
  if (!estObjet(o) || o.v !== 1 || !estObjet(o.meilleurs)) throw refus();
  const theme = o.theme ?? 'systeme';
  const palettes = o.palettes ?? {};
  const fragiles = o.fragiles ?? {};
  const doubles = o.doubles ?? {};
  const utilises = o.utilises ?? 0;
  const jour = o.jour ?? {};
  const son = o.son ?? true;
  const vibre = o.vibre ?? true;
  const confirmer = o.confirmer ?? true;
  const veille = o.veille ?? false;
  const masquer = o.masquer ?? false;
  // Meilleur temps de « Le camion part » en millisecondes, 0 tant qu'aucune course n'est finie.
  const chrono = o.chrono ?? 0;
  if (!Number.isInteger(chrono) || chrono < 0) throw refus();
  // Records de « Sans faute » : par mode, le plus loin colis passé dans son parcours.
  const sans = o.sans ?? {};
  if (typeof sans !== 'object' || sans === null || Array.isArray(sans)) throw refus();
  for (const [id, n] of Object.entries(sans)) {
    if (!CLES_DEFIS.includes(id) || !Number.isInteger(n) || n < 1 || n > 100) throw refus();
  }
  // Derniers parcours finis de « Sans faute », le plus récent d'abord : { mode: [{ n : colis passés, t : fin en ms }] }.
  const essais = o.essais ?? {};
  const essaiBon = (e) => estObjet(e) && Number.isInteger(e.n) && e.n >= 0 && e.n <= 100 && Number.isInteger(e.t) && e.t >= 0 && e.t <= 8.64e15;
  if (!estObjet(essais) || !Object.entries(essais).every(([id, l]) => CLES_DEFIS.includes(id) && Array.isArray(l) && l.length <= ESSAIS && l.every(essaiBon))) throw refus();
  const reglages = Object.fromEntries(Object.entries(REGLAGES).map(([cle, depart]) => [cle, o[cle] ?? depart]));
  // « Coupées » a laissé la place à un interrupteur par animation : qui l'avait choisi garde un jeu sans mouvement.
  if (reglages.animations === 'coupees') Object.assign(reglages, { animations: 'normales', petites: false, rideau: false, rideauLancement: false, rideauDepot: false, surprise: false, medailles: false });
  if (!Object.entries(CHOIX).every(([cle, choix]) => choix.includes(reglages[cle]))) throw refus();
  if (Object.keys(REGLAGES).some((cle) => typeof reglages[cle] !== typeof REGLAGES[cle])) throw refus();
  const compteurs = lireCompteurs(o.compteurs ?? {});
  if (!compteurs) throw refus();
  const cadeaux = o.cadeaux ?? [];
  if (!Array.isArray(cadeaux) || !cadeaux.every((id) => PALIERS.some((p) => p.id === id))) throw refus();
  // Réf trouvées d'un appui long, et médailles cachées que le joueur a choisi de dévoiler.
  const refs = o.refs ?? [];
  if (!Array.isArray(refs) || !refs.every((id) => REFS.some((r) => r.id === id))) throw refus();
  // Les médailles ont été refaites le 29/12/2026 : celles d'avant sont oubliées, pas refusées avec toute la sauvegarde.
  const connues = (l, liste) => { if (!Array.isArray(l) || !l.every((id) => typeof id === 'string' && /^[a-z0-9-]{1,40}$/.test(id))) throw refus(); return l.filter((id) => liste.includes(id)); };
  const revelees = connues(o.revelees ?? [], DEVOILABLES);
  // 0 ou 1 : une sauvegarde d'avant la grande mise à jour. « acquises » : médailles qui ne se déduisent pas des scores.
  const classement = o.classement ?? 0;
  if (!Number.isInteger(classement) || classement < 0) throw refus();
  const acquises = connues(o.acquises ?? [], IDENTIFIANTS);
  const speciaux = o.speciaux ?? 0;
  const speciales = o.speciales ?? {};
  const aidees = o.aidees ?? [];
  if (!Number.isInteger(speciaux) || speciaux < 0 || !estObjet(speciales) || !Array.isArray(aidees) || !aidees.every(cleNiveau)) throw refus();
  if (!Object.entries(speciales).every(([cle, n]) => cleNiveau(cle) && Number.isInteger(n) && n >= 1 && n <= SPECIAUX_PAR_NIVEAU)) throw refus();
  const usages = o.usages ?? {};
  const compte = (u) => Array.isArray(u) && u.length === 2 && u.every((n) => Number.isInteger(n) && n >= 0);
  if (!estObjet(usages) || !Object.entries(usages).every(([cle, u]) => cleNiveau(cle) && compte(u))) throw refus();
  const depot = o.depot ?? 1; // celui choisi à l'accueil
  if (!Number.isInteger(depot) || depot < 1 || depot > 99) throw refus();
  // Le dépôt choisi au camion et au Sans faute, chacun le sien.
  const { lotChrono = 1, lotSans = 1 } = o;
  if (!LOTS.includes(lotChrono) || !LOTS.includes(lotSans)) throw refus();
  const vus = o.vus ?? [];
  if (!Array.isArray(vus) || !vus.every((c) => CONSIGNES.includes(c))) throw refus();
  // Colis du jour : essais faits, jours sauvés ou abandonnés, primes ouvertes.
  const { tentatives = {}, payes = [], refus: abandon = '', ouvertes = [] } = o;
  const uneDate = (d) => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d);
  const rangBon = (n) => Number.isInteger(n) && n >= 1 && n <= ESSAIS_PAR_JOUR;
  if (!estObjet(tentatives) || !Object.entries(tentatives).every(([d, e]) => uneDate(d) && estObjet(e) && rangBon(e.n) && (e.r === undefined || rangBon(e.r)))) throw refus();
  if (!Array.isArray(payes) || !payes.every(uneDate) || (abandon !== '' && !uneDate(abandon)) || !Array.isArray(ouvertes) || !ouvertes.every((id) => typeof id === 'string' && gainValable(id))) throw refus();
  // Date du premier usage : le calendrier ne remonte pas avant. Vide tant qu'elle n'est pas posée.
  const depuis = o.depuis ?? '';
  if (depuis !== '' && !/^\d{4}-\d{2}-\d{2}$/.test(depuis)) throw refus();
  const series = o.series ?? {};
  if (!estObjet(series) || !Object.entries(series).every(([k, ms]) => cleSerieValable(k) && Number.isInteger(ms) && ms > 0)) throw refus();
  const ratees = o.ratees ?? {};
  const rangs = (l) => Array.isArray(l) && l.length > 0 && new Set(l).size === l.length && l.every((n) => Number.isInteger(n) && n >= 1 && n <= 5);
  if (!estObjet(ratees) || !Object.entries(ratees).every(([k, e]) => cleSerieValable(k) && estObjet(e) && Number.isInteger(e.t) && e.t > 0 && rangs(e.r))) throw refus();
  const habits = Object.fromEntries(Object.entries(defauts()).map(([cle, offert]) => [cle, o[cle] ?? offert]));
  // Thèmes retirés au profit d'univers assortis aux caisses : une ancienne sauvegarde reste valable.
  habits.ambiance = { chantier: 'verrerie', foret: 'menuiserie' }[habits.ambiance] ?? habits.ambiance;
  habits.colis = { cadeau: 'confidentiel', lingot: 'medical' }[habits.colis] ?? habits.colis;
  if (!CATEGORIES.every(({ cle }) => connu(cle, habits[cle]))) throw refus();
  const bons = (scores) =>
    Object.entries(scores).every(([n, c]) => /^[1-9]\d{0,3}$/.test(n) && Number.isInteger(c) && c > 0);
  if (!estObjet(palettes) || !estObjet(fragiles) || !estObjet(doubles) || !bons(doubles) || !bons(o.meilleurs) || !bons(palettes) || !bons(fragiles) || !THEMES.includes(theme)) throw refus();
  if (!Number.isInteger(utilises) || utilises < 0) throw refus();
  const dates = estObjet(jour) && Object.entries(jour).every(([d, c]) => /^\d{4}-\d{2}-\d{2}$/.test(d) && Number.isInteger(c) && c > 0);
  if (!dates || typeof son !== 'boolean' || typeof vibre !== 'boolean' || typeof confirmer !== 'boolean' || typeof veille !== 'boolean' || typeof masquer !== 'boolean') throw refus();
  return { v: 1, classement, usages: { ...usages }, speciaux, speciales: { ...speciales }, aidees: [...new Set(aidees)], depot, lotChrono, lotSans, acquises, meilleurs: { ...o.meilleurs }, palettes: { ...palettes }, fragiles: { ...fragiles }, doubles: { ...doubles }, theme, utilises, jour: { ...jour }, son, vibre, confirmer, veille, masquer, ...reglages, compteurs, ...habits, tentatives: { ...tentatives }, payes: [...new Set(payes)].sort(), refus: abandon, ouvertes: [...new Set(ouvertes)], chrono, series: { ...series }, ratees: Object.fromEntries(Object.entries(ratees).map(([k, { t, r }]) => [k, { t, r: [...r] }])), sans: { ...sans }, essais: Object.fromEntries(Object.entries(essais).map(([id, l]) => [id, l.map(({ n, t }) => ({ n, t }))])), vus: [...vus], depuis, cadeaux: [...cadeaux], refs: [...new Set(refs)], revelees: [...new Set(revelees)] };
}

const ESSAIS = 5;
const recents = (l) => l.filter((e, i) => l.findIndex((f) => f.t === e.t && f.n === e.n) === i).sort((a, b) => b.t - a.t).slice(0, ESSAIS);
export const noterEssai = (p, id, n, t) => ({ ...p, essais: { ...p.essais, [id]: recents([{ n, t }, ...(p.essais[id] ?? [])]) } });

export const ecrire = (p) => JSON.stringify(p);

// Une sauvegarde d'avant cette date part de son plus ancien colis du jour.
export const dater = (p, aujourdhui) => (p.depuis ? p : { ...p, depuis: Object.keys(p.jour).sort()[0] ?? aujourdhui });

// « champ » : meilleurs (tournées), palettes, fragiles ou doubles, des progressions indépendantes.
export function reussir(p, niveau, coups, champ = 'meilleurs') {
  const avant = p[champ][niveau] ?? Infinity;
  return { ...p, [champ]: { ...p[champ], [niveau]: Math.min(avant, coups) } };
}

// Un niveau livré reste ouvert, même si une sauvegarde importée a un trou avant lui.
export const debloque = (p, niveau, champ = 'meilleurs') => p[champ][niveau] !== undefined
  || (numeroAffiche(niveau) === 1 ? depotOuvert(p, depotDe(niveau)) : p[champ][niveau - 1] !== undefined);

export function courant(p, total, champ = 'meilleurs', debut = 1) {
  for (let n = debut; n <= total; n++) if (p[champ][n] === undefined) return n;
  return total;
}

// Le plus d'essais faits, et le premier rang qui a livré.
function tentativesCommunes(a, b) {
  return Object.fromEntries([...new Set([...Object.keys(a), ...Object.keys(b)])].map((d) => {
    const r = Math.min(a[d]?.r ?? Infinity, b[d]?.r ?? Infinity);
    return [d, { n: Math.max(a[d]?.n ?? 0, b[d]?.n ?? 0), ...(r < Infinity && { r }) }];
  }));
}

// Un Express obtenu seul dans l'une des deux sauvegardes a mérité son indice.
const aideesCommunes = (a, b) => {
  const seul = (p, autre, cle) => scoreDe(p, cle) <= scoreDe(autre, cle) && !p.aidees.includes(cle);
  return [...new Set([...a.aidees, ...b.aidees])].filter((cle) => !seul(a, b, cle) && !seul(b, a, cle));
};

// L'indice suit le record gardé ; à égalité, l'essai le moins aidé.
const usagesCommuns = (a, b) => Object.fromEntries([...new Set([...Object.keys(a.usages), ...Object.keys(b.usages)])].flatMap((cle) => {
  const [x, y] = [a, b].map((p) => ({ score: scoreDe(p, cle) ?? Infinity, u: p.usages[cle] }));
  const u = x.score < y.score ? x.u : y.score < x.score ? y.u : [x.u, y.u].filter(Boolean).sort((m, n) => m[0] + m[1] - n[0] - n[1])[0];
  return u ? [[cle, u]] : [];
}));

// Mêmes règles qu'à l'arrivée : une série sans raté passe toujours avant.
function seriesCommunes(ici, fichier) {
  const p = [...Object.entries(fichier.series).map(([k, t]) => [k, t, []]), ...Object.entries(fichier.ratees).map(([k, { t, r }]) => [k, t, r])]
    .reduce((acquis, [k, t, r]) => noterSerie(acquis, k, t, r), { series: ici.series, ratees: ici.ratees });
  return { series: p.series, ratees: p.ratees };
}

// L'import complète la progression au lieu de l'écraser.
export function fusionner(ici, fichier) {
  return { ...assembler(ici, fichier), cadeaux: [...new Set([...ici.cadeaux, ...fichier.cadeaux])] };
}

const assembler = (ici, fichier) =>
  ['meilleurs', 'palettes', 'fragiles', 'doubles', 'jour'].reduce(
    (acquis, champ) => Object.entries(fichier[champ]).reduce((p, [n, c]) => reussir(p, n, c, champ), acquis),
    // Le plus grand des deux : importer ne doit pas rendre des indices déjà dépensés.
    {
      ...ici, compteurs: fusionnerCompteurs(ici.compteurs, fichier.compteurs), utilises: Math.max(ici.utilises, fichier.utilises), tentatives: tentativesCommunes(ici.tentatives, fichier.tentatives),
      payes: [...new Set([...ici.payes, ...fichier.payes])].sort(), refus: [ici.refus, fichier.refus].sort().at(-1), ouvertes: [...new Set([...ici.ouvertes, ...fichier.ouvertes])],
      // 0 veut dire « pas de record » : il ne doit pas gagner la comparaison (Infinity % Infinity donne NaN, rabattu sur 0).
      chrono: Math.min(ici.chrono || Infinity, fichier.chrono || Infinity) % Infinity || 0,
      ...seriesCommunes(ici, fichier),
      sans: Object.fromEntries([...new Set([...Object.keys(ici.sans), ...Object.keys(fichier.sans)])].map((id) => [id, Math.max(ici.sans[id] ?? 0, fichier.sans[id] ?? 0)])),
      essais: Object.fromEntries([...new Set([...Object.keys(ici.essais), ...Object.keys(fichier.essais)])].map((id) => [id, recents([...(ici.essais[id] ?? []), ...(fichier.essais[id] ?? [])])])),
      vus: [...new Set([...ici.vus, ...fichier.vus])],
      acquises: [...new Set([...ici.acquises, ...fichier.acquises])],
      speciaux: Math.max(ici.speciaux, fichier.speciaux),
      speciales: Object.entries(fichier.speciales).reduce((s, [cle, n]) => ({ ...s, [cle]: Math.max(s[cle] ?? 0, n) }), { ...ici.speciales }),
      aidees: aideesCommunes(ici, fichier),
      usages: usagesCommuns(ici, fichier),
      refs: [...new Set([...ici.refs, ...fichier.refs])],
      revelees: [...new Set([...ici.revelees, ...fichier.revelees])],
      depuis: [ici.depuis, fichier.depuis].filter(Boolean).sort()[0] ?? '',
    },
  );
