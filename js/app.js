// Interface : elle n'ajoute aucune règle de jeu, tout vient de engine.js et progression.js.
import { lireNiveau, coupsPossibles, jouer, estResolu, estExpress, RANGEES_DOUBLE, RANGEE_SORTIE, TAILLE, filer } from './engine.js';
import { versTexte } from './engine.js';
import * as prog from './progression.js';
import { dateParis, colisDu, libelleDate, mois, libelleMois, voisin, jourCourt, moisVoisin, duMois, simulerDate } from './jour.js';
import { fabriquer, GROUPE_JOUR, GROUPE_JEU } from './situations.js';
import { ESSAIS_PAR_JOUR, sansLimite, rejouer, moisComplet, aOuvrir, ouvrir as ouvrirPrimes, aSauver, payer, refuser, essaisFaits, essaisRestants, entamer, ficheBon, fichePaire, gainsParJour, livrerJour, jourPerdu, rejouable, bandeau, lignesSurprise, jetons } from './primes.js';
import { image as imageSurprise, DUREES_SURPRISE, SCENE } from './surprise.js';
import { effet } from './effets.js';
import { CATEGORIES, actif, ouvert, nouveautes, suivant, assortir } from './habillages.js';
import { lignesVictoire, lignesDefaite, lignesArrivee } from './accuse.js';
import { noter, reprendre } from './partie.js';
import { statistiques, bilanJour, bilanDetails } from './stats.js';
import { noterCoup, noterLivraison, noterExpress, noterGlissement, noterDebut, ajouter, tempsDepuis, semaine, semaines } from './compteurs.js';
import { medailles, lireAnnoncees, suivante, COTES, IDENTIFIANTS } from './medailles.js';
import { trouver, devoiler, raconter, idUnivers } from './refs.js';
import { VIES, neuf, passer, rater, lireParcours } from './sansfaute.js';
import { PALIERS, INDICES_OFFERTS, DEPOT_2, RUSH, HASARD, REFS_CACHEES, TUTO_RUSH, SEUIL_COLLECTION, palier, toutLivre, atteint, aAnnoncer, offrir, marque, tutosVus, rushOuvert, RUSH_MANQUES, visite, nouveau, collectionOuverte } from './paliers.js';
import { surApple, lireVu, aProposer } from './installer.js';
import { MAINTENANCE } from './maintenance.js';
import { DUREES, lever, baisser, immobiliser } from './rideau.js';
import { chercherMaj, surveillerMaj } from './maj.js';
import { dessinCaisse, dessinExpress, teintesExpress, dessinSecond, variantes, refDe, REFS } from './dessins.js';
import { ONGLETS, series, cleSerie, duree, parColis, noterSerie, PENALITE } from './chrono.js';
import { INDICES_DE_DEPART, NORMAUX_DU_JOUR, normauxOuverts, indice, direCoup, scoreRetenu, normaux, noterAide, noterUsage, depenserSpecial, speciauxRestants, speciauxOuverts, speciauxIci, SPECIAUX_PAR_NIVEAU, SPECIAUX_PAR_CHAPITRE, EXPRESS_PAR_INDICE, indicesAcquis, expressParChapitre, chapitreDe as cleChapitre } from './indice.js';
import { resoudre } from './solver.js';
import { tournees, PAR_TOURNEE, TOURNEES_DEPOT, GROUPES } from './tournees.js';
import { PAR_DEPOT, SEUIL_DEPOT, depotDe, numeroAffiche, bornes, dernierDuDepot, livresDepot, depotOuvert, premierDepot, nomDepot } from './depots.js';
import { repartir, tropAncienne, dejaServi, SPECIAUX_DEPART, MEDAILLE_DEPART } from './depart.js';
import { MIXTE, LOTS, defi, nomLot, cleDefi, lireCle, seriesOuvertes, SERIES_PALIER } from './defis.js';
import { tampon, bordereau, limite, seuilStandard } from './notes.js';
import { piste, pisteRecord, pisteSans, pisteCourse, pisteSolution } from './piste.js';
import { icone } from './icones.js';
import { MENTION, versionTexte, estDoubleClic } from './mention.js';
import { COMMIT, DATE_BUILD } from './version.js';

const CLE = 'rush-parcels';
const CLE_PARTIE = `${CLE}-partie`;
const CLE_SANS = `${CLE}-sans`;
// « Sans faute » a sa propre partie en cours : elle n'écrase pas celle d'un niveau.
// Une par mode : changer d'onglet ne doit pas effacer les coups d'un colis mal parti.
const CLE_PARTIE_JOUR = `${CLE_PARTIE}-jour`; // à part : un niveau joué entre-temps ferait perdre un essai
const clePartie = () => (mode === 'sans' ? `${CLE_SANS}-${cleSans()}` : mode === 'jour' ? CLE_PARTIE_JOUR : CLE_PARTIE);
const $ = (id) => document.getElementById(id);

let niveaux = [];
let palettes = [];
let fragiles = [];
let doubles = [];
let colis = [];
// Les modes partagent l'écran de jeu : seuls changent le plateau, la clé de sauvegarde et le retour.
// Pour le colis du jour, le « numéro » est la date.
const MODES = {
  jeu: { champ: 'meilleurs', niveau: (n) => niveaux[n - 1], total: () => niveaux.length, retour: 'tournees' },
  pal: { champ: 'palettes', niveau: (n) => palettes[n - 1], total: () => palettes.length, retour: 'palettes' },
  fra: { champ: 'fragiles', niveau: (n) => fragiles[n - 1], total: () => fragiles.length, retour: 'fragiles' },
  dou: { champ: 'doubles', niveau: (n) => doubles[n - 1], total: () => doubles.length, retour: 'doubles' },
  jour: { champ: 'jour', niveau: (date) => colisDu(colis, date), total: () => 0, retour: 'calendrier' },
  // La course ne note rien par niveau : son « numéro » est le rang dans la série.
  // Ni « Sans faute » : son numéro est le rang dans le parcours du mode choisi.
  sans: { niveau: (rang) => { const { niveaux: lot, ordre } = defiDe('sans'); return lot[ordre[rang - 1] - 1]; }, total: () => 0, retour: 'sans' },
  course: { niveau: (rang) => course.lot[course.tirage[rang] - 1], total: () => 0, retour: 'chrono' },
};
const actuel = () => MODES[mode].niveau(numero);
let mode = 'jeu';
let progression = prog.vide();
let numero = 1;
let rush = null; // colis sans Express d'un chapitre, à la suite : { prefixe, chapitre, colis, rang, avant }
let enRush = false; // le plateau affiché en fait partie
let bilanRush = null; // fiche à montrer en revenant au chapitre
let tirage = false; // niveau ouvert par « Au hasard » : la suite est un autre tirage, le retour est l'accueil
let parcours = {}; // « Sans faute » en cours, par mode : { tournees: { n, vies } }
let bilanSans = ''; // ce qu'affiche son écran quand un parcours vient d'être bouclé
let suiteSans = 0; // minuteur du colis suivant
let pieces = [];
let historique = [];
// Mode test (7 touches sur la version) : tout est ouvert. Gardé à part, pour ne jamais entrer dans la sauvegarde.
const CLE_TEST = 'rush-parcels-test';
const modeTest = localStorage.getItem(CLE_TEST) === '1';
if (modeTest) sansLimite();
// Atelier de test : avant le premier essai, toute la sauvegarde est copiée ; rouvrir l'atelier la rend telle quelle.
const CLE_ATELIER = `${CLE}-atelier`;
const CLE_SIMULATION = `${CLE}-atelier-essai`;
const atelierActif = () => { try { return localStorage.getItem(CLE_ATELIER) !== null; } catch { return false; } };
let simulation = {}; // { date à faire croire, geste à jouer seul }
if (atelierActif()) try { simulation = JSON.parse(localStorage.getItem(CLE_SIMULATION)) ?? {}; if (simulation.date) simulerDate(simulation.date); } catch { simulation = {}; }
const modeOuvert = (id) => modeTest || atteint(progression, id);
// Le mode à palier de chaque écran ou préfixe d'adresse.
const PALIER_DE = { pal: 'palettes', palettes: 'palettes', fra: 'fragiles', fragiles: 'fragiles', dou: 'doubles', doubles: 'doubles', jour: 'jour', calendrier: 'jour', chrono: 'chrono', course: 'chrono', sans: 'sans' };
const ouvertA = (n, champ) => modeOuvert(champ) && (modeTest || prog.debloque(progression, n, champ));
// Un jour déjà livré reste rejouable, même daté d'avant le premier usage (mode test).
// Un essai du colis du jour laissé en route se retrouve où il en était.
function essaiEnRoute(date) {
  try { return reprendre(localStorage.getItem(CLE_PARTIE_JOUR), `jour/${date}`, colisDu(colis, date).g) !== null; } catch { return false; }
}
// Aujourd'hui seulement, tant qu'il reste un essai et un Express à prendre. Passé minuit, l'essai entamé la veille se finit. Le mode test ouvre les jours passés.
function jourOuvert(date, aujourdhui) {
  if (date > aujourdhui || progression.payes.includes(date)) return false;
  if (date !== aujourdhui && !modeTest) return date === voisin(aujourdhui, -1) && progression.jour[date] === undefined && essaiEnRoute(date);
  return !(progression.jour[date] <= colisDu(colis, date).m) && (essaisRestants(progression, date) > 0 || essaiEnRoute(date));
}
const acquis = () => (modeTest ? Infinity : compterExpress());
const joues = () => historique.length; // « Annuler » rend le coup
const perdu = () => mode !== 'course' && !estResolu(pieces) && joues() >= (mode === 'sans' ? actuel().m : limite(actuel().m));
let boutons = [];
let chapitreVise = 0; // chapitre à ouvrir en quittant une victoire : celui du niveau joué, pas celui en cours
let aide = false; // un indice normal a été demandé pendant cet essai : plus d'Express
let essaiCompte = false; // colis du jour : cet essai est déjà décompté
let usage = [0, 0]; // indices [normaux, spéciaux] pris pendant cet essai, notés avec le record
let special = false; // un indice spécial a servi pendant cet essai : l'Express ne rapportera pas d'indice
let lache = 0; // là où le doigt a laissé la pièce, en pixels : l'animation repart de là
let gagne = 0; // indices rapportés par la victoire en cours
let chapitreIndice = null; // Express du chapitre, si la victoire en cours vient d’en ajouter un
let chapitreFini = false; // la dernière victoire vient d'en terminer un
let rideauDu = null; // chapitre que la dernière victoire vient de terminer
let minuteursRideau = [];
let suiteRideau = null;
let finRideau = null;
let ficheSuivante = null; // seconde fiche du même rideau
let recordAvant; // le record d'avant cette victoire, pour montrer « avant → maintenant »
let course = null; // { onglet, serie, tirage, rang, debut, montre, suite, rates : rangs des colis ratés, arret : « Continuer » attendu, fini : { temps, avant, offerts } }
let onglet = 'tournees'; // onglet et série choisis sur l'écran du camion
let serieChoisie = null;
const tousDe = (o) => ({ tournees: niveaux, palettes, fragiles, doubles })[o];
const lotDe = (o) => premierDepot(tousDe(o));
// Le camion et le Sans faute gardent chacun leur dépôt, à part de celui de l'accueil.
const PREFIXE_DE = { tournees: 'jeu', palettes: 'pal', fragiles: 'fra', doubles: 'dou' };
// Nombre de séries de cinq ouvertes au camion ou au Sans faute, pour le mode et le dépôt affichés ; le mode test ouvre tout.
const ouvertes = (quel) => (modeTest ? PAR_DEPOT / 5 : seriesOuvertes(progression, onglet, lotVoulu(quel)));
const lotVoulu = (quel) => (depotAccessible(2) ? progression[quel === 'sans' ? 'lotSans' : 'lotChrono'] : 1);
const defis = new Map(); // trier quatre cents niveaux à chaque coup serait du gâchis
function defiDe(quel) {
  const cle = cleDefi(onglet, lotVoulu(quel));
  if (!defis.has(cle)) defis.set(cle, defi(tousDe(onglet), lotVoulu(quel)));
  return defis.get(cle);
}
const cleSans = () => cleDefi(onglet, lotVoulu('sans'));
const cleCamion = () => cleDefi(onglet, lotVoulu('chrono'));
const abregeLot = (lot) => ({ 1: '', 2: 'Dépôt 2 · ', [MIXTE]: 'Dépôts 1 + 2 · ' })[lot];
const nomDefi = (cle) => { const [m, lot] = lireCle(cle); return `${abregeLot(lot)}${ONGLETS.find(([id]) => id === m)[1]}`; };
const nbDepots = () => niveaux.length / PAR_DEPOT;
const PREFIXES = ['jeu', 'pal', 'fra', 'dou'];
const hasardOuvert = () => modeOuvert('palettes');
const collectionAccessible = () => modeTest || collectionOuverte(compterExpress());
const rushAccessible = () => modeTest || rushOuvert(progression, plusDeManques());
// Le plus de colis sans Express dans un même chapitre, tous modes confondus.
const plusDeManques = () => Math.max(0, ...PREFIXES.flatMap((prefixe) => tournees(tousDe(CHAMP_ONGLET[MODES[prefixe].champ] ?? MODES[prefixe].champ), progression, MODES[prefixe].champ).map((t) => t.livres - t.express)));
const CHAMP_ONGLET = { meilleurs: 'tournees' };
// « Nouveau » : ouvert, mais l'écran n'a jamais été visité.
const estNouveau = (id) => !modeTest && nouveau(progression, id);
const depotAccessible = (d) => modeTest || depotOuvert(progression, d);
// Le dépôt choisi à l'accueil vaut pour les quatre modes à niveaux.
const depotChoisi = () => (progression.depot <= nbDepots() && depotAccessible(progression.depot) ? progression.depot : 1);
const suivantDe = (prefixe, d = depotChoisi()) => prog.courant(progression, bornes(d).fin, MODES[prefixe].champ, bornes(d).debut);
const tempsDe = (o, n) => progression.series[cleSerie(o, n)];
const rateeDe = (o, n) => progression.ratees[cleSerie(o, n)]; // vue dans la liste, sans compter nulle part
const courues = () => Object.keys(progression.series).length;
// Par mode, tous dépôts réunis : l'accueil et les statistiques ne détaillent pas les dépôts.
const lotsOuverts = () => (depotAccessible(2) ? LOTS.length : 1);
const seriesCourues = (id) => Object.keys(progression.series).filter((k) => lireCle(k.slice(0, k.lastIndexOf('-')))[0] === id).length;
const recordSans = (id) => Math.max(0, ...LOTS.map((lot) => progression.sans[cleDefi(id, lot)] ?? 0));
let paye = ''; // dernière position dont l'indice a été payé : la revoir est gratuit
let payeSpecial = false; // il a été payé d'un indice spécial

// Une erreur s'ouvre en fiche. Une fois par lancement et par sujet : un stockage plein échoue à chaque coup.
const signalees = new Set();
async function signaler(titre, texte, { unique = true, sujet = 'Ma progression', ...suite } = {}) {
  if (unique && signalees.has(titre)) return false;
  signalees.add(titre);
  // Une autre fiche est ouverte : attendre qu'elle se ferme, sinon l'erreur en effacerait la question.
  while ($('question').open) await new Promise((ok) => { $('question').addEventListener('close', ok, { once: true }); });
  return demander({ image: 'warning', sujet, titre, texte, oui: 'Compris', ...suite, erreur: true });
}
const STOCKAGE = 'Libère du stockage ou quitte la navigation privée.';

function charger() {
  let brut = null;
  try {
    brut = localStorage.getItem(CLE);
    if (brut !== null) progression = prog.lire(brut);
    if (tropAncienne(progression)) remettreAZero();
    if (!progression.depuis) {
      progression = prog.dater(progression, dateParis(new Date()));
      sauver();
    }
  } catch {
    // La sauvegarde abîmée est mise de côté avant que la partie suivante ne l'écrase.
    try {
      if (brut !== null) localStorage.setItem(`${CLE}-abimee`, brut);
    } catch { /* le message ci-dessous couvre aussi ce cas */ }
    signaler('Progression illisible', 'Le jeu repart de zéro, une copie reste sur l’appareil. Importe ta dernière sauvegarde.', { non: 'Plus tard', oui: 'Importer' })
      .then((oui) => { if (oui) $('fichier').click(); });
  }
}

function sauver() {
  try {
    localStorage.setItem(CLE, prog.ecrire(progression));
  } catch {
    signaler('Progression non enregistrée', STOCKAGE);
  }
}

// Une seule partie en cours, la dernière jouée. La clé du colis du jour est sa date.
function garderPartie() {
  if (mode === 'course') return; // une course ne se reprend pas, et n'écrase pas la partie en cours
  try {
    if (joues() === 0 && !aide && !special && !essaiCompte) localStorage.removeItem(clePartie());
    else localStorage.setItem(clePartie(), noter({ cle: `${mode}/${numero}`, g: actuel().g, historique, pieces, aide, paye, special, payeSpecial, compte: essaiCompte, usage }));
  } catch {
    signaler('Partie en cours non enregistrée', STOCKAGE);
  }
}

function oublierPartie() {
  if (mode === 'course') return;
  try {
    localStorage.removeItem(clePartie());
  } catch { /* rien à retirer si le stockage est refusé */ }
}

// En français, le pluriel commence à deux.
const motLivre = (n) => (n > 1 ? 'livrés' : 'livré');
// Un nombre reste collé à son mot : coupée ailleurs, la ligne finirait par un chiffre seul.
const insecables = (l) => l.map((x) => x.replaceAll(' ', '\u00a0')).join(' · ');
const bilanLivres = (n, total) => `${n} ${motLivre(n)} sur ${total}`;

const colisNotes = () => ['meilleurs', 'palettes', 'fragiles', 'doubles', 'jour'].reduce((n, c) => n + Object.keys(progression[c]).length, 0);

function afficherEffets() {
  // « Masquer le minimum » : tout ce qui donne le score à viser porte la classe « visee ».
  document.body.classList.toggle('sans-minimum', progression.masquer);
  $('reg-colis').textContent = `${colisNotes()} colis`;
  for (const b of document.querySelectorAll('[data-effet]')) b.setAttribute('aria-pressed', String(progression[b.dataset.effet]));
  for (const b of document.querySelectorAll('[data-liste]')) b.setAttribute('aria-pressed', String(progression[b.dataset.liste] === b.dataset.valeur));
  document.documentElement.dataset.petites = progression.petites ? 'oui' : 'non';
  document.body.classList.toggle('gaucher', progression.gaucher);
}

// Le système passe avant tout. Les rideaux ont chacun leur interrupteur ; « Petites animations » coupe le reste.
const systemeImmobile = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const sansMouvement = () => !progression.petites || systemeImmobile();
// « Rapide » : deux fois plus vite. « Lente » : une fois et demie plus long. Délais compris, sans dupliquer chaque durée de la feuille de style.
const ALLURES = { lentes: 2 / 3, normales: 1, rapides: 2 };
// Ce qui attend la fin d'une animation patiente autant qu'elle ; à vitesse rapide, les délais d'avant sont gardés.
const patience = (ms) => ms * Math.max(1, 1 / ALLURES[progression.animations]);
const dureeSortie = () => parseFloat($('ecran-jeu').style.getPropertyValue('--sortie')) || 300;
// La relecture et les rideaux gardent leur temps de lecture.
const accelerer = () => {
  if (progression.animations === 'normales') return;
  for (const a of document.getAnimations()) a.playbackRate = ALLURES[progression.animations];
};

// Compteurs d'activité. Le temps se mesure d'un coup à l'autre : quitter l'appli l'arrête.
let dernierGeste = null;
function compter(suite) {
  progression = { ...progression, compteurs: suite(progression.compteurs) };
}
function compterCoup() {
  const maintenant = performance.now();
  const ms = tempsDepuis(dernierGeste, maintenant);
  dernierGeste = maintenant;
  const date = dateParis(new Date());
  compter((c) => { const d = noterCoup(c, date, ms); return estResolu(pieces) ? noterLivraison(d, date) : d; });
}

// L'écran reste allumé pendant une partie seulement. Le système retire le verrou dès que l'appli passe
// au second plan : il est redemandé au retour.
let verrou = null;
let demande = false;
const veilleVoulue = () => progression.veille && !$('ecran-jeu').hidden && document.visibilityState === 'visible';
async function gererVeille() {
  if (!veilleVoulue()) {
    verrou?.release();
    verrou = null;
    return;
  }
  if (demande || (verrou && !verrou.released) || !navigator.wakeLock) return;
  demande = true;
  try {
    verrou = await navigator.wakeLock.request('screen');
  } catch { /* batterie faible ou économie d'énergie : la partie continue, l'écran s'éteindra comme d'habitude */ }
  demande = false;
  if (!veilleVoulue()) gererVeille(); // parti ailleurs pendant la demande
}

// La barre de notification prend le fond du jeu : les deux balises de la page ne connaissent que le réglage du téléphone.
function teinterBarre() {
  const fond = getComputedStyle(document.documentElement).backgroundColor;
  for (const m of document.querySelectorAll('meta[name="theme-color"]')) m.content = fond;
}

function appliquerTheme() {
  if (progression.theme === 'systeme') delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = progression.theme;
  for (const b of document.querySelectorAll('[data-choix]')) {
    b.setAttribute('aria-pressed', String(b.dataset.choix === progression.theme));
  }
  teinterBarre();
}

// L'habillage porte sur tout le document (ambiance) et sur les pièces (classes posées à leur création).
function appliquerAmbiance() {
  document.documentElement.dataset.ambiance = actif(progression, 'ambiance', acquis()).id;
  teinterBarre();
}


// Un bouton de barre, coupé comme un bon : l'icône (ou le numéro) en haut, le nom sous les pointillés.
function couper(b, haut, bas) {
  b.classList.add('coupon');
  b.innerHTML = `<span class="h">${haut}</span><span class="n">${bas}</span>`;
}

// Un bon coupé en deux : le nom en haut, la valeur sur l'étiquette claire. « vise » : celui en cours ; « perdu » : barré.
function bon(nom, valeur, { vise = false, perdu = false, image = '' } = {}) {
  const li = document.createElement('li');
  const b = document.createElement('b');
  b.textContent = nom;
  const v = document.createElement('span');
  v.textContent = valeur;
  if (image) v.insertAdjacentHTML('afterbegin', icone(image));
  li.append(b, ' ', v);
  if (vise) li.setAttribute('aria-current', 'true');
  if (perdu) li.className = 'perdu';
  return li;
}
// Un cachet de la poste par tampon ; « Non livré » est carré, au carton barré, pour ne pas le confondre avec Différé.
const CACHETS = { express: ['bolt', 4], standard: ['local_shipping', 2], differe: ['timer', 4], non: ['', 4], record: ['timer', 4], expedie: ['local_shipping', 2] };
function cacheter(id, { id: note, nom }) {
  const [dessin, trait] = CACHETS[note];
  const contour = note === 'non'
    ? '<rect x="3" y="3" width="94" height="94" rx="14" stroke-width="4"/><rect x="10" y="10" width="80" height="80" rx="9" stroke-width="1.5"/>'
    : `<circle cx="50" cy="50" r="47" stroke-width="${trait}"${note === 'differe' ? ' stroke-dasharray="8 5"' : ''}/><circle cx="50" cy="50" r="40" stroke-width="1.5"/>`;
  $(id).className = `tampon cachet ${note}`;
  $(id).innerHTML = `<svg class="rond" viewBox="0 0 100 100" fill="var(--carte)" stroke="currentColor" aria-hidden="true">${contour}<path d="M32 78h36M38 84h24" stroke-width="2"/></svg>${note === 'non' ? COLIS_BARRE : dessin && icone(dessin)}<b>${nom}</b>`;
}
const NON_LIVRE = { id: 'non', nom: 'Non livré' };
// Au camion, aucun tampon d'envoi n'est gagné : ces deux cachets ne se trouvent qu'à l'arrivée.
const RECORD = { id: 'record', nom: 'Record' };
const EXPEDIE = { id: 'expedie', nom: 'Expédié' };
const INCOMPLET = { id: 'non', nom: 'Incomplet' };
// La croix qui barre un colis raté, étirée sur ce qu'elle couvre : le premier trait est son liseré clair.
const CROIX = '<svg class="croix" viewBox="0 0 100 50" preserveAspectRatio="none" aria-hidden="true"><path d="M6 6 94 44M94 6 6 44"/><path d="M6 6 94 44M94 6 6 44"/></svg>';

const enCoups = (n) => `${n} coup${n > 1 ? 's' : ''}`;
const bonMinimum = () => bon('Minimum', 'masqué', { image: 'lock' });

// En-tête d'une fiche : deux mentions, comme sur un bordereau.
function entete(balise, gauche, droite) {
  const e = document.createElement(balise);
  e.className = 'entete';
  const b = document.createElement('b');
  b.textContent = gauche;
  const i = document.createElement('i');
  i.textContent = droite;
  e.append(b, ' ', i);
  return e;
}

// Ordre des rayons à l'écran : le colis express d'abord (demande d'Antoni).
const RAYONS = ['colis', 'caisse', 'ambiance'].map((cle) => CATEGORIES.find((c) => c.cle === cle));
let rayon = RAYONS[0].cle;
let essai = {}; // articles à l'essai : jamais sauvegardés, oubliés en quittant l'écran

function carteHabit(cle, h, express, choisi, porte) {
  const b = document.createElement('button');
  b.type = 'button';
  const verrou = !ouvert(h, express);
  if (verrou) b.dataset.verrou = '';
  b.setAttribute('aria-pressed', String(h.id === choisi));
  const apercu = document.createElement('span');
  apercu.setAttribute('aria-hidden', 'true');
  apercu.className = cle === 'ambiance' ? 'habit ambiance' : `habit ${cle}-${h.id}`;
  // L'aperçu d'un thème prend ses jetons sur lui-même, pas sur le document.
  if (cle === 'ambiance') {
    apercu.dataset.ambiance = h.id;
    // Son sol avec les colis portés en ce moment.
    apercu.append(...[dessinCaisse(porte.caisse.id, 2, 0, false), dessinExpress(porte.colis.id)].map((dessin) => {
      const s = document.createElement('span');
      s.innerHTML = dessin;
      return s;
    }));
  }
  if (cle === 'caisse') apercu.innerHTML = dessinCaisse(h.id, 2, 0, false);
  if (cle === 'colis') apercu.innerHTML = dessinExpress(h.id);
  const nom = document.createElement('b');
  nom.textContent = h.nom;
  const etat = document.createElement('small');
  etat.textContent = h.id === choisi ? 'Choisi' : !verrou ? 'Ouvert' : essai[cle] === h.id ? 'Essai' : `${h.seuil} Exp`;
  b.append(etat, apercu, nom); // une case de chapitre : l'état en bandeau, le nom sous les pointillés
  b.setAttribute('aria-label', `${h.nom}, ${h.id === choisi ? 'choisi' : !verrou ? 'ouvert' : `${essai[cle] === h.id ? 'à l’essai, ' : ''}s’ouvre à ${h.seuil} Express`}`);
  if (verrou) { // un cadre en pointillés seul se voyait à peine
    etat.className = 'seuil';
    etat.insertAdjacentHTML('afterbegin', `<span class="cadenas">${icone('lock')}</span>`);
  }
  b.addEventListener('click', () => {
    if (verrou) essai = { ...essai, [cle]: h.id };
    else {
      delete essai[cle];
      progression = { ...progression, [cle]: h.id };
      sauver();
      appliquerAmbiance();
    }
    afficherCollection();
    // La liste est reconstruite : sans cela, le clavier perdrait sa place.
    $('liste-collection').querySelectorAll('button')[CATEGORIES.find((c) => c.cle === cle).choix.indexOf(h)].focus();
  });
  const li = document.createElement('li');
  li.append(b);
  return li;
}

function afficherCollection() {
  const express = compterExpress();
  const porte = Object.fromEntries(CATEGORIES.map((c) => [c.cle, c.choix.find((h) => h.id === essai[c.cle]) ?? actif(progression, c.cle, acquis())]));
  $('essai').dataset.ambiance = porte.ambiance.id;
  for (const c of CATEGORIES) $(`essai-${c.cle}`).textContent = porte[c.cle].nom;
  const { famille, porter, manque } = assortir(porte.ambiance.id, acquis());
  // Un article à l'essai n'est pas porté : il reste à assortir même s'il est du bon thème.
  const change = (cle) => progression[cle] !== famille[cle] || essai[cle] !== undefined;
  // Il assortit au thème : ailleurs, il prêterait à confusion.
  $('assortir').hidden = $('manque-famille').hidden = rayon !== 'ambiance';
  $('assortir').disabled = !Object.keys(porter).some(change);
  // Déjà assorti : une coche et un mot, plus rien qui ressemble à un bouton.
  const assorti = !Object.keys(famille).some(change);
  $('assortir').innerHTML = assorti ? `${icone('check')}Assorti` : 'Assortir';
  $('assortir').classList.toggle('fait', assorti);
  $('manque-famille').textContent = manque ? `${manque.quoi.length === 2 ? 'Caisses et colis' : manque.quoi[0] === 'caisse' ? 'Caisses' : 'Colis'} à ${manque.seuil} Express` : '';
  montrerApercu(suivantDe('jeu'), $('essai-plateau'), porte.caisse.id, porte.colis.id);

  $('bilan-collection').textContent = `${express} tampon${express > 1 ? 's' : ''} Express`;
  const seuil = Math.min(...CATEGORIES.flatMap((c) => c.choix.filter((h) => !ouvert(h, acquis()))).map((h) => h.seuil));
  const fini = seuil === Infinity;
  const noms = { caisse: 'caisses', colis: 'colis', ambiance: 'thème' };
  const attendus = CATEGORIES.flatMap((c) => c.choix.filter((h) => h.seuil === seuil && !ouvert(h, acquis())).map((h) => `${noms[c.cle]} «\u00a0${h.nom}\u00a0»`));
  const reste = seuil - express;
  $('aide-essai').hidden = fini;
  $('suivant-collection').textContent = fini ? 'Toute la collection est débloquée.'
    : `Encore ${reste} tampon${reste > 1 ? 's' : ''} Express pour\u00a0: ${attendus.join(', ')}.`;
  const jauge = $('paliers').querySelector('.jauge');
  jauge.hidden = fini;
  if (!fini) jauge.style.setProperty('--part', express / seuil);

  $('rayons').replaceChildren(...RAYONS.map((c) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.setAttribute('aria-pressed', String(c.cle === rayon));
    couper(b, icone(ICONES_ONGLETS[c.cle]), `${c.titre.replace('Colis express', 'Express')}${fini ? '' : ` ${c.choix.filter((h) => ouvert(h, acquis())).length}/${c.choix.length}`}`);
    b.addEventListener('click', () => {
      rayon = c.cle;
      afficherCollection();
      $('rayons').querySelector('[aria-pressed="true"]').focus();
    });
    return b;
  }));
  $('nb-ouverts').textContent = CATEGORIES.reduce((n, x) => n + x.choix.filter((h) => ouvert(h, acquis())).length, 0);
  $('nb-articles').textContent = CATEGORIES.reduce((n, x) => n + x.choix.length, 0);
  const c = CATEGORIES.find((x) => x.cle === rayon);
  const grille = document.createElement('ul');
  grille.className = 'collection';
  const choisi = actif(progression, c.cle, acquis()).id;
  grille.append(...c.choix.map((h) => carteHabit(c.cle, h, acquis(), choisi, porte)));
  $('liste-collection').replaceChildren(grille);
}

// Les quatre petits colis du talon : faits, en cours, à venir. Sans talon, le compte est sous le titre.
function montrerEssais() {
  const enJour = mode === 'jour';
  $('souche').classList.toggle('compte', enJour);
  $('essais-jour').hidden = !enJour;
  if (!enJour) return;
  const rang = Math.min(ESSAIS_PAR_JOUR, essaisFaits(progression, numero) + (essaiCompte ? 0 : 1));
  if (modeTest) {
    $('essais-jour').textContent = 'Mode test\u00a0: essais sans limite';
    $('sous-titre').textContent = libelleDate(numero);
  } else {
    $('essais-jour').innerHTML = `<span>Essai ${rang} sur ${ESSAIS_PAR_JOUR}</span>${Array.from({ length: ESSAIS_PAR_JOUR }, (_, i) => `<i class="${i + 1 < rang ? 'fait' : i + 1 === rang ? 'ici' : ''}">${icone(i + 1 < rang ? 'close' : 'inventory_2')}</i>`).join('')}`;
    $('sous-titre').innerHTML = `${libelleDate(numero)}<span class="essai"> · essai ${rang}/${ESSAIS_PAR_JOUR}</span>`;
  }
}

let moisVu = ''; // le mois affiché ; vide : celui en cours

// Le mois affiché : ce qui est livré, sauvé ou raté. Seul aujourd'hui se joue ; les mois passés se regardent.
function afficherCalendrier() {
  const aujourdhui = dateParis(new Date());
  const vu = moisVu || aujourdhui;
  const ici = vu.slice(0, 7);
  const enCours = ici === aujourdhui.slice(0, 7);
  const premierFait = Object.keys(progression.jour).sort()[0] ?? aujourdhui;
  const bilan = rejouer(progression, colis, aujourdhui);
  const enJours = (n) => `${n} jour${n > 1 ? 's' : ''}`;
  const cases = mois(vu);
  $('serie').textContent = `${bilan.serie} j`;
  $('serie-record').textContent = `${bilan.record} j`;
  const notes = Object.entries(progression.jour).filter(([d]) => d.startsWith(ici)).map(([d, c]) => tampon(c, colisDu(colis, d).m).id);
  $('jours-mois').textContent = `${notes.length}/${cases.filter(Boolean).length} j`;
  const combien = (id) => notes.filter((n) => n === id).length;
  $('mois').textContent = libelleMois(vu);
  $('mois-avant').disabled = ici <= [premierFait, progression.depuis || aujourdhui].sort()[0].slice(0, 7);
  $('mois-apres').disabled = enCours;
  const entetes = ['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((l) => {
    const b = document.createElement('b');
    b.textContent = l;
    b.setAttribute('aria-hidden', 'true');
    return b;
  });
  const gains = gainsParJour(progression, colis, aujourdhui);
  $('calendrier').classList.toggle('six', cases.length > 35); // six semaines : le plus petit écran cède les chiffres
  $('calendrier').replaceChildren(...entetes, ...cases.map((date) => {
    if (!date) return document.createElement('span');
    const coups = progression.jour[date];
    const note = coups === undefined ? null : tampon(coups, colisDu(colis, date).m);
    const paye = !note && progression.payes.includes(date);
    const passe = !note && !paye && ((date < aujourdhui && date > premierFait) || jourPerdu(progression, date)) && !(date === aujourdhui && jourOuvert(date, aujourdhui));
    // Raté : les essais sont partis. Manqué : le jour a passé sans qu'on les use.
    const rate = passe && jourPerdu(progression, date);
    const manque = passe && !rate;
    const b = document.createElement('button');
    b.type = 'button';
    // Un jour livré se touche toujours : il ouvre son résumé, pas la partie.
    const ouvert = jourOuvert(date, aujourdhui);
    b.disabled = !note && !paye && !passe && !ouvert;
    const livrable = date === aujourdhui && !note && ouvert;
    b.className = note ? note.id : livrable ? 'a-livrer' : paye ? 'paye' : rate ? 'rate' : manque ? 'manque' : b.disabled ? 'verrou' : '';
    // Les coups en trop ne se disent plus ici ; minimum masqué, la case montre le score du joueur.
    const score = note && progression.masquer ? `${coups} c` : '';
    const gain = gains[date];
    b.innerHTML = caseJour(note ? note.id : paye ? 'paye' : rate ? 'rate' : manque ? 'manque' : '', Number(date.slice(8)), gain, score);
    if (date === aujourdhui) b.setAttribute('aria-current', 'date');
    b.setAttribute('aria-label', `${libelleDate(date)}, ${note ? `livré, tampon ${note.nom}${progression.masquer ? `, ${coups} ${motCoups(coups)}` : ''}` : date > aujourdhui ? 'à venir' : paye ? 'sauvé avec un indice spécial' : manque ? ', manqué' : rate ? 'raté' : b.disabled ? 'fermé' : 'à jouer'}${gain ? `, gagné\u00a0: ${motsGain(gain)}` : ''}`);
    b.addEventListener('click', () => { if (note) ficheJour(date); else if ((paye || passe) && !ouvert) fichePerdu(date); else location.hash = `jour/${date}`; });
    return b;
  }));
  // La légende compte le mois : elle se lit sur les cases, elle ne les refait pas.
  const marques = (classe) => $('calendrier').querySelectorAll(`button.${classe}`).length;
  $('legende-mois').innerHTML = legendeMois({ express: combien('express'), standard: combien('standard'), differe: combien('differe'), rate: marques('rate'), paye: marques('paye'), manque: marques('manque') }, 'li');
  $('legende-indices').innerHTML = [['normal', 'lightbulb', 'Indice gagné'], ['special', 'diamond', 'Spécial gagné']].filter(([cle]) => cle === 'normal' || speciauxOuverts(progression))
    .map(([cle, dessin, nom]) => `<li><span class="gain ${cle}">${icone(dessin)}</span>${nom}</li>`).join('');
  // Tant que sa surprise est fermée, le cachet n'est pas encore tombé.
  $('cachet-mois').hidden = !moisComplet(progression, vu) || surpriseEnAttente().includes(`mois:${ici}`);
  montrerPrimes(vu, aujourdhui, bilan);
  const min = colisDu(colis, aujourdhui).m;
  $('date-jour').textContent = libelleDate(aujourdhui).toLowerCase();
  // Le bandeau des niveaux, dans ses deux versions : minimum masqué, ni seuil ni écart.
  const mien = progression.jour[aujourdhui];
  const livre = mien !== undefined;
  // Les quatre essais partis sans livraison : le ticket le dit, comme le calendrier.
  const rate = jourPerdu(progression, aujourdhui) && !jourOuvert(aujourdhui, aujourdhui);
  $('jour-gauche').textContent = livre ? 'Tampon gagné' : progression.masquer || rate ? libelleMois(aujourdhui).replace(/ \d+$/, '') : `Minimum ${min}`;
  $('jour-droite').textContent = livre ? `Record ${mien}` : rate ? '0 essai' : '';
  $('seuils-jour').setAttribute('aria-label', progression.masquer ? 'Record et minimum' : 'Tampons possibles');
  if (rate) $('seuils-jour').setAttribute('aria-label', 'Record et minimum');
  $('seuils-jour').replaceChildren(...(progression.masquer || rate ? [bon('Ton record', mien ? enCoups(mien) : rate ? 'raté' : 'à jouer'), rate && !progression.masquer ? bon('Minimum', enCoups(min)) : bonMinimum()] : bordereau(mien ?? 0, min, false).map((c) => {
    const li = bon(c.nom, c.texte, c);
    li.classList.add(c.id);
    li.firstElementChild.insertAdjacentHTML('afterbegin', tamponJour(c.id));
    return li;
  })));
  $('seuils-jour').classList.toggle('tampons', !(progression.masquer || rate));
  if (rate) $('seuils-jour').firstChild.lastChild.innerHTML = `${COLIS_BARRE}raté`;
  // Minimum masqué, rien de joué : « Ton record » n'aurait rien à dire.
  const mystere = progression.masquer && !livre && !rate;
  if (mystere) $('seuils-jour').replaceChildren();
  $('seuils-jour').hidden = $('seuils-jour').previousElementSibling.hidden = mystere;
  $('jour-mystere').hidden = !mystere;
  $('jour-mystere').innerHTML = mystere ? `${icone('lock')}<b>Minimum masqué</b>` : '';
  const reste = essaisRestants(progression, aujourdhui);
  const jouable = jourOuvert(aujourdhui, aujourdhui);
  $('jouer-jour').hidden = $('barre').hidden = !jouable;
  // « Jouer » est au pied du talon de la date : la barre du bas prenait trop de hauteur pour un seul bouton. Elle ne reste que là où
  // le ticket s'efface (écran court, réglé en CSS).
  $('jouer-talon').hidden = !jouable;
  // Sans bouton, le mois reprend la place.
  $('etiquette-jour').innerHTML = etiquetteJour(aujourdhui, !jouable);
  $('jouer-talon').innerHTML = livre ? `${icone('refresh')}<span><span class="lu">Rejouer · </span>${enEssais(reste)}</span>` : `${icone('play_arrow')}<span class="lu">Jouer</span>`;
  couper($('jouer-jour'), icone(livre ? 'refresh' : 'calendar_today'), livre ? `Rejouer · ${enEssais(reste)}` : 'Jouer');
}
const pastillesGain = ({ normal, special }) => [['diamond', special], ['lightbulb', normal]].filter(([, n]) => n).map(([dessin, n]) => `<span class="gain ${dessin === 'diamond' ? 'special' : 'normal'}">${icone(dessin)}${n}</span>`).join('');
const motsGain = ({ normal, special }) => [special && `${special} ${special > 1 ? 'indices spéciaux' : 'indice spécial'}`, normal && `${normal} indice${normal > 1 ? 's' : ''}`].filter(Boolean).join(', ');
const enEssais = (n) => `${n} essai${n > 1 ? 's' : ''}`;

// Les primes du mois affiché : gagnées, puis la prochaine et ce qui lui manque. Une prime jamais gagnée garde son contenu secret ;
// chaque bon ouvre sa fiche.
const fichePrime = ({ part, ...f }) => ({ ...f, image: 'inventory_2', jauge: part, oui: 'Compris' });
// Pour l'atelier : le bon des 14 jours d'un joueur à 9 colis, avant ou après son premier mois entier.
function ficheBonEssai(connu) {
  const jours = (m, n) => Array.from({ length: n }, (_, i) => [`${m}-${String(i + 1).padStart(2, '0')}`, 99]);
  const essai = { jour: Object.fromEntries([...(connu ? jours('2027-01', 31) : []), ...jours('2027-03', 9)]), payes: [] };
  return ficheDuBon(bandeau(essai, colis, '2027-03-10', '2027-03-10'), '2027-03-10', 1);
}
function ficheDuBon(b, vu, i) {
  const nomDuMois = (d) => libelleMois(d).replace(/ \d+$/, '').toLowerCase();
  return fichePrime(ficheBon(b, i, { mois: nomDuMois(vu), suivant: nomDuMois(moisVoisin(vu, 1)) }));
}
// Sur un écran court, une bande de 48 px prendrait au calendrier la place qu'il n'a pas : le billet reprend sa ligne
// mince hors de la bande, et le « ? » reste près du mois.
const court = matchMedia('(max-height: 700px)');
function placerAide() {
  const b = $('aide-jour');
  const bande = document.querySelector('.bande-jour');
  const billet = document.querySelector('#ecran-calendrier .billet');
  b.classList.toggle('aide-chapitre', !court.matches); // près du mois, il garde l'allure des flèches
  bande.hidden = court.matches;
  if (court.matches) { bande.before(billet); document.querySelector('.tete-mois').append(b); }
  else bande.append(billet, b);
}
court.addEventListener('change', placerAide);

function montrerPrimes(vu, aujourdhui, bilan) {
  const b = bandeau(progression, colis, vu, aujourdhui, aSauver(progression, aujourdhui, speciauxRestants(progression)));
  const { enCours } = b;
  $('primes-titre').textContent = `Primes ${duMois(vu)}`;
  $('primes-gains').innerHTML = `<span class="lu">Gagné\u00a0: ${b.special || speciauxOuverts(progression) ? `${b.special} spéciaux, ` : ''}${b.normal} indices</span>${b.special || speciauxOuverts(progression) ? `<span aria-hidden="true">${icone('diamond')}${b.special}</span>` : ''}<span aria-hidden="true">${icone('lightbulb')}${b.normal}</span>`;
  const bons = b.cases.map(({ jours, gagnee, reste, connue }, i) => {
    const li = document.createElement('li');
    li.className = gagnee ? 'gagnee' : reste ? 'prochaine' : '';
    if (reste) li.style.setProperty('--part', Math.max(0, 1 - reste / 7));
    const gain = `${icone('diamond')}${jours ? 2 : 4}`;
    const haut = gagnee ? `${gain}<span class="lu">\u00a0indices spéciaux gagnés, </span>`
      : connue ? `${gain}<span class="lu">\u00a0indices spéciaux à gagner, </span>` : '<span aria-hidden="true">?</span><span class="lu">Surprise, </span>';
    li.innerHTML = `<button type="button"><span class="haut">${haut}</span><span class="bas">${reste ? `encore ${reste}` : jours ? `${jours} jours` : 'le mois'}</span></button>`;
    li.firstChild.addEventListener('click', () => demander(ficheDuBon(b, vu, i)));
    return li;
  });
  // La règle des 2 jours est un bon de plus : sous les quatre sur un écran haut, dans la rangée sinon. Un mois fini n'avance plus.
  if (enCours) bons.unshift(bonPaire(bilan.paire % 2));
  $('primes-cases').classList.toggle('cinq', enCours);
  $('primes-cases').replaceChildren(...bons);
}
function bonPaire(faits) {
  const li = document.createElement('li');
  li.className = 'prochaine paire';
  li.style.setProperty('--part', faits / 2);
  li.innerHTML = `<button type="button"><span class="haut">${icone('lightbulb')}1<span class="lu">\u00a0indice à gagner, </span></span><span class="bas">2 jours<span class="suite">\u00a0d’affilée</span></span></button>`;
  li.firstChild.addEventListener('click', () => demander(fichePrime(fichePaire(faits))));
  return li;
}

// La surprise attend d'être ouverte : ses indices n'arrivent qu'à ce moment-là.
const surpriseEnAttente = () => aOuvrir(progression, colis, dateParis(new Date()));
function encaisser(ids) {
  progression = ouvrirPrimes(progression, ids);
  sauver();
}

let versAnimations = false;
async function ouvrirSurprise() {
  const ids = surpriseEnAttente();
  if (!ids.length) return;
  const { titre, lignes } = lignesSurprise(ids);
  const fiche = () => demander({ image: 'inventory_2', sujet: 'Prime', titre, texte: '', nouveautes: lignes.map((l) => [l.image, l.titre, l.detail]), oui: 'Super\u00a0!' });
  if (progression.discretes) {
    encaisser(ids);
    if (await discret(`Prime\u00a0: ${lignes.map((l) => l.titre).join(', ')}`)) await fiche();
  } else if (progression.surprise) await jouerSurprise(ids, titre, lignes);
  else {
    encaisser(ids);
    await fiche();
  }
  if (!surpriseEnAttente().length && ids.some((id) => id.startsWith('mois:')) && !sansMouvement()) $('cachet-mois').classList.add('tombe');
  // Les premiers indices spéciaux viennent d'une prime : dire à quoi ils servent.
  if (lignes.some((l) => l.image === 'diamond')) await direSpeciaux();
  if (versAnimations) { versAnimations = false; allerAnimations(); } // après les fiches de la prime, pas par-dessus
}

const traceIcone = (nom) => icone(nom).match(/<path.*\/>/)[0];
// Fermée avant d'être touchée (retour du téléphone), elle revient au prochain passage.
function jouerSurprise(ids, titre, lignes) {
  const d = $('surprise');
  const noms = jetons(ids);
  let [phase, temps, avant, tour, boucle] = ['attente', 0, 0, 0, 0];
  const peindre = () => {
    const k = Math.min(innerWidth / SCENE.l, innerHeight / SCENE.h);
    const i = imageSurprise(phase, temps, noms, traceIcone);
    $('surprise-dessin').innerHTML = i.svg;
    d.style.setProperty('--k', k);
    d.style.setProperty('--centre', `${innerHeight / 2 + (i.centre - SCENE.h / 2) * k}px`);
    d.style.setProperty('--tour', `${tour}deg`);
    for (const [nom, v] of [['--rayons', i.rayons], ['--cri', i.cri], ['--aide', i.aide], ['--fiche', i.fiche]]) d.style.setProperty(nom, v);
  };
  const image = (maintenant) => {
    const pas = Math.min(0.05, (maintenant - avant) / 1000) * ALLURES[progression.animations];
    avant = maintenant;
    temps += pas;
    tour += pas * 7;
    if (phase === 'arrivee' && temps >= DUREES_SURPRISE.arrivee) { phase = 'attente'; temps = 0; }
    peindre();
    if (phase !== 'ouverture' || temps < DUREES_SURPRISE.ouverture + DUREES_SURPRISE.fin) boucle = requestAnimationFrame(image);
  };
  const immobile = systemeImmobile();
  if (!immobile) phase = 'arrivee';
  $('surprise-titre').textContent = titre;
  // Un seul gain : le titre dit déjà d'où il vient.
  $('surprise-gains').replaceChildren(...lignes.map((l) => { const li = document.createElement('li'); li.innerHTML = `${icone(l.image)}<b>${l.titre}</b>${lignes.length > 1 ? `<small>${l.detail}</small>` : ''}`; return li; }));
  $('surprise-fin').hidden = true;
  $('surprise-colis').hidden = false;
  $('surprise-ok').textContent = ids.some((id) => id.startsWith('mois:')) ? 'Tamponner le mois' : 'Super\u00a0!';
  $('surprise-colis').onclick = () => {
    encaisser(ids);
    effet('victoire', progression);
    phase = 'ouverture';
    temps = immobile ? DUREES_SURPRISE.ouverture + DUREES_SURPRISE.fin : 0;
    $('surprise-colis').hidden = true;
    $('surprise-fin').hidden = false;
    peindre();
    $('surprise-ok').focus({ preventScroll: true });
  };
  $('surprise-ok').onclick = () => d.close();
  $('surprise-info').hidden = !premiereFois('anim-surprise', !immobile);
  $('surprise-info').onclick = () => { versAnimations = true; d.close(); };
  d.showModal();
  if (immobile) peindre();
  else boucle = requestAnimationFrame((m) => { avant = m; image(m); });
  const retailler = () => { if (immobile) peindre(); };
  addEventListener('resize', retailler);
  return new Promise((fini) => {
    d.addEventListener('close', () => { cancelAnimationFrame(boucle); removeEventListener('resize', retailler); fini(); }, { once: true });
  });
}

// À quoi sert l'ampoule, une seule fois : quand le colis du jour s'ouvre et donne les premiers indices.
async function direIndices() {
  if (progression.vus.includes(TUTO_INDICES)) return;
  marquerVu(TUTO_INDICES);
  await demander({ image: 'lightbulb', sujet: 'Indices', note: `${INDICES_DE_DEPART + NORMAUX_DU_JOUR} offerts`, titre: 'Un coup de pouce', texte: 'Il montre le prochain coup. Après un indice, pas de tampon Express pour cet essai.', oui: 'Compris' });
}

// À quoi sert un indice spécial, une seule fois : à la première prime qui en donne.
async function direSpeciaux() {
  if (!premierRideau()) return;
  marquerVu(TUTO_SPECIAUX);
  await demander({ image: 'diamond', sujet: 'Indices spéciaux', titre: 'L’indice qui garde l’Express', texte: 'Il montre un coup sans te faire perdre l’Express. 5 au plus par niveau, jamais au colis du jour.', oui: 'Compris' });
}

function ficheSauvetage(dates, serie, perdus) {
  const n = dates.length;
  const jours = dates.map((d) => libelleDate(d).toLowerCase().replace(/\/.*/, '')).join(' et ');
  return {
    image: 'local_fire_department', sujet: n > 1 ? 'Jours ratés' : 'Jour raté', note: `tu en as ${speciauxRestants(progression)}`, dessinNote: 'diamond',
    titre: `Sauver ta série de ${serie} jour${serie > 1 ? 's' : ''}\u00a0?`,
    texte: `Tu as raté ${jours}. ${n > 1 ? 'Deux indices spéciaux les rattrapent' : 'Un indice spécial le rattrape'}. Sinon, la série repart à zéro${perdus ? ` et tu perds ${perdus} jour${perdus > 1 ? 's' : ''} vers ta prochaine prime` : ''}.`,
    non: 'Laisser tomber', oui: `Payer ${n} indice${n > 1 ? 's' : ''}`,
  };
}

// Un ou deux jours ratés se rattrapent d'un indice spécial chacun. Sans réponse, la question revient. Rend « vrai » si elle a été posée.
async function proposerSauvetage() {
  const aujourdhui = dateParis(new Date());
  const dates = aSauver(progression, aujourdhui, speciauxRestants(progression));
  if (!dates.length || !modeOuvert('jour')) return false;
  const dernier = voisin(dates[0], -1);
  const { serie, compte } = rejouer(progression, colis, dernier);
  const perdus = dernier.slice(0, 7) === dates[0].slice(0, 7) && compte < 21 ? compte % 7 : 0;
  const oui = await demander(ficheSauvetage(dates, serie, perdus));
  if (oui) progression = payer(progression, dates);
  else if ($('question').returnValue === 'non') progression = refuser(progression, dates);
  else return true;
  sauver();
  return true;
}

// En arrivant sur le colis du jour : la surprise d'abord, puisqu'elle peut remplir la réserve, puis le jour raté.
async function accueillirCalendrier() {
  const ici = () => !$('ecran-calendrier').hidden && !$('question').open && !$('surprise').open;
  $('cachet-mois').classList.remove('tombe');
  if (ici() && surpriseEnAttente().length) { await ouvrirSurprise(); if (!$('ecran-calendrier').hidden) afficherCalendrier(); }
  if (ici() && await proposerSauvetage() && !$('ecran-calendrier').hidden) afficherCalendrier();
}

function ligneMode(m) {
  const ligne = document.createElement('div');
  ligne.className = 'mode-stat';
  ligne.innerHTML = icone(m.icone);
  const nom = document.createElement('b');
  nom.textContent = m.nom;
  const chiffre = document.createElement('span');
  chiffre.textContent = `${m.total === null ? `${m.livres} jour${m.livres > 1 ? 's' : ''}` : `${m.livres}/${m.total}`} · ${m.express} Express`;
  ligne.append(nom, chiffre);
  if (m.total !== null) {
    const jauge = document.createElement('i');
    jauge.className = 'jauge';
    jauge.setAttribute('aria-hidden', 'true');
    jauge.style.setProperty('--part', m.total ? m.livres / m.total : 0);
    ligne.append(jauge);
  }
  return ligne;
}

// Une icône par onglet, clé de rayon de la collection ou de mode du camion.
const ICONES_ONGLETS = { caisse: 'inventory_2', colis: 'local_shipping', ambiance: 'palette', tournees: 'local_shipping', palettes: 'pallet', fragiles: 'wine_bar', doubles: 'move_group' };

// Les statistiques tiennent en trois volets, choisis dans la barre du bas.
// Trop long pour l'écran, un volet se coupe en deux moitiés : rien ne défile et rien ne disparaît.
const volet = { n: 0, moitie: 1, coupe: false };
function montrerVolet(n, moitie = 1) {
  const fiches = [...$('ecran-stats').querySelectorAll('[data-volet]')];
  // Rien de livré : une phrase et un bouton, plutôt que des zéros et des tirets. « Par mode » garde ses totaux à atteindre.
  const rien = n !== 1 && !toutLivre(progression);
  // Tant que le second dépôt est fermé, un bloc « par dépôt » recopierait le haut de la page.
  for (const f of fiches) f.hidden = f.dataset.volet !== (rien ? 'vide' : String(n)) || (f.dataset.deux !== undefined && !depotAccessible(2));
  $('ecran-stats').classList.remove('coupe');
  // Texte très agrandi : les fiches s'empilent et l'écran défile, comme partout ailleurs.
  const coupe = !matchMedia('(max-width: 18em)').matches && document.documentElement.scrollHeight > innerHeight;
  Object.assign(volet, { n, coupe, moitie: coupe ? moitie : 1 });
  $('ecran-stats').classList.toggle('coupe', coupe);
  if (coupe) for (const f of fiches) f.hidden ||= (f.dataset.moitie ?? '1') !== String(volet.moitie);
  [...$('volets').children].forEach((b, i) => {
    b.setAttribute('aria-pressed', String(i === n));
    if (coupe && i === n) { b.dataset.moitie = `${volet.moitie}/2`; b.setAttribute('aria-label', `${b.textContent}, page ${volet.moitie} sur 2`); }
    else { delete b.dataset.moitie; b.setAttribute('aria-label', b.textContent); } // sous 360 px le nom des onglets fermés est caché
  });
}
// D'une moitié à l'autre, puis au volet voisin, par le bout qui le touche.
function tournerVolet(sens) {
  const { n, moitie, coupe } = volet;
  if (coupe && moitie + sens >= 1 && moitie + sens <= 2) montrerVolet(n, moitie + sens);
  else if ($('volets').children[n + sens]) montrerVolet(n + sens, sens < 0 ? 2 : 1);
}

function ligneDepot(x, i) {
  const d = i + 1;
  const ligne = document.createElement('div');
  ligne.className = 'mode-stat';
  ligne.innerHTML = `${icone('warehouse')}<b>Dépôt ${d}</b> <span>${x.livres}/${x.total} · ${x.express} Express</span><i class="jauge" aria-hidden="true" style="--part:${x.livres / x.total}"></i>`;
  return ligne;
}

const decimales = (n) => n.toLocaleString('fr-FR', { maximumFractionDigits: 1 });
const texteStats = (valeurs) => { for (const [id, v] of valeurs) $(`stat-${id}`).textContent = v; };

function montrerStatsJour(aujourdhui) {
  const j = bilanJour(progression, colis, aujourdhui);
  texteStats([
    ['primes', j.primes], ['depuis', j.depuis ? `Depuis le ${Number(j.depuis.slice(8))}/${j.depuis.slice(5, 7)}` : 'Aucun colis du jour livré'],
    ['mois-complets', j.mois], ['gagnes', j.normaux], ['gagnes-speciaux', j.speciaux],
    ['jour-serie', `${j.serie} j`], ['jour-record', `${j.record} j`], ['sauves', j.sauves],
    ['premier', j.premier === null ? 'aucun' : `${j.premier}\u00a0%`], ['moyenne', j.moyenne === null ? 'aucun' : decimales(j.moyenne)], ['perdus', j.perdus],
  ]);
  $('mot-primes').textContent = j.primes > 1 ? 'primes' : 'prime';
}

// Les quatre modes à niveaux : « jeu/34 » dit le mode et le niveau.
const enExpress = (cle) => {
  const [prefixe, n] = cle.split('/');
  const min = MODES[prefixe].niveau(Number(n))?.m;
  return min === undefined || progression[MODES[prefixe].champ][n] <= min;
};

function montrerStatsDetails(aujourdhui, s) {
  const d = bilanDetails(progression, aujourdhui, enExpress);
  const ecart = d.cette - d.passee;
  const c = progression.compteurs;
  texteStats([
    ['ecart', `${ecart > 0 ? '+' : ''}${ecart}`], ['semaines', `${d.cette} colis, contre ${d.passee} la semaine d’avant`],
    ['prefere', d.prefere || 'aucun'], ['distance', `${d.cases.toLocaleString('fr-FR')}\u00a0m`], ['par-coup', d.parCoup === null ? 'aucun' : decimales(d.parCoup)],
    ['rates', c.camionRates], ['penalite', duree(c.camionRates * PENALITE)], ['sans-rate', Object.keys(progression.series).length],
    ['rushs', c.rushs], ['rush-express', c.rushExpress], ['attente', s.modes.slice(0, 4).reduce((n, m) => n + m.livres - m.express, 0)],
  ]);
  const b = $('stat-rejouer');
  b.hidden = !d.bete;
  $('stat-fois').textContent = d.bete ? `${d.bete.fois} essais` : '';
  if (!d.bete) { $('stat-bete').textContent = 'Aucune\u00a0: pas de colis qui te résiste.'; return; }
  const [prefixe, n] = [d.bete.cle.split('/')[0], Number(d.bete.cle.split('/')[1])];
  const depot = n > PAR_DEPOT ? ` (Dépôt ${depotDe(n)})` : '';
  $('stat-bete').textContent = `${GROUPES[prefixe]} ${(Math.floor((n - 1) / PAR_TOURNEE) % TOURNEES_DEPOT) + 1}, niveau ${numeroAffiche(n)}${depot}\u00a0: toujours sans Express.`;
  b.textContent = `Rejouer le niveau ${numeroAffiche(n)}`;
  b.onclick = () => { location.hash = `${prefixe}/${n}`; };
}

// Une colonne est un jour, comme dans les calendriers du jeu.
function montrerSemaines(aujourdhui) {
  const jours = semaines(progression.compteurs.jours, aujourdhui, 8);
  const haut = Math.max(1, ...jours.map(([, n]) => n));
  $('semaines-stats').innerHTML = [...'LMMJVSD'].map((l) => `<b>${l}</b>`).join('')
    + jours.map(([d, n]) => `<i class="${[n && 'livre', d === aujourdhui && 'ici', d > aujourdhui && 'futur'].filter(Boolean).join(' ')}" style="--part:${n / haut}"></i>`).join('');
  const joues = jours.filter(([, n]) => n);
  $('semaines-stats').setAttribute('aria-label', `Huit dernières semaines\u00a0: ${joues.reduce((s, [, n]) => s + n, 0)} colis en ${joues.length} jour${joues.length > 1 ? 's' : ''}`);
}

function afficherStats() {
  const ecrire = (id, v) => { $(`stat-${id}`).textContent = v; };
  const aujourdhui = dateParis(new Date());
  const deuxOuvert = depotAccessible(2);
  const s = statistiques(progression, { niveaux, palettes, colis, fragiles, doubles }, aujourdhui, deuxOuvert ? 2 : 1);
  $('stat-date').textContent = `Au ${aujourdhui.slice(8)}/${aujourdhui.slice(5, 7)}`;
  for (const nom of ['livres', 'niveaux', 'total', 'express', 'standard', 'differe']) $(`stat-${nom}`).textContent = s[nom];
  $('stat-mot').textContent = motLivre(s.livres);
  // Le colis du jour n'est pas un niveau : sans cela, les deux comptes de la fiche se contrediraient.
  const duJour = s.livres - s.niveaux;
  $('stat-detail').textContent = duJour ? `${s.niveaux} niveau${s.niveaux > 1 ? 'x' : ''}, ${duJour} colis du jour` : '';
  $('livrer-premier').textContent = `Livrer le niveau ${numeroAffiche(suivantDe('jeu'))}`;
  $('stat-indices').innerHTML = `${s.normaux} ${s.normaux > 1 ? 'normaux' : 'normal'}<br>${s.speciaux} ${s.speciaux > 1 ? 'spéciaux' : 'spécial'}`;
  $('stat-mot-niveau').textContent = s.niveaux > 1 ? 'niveaux' : 'niveau';
  $('stat-serie').textContent = `${s.serie} j`;
  $('stat-record').textContent = `${s.record} j`;
  $('stat-chrono').textContent = `${s.series} / ${80 * lotsOuverts()}`;
  const part = (id, v) => $(id).style.setProperty('--part', v);
  part('jauge-total', s.total ? s.niveaux / s.total : 0);
  const p = s.prochain;
  $('jauge-prochain').hidden = !p;
  if (p) part('jauge-prochain', s.express / p.seuil);
  $('stat-prochain').textContent = p
    ? `Encore ${p.seuil - s.express} Express pour ${{ Caisses: 'les caisses', Thèmes: 'le thème' }[p.titre] ?? 'le colis'} «\u00a0${p.nom}\u00a0».`
    : 'Toute la collection est débloquée.';
  for (const i of $('repartition').children) i.style.flexGrow = s[i.className];
  $('stat-modes').replaceChildren(...s.modes.map(ligneMode));
  const nombre = (n) => n.toLocaleString('fr-FR');
  ecrire('taux', s.livres ? `${s.taux}\u00a0%` : 'aucun');
  ecrire('trop', s.livres ? `+${s.trop.toLocaleString('fr-FR', { maximumFractionDigits: 1 })}` : 'aucun');
  ecrire('affilee', s.affilee);
  $('stat-defis').innerHTML = ONGLETS.map(([id, nom, dessin]) => `<tr><th scope="row">${icone(dessin)}${nom}</th><td>${seriesCourues(id)} / ${20 * lotsOuverts()}</td><td>${recordSans(id)} / 100</td></tr>`).join('');
  ecrire('semaine', s.cetteSemaine);
  $('tete-express').textContent = s.express;
  $('tete-livres').textContent = s.livres;
  montrerSemaine('semaine-stats', aujourdhui, true);
  const minutes = Math.floor(s.temps / 60000);
  ecrire('temps', minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, '0')}`);
  for (const [id, v] of [['livraisons', s.livraisons], ['coups', s.coups], ['jours', s.joursJoues], ['annulations', s.annulations], ['recommencees', s.recommencees]]) ecrire(id, nombre(v));
  ecrire('dur', s.dur ? `${s.dur} coups` : 'aucun');
  ecrire('parfaits', s.parfaits);
  ecrire('chapitres', s.chapitres);
  $('mot-parfaits').textContent = s.parfaits > 1 ? 'parfaits' : 'parfait';
  ecrire('meilleure', s.meilleureSerie ? duree(s.meilleureSerie) : 'aucune');
  ecrire('journee', s.grosseJournee ? `${s.grosseJournee} colis` : 'aucune');
  $('stat-depots').replaceChildren(...s.depots.map(ligneDepot));
  montrerStatsJour(aujourdhui);
  montrerStatsDetails(aujourdhui, s);
  const mesM = sansCadeau(mesMedailles());
  const articles = CATEGORIES.flatMap((c) => c.choix);
  ecrire('medailles', `${mesM.filter((m) => m.gagnee).length} / ${mesM.length}`);
  ecrire('refs', `${progression.refs.length} / ${REFS.length}`);
  ecrire('collection', `${articles.filter((h) => ouvert(h, acquis())).length} / ${articles.length}`);
  const rangees = (suite) => ONGLETS.map(([id, nom, dessin], i) => `<tr><th scope="row">${icone(dessin)}${nom}</th>${suite(id, i)}</tr>`).join('');
  $('stat-livres-depots').innerHTML = rangees((id, i) => s.modes[i].parDepot.map((n) => `<td>${n} / ${PAR_DEPOT}</td>`).join(''));
  $('stat-sans-depots').innerHTML = rangees((id) => LOTS.map((lot) => `<td>${progression.sans[cleDefi(id, lot)] ?? 0}</td>`).join(''));
  montrerSemaines(aujourdhui);
  const decimale = (n) => n.toLocaleString('fr-FR', { maximumFractionDigits: 1 });
  ecrire('par-jour', s.parJour ? `${decimale(s.parJour)} colis` : 'aucun');
  const secondes = Math.round(s.tempsParColis / 1000);
  ecrire('temps-colis', secondes ? (secondes < 60 ? `${secondes} s` : `${Math.floor(secondes / 60)} min ${String(secondes % 60).padStart(2, '0')}`) : 'aucun');
  ecrire('coups-colis', s.coupsParColis ? decimale(s.coupsParColis) : 'aucun');
  s.depots.forEach((x, i) => ecrire(`parfaits-${i + 1}`, `${x.parfaits} / ${x.chapitres}`));
  montrerVolet(0); // en dernier : la coupe se mesure sur l'écran rempli
}

// Le prochain plateau en petit, avec les caisses et le colis choisis dans la Collection (le décor suit le thème).
function montrerApercu(n, cible = $('apercu'), caisse = actif(progression, 'caisse', acquis()).id, colisChoisi = actif(progression, 'colis', acquis()).id, lot = niveaux) {
  const plateau = lireNiveau(lot[n - 1].g);
  const choix = variantes(plateau, lot[n - 1].g, caisse);
  cible.replaceChildren(...plateau.map((p, i) => {
    const s = document.createElement('span');
    for (const [nom, v] of [['--x', p.x], ['--y', p.y], ['--l', p.long]]) s.style.setProperty(nom, v);
    if (p.vertical) s.className = 'verticale';
    if (p.fixe) { s.className = 'palette-fixe'; return s; }
    if (p.fragile) s.classList.add('fragile');
    s.innerHTML = i === 0 ? dessinExpress(colisChoisi) : p.id === '2' ? dessinSecond(colisChoisi) : dessinCaisse(caisse, p.long, choix[i], p.vertical);
    return s;
  }));
}

let auDepart = ''; // le niveau que lance le grand bouton du bordereau ; vide : un tirage
let vueAccueil = 'jouer'; // la maison ramène à l'onglet d'où l'on est parti ; un lancement repart de « Quai »

function montrerVue() {
  for (const b of document.querySelectorAll('[data-vue]')) b.setAttribute('aria-pressed', String(b.dataset.vue === vueAccueil));
  for (const nom of ['jouer', 'defis', 'suivi']) $(`vue-${nom}`).hidden = nom !== vueAccueil;
  $('ecran-accueil').dataset.onglet = vueAccueil;
}

// Une case d'avancée, au dessin de la barre du bordereau : livrée, en cours (remplie à mesure) ou vide.
function caseAvancee(classe, part = 0) {
  const i = document.createElement('i');
  i.className = classe;
  if (part) i.style.setProperty('--part', part);
  return i;
}

// Sept barres, du lundi au dimanche. « detail » : le nombre au-dessus de chacune.
function montrerSemaine(id, aujourdhui, detail = false) {
  const jours = semaine(progression.compteurs.jours, aujourdhui);
  const haut = Math.max(1, ...jours.map(([, n]) => n));
  $(id).replaceChildren(...jours.map(([d, n], i) => {
    const e = document.createElement('span');
    e.className = d === aujourdhui ? 'ici' : '';
    e.innerHTML = `${detail ? `<b>${n || ''}</b>` : ''}<i style="--part:${n / haut}"></i><small>${'LMMJVSD'[i]}</small>`;
    return e;
  }));
  if (detail) $(id).setAttribute('aria-label', `Colis livrés du lundi au dimanche\u00a0: ${jours.map(([, n]) => n).join(', ')}`);
}

const NOMS_MODES = { tournees: 'Tournées', palettes: 'Palettes', fragiles: 'Caisse fragile', doubles: 'Double livraison' };

// Une tuile fermée : cadenas, palier et avancée, à la place du compte et des chapitres. Rend « vrai » si elle est fermée.
function fermer(b, id) {
  if (modeOuvert(id)) { b.classList.remove('ferme'); return false; }
  const { seuil, nom } = palier(id);
  const fait = toutLivre(progression);
  b.classList.add('ferme');
  b.querySelector('.etiquette').innerHTML = `${icone('lock')}<b>${seuil}</b>`;
  b.querySelector('small.texte, .texte > small').textContent = `encore ${seuil - fait} colis`;
  // Autant de cases que de colis à livrer, cinq au plus : trois colis sur cinq cases ne tomberaient jamais juste.
  const n = Math.min(seuil, 5);
  b.querySelector('.avancee').replaceChildren(...Array.from({ length: n }, (_, i) => caseAvancee('', Math.min(1, Math.max(0, fait / seuil * n - i)))));
  b.setAttribute('aria-label', `${nom}, fermé. S’ouvre à ${seuil} colis livrés, encore ${seuil - fait}.`);
  return true;
}

// Ouvert mais jamais visité. Une grande carte garde tout son contenu, avec « Nouveau » à côté du titre ;
// une tuile de mode n'a rien à montrer d'autre : cadenas ouvert sur l'étiquette, « Nouveau » à la place des cases.
function signalerNouveau(b, id, nom) {
  const neuf = estNouveau(id);
  const mot = b.querySelector('.nom .nouveau');
  if (mot) mot.hidden = !neuf;
  if (!neuf) return false;
  if (!mot) b.querySelector('.avancee').innerHTML = '<span class="nouveau">Nouveau</span>';
  if (!mot && id !== 'jour') b.querySelector('.etiquette').innerHTML = icone('lock_open_right');
  if (!mot || id === 'jour') b.setAttribute('aria-label', nom);
  return true;
}

// Le mois du colis du jour, aux couleurs des tampons ; sur un écran court, la semaine en cours seulement (css).
// Une carte fermée dit ce qui attend le joueur, puis où il en est : vide, elle ne donnait envie de rien.
const jaugeBut = (reste, fait, seuil) => `<span class="but"><b>${reste}</b><i class="jauge" aria-hidden="true" style="--part:${fait / seuil}"></i></span>`;
// Le colis du jour fermé montre sa semaine type ; sans les chiffres si le minimum est masqué.
function montrerSemaineType() {
  const durs = colis.map((l) => l[0].m);
  return `<span class="regle">Un plateau par jour, de plus en plus dur jusqu’au samedi.</span><span class="prevu">${durs.map((m, i) => `<span><em>${progression.masquer ? '' : `<b>${m}</b>`}<i style="--part:${m / Math.max(...durs)}"></i></em>${'LMMJVSD'[i]}</span>`).join('')}</span>`;
}

let moisMini = ''; // le mois feuilleté sur Missions ; vide : celui en cours
function montrerMois(aujourdhui) {
  const vu = moisMini || aujourdhui;
  const ici = new Set(semaine({}, aujourdhui).map(([d]) => d));
  // La semaine entière sur un écran court, même à cheval sur deux mois.
  const premierFait = Object.keys(progression.jour).sort()[0] ?? aujourdhui;
  const comptes = {};
  // Un mois passé se montre seul : la semaine à cheval n'a de sens que pour le mois en cours.
  const dates = moisMini ? mois(vu) : [...ici].filter((d) => d < aujourdhui && d.slice(0, 7) !== aujourdhui.slice(0, 7)).concat(mois(aujourdhui), [...ici].filter((d) => d > aujourdhui && d.slice(0, 7) !== aujourdhui.slice(0, 7)));
  const lettres = [...'LMMJVSD'].map((l) => { const b = document.createElement('b'); b.textContent = l; return b; });
  $('mode-mois').querySelector('.mois').replaceChildren(...lettres, ...dates.map((d) => {
    const i = document.createElement('i');
    if (!d) { i.className = 'vide'; return i; }
    const fait = progression.jour[d];
    // Les mêmes états que le calendrier : raté quand les essais sont partis, manqué quand le jour a passé.
    const paye = fait === undefined && progression.payes.includes(d);
    const perdu = fait === undefined && !paye && jourPerdu(progression, d) && !(d === aujourdhui && jourOuvert(d, aujourdhui));
    const etat = fait !== undefined ? tampon(fait, colisDu(colis, d).m).id : paye ? 'paye' : perdu ? 'rate' : d < aujourdhui && d > premierFait ? 'manque' : '';
    i.className = fait !== undefined ? `livre ${etat}` : etat || (d === aujourdhui ? 'suivant' : d > aujourdhui ? 'futur' : '');
    if (ici.has(d)) i.classList.add('semaine-ici');
    if (d.slice(0, 7) !== vu.slice(0, 7)) i.classList.add('hors');
    else if (etat) comptes[etat] = (comptes[etat] ?? 0) + 1;
    i.innerHTML = `<b>${Number(d.slice(8))}</b>${etat ? `<span class="colis-marque">${tamponJour(etat)}</span>` : ''}`;
    return i;
  }));
  $('mode-mois').querySelector('.legende-mois').innerHTML = legendeMois(comptes, 'span');
  $('mode-mois').querySelector('.mois-nom').textContent = libelleMois(vu).toLowerCase();
  // Comme au calendrier : jamais avant le mois du premier jour de jeu.
  $('avant-mini').disabled = vu.slice(0, 7) <= [premierFait, progression.depuis || aujourdhui].sort()[0].slice(0, 7);
  $('apres-mini').disabled = !moisMini;
}

const legendeMois = (comptes, balise) => [['express', 'Express'], ['standard', 'Standard'], ['differe', 'Différé'], ['rate', 'Raté'], ['paye', 'Payé'], ['manque', 'Manqué']]
  .map(([id, nom]) => `<${balise} class="${id}"><span class="haut">${tamponJour(id)}<b>${comptes[id] ?? 0}</b></span> <span class="lib">${nom}</span></${balise}>`).join('');

async function choisirDepot(d) {
  if (!depotAccessible(d)) { await direDepotFerme(d); return false; }
  if (d !== progression.depot) { progression = { ...progression, depot: d }; sauver(); }
  if (d === 2 && nouveau(progression, DEPOT_2.id)) marquerVu(visite(DEPOT_2.id));
  return true;
}

async function direDepotFerme(d) {
  const fait = livresDepot(progression, 'meilleurs', d - 1);
  const n = suivantDe('jeu', d - 1);
  if (await demander({
    image: 'lock', sujet: `${nomDepot(d, nbDepots())} fermé`, note: `${fait} / ${SEUIL_DEPOT}`, titre: 'Cent niveaux de plus par mode',
    texte: `Livre des niveaux des Tournées du ${nomDepot(d - 1, nbDepots())}\u00a0: tout s’ouvre d’un coup.`,
    jauge: fait / SEUIL_DEPOT, non: 'Fermer', oui: `Livrer le niveau ${numeroAffiche(n)}`,
  })) location.hash = `jeu/${n}`;
}

// Des onglets de dossier, posés sur une fiche. « choisir » rend « vrai » s'il a tout redessiné.
function montrerIntercalaires(id, noms, choisi, ferme, choisir, neuf = () => false) {
  $(id).replaceChildren(...noms.map((nom, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.innerHTML = `<span class="intitule">${nom}</span>${ferme(i) ? icone('lock') : neuf(i) ? icone('lock_open_right') : ''}`;
    // Le texte agrandi montre « D1 », « D1 + D2 » (style) : le lecteur d’écran garde le nom entier.
    if (nom.startsWith('Dépôt ')) b.dataset.court = nom.replace('Dépôt ', 'D').replace('+ ', '+ D');
    b.setAttribute('aria-label', `${nom}${ferme(i) ? ', fermé' : neuf(i) ? ', nouveau' : ''}`);
    b.classList.toggle('clos', ferme(i));
    b.setAttribute('aria-pressed', String(i === choisi));
    b.addEventListener('click', async () => { if (await choisir(i)) $(id).children[i].focus(); });
    return b;
  }));
}

const afficherDepots = () => montrerIntercalaires('depots-accueil', Array.from({ length: nbDepots() }, (_, i) => nomDepot(i + 1, nbDepots())), progression.depot - 1, (i) => !depotAccessible(i + 1), async (i) => {
  if (!await choisirDepot(i + 1)) return false;
  afficherAccueil();
  return true;
}, (i) => i === 1 && estNouveau(DEPOT_2.id));

function afficherAccueil() {
  if (progression.depot !== depotChoisi()) progression = { ...progression, depot: 1 }; // sauvegarde d'une autre version, ou scores effacés
  afficherDepots();
  const prefixe = 'jeu';
  const { champ, niveau, total } = MODES[prefixe];
  const lot = Array.from({ length: total() }, (_, i) => niveau(i + 1));
  // Tout est livré : le bordereau montre le premier colis encore sans Express. S'il n'y en a plus, il ne reste qu'à tirer au hasard.
  const livrer = suivantDe(prefixe, progression.depot);
  const toutFait = progression[champ][livrer] !== undefined;
  const aRefaire = toutFait ? sansExpress(prefixe, bornes(progression.depot))[0] : undefined;
  const n = aRefaire ?? livrer;
  auDepart = toutFait && !aRefaire ? '' : `${prefixe}/${n}`;
  $('jouer').textContent = !toutFait ? 'Livrer' : aRefaire ? 'Améliorer' : 'Au hasard';
  $('hasard').hidden = !auDepart;
  montrerApercu(n, undefined, undefined, undefined, lot);
  $('reprise').textContent = numeroAffiche(n);
  // Masqué : le cadenas garde la place, la fiche ne change pas de forme.
  $('icone-minimum').innerHTML = icone(progression.masquer ? 'lock' : 'swipe');
  $('minimum-reprise').innerHTML = progression.masquer ? 'Minimum masqué' : `<b>${niveau(n).m}</b> coup${niveau(n).m > 1 ? 's' : ''} <br>au minimum`;
  $('numero-bordereau').textContent = `Bordereau n° ${String(numeroAffiche(n)).padStart(4, '0')} / ${nomDepot(progression.depot, nbDepots())}`;
  const tournee = tournees(lot, progression, champ)[Math.ceil(n / PAR_TOURNEE) - 1];
  const taille = tournee.fin - tournee.debut + 1;
  $('tournee-bordereau').textContent = `${tournee.livres}/${taille}`;
  $('icone-reprise').innerHTML = icone(ICONES_MODES[prefixe]);
  $('chapitre-reprise').textContent = `${GROUPES[prefixe]} ${tournee.rang}`;
  // Le compte des livrés, comme sur la tuile du mode : le numéro à jouer est déjà en grand à côté du plateau.
  const livres = livresDepot(progression, champ, progression.depot);
  $('numero-reprise').textContent = livres;
  $('sur-reprise').innerHTML = `${motLivre(livres)}<br>sur ${PAR_DEPOT}`;
  const indices = resteNormaux();
  const normauxFermes = !modeTest && !normauxOuverts(progression);
  $('indices-reprise').innerHTML = normauxFermes ? `${icone('lock')}<span class="lu">fermés</span>` : modeTest || indices === Infinity ? '∞' : indices;
  const ouverts = modeTest || speciauxOuverts(progression);
  $('reserve-speciaux').disabled = ouverts; // ouverts, plus rien à expliquer : le toucher va à la fiche, qui lance le niveau
  const reserve = modeTest ? '∞' : speciauxRestants(progression);
  $('speciaux-reprise').innerHTML = ouverts ? reserve : icone('lock');
  $('reserve-speciaux').setAttribute('aria-label', ouverts ? `Indices spéciaux\u00a0: ${modeTest ? 'illimités' : reserve}` : 'Indices spéciaux, fermés');
  const obtenus = lot.slice(tournee.debut - 1, tournee.fin).map((x, i) => [progression[champ][tournee.debut + i], x.m]).filter(([coups]) => coups).map(([coups, m]) => tampon(coups, m).id);
  const nombre = (id) => obtenus.filter((x) => x === id).length;
  $('bilan-tournee').innerHTML = [['livre express', `${nombre('express')} Express`], ['livre standard', `${nombre('standard')} Standard`], ['livre differe', `${nombre('differe')} Différé`], ...(taille > obtenus.length ? [['', `${taille - obtenus.length} à livrer`]] : [])].map(([classe, x]) => `<span><i class="${classe}" aria-hidden="true"></i>${x}</span>`).join(' ');
  $('avancee').replaceChildren(...casesTournee(tournee, n, champ));
  if (!auDepart) $('jouer').setAttribute('aria-label', 'Un niveau au hasard');
  else $('jouer').setAttribute('aria-label', `${aRefaire ? 'Améliorer' : 'Livrer'} le niveau ${numeroAffiche(n)}${progression.masquer ? '' : `, minimum ${niveau(n).m} coups`}`);
  const aujourdhui = dateParis(new Date());
  const s = statistiques(progression, { niveaux, palettes, colis, fragiles, doubles }, aujourdhui);
  $('cpt-livres').textContent = s.livres;
  $('cpt-livres-mot').textContent = motLivre(s.livres);
  $('cpt-express').textContent = s.express;
  $('cpt-serie').textContent = s.serie;
  $('cpt-serie-mot').textContent = `jour${s.serie > 1 ? 's' : ''} de série`;
  // Cinq cases, une par chapitre de vingt.
  for (const [nom, champ, lot, prefixe] of [['tournees', 'meilleurs', niveaux, 'jeu'], ['palettes', 'palettes', palettes, 'pal'], ['fragiles', 'fragiles', fragiles, 'fra'], ['doubles', 'doubles', doubles, 'dou']]) {
    const d = progression.depot;
    const fait = livresDepot(progression, champ, d);
    const suivant = suivantDe(prefixe, d);
    const b = $(`mode-${nom}`);
    if (fermer(b, nom)) continue;
    b.classList.remove('ferme');
    b.querySelector('.etiquette').innerHTML = `${icone(ICONES_ONGLETS[nom])}<b></b>`;
    b.querySelector('.etiquette b').textContent = fait;
    const groupes = tournees(lot, progression, champ).filter((t) => t.depot === d);
    b.querySelector('small').textContent = `${groupes.reduce((n, t) => n + t.express, 0)} Express`; // les livrés sont sur l'étiquette
    // Le nom vient du contenu, sauf fermé ou nouveau.
    b.removeAttribute('aria-label');
    if (signalerNouveau(b, nom, `${NOMS_MODES[nom]}, nouveau`)) continue;
    b.querySelector('.avancee').replaceChildren(...groupes.map((t) => {
      const part = t.livres / (t.fin - t.debut + 1);
      const c = caseAvancee(part === 1 ? 'livre' : suivant >= t.debut && suivant <= t.fin ? 'suivant' : '', part);
      // La case du chapitre se partage entre les tampons de ses colis, dans l'ordre des bons.
      let fin = 0;
      const tranches = ['express', 'standard', 'differe'].flatMap((id) => {
        const nombre = Array.from({ length: t.fin - t.debut + 1 }, (_, i) => t.debut + i).filter((n) => progression[champ][n] && tampon(progression[champ][n], lot[n - 1].m).id === id).length;
        const debut = fin;
        fin += (nombre / (t.fin - t.debut + 1)) * 100;
        const couleur = `var(--tampon-${id})`;
        return nombre ? [`${couleur} ${debut}% ${fin}%`] : [];
      });
      if (tranches.length) c.style.background = `linear-gradient(90deg, ${tranches.join(', ')}, transparent ${fin}%)`;
      return c;
    }));
  }

  const min = colisDu(colis, aujourdhui).m;
  const coups = progression.jour[aujourdhui];
  const etat = coups !== undefined ? `livré ${tampon(coups, min).nom}` : progression.masquer ? '' : `${min} coups`;
  for (const id of ['mode-jour', 'mode-mois']) $(id).querySelector('.etiquette').innerHTML = etiquetteJour(aujourdhui, id === 'mode-mois');
  for (const id of ['mode-jour', 'mode-mois']) $(id).querySelector('.texte').textContent = insecables([etat, `série\u00a0: ${s.serie}`].filter(Boolean));
  for (const id of ['mode-jour', 'mode-mois']) $(id).setAttribute('aria-label', `Colis du jour, ${libelleDate(aujourdhui)}, ${etat ? `${etat}, ` : ''}série de ${s.serie}. Ouvrir le calendrier.`);
  // La semaine en cours, du lundi au dimanche, comme dans les statistiques.
  $('mode-jour').querySelector('.avancee').replaceChildren(...semaine({}, aujourdhui).map(([d]) => {
    const fait = progression.jour[d];
    return caseAvancee(fait !== undefined ? `livre ${tampon(fait, colisDu(colis, d).m).id}` : d === aujourdhui ? 'suivant' : '');
  }));
  montrerMois(aujourdhui);
  const jourFerme = fermer($('mode-jour'), 'jour');
  for (const id of ['jouer-aujourdhui', 'jouer-mois']) { $(id).textContent = surpriseEnAttente().length ? 'Surprise' : jourOuvert(aujourdhui, aujourdhui) && coups === undefined ? 'Jouer' : 'Calendrier'; $(id).hidden = jourFerme; }
  for (const id of ['carte-jour', 'carte-mois']) $(id).classList.toggle('ferme', jourFerme);
  $('mode-mois').classList.toggle('ferme', jourFerme);
  $('attente-mois').innerHTML = '';
  $('mode-mois').querySelector('.texte').hidden = jourFerme; // le palier est sur l'étiquette, ce qu'il reste sous la jauge
  if (jourFerme) {
    for (const quoi of ['.etiquette', '.texte']) $('mode-mois').querySelector(quoi).innerHTML = $('mode-jour').querySelector(quoi).innerHTML;
    $('mode-mois').setAttribute('aria-label', $('mode-jour').getAttribute('aria-label'));
    const { seuil } = palier('jour');
    $('attente-mois').innerHTML = montrerSemaineType() + jaugeBut(`encore ${seuil - toutLivre(progression)} colis`, toutLivre(progression), seuil);
  } else for (const id of ['mode-jour', 'mode-mois']) signalerNouveau($(id), 'jour', `Colis du jour, nouveau, ${libelleDate(aujourdhui)}. Ouvrir le calendrier.`);

  // Missions et Bureau : chaque colis est un bouton, qui ouvre son onglet.
  const lignes = (id, l, cles = ONGLETS.map(([c]) => c)) => $(id).replaceChildren(...l.map(([dessin, nom, valeur, part], i) => {
    const e = document.createElement('button');
    e.type = 'button';
    e.dataset.mode = cles[i];
    // Dans Bureau, pas de jauge (demande d'Antoni) : l'avancée se lit dans l'onglet.
    e.innerHTML = `${icone(dessin)}<span>${nom}</span><b>${valeur}</b>${part === undefined ? '' : `<i class="jauge" style="--part:${part}" aria-hidden="true"></i>`}`;
    return e;
  }));
  $('nb-camion').textContent = courues();
  lignes('lignes-camion', ONGLETS.map(([id, nom, dessin]) => { const n = seriesCourues(id); return [dessin, nom, `${n}/${20 * lotsOuverts()}`, n / (20 * lotsOuverts())]; }));
  const temps = Math.min(...Object.values(progression.series));
  $('reste-camion').innerHTML = `<b>${duree(temps)}</b><span>Meilleur temps</span>`;
  const enCours = Math.max(0, ...Object.values(parcours).map((p) => p?.n ?? 0));
  $('reste-sans').innerHTML = `<b>${enCours + 1}</b><span>Colis en cours</span>`;
  $('nb-sans').textContent = Math.max(0, ...Object.values(progression.sans));
  lignes('lignes-sans', ONGLETS.map(([id, nom, dessin]) => { const n = recordSans(id); return [dessin, nom, n, n / 100]; }));
  for (const [id, cle, detail] of [['chrono', 'camion', `séries sur ${80 * lotsOuverts()}`], ['sans', 'sans', 'record sur 100']]) {
    const [b, ferme, { seuil, icone: dessin }] = [$(`mode-${id}`), !modeOuvert(id), palier(id)];
    b.classList.toggle('ferme', ferme);
    b.querySelector('.etiquette .icone').outerHTML = icone(ferme ? 'lock' : dessin);
    b.querySelector('.corps small').textContent = detail;
    b.querySelector('.corps small').hidden = ferme;
    $(`reste-${cle}`).hidden = ferme || (id === 'chrono' ? temps === Infinity : !enCours); // jamais un tiret seul
    const tout = b.querySelector('.tout');
    tout.hidden = !ferme;
    if (!ferme) $(`but-${cle}`).replaceChildren();
    if (!ferme) { signalerNouveau(b, id); continue; }
    b.querySelector('.nouveau').hidden = true;
    tout.setAttribute('aria-label', `${palier(id).nom}, fermé. S’ouvre à ${seuil} colis livrés, encore ${seuil - toutLivre(progression)}.`);
    $(`nb-${cle}`).textContent = seuil;
    $(`lignes-${cle}`).innerHTML = ONGLETS.map(([, nom]) => `<span class="scelle"><span aria-hidden="true">${icone('lock')}</span><span>${nom}</span></span>`).join('');
    $(`but-${cle}`).innerHTML = jaugeBut(`encore ${seuil - toutLivre(progression)} colis`, toutLivre(progression), seuil);
  }

  $('nb-semaine').textContent = s.cetteSemaine;
  $('texte-semaine').textContent = `${s.taux}\u00a0% en Express`;
  montrerSemaine('semaine-accueil', aujourdhui, true);
  const rayons = RAYONS.map((c, k) => [['local_shipping', 'category', 'palette'][k], ['Colis', 'Caisses', 'Thèmes'][k], c.choix.filter((h) => ouvert(h, acquis())).length, c.choix.length]);
  const somme = (l, k) => l.reduce((n, x) => n + x[k], 0);
  $('nb-collection').textContent = somme(rayons, 2);
  $('total-collection').textContent = `ouverts sur ${somme(rayons, 3)}`;
  lignes('lignes-collection', rayons.map(([d, nom, a, b]) => [d, nom, `${a}/${b}`]), RAYONS.map((c) => c.cle));
  const collection = $('mode-collection');
  const fermee = !collectionAccessible();
  collection.classList.toggle('ferme', fermee);
  $('total-collection').hidden = fermee;
  collection.querySelector('.etiquette .icone').outerHTML = icone(fermee ? 'lock' : 'inventory_2');
  const tout = collection.querySelector('.tout');
  tout.hidden = !fermee;
  $('but-collection').replaceChildren();
  if (fermee) {
    $('nb-collection').textContent = SEUIL_COLLECTION;
    tout.setAttribute('aria-label', `Collection, fermée. S’ouvre à ${SEUIL_COLLECTION} Express, encore ${SEUIL_COLLECTION - s.express}.`);
    $('lignes-collection').innerHTML = rayons.map(([, nom]) => `<span class="scelle"><span aria-hidden="true">${icone('lock')}</span><span>${nom}</span></span>`).join('');
    $('but-collection').innerHTML = jaugeBut(`encore ${SEUIL_COLLECTION - s.express} Express`, s.express, SEUIL_COLLECTION);
  }
  $('hasard').classList.toggle('clos', !hasardOuvert());
  $('hasard').innerHTML = `${hasardOuvert() ? '' : icone('lock')}<span>Au hasard</span>`;
  $('hasard').setAttribute('aria-label', `Un niveau au hasard${hasardOuvert() ? '' : ', fermé'}`);
  collection.querySelector('.nouveau').hidden = true;
  if (!fermee) signalerNouveau(collection, 'collection');
  const toutes = mesMedailles();
  const pages = COTES.map((c) => { const ici = duCote(sansCadeau(toutes), c); return [c.icone, c.nom, ici.filter((m) => m.gagnee).length, ici.length]; });
  $('total-medailles').textContent = `gagnées sur ${sansCadeau(toutes).length}`;
  $('nb-medailles').textContent = somme(pages, 2);
  lignes('lignes-medailles', pages.map(([d, nom, a, b]) => [d, nom, `${a}/${b}`]), COTES.map((c) => c.pages[0].id));
  montrerVue();
}

const afficherTournees = () => afficherGroupes('liste', 'jeu');
const afficherPalettes = () => afficherGroupes('liste-palettes', 'pal');
const afficherFragiles = () => afficherGroupes('liste-fragiles', 'fra');
const afficherDoubles = () => afficherGroupes('liste-doubles', 'dou');

const ICONES_MODES = { jeu: 'local_shipping', pal: 'pallet', fra: 'wine_bar', dou: 'move_group' };
const ABREGES = { express: 'Exp', standard: 'Std', differe: 'Dif' };

// L'intérieur d'une case, le même dans les chapitres et au calendrier : bandeau, numéro, et le bas sous les pointillés.
const motCoups = (ecart) => (/^\+?1$/.test(ecart) ? 'coup' : 'coups');
// Les tampons du colis du jour. Le carton barré est celui de « Non livré » ; le sablier dit qu’un jour a passé sans essai.
const COLIS_BARRE = '<svg class="icone colis-barre" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M4 9h16v11H4zM3 5h18v4H3zM9.5 12l5 5m0-5-5 5"/></svg>';
const ICONES_JOUR = { express: 'bolt', standard: 'local_shipping', differe: 'timer', manque: 'hourglass_empty', paye: 'diamond' };
const tamponJour = (id) => (id === 'rate' ? COLIS_BARRE : icone(ICONES_JOUR[id]).replace('class="icone"', `class="icone de-${id}"`));
function caseJour(etat, jour, gain, score) {
  const pastilles = gain ? [['normal', 'lightbulb'], ['special', 'diamond']].filter(([cle]) => gain[cle]).map(([cle, dessin]) => `<span class="gain ${cle}">${icone(dessin)}</span>`).join('') : '';
  const marque = etat === 'rate' || etat in ICONES_JOUR ? `<span class="colis-marque">${tamponJour(etat)}</span>` : '';
  return `<span class="milieu"><b>${jour}</b></span>${marque}${score ? `<span class="bas">${score}</span>` : ''}${pastilles}`;
}
const interieurCase = (haut, milieu, bas) => `${haut && `<span class="haut">${haut}</span>`}<span class="milieu"><b>${milieu}</b></span>${bas && `<span class="bas">${bas}</span>`}`;
// Minimum masqué : l'écart le donnerait, seul le score du joueur est montré.
const coupsEnTrop = (coups, min, note) => (!note || note.id === 'express' ? '' : progression.masquer ? String(coups) : `+${coups - min}`);

// Les colis d'un rush : le chapitre ouvert ou tous ceux du dépôt, un tampon seul, les plus faciles à rattraper d'abord.
function colisRush(prefixe, chapitre, { toutes, filtre, facile }) {
  const { champ, niveau } = MODES[prefixe];
  const ecart = (n) => progression[champ][n] - niveau(n).m;
  const colis = sansExpress(prefixe, toutes ? bornes(progression.depot) : chapitreDe(prefixe, chapitre)).filter((n) => !filtre || tampon(progression[champ][n], niveau(n).m).id === filtre);
  return facile && !progression.masquer ? colis.sort((a, b) => ecart(a) - ecart(b) || a - b) : colis;
}

const RUSH_COURT = 5;
const chapitreDuNiveau = (n) => Math.ceil(n / PAR_TOURNEE);
const rangChapitre = (c) => ((c - 1) % TOURNEES_DEPOT) + 1;

// La fiche du rush, redessinée à chaque choix : bons des tampons (touchables), petits colis, portée ou options, puis « Lancer ».
function dessinerRush(prefixe, chapitre, choix, vue = { page: chapitre, options: false }) {
  const { champ, niveau } = MODES[prefixe];
  const redessiner = (garde) => { dessinerRush(prefixe, chapitre, choix, vue); $('question').querySelector(garde)?.focus(); };
  const portee = colisRush(prefixe, chapitre, { ...choix, filtre: '' });
  const colis = colisRush(prefixe, chapitre, choix);
  const pages = [...new Set(sansExpress(prefixe, bornes(progression.depot)).map(chapitreDuNiveau))];
  if (!pages.includes(vue.page)) vue.page = pages[0];
  const montres = colis.filter((n) => !choix.toutes || chapitreDuNiveau(n) === vue.page);
  const combien = choix.court ? Math.min(RUSH_COURT, colis.length) : colis.length;

  $('question-sujet').textContent = choix.toutes ? 'Toutes' : `${GROUPES[prefixe]} ${rangChapitre(chapitre)}`;
  $('question-note').textContent = `${portee.length} colis`;

  const bons = $('question').querySelector('.rush-bons');
  bons.replaceChildren(...['standard', 'differe'].map((id) => {
    const n = portee.filter((x) => tampon(progression[champ][x], niveau(x).m).id === id).length;
    const li = document.createElement('li');
    li.className = id;
    li.innerHTML = `<button type="button" data-filtre="${id}" aria-pressed="${choix.filtre === id}"${n ? '' : ' disabled'}><b>${tamponJour(id)}${MOTS_JOUR[id]}</b><span>${n} colis</span></button>`;
    li.firstChild.addEventListener('click', () => { choix.filtre = choix.filtre === id ? '' : id; redessiner(`[data-filtre="${id}"]`); });
    return li;
  }));
  if (!progression.masquer) bons.insertAdjacentHTML('beforeend', `<li class="trop"><div><b>En trop</b><span>+${portee.reduce((s, x) => s + progression[champ][x] - niveau(x).m, 0)} coups</span></div></li>`);

  $('question-niveaux').hidden = vue.options;
  $('question-niveaux').replaceChildren(...montres.map((n) => boutonNiveau(n, 0, prefixe)));

  const bouton = (haut, bas, presse, action, nom) => {
    const b = document.createElement('button');
    b.type = 'button';
    couper(b, haut, bas);
    if (presse !== null) b.setAttribute('aria-pressed', String(presse));
    if (nom) b.setAttribute('aria-label', nom);
    b.addEventListener('click', action);
    return b;
  };
  const rang = (...boutons) => { const r = document.createElement('div'); r.className = 'rang-rush'; r.append(...boutons); return r; };
  const zone = $('question-portee');
  if (vue.options) {
    const regle = (cle, valeur, haut, bas) => bouton(haut, bas, choix[cle] === valeur, () => { choix[cle] = valeur; redessiner(`[data-regle="${cle}-${valeur}"]`); });
    const marque = (b, cle, valeur) => { b.dataset.regle = `${cle}-${valeur}`; return b; };
    zone.replaceChildren(
      // Minimum masqué : ranger par écart dirait lequel est le plus loin du minimum.
      ...(progression.masquer ? [] : [rang(marque(regle('facile', false, '1, 2, 3', 'Dans l’ordre'), 'facile', false), marque(regle('facile', true, '+1', 'Faciles d’abord'), 'facile', true))]),
      rang(marque(regle('court', false, String(colis.length), 'Tous'), 'court', false), marque(regle('court', true, String(Math.min(RUSH_COURT, colis.length)), '5 au hasard'), 'court', true)),
    );
  } else {
    // Rien à choisir quand tout ce qui reste est déjà dans le chapitre ouvert.
    const ailleurs = pages.some((p) => p !== chapitre);
    const total = sansExpress(prefixe, bornes(progression.depot)).length;
    const voisin = (pas, fleche, mot, nom) => { const i = pages.indexOf(vue.page) + pas; const b = bouton(fleche, mot, null, () => { vue.page = pages[i]; redessiner(`[data-pas="${pas}"]:not(:disabled), .milieu-rush`); }, nom); b.dataset.pas = pas; b.disabled = !pages[i]; b.classList.add('fleche'); return b; };
    const seul = bouton(`${GROUPES[prefixe]} ${rangChapitre(choix.toutes ? vue.page : chapitre)}`, `${montres.length} colis`, !choix.toutes, () => {
      // Depuis « Toutes », toucher le chapitre montré le choisit.
      const voulu = choix.toutes ? vue.page : chapitre;
      choix.toutes = false;
      dessinerRush(prefixe, (choix.chapitre = voulu), choix, { page: voulu, options: false });
    });
    seul.classList.add('milieu-rush');
    const toutes = bouton('Toutes', `${total} colis`, choix.toutes, () => { choix.toutes = true; redessiner('.toutes-rush'); });
    toutes.classList.add('toutes-rush');
    zone.replaceChildren(...(ailleurs ? [rang(...(choix.toutes ? [voisin(-1, '‹', 'Avant', 'Tournée d’avant'), seul, toutes, voisin(1, '›', 'Après', 'Tournée suivante')] : [seul, toutes]))] : []));
  }

  const options = bouton(icone('tune'), 'Options', vue.options, () => { vue.options = !vue.options; redessiner('#question-options'); });
  options.id = 'question-options';
  $('question-options')?.remove();
  $('question-non').after(options);
  couper($('question-oui'), icone('play_arrow'), `Lancer · ${combien}`);
  $('question-oui').setAttribute('aria-label', `Lancer le rush, ${combien} colis`);
  $('question-oui').disabled = !combien;
}

// Une case de niveau est un colis : le numéro en étiquette, le tampon en vignette, les coups en trop au coin.
// « action » remplace le lancement du niveau (la fiche d'un colis livré, sur la page d'un chapitre).
function boutonNiveau(n, actuel, prefixe, action = null) {
  const { champ, niveau } = MODES[prefixe];
  const coups = progression[champ][n];
  const ouvert = ouvertA(n, champ);
  const note = coups === undefined ? null : tampon(coups, niveau(n).m);
  const b = document.createElement('button');
  b.type = 'button';
  b.disabled = !ouvert;
  b.className = `colis ${note ? note.id : ouvert ? 'a-livrer' : 'verrou'}`;
  const ecart = coupsEnTrop(coups, niveau(n).m, note);
  const mot = note ? note.nom : ouvert ? 'À livrer' : '';
  const marque = note ? `<span class="colis-marque">${tamponJour(note.id)}</span>` : ouvert ? '' : `<span class="cadenas">${icone('lock')}</span>`;
  // Minimum masqué : pas d'écart, le score du joueur au pied du colis.
  const bas = ecart && `<span class="bas${progression.masquer ? ' score' : ''}">${ecart}<small class="lu"> ${motCoups(ecart)}</small></span>`;
  b.innerHTML = `<span class="milieu"><b>${numeroAffiche(n)}</b></span>${marque}<span class="long lu">${mot}</span>${bas}`;
  b.setAttribute('aria-label', `Niveau ${numeroAffiche(n)}, ${note ? `livré, tampon ${note.nom}${ecart && `, ${ecart} ${motCoups(ecart)}`}` : ouvert ? 'à livrer' : 'verrouillé'}`);
  if (n === actuel && !note) b.setAttribute('aria-current', 'true');
  b.addEventListener('click', () => (action && note ? action(n) : void (location.hash = `${prefixe}/${n}`)));
  const li = document.createElement('li');
  li.append(b);
  return li;
}

// La fiche d'un colis livré : le même carton emballé que la fiche d'un jour, avec Rejouer et Solution.
let solutionNiveau = ''; // « jeu/22 » : le niveau dont on vient revoir la solution
// « utilisé » : les indices de l'essai du record. Rien si le record date d'avant qu'on les note.
function bonUsage(cle) {
  const u = progression.usages[cle];
  if (!u) return [];
  const [normal, special] = u;
  return [[normal || special ? pastillesGain({ normal, special }) : 'aucun', `utilisé<span class="lu">\u00a0: ${normal || special ? motsGain({ normal, special }) : 'aucun indice'}</span>`]];
}

async function ficheNiveau(n, prefixe, coups = progression[MODES[prefixe].champ][n]) {
  const plateau = MODES[prefixe].niveau(n);
  const note = tampon(coups, plateau.m);
  const bons = [[coups, coups > 1 ? 'tes coups' : 'ton coup'], ...(progression.masquer ? [] : [[plateau.m, 'minimum']]), ...bonUsage(`${prefixe}/${n}`)];
  const titre = `Niveau ${numeroAffiche(n)}`;
  await demander({ image: ICONES_MODES[prefixe], sujet: titre, note: note.nom, titre: `${titre}, ${note.nom}`, texte: '', non: 'Solution', ferme: solutionFermee(coups, plateau.m), oui: 'Rejouer', resume: { plateau, bons, emballe: note.id } });
  const choix = $('question').returnValue;
  if (choix !== 'oui' && choix !== 'non') return;
  if (choix === 'non' && solutionFermee(coups, plateau.m)) return direFermee();
  solutionNiveau = choix === 'non' ? `${prefixe}/${n}` : '';
  location.hash = `${prefixe}/${n}`;
}

// Des Réglages ou du « ? » d'un chapitre : le niveau 1 repart avec ses consignes.
function revoirTuto(cle) {
  revoir = cle;
  mode = cle;
  numero = 1;
  oublierPartie();
  location.hash = `${cle}/1`;
}

// Le « ? » d'un écran : ce que fait le mode, ses tampons, ses primes et le chemin vers le tutoriel.
const AIDES = {
  jeu: 'Fais sortir le colis express par le quai, en un minimum de coups.',
  pal: 'Comme les Tournées, avec des palettes en bois qui ne bougent jamais\u00a0: contourne\u2011les.',
  fra: 'La caisse cerclée de rouge ne bouge qu’une fois, et il faut la bouger pour gagner.',
  dou: 'Deux colis express, deux quais\u00a0: le premier sorti gagne.',
  chrono: 'Cinq colis d’affilée, contre la montre. Ni tampon ni indice\u00a0: seul le temps compte.',
  sans: 'Un parcours de colis de plus en plus durs, tous en Express. Trois vies\u00a0: la troisième perdue ramène au premier.',
};
const ligneAide = (id, nom, texte) => `<li class="${id}"><span class="marque" aria-hidden="true">${tamponJour(id)}</span><b>${nom}</b><span>${texte}</span></li>`;
async function ficheAideMode(cle) {
  const chapitres = Boolean(GROUPES[cle]);
  const nom = chapitres ? PLURIELS[cle] : cle === 'chrono' ? 'Le camion part' : 'Sans faute';
  const tuto = chapitres ? '' : '<p>Pas de tutoriel à revoir\u00a0: les règles sont ici.</p>';
  const aide = `<p class="mode">${AIDES[cle]}</p>`
    + (chapitres ? `<h3>Les tampons</h3><ul>${ligneAide('express', 'Express', 'au minimum de coups')}${ligneAide('standard', 'Standard', 'minimum + un quart (2 au moins)')}${ligneAide('differe', 'Différé', 'au-delà')}</ul>`
      + `<p>Un indice tous les ${EXPRESS_PAR_INDICE} Express d’un même chapitre.</p>` : '')
    + tuto;
  await demander({ image: chapitres ? ICONES_MODES[cle] : cle === 'chrono' ? 'timer' : 'local_fire_department', sujet: nom, titre: 'Comment ça marche', texte: '', aide, non: chapitres ? 'Revoir le tuto' : undefined, oui: 'Fermer' });
  if (chapitres && $('question').returnValue === 'non') revoirTuto(cle);
}

const PLURIELS = { jeu: 'Tournées', pal: 'Palettes', fra: 'Caisses fragiles', dou: 'Doubles livraisons' };

// Chapitre fermé : quoi finir, combien il reste, et le prochain niveau à livrer.
async function direSeriesFermees(quel, serie, p = progression) {
  const prefixe = PREFIXE_DE[onglet];
  const bloc = Math.floor((serie - 1) / SERIES_PALIER); // le nombre de chapitres à avoir finis
  const lot = lotVoulu(quel);
  const depots = lot === MIXTE ? [1, 2] : [lot];
  const avant = tournees(tousDe(onglet), p, MODES[prefixe].champ).filter((g) => depots.includes(g.depot) && g.rang <= bloc);
  const manquants = avant.filter((g) => g.livres < PAR_TOURNEE);
  if (!manquants.length) return;
  const reste = manquants.reduce((s, g) => s + PAR_TOURNEE - g.livres, 0);
  const d = manquants[0].depot;
  const rangs = manquants.filter((g) => g.depot === d).map((g) => g.rang);
  const quoi = rangs.length > 1 ? `les ${PLURIELS[prefixe]} ${rangs.slice(0, -1).join(', ')} et ${rangs.at(-1)}` : `la ${GROUPES[prefixe]} ${rangs[0]}`;
  const niveau = suivantDe(prefixe, d);
  const [de, a] = quel === 'chrono' ? [bloc * SERIES_PALIER + 1, (bloc + 1) * SERIES_PALIER] : [bloc * SERIES_PALIER * 5 + 1, (bloc + 1) * SERIES_PALIER * 5];
  if (await demander({
    image: 'lock', sujet: quel === 'chrono' ? 'Le camion' : 'Sans faute', note: quel === 'chrono' ? 'fermées' : 'fermés', titre: `${quel === 'chrono' ? 'Séries' : 'Colis'} ${de} à ${a}`,
    texte: `Finis d’abord ${quoi}${d > 1 ? ` du Dépôt ${d}` : ''}. Encore ${reste} colis, avec n’importe quel tampon.`,
    jauge: 1 - reste / (bloc * PAR_TOURNEE * depots.length), non: 'Fermer', oui: `Livrer le ${numeroAffiche(niveau)}`,
  })) {
    if (depotDe(niveau) !== depotChoisi()) await choisirDepot(depotDe(niveau));
    location.hash = `${prefixe}/${niveau}`;
  }
}

async function direChapitreFerme(prefixe, t, avant) {
  const taille = (g) => g.fin - g.debut + 1;
  const total = avant.reduce((s, g) => s + taille(g), 0);
  const reste = total - avant.reduce((s, g) => s + g.livres, 0);
  const rangs = avant.filter((g) => g.livres < taille(g)).map((g) => g.rang);
  const quoi = rangs.length > 1 ? `les ${PLURIELS[prefixe]} ${rangs.slice(0, -1).join(', ')} et ${rangs.at(-1)}` : `la ${GROUPES[prefixe]} ${rangs[0]}`;
  const niveau = suivantDe(prefixe, t.depot);
  if (await demander({
    image: 'lock', sujet: `${GROUPES[prefixe]} ${t.rang}`, note: 'fermée', titre: `Finis d’abord ${quoi}`, texte: `Encore ${reste} colis, avec n’importe quel tampon.`,
    jauge: (total - reste) / total, non: 'Fermer', oui: `Livrer le ${numeroAffiche(niveau)}`,
  })) location.hash = `${prefixe}/${niveau}`;
}

// Chapitre affiché par la liste ouverte ; 0 : celui en cours.
let chapitre = 0;

// Page d'un mode à niveaux, la même pour les quatre : la fiche à étiquette de l'accueil, puis les vingt cases d'un chapitre.
// Les boutons de dépôt, au-dessus des chapitres ; sur un écran court, un seul, à côté d'eux, qui passe au dépôt suivant.
// Les dépôts en intercalaires sur la fiche du chapitre : la barre du bas ne garde que les chapitres.
function montrerDepots(prefixe, d, redessiner) {
  montrerIntercalaires(`depots-${prefixe}`, Array.from({ length: nbDepots() }, (_, i) => nomDepot(i + 1, nbDepots())), d - 1, (i) => !depotAccessible(i + 1), async (i) => {
    if (!await choisirDepot(i + 1)) return false;
    chapitre = 0;
    redessiner();
    return true;
  }, (i) => i === 1 && estNouveau(DEPOT_2.id));
}

function afficherGroupes(liste, prefixe) {
  const { champ, niveau, total } = MODES[prefixe];
  const tous = Array.from({ length: total() }, (_, i) => niveau(i + 1));
  // Un chapitre demandé (retour d'une partie au hasard) peut être d'un autre dépôt que celui choisi.
  const d = chapitre ? Math.ceil(chapitre / TOURNEES_DEPOT) : depotChoisi();
  const actuel = suivantDe(prefixe, d);
  const groupes = tournees(tous, progression, champ).filter((t) => t.depot === d);
  const vu = chapitre || Math.ceil(actuel / PAR_TOURNEE);
  const taille = (t) => t.fin - t.debut + 1;
  const parfait = (t) => t.express === taille(t);
  // Fermé : aucun de ses niveaux n'est ouvert. Un niveau livré le reste, même après un trou.
  const ferme = (t) => !Array.from({ length: taille(t) }, (_, i) => t.debut + i).some((n) => ouvertA(n, champ));
  // Une page par chapitre du dépôt ; on en change par la barre du bas ou d'un glissement, qui passe les fermés.
  const voir = (numeroVoulu, sens = 0) => {
    let cible = groupes.find((g) => g.numero === numeroVoulu);
    while (cible && ferme(cible)) cible = sens ? groupes.find((g) => g.numero === cible.numero + sens) : null;
    if (!cible) return;
    chapitre = cible.numero;
    afficherGroupes(liste, prefixe);
    $('chapitres').querySelector('[aria-pressed="true"]').focus();
  };
  $('chapitres').replaceChildren(...groupes.map((t) => {
    const b = document.createElement('button');
    b.type = 'button';
    const clos = ferme(t);
    couper(b, t.rang, clos ? icone('lock') : `<i class="rempli" style="--part:${t.livres / taille(t)}" aria-hidden="true"></i>`);
    b.setAttribute('aria-label', `${GROUPES[prefixe]} ${t.rang}${clos ? ', fermée' : parfait(t) ? ', parfaite' : `, ${t.livres} sur ${taille(t)}`}`);
    b.classList.toggle('clos', clos);
    b.setAttribute('aria-pressed', String(t.numero === vu));
    b.classList.toggle('parfait', parfait(t));
    b.addEventListener('click', () => (clos ? direChapitreFerme(prefixe, t, groupes.filter((g) => g.numero < t.numero)) : voir(t.numero)));
    return b;
  }));
  const t = groupes.find((g) => g.numero === vu);
  const nom = `${GROUPES[prefixe]} ${t.rang}`;
  const dans = Array.from({ length: taille(t) }, (_, i) => t.debut + i);
  const fini = t.livres === taille(t);
  // Le ticket propose le niveau en cours ; sur un autre chapitre, son premier colis ouvert à livrer.
  const libre = (n) => ouvertA(n, champ) && progression[champ][n] === undefined;
  const vise = dans.includes(actuel) && libre(actuel) ? actuel : dans.find(libre) ?? actuel;
  const tete = ticketChapitre(prefixe, t, fini, vise);

  const bande = document.createElement('div');
  bande.className = 'bande-chapitre';
  bande.innerHTML = `<h2><small>${GROUPES[prefixe]}</small> <b>${t.rang}</b></h2><p><small>Livrés</small> <i>${t.livres} / ${taille(t)}</i></p>`;
  const aRefaire = dans.filter((n) => progression[champ][n] > niveau(n).m);
  const rush = (sous, ferme) => `${icone(ferme ? 'lock' : 'stars')}<span><small>Mode Rush</small> <b>${sous}</b></span>`;
  const ajouter = (classe, contenu, action) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = classe;
    b.innerHTML = contenu;
    b.addEventListener('click', action);
    bande.append(b);
    return b;
  };
  // Tant que le rush est fermé, un colis se refait depuis sa fiche, et le bouton en pointillés dit ce qui vient.
  if (aRefaire.length && !rushAccessible()) ajouter('ameliorer clos', rush(`s’ouvre à ${RUSH_MANQUES}`, true), () => direRushFerme(prefixe));
  else if (aRefaire.length) {
    ajouter('ameliorer', rush(`${aRefaire.length} à améliorer`, false), async () => {
      const choix = { toutes: false, filtre: '', facile: false, court: false };
      const reponse = demander({ image: 'stars', sujet: nom, titre: 'À améliorer', non: 'Fermer', oui: 'Lancer le rush', rush: true, texte: '', aide: '<ul class="rush-bons"></ul>' });
      dessinerRush(prefixe, t.numero, choix);
      if (await reponse) lancerRush(prefixe, t.numero, choix);
    });
  } else bande.insertAdjacentHTML('beforeend', `<p class="rien">${rush('rien à refaire', false)}</p>`);
  const aide = ajouter('aide-chapitre', '?', () => ficheAideMode(prefixe));
  aide.setAttribute('aria-label', `Comment marche ${nom}`);

  if (matchMedia('(max-height: 600px)').matches) {
    for (const e of bande.querySelectorAll('p:not(.rien)')) e.remove();
    tete.querySelector('.corps').replaceChildren(bande);
  }
  const fiche = document.createElement('div');
  fiche.className = 'fiche groupe-niveaux';
  const grille = document.createElement('ol');
  grille.className = 'niveaux';
  grille.append(...dans.map((n) => boutonNiveau(n, actuel, prefixe, (m) => ficheNiveau(m, prefixe))));
  if (REGLES[prefixe]) fiche.append(Object.assign(document.createElement('p'), { className: 'regle', textContent: REGLES[prefixe] }));
  fiche.append(grille);
  fiche.insertAdjacentHTML('beforeend', legendeChapitre(t, fini, dans.map((n) => grille.children[n - t.debut].firstElementChild)));
  const primes = primesChapitre(prefixe, t, dans);
  let depart = null;
  for (const f of [tete, bande, fiche]) {
    f.addEventListener('pointerdown', (e) => { depart = [e.clientX, e.clientY]; });
    f.addEventListener('pointerup', (e) => {
      const [dx, dy] = depart ? [e.clientX - depart[0], e.clientY - depart[1]] : [0, 0];
      depart = null;
      if (Math.abs(dx) > 60 && Math.abs(dx) > 2 * Math.abs(dy)) voir(vu + sensGlisse(dx), sensGlisse(dx));
    });
  }
  const dossier = document.createElement('div');
  dossier.className = 'dossier';
  dossier.id = `dossier-${prefixe}`;
  dossier.innerHTML = `<div class="depots" id="depots-${prefixe}" role="group" aria-label="Dépôt"></div>`;
  dossier.append(tete);
  $(liste).replaceChildren(dossier, ...(tete.contains(bande) ? [] : [bande]), fiche, primes);
  montrerDepots(prefixe, d, () => afficherGroupes(liste, prefixe));
}

// La fiche du haut, sur le modèle du colis du jour : le numéro et « Livrer » au talon, les trois seuils à côté.
// Chapitre fini : la coche, « Livrée » ou « Parfaite », et le compte de chaque tampon.
function ticketChapitre(prefixe, t, fini, vise) {
  const tete = document.createElement('div');
  tete.className = 'fiche carte large tete-liste';
  const parfait = t.express === t.fin - t.debut + 1;
  const haut = fini ? `${prefixe === 'jeu' ? 'Tourn.' : GROUPES[prefixe].split(' ')[0].slice(0, 5) + '.'}<b>${t.rang}</b>` : `Niv.<b>${numeroAffiche(vise)}</b>`;
  tete.innerHTML = `<div class="talon"><span class="etiquette">${haut}</span>${fini ? `<span class="fini">${icone('check')}${parfait ? 'Parfaite' : 'Livrée'}</span>` : ''}</div><div class="corps"></div>`;
  const corps = tete.querySelector('.corps');
  if (!fini) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'principal';
    b.innerHTML = `${icone('play_arrow')}<span class="lu">Livrer le ${numeroAffiche(vise)}</span>`;
    b.addEventListener('click', () => { location.hash = `${prefixe}/${vise}`; });
    tete.querySelector('.talon').append(b);
  }
  const min = MODES[prefixe].niveau(vise).m;
  // Minimum masqué : les seuils le diraient.
  if (!fini && progression.masquer) {
    corps.innerHTML = `<p class="mystere">${icone('lock')}<b>Minimum masqué</b></p>`;
    return tete;
  }
  corps.innerHTML = `<p class="entete"><b>${fini ? 'Bilan' : `Minimum ${min}`}</b></p><ol class="bons tampons" aria-label="${fini ? 'Les tampons du chapitre' : 'Tampons possibles'}"></ol>`;
  const cases = bordereau(0, min, false).map((c) => {
    const li = bon(c.nom, fini ? `${t[c.id]} colis` : c.texte);
    li.className = c.id;
    li.firstElementChild.insertAdjacentHTML('afterbegin', tamponJour(c.id));
    return li;
  });
  corps.querySelector('ol').append(...cases);
  return tete;
}

// La légende du mois, pour un chapitre : sur un chapitre fini, le ticket a déjà les comptes.
function legendeChapitre(t, fini, cases) {
  const combien = (classe) => cases.filter((b) => b.classList.contains(classe)).length;
  const lignes = [['express', 'Express', tamponJour('express')], ['standard', 'Standard', tamponJour('standard')], ['differe', 'Différé', tamponJour('differe')],
    ['a-livrer', 'À livrer', icone('inventory_2')], ['verrou', 'Fermé', icone('lock')]];
  return `<ul class="legende-mois legende-chapitre" aria-label="Le chapitre en tampons">${lignes.map(([id, nom, dessin]) => `<li class="${id}"><span class="haut">${dessin}${fini ? '' : `<b>${combien(id)}</b>`}</span> <span class="lib">${nom}</span></li>`).join('')}</ul>`
    + (progression.masquer ? '' : '<p class="legende-plus"><i>+n</i> coups en plus</p>');
}

// Les primes du chapitre se comportent comme celles du mois : « ? » tant que le palier n'a jamais été gagné nulle part,
// les mystères levés dans l'ordre, l'avancée sur les pointillés et une fiche au toucher.
const expressSeuls = (prefixe, dans) => dans.filter((n) => progression[MODES[prefixe].champ][n] <= MODES[prefixe].niveau(n).m && !progression.aidees.includes(`${prefixe}/${n}`)).length;
// Le mieux fait à ce jour, tous modes et dépôts : un palier gagné une fois reste visible.
function mieuxFait() {
  let express = 0;
  let fini = false;
  for (const prefixe of Object.keys(GROUPES)) {
    const { champ, niveau, total } = MODES[prefixe];
    for (const t of tournees(Array.from({ length: total() }, (_, i) => niveau(i + 1)), progression, champ)) {
      const dans = Array.from({ length: t.fin - t.debut + 1 }, (_, i) => t.debut + i);
      express = Math.max(express, expressSeuls(prefixe, dans));
      fini ||= t.livres === dans.length;
    }
  }
  return { express, fini };
}
function primesChapitre(prefixe, t, dans) {
  const seuls = expressSeuls(prefixe, dans);
  const record = mieuxFait();
  const paliers = Array.from({ length: Math.floor(dans.length / EXPRESS_PAR_INDICE) }, (_, i) => (i + 1) * EXPRESS_PAR_INDICE);
  const bons = paliers.map((k) => ({ sujet: `Prime des ${k} Express`, titre: '1 indice', haut: `${icone('lightbulb')}1`, bas: `${k} Exp`, fait: seuls, but: k,
    gagnee: seuls >= k, connue: record.express >= k, reste: `${k - seuls} Express`, nom: `la prime des ${k} Express` }));
  bons.push({ sujet: 'Chapitre fini', titre: `${SPECIAUX_PAR_CHAPITRE} indices spéciaux`, haut: `${icone('diamond')}${SPECIAUX_PAR_CHAPITRE}`, bas: `${dans.length} livrés`,
    fait: t.livres, but: dans.length, gagnee: t.livres === dans.length, connue: record.fini, reste: `${dans.length - t.livres} colis`, nom: 'la prime du chapitre fini' });
  const fiche = document.createElement('div');
  fiche.className = 'fiche primes primes-chapitre';
  fiche.innerHTML = `<p class="entete">${icone('inventory_2')}<b>Primes\u00a0: ${GROUPES[prefixe]} ${t.rang}</b></p><ol class="primes-cases cinq"></ol>`;
  // L'avancée se voit sur le prochain palier d'Express, et sur le chapitre entier.
  const prochain = bons.findIndex((x, i) => !x.gagnee && i < paliers.length);
  fiche.querySelector('ol').append(...bons.map((x, i) => {
    const li = document.createElement('li');
    const enCours = !x.gagnee && (i === prochain || i === paliers.length);
    li.className = x.gagnee ? 'gagnee' : enCours ? 'prochaine' : '';
    if (enCours) li.style.setProperty('--part', i === paliers.length ? x.fait / x.but : (x.fait - (x.but - EXPRESS_PAR_INDICE)) / EXPRESS_PAR_INDICE);
    const ouverte = x.gagnee || x.connue;
    li.innerHTML = `<button type="button"><span class="haut">${ouverte ? x.haut : '?'}</span><span class="bas">${x.gagnee ? 'Gagné' : x.bas}</span></button>`;
    li.firstChild.setAttribute('aria-label', `${ouverte ? `${x.sujet}\u00a0: ${x.titre}` : `Surprise, ${x.bas}`}${x.gagnee ? ', gagné' : ''}`);
    li.firstChild.addEventListener('click', () => demander(fichePrime(ficheBonChapitre(bons, i, paliers.length))));
    return li;
  }));
  return fiche;
}
function ficheBonChapitre(bons, i, dernier) {
  const x = bons[i];
  if (x.gagnee) return { sujet: x.sujet, note: 'Gagnée', titre: x.titre, texte: i === dernier ? 'Ils sont dans ta réserve.' : 'Il est dans ta réserve.', part: 1 };
  if (!x.connue) {
    const secret = { sujet: 'Prime', note: '?', titre: 'Encore un peu de patience' };
    const premier = bons.findIndex((y, j) => j < dernier && !y.gagnee && !y.connue);
    if (i < dernier && i !== premier) return { ...secret, texte: `Elle attend son tour\u00a0: découvre d’abord ${bons[premier].nom}.` };
    return { ...secret, texte: `Encore ${x.reste} dans ce chapitre pour découvrir ce qu’elle cache.` };
  }
  return { sujet: x.sujet, note: `${x.fait} / ${x.but}`, titre: x.titre, texte: `Encore ${x.reste} dans ce chapitre.`, part: x.fait / x.but };
}

// Tutoriel pas à pas du niveau 1, et consigne d'un mode au premier passage.
// Dit dans chaque tutoriel : sortir le colis n'oblige pas à le faire glisser jusqu'au bout.
const GESTE_SORTIE = 'Chemin libre\u00a0? Touche deux fois le colis\u00a0: il file au quai.';
const GESTE_CAISSE = 'Un seul côté libre\u00a0? Touche-la deux fois\u00a0: elle file au bout.';
const GESTE_TOUS = `${GESTE_SORTIE} Une caisse file au bout si un seul côté est libre.`;
const REGLES = { pal: 'Les palettes en bois ne bougent pas\u00a0: contourne\u2011les.', fra: 'La caisse cerclée de rouge ne bouge qu’une fois.', dou: 'Deux colis, deux quais\u00a0: le premier sorti part.' };
const TEXTES = {
  ...REGLES,
  jour: `Un colis par jour, quatre essais, pas de rattrapage. Reviens chaque jour\u00a0: une surprise t’attend. ${GESTE_TOUS}`,
  chrono: `Cinq colis d’affilée, contre la montre. ${GESTE_TOUS}`,
};
// Le mode dont on a demandé à revoir le tutoriel depuis les Réglages.
let revoir = '';
const cleTuto = (m) => (m === 'jeu' ? 'tuto' : `tuto-${m}`);

const enTuto = () => Boolean(GROUPES[mode]) && numero === 1 && !estResolu(pieces)
  && (revoir === mode || (progression[MODES[mode].champ][1] === undefined && !progression.vus.includes(cleTuto(mode))));

function marquerVu(cle) {
  if (cle.startsWith('tuto')) revoir = '';
  if (progression.vus.includes(cle)) return;
  progression = { ...progression, vus: [...progression.vus, cle] };
  sauver();
}

// Pendant le tutoriel, seul le coup montré est permis.
function deltasPermis(i) {
  const coups = enTuto() ? [indice(pieces)].filter(Boolean) : coupsPossibles(pieces);
  return coups.filter((c) => c.piece === i).map((c) => c.delta);
}

// La fiche sous le plateau : tutoriel, premier passage, indice ou solution. Les deux derniers n'ont pas de bouton, un coup les chasse.
function afficherGuide(titre, texte, bouton = '', cle = '', { image = 'school', lu = '' } = {}) {
  $('guide').hidden = false;
  $('guide-icone').innerHTML = icone(image);
  $('guide-titre').textContent = titre;
  $('guide-lu').textContent = lu;
  $('guide-texte').textContent = texte;
  $('guide-bouton').hidden = !bouton;
  $('guide-bouton').textContent = bouton === 'Passer le tuto' ? 'Passer' : bouton; // l'étiquette n'a qu'une ligne
  $('guide-bouton').setAttribute('aria-label', bouton);
  $('guide-bouton').dataset.cle = cle;
  ajusterTalon();
}

let conseil = null; // l'indice affiché, jusqu'au prochain coup

function montrerGuide() {
  for (const e of document.querySelectorAll('#plateau .tuto')) e.remove();
  for (const b of boutons) b.classList.remove('montree');
  const tuto = enTuto();
  $('plateau').classList.toggle('guide-actif', tuto);
  $('indice').disabled = false;
  // Partie finie : la fiche s'efface sans rendre sa place, sinon le plateau sauterait sous le colis qui sort.
  $('guide').classList.toggle('finie', estResolu(pieces) || perdu());
  if (estResolu(pieces) || perdu()) return;
  $('guide').hidden = true;
  ajusterTalon();
  if (!tuto) {
    if (conseil) afficherGuide(conseil.titre, conseil.texte, '', '', conseil);
    else if (TEXTES[mode] && !progression.vus.includes(mode)) afficherGuide('Nouveau', TEXTES[mode], 'Compris', mode);
    return;
  }
  const i = indice(pieces, progression.gaucher);
  if (!i) return;
  $('annuler').disabled = true;
  $('indice').disabled = true;
  boutons[i.piece].classList.add('montree');
  const ombre = document.createElement('span');
  ombre.className = `tuto fantome${i.cible.vertical ? ' verticale' : ''}`;
  ombre.setAttribute('aria-hidden', 'true');
  for (const [nom, v] of [['--x', i.cible.x], ['--y', i.cible.y], ['--l', i.cible.long]]) ombre.style.setProperty(nom, v);
  $('plateau').append(ombre);
  // La règle parle de la caisse rouge, le geste d'une autre : « cette caisse » ferait bouger la mauvaise.
  const autre = mode === 'fra' && historique.length === 0 && !pieces[i.piece].fragile;
  const geste = estExpress(pieces[i.piece]) ? `Amène le colis à son quai. ${GESTE_SORTIE}` : `${autre ? 'Glisse d’abord la caisse claire' : 'Glisse cette caisse'} jusqu’aux pointillés.${filer(pieces, i.piece) === i.delta ? ` ${GESTE_CAISSE}` : ''}`;
  const regle = historique.length !== 0 || !TEXTES[mode] ? '' : autre ? `${TEXTES[mode].slice(0, -1)}\u00a0: garde-la pour plus tard. ` : `${TEXTES[mode]} `;
  afficherGuide(`Étape ${historique.length + 1} sur ${actuel().m}`, regle + geste, 'Passer le tuto', cleTuto(mode));
}

// La solution donne le minimum et les coups : elle ne s'ouvre qu'avec l'Express du colis, sinon on le prendrait sans mérite.
// Le mode test, lui, ouvre tout.
const solutionFermee = (coups, min) => !modeTest && !(coups <= min);
const fermeeIci = () => solutionFermee(progression[MODES[mode].champ]?.[numero], actuel().m);

// « passe » : un jour qui ne se rejoue plus, son Express n'est plus à prendre.
const direFermee = (passe = false) => demander({ image: 'lock', sujet: 'Solution', titre: 'Solution fermée', texte: passe ? 'Elle s’ouvre avec l’Express, et ce jour ne se rejoue plus.' : 'Elle s’ouvre avec l’Express de ce colis.', oui: 'Compris' });

const voirSolution = () => (fermeeIci() ? direFermee(mode === 'jour' && !jourOuvert(numero, dateParis(new Date()))) : revoirSolution());

function boutonSolution(b) {
  const ferme = fermeeIci();
  couper(b, icone(ferme ? 'lock' : 'visibility'), 'Solution');
  b.classList.toggle('ferme', ferme);
  if (ferme) b.setAttribute('aria-label', 'Solution, fermée');
  else b.removeAttribute('aria-label');
}

// La porte se referme d'abord sur le colis : la fiche ne doit pas couvrir sa sortie.
async function direFinSolution(la) {
  const encore = () => relecture === la && la.rang === la.coups.length && !$('ecran-jeu').hidden;
  if (!encore() || $('question').open) return;
  await demander({ image: 'visibility', sujet: 'Solution', note: enCoups(la.coups.length), titre: 'Colis sorti\u00a0!', texte: '', non: 'Revoir la solution', oui: 'Quitter' });
  const choix = $('question').returnValue;
  if (!encore()) return;
  if (choix === 'oui') $('retour').click(); // d'où l'on vient, comme la flèche
  else if (choix === 'non') { montrerEtape(0); if (!sansMouvement()) lireRelecture(); }
}

// Relecture de la solution au minimum : elle ne touche ni à la partie ni aux scores.
let relecture = null; // { etats, coups, rang, minuteur }

const suiteVictoire = () => $('suivant');

function revoirSolution() {
  const depart = lireNiveau(actuel().g);
  const coups = resoudre(depart);
  const etats = coups.reduce((liste, coup) => [...liste, jouer(liste.at(-1), coup)], [depart]);
  relecture = { etats, coups, rang: 0, minuteur: 0 };
  for (const id of ['victoire', 'choix-victoire', 'defaite', 'choix-defaite', 'fiche-score', 'actions']) $(id).hidden = true;
  document.querySelector('.saute').hidden = true;
  $('fiche-relecture').hidden = $('relecture').hidden = false;
  // La même suite que l'accusé de livraison : niveau suivant ou tirage. Le colis du jour n'en a pas.
  const suite = suiteVictoire();
  $('relecture-suite').innerHTML = suite.innerHTML;
  $('relecture-suite').classList.add('coupon');
  // À quatre sur une ligne (écran court), « Niveau suivant » serait coupé.
  const nom = $('relecture-suite').querySelector('.n');
  if (nom?.textContent === 'Niveau suivant') nom.innerHTML = '<span class="long">Niveau suivant</span><span class="court">Prochain</span>';
  $('relecture-suite').setAttribute('aria-label', suite.getAttribute('aria-label') ?? suite.textContent);
  $('relecture-suite').hidden = mode === 'jour' || suite.hidden || suite.disabled;
  montrerSorties();
  montrerEtape(0);
  // Animations réduites : rien ne bouge tant qu'on ne le demande pas.
  if (sansMouvement()) pauseRelecture();
  else lireRelecture();
}

function montrerEtape(rang) {
  const { etats, coups } = relecture;
  relecture.rang = rang;
  clearTimeout(relecture.fin);
  if (rang === coups.length) { const la = relecture; la.fin = setTimeout(() => direFinSolution(la), 900); }
  effacerIndice();
  etats[rang].forEach((p, i) => {
    if (p.fixe) return;
    const b = boutons[i];
    const reste = placer(b, p);
    b.classList.toggle('usee', Boolean(p.use));
    if (estExpress(p)) faireSortir(b, p, Boolean(p.parti) || (rang === coups.length && estResolu(etats[rang])), reste);
  });
  if (rang > 0) {
    boutons[coups[rang - 1].piece].classList.add('indice');
  }
  // Une fiche dès le départ : apparue au premier coup, elle ferait sauter le plateau.
  const coup = rang > 0 && direCoup(etats[rang - 1], coups[rang - 1], progression.gaucher);
  $('guide').classList.remove('finie');
  afficherGuide('Solution', coup ? coup.texte : 'Position de départ.', '', '', { image: 'visibility', lu: coup ? `${coup.nom}\u00a0: ` : '' });
  tracer('zones-relecture', pisteSolution(rang, coups.length, progression[MODES[mode].champ]?.[numero]));
  chiffrer('relecture-rang', rang);
  $('relecture-total').textContent = `sur ${coups.length}`;
  $('piece-precedente').disabled = rang === 0;
  $('piece-suivante').disabled = rang === coups.length;
}

function lireRelecture() {
  if (relecture.rang === relecture.coups.length) montrerEtape(0);
  couper($('relecture-lecture'), icone('pause'), 'Pause');
  relecture.minuteur = setInterval(() => {
    montrerEtape(relecture.rang + 1);
    if (relecture.rang === relecture.coups.length) pauseRelecture();
  }, 900);
}

function pauseRelecture() {
  clearInterval(relecture.minuteur);
  relecture.minuteur = 0;
  const aLaFin = relecture.rang === relecture.coups.length;
  couper($('relecture-lecture'), icone(aLaFin ? 'refresh' : 'play_arrow'), aLaFin ? 'Rejouer' : 'Lecture');
}

function pasRelecture(pas) {
  pauseRelecture();
  montrerEtape(relecture.rang + pas);
  pauseRelecture();
}

function arreterRelecture() {
  if (!relecture) return;
  clearInterval(relecture.minuteur);
  clearTimeout(relecture.fin);
  relecture = null;
  effacerIndice();
  $('fiche-relecture').hidden = $('relecture').hidden = $('guide').hidden = true;
  montrerSorties();
}

// « Enchaîner seul » : la suite part après trois secondes, sauf si le joueur touche l'écran ou s'en va. Une fiche
// la suspend ; fermée, elle reprend (« Continuer » passe tout de suite).
let enchainement = null;
function arreterEnchainement() {
  clearTimeout(enchainement);
  enchainement = null;
  suiteVictoire().classList.remove('attend', 'repris');
}
// « reprise » : après une fiche, la sortie du colis a déjà été vue. 0 : tout de suite.
function enchainer(reprise) {
  arreterEnchainement();
  const b = suiteVictoire();
  if (!progression.enchainer || b.hidden || b.disabled) return;
  if (!enRush && !['tirage', 'niveau'].includes(suiteFin()?.quoi)) return; // le bout du dépôt : à lui de choisir
  if (enRush && progression[MODES[mode].champ][numero] > actuel().m) return; // sans Express, réessayer ou passer se choisit
  if (reprise === 0) { b.click(); return; }
  const depart = location.hash;
  b.classList.add('attend');
  b.classList.toggle('repris', Boolean(reprise));
  enchainement = setTimeout(() => {
    const libre = enchainement && location.hash === depart && !$('question').open && !relecture && $('rideau').hidden && document.visibilityState === 'visible';
    arreterEnchainement();
    if (libre) b.click();
  }, reprise ?? patience(dureeSortie() + 800 + 3000)); // la sortie et le tampon d'abord
}

function commencer(n) {
  arreterEnchainement();
  arreterRelecture();
  $('ecran-jeu').classList.remove('revue');
  numero = n;
  pieces = lireNiveau(actuel().g);
  historique = [];
  aide = false;
  special = false;
  usage = [0, 0];
  gagne = 0;
  chapitreIndice = null;
  let gardee = null;
  try {
    if (mode !== 'course') gardee = reprendre(localStorage.getItem(clePartie()), `${mode}/${n}`, actuel().g);
  } catch { /* stockage refusé : on repart du début */ }
  if (gardee) ({ pieces, historique, aide, paye, special, payeSpecial, usage } = gardee);
  essaiCompte = Boolean(gardee?.compte);
  montrerEssais();
  dernierGeste = performance.now();
  effacerIndice();
  for (const b of boutons) b.remove();
  const caisse = actif(progression, 'caisse', acquis()).id;
  const colisExpress = actif(progression, 'colis', acquis());
  const choix = variantes(pieces, actuel().g, caisse);
  boutons = pieces.map((p, i) => {
    if (p.fixe) {
      const mur = document.createElement('span');
      mur.className = 'palette';
      mur.setAttribute('role', 'img');
      mur.setAttribute('aria-label', `Palette fixe, ligne ${p.y + 1}, colonne ${colonneVue(p)}`);
      mur.style.setProperty('--x', p.x);
      mur.style.setProperty('--y', p.y);
      $('plateau').append(mur);
      return mur;
    }
    const b = document.createElement('button');
    b.type = 'button';
    const express = estExpress(p);
    b.className = `piece${p.vertical ? ' verticale' : ''} ${express ? `express colis-${colisExpress.id}` : `caisse-${caisse}`}`;
    b.style.setProperty('--l', p.long);
    if (p.fragile) b.classList.add('unique');
    b.innerHTML = express ? (p.id === '2' ? dessinSecond : dessinExpress)(colisExpress.id) : dessinCaisse(caisse, p.long, choix[i], p.vertical);
    brancher(b, i);
    $('plateau').append(b);
    return b;
  });
  for (const c of document.querySelectorAll('.curseur')) c.innerHTML = dessinExpress(colisExpress.id);
  const rangees = pieces[1]?.id === '2' ? RANGEES_DOUBLE : [RANGEE_SORTIE];
  for (const [q, quai] of document.querySelectorAll('#plateau .quai').entries()) {
    quai.hidden = q >= rangees.length;
    quai.style.setProperty('--y', rangees[q] ?? 0);
  }
  montrerBandeau();
  dessiner();
  surveillerBlocage();
}

// Une case par niveau de la tournée : livrée, en cours ou à faire.
// La date sur l'étiquette du colis du jour : jour, quantième et, si la place le permet, mois.
function etiquetteJour(date, avecMois = false) {
  const mot = (options) => new Date(`${date}T12:00:00Z`).toLocaleDateString('fr-FR', { ...options, timeZone: 'UTC' });
  return `<small>${mot({ weekday: 'short' })}</small><b>${Number(date.slice(8))}</b>${avecMois ? `<small>${mot({ month: 'short' })}</small>` : ''}`;
}

function casesTournee(tournee, n, champ = 'meilleurs') {
  const lot = { meilleurs: niveaux, palettes, fragiles, doubles }[champ];
  return Array.from({ length: tournee.fin - tournee.debut + 1 }, (_, i) => {
    const c = document.createElement('i');
    const niveau = tournee.debut + i;
    const coups = progression[champ][niveau];
    c.className = coups ? `livre ${tampon(coups, lot[niveau - 1].m).id}` : niveau === n ? 'suivant' : '';
    return c;
  });
}

// Le chiffre de l'étiquette : sa longueur choisit sa taille, un temps ne tiendrait pas en grand.
function chiffrer(id, texte) {
  $(id).textContent = texte;
  $(id).dataset.signes = Math.min(6, String(texte).length);
}

// La piste du bandeau : ses zones, le colis posé dessus et la note dessous.
function tracer(id, { zones, x }, note = '') {
  const tampons = zones.length === 3 && ['express', 'standard', 'differe'].every((t, i) => zones[i].id === t);
  $(id).classList.toggle('tampons-piste', tampons);
  $(id).classList.toggle('piste-express', zones[0].nom === 'Express'); // le Sans faute n'a que deux zones
  $(id).replaceChildren(...zones.map((z) => {
    const li = document.createElement('li');
    const nom = document.createElement('b');
    nom.textContent = z.nom;
    // Les trois tampons seulement : « Ton record » ou « ici » empruntent l'id « express » sans être un tampon.
    if (tampons) nom.insertAdjacentHTML('afterbegin', tamponJour(z.id));
    li.append(nom);
    if (z.id === 'manque') li.insertAdjacentHTML('beforeend', CROIX);
    if (z.texte) { const seuil = document.createElement('span'); seuil.textContent = z.texte; li.append(' ', seuil); }
    li.className = `${z.id}${z.perdu ? ' perdu' : ''}`;
    li.style.setProperty('--part', z.part);
    if (z.vise) li.setAttribute('aria-current', 'true');
    return li;
  }));
  const rail = $(id).parentElement;
  rail.style.setProperty('--x', `${x * 100}%`);
  const ligne = rail.querySelector('.note-course');
  ligne.replaceChildren(...[note].flat());
  ligne.hidden = !note.length;
}

// Le bandeau du plateau. Minimum masqué : la piste mène au record, sinon la zone Express perdue le donnerait.
function montrerBandeau() {
  chiffrer('coups', joues());
  $('mot-coups').textContent = joues() > 1 ? 'coups' : 'coup';
  const champ = MODES[mode].champ;
  const min = actuel().m;
  if (mode === 'course') return; // sa piste ne change qu'au colis suivant
  $('bordereau').setAttribute('aria-label', mode === 'sans' ? 'Sans faute' : progression.masquer ? 'Record' : 'Tampons possibles');
  if (mode === 'sans') {
    const { n, vies } = parcours[cleSans()] ?? neuf();
    const rang = document.createElement('span');
    rang.textContent = `Colis ${Math.min(n + 1, 100)} sur 100`;
    const flammes = document.createElement('span');
    flammes.setAttribute('role', 'img');
    flammes.setAttribute('aria-label', `${vies} vie${vies > 1 ? 's' : ''} sur ${VIES}`);
    flammes.innerHTML = icone('local_fire_department').repeat(VIES);
    [...flammes.children].forEach((f, i) => f.classList.toggle('eteinte', i >= vies));
    tracer('bordereau', pisteSans(joues(), min, progression.masquer), [rang, flammes]);
    return;
  }
  const record = champ ? progression[champ]?.[numero] : undefined;
  const trace = progression.masquer ? pisteRecord(joues(), record) : piste(joues(), min, aide);
  tracer('bordereau', trace, record && !progression.masquer ? `Ton record\u00a0: ${record}` : '');
}

// Le talon cède sa hauteur à la fiche du sol. Trop bas pour un code-barres, il part tout entier : une bande blanche ne dirait rien.
function ajusterTalon() {
  $('entrepot').classList.remove('sans-talon');
  $('entrepot').classList.toggle('sans-talon', $('souche').clientHeight < 36);
}

function groupeDe(n) {
  const { champ, niveau, total } = MODES[mode];
  const tous = Array.from({ length: total() }, (_, i) => niveau(i + 1));
  return tournees(tous, progression, champ)[Math.ceil(n / PAR_TOURNEE) - 1];
}

// Place la pièce ; le temps du trajet suit la distance qui reste à parcourir. Rend cette distance, en pixels.
// La colonne annoncée au lecteur d’écran est celle qu’on voit, comptée depuis la gauche.
const colonneVue = (p) => (progression.gaucher ? 7 - p.x - (p.vertical ? 1 : p.long ?? 1) : p.x + 1);
// En mode gaucher les onglets sont rangés de droite à gauche : le glissement les suit.
const sensGlisse = (dx) => -Math.sign(dx) * (progression.gaucher ? -1 : 1);

function placer(b, p) {
  // À l'ouverture, ne rien mesurer : le plateau n'a pas encore sa taille finale, les caisses glisseraient jusqu'à leur place.
  if (!b.style.getPropertyValue('--x')) {
    b.style.setProperty('--x', p.x);
    b.style.setProperty('--y', p.y);
    return 0;
  }
  const pas = $('plateau').clientWidth / 6;
  const avant = Number(b.style.getPropertyValue(p.vertical ? '--y' : '--x'));
  const reste = (avant - (p.vertical ? p.y : p.x)) * pas + lache;
  b.style.setProperty('--trajet', `${Math.round(130 + 50 * Math.min(6, Math.abs(reste) / pas))}ms`);
  b.style.setProperty('--x', p.x);
  b.style.setProperty('--y', p.y);
  return reste;
}

const PORTE = 150; // la porte s'ouvre pendant que le colis prend son élan
// La porte s'ouvre, le colis file au travers, elle se referme derrière lui. « --sortie » dit au tampon quand il est dehors.
function faireSortir(b, p, sort, reste) {
  if (b.classList.contains('sorti') === sort) return;
  b.classList.toggle('sorti', sort);
  if (!sort) {
    for (const a of b.getAnimations()) if (!(a instanceof CSSTransition)) a.cancel();
    return;
  }
  if (sansMouvement()) return;
  const pas = $('plateau').clientWidth / 6;
  const quai = [...document.querySelectorAll('#plateau .quai')].find((q) => !q.hidden && Number(q.style.getPropertyValue('--y')) === p.y);
  const bout = p.long * pas + quai.offsetWidth;
  const recul = reste - pas * 0.12;
  let total = PORTE + 200 + ((bout - recul) / pas) * 38;
  if (mode === 'course' || mode === 'sans') total = Math.min(total, 440 / Math.max(1, 1 / ALLURES[progression.animations])); // le colis suivant arrive à 450 ms, même à vitesse lente
  total = Math.round(total);
  $('ecran-jeu').style.setProperty('--sortie', `${total}ms`);
  const elan = PORTE / total;
  b.animate([
    { transform: `translateX(${reste}px)`, opacity: 1, easing: 'ease-out' },
    { transform: `translateX(${recul}px)`, opacity: 1, offset: elan, easing: 'cubic-bezier(0.5, 0, 0.9, 0.6)' },
    { transform: `translateX(${bout}px)`, opacity: 1 },
  ], total);
  const duree = total + 170;
  for (const battant of quai.children) {
    battant.animate([
      { transform: 'none', easing: 'ease-out' },
      { transform: 'scaleY(0)', offset: PORTE / duree },
      { transform: 'scaleY(0)', offset: total / duree, easing: 'ease-in' },
      { transform: 'none' },
    ], duree);
  }
}

// L'étiquette du bas du colis géant : une ligne par nouvelle, et rien du tout s'il n'y a rien à dire.
function montrerLignes(id, lignes) {
  $(id).hidden = !lignes.length;
  $(id).replaceChildren(...lignes.map(({ image, article, titre, sous, part, colis, rates = [] }) => {
    const li = document.createElement('li');
    if (colis) {
      li.className = 'par-colis';
      li.innerHTML = `<ol>${colis.map((t, i) => `<li${rates.includes(i + 1) ? ' class="rate"' : ''}><span>${dessinExpress(actif(progression, 'colis', acquis()).id)}${rates.includes(i + 1) ? CROIX : ''}</span><b>${t}</b></li>`).join('')}</ol>`;
      return li;
    }
    const dessin = !article ? icone(image) : article.cle === 'caisse' ? dessinCaisse(article.id, 2, 0, false) : article.cle === 'colis' ? dessinExpress(article.id) : icone('palette');
    li.innerHTML = `<i aria-hidden="true">${dessin}</i><div><b></b>${sous ? '<span></span>' : ''}${part === undefined ? '' : '<i class="jauge"></i>'}</div>`;
    li.querySelector('b').textContent = titre;
    if (sous) li.querySelector('span').textContent = sous;
    li.querySelector('.jauge')?.style.setProperty('--part', part);
    return li;
  }));
}
// Le colis géant prend les couleurs du colis express porté ; une série avec un raté, le carton terni de la défaite.
function teindreColis(terni = false) {
  $('victoire').classList.toggle('defaite', terni);
  if (terni) { for (const nom of ['--colis', '--colis-bord']) $('victoire').style.removeProperty(nom); return; }
  const [fond, bord] = teintesExpress(actif(progression, 'colis', acquis()).id);
  $('victoire').style.setProperty('--colis', fond);
  $('victoire').style.setProperty('--colis-bord', bord);
}
const lireLignes = (lignes) => lignes.map(({ titre, sous, colis }) => (colis ? `Par colis\u00a0: ${colis.join(', ')}` : [titre, sous].filter(Boolean).join(', ')));

// Le résultat prend le focus : la caisse qui l'avait vient de se figer, et un lecteur d'écran n'aurait rien dit.
function direResultat(id, ...phrases) {
  const fiche = $(id);
  fiche.setAttribute('aria-label', phrases.filter(Boolean).join('. '));
  // Elle n'apparaît qu'une fois le colis dehors, et rien d'invisible ne prend le focus. Un bouton de la barre déjà choisi le garde.
  Promise.allSettled(fiche.getAnimations().map((a) => a.finished)).then(() => {
    fiche.classList.add('posee'); // le bouton du chapitre dit la place : le sous-titre s'efface, mais pas avant que la fiche soit là
    if (!fiche.hidden && !$('barre').contains(document.activeElement)) fiche.focus({ preventScroll: true });
  });
}

// L'arrivée du camion reprend l'écran de la victoire : le temps à la place des coups, et les séries à la place du chapitre.
function montrerArrivee() {
  const { temps, avant, offerts } = course.fini;
  const { rates } = course;
  const cachet = rates.length ? INCOMPLET : avant > 0 && temps < avant ? RECORD : EXPEDIE;
  const aBord = course.tirage.length - rates.length;
  const titre = !rates.length ? 'Cinq colis à bord' : aBord ? `${aBord} colis à bord sur ${course.tirage.length}` : 'Aucun colis à bord';
  cacheter('tampon', cachet);
  $('res-titre').textContent = rates.length ? titre : `${titre}\u00a0!`;
  $('res-coups').textContent = duree(temps);
  $('res-coups').style.setProperty('--signes', duree(temps).length);
  $('res-mot').textContent = '';
  const lignes = lignesArrivee({ colis: parColis(course.temps), temps, avant, offerts, rates });
  montrerLignes('res-lignes', lignes);
  teindreColis(rates.length > 0);
  $('voir-surprise').hidden = $('revoir').hidden = true;
  for (const id of ['serie-avant', 'rejouer', 'suivant', 'vers-chapitre']) $(id).hidden = false;
  // La première et la vingtième série : le bouton reste à sa place, pâle.
  $('serie-avant').disabled = course.serie === 1;
  $('suivant').disabled = course.serie === defiDe('chrono').series.length;
  $('suivant').classList.remove('attend');
  couper($('serie-avant'), icone('chevron_left'), 'Série précédente');
  couper($('rejouer'), icone('refresh'), rates.length ? 'Réessayer' : 'Recommencer');
  const fermee = !$('suivant').disabled && course.serie + 1 > ouvertes('chrono');
  $('suivant').classList.toggle('ferme', fermee);
  couper($('suivant'), icone(fermee ? 'lock' : 'chevron_right'), 'Série suivante');
  couper($('vers-chapitre'), icone(ICONES_ONGLETS[onglet]), 'Les séries');
  ranger(['serie-avant', 'suivant'], ['rejouer', 'vers-chapitre']);
  direResultat('victoire', titre, `Temps ${duree(temps)}, tampon ${cachet.nom}`, ...lireLignes(lignes));
}

// Les deux boutons d'une défaite : [geste, icône, nom].
function defaite(vies) {
  if (mode === 'sans') return [['sans', 'refresh', vies ? 'Réessayer' : 'Recommencer'], ['series', ICONES_ONGLETS[onglet], 'Les séries']];
  if (enRush) return [['recommencer', 'refresh', 'Recommencer'], ['passer', 'chevron_right', rush.rang + 1 < rush.colis.length ? 'Passer' : 'Voir le bilan']];
  if (mode === 'jour') {
    const reste = essaisRestants(progression, numero);
    const calendrier = ['calendrier', 'calendar_today', 'Calendrier'];
    return reste ? [['recommencer', 'refresh', `Réessayer · ${enEssais(reste)}`], calendrier] : [['solution', 'visibility', 'Solution'], calendrier];
  }
  const rang = groupeDe(numero).rang;
  return [['recommencer', 'refresh', 'Recommencer'], ['chapitre', ICONES_ONGLETS[MODES[mode].retour], `${GROUPES[mode]} ${rang}`]];
}

// Les boutons de fin : deux rangées au plus, une rangée vide disparaît. « Surprise » a la sienne (demandes d'Antoni).
function ranger(haut, bas) {
  $('rang-haut').append(...haut.map($));
  $('rang-bas').append(...bas.map($));
  for (const id of ['rang-surprise', 'rang-haut', 'rang-bas']) $(id).hidden = ![...$(id).children].some((b) => !b.hidden);
}

function dessiner() {
  const arrive = mode === 'course' && Boolean(course.fini);
  const sorti = estResolu(pieces);
  const fini = sorti || arrive; // cinquième colis raté : la série finit sans que rien ne sorte
  const arret = enAttente() && course.arret;
  const restes = [];
  pieces.forEach((p, i) => {
    if (p.fixe) return;
    const b = boutons[i];
    restes[i] = placer(b, p);
    b.style.transform = '';
    b.disabled = enAttente();
    b.classList.toggle('usee', Boolean(p.use));
    b.setAttribute('aria-label',
      `${p.id === '2' ? 'Second colis express' : i === 0 ? 'Colis express' : `Caisse ${i}`}, ligne ${p.y + 1}, colonne ${colonneVue(p)}, flèches ${p.vertical ? 'haut et bas' : 'gauche et droite'}${p.fragile ? (p.use ? ', fragile déjà déplacée' : ', fragile, un seul déplacement') : ''}`);
  });
  pieces.forEach((p, i) => {
    if (!estExpress(p)) return;
    // Parti à son quai : hors du jeu tant qu'on n'annule pas.
    faireSortir(boutons[i], p, sorti || Boolean(p.parti), restes[i]);
    if (arret && !boutons[i].classList.contains('rate')) {
      boutons[i].classList.add('rate');
      boutons[i].insertAdjacentHTML('beforeend', CROIX);
    }
    if (p.parti) boutons[i].disabled = true;
  });
  requestAnimationFrame(accelerer);
  libelleIndice();
  montrerBandeau();
  $('annuler').disabled = historique.length === 0 || enAttente(); // plateau caché : rien ne doit y changer
  $('recommencer').disabled = joues() === 0 || enAttente();
  // La barre du bas propose soit les gestes de la partie, soit la suite après la fin.
  $('actions').hidden = mode !== 'course' ? fini || perdu() : arrive || arret;
  $('choix-rate').hidden = !arret;
  montrerSorties();
  // Au camion et au « Sans faute » la partie est perdue en sortant : le mot le dit (demande d'Antoni).
  for (const b of document.querySelectorAll('.sortir')) couper(b, icone('logout'), mode === 'course' || mode === 'sans' ? 'Abandonner' : 'Quitter');
  for (const id of ['annuler', 'recommencer']) $(id).hidden = mode === 'sans';
  $('regles').hidden = mode !== 'sans';
  $('mettre-pause').hidden = mode !== 'course';
  if (mode === 'course') couper($('mettre-pause'), icone(course.enPause ? 'play_arrow' : 'pause'), course.enPause ? 'Reprendre' : 'Pause');
  $('choix-defaite').hidden = !perdu();
  $('choix-victoire').hidden = !fini || (mode === 'course' && !arrive) || mode === 'sans';
  $('ecran-jeu').classList.toggle('arrivee', arrive);
  $('defaite').hidden = !perdu();
  if (!fini && !perdu()) for (const id of ['victoire', 'defaite']) $(id).classList.remove('posee');
  if (!fini) $('ecran-jeu').style.removeProperty('--sortie'); // sinon une défaite attendrait la sortie d'un colis déjà parti
  if (perdu()) {
    for (const b of boutons) b.disabled = true;
    const { n, vies } = parcours[cleSans()] ?? neuf();
    $('def-titre').textContent = mode !== 'sans' ? 'Le camion est parti sans ton colis' : vies ? 'Pas d’Express' : 'Parcours fini';
    // Toujours deux boutons : rejouer, et de quoi repartir ailleurs.
    const [gauche, droite] = defaite(vies);
    for (const [bouton, [geste, dessin, nom]] of [[$('reprendre'), gauche], [$('passer'), droite]]) {
      couper(bouton, icone(dessin), nom);
      bouton.classList.remove('ferme');
      bouton.removeAttribute('aria-label');
      if (geste === 'solution') boutonSolution(bouton);
      bouton.dataset.geste = geste;
      bouton.hidden = false;
    }
    // Parcours fini : le chiffre qui compte est le nombre de colis passés, pas les coups du dernier.
    const bilan = mode === 'sans' && !vies;
    $('def-coups').textContent = bilan ? n : joues();
    $('def-mot').textContent = bilan ? 'colis' : joues() > 1 ? 'coups' : 'coup';
    cacheter('def-tampon', NON_LIVRE);
    const lignes = lignesDefaite({ minimum: actuel().m, masquer: progression.masquer, ...(mode === 'sans' && { vies, record: progression.sans[cleSans()] ?? 0 }), ...(mode === 'jour' && { essais: essaisRestants(progression, numero), livre: progression.jour[numero] !== undefined }) });
    montrerLignes('def-lignes', lignes);
    direResultat('defaite', $('def-titre').textContent, `${joues()} ${$('def-mot').textContent}`, ...lireLignes(lignes));
  }
  $('victoire').hidden = !fini;
  document.querySelector('.saute').hidden = !(fini || perdu()) || mode === 'course' || (mode === 'sans' && fini);
  if (perdu()) {
    cacheter('saute', NON_LIVRE);
  }
  $('fiche-score').hidden = mode === 'course'; // gardé sous la victoire : le plateau ne saute pas
  $('fiche-course').hidden = mode !== 'course';
  $('indice').hidden = mode === 'course' || mode === 'sans';
  $('ecran-jeu').classList.toggle('sans', mode === 'sans'); // sans barre : le sol descend jusqu'en bas
  montrerGuide();
  if (mode === 'sans') {
    $('actions').hidden = perdu(); // ni Annuler, ni indice, ni Recommencer : les règles et la sortie seulement
    $('victoire').hidden = true; // le colis suivant arrive seul
    if (fini) for (const b of boutons) b.disabled = true;
    return;
  }
  if (mode === 'course') {
    // Entre deux colis, ni victoire ni tampon : le suivant arrive seul.
    $('victoire').hidden = !arrive;
    if (arrive) montrerArrivee();
    if (fini) for (const b of boutons) b.disabled = true;
    return;
  }
  if (fini) {
    for (const b of boutons) b.disabled = true;
    const min = actuel().m;
    const note = tampon(scoreRetenu(joues(), min, aide), min);
    cacheter('tampon', note);
    cacheter('saute', note);
    $('res-coups').textContent = joues();
    $('revoir').hidden = false; // l'arrivée du camion le cache
    $('res-mot').textContent = joues() > 1 ? 'coups' : 'coup';
    const record = progression[MODES[mode].champ][numero];
    const tournee = GROUPES[mode] && groupeDe(numero);
    const lignes = lignesVictoire({
      aide, special, express: note.id === 'express', gagne, reserve: resteNormaux(), serie: mode === 'jour' ? rejouer(progression, colis, numero).serie : 0, surprise: mode === 'jour' && surpriseEnAttente().length > 0, deTrop: note.deTrop, avant: recordAvant, record,
      speciaux: chapitreFini ? SPECIAUX_PAR_CHAPITRE : 0, chapitre: illimite() || normauxOuverts(progression) ? chapitreIndice : null, prochain: modeTest ? null : suivant(compterExpress()), // en mode test tout est ouvert
    });
    montrerLignes('res-lignes', lignes);
    teindreColis();
    $('res-titre').textContent = !enRush ? 'Colis expédié\u00a0!' : note.id === 'express' ? 'Express décroché\u00a0!' : 'Pas encore l’Express';
    const suite = !enRush && mode !== 'jour' ? suiteFin() : null;
    // « Niveau suivant » garde sa place quand il n'y a rien après : pâle, pas retiré.
    $('serie-avant').hidden = true;
    $('suivant').classList.remove('ferme');
    $('vers-chapitre').hidden = false;
    $('suivant').hidden = !enRush && mode === 'jour';
    $('suivant').disabled = !enRush && !suite;
    // « 15/20 » se lirait comme le rang du niveau, écrit ainsi en haut de la partie.
    if (tournee) couper($('vers-chapitre'), `<span class="avec-nom">${icone(ICONES_ONGLETS[MODES[mode].retour])}<b>${GROUPES[mode]} ${tournee.rang}</b></span>`, `${depotDe(numero) > 1 ? `Dépôt ${depotDe(numero)} · ` : ''}${tournee.livres} ${motLivre(tournee.livres)}`);
    else couper($('vers-chapitre'), icone('calendar_today'), 'Calendrier');
    if (!suite) couper($('suivant'), icone('skip_next'), 'Niveau suivant');
    else couper($('suivant'), icone({ niveau: 'skip_next', ameliorer: 'stars' }[suite.quoi] ?? 'casino'), { niveau: 'Niveau suivant', ameliorer: 'Améliorer' }[suite.quoi] ?? 'Au hasard');
    couper($('rejouer'), icone('refresh'), enRush && note.id !== 'express' ? 'Réessayer' : 'Rejouer');
    if (enRush) {
      couper($('vers-chapitre'), icone('stop_circle'), 'Arrêter le rush');
      couper($('suivant'), icone('chevron_right'), rush.rang + 1 === rush.colis.length ? 'Voir le bilan' : note.id === 'express' ? 'Colis suivant' : 'Passer');
    }
    direResultat('victoire', $('res-titre').textContent.replace(/\s!/, ''), `${joues()} ${$('res-mot').textContent}, tampon ${note.nom}, minimum ${min}`, ...lireLignes(lignes));
    // Colis du jour : on ne rejoue que sans Express et s'il reste un essai ; la solution attend que ce ne soit plus le cas.
    boutonSolution($('revoir'));
    const encore = mode === 'jour' && rejouable(progression, numero, min);
    const surprise = mode === 'jour' && surpriseEnAttente().length > 0;
    if (mode === 'jour') {
      $('rejouer').hidden = !encore;
      $('revoir').hidden = encore;
      if (encore) couper($('rejouer'), icone('refresh'), `Rejouer · ${enEssais(essaisRestants(progression, numero))}`);
    } else $('rejouer').hidden = false;
    $('voir-surprise').hidden = !surprise;
    $('voir-surprise').classList.toggle('calme', !progression.surprise || sansMouvement());
    if (mode === 'jour') ranger([], [encore ? 'rejouer' : 'revoir', 'vers-chapitre']);
    else ranger(['rejouer', 'suivant'], ['revoir', 'vers-chapitre']);
  }
}

const compterExpress = (p = progression) =>
  Object.values(MODES).filter((m) => m.champ).reduce((total, { champ, niveau }) =>
    total + Object.entries(p[champ]).filter(([n, c]) => c <= (niveau(n)?.m ?? 0)).length, 0);

const cleSpeciale = () => `${mode}/${numero}`;
// Jamais au colis du jour (décidé par Antoni) : les indices normaux seulement.
// L'atelier montre les fiches d'indice comme un joueur les verrait : le mode test les rend sinon illimités.
let commeUnJoueur = false;
const illimite = () => modeTest && !commeUnJoueur;
const speciauxDuColis = () => (mode === 'jour' ? 0 : illimite() ? SPECIAUX_PAR_NIVEAU : speciauxIci(progression, cleSpeciale()));
const resteSpeciaux = () => (illimite() ? Infinity : speciauxRestants(progression));
const minimumDe = (champ, n) => Object.values(MODES).find((m) => m.champ === champ).niveau(n)?.m;
const resteNormaux = () => (illimite() ? Infinity : normaux(progression, minimumDe));

// Un spécial ne sert qu'à garder l'Express : une fois celui-ci perdu, un normal prend sa place, s'il en reste.
const specialSert = (ici, possible, normaux = resteNormaux()) => ici > 0 && (possible || normaux === 0);

const specialConnu = () => illimite() || speciauxOuverts(progression);
const ecritStock = (n) => (n === Infinity ? '∞' : n);
// Le bouton montre les deux stocks (demande d'Antoni) : l'ampoule seule tant que les spéciaux sont inconnus, pour ne rien dévoiler.
function libelleIndice() {
  const ferme = indicesFermes();
  const [normal, special] = [resteNormaux(), specialConnu() ? resteSpeciaux() : null];
  const stockDe = (image, n) => `<span>${icone(image)}${ecritStock(n)}</span>`;
  if (ferme) couper($('indice'), icone('lock'), 'Indice');
  else couper($('indice'), '<b>Indice</b>', stockDe('lightbulb', normal) + (special === null ? '' : stockDe('diamond', special)));
  $('indice').setAttribute('aria-label', ferme ? 'Indice, fermé'
    : `Indice, ${ecritStock(normal)} ${normal > 1 ? 'normaux' : 'normal'}${special === null ? '' : `, ${ecritStock(special)} ${special > 1 ? 'spéciaux' : 'spécial'}`}`);
  $('indice').classList.toggle('vide', ferme || (normal === 0 && !special)); // reste touchable : la fiche dit comment en gagner
}
// Fermé avant le colis du jour, sauf s'il reste des spéciaux d'un « Nouveau départ » à dépenser sur ce colis.
const indicesFermes = () => !illimite() && !normauxOuverts(progression) && speciauxDuColis() === 0;

// La fiche à deux cartes (demande d'Antoni) : chacune dit son stock et son effet ; celle qui ne peut pas servir dit pourquoi.
// « ici » : les spéciaux encore permis sur ce niveau ; « possible » : l'Express reste atteignable ; « jour » : le colis du jour.
// « ouverts » : avant le colis du jour, un « Nouveau départ » donne des spéciaux alors que les normaux n’existent pas encore.
function ficheChoix({ normaux, speciaux, ici, possible, jour, ouverts = true }) {
  const special = specialSert(ici, possible, normaux);
  const restants = (n) => `${ecritStock(n)} restant${n > 1 ? 's' : ''}`;
  const raison = jour ? 'Jamais au colis du jour'
    : speciaux === 0 ? `Chaque chapitre fini en donne ${SPECIAUX_PAR_CHAPITRE}`
      : ici === 0 ? `Tes ${SPECIAUX_PAR_NIVEAU} de ce niveau sont utilisés`
        : !special ? 'Express déjà perdu\u00a0: il ne servirait à rien' : '';
  return {
    image: 'lightbulb', sujet: 'Indice', titre: 'Quel indice\u00a0?', texte: '', non: 'Annuler', oui: '',
    cartes: [
      { id: 'normal', image: 'lightbulb', nom: 'Normal', reste: restants(normaux), possible: normaux > 0, conseille: !special && normaux > 0,
        effet: !ouverts ? 'Ils arrivent avec le colis du jour' : normaux === 0 ? `${EXPRESS_PAR_INDICE} Express dans un même chapitre en donnent un` : possible ? 'Pas de tampon Express pour cet essai' : 'Express déjà perdu pour cet essai' },
      { id: 'special', image: 'diamond', nom: 'Spécial', reste: restants(speciaux), possible: special, conseille: special,
        effet: raison || (!possible ? 'Express déjà perdu pour cet essai' : speciaux === Infinity ? 'L’Express reste possible' : `L’Express reste possible (${ici} pour ce niveau)`) },
    ],
  };
}

// Indice « Auto » (demande d'Antoni) : les pointillés restent le temps de lire le coup, puis la caisse y va seule.
const DELAI_AUTO = 1000;
let minuteurAuto = 0;
function jouerIndiceSeul(i, position, affiche) {
  minuteurAuto = setTimeout(() => {
    // Parti ailleurs, ou plateau changé : le coup prévu ne vaut plus.
    if ($('ecran-jeu').hidden || relecture || position !== `${cleSpeciale()}/${versTexte(pieces)}`) return;
    // Fiche ouverte, autre appli, téléphone couché ou doigt sur une caisse : on attend, rien ne bouge dans le dos du joueur.
    if ($('question').open || document.hidden || couche.matches || document.querySelector('.piece.glisse')) return jouerIndiceSeul(i, position, affiche);
    tenter(i.piece, i.delta);
    if (estResolu(pieces) || perdu()) return;
    conseil = { ...affiche, texte: `Joué pour toi\u00a0: ${i.texte}` };
    montrerGuide();
  }, DELAI_AUTO);
}

function effacerIndice() {
  clearTimeout(minuteurAuto);
  conseil = null;
  document.querySelector('.fantome')?.remove();
  for (const b of boutons) b.classList.remove('indice');
}

async function montrerIndice() {
  const cle = cleSpeciale();
  const position = `${cle}/${versTexte(pieces)}`;
  const revu = position === paye;
  if (!revu && indicesFermes()) {
    demander({ image: 'lock', sujet: 'Indices', note: 'fermé', titre: 'Tu verras plus tard', texte: 'Continue à livrer\u00a0: ils arrivent avec le colis du jour.', oui: 'Compris' });
    return;
  }
  const i = indice(pieces, progression.gaucher);
  // Seule une caisse fragile mal jouée peut rendre le plateau sans issue ; l'indice n'est alors pas facturé.
  if (!i) {
    direBloque();
    return;
  }
  const ici = speciauxDuColis();
  const possible = !aide && joues() + i.reste <= actuel().m;
  let avecSpecial = revu ? payeSpecial : specialSert(ici, possible);
  // Le joueur choisit sa carte ; réglage coupé, ou spéciaux inconnus, le jeu choisit comme avant.
  const choisir = !revu && progression.confirmerIndice && specialConnu() && (resteNormaux() > 0 || ici > 0);
  if (choisir) {
    await demander(ficheChoix({ normaux: resteNormaux(), speciaux: resteSpeciaux(), ici, possible, jour: mode === 'jour', ouverts: illimite() || normauxOuverts(progression) }));
    const carte = $('question').returnValue;
    if (carte !== 'normal' && carte !== 'special') return;
    avecSpecial = carte === 'special';
  }
  const n = avecSpecial ? resteSpeciaux() : resteNormaux();
  const fiche = { image: avecSpecial ? 'diamond' : 'lightbulb', sujet: avecSpecial ? 'Indice spécial' : 'Indice', note: illimite() ? '' : `${n} restant${n > 1 ? 's' : ''}` };
  const limite = !illimite() && mode !== 'jour' && !avecSpecial && ici === 0 && speciauxRestants(progression) > 0 ? `Tes ${SPECIAUX_PAR_NIVEAU} spéciaux de ce niveau sont utilisés. ` : '';
  if (!revu && n === 0) {
    demander({ ...fiche, titre: 'Plus d’indice', texte: `${limite}Cinq Express dans un même chapitre en donnent un.`, oui: 'Compris' });
    return;
  }
  // Un normal ferait perdre l'Express que les spéciaux ont laissé : la question revient même coupée dans les réglages.
  const bascule = !avecSpecial && special && possible;
  // Déjà payé, sans rien de plus à perdre : le revoir ne coûte rien, donc pas de question.
  if (!choisir && (bascule || (progression.confirmerIndice && (!revu || !(aide || (avecSpecial && special)))))) {
    const accord = await demander({
      ...fiche,
      titre: revu ? 'Revoir cet indice\u00a0?' : avecSpecial ? 'Utiliser un indice spécial\u00a0?' : aide ? 'Encore un indice\u00a0?' : limite || bascule || ici > 0 ? 'Utiliser un indice normal\u00a0?' : 'Utiliser un indice\u00a0?',
      texte: (avecSpecial
        ? `${possible ? 'Le tampon Express reste possible, sans indice gagné.' : 'Express déjà perdu pour cet essai.'}${revu || illimite() ? '' : ` Il t’en reste ${SPECIAUX_PAR_NIVEAU - (progression.speciales[cle] ?? 0)} pour ce niveau.`}`
        : `${revu ? '' : limite}${!possible ? 'Express déjà perdu pour cet essai.' : 'Pas de tampon Express pour cet essai.'}`)
        + (!illimite() && revu ? ' Indice déjà payé.' : ''),
      non: 'Annuler', oui: 'Voir l’indice',
    });
    if (!accord) return;
  }
  effacerIndice();
  if (!revu) {
    if (illimite()) {} // rien à débiter
    else if (avecSpecial) progression = depenserSpecial(progression, cle);
    else progression = { ...progression, utilises: progression.utilises + 1 };
    paye = position;
    payeSpecial = avecSpecial;
    sauver();
    libelleIndice();
  }
  // Un indice déjà payé, revu après « Recommencer », compte aussi pour ce nouvel essai.
  const sorte = avecSpecial ? 1 : 0;
  if (!revu || !usage[sorte]) usage[sorte] += 1;
  if (avecSpecial) special = true;
  else aide = true;
  const ombre = document.createElement('span');
  ombre.className = `fantome${i.cible.vertical ? ' verticale' : ''}`;
  ombre.setAttribute('aria-hidden', 'true');
  for (const [nom, v] of [['--x', i.cible.x], ['--y', i.cible.y], ['--l', i.cible.long]]) ombre.style.setProperty(nom, v);
  $('plateau').append(ombre);
  garderPartie();
  boutons[i.piece].classList.add('indice');
  conseil = { image: fiche.image, titre: fiche.sujet, lu: `${i.nom}\u00a0: `, texte: i.texte };
  dessiner();
  boutons[i.piece].classList.add('indice');
  if (progression.coupIndice === 'auto') jouerIndiceSeul(i, `${cle}/${versTexte(pieces)}`, conseil);
}

function tenter(piece, delta) {
  if (!delta || estResolu(pieces) || perdu() || (mode === 'course' && course.debut === null)) return;
  const avant = pieces;
  pieces = jouer(pieces, { piece, delta });
  historique.push(avant);
  effacerIndice();
  compterCoup();
  compter((c) => noterGlissement(c, delta));
  if (historique.length === 1 && GROUPES[mode]) compter((c) => noterDebut(c, `${mode}/${numero}`));
  // L'essai se décompte à son premier coup : le quitter ou le recommencer ne le rend pas.
  if (mode === 'jour' && !essaiCompte && !modeTest) { progression = entamer(progression, numero); essaiCompte = true; }
  conclure(piece);
}

// Ce qui suit un coup : la réussite, l'échec, ou la partie gardée.
function conclure(piece) {
  if (mode === 'course') {
    effet(estResolu(pieces) ? 'victoire' : 'glisse', progression);
    dessiner();
    sauver();
    if (estResolu(pieces)) avancer();
    else if (pieces[piece].fragile) guetterRate();
    return;
  }
  if (mode === 'sans') { sauver(); jouerSans(); return; }
  if (estResolu(pieces)) {
    const gagnes = () => indicesAcquis(progression, minimumDe) + INDICES_OFFERTS * progression.cadeaux.length;
    const avantIndices = gagnes();
    const duChapitre = () => (GROUPES[mode] ? expressParChapitre(progression, minimumDe).get(cleChapitre(mode, numero)) ?? 0 : 0);
    const chapitreExpress = duChapitre();
    recordAvant = progression[MODES[mode].champ]?.[numero];
    const chapitreAvant = GROUPES[mode] ? groupeDe(numero) : null;
    const score = scoreRetenu(joues(), actuel().m, aide);
    // Refaire un colis déjà en Express ne compte ni pour ni contre la suite : sinon le niveau 1 suffirait à la gonfler.
    if (!(recordAvant <= actuel().m)) compter((c) => noterExpress(c, score <= actuel().m));
    progression = mode === 'jour'
      ? livrerJour(progression, numero, score)
      : prog.reussir(progression, numero, score, MODES[mode].champ);
    progression = noterUsage(progression, cleSpeciale(), recordAvant, score, usage);
    progression = noterAide(progression, cleSpeciale(), { avant: recordAvant <= actuel().m, express: score <= actuel().m, special });
    progression = offrir(progression, PALIER_DE[mode]);
    sauver();
    gagne = gagnes() - avantIndices;
    // La jauge ne se montre que si ce colis vient d'ajouter un Express à son chapitre.
    chapitreIndice = duChapitre() > chapitreExpress ? duChapitre() : null;
    rideauDu = null;
    chapitreFini = false;
    if (chapitreAvant) {
      const g = groupeDe(numero);
      const taille = g.fin - g.debut + 1;
      chapitreFini = chapitreAvant.livres < taille && g.livres === taille;
      if (chapitreFini) rideauDu = g; // coupé dans les réglages, le bilan se montre quand même, sur l'écran flouté
    }
    oublierPartie();
    if (GROUPES[mode] && numero === 1) { marquerVu(cleTuto(mode)); if (TEXTES[mode]) marquerVu(mode); }
  } else {
    sauver();
    if (mode === 'jour' && perdu()) oublierPartie(); // l'essai est fini, il ne se reprend pas
    else garderPartie();
    if (pieces[piece].fragile) surveillerBlocage();
  }
  effet(estResolu(pieces) ? 'victoire' : 'glisse', progression);
  dessiner();
  if (estResolu(pieces)) enchainer();
  // Tout dernier chapitre : pas de « Niveau suivant », le rideau suit le tampon.
  if (estResolu(pieces)) setTimeout(annoncer, patience(1700 + dureeSortie()));
  if (estResolu(pieces) && rideauDu && suiteFin()?.quoi !== 'niveau' && !tirage) {
    const textes = bilanRideau(mode, rideauDu);
    rideauDu = null;
    setTimeout(() => jouerRideau(textes, null), patience(900 + dureeSortie()));
  }
}

// Mode test : le colis est livré, ou raté (enTrop nul), sans le jouer. Les coups ajoutés sont de vrais coups, des
// allers-retours sur une caisse puis la solution : « Annuler » et la partie enregistrée restent cohérents.
function finirPourTest(enTrop) {
  if (estResolu(pieces) || perdu() || (mode === 'course' && course.debut === null)) return;
  const depart = lireNiveau(actuel().g);
  const va = coupsPossibles(depart).find((c) => {
    const p = jouer(depart, c);
    return !depart[c.piece].fragile && !estResolu(p) && !p[c.piece].parti;
  });
  const allerRetour = (n) => Array.from({ length: n }, (_, i) => (i % 2 ? { piece: va.piece, delta: -va.delta } : va));
  const rate = mode === 'sans' ? actuel().m : limite(actuel().m);
  const coups = enTrop === null ? allerRetour(rate) : [...allerRetour(enTrop), ...resoudre(depart)];
  pieces = depart;
  historique = [];
  for (const c of coups) {
    historique.push(pieces);
    pieces = jouer(pieces, c);
  }
  effacerIndice();
  conclure(0);
}

// Au camion, ni tampon ni fiche : une fiche arrêterait aussi le chrono.
async function choisirFin() {
  if (mode === 'course') return finirPourTest(0);
  const min = actuel().m;
  // Des allers-retours : toujours un nombre pair de coups en trop.
  const differe = seuilStandard(min) - min + 1;
  const passe = ['express', 'Express', 'Exp', 'bolt', 0];
  const rate = ['rate', 'Non livré', 'Raté', 'colis_barre', null];
  const choix = mode === 'sans' ? [passe, rate] : [passe, ['standard', 'Standard', 'Std', 'local_shipping', 2],
    ['differe', 'Différé', 'Dif', 'timer', differe + (differe % 2)], rate];
  const bons = choix.map(([id, nom, court, dessin]) => {
    const li = document.createElement('li');
    li.innerHTML = `<button type="button" class="${id === 'rate' ? 'a-livrer' : id}" aria-label="${nom}">${interieurCase(`<span class="long">${nom}</span><span class="court">${court}</span>`, dessin === 'colis_barre' ? COLIS_BARRE : icone(dessin), '')}</button>`;
    li.firstElementChild.addEventListener('click', () => $('question').close(id));
    return li;
  });
  await demander({ image: 'settings', sujet: 'Mode test', titre: 'Finir avec quel résultat\u00a0?', texte: '', oui: 'Annuler', cases: bons });
  const pris = choix.find(([id]) => id === $('question').returnValue);
  if (pris) finirPourTest(pris[4]);
}

const TUTO_SPECIAUX = 'tuto-speciaux';
const TUTO_INDICES = 'tuto-indices';
const premierRideau = () => !progression.vus.includes(TUTO_SPECIAUX);
// Ce que propose le bouton de suite : un tirage, le niveau d'après (celui du dépôt suivant compris), ou, au bout du dernier
// dépôt ouvert, de quoi continuer quand même : un colis encore sans Express, sinon un niveau au hasard.
function suiteFin() {
  if (tirage) return { quoi: 'tirage' };
  if (!GROUPES[mode]) return null;
  const { champ, total } = MODES[mode];
  if (!dernierDuDepot(numero) || (numero < total() && ouvertA(numero + 1, champ))) return { quoi: 'niveau', n: numero + 1 };
  const n = sansExpress(mode, bornes(depotDe(numero))).find((x) => x !== numero);
  return n ? { quoi: 'ameliorer', n } : hasardOuvert() ? { quoi: 'hasard' } : null;
}

// Textes du rideau : le chapitre fini, puis le suivant s'il existe.
const FICHE_DEPOT = { avant: ['Entrepôt agrandi', '', 'Dépôt 2 ouvert', `${Object.keys(GROUPES).length * PAR_DEPOT} niveaux de plus`], icone: 'warehouse' };
const depotAAnnoncer = () => !modeTest && depotOuvert(progression, 2) && !progression.vus.includes(marque(DEPOT_2.id));
// Le chapitre fini agrandit le camion et le Sans faute : de combien, si le camion est déjà ouvert.
function palierOuvert(m, g) {
  const mission = Object.keys(PREFIXE_DE).find((id) => PREFIXE_DE[id] === m);
  if (!mission || !modeOuvert('chrono') || g.rang >= PAR_DEPOT / PAR_TOURNEE || seriesOuvertes(progression, mission, g.depot) !== (g.rang + 1) * SERIES_PALIER) return null;
  return {
    titre: `Séries ${g.rang * SERIES_PALIER + 1} à ${(g.rang + 1) * SERIES_PALIER}`,
    texte: modeOuvert('sans') ? 'Au camion, quatre séries de plus. Au Sans faute, vingt colis de plus.' : 'Au camion, quatre séries de plus.',
  };
}
function bilanRideau(m, g) {
  const nom = GROUPES[m];
  const bout = dernierDuDepot(g.fin);
  const { champ, niveau } = MODES[m];
  const palier = palierOuvert(m, g);
  return {
    explique: premierRideau(),
    flou: !progression.rideau,
    // Le soixantième niveau finit un chapitre et ouvre le Dépôt 2 : un seul rideau pour les deux (décidé par Antoni).
    // Le Dépôt 2 et un palier peuvent tomber sur le même chapitre : une seule fiche, le dépôt en tête.
    ensuite: depotAAnnoncer() ? { ...FICHE_DEPOT, avant: [...FICHE_DEPOT.avant, palier ? 'Et quatre séries de plus aux missions' : ''], vu: () => { noterAnnonce(); marquerVu(marque(DEPOT_2.id)); } }
      : palier ? { avant: ['Missions agrandies', '', palier.titre, palier.texte], icone: 'timer', vu: () => {} } : null,
    icone: ICONES_MODES[m],
    cases: Array.from({ length: g.fin - g.debut + 1 }, (_, i) => tampon(progression[champ][g.debut + i], niveau(g.debut + i).m).id),
    avant: ['Chapitre livré', '', `${nom} ${g.rang}`, insecables([`${g.express} Express`, `${g.standard} Standard`, `${g.differe} Différé`]), `+${SPECIAUX_PAR_CHAPITRE} indices spéciaux`],
    apres: tirage ? ['À suivre', '', 'Au hasard', 'Un autre niveau'] : !bout || (numero === g.fin && suiteFin()?.quoi === 'niveau') ? ['À suivre', bout ? `Dépôt ${g.depot + 1}` : '', `${nom} ${bout ? 1 : g.rang + 1}`, `Niveaux ${numeroAffiche(g.fin + 1)} à ${numeroAffiche(g.fin + PAR_TOURNEE)}`] : null,
  };
}

function ecrireRideau([sujet, note, titre, texte, don = ''], cases = []) {
  $('rideau-sujet').textContent = sujet;
  $('rideau-note').textContent = note;
  $('rideau-titre').textContent = titre;
  $('rideau-cases').hidden = !cases.length;
  $('rideau-cases').innerHTML = cases.map((id) => `<i class="${id}"></i>`).join('');
  $('rideau-texte').textContent = texte;
  $('rideau-don').hidden = !don;
  $('rideau-don').lastElementChild.textContent = don;
}

// Le rideau tombe, ou, coupé dans les réglages (« flou »), sa fiche se pose sur l'écran flouté. Rend la main une fois tout refermé.
// « explique » et « attend » : du texte à lire, donc un toucher pour finir ; les autres se ferment seuls.
function jouerRideau({ avant, apres, icone: dessin = ICONES_MODES.jeu, cases, explique = false, attend = explique, flou = false, ensuite = null }, suite) {
  fermerRideau();
  $('rideau-icone').innerHTML = icone(dessin);
  const depart = location.hash;
  // Rien ne force le niveau suivant si le joueur est parti ailleurs entre-temps.
  suiteRideau = suite && (() => { if (location.hash === depart) suite(); });
  ecrireRideau(avant, cases);
  ficheSuivante = ensuite;
  $('rideau-explication').hidden = !explique;
  $('rideau-compris').hidden = !attend;
  const bouge = !flou && !systemeImmobile();
  $('rideau').className = `rideau${flou ? ' flou' : ''}${bouge ? ' vide' : ''}`; // « vide » : la fiche attend qu'il soit posé
  $('rideau').hidden = false;
  if (bouge) baisser($('rideau'), DUREES.baisse);
  const pose = bouge ? DUREES.baisse : 0;
  const fin = DUREES.chapitre - (bouge ? DUREES.levee : 0);
  minuteursRideau = [
    setTimeout(() => $('rideau').classList.remove('vide'), pose),
    setTimeout(passerSuite, pose + 150), // l'écran est caché ou flouté : le niveau change dessous
  ];
  if (explique) marquerVu(TUTO_SPECIAUX);
  if (attend) $('rideau').focus({ preventScroll: true });
  else minuteursRideau.push(setTimeout(() => { if (ficheSuivante) montrerSuivante(); else if (apres) ecrireRideau(apres); }, pose + (fin - pose) * 0.62), setTimeout(leverRideau, fin));
  $('rideau').classList.toggle('attend', attend);
  return new Promise((ferme) => { finRideau = ferme; });
}

// La seconde fiche annonce une nouveauté : elle reste jusqu'au toucher.
function montrerSuivante() {
  const { avant, icone: dessin, vu } = ficheSuivante;
  ficheSuivante = null;
  minuteursRideau.forEach(clearTimeout);
  passerSuite();
  immobiliser($('rideau'));
  $('rideau-icone').innerHTML = icone(dessin);
  ecrireRideau(avant);
  $('rideau-explication').hidden = true;
  $('rideau-compris').hidden = false;
  $('rideau').classList.remove('vide');
  $('rideau').classList.add('attend');
  $('rideau').focus({ preventScroll: true });
  vu();
}

function passerSuite() {
  suiteRideau?.();
  suiteRideau = null;
}

function leverRideau() {
  minuteursRideau.forEach(clearTimeout);
  passerSuite();
  $('rideau').classList.remove('attend');
  if (systemeImmobile() || $('rideau').classList.contains('flou')) { fermerRideau(); return; }
  $('rideau').classList.add('vide');
  lever($('rideau'), DUREES.levee);
  minuteursRideau = [setTimeout(fermerRideau, DUREES.levee)];
}

// Un toucher passe tout de suite, sauf quand le rideau attendait ce toucher : il se lève alors.
function toucherRideau() {
  if (ficheSuivante) montrerSuivante();
  else if ($('rideau').classList.contains('attend') && !$('rideau').classList.contains('vide')) leverRideau();
  else fermerRideau();
}

function fermerRideau() {
  minuteursRideau.forEach(clearTimeout);
  passerSuite();
  immobiliser($('rideau'));
  $('rideau').hidden = true;
  ficheSuivante = null;
  finRideau?.();
  finRideau = null;
}

// À chaque démarrage, le rideau est déjà baissé et se lève sur le jeu (décidé par Antoni). La marque vit le temps de la session :
// une page rechargée par une mise à jour, ou reprise après une autre appli, n'est pas un démarrage.
const CLE_LANCEMENT = `${CLE}-rideau`;
function baisserAuLancement() {
  let vu = '1'; // stockage refusé : il reviendrait à chaque rechargement, autant s'en passer
  try { vu = sessionStorage.getItem(CLE_LANCEMENT); sessionStorage.setItem(CLE_LANCEMENT, '1'); } catch { vu = '1'; }
  if (vu === '1' || !progression.rideauLancement || systemeImmobile() || couche.matches || $('question').open) return null;
  $('rideau').className = 'rideau vide enseigne';
  $('rideau').setAttribute('aria-label', 'Rush Parcels\u00a0: passer l’animation');
  $('rideau').hidden = false;
  return performance.now();
}
function leverAuLancement(depuis) {
  if (depuis === null || $('rideau').hidden) return; // déjà passé d'un toucher
  finRideau = () => {
    $('rideau').removeAttribute('aria-label');
    if (!$('ecran-accueil').hidden) { annoncer(); proposerInstallation(); } // les fiches attendaient derrière
  };
  const pause = Math.max(0, DUREES.pause - (performance.now() - depuis)); // le temps de lire le logo, chargement compris
  const levee = DUREES.lancement - DUREES.pause;
  minuteursRideau = [setTimeout(() => lever($('rideau'), levee), pause), setTimeout(fermerRideau, pause + levee)];
}

// Le navigateur n'annonce la fermeture d'une fiche qu'à l'image suivante. Si une autre s'ouvre avant, cette annonce
// répondrait à sa place : la précédente reçoit donc sa réponse à l'ouverture de la suivante.
let repondrePrecedente = () => {};

// Pose une question dans un panneau du jeu, à la place des fenêtres du système. Promesse de vrai seulement si le joueur accepte :
// toucher à côté, revenir en arrière ou changer d'écran vaut refus.
function demander({ medaille = null, aide = '', vers = '', info = false, erreur = false, image, sujet, note = '', titre, texte, non, oui, milieu = '', danger = false, ferme = false, app = false, cartes = [], etapes = false, jauge = null, dessinNote = '', apercu = '', caisse = '', cadeau = '', cases: bons = [], suite = '', scene = null, sauvegarde = false, nouveautes: neuves = [], resume = null, dessinCadeau = 'lightbulb', rush = false }) {
  const d = $('question');
  d.querySelector('.entete .icone')?.remove(); // pas la première venue : le cadeau et les étapes ont aussi la leur
  $('question-sujet').insertAdjacentHTML('beforebegin', icone(image));
  $('question-sujet').textContent = sujet;
  $('question-note').textContent = note; // le chiffre utile, à droite de l'étiquette
  if (dessinNote) $('question-note').insertAdjacentHTML('beforeend', icone(dessinNote));
  $('question-titre').textContent = titre;
  // Le résumé d'un jour : la date est déjà sur l'étiquette, le titre ne reste que pour le lecteur d'écran.
  $('question-titre').classList.toggle('lu', Boolean(resume || aide));
  $('question-aide').hidden = !aide;
  $('question-aide').innerHTML = aide;
  d.classList.toggle('resume', Boolean(resume));
  // Le haut de la fiche prend la couleur du tampon, avec son icône dans la pastille.
  const tamponne = ['express', 'standard', 'differe'].includes(resume?.emballe) ? resume.emballe : '';
  d.dataset.tampon = tamponne;
  if (tamponne) $('question-note').insertAdjacentHTML('afterbegin', tamponJour(tamponne));
  $('question-voile').hidden = !resume;
  $('question-resume').hidden = !resume;
  if (resume) illustrerJour(resume);
  $('question-texte').textContent = texte;
  $('question-non').textContent = non ?? '';
  $('question-non').classList.toggle('ferme', ferme);
  if (ferme) { $('question-non').insertAdjacentHTML('afterbegin', icone('lock')); $('question-non').setAttribute('aria-label', `${non}, fermée`); }
  else $('question-non').removeAttribute('aria-label');
  $('question-non').hidden = !non; // simple message : un seul bouton
  $('question-milieu').textContent = milieu;
  $('question-milieu').hidden = !milieu;
  $('question-oui').textContent = oui;
  $('question-oui').hidden = !oui; // à cartes, la réponse est la carte touchée
  $('question-cartes').hidden = !cartes.length;
  $('question-cartes').innerHTML = cartes.map((c) => `<button type="button" value="${c.id}"${c.conseille ? ' class="conseille"' : ''}${c.possible ? '' : ' disabled'}>${icone(c.image)}<b>${c.nom}</b><span>${c.reste}</span><small>${c.effet}</small></button>`).join('');
  $('question-oui').className = danger ? 'efface' : 'principal';
  $('question-non').classList.remove('coupon');
  $('question-options')?.remove(); // le rush l'ajoute à sa fiche (dessinerRush)
  $('question-oui').disabled = false; // le rush le grise quand le filtre ne laisse aucun colis
  $('question-oui').removeAttribute('aria-label');
  // La fiche du rush a ses deux gestes en bons coupés, comme les barres du jeu.
  d.classList.toggle('rush', rush);
  if (rush) {
    couper($('question-non'), icone('close'), non);
  }
  // La fiche du rush remplit elle-même sa liste, ses choix et ses boutons (dessinerRush).
  $('question-portee').hidden = !rush;
  $('question-app').hidden = !app;
  $('question-etapes').hidden = !etapes;
  d.classList.toggle('erreur', erreur);
  d.classList.toggle('medaille', Boolean(medaille));
  d.classList.toggle('anime', Boolean(medaille?.anime));
  d.classList.toggle('plusieurs', medaille?.icones.length > 1);
  $('question-medaille').hidden = !medaille;
  $('question-medaille').innerHTML = medaille ? dessinMedailles(medaille) : '';
  $('question-vers').textContent = vers;
  $('question-vers').hidden = !vers;
  $('question-info').hidden = !info;
  d.classList.toggle('annonce', Boolean(apercu));
  d.classList.toggle('trouvaille', Boolean(caisse));
  $('question-apercu').hidden = !apercu && !caisse;
  if (caisse) { $('question-apercu').className = 'caisse-trouvee'; $('question-apercu').innerHTML = caisse; }
  delete $('question-apercu').dataset.ambiance;
  if (apercu) illustrer(apercu);
  $('question-sauver').hidden = !sauvegarde;
  $('question-neuf').hidden = !neuves.length;
  $('question-neuf').innerHTML = neuves.map(([dessin, nom, detail]) => `<li><span class="haut">${icone(dessin)}</span><span class="bas"><b>${nom}</b><small>${detail}</small></span></li>`).join('');
  $('question-cadeau').hidden = !cadeau;
  $('question-cadeau').firstElementChild.outerHTML = icone(dessinCadeau);
  $('question-cadeau').lastElementChild.innerHTML = cadeau;
  d.classList.toggle('avec-bons', bons.length > 0);
  $('question-niveaux').hidden = !bons.length;
  $('question-niveaux').replaceChildren(...bons);
  $('question-suite').textContent = suite;
  $('question-suite').hidden = !suite;
  d.classList.toggle('avec-suite', Boolean(suite));
  // La scène montre le texte pas à pas ; lui reste en entier pour un lecteur d'écran.
  $('question-scene').hidden = !scene;
  $('question-texte').classList.toggle('lu', Boolean(scene));
  if (scene) animerRush(scene);
  $('question-jauge').hidden = jauge === null;
  $('question-jauge').style.setProperty('--part', jauge ?? 0);
  repondrePrecedente();
  d.returnValue = ''; // sinon un ancien « oui » resterait en mémoire
  if (!$('ecran-jeu').hidden && !$('choix-victoire').hidden && estResolu(pieces)) {
    const ici = location.hash;
    d.addEventListener('close', () => { if (location.hash === ici) enchainer(d.returnValue === 'oui' && $('question-oui').textContent === 'Continuer' ? 0 : 3000); }, { once: true });
  }
  d.showModal();
  suspendreCourse();
  return new Promise((repondre) => {
    const fermee = () => { if (!d.open) repondrePrecedente(); };
    repondrePrecedente = () => {
      d.removeEventListener('close', fermee);
      repondrePrecedente = () => {};
      repondre(d.returnValue === 'oui');
    };
    d.addEventListener('close', fermee);
  });
}

function illustrerJour({ date, plateau, bons, emballe }) {
  const cadre = $('question-resume').firstElementChild;
  const cible = cadre.firstElementChild;
  cible.dataset.ambiance = actif(progression, 'ambiance', acquis()).id;
  montrerApercu(1, cible, undefined, undefined, [plateau ?? colisDu(colis, date)]);
  cadre.querySelector('.emballage')?.remove();
  // Le plateau arrive emballé : un appui le découvre, un autre le remballe.
  const dire = (ouvert) => { $('question-voile').textContent = ouvert ? 'Appuie pour remettre le carton' : 'Appuie sur le colis pour voir le plateau'; };
  cadre.insertAdjacentHTML('beforeend', `<button type="button" class="emballage ${emballe}" aria-pressed="false" aria-label="Voir le plateau"><span>${tamponJour(emballe)}<b>${MOTS_JOUR[emballe]}</b></span></button>`);
  cadre.lastElementChild.addEventListener('click', (e) => { const b = e.currentTarget; b.setAttribute('aria-pressed', String(b.classList.toggle('ouvert'))); dire(b.classList.contains('ouvert')); });
  dire(false);
  $('question-resume').lastElementChild.innerHTML = bons.map(([valeur, nom]) => `<li><span class="haut">${valeur}</span><span class="bas">${nom}</span></li>`).join('');
}

// La fiche d'un jour livré. Seul le meilleur score est gardé, pas les coups joués : le plateau montré est celui du départ.
async function ficheJour(date, coups = progression.jour[date], gain = gainsParJour(progression, colis, dateParis(new Date()))[date]) {
  const min = colisDu(colis, date).m;
  // « Vendredi 8 janvier » : le mois en toutes lettres, comme la maquette choisie.
  const sujet = `${libelleDate(date).split(' ')[0]} ${Number(date.slice(8))} ${libelleMois(date).split(' ')[0].toLowerCase()}`;
  const note = tampon(coups, min).nom;
  const bons = [
    [coups, coups > 1 ? 'tes coups' : 'ton coup'],
    ...(progression.masquer ? [] : [[min, 'minimum']]),
    ...bonUsage(`jour/${date}`),
    ...(gain ? [[pastillesGain(gain), `gagné<span class="lu">\u00a0: ${motsGain(gain)}</span>`]] : []),
  ];
  const ferme = solutionFermee(coups, min);
  await demander({ image: 'calendar_today', sujet, note, titre: `${sujet}, ${note}`, texte: '', non: 'Solution', ferme, oui: 'Fermer', resume: { date, bons, emballe: tampon(coups, min).id } });
  if ($('question').returnValue !== 'non') return;
  if (ferme) return direFermee(!jourOuvert(date, dateParis(new Date())));
  solutionDe = date;
  location.hash = `jour/${date}`;
}
const MOTS_JOUR = { express: 'Express', standard: 'Standard', differe: 'Différé', rate: 'Raté', manque: 'Manqué', paye: 'Payé' };
// La fiche d'un jour sans tampon. Minimum masqué : le minimum n'est pas dit.
async function fichePerdu(date, paye = progression.payes.includes(date)) {
  const sujet = `${libelleDate(date).split(' ')[0]} ${Number(date.slice(8))} ${libelleMois(date).split(' ')[0].toLowerCase()}`;
  const etat = paye ? 'paye' : jourPerdu(progression, date) ? 'rate' : 'manque';
  const mot = MOTS_JOUR[etat];
  const bons = [
    paye ? ['1', 'spécial payé'] : [`${essaisFaits(progression, date)} / ${ESSAIS_PAR_JOUR}`, 'essais'],
    ...(progression.masquer ? [] : [[colisDu(colis, date).m, 'minimum']]),
  ];
  const ferme = solutionFermee(undefined, 0); // pas de tampon, donc pas d'Express
  await demander({ image: 'calendar_today', sujet, note: mot, titre: `${sujet}, ${mot}`, texte: '', non: 'Solution', ferme, oui: 'Fermer', resume: { date, bons, emballe: etat } });
  if ($('question').returnValue !== 'non') return;
  if (ferme) return direFermee(!jourOuvert(date, dateParis(new Date())));
  solutionDe = date;
  location.hash = `jour/${date}`;
}

// La fiche du « ? » : les tampons et les jours sans. L'indice spécial reste un mystère tant qu'on n'en a jamais reçu.
function ficheAide(p = progression) {
  const ouverts = speciauxOuverts(p);
  const lignes = (titre, rangs) => `<h3>${titre}</h3><ul>${rangs.map(([id, nom, texte]) => `<li class="${id}"><span class="marque" aria-hidden="true">${tamponJour(id)}</span><b>${nom}</b><span>${texte}</span></li>`).join('')}</ul>`;
  const aide = '<p class="mode">Un nouveau colis chaque jour, le même pour tout le monde. Sors-le en un minimum de coups\u00a0: il durcit du lundi au samedi, le dimanche souffle.</p>'
    + lignes('Les tampons', [['express', 'Express', 'au minimum de coups'], ['standard', 'Standard', 'minimum + un quart (2 au moins)'], ['differe', 'Différé', 'au-delà']])
    + lignes('Sans tampon', [['rate', 'Raté', 'les essais sont partis'], ['manque', 'Manqué', 'le jour a passé sans toi'], ...(ouverts ? [['paye', 'Payé', 'sauvé avec un indice spécial']] : [])])
    + `<p>${ouverts ? 'Le mystère, c’était l’indice spécial\u00a0: il rachète deux jours ratés ou manqués au plus.' : 'Un truc mystère pourra t’être utile plus tard…'}</p>`;
  return demander({ image: 'calendar_today', sujet: 'Colis du jour', note: `${ESSAIS_PAR_JOUR} essais par jour`, titre: 'Comment ça marche', texte: '', aide, oui: 'Fermer' });
}

let solutionDe = ''; // le jour dont on vient revoir la solution : il s'ouvre même fermé au jeu

// Le premier plateau du mode ; les défis reprennent des plateaux connus, leur icône en dit plus.
function illustrer(id) {
  const cible = $('question-apercu');
  if (typeof id === 'object') { // un article de la collection, porté sur le prochain plateau avec le reste de la tenue
    const tenue = (cle) => id[cle] ?? actif(progression, cle, acquis()).id;
    cible.className = 'apercu porte ambiance';
    cible.dataset.ambiance = tenue('ambiance');
    montrerApercu(suivantDe('jeu'), cible, tenue('caisse'), tenue('colis'));
    return;
  }
  const lot = { palettes, fragiles, doubles }[id];
  cible.className = lot ? 'apercu' : 'grande-icone';
  if (lot) montrerApercu(1, cible, undefined, undefined, lot); else cible.innerHTML = icone(palier(id).icone);
}

const APPUIS_LONGS = { court: 350, normal: 500, long: 800 };
// La réf que porte une caisse du plateau, s'il y en a une : le même tirage que pour la dessiner.
function refSous(i) {
  const p = pieces[i];
  if (p.fixe || estExpress(p) || relecture || $('question').open) return undefined;
  const caisse = actif(progression, 'caisse', acquis()).id;
  return refDe(caisse, p.long, variantes(pieces, actuel().g, caisse)[i]);
}

let refsEnAttente = []; // trouvées au camion ou en Sans faute : leur fiche attend la fin, le temps ou la série ne s'arrête pas
async function regarder(i) {
  const ref = refSous(i);
  if (!ref) return;
  const neuve = !progression.refs.includes(ref.id);
  if (neuve) { progression = trouver(progression, ref.id); sauver(); effet('glisse', progression); }
  if (mode !== 'course' && mode !== 'sans') { await direRef(ref, neuve); return; }
  if (neuve) refsEnAttente.push(ref);
}

async function direRef(ref, neuve) {
  const { nom, texte } = raconter(progression, ref);
  if (neuve && progression.discretes) {
    if (!await discret(`Réf trouvée\u00a0: ${nom}`)) return true;
  }
  await demander({
    image: 'movie', sujet: neuve ? 'Réf trouvée' : 'Réf déjà trouvée', note: `${progression.refs.length} / ${REFS.length}`, titre: nom, texte,
    caisse: dessinCaisse(ref.famille, ref.long, ref.variante, false), jauge: progression.refs.length / REFS.length, non: 'Mes réfs', oui: 'Continuer',
  });
  if ($('question').returnValue !== 'non') return true;
  voirMedaille(idUnivers(ref.univers));
  return false;
}

// Le glissement suit le doigt entre les deux butées, puis la pièce se cale sur la case la plus proche.
function brancher(bouton, i) {
  let geste = null;
  let touche = -Infinity; // moment de la dernière touche sans glissement, pour reconnaître la seconde
  // Deux touches rapprochées : la pièce file, en un coup, si sa destination ne fait aucun doute ; sinon elle le montre.
  const toucher = (moment) => {
    const seconde = moment - touche < 400;
    touche = seconde ? -Infinity : moment; // -Infinity : sinon une seule touche juste après l’ouverture compterait double
    if (!seconde || !progression.double) return false;
    const delta = filer(pieces, i);
    if (!deltasPermis(i).includes(delta)) {
      bouton.classList.remove('refus');
      void bouton.offsetWidth; // relance l'animation si la précédente n'est pas finie
      bouton.classList.add('refus');
      return false;
    }
    tenter(i, delta);
    return true;
  };
  bouton.addEventListener('animationend', (e) => { if (e.animationName === 'refus') bouton.classList.remove('refus'); });
  // Appui long sans bouger : la caisse est peut-être une réf. Le geste s'arrête là, il ne coûte aucun coup.
  let appui = 0;
  let immobile = () => true;
  const lacherAppui = () => { clearTimeout(appui); appui = 0; };
  bouton.addEventListener('contextmenu', (e) => e.preventDefault()); // sur Android, l'appui long ouvrirait le menu du navigateur
  bouton.addEventListener('pointerdown', (e) => {
    if (geste) return;
    const depart = [e.clientX, e.clientY];
    immobile = (f) => Math.hypot(f.clientX - depart[0], f.clientY - depart[1]) <= 10;
    appui = setTimeout(() => {
      if (!refSous(i)) return; // caisse ordinaire : rien ne se passe
      geste = null;
      touche = -Infinity;
      bouton.classList.remove('glisse');
      bouton.style.transform = '';
      regarder(i);
    }, APPUIS_LONGS[progression.appui]);
    const deltas = deltasPermis(i);
    geste = {
      id: e.pointerId,
      origine: pieces[i].vertical ? e.clientY : e.clientX,
      min: Math.min(0, ...deltas),
      max: Math.max(0, ...deltas),
      pas: $('plateau').clientWidth / 6,
      ecart: 0,
    };
    bouton.setPointerCapture(e.pointerId);
    bouton.classList.add('glisse');
  });
  bouton.addEventListener('pointermove', (e) => {
    if (e.pointerId !== geste?.id) return;
    if (!immobile(e)) lacherAppui();
    // Plateau retourné en mode gaucher : la caisse suit le doigt si l’écart horizontal est inversé.
    const d = pieces[i].vertical ? e.clientY - geste.origine : (e.clientX - geste.origine) * (progression.gaucher ? -1 : 1);
    geste.ecart = Math.max(geste.min * geste.pas, Math.min(geste.max * geste.pas, d));
    bouton.style.transform = pieces[i].vertical ? `translateY(${geste.ecart}px)` : `translateX(${geste.ecart}px)`;
  });
  const lacher = (e) => {
    lacherAppui();
    if (e.pointerId !== geste?.id) return;
    const delta = e.type === 'pointerup' ? Math.round(geste.ecart / geste.pas) : 0;
    const surPlace = e.type === 'pointerup' && Math.abs(geste.ecart) < geste.pas / 4;
    const { ecart } = geste;
    geste = null;
    bouton.classList.remove('glisse');
    bouton.style.transform = '';
    if (surPlace && delta === 0 && toucher(e.timeStamp)) return;
    lache = ecart;
    if (deltasPermis(i).includes(delta)) tenter(i, delta);
    else dessiner();
    lache = 0;
  };
  bouton.addEventListener('pointerup', lacher);
  bouton.addEventListener('pointercancel', lacher);
  bouton.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.repeat) { e.preventDefault(); regarder(i); return; } // au clavier, Entrée remplace l'appui long
    const sens = (pieces[i].vertical ? { ArrowUp: -1, ArrowDown: 1 } : progression.gaucher ? { ArrowLeft: 1, ArrowRight: -1 } : { ArrowLeft: -1, ArrowRight: 1 })[e.key];
    if (!sens) return;
    e.preventDefault();
    if (deltasPermis(i).includes(sens)) tenter(i, sens);
  });
}

function montrerEtapes() {
  const mien = tempsDe(cleCamion(), course.serie);
  tracer('etapes', pisteCourse(course.rang, parColis(course.temps), course.tirage.length, course.rates), mien ? `Ton record\u00a0: ${duree(mien)}` : '');
}

const record = (o, n) => (tempsDe(o, n) ? duree(tempsDe(o, n)) : 'aucun');

function arreterCourse() {
  $('decompte').hidden = true;
  clearInterval(course?.montre);
  clearTimeout(course?.suite);
  clearTimeout(minuteurRate);
}

function partir() {
  arreterCourse();
  course = { cle: cleCamion(), lot: defiDe('chrono').niveaux, serie: serieChoisie, tirage: defiDe('chrono').series[serieChoisie - 1], rang: 0, temps: [], rates: [], arret: false, debut: null, ecoule: 0, fini: null }; // debut : posé une fois le rideau levé ; ecoule : temps déjà couru avant une pause
  chiffrer('temps', duree(0));
  if (location.hash !== '#course') { location.hash = 'course'; return; }
  adresseDite = ''; // depuis l'arrivée, l'adresse ne change pas : on relance l'écran, et le lecteur d'écran l'annonce
  naviguer();
}

const enAttente = () => mode === 'course' && course?.fini === null && course.debut === null;

// Le plateau reste caché pendant le décompte, au départ comme à la reprise (décidé par Antoni) : coucher et redresser son téléphone donnerait sinon du temps gratuit pour réfléchir. Le temps part une fois le rideau levé.
function decompter(reste = 3) {
  immobiliser($('decompte'));
  $('decompte').classList.remove('pause');
  $('decompte').hidden = false;
  if (reste > 0) {
    $('decompte').innerHTML = `<b>${reste}</b>`;
    if (reste === 3) dessiner(); // retire la main sur les caisses, boutons de la partie compris
    course.suite = setTimeout(() => decompter(reste - 1), 800);
    return;
  }
  $('decompte').innerHTML = '<span class="lu">C’est parti</span>'; // le rideau levé le dit aux autres
  if (!sansMouvement()) lever($('decompte'), DUREES.camion, { petit: true });
  course.suite = setTimeout(() => {
    immobiliser($('decompte'));
    $('decompte').hidden = true;
    course.debut = performance.now() - course.ecoule;
    dessiner(); // rend la main
  }, sansMouvement() ? 0 : DUREES.camion);
}

// Écran couché (iPhone ou onglet : l'appli installée sur Android reste en portrait). Même condition que le rideau, dans css/style.css.
const couche = matchMedia('(orientation: landscape) and (max-height: 500px) and (pointer: coarse)');

const enSerie = () => enPartie() && mode === 'course' && course?.fini === null;
// Tout ce qui empêche de jouer arrête le chrono : téléphone couché, fiche ouverte, appli en arrière-plan (décidé par Antoni).
const empeche = () => couche.matches || $('question').open || document.visibilityState !== 'visible';
function suspendreCourse() {
  $('pause').hidden = !enSerie();
  if (!enSerie()) return;
  clearTimeout(course.suite);
  if (course.debut !== null) {
    course.ecoule = performance.now() - course.debut;
    course.debut = null;
  }
  $('pause-temps').textContent = duree(course.ecoule);
  chiffrer('temps', duree(course.ecoule));
  if (course.arret) return; // colis raté : déjà arrêté, il n'y a plus rien à chercher sur le plateau
  // Le plateau se cache : le voir en pause donnerait du temps gratuit pour réfléchir.
  immobiliser($('decompte'));
  $('decompte').innerHTML = `<span>${icone('pause')}<b>En pause</b></span>`;
  $('decompte').classList.add('pause');
  $('decompte').hidden = false;
  dessiner();
}

function reprendreCourse() {
  if (!enSerie() || course.arret || course.enPause || empeche()) return; // arrêté sur un raté : c'est « Continuer » qui relance ; en pause, « Reprendre »
  clearTimeout(course.suite);
  if (estResolu(pieces)) colisSuivant(); // couché juste après une sortie : le suivant n'était pas encore arrivé
  decompter();
}

// « Pause » au bouton (demande d'Antoni, sans limite) : comme un appel, mais seul « Reprendre » relance.
function basculerPause() {
  if (!enSerie() || course.arret) return;
  course.enPause = !course.enPause;
  if (course.enPause) suspendreCourse(); else reprendreCourse();
  dessiner();
}

// Tant que le rideau est baissé, le geste retour du téléphone ne fait rien (demande d'Antoni). Sur Android, le guetteur l'avale ;
// ailleurs, une entrée de plus dans l'historique, à la même adresse, encaisse le recul, et on la remet à chaque fois.
let adresseGardee = '';
function poserGarde() {
  noterPas(); // avant la garde : l'écran du dessous garde son propre compte
  if (history.state === null) history.replaceState({ pas }, ''); // l'accueil : sans état, un recul y passerait pour une nouvelle adresse
  if (!history.state?.garde) history.pushState({ pas, garde: true }, '', location.href);
  adresseGardee = location.href;
}
function encaisserRecul() {
  // Sans état : une nouvelle adresse (« Enchaîner seul »), pas un retour.
  if (!couche.matches || history.state === null || history.state.garde) return;
  if (location.href !== adresseGardee) {
    // Deux gestes d'un coup : on est déjà un écran plus loin, il faut aussi remettre celui d'où l'on vient.
    const ici = pasIci() ?? null;
    pas = ici === null ? null : ici + 1; // comme dans noterPas
    history.pushState({ pas }, '', adresseGardee);
  }
  poserGarde();
}

function suivreCouche() {
  if (couche.matches) {
    suspendreCourse();
    poserGarde();
  } else {
    if (history.state?.garde) history.back(); // même adresse : l'écran ne change pas
    reprendreCourse();
  }
  guetterRetour();
}

// Au camion, une caisse fragile mal jouée fait rater le colis : pénalité, chrono arrêté jusqu'à « Continuer » (décidé par Antoni).
// Chercher une sortie peut prendre plus d'une seconde sur un téléphone : on attend que la caisse ait fini de glisser, et le chrono
// s'arrête à l'instant du coup, pas à celui de la réponse. Un « Annuler » touché entre-temps ne rattrape rien.
let minuteurRate = 0;
function guetterRate() {
  clearTimeout(minuteurRate);
  const [position, rang, ecoule] = [pieces, course.rang, performance.now() - course.debut];
  minuteurRate = setTimeout(() => {
    if (mode !== 'course' || course.rang !== rang || course.arret || course.fini || resoudre(position)) return;
    clearTimeout(course.suite); // téléphone couché juste après le coup : le décompte n'a plus lieu d'être
    $('decompte').hidden = true;
    pieces = position;
    course.rates.push(rang + 1);
    compter((c) => ajouter(c, 'camionRates'));
    course.ecoule = Math.round(ecoule) + PENALITE;
    course.temps.push(course.ecoule - course.temps.reduce((n, x) => n + x, 0));
    course.debut = null;
    course.arret = true;
    chiffrer('temps', duree(course.ecoule));
    $('pause-temps').textContent = duree(course.ecoule);
    montrerEtapes();
    conseil = { image: 'wine_bar', titre: `Colis raté · +${PENALITE / 1000} s`, texte: 'La caisse fragile ne bouge qu’une fois. Ainsi placée, elle bloque le colis.' };
    dessiner();
    if (!couche.matches && !$('question').open) $('continuer').focus({ preventScroll: true });
  }, 300);
}

function continuerCourse() {
  if (!course?.arret) return;
  course.arret = false;
  effacerIndice();
  if (course.rang === course.tirage.length - 1) { arriver(course.ecoule); return; }
  colisSuivant();
  decompter();
}

function colisSuivant() {
  course.rang += 1;
  montrerEtapes();
  commencer(course.rang);
}

// Colis suivant après la sortie du précédent ; au cinquième, le temps est arrêté et comparé au record.
function avancer() {
  // Le temps de ce colis seul : le total, moins ceux d'avant.
  const total = Math.round(performance.now() - course.debut);
  course.temps.push(total - course.temps.reduce((n, x) => n + x, 0));
  if (course.rang < course.tirage.length - 1) {
    course.suite = setTimeout(colisSuivant, 450);
    return;
  }
  arriver(total);
}

function arriver(total) {
  arreterCourse();
  const cle = cleSerie(course.cle, course.serie);
  const avant = progression.series[cle] ?? 0;
  const notee = noterSerie(progression, cle, total, course.rates);
  if (notee !== progression) {
    progression = notee;
    sauver();
  }
  const cadeaux = progression.cadeaux.length;
  if (!course.rates.length) progression = offrir(progression, 'chrono');
  const offerts = progression.cadeaux.length > cadeaux ? INDICES_OFFERTS : 0;
  if (offerts) sauver();
  course.fini = { temps: total, avant, offerts };
  chiffrer('temps', duree(total)); // la dernière lecture du chronomètre peut avoir un quart de seconde de retard
  dessiner();
  setTimeout(annoncer, patience(900 + dureeSortie()));
}

const nomMode = () => ONGLETS.find(([id]) => id === onglet)[1];

// Les quatre modes à niveaux, pour le camion et pour « Sans faute ».
function montrerOnglets(suite) {
  if (!modeOuvert(onglet)) onglet = 'tournees';
  $('onglets').replaceChildren(...ONGLETS.map(([id, nom]) => {
    const b = document.createElement('button');
    b.type = 'button';
    couper(b, icone(modeOuvert(id) ? ICONES_ONGLETS[id] : 'lock'), nom);
    b.disabled = !modeOuvert(id);
    b.setAttribute('aria-pressed', String(id === onglet));
    b.addEventListener('click', () => { onglet = id; serieChoisie = null; suite(); });
    return b;
  }));
}

// Les trois dépôts d'un défi, en onglets de dossier sur sa fiche.
function montrerLots(quel, suite) {
  const champ = quel === 'sans' ? 'lotSans' : 'lotChrono';
  montrerIntercalaires(`depots-${quel}`, LOTS.map(nomLot), lotVoulu(quel) - 1, (i) => i > 0 && !depotAccessible(2), async (i) => {
    if (i > 0 && !depotAccessible(2)) { await direDepotFerme(2); return false; }
    progression = { ...progression, [champ]: LOTS[i] };
    serieChoisie = null;
    sauver();
    suite();
    return true;
  });
}

function afficherChrono() {
  const { niveaux: lot, series: liste } = defiDe('chrono');
  const cle = cleCamion();
  // La première série pas encore courue est proposée d'office ; quand toutes le sont, la première à refaire sans raté.
  const ouvert = ouvertes('chrono');
  if (serieChoisie > ouvert) serieChoisie = null;
  const libres = liste.slice(0, ouvert);
  serieChoisie ??= libres.findIndex((_, i) => !tempsDe(cle, i + 1) && !rateeDe(cle, i + 1)) + 1 || libres.findIndex((_, i) => !tempsDe(cle, i + 1)) + 1 || 1;
  const bouton = (classe, choisi, clic) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = classe;
    b.setAttribute('aria-pressed', String(choisi));
    b.addEventListener('click', () => { clic(); afficherChrono(); });
    return b;
  };
  montrerOnglets(afficherChrono);
  montrerLots('chrono', afficherChrono);
  $('series').replaceChildren(...liste.map((_, i) => {
    const n = i + 1;
    if (n > ouvert) {
      const ferme = document.createElement('button');
      ferme.type = 'button';
      ferme.className = 'verrou';
      ferme.innerHTML = `<small></small><b>${icone('lock')}</b>`;
      ferme.setAttribute('aria-label', `Série ${n}, fermée`);
      ferme.addEventListener('click', () => direSeriesFermees('chrono', n));
      return ferme;
    }
    const ratee = rateeDe(cle, n);
    const b = bouton(tempsDe(cle, n) ? 'fait' : ratee ? 'ratee' : '', n === serieChoisie, () => { serieChoisie = n; });
    const gros = document.createElement('b');
    gros.textContent = n;
    b.append(gros);
    const petit = document.createElement('small'); // le bandeau de la case, vide tant que la série n'est pas courue
    if (tempsDe(cle, n) || ratee) petit.textContent = duree(tempsDe(cle, n) ?? ratee.t);
    b.append(petit);
    if (ratee) b.insertAdjacentHTML('beforeend', `<span class="cinq" aria-hidden="true">${[1, 2, 3, 4, 5].map((k) => (ratee.r.includes(k) ? `<i class="manque">${CROIX}</i>` : '<i></i>')).join('')}</span>`);
    b.setAttribute('aria-label', `Série ${n}, ${tempsDe(cle, n) ? `temps ${record(cle, n)}` : ratee ? `${ratee.r.length} colis raté${ratee.r.length > 1 ? 's' : ''}, temps ${duree(ratee.t)} non retenu` : 'pas encore courue'}`);
    return b;
  }));
  const temps = liste.map((_, i) => tempsDe(cle, i + 1));
  const faits = temps.filter(Boolean);
  const meilleur = Math.min(...faits);
  $('bilan-series').textContent = faits.length;
  $('mode-series').textContent = nomMode();
  $('avancee-chrono').replaceChildren(...temps.map((t, i) => {
    const c = caseAvancee(t ? 'livre' : rateeDe(cle, i + 1) ? 'manque' : i + 1 === serieChoisie ? 'suivant' : '');
    if (c.className === 'manque') c.innerHTML = CROIX;
    return c;
  }));
  $('temps-chrono').hidden = !faits.length;
  if (faits.length) {
    $('chrono-meilleur').textContent = `${duree(meilleur)} · série ${temps.indexOf(meilleur) + 1}`;
    $('chrono-cumul').textContent = duree(faits.reduce((a, b) => a + b));
  }
  $('ligne-minimums').hidden = progression.masquer;
  $('chrono-minimums').textContent = `${liste[serieChoisie - 1].map((n) => lot[n - 1].m).join(' · ')} coups`;
  $('guide-chrono').hidden = progression.vus.includes('chrono');
  $('texte-chrono').textContent = TEXTES.chrono;
  $('nom-serie').textContent = serieChoisie;
  $('ligne-temps').hidden = !tempsDe(cle, serieChoisie);
  $('chrono-record').textContent = record(cle, serieChoisie);
}

// L'écran sous les réglages : leur flèche y retourne.
let ecranVu = null;
let dessous = 'accueil';

// En haut : la flèche sur tout écran sauf l'accueil (demande d'Antoni), la maison seulement si elle mène ailleurs qu'elle.
function montrerSorties() {
  const accueil = !$('ecran-accueil').hidden;
  $('retour').hidden = accueil;
  const ailleurs = !$('ecran-jeu').hidden ? Boolean(relecture) || (!tirage && !aQuitter())
    : !$('ecran-atelier').hidden || (!$('ecran-reglages').hidden && dessous !== 'accueil');
  $('maison').hidden = accueil || !ailleurs;
  // Pas de roue pendant une série ni un parcours (demande d'Antoni) : passer par les réglages les faisait perdre.
  const mission = !$('ecran-jeu').hidden && (mode === 'course' || mode === 'sans') && aQuitter();
  $('ouvrir-reglages').style.visibility = mission || !$('ecran-reglages').hidden ? 'hidden' : 'visible';
}

// Geste retour du téléphone : depuis une partie, il mène à l'accueil (demande d'Antoni).
// Chaque entrée de l'historique note à combien de pas derrière elle se trouve l'accueil (null : on est arrivé droit sur un écran).
let pas = null;
const pasIci = () => (location.hash.length < 2 ? 0 : history.state?.pas);
function noterPas() {
  // Rien à écrire sur l'accueil : au lancement, cela effacerait l'adresse d'un écran demandé au même instant.
  if (pasIci() === undefined) history.replaceState({ pas: pas === null ? null : pas + 1 }, '');
  pas = pasIci();
}

const VUES = ['jouer', 'defis', 'suivi'];
function ouvrirVue(nom) {
  vueAccueil = nom;
  montrerVue();
  guetterRetour();
}
// Au doigt seulement : à la souris, un glissement finirait en clic sur la carte.
function glisserEcran(e, faire) {
  let depart = null;
  e.addEventListener('pointerdown', (x) => { depart = x.pointerType === 'mouse' ? null : [x.clientX, x.clientY]; });
  e.addEventListener('pointercancel', () => { depart = null; });
  e.addEventListener('pointerup', (x) => {
    if (!depart) return;
    const [dx, dy] = [x.clientX - depart[0], x.clientY - depart[1]];
    depart = null;
    if (Math.abs(dx) > 60 && Math.abs(dx) > 2 * Math.abs(dy)) faire(sensGlisse(dx));
  });
}

let quitte = false; // retour déjà accepté : ne pas reposer la question en chemin
function allerAccueil() {
  // Revenir sur l'accueil déjà ouvert plutôt qu'en ajouter un : de là, un second retour quitte le jeu.
  if (pas) { quitte = true; history.go(-pas); }
  else { history.replaceState({ pas: 0 }, '', location.pathname); naviguer(); }
}

// Rush d'amélioration : les colis sans Express d'un chapitre, à la suite. Un colis passé reste à améliorer.
const sansExpress = (prefixe, t) => Array.from({ length: t.fin - t.debut + 1 }, (_, i) => t.debut + i).filter((n) => progression[MODES[prefixe].champ][n] > MODES[prefixe].niveau(n).m);
function chapitreDe(prefixe, chapitreVoulu) {
  const debut = (chapitreVoulu - 1) * PAR_TOURNEE + 1;
  return { debut, fin: Math.min(debut + PAR_TOURNEE - 1, MODES[prefixe].total()) };
}

function lancerRush(prefixe, numeroChapitre, choix = { toutes: false, filtre: '', facile: false, court: false }) {
  const chapitre = choix.chapitre ?? numeroChapitre;
  let colis = colisRush(prefixe, chapitre, choix);
  if (choix.court && colis.length > RUSH_COURT) {
    // Tirage au lancement, remis dans l'ordre choisi.
    const tires = new Set([...colis].map((n) => [Math.random(), n]).sort((a, b) => a[0] - b[0]).slice(0, RUSH_COURT).map(([, n]) => n));
    colis = colis.filter((n) => tires.has(n));
  }
  const scores = progression[MODES[prefixe].champ];
  rush = { prefixe, chapitre, choix, colis, rang: 0, avant: Object.fromEntries(colis.map((n) => [n, scores[n]])) };
  oublierPartie(); // un colis commencé ailleurs fausserait le départ
  location.hash = `rush/${prefixe}/${colis[0]}`;
}

function avancerRush() {
  if (rush.rang + 1 >= rush.colis.length) { bilanRush = rush; quitterRush(); return; }
  rush.rang += 1;
  oublierPartie();
  // Un seul pas dans l'historique pour tout le rush : la page du chapitre reste juste derrière.
  history.replaceState(history.state, '', `#rush/${rush.prefixe}/${rush.colis[rush.rang]}`);
  naviguer();
}

function quitterRush() {
  chapitreVise = rush.chapitre;
  if (!pas) { location.hash = MODES[rush.prefixe].retour; return; }
  quitte = true;
  history.back();
}

async function direBilanRush() {
  const { prefixe, chapitre: voulu, colis, choix } = bilanRush;
  bilanRush = null;
  const gagnes = colis.filter((n) => progression[MODES[prefixe].champ][n] <= MODES[prefixe].niveau(n).m).length;
  const t = choix.toutes ? bornes(progression.depot) : chapitreDe(prefixe, voulu);
  const taille = t.fin - t.debut + 1;
  const reste = colisRush(prefixe, voulu, choix).length;
  const express = Object.entries(progression[MODES[prefixe].champ]).filter(([n, c]) => n >= t.debut && n <= t.fin && c <= MODES[prefixe].niveau(Number(n)).m).length;
  compter((c) => ajouter(ajouter(c, 'rushs'), 'rushExpress', gagnes));
  sauver();
  const refaire = await demander({
    image: 'stars', sujet: 'Rush terminé', jauge: express / taille,
    titre: `${gagnes || 'Aucun'} Express gagné${gagnes > 1 ? 's' : ''} sur ${colis.length}`,
    texte: `${choix.toutes ? `Dépôt ${progression.depot}` : `${GROUPES[prefixe]} ${rangChapitre(voulu)}`}\u00a0: ${express} Express sur ${taille}.`,
    ...(reste ? { non: 'Fermer', oui: 'Refaire le rush' } : { oui: 'Fermer' }),
  });
  if (refaire && reste) lancerRush(prefixe, voulu, choix);
}

const enPartie = () => !$('ecran-jeu').hidden;
const ABANDON = { image: 'timer', sujet: 'Le camion part', titre: 'Abandonner la série\u00a0?', texte: 'Le temps de cette série est perdu.', non: 'Continuer', oui: 'Abandonner' };
const abandonSans = () => ({ image: 'local_fire_department', sujet: 'Sans faute', titre: 'Abandonner le parcours\u00a0?', texte: `Il se termine à ${parcours[cleSans()]?.n ?? 0} colis. Les vies restantes sont perdues.`, non: 'Continuer', oui: 'Abandonner' });
const REGLES_SANS = { image: 'local_fire_department', sujet: 'Sans faute', titre: 'Les règles', texte: '', oui: 'Reprendre', nouveautes: [['bolt', 'Tous en Express', 'Ni Annuler, ni indice, ni Recommencer'], ['local_fire_department', 'Trois vies', 'La troisième ramène au premier colis'], ['logout', 'D’une traite', 'Abandonner ou fermer l’appli termine le parcours']] };
// Un plateau se quitte avec une question tant que la partie n'est pas finie, même sans coup joué (demande d'Antoni).
function aQuitter() {
  if (!enPartie() || relecture) return false;
  if (mode === 'course') return course?.fini === null;
  const p = mode === 'sans' ? parcours[cleSans()] : null;
  return p ? p.vies > 0 : !estResolu(pieces) && !perdu();
}
const ficheAbandon = () => (mode === 'course' ? ABANDON : abandonSans());
// Accueil, la liste du mode, ou reprendre. « Au hasard » n'a pas de liste.
function ficheSortie() {
  const partie = enRush ? { ...FICHE_PARTIE, titre: 'Arrêter le rush\u00a0?', texte: 'Tes scores sont gardés.' }
    : mode === 'jour' ? { ...FICHE_PARTIE, titre: 'Quitter le colis du jour\u00a0?' } : FICHE_PARTIE;
  const defi = mode === 'course' || mode === 'sans';
  return { ...(defi ? ficheAbandon() : partie), non: 'Accueil', milieu: tirage ? '' : mode === 'jour' ? 'Calendrier' : defi ? 'Les séries' : 'Chapitres', oui: 'Reprendre' };
}
// « Les séries », après un colis raté au « Sans faute », termine le parcours : la fiche courte prévient.
const quitterVers = async (partir) => { if (!aQuitter() || await demander(ficheAbandon())) partir(); };

// Les spéciaux ne sont pas nommés tant qu'ils sont inconnus.
const ficheSansPopup = (connu) => ({ image: 'lightbulb', sujet: 'Indices', titre: 'Plus de pop-up d’indice\u00a0?',
  texte: `L’indice partira dès que tu touches le bouton${connu ? '\u00a0: un spécial d’abord, un normal si l’Express est déjà perdu' : ''}.`, non: 'Garder le pop-up', oui: 'D’accord' });
const FICHE_PARTIE = { image: 'package_2', sujet: 'Partie en cours', titre: 'Quitter ce niveau\u00a0?', texte: 'Ta partie est gardée.' };
// La liste d'où vient le plateau. Elle prend sa place dans l'historique : le geste retour n'y ramène pas une partie quittée.
function versListe() {
  if (enRush) { quitterRush(); return; }
  if (mode === 'course') serieChoisie = course.serie;
  history.replaceState(history.state, '', `#${MODES[mode].retour}`);
  naviguer();
}
async function quitterPartie() {
  if (!aQuitter()) { allerAccueil(); return; }
  await demander(ficheSortie());
  const choix = $('question').returnValue;
  if (choix === 'non') allerAccueil();
  else if (choix === 'milieu') versListe();
  else {
    // Au camion, « Reprendre » lève aussi la pause (demande d'Antoni) ; toucher à côté la laisse.
    if (choix === 'oui' && mode === 'course' && course?.enPause) basculerPause();
    guetterRetour();
  }
}

// Android : le guetteur reçoit le geste avant l'historique, que Chrome refuse de laisser manipuler sans un toucher.
// Au doigt seulement : sur PC, il prendrait aussi la touche Échap.
let guetteur = null;
function guetterRetour() {
  guetteur?.destroy();
  guetteur = null;
  if (couche.matches && 'CloseWatcher' in window) {
    guetteur = new CloseWatcher();
    guetteur.onclose = guetterRetour;
    return;
  }
  const ailleurs = !$('ecran-accueil').hidden && vueAccueil !== 'jouer'; // Missions ou Bureau : le geste ramène d'abord à Quai
  if (!(enPartie() || ailleurs) || !('CloseWatcher' in window) || !matchMedia('(pointer: coarse)').matches) return;
  guetteur = new CloseWatcher();
  guetteur.onclose = () => { guetteur = null; if (enPartie()) quitterPartie(); else ouvrirVue('jouer'); };
}

// Ailleurs (iPhone, bouton du navigateur) : on a déjà reculé d'un pas. Rend « vrai » si la partie garde la main.
function retenirRecul(adresse) {
  if (quitte) { quitte = false; return false; }
  const ici = pasIci() ?? null; // nul : une nouvelle entrée, donc pas un retour
  if (pas === null || ici === null || ici >= pas || !enPartie() || (ici === 0 && !aQuitter())) return false;
  if (!aQuitter()) { pas = ici; allerAccueil(); return true; }
  history.pushState({ pas: ici + 1 }, '', adresse);
  pas = history.state.pas;
  if ($('question').open) $('question').close(); else quitterPartie();
  return true;
}

let adresseDite = null; // null : premier affichage, le navigateur lit déjà la page

function naviguer() {
  noterPas();
  const chemin = location.hash.slice(1).split('/');
  // Dans l'adresse (« hasard/jeu/12 ») : recharger ou revenir des réglages garde le mode au hasard.
  const tire = chemin[0] === 'hasard';
  const encours = chemin[0] === 'rush';
  if (tire || encours) chemin.shift();
  const [ecran, arg] = chemin;
  // Mode encore fermé, par l'adresse, un raccourci de l'icône ou une carte : l'accueil, et la fiche qui dit combien il manque.
  const ferme = [PALIER_DE[ecran], ecran === 'sans' && arg].find((id) => id && palier(id) && !modeOuvert(id));
  if (ferme) {
    history.replaceState(null, '', location.pathname);
    naviguer();
    direFerme(ferme);
    return;
  }
  if ((ecran === 'collection' && !collectionAccessible()) || (tire && !hasardOuvert())) {
    history.replaceState(null, '', location.pathname);
    naviguer();
    if (tire) direHasardFerme(); else direCollectionFermee();
    return;
  }
  const enSans = ecran === 'sans' && ONGLETS.some(([id]) => id === arg);
  if (enSans) onglet = arg;
  const n = enSans ? 0 : Number(arg);
  const enListe = ['jeu', 'pal', 'fra', 'dou'].includes(ecran) && Number.isInteger(n) && n >= 1 && n <= MODES[ecran].total()
    && ouvertA(n, MODES[ecran].champ);
  // Une date fermée ou mal écrite dans l'adresse ramène à l'accueil.
  const aujourdhui = dateParis(new Date());
  if (ecran !== 'jour' && ecran !== 'reglages') solutionDe = '';
  if (solutionNiveau && ecran !== 'reglages' && `${ecran}/${arg}` !== solutionNiveau) solutionNiveau = '';
  const dateOuverte = ecran === 'jour' && /^\d{4}-\d{2}-\d{2}$/.test(arg) && !Number.isNaN(Date.parse(arg)) && (jourOuvert(arg, aujourdhui) || (arg === solutionDe && (progression.jour[arg] !== undefined || progression.payes.includes(arg) || jourPerdu(progression, arg))));
  // Sans course lancée (page rechargée), l'adresse de la course ramène à son écran de départ.
  // Aujourd'hui livré en Express ou sans essai restant : le calendrier, pas l'accueil.
  if (ecran === 'jour' && arg === aujourdhui && !dateOuverte) { history.replaceState(history.state, '', '#calendrier'); naviguer(); return; }
  const enCourse = ecran === 'course' && course !== null && course.fini === null;
  // Elle est remplacée, pas ajoutée : sinon le geste retour tournerait en rond entre la liste et la série annulée.
  if (ecran === 'course' && !enCourse) { history.replaceState(history.state, '', '#chrono'); naviguer(); return; }
  // Changer d'écran ne perd rien : c'est le moment de passer à la nouvelle version, sauf au camion ou en allant revoir un tutoriel.
  // Les réglages s'ouvrent par-dessus une partie : tout autre écran quitte le « Sans faute » pour de bon.
  if (!enSans && ecran !== 'reglages' && Object.keys(parcours).length) cloreSans();
  if (majPrete && !encours && !bilanRush && !enCourse && !revoir && !Object.keys(parcours).length) { location.reload(); return; }
  if (!enCourse) {
    arreterCourse();
    if (course?.fini === null) course = null; // plateau quitté en pleine série : elle est annulée
  }
  arreterRelecture();
  clearTimeout(suiteSans);
  const jeu = enListe || dateOuverte || enCourse || enSans;
  if (jeu) mode = ecran;
  tirage = tire && enListe;
  // Page rechargée : le rush est perdu, son colis reste jouable seul.
  enRush = encours && enListe && rush?.prefixe === ecran && rush.colis[rush.rang] === n;
  if (encours && enListe && !enRush) history.replaceState(history.state, '', `#${ecran}/${n}`);
  const vue = jeu ? 'jeu' : ['tournees', 'palettes', 'fragiles', 'doubles', 'chrono', 'sans', 'collection', 'calendrier', 'stats', 'medailles', 'reglages'].includes(ecran) || (ecran === 'atelier' && (modeTest || atelierActif())) ? ecran : 'accueil';
  if (vue === 'atelier' && atelierActif()) { rendrePartie(); return; }
  for (const nom of ['accueil', 'tournees', 'palettes', 'fragiles', 'doubles', 'chrono', 'sans', 'collection', 'calendrier', 'stats', 'medailles', 'jeu', 'reglages', 'atelier']) $(`ecran-${nom}`).hidden = nom !== vue;
  $('onglets-atelier').hidden = vue !== 'atelier';
  // Les réglages et l'atelier s'ouvrent par-dessus un autre écran : la flèche y retourne.
  if (vue !== 'reglages' && vue !== 'atelier') dessous = vue;
  else if (ecranVu === null) dessous = 'accueil';
  ecranVu = vue;
  guetterRetour();
  // Pas de barre quand elle n'aurait rien à montrer.
  $('barre').hidden = vue === 'reglages';
  $('onglets-accueil').hidden = vue !== 'accueil';
  const visitee = ecran === 'collection' ? 'collection' : PALIER_DE[ecran];
  if (visitee && !modeTest && nouveau(progression, visitee)) marquerVu(visite(visitee));
  $('chapitres').hidden = !['tournees', 'palettes', 'fragiles', 'doubles'].includes(vue);
  chapitre = chapitreVise;
  chapitreVise = 0;
  $('rayons').hidden = vue !== 'collection';
  $('volets').hidden = vue !== 'stats';
  $('onglets').hidden = vue !== 'chrono' && vue !== 'sans';
  $('pages-medailles').hidden = vue !== 'medailles';
  $('jouer-jour').hidden = vue !== 'calendrier';
  if (!jeu) for (const id of ['actions', 'choix-rate', 'choix-victoire', 'choix-defaite']) $(id).hidden = true;
  // Sur l'accueil, la grande marque tient lieu de titre.
  // La date est dans l'adresse : passer minuit en jouant ne change pas de colis.
  const cible = ecran === 'jour' ? arg : ecran === 'course' ? course.rang : enSans ? rangSans() : n;
  const sous = enSans ? nomDefi(cleSans()) : enRush && jeu ? `Niveau ${numeroAffiche(n)} · colis ${rush.rang + 1} sur ${rush.colis.length}` : ecran === 'course' && jeu ? `${nomDefi(course.cle)} · série ${course.serie}`
    : !jeu ? '' : ecran === 'jour' ? libelleDate(cible)
    : `${depotDe(n) > 1 ? `Dépôt ${depotDe(n)} · ` : ''}${GROUPES[ecran]} ${Math.ceil(numeroAffiche(n) / PAR_TOURNEE)} · ${((n - 1) % PAR_TOURNEE) + 1}/${PAR_TOURNEE}`;
  $('sous-titre').textContent = sous;
  // Sur un écran très étroit, la place dans le chapitre s'efface : le numéro du niveau, juste au-dessus, la donne déjà.
  if (enListe) $('sous-titre').innerHTML = sous.replace(/( · \d+\/\d+)$/, '<span class="rang">$1</span>');
  $('sous-titre').hidden = !sous;
  $('sous-titre').classList.toggle('place', enListe && !enRush);
  $('titre').textContent = jeu
    ? enSans ? 'Sans faute' : ecran === 'course' ? 'Le camion part' : ecran === 'jour' ? 'Colis du jour' : `Niveau ${numeroAffiche(n)}`
    : { tournees: 'Tournées', palettes: 'Palettes', fragiles: 'Caisse fragile', doubles: 'Double livraison', chrono: 'Le camion part', sans: 'Sans faute', collection: 'Collection', calendrier: 'Colis du jour', stats: 'Statistiques', medailles: 'Médailles', reglages: 'Réglages', atelier: 'Atelier de test', accueil: 'Rush Parcels' }[vue];
  if (tirage) $('titre').innerHTML = `${icone('casino')}Au hasard`;
  if (enRush) $('titre').innerHTML = `${icone('stars')}Rush`;
  if (enSans) $('titre').innerHTML = `${icone('local_fire_department')}Sans faute`;
  // Une page sans rechargement ne dit rien au lecteur d'écran : le nom de l'onglet et le focus annoncent le nouvel écran.
  document.title = vue === 'accueil' ? 'Rush Parcels' : `${$('titre').textContent} · Rush Parcels`;
  if (adresseDite !== null && adresseDite !== location.hash) $('titre').focus({ preventScroll: true });
  adresseDite = location.hash;
  scrollTo(0, 0);
  appliquerAmbiance();
  if (enCourse) {
    montrerEtapes();
    clearInterval(course.montre);
    course.montre = setInterval(() => { chiffrer('temps', duree(course.debut === null ? course.ecoule : performance.now() - course.debut)); }, 250);
  }
  if (enSans) commencerSans();
  else if (jeu) commencer(cible);
  if (jeu && ecran === 'jour' && arg === solutionDe) revoirSolution();
  if (jeu && solutionNiveau === `${ecran}/${arg}`) { revoirSolution(); $('relecture-suite').hidden = true; montrerSorties(); }
  if (enCourse && course.debut === null) {
    clearTimeout(course.suite);
    decompter();
  }
  else if (vue === 'tournees') afficherTournees();
  else if (vue === 'palettes') afficherPalettes();
  else if (vue === 'fragiles') afficherFragiles();
  else if (vue === 'doubles') afficherDoubles();
  if (bilanRush) direBilanRush();
  if (vue === 'chrono') { afficherChrono(); if (refsEnAttente.length) annoncer(); }
  else if (vue === 'sans') { afficherSans(); annoncer(); }
  else if (vue === 'medailles') { afficherMedailles(pageMedailles); pageMedailles = COTES[0].pages[0].id; }
  else if (vue === 'collection') { essai = {}; afficherCollection(); }
  else if (vue === 'calendrier') { moisVu = ''; afficherCalendrier(); accueillirCalendrier(); }
  else if (vue === 'reglages') { $('ouvrir-atelier').hidden = !(modeTest || atelierActif()); afficherEffets(); $('etat-progression').textContent = ''; for (const b of document.querySelectorAll('[data-revoir]')) b.disabled = !modeOuvert(PALIER_DE[b.dataset.revoir]); $('revoir-rush').disabled = !rushAccessible(); document.querySelector('#ecran-reglages details').open = true; } // les autres se replient seules (même « name »)
  else if (vue === 'stats') afficherStats();
  else if (vue === 'atelier') afficherAtelier();
  else if (vue === 'accueil') { moisMini = ''; afficherAccueil(); annoncer(); proposerInstallation(); }
  montrerSorties(); // en dernier : en partie, elle lit le plateau qui vient d'être posé
  gererVeille();
}

// Sur l'appareil seulement : dernier export et dernier « Plus tard ».
const CLE_EXPORT = `${CLE}-export`;
const reperesExport = () => { try { return JSON.parse(localStorage.getItem(CLE_EXPORT)) ?? {}; } catch { return {}; } };
const noterExport = (quoi) => { try { localStorage.setItem(CLE_EXPORT, JSON.stringify({ ...reperesExport(), [quoi]: dateParis(new Date()) })); } catch { /* au pire, un rappel de trop */ } };
let rappelDit = false;
async function rappeler() {
  if (rappelDit || modeTest || !progression.rappel || $('ecran-accueil').hidden || !peutAnnoncer() || !colisNotes()) return;
  const reperes = reperesExport();
  if (!prog.rappelDu(dateParis(new Date()), reperes, progression.depuis)) return;
  rappelDit = true;
  if (await ficheRappel(reperes)) exporter(); else noterExport('vu');
}
const ficheRappel = (reperes) => demander({
  image: 'save', sujet: 'Ma progression', note: `${colisNotes()} colis`, titre: 'Mets ta progression à l’abri',
  texte: `${reperes.exporte ? 'Ta dernière sauvegarde a plus d’un mois.' : 'Tu n’as encore aucune sauvegarde.'} Un téléphone perdu efface tout.`,
  non: 'Plus tard', oui: 'Exporter',
});

// Annonce discrète : un bandeau en haut qui s'en va seul. Rend « vrai » si on l'a touché. Une à la fois.
let fileDiscrete = Promise.resolve(false);
function discret(texte) {
  fileDiscrete = fileDiscrete.then(() => new Promise((repondre) => {
    const b = $('discret');
    let minuterie = 0;
    const finir = (vu) => { clearTimeout(minuterie); b.removeEventListener('click', toucher); b.hidden = true; repondre(vu); };
    const toucher = () => finir(true);
    b.addEventListener('click', toucher);
    b.hidden = false;
    $('discret-texte').textContent = texte;
    minuterie = setTimeout(() => finir(false), 6000);
  }));
  return fileDiscrete;
}

function exporter() {
  const lien = document.createElement('a');
  lien.href = URL.createObjectURL(new Blob([prog.ecrire(progression)], { type: 'application/json' }));
  lien.download = 'rush-parcels-progression.json';
  lien.click();
  noterExport('exporte');
  setTimeout(() => URL.revokeObjectURL(lien.href), 1000);
}

function lireFichier(texte) {
  const lue = prog.lire(texte);
  if (tropAncienne(lue)) throw Object.assign(new Error('Elle date d’avant la grande mise à jour et ne peut plus être reprise. Ta progression n’a pas changé.'), { titre: 'Sauvegarde trop ancienne' });
  return lue;
}

async function importer(e) {
  const [fichier] = e.target.files;
  if (!fichier) return;
  try {
    if (fichier.size > 100000) throw new Error('Fichier trop gros pour une sauvegarde de Rush Parcels.');
    progression = prog.fusionner(progression, lireFichier(await fichier.text()));
    sauver();
    noterAnnoncees(gagnees().map((m) => m.id)); // importées : acquises sans annonce
    noterHabits(compterExpress());
    appliquerAmbiance();
    afficherEffets();
    $('etat-progression').textContent = `Sauvegarde importée\u00a0: ${colisNotes()} colis ${motLivre(colisNotes())}.`;
  } catch (erreur) {
    signaler(erreur.titre ?? 'Import impossible', erreur.message, { unique: false });
  }
  e.target.value = '';
}

function assortirTenue() {
  const { porter } = assortir(essai.ambiance ?? actif(progression, 'ambiance', acquis()).id, acquis());
  for (const cle of Object.keys(porter)) delete essai[cle];
  progression = { ...progression, ...porter };
  sauver();
  afficherCollection();
}

const ficheEffacer = () => ({ image: 'save', sujet: 'Ma progression', note: $('reg-colis').textContent, titre: 'Tout effacer\u00a0?', texte: 'Tout repart de zéro, sauf tes réglages. Une sauvegarde permettrait de revenir en arrière.', non: 'Annuler', oui: 'Effacer', danger: true, sauvegarde: true });
const FICHE_QUITTER = { image: 'lock', sujet: 'Mode test', titre: 'Quitter le mode test\u00a0?', texte: 'Les niveaux se reverrouillent, tes livraisons restent.', non: 'Rester', oui: 'Quitter' };

function brancherCommandes() {
  $('assortir').addEventListener('click', assortirTenue);
  document.addEventListener('visibilitychange', () => {
    dernierGeste = document.visibilityState === 'visible' ? performance.now() : null;
    gererVeille();
    if (document.visibilityState === 'visible') reprendreCourse(); else suspendreCourse();
  });
  $('retour').innerHTML = icone('arrow_back');
  $('ouvrir-reglages').innerHTML = icone('settings');
  for (const [id, dessin, nom] of [['annuler', 'undo', 'Annuler'], ['recommencer', 'refresh', '<span class="long">Recommencer</span><span class="court">Refaire</span>'], ['regles', 'school', 'Règles'], ['revoir', 'visibility', 'Solution'], ['rejouer', 'refresh', 'Rejouer'], ['continuer', 'play_arrow', 'Continuer'], ['piece-precedente', 'chevron_left', 'Précédent'], ['piece-suivante', 'chevron_right', 'Suivant']]) couper($(id), icone(dessin), nom);
  for (const b of document.querySelectorAll('#onglets-accueil button, #volets button')) { couper(b, icone(b.dataset.icone), b.textContent); delete b.dataset.icone; }
  $('indice').addEventListener('click', montrerIndice);
  for (const b of document.querySelectorAll('.sortir')) b.addEventListener('click', quitterPartie);
  $('mettre-pause').addEventListener('click', basculerPause);
  $('regles').addEventListener('click', () => demander(REGLES_SANS));
  placerAide();
  $('aide-chrono').addEventListener('click', () => ficheAideMode('chrono'));
  $('aide-sans').addEventListener('click', () => ficheAideMode('sans'));
  for (const type of ['pointerdown', 'keydown', 'hashchange']) addEventListener(type, () => { if (enchainement) arreterEnchainement(); }, true);
  $('retour').addEventListener('click', () => {
    // Pendant la relecture, le retour ramène à l'accusé de livraison ; venu de la fiche d'un jour, au calendrier.
    if (relecture && solutionDe) { location.hash = 'calendrier'; return; }
    if (relecture && solutionNiveau) {
      const [prefixe, n] = solutionNiveau.split('/');
      chapitreVise = Math.ceil(Number(n) / PAR_TOURNEE);
      location.hash = { jeu: 'tournees', pal: 'palettes', fra: 'fragiles', dou: 'doubles' }[prefixe];
      return;
    }
    if (relecture) {
      arreterRelecture();
      $('ecran-jeu').classList.add('revue'); // déjà fêté : ni tampon ni attente une seconde fois
      dessiner();
      return;
    }
    if (enPartie()) {
      if (aQuitter()) quitterPartie(); else if (tirage) allerAccueil(); else versListe();
    } else if (!$('ecran-atelier').hidden) location.hash = 'reglages';
    else if (!$('ecran-reglages').hidden && dessous !== 'accueil') history.back();
    else allerAccueil();
  });
  document.addEventListener('transitionrun', accelerer);
  document.addEventListener('animationstart', accelerer);
  $('maison').innerHTML = icone('home');
  // Un choix à l'écran, pas un geste : ne pas le prendre pour un recul.
  $('maison').addEventListener('click', () => { quitte = true; location.hash = ''; });
  $('vers-chapitre').addEventListener('click', () => {
    if (mode === 'course') { serieChoisie = course.serie; location.hash = 'chrono'; return; }
    if (enRush) { quitterRush(); return; }
    chapitreVise = mode === 'jour' ? 0 : groupeDe(numero).numero;
    location.hash = MODES[mode].retour;
  });
  $('revoir').addEventListener('click', voirSolution);
  $('relecture-suite').addEventListener('click', () => suiteVictoire().click()); // rideau de fin de chapitre compris
  $('relecture-lecture').addEventListener('click', () => (relecture.minuteur ? pauseRelecture() : lireRelecture()));
  $('piece-precedente').addEventListener('click', () => pasRelecture(-1));
  $('piece-suivante').addEventListener('click', () => pasRelecture(1));
  for (const [mode, nom, dessin] of Object.entries(NOMS_MODES).map(([id, n]) => [id, n, ICONES_ONGLETS[id]])) {
    $(`mode-${mode}`).innerHTML = `<span class="etiquette">${icone(dessin)}<b></b></span><span class="texte"><b>${nom}</b><small></small><span class="avancee" aria-hidden="true"></span></span>`;
  }
  $('mode-jour').innerHTML = '<span class="etiquette"></span><span><b>Colis du jour</b><small class="texte"></small><span class="avancee" aria-hidden="true"></span></span>';
  $('mode-jour').addEventListener('click', () => { location.hash = 'calendrier'; });
  $('jouer-aujourdhui').addEventListener('click', () => { const d = dateParis(new Date()); location.hash = !surpriseEnAttente().length && progression.jour[d] === undefined && jourOuvert(d, d) ? `jour/${d}` : 'calendrier'; });
  for (const b of document.querySelectorAll('[data-vue]')) b.addEventListener('click', () => ouvrirVue(b.dataset.vue));
  glisserEcran($('ecran-accueil'), (sens) => { const suivante = VUES[VUES.indexOf(vueAccueil) + sens]; if (suivante) ouvrirVue(suivante); });
  glisserEcran($('ecran-stats'), tournerVolet);
  $('mode-mois').addEventListener('click', () => { location.hash = 'calendrier'; });
  $('jouer-mois').addEventListener('click', () => $('jouer-aujourdhui').click());
  $('reserve-speciaux').addEventListener('click', async () => {
    const n = suivantDe('jeu');
    if (await demander({ image: 'lock', sujet: 'Indices spéciaux', note: 'fermé', titre: 'Tu verras plus tard', texte: 'Continue à livrer\u00a0: tu découvriras bientôt à quoi ils servent.', non: 'Fermer', oui: `Livrer le niveau ${numeroAffiche(n)}` })) location.hash = `jeu/${n}`;
  });
  for (const id of ['jouer-jour', 'jouer-talon']) $(id).addEventListener('click', () => { location.hash = `jour/${dateParis(new Date())}`; });
  $('mode-palettes').addEventListener('click', () => { location.hash = 'palettes'; });
  $('mode-fragiles').addEventListener('click', () => { location.hash = 'fragiles'; });
  $('mode-doubles').addEventListener('click', () => { location.hash = 'doubles'; });
  // Ouverte, la carte ne réagit qu'à ses colis ; fermée, le bouton qui la couvre ouvre sa fiche.
  const surMission = (carte, adresse) => carte.addEventListener('click', (e) => {
    const colis = e.target.closest('button[data-mode]');
    if (colis) { onglet = colis.dataset.mode; serieChoisie = null; } else if (!e.target.closest('.tout')) return;
    if (adresse === 'sans') bilanSans = '';
    location.hash = adresse;
  });
  surMission($('mode-chrono'), 'chrono');
  $('depart').addEventListener('click', partir);
  [...$('volets').children].forEach((b, i) => b.addEventListener('click', () => montrerVolet(i, volet.n === i && volet.moitie === 1 ? 2 : 1)));
  addEventListener('resize', () => { if (!$('ecran-stats').hidden) montrerVolet(volet.n, volet.moitie); });
  $('mode-collection').addEventListener('click', (e) => {
    const colis = e.target.closest('button[data-mode]');
    if (colis) { rayon = colis.dataset.mode; location.hash = 'collection'; } else if (e.target.closest('.tout')) direCollectionFermee();
  });
  $('mode-medailles').addEventListener('click', (e) => {
    const colis = e.target.closest('button[data-mode]');
    if (colis) { pageMedailles = colis.dataset.mode; location.hash = 'medailles'; }
  });
  surMission($('mode-sans'), 'sans');
  $('depart-sans').addEventListener('click', () => { bilanSans = ''; location.hash = `sans/${onglet}`; });
  $('mode-stats').addEventListener('click', () => { location.hash = 'stats'; });
  $('mode-tournees').addEventListener('click', () => { location.hash = 'tournees'; });
  // Au hasard : un niveau déjà ouvert, tous modes à niveaux confondus.
  $('hasard').addEventListener('click', () => { if (hasardOuvert()) location.hash = auHasard(); else direHasardFerme(); });
  $('jouer').addEventListener('click', () => { if (auDepart) location.hash = auDepart; else $('hasard').click(); });
  $('livrer-premier').addEventListener('click', () => { location.hash = `jeu/${suivantDe('jeu')}`; });
  $('ouvrir-reglages').addEventListener('click', () => { location.hash = 'reglages'; });
  $('annuler').addEventListener('click', () => { if (historique.length) { pieces = historique.pop(); compter((c) => ajouter(c, 'annulations')); sauver(); effacerIndice(); garderPartie(); dessiner(); } });
  $('guide-bouton').addEventListener('click', () => { marquerVu($('guide-bouton').dataset.cle); dessiner(); });
  $('voir-neuf').addEventListener('click', direNouveautes);
  $('revoir-rush').addEventListener('click', () => montrerRush(true));
  for (const b of document.querySelectorAll('[data-revoir]')) {
    b.addEventListener('click', () => revoirTuto(b.dataset.revoir));
  }
  if (!navigator.wakeLock) document.querySelector('[data-effet="veille"]').hidden = true;
  $('camion-decor').innerHTML = icone('local_shipping').replace(/<\/?svg[^>]*>/g, ''); // le tracé seul : un SVG imbriqué ignore la taille donnée par la feuille de style
  new ResizeObserver(ajusterTalon).observe($('entrepot')); // rotation, barre qui grandit : sa propre taille ne dépend pas du talon
  for (const d of document.querySelectorAll('[data-icone]')) d.insertAdjacentHTML('afterbegin', icone(d.dataset.icone));
  $('maj').addEventListener('click', async () => {
    $('maj').disabled = true;
    $('maj-etat').textContent = 'Recherche…';
    const resultat = await chercherMaj(navigator.serviceWorker, navigator.onLine);
    if (resultat === 'mise-a-jour') { location.reload(); return; }
    $('maj-etat').textContent = {
      'a-jour': 'Tu as la dernière version.',
      'hors-ligne': 'Pas de réseau\u00a0: reconnecte-toi puis réessaie.',
      echec: 'Recherche impossible\u00a0: ferme puis rouvre l’appli.',
    }[resultat];
    $('maj').disabled = false;
  });
  $('compris-chrono').addEventListener('click', () => { marquerVu('chrono'); afficherChrono(); });
  // Refaire le premier colis, c'est refaire la série : le chrono n'a rien d'autre à garder (demande d'Antoni).
  const serieNeuve = () => mode === 'course' && course.rang === 0;
  const recommencer = () => {
    if (mode === 'course' && course.arret) return; // colis raté pendant que la question était ouverte
    compter((c) => ajouter(c, 'recommencees')); sauver(); oublierPartie();
    if (serieNeuve()) partir(); else commencer(numero);
  };
  $('question').addEventListener('close', reprendreCourse);
  $('question-oui').addEventListener('click', () => $('question').close('oui'));
  $('question-non').addEventListener('click', () => $('question').close('non')); // distinct d'un toucher à côté
  $('question-milieu').addEventListener('click', () => $('question').close('milieu'));
  $('question-cartes').addEventListener('click', (e) => { const carte = e.target.closest('button'); if (carte) $('question').close(carte.value); });
  $('finir-test').hidden = !modeTest;
  $('finir-test').addEventListener('click', choisirFin);
  $('question-info').addEventListener('click', () => $('question').close('info'));
  // La fiche remplit le panneau : un toucher reçu par le panneau lui-même vient donc du voile autour.
  $('question').addEventListener('click', (e) => { if (e.target === $('question')) $('question').close(); });
  $('recommencer').addEventListener('click', async () => {
    if (mode === 'jour') {
      // Toujours dit, même sans la confirmation des réglages : l'essai ne revient pas.
      const reste = essaisRestants(progression, numero);
      const fiche = { image: 'refresh', sujet: 'Colis du jour', note: `essai ${essaisFaits(progression, numero)} sur ${ESSAIS_PAR_JOUR}` };
      if (!reste) { await demander({ ...fiche, titre: 'C’est ton dernier essai', texte: 'Reviens en arrière avec «\u00a0Annuler\u00a0», autant que tu veux.', oui: 'Compris' }); return; }
      if (await demander({ ...fiche, titre: 'Recommencer\u00a0?', texte: `Cet essai est perdu\u00a0: il t’en reste ${reste} pour aujourd’hui.`, non: 'Continuer', oui: 'Recommencer' })) recommencer();
      return;
    }
    if (!progression.confirmer || await demander({ image: 'refresh', sujet: 'Recommencer', note: `${joues()} coup${joues() > 1 ? 's' : ''}`, titre: serieNeuve() ? 'Recommencer la série\u00a0?' : 'Recommencer ce colis\u00a0?', texte: serieNeuve() ? 'Le chrono repart de zéro.' : 'Les coups joués sont effacés.', non: 'Continuer', oui: 'Recommencer' })) recommencer();
  });
  const gestes = {
    recommencer: () => recommencer(), // après une défaite, il n'y a plus rien à perdre
    sans: () => commencerSans(),
    series: () => quitterVers(() => { location.hash = 'sans'; }),
    chapitre: () => $('vers-chapitre').click(),
    calendrier: () => { location.hash = 'calendrier'; },
    solution: () => voirSolution(),
    passer: () => avancerRush(),
  };
  for (const id of ['reprendre', 'passer']) $(id).addEventListener('click', () => gestes[$(id).dataset.geste]());
  $('serie-avant').addEventListener('click', () => { serieChoisie = course.serie - 1; partir(); });
  $('rejouer').addEventListener('click', () => { if (mode === 'course') partir(); else recommencer(); });
  couper($('voir-surprise'), icone('redeem'), 'Voir ma surprise');
  // Le petit colis qui saute : le seul bouton du jeu à le faire, on comprend qu'il y a quelque chose dedans.
  $('voir-surprise').insertAdjacentHTML('beforeend', '<svg class="sauteur" viewBox="0 0 240 190" aria-hidden="true"><g stroke="#5b3a16" stroke-width="9" stroke-linejoin="round"><path d="M20 58h200v126H20z" fill="#c08a4a"/><path d="M12 24h216v36H12z" fill="#d9ab6b"/><path d="M100 24h40v160h-40z" fill="#e6c48c"/></g></svg>');
  $('voir-surprise').addEventListener('click', () => { location.hash = 'calendrier'; });
  $('aide-jour').addEventListener('click', () => ficheAide());
  for (const [id, ecart] of [['avant-mini', -1], ['apres-mini', 1]]) $(id).addEventListener('click', () => {
    const aujourdhui = dateParis(new Date());
    moisMini = moisVoisin(moisMini || aujourdhui, ecart);
    if (moisMini.slice(0, 7) === aujourdhui.slice(0, 7)) moisMini = '';
    montrerMois(aujourdhui);
  });
  for (const [id, ecart] of [['mois-avant', -1], ['mois-apres', 1]]) $(id).addEventListener('click', () => { moisVu = moisVoisin(moisVu || dateParis(new Date()), ecart); if (moisVu.slice(0, 7) === dateParis(new Date()).slice(0, 7)) moisVu = ''; $('cachet-mois').classList.remove('tombe'); afficherCalendrier(); });
  $('continuer').addEventListener('click', continuerCourse);
  $('suivant').addEventListener('click', () => {
    if (mode === 'course') {
      if (course.serie + 1 > ouvertes('chrono')) { direSeriesFermees('chrono', course.serie + 1); return; }
      serieChoisie = course.serie + 1; partir(); return;
    }
    if (enRush) { avancerRush(); return; }
    // Un tirage remplace le précédent dans l'historique : le geste retour mène à l'accueil d'un coup.
    const { quoi, n } = suiteFin();
    if (quoi === 'niveau' && depotDe(n) !== depotDe(numero)) choisirDepot(depotDe(n)); // l'accueil suit le joueur dans le dépôt suivant
    const suite = () => { if (quoi === 'tirage') { history.replaceState(history.state, '', `#${auHasard()}`); naviguer(); } else location.hash = quoi === 'hasard' ? auHasard() : `${mode}/${n}`; };
    if (!rideauDu) { suite(); return; }
    const textes = bilanRideau(mode, rideauDu);
    rideauDu = null;
    jouerRideau(textes, suite);
  });
  $('rideau').addEventListener('click', toucherRideau);
  for (const b of document.querySelectorAll('[data-choix]')) {
    b.addEventListener('click', () => {
      progression = { ...progression, theme: b.dataset.choix };
      appliquerTheme();
      sauver();
    });
  }
  for (const b of document.querySelectorAll('[data-effet]')) {
    b.addEventListener('click', async () => {
      // Sans le pop-up, l'indice part au toucher : on le dit avant, et toucher à côté le garde.
      if (b.dataset.effet === 'confirmerIndice' && progression.confirmerIndice && !await demander(ficheSansPopup(specialConnu()))) return;
      progression = { ...progression, [b.dataset.effet]: !progression[b.dataset.effet] };
      afficherEffets();
      sauver();
      effet('glisse', progression);
    });
  }
  for (const b of document.querySelectorAll('[data-liste]')) {
    b.addEventListener('click', () => {
      progression = { ...progression, [b.dataset.liste]: b.dataset.valeur };
      afficherEffets();
      sauver();
      effet('glisse', progression); // le volume s'entend tout de suite
    });
  }
  // Une section des réglages reste toujours ouverte : toucher la sienne ne la referme pas.
  for (const titre of document.querySelectorAll('#ecran-reglages summary')) {
    titre.addEventListener('click', (e) => { if (titre.parentElement.open) e.preventDefault(); });
    // La section qui se referme au-dessus fait remonter la page : le titre qu'on vient de toucher doit rester visible.
    titre.parentElement.addEventListener('toggle', () => { if (titre.parentElement.open && titre.getBoundingClientRect().top < 0) titre.scrollIntoView({ block: 'start' }); });
  }
  for (const id of ['exporter', 'question-sauver']) $(id).addEventListener('click', exporter);
  $('importer').addEventListener('click', () => $('fichier').click());
  $('origine').addEventListener('click', async () => {
    const oui = await demander({ image: 'settings', sujet: 'Réglages', titre: 'Revenir aux réglages d’origine\u00a0?', texte: 'Scores et médailles ne bougent pas. L’habillage, ce sont tes caisses, ton colis et ton thème de collection.', non: 'Annuler', milieu: 'Et l’habillage', oui: 'Réglages' });
    const habillage = $('question').returnValue === 'milieu';
    if (!oui && !habillage) return;
    progression = prog.dorigine(progression, habillage);
    sauver();
    appliquerTheme();
    appliquerAmbiance();
    afficherEffets();
  });
  $('fichier').addEventListener('change', importer);
  $('effacer').addEventListener('click', async () => {
    if (!await demander(ficheEffacer())) return;
    oublierTout();
    noterDepart(false); // tout effacé avant d'avoir lu la fiche : elle parlerait d'indices qui n'y sont plus
    // Seule la médaille du nouveau départ survit : elle ne pourrait plus jamais se regagner (décidé par Antoni).
    const acquises = progression.acquises.filter((id) => id === MEDAILLE_DEPART);
    noterAnnoncees(acquises);
    noterHabits(0);
    vueAccueil = 'jouer';
    progression = { ...prog.vide(), acquises, ...Object.fromEntries(prog.GOUTS.map((cle) => [cle, progression[cle]])), vus: tutosVus(progression) };
    // « depuis » n'est pas un goût : recommencer, c'est repartir d'aujourd'hui, sans revoir les mois d'avant (demande d'Antoni).
    progression.depuis = dateParis(new Date());
    moisVu = '';
    afficherEffets();
    appliquerAmbiance();
    sauver();
    $('etat-progression').textContent = 'Tout est effacé, sauf tes réglages.';
  });
  const [avant, apres] = MENTION.split('AntoniMan31');
  const nom = document.createElement('b');
  nom.textContent = `AntoniMan31${apres}`;
  $('mention').append(avant, nom);
  $('version').textContent = versionTexte(COMMIT, DATE_BUILD);
  $('bandeau-test').hidden = !modeTest;
  document.body.classList.toggle('en-test', modeTest);
  $('quitter-test').addEventListener('click', async () => {
    if (!await demander(FICHE_QUITTER)) return;
    localStorage.removeItem(CLE_TEST);
    location.reload();
  });
  let [touches, touche] = [0, 0];
  $('version').addEventListener('click', () => {
    const maintenant = Date.now();
    touches = maintenant - touche < 1000 ? touches + 1 : 1;
    touche = maintenant;
    if (touches < 7) return;
    if (modeTest) localStorage.removeItem(CLE_TEST);
    else localStorage.setItem(CLE_TEST, '1');
    location.reload();
  });
  let dernier = 0;
  $('logo').addEventListener('click', () => {
    const maintenant = Date.now();
    if (estDoubleClic(dernier, maintenant)) {
      $('logo').dataset.couleur = $('logo').dataset.couleur === 'origine' ? 'app' : 'origine';
      dernier = 0;
    } else dernier = maintenant;
  });
}

// Un niveau ouvert, tiré parmi les quatre modes à niveaux, jamais celui qu'on vient de jouer.
const rangSans = () => (parcours[cleSans()]?.n ?? 0) + 1;

function garderParcours(p) {
  parcours = { ...parcours, [cleSans()]: p };
  if (!p) delete parcours[cleSans()];
  try {
    localStorage.setItem(CLE_SANS, JSON.stringify(parcours));
  } catch {
    signaler('Parcours en cours non enregistré', STOCKAGE);
  }
}

// Quitter le « Sans faute » le termine, vies restantes comprises (demande d'Antoni) : gardé des jours, il se reprenait à tête reposée.
// Rend le nombre de colis du parcours ainsi arrêté, ou rien.
function cloreSans() {
  let clos = null;
  for (const [cle, p] of Object.entries(parcours)) {
    if (p.vies > 0) { progression = prog.noterEssai(progression, cle, p.n, Date.now()); clos = p.n; }
  }
  parcours = {};
  try {
    localStorage.removeItem(CLE_SANS);
    for (const k of Object.keys(localStorage)) if (k.startsWith(`${CLE_SANS}-`)) localStorage.removeItem(k);
  } catch {
    signaler('Parcours en cours non enregistré', STOCKAGE);
  }
  if (clos !== null) sauver();
  return clos;
}

// Le colis en cours, ou le premier quand les vies sont épuisées.
function commencerSans() {
  if (parcours[cleSans()]?.vies === 0) garderParcours(null);
  commencer(rangSans());
}

// Après chaque glissement. Rien n'est noté par niveau, comme au camion : le parcours passe par des niveaux encore fermés.
function jouerSans() {
  const livre = estResolu(pieces);
  if (!livre && !perdu()) garderPartie();
  else {
    oublierPartie();
    // Noté tout de suite : quitter ou recharger ne rend ni la vie ni le colis.
    const p = (livre ? passer : rater)(parcours[cleSans()] ?? neuf());
    if (livre && p.n > (progression.sans[cleSans()] ?? 0)) {
      progression = { ...progression, sans: { ...progression.sans, [cleSans()]: p.n } };
      sauver();
    }
    if (livre && offrir(progression, 'sans') !== progression) { progression = offrir(progression, 'sans'); sauver(); }
    const total = defiDe('sans').ordre.length;
    const limite = Math.min(total, 5 * ouvertes('sans'));
    const boucle = p.n >= limite; // le bout du parcours, ou du palier ouvert : il se termine là (décidé par Antoni)
    if (boucle || !p.vies) {
      progression = prog.noterEssai(progression, cleSans(), p.n, Date.now());
      sauver();
    }
    garderParcours(boucle ? null : p);
    if (livre) suiteSans = setTimeout(() => {
      if (boucle) { bilanSans = `${limite < total ? 'Palier atteint' : 'Parcours bouclé'}\u00a0: ${p.n} colis`; location.hash = 'sans'; } else commencerSans();
    }, 450);
  }
  effet(livre ? 'victoire' : 'glisse', progression);
  dessiner();
}

function afficherSans() {
  montrerOnglets(() => { bilanSans = ''; afficherSans(); });
  montrerLots('sans', () => { bilanSans = ''; afficherSans(); });
  // Aucun parcours n’attend ici : quitter le Sans faute le termine. Seul le record remplit les cases.
  const record = progression.sans[cleSans()] ?? 0;
  const total = defiDe('sans').ordre.length;
  $('sans-mode').textContent = nomMode();
  $('sans-chiffre').textContent = record;
  const limite = 5 * ouvertes('sans');
  $('sans-series').replaceChildren(...Array.from({ length: total / 5 }, (_, i) => {
    const [premier, dernier] = [5 * i + 1, 5 * i + 5];
    if (premier > limite) {
      const li = document.createElement('li');
      li.innerHTML = `<button type="button" class="case verrou" aria-label="Colis ${premier} à ${dernier}, fermés"><span class="haut"></span><span class="milieu">${icone('lock')}</span></button>`;
      li.firstChild.addEventListener('click', () => direSeriesFermees('sans', i + 1));
      return li;
    }
    // Pleine : série entièrement passée un jour ; pâle : celle où le record s’est arrêté.
    const [etat, long, court] = record >= dernier ? ['express', 'Passé', 'Passé'] : record >= premier ? ['differe', `Record ${record}`, `Rec ${record}`] : ['', '', ''];
    const li = document.createElement('li');
    li.innerHTML = `<div class="case ${etat}"><span class="haut"><span class="long">${long}</span><span class="court">${court}</span></span><span class="milieu"><b>${premier}–${dernier}</b></span></div>`;
    return li;
  }));
  // Sans record, il n'y a rien à battre ; au bout du palier non plus, tant qu'il n'est pas agrandi.
  $('ligne-reste').hidden = !record || (record >= limite && limite < total);
  $('sans-reste').textContent = record === total ? 'bouclé' : `${record + 1} colis`;
  const essais = progression.essais[cleSans()] ?? [];
  $('sans-essais').hidden = !essais.length;
  $('sans-essais').querySelector('ol').replaceChildren(...essais.map(({ n, t }) => {
    const li = document.createElement('li');
    const bat = n > 0 && n === record;
    li.classList.toggle('record', bat);
    li.innerHTML = `<b>${n}</b><span>${jourCourt(t)}</span>${bat ? '<span class="lu">record</span>' : ''}`;
    return li;
  }));
  $('resultat-sans').textContent = bilanSans;
  $('resultat-sans').hidden = !bilanSans;
}

const CLE_MEDAILLES = `${CLE}-medailles-2`; // une autre clé que les médailles d'avant : à la mise à jour, celles déjà méritées sont acquises sans annonce
const mesMedailles = () => medailles(progression, { niveaux, palettes, colis, fragiles, doubles }, dateParis(new Date()));
// La médaille du nouveau départ est un cadeau : elle se montre, mais ne compte pas dans les 136 à gagner.
const sansCadeau = (l) => l.filter((m) => m.id !== MEDAILLE_DEPART);
const gagnees = () => mesMedailles().filter((m) => m.gagnee);
let annoncees = [];
function noterAnnoncees(ids) {
  annoncees = ids;
  try { localStorage.setItem(CLE_MEDAILLES, JSON.stringify(ids)); } catch { /* au pire, une annonce de plus au prochain lancement */ }
}

// Une fiche s'ouvre sur l'accueil, l'écran d'un défi ou une victoire, jamais par-dessus une partie ou une autre fiche.
const peutAnnoncer = () => !$('question').open && !$('surprise').open && $('rideau').hidden && !relecture && ($('ecran-jeu').hidden || (mode === 'course' ? course?.fini : mode !== 'sans' && estResolu(pieces)));

const allerA = { jour: () => `jour/${dateParis(new Date())}`, palettes: () => `pal/${suivantDe('pal')}`, fragiles: () => `fra/${suivantDe('fra')}`, doubles: () => `dou/${suivantDe('dou')}`, chrono: () => 'chrono', sans: () => 'sans', [RUSH.id]: () => 'tournees' };

// Tout ce que l'appareil garde à côté de la progression : partie et parcours en cours, annonces déjà faites.
function oublierTout() {
  oublierPartie();
  parcours = {};
  bilanSans = '';
  derniereAnnonce = null;
  for (const cle of [CLE_ANNONCE, CLE_PARTIE, CLE_PARTIE_JOUR, `${CLE}-avant-classement`, CLE_SANS, ...ONGLETS.map(([id]) => `${CLE_SANS}-${id}`)]) try { localStorage.removeItem(cle); } catch { /* rien à retirer si le stockage est refusé */ }
}

// La grande mise à jour remet à zéro dès l'ouverture, avant tout écran : aucun colis ne se joue sur les anciens scores.
const CLE_DEPART = `${CLE}-depart`; // la fiche qui l'explique reste à montrer
let departADire = false;
function noterDepart(aDire) {
  departADire = aDire;
  try { if (aDire) localStorage.setItem(CLE_DEPART, '1'); else localStorage.removeItem(CLE_DEPART); } catch { /* au pire, la fiche revient au prochain lancement, ou n'y revient pas */ }
}
function remettreAZero() {
  const servi = dejaServi(progression);
  progression = repartir(progression);
  oublierTout();
  noterAnnoncees(servi ? [MEDAILLE_DEPART] : []);
  noterHabits(0);
  noterDepart(servi);
  sauver();
}

// Tout ce qui est nouveau (décidé par Antoni), six par page pour tenir sur un petit téléphone.
const NOUVEAUTES = [
  ['warehouse', 'Dépôt 2', `400 niveaux de plus, à ${SEUIL_DEPOT} niveaux des Tournées`],
  ['route', 'Niveaux reclassés', 'Chaque chapitre repart en douceur'],
  ['lock_open_right', 'Nouveaux paliers', 'Modes et missions un par un, puis agrandis par chapitre'],
  ['lock', 'Chapitres', 'Chacun s’ouvre en finissant ceux d’avant'],
  ['calendar_today', 'Colis du jour', 'Quatre essais, et des primes à la clé'],
  ['redeem', 'Primes', 'Indices pour tes jours d’affilée'],
  ['timer', 'Missions des deux dépôts', 'Camion et Sans faute\u00a0: Dépôt 1, Dépôt 2 ou les deux'],
  ['stars', 'Rush', `À ${RUSH_MANQUES} colis sans Express`],
  ['lightbulb', 'Indices', 'Un tous les 5 Express d’un chapitre'],
  ['diamond', 'Indices spéciaux', `${SPECIAUX_PAR_CHAPITRE} par chapitre fini, l’Express reste possible`],
  ['military_tech', '136 médailles', '80 de niveaux, 30 de missions, 26 de réfs'],
  ['bar_chart', 'Statistiques', 'Pages «\u00a0Jour\u00a0» et «\u00a0Détails\u00a0»'],
  ['settings', 'Réglages et Mode gaucher', 'Un réglage par ligne, les boutons peuvent changer de côté'],
  ['animation', 'Animations', 'Chacune se coupe à part'],
  ['pause', 'Quitter et Pause', 'Sur chaque plateau ; Pause au camion'],
  ['flag', 'Annonces discrètes', 'Un bandeau au lieu d’une fiche'],
  ['save', 'Rappel de sauvegarde', 'Une fois par mois'],
  ['palette', 'Fiches en couleur', 'Rouge et rayée pour une erreur'],
];
const PAR_PAGE = 6;
// « Suite » avance, « Retour » recule, toucher à côté ferme tout.
async function direNouveautes() {
  const pages = Math.ceil(NOUVEAUTES.length / PAR_PAGE);
  for (let i = 0; i < pages;) {
    const oui = await demander({
      image: 'route', sujet: 'Grande mise à jour', note: `${i + 1} / ${pages}`, titre: 'Quoi de neuf', texte: '',
      nouveautes: NOUVEAUTES.slice(i * PAR_PAGE, (i + 1) * PAR_PAGE), non: i ? 'Retour' : '', oui: i === pages - 1 ? 'Compris' : 'Suite',
    });
    if (oui) i += 1; else if ($('question').returnValue === 'non') i -= 1; else return;
  }
}

const FICHE_ZERO = { image: 'refresh', sujet: 'Remise à zéro', titre: 'Tout le monde repart de zéro', texte: 'Les anciens scores ne correspondent plus aux niveaux. Tes réglages sont gardés.', oui: 'C’est parti' };
const FICHE_NOUVEAU_DEPART = { image: 'military_tech', sujet: 'Médaille gagnée', titre: 'Nouveau départ', texte: `${SPECIAUX_DEPART} indices spéciaux t’attendent\u00a0: ils ne font pas perdre l’Express.`, oui: 'Livrer le niveau 1' };
async function direDepart() {
  if (!departADire || $('ecran-accueil').hidden || !peutAnnoncer()) return false;
  // Trois fiches, une nouvelle chacune : ce qui arrive, ce qui disparaît, ce qui est offert.
  await direNouveautes();
  await demander(FICHE_ZERO);
  noterDepart(false);
  if (await demander(FICHE_NOUVEAU_DEPART)) location.hash = 'jeu/1';
  return true;
}

// Une seule annonce par livraison : un mode, puis un article ou une médaille à la suivante. Deux fiches de suite embrouillent.
const CLE_ANNONCE = `${CLE}-annonce`; // le compte des livraisons à la dernière annonce
let derniereAnnonce = null;
const annonceLibre = () => derniereAnnonce !== progression.compteurs.livraisons;
function noterAnnonce() {
  derniereAnnonce = progression.compteurs.livraisons;
  try { localStorage.setItem(CLE_ANNONCE, String(derniereAnnonce)); } catch { /* au pire, deux fiches après une page rechargée */ }
}
let sauvetageDit = false; // à l'accueil, une fois par lancement ; le calendrier, lui, la repose
async function annoncer() {
  if (await direDepart()) return;
  if (!$('ecran-accueil').hidden && peutAnnoncer() && modeOuvert('jour')) {
    // Ouverture animée coupée : la prime se dit dès qu'on quitte le colis, par l'accueil aussi.
    if ((!progression.surprise || progression.discretes) && surpriseEnAttente().length) { await ouvrirSurprise(); if (!$('ecran-accueil').hidden) afficherAccueil(); return; }
    if (!sauvetageDit) { sauvetageDit = await proposerSauvetage(); if (sauvetageDit) { if (!$('ecran-accueil').hidden) afficherAccueil(); return; } }
  }
  while (refsEnAttente.length && peutAnnoncer()) if (!await direRef(refsEnAttente.shift(), true)) return;
  if (!peutAnnoncer()) return;
  if (!annonceLibre()) return rappeler();
  const nouveau = !modeTest && aAnnoncer(progression, plusDeManques());
  if (!nouveau) { if (!await annoncerHabits() && !await annoncerMedailles()) await rappeler(); return; }
  if (nouveau.id === DEPOT_2.id && rideauDu && enPartie()) return; // le rideau du chapitre, à « Niveau suivant », l'annoncera
  noterAnnonce();
  marquerVu(nouveau.vu ?? marque(nouveau.id));
  if (nouveau.id === REFS_CACHEES.id) { await direRefsCachees(); return; }
  if (nouveau.id === RUSH.id) { await montrerRush(); return; }
  if (nouveau.id === DEPOT_2.id) {
    await jouerRideau({ ...FICHE_DEPOT, attend: true, flou: !progression.rideauDepot }, null);
    if (!$('ecran-accueil').hidden) afficherAccueil(); // l'onglet du dépôt s'est ouvert
    return;
  }
  if (progression.discretes) {
    const voir = await discret(`${nouveau.mission ? 'Nouvelle mission' : 'Nouveau mode'}\u00a0: ${nouveau.nom}`);
    if (nouveau.id === 'jour') await direIndices();
    if (voir) location.hash = allerA[nouveau.id]();
    else if (!$('ecran-accueil').hidden) afficherAccueil();
    return;
  }
  const essayer = await ficheMode(nouveau);
  if (nouveau.id === 'jour') await direIndices();
  if (essayer) {
    location.hash = allerA[nouveau.id]();
  } else if (!$('ecran-accueil').hidden) afficherAccueil();
}

const ficheMode = (nouveau) => demander({
  image: nouveau.icone, sujet: nouveau.sujet ?? (nouveau.mission ? 'Nouvelle mission' : 'Nouveau mode'), note: nouveau.note ?? `${nouveau.seuil} colis`, titre: nouveau.nom, texte: nouveau.texte,
  non: 'Plus tard', oui: 'Essayer', apercu: nouveau.id, suite: nouveau.aussi,
  cadeau: !nouveau.seuil || progression.cadeaux.includes(nouveau.id) ? '' : `Premier colis livré\u00a0: <b>${INDICES_OFFERTS} indices offerts</b>`,
});

// Un article de la collection qui vient de s'ouvrir : le porter tout de suite, ou aller le voir. Une fiche par palier. Rend « vrai » s'il y en avait une.
const CLE_HABITS = `${CLE}-habits`; // nombre d'Express jusqu'où tout est annoncé
let habitsAnnonces = Infinity;
function noterHabits(n) {
  habitsAnnonces = n;
  try { localStorage.setItem(CLE_HABITS, String(n)); } catch { /* au pire, une annonce de plus au prochain lancement */ }
}
const NOUVEAUX = { caisse: ['inventory_2', 'Nouvelles caisses', 'Pour tous les niveaux.'], colis: ['local_shipping', 'Nouveau colis', 'Pour tous les niveaux.'], ambiance: ['palette', 'Nouveau thème', 'Le sol, le cadre et les couleurs du jeu.'] };
function ficheArticles(seuil, articles) {
  const [image, sujet, texte] = NOUVEAUX[articles[0].cle];
  const deux = articles.length > 1;
  return demander({
    image, sujet: seuil === SEUIL_COLLECTION ? 'Collection ouverte' : deux ? 'Caisses et colis' : sujet, note: `${seuil} Express`,
    titre: [...new Set(articles.map((h) => h.nom))].join(' et '), texte: deux ? 'Les caisses et leur colis express.' : texte,
    non: 'Collection', milieu: 'Équiper', oui: 'Continuer', apercu: Object.fromEntries(articles.map((h) => [h.cle, h.id])),
  });
}
async function annoncerHabits() {
  const { seuil, articles } = nouveautes(habitsAnnonces, compterExpress());
  if (modeTest || !articles.length) return false;
  noterAnnonce();
  noterHabits(seuil);
  const [image, sujet, texte] = NOUVEAUX[articles[0].cle];
  const deux = articles.length > 1;
  const tenue = Object.fromEntries(articles.map((h) => [h.cle, h.id]));
  if (progression.discretes) {
    if (await discret(`${deux ? 'Caisses et colis' : sujet}\u00a0: ${[...new Set(articles.map((h) => h.nom))].join(' et ')}`)) location.hash = 'collection';
    return true;
  }
  await ficheArticles(seuil, articles);
  if ($('question').returnValue === 'milieu') {
    for (const cle of Object.keys(tenue)) delete essai[cle];
    progression = { ...progression, ...tenue };
    sauver();
    appliquerAmbiance();
    if (!$('ecran-accueil').hidden) afficherAccueil();
  } else if ($('question').returnValue === 'non') {
    rayon = articles[0].cle;
    location.hash = 'collection';
  }
  return true;
}

// Un bouton fermé répond toujours : ce que c'est, combien il manque, et le prochain niveau à livrer.
async function direClos({ sujet, titre, texte, n, sur, prefixe = 'jeu' }) {
  const niveau = suivantDe(prefixe);
  if (await demander({ image: 'lock', sujet, note: `${n} / ${sur}`, titre, texte, jauge: n / sur, non: 'Fermer', oui: `Livrer le niveau ${numeroAffiche(niveau)}` })) location.hash = `${prefixe}/${niveau}`;
}
const direHasardFerme = () => direClos({ sujet: 'Fermé', titre: HASARD.nom, texte: `${HASARD.texte} S’ouvre avec les Palettes.`, n: toutLivre(progression), sur: HASARD.seuil });
const direCollectionFermee = () => direClos({ sujet: 'Fermée', titre: 'Collection', texte: `Des caisses, des colis et des thèmes à porter. Gagne des Express pour l’ouvrir.`, n: compterExpress(), sur: SEUIL_COLLECTION });
const direRushFerme = (prefixe) => direClos({ sujet: 'Rush fermé', titre: RUSH.nom, texte: `Le rush enchaîne tous les colis sans Express d’un chapitre. Il s’ouvre quand il y en a assez, ou au premier chapitre fini.`, n: plusDeManques(), sur: RUSH_MANQUES, prefixe });

// Une réf ne se remarque pas : sans cette fiche, un joueur pourrait ne jamais savoir qu'il y en a.
async function direRefsCachees() {
  await demander({ image: 'movie', sujet: 'À découvrir', note: `${REFS.length} réfs`, titre: 'Des clins d’œil sont cachés', texte: 'Certaines caisses citent un film ou un jeu. Tu en repères une\u00a0? Appuie longtemps dessus.', non: 'Voir les médailles', oui: 'Compris' });
  if ($('question').returnValue !== 'non') return;
  pageMedailles = COTES.find(({ id }) => id === 'ref').pages[0].id;
  location.hash = 'medailles';
}

// Le tutoriel du rush : quatre cases passent en Express l'une après l'autre, en boucle. Il montre les vrais colis à reprendre.
function dernierARefaire() {
  for (const [prefixe, { champ, niveau }] of Object.entries(MODES).filter(([prefixe]) => GROUPES[prefixe])) {
    for (const t of tournees(tousDe(champ === 'meilleurs' ? 'tournees' : champ), progression, champ)) {
      const colis = sansExpress(prefixe, t);
      // Les deux façons d'ouvrir le rush : un chapitre fini, ou assez de colis à reprendre dans un chapitre en cours.
      if (colis.length && (t.livres === t.fin - t.debut + 1 || colis.length >= RUSH_MANQUES)) return { prefixe, numero: t.numero, colis: colis.map((n) => [n, progression[champ][n] - niveau(n).m]) };
    }
  }
  return null;
}
const ETAPES_RUSH = ['Ces colis sont livrés, mais sans l’Express.', 'Le rush te les redonne, l’un après l’autre.', 'Fais le minimum de coups pour gagner l’Express.'];
function animerRush(exemples) {
  const cases = exemples.map(([n]) => { const li = document.createElement('li'); li.append(document.createElement('button')); li.dataset.n = numeroAffiche(n); return li; });
  const poser = (li, i, note, vif) => {
    const express = note === 'express';
    const c = li.firstElementChild;
    c.className = note;
    c.innerHTML = interieurCase(ABREGES[note], li.dataset.n, express ? '' : `+${exemples[i][1]}`);
    li.classList.toggle('vif', vif);
  };
  const montrer = (pas) => { // 0 : tout est à refaire ; puis une case par pas ; enfin, tout est en Express
    cases.forEach((li, i) => poser(li, i, i < pas ? 'express' : 'standard', i === pas - 1 && pas <= cases.length));
    const etape = pas === 0 ? 0 : pas <= cases.length ? 1 : 2;
    $('scene-texte').textContent = ETAPES_RUSH[etape];
    [...$('scene-pas').children].forEach((x, i) => x.classList.toggle('on', i === etape));
  };
  $('scene-cases').replaceChildren(...cases);
  // Sans mouvement, une seule image : la première case faite, les autres à venir.
  if (sansMouvement()) { montrer(1); return; }
  let pas = 0;
  const suivre = () => {
    if (!$('question').open || $('question-scene').hidden) return;
    montrer(pas);
    const pause = pas === 0 || pas > cases.length ? 1900 : 850;
    pas = pas > cases.length ? 0 : pas + 1;
    setTimeout(suivre, pause / ALLURES[progression.animations]);
  };
  requestAnimationFrame(suivre);
}
async function montrerRush(relu = false) {
  const reste = dernierARefaire();
  const anime = relu || !progression.vus.includes(TUTO_RUSH); // après un nouveau départ, le rush se rouvre mais son tutoriel est déjà connu
  marquerVu(TUTO_RUSH);
  const lancer = await demander({
    image: RUSH.icone, sujet: relu ? 'Tutoriel' : RUSH.sujet, note: relu ? '' : RUSH.note, titre: RUSH.nom, texte: RUSH.texte,
    // Tout est déjà en Express : quatre colis d'exemple, et rien à lancer.
    scene: anime ? (reste?.colis.slice(0, 4) ?? [[1, 2], [2, 1], [3, 3], [4, 2]]) : null,
    ...(reste ? { non: 'Plus tard', oui: 'Lancer le rush' } : { oui: 'Compris' }),
  });
  if (lancer && reste) lancerRush(reste.prefixe, reste.numero);
  else if (!$('ecran-accueil').hidden) afficherAccueil();
}

async function direFerme(id) {
  const { nom, seuil, texte, mission } = palier(id);
  const n = suivantDe('jeu');
  if (await demander({
    image: 'lock', sujet: mission ? 'Mission fermée' : 'Mode fermé', note: `${toutLivre(progression)} / ${seuil}`, titre: nom,
    texte: `${texte} Livre des colis pour ${mission ? 'la débloquer' : 'le débloquer'}.`,
    jauge: toutLivre(progression) / seuil, non: 'Fermer', oui: `Livrer le niveau ${numeroAffiche(n)}`,
  })) location.hash = `jeu/${n}`;
}

// Jamais par-dessus une partie : une médaille gagnée puis quittée trop vite est annoncée au retour à l'accueil.
// La médaille à rubans : seize festons, un disque clair, l'icône. Les éclats ne partent que si l'animation est permise.
const FESTONS = (() => {
  const point = (i, r) => [60 + r * Math.sin((i * Math.PI) / 16), 60 - r * Math.cos((i * Math.PI) / 16)].map((v) => v.toFixed(1)).join(' ');
  return `M${point(0, 50)}${Array.from({ length: 32 }, (_, i) => `Q${point(i + 0.5, 52)} ${point(i + 1, i % 2 ? 50 : 44)}`).join('')}Z`;
})();
const rosette = (dessin) => `<span class="med"><svg class="rubans" viewBox="0 0 120 150"><path class="rg" d="M34 88L18 142L36 134L48 148L60 100Z"/><path class="rd" d="M86 88L102 142L84 134L72 148L60 100Z"/></svg><span class="rond"><svg viewBox="0 0 120 120"><path class="f" d="${FESTONS}"/><circle class="d" cx="60" cy="60" r="37"/><circle class="p" cx="60" cy="60" r="32"/></svg>${icone(dessin)}</span></span>`;
const eclats = () => Array.from({ length: 14 }, (_, i) => `<i style="--a:${Math.round((i * 360) / 14 + 7)}deg;--l:${[74, 96, 84][i % 3]}px;--c:var(--${['accent', 'bande-accent', 'accent-trait'][i % 3]})"></i>`).join('');
const dessinMedailles = ({ icones, anime }) => `${anime ? `<span class="onde"></span><span class="eclats">${eclats()}</span>` : ''}${icones.map(rosette).join('')}`;

// Le bandeau « désactivable » ne se montre qu'à la première animation de chaque sorte.
function premiereFois(cle, anime) {
  if (!anime || progression.vus.includes(cle)) return false;
  marquerVu(cle);
  return true;
}
// Le bandeau mène droit à la section : ailleurs dans les réglages, on chercherait l'interrupteur.
function allerAnimations() {
  addEventListener('hashchange', () => {
    const section = document.querySelector('#ecran-reglages summary[data-icone="animation"]').parentElement;
    section.open = true;
    section.scrollIntoView({ block: 'start' });
  }, { once: true });
  location.hash = 'reglages';
}

async function annoncerMedailles() {
  const neuves = gagnees().filter((m) => !annoncees.includes(m.id));
  if (!neuves.length || !peutAnnoncer()) return;
  noterAnnonce();
  noterAnnoncees([...annoncees, ...neuves.map((m) => m.id)]);
  const une = neuves.length === 1;
  const anime = progression.medailles && !systemeImmobile();
  if (progression.discretes) {
    if (await discret(une ? `Médaille\u00a0: ${neuves[0].nom}` : `${neuves.length} médailles gagnées`)) voirMedaille(neuves[0].id);
    return true;
  }
  const prochaine = une ? suivante(neuves[0].id, mesMedailles()) : null;
  const vers = prochaine && !estCachee(prochaine) ? prochaine : null;
  await demander({
    image: 'military_tech',
    sujet: une ? 'Médaille gagnée' : `${neuves.length} médailles gagnées`,
    note: `${sansCadeau(gagnees()).length} / ${sansCadeau(mesMedailles()).length}`,
    titre: une ? neuves[0].nom : 'Belle série\u00a0!',
    texte: une ? `${neuves[0].texte}.` : `${neuves.map((m) => m.nom).join(', ')}.`,
    medaille: { icones: neuves.slice(0, 3).map((m) => m.icone), anime },
    vers: vers ? `Ensuite\u00a0: ${vers.nom}, ${vers.fait} / ${vers.but}` : '',
    jauge: vers ? vers.fait / vers.but : null,
    info: premiereFois('anim-medailles', anime),
    non: 'Voir', oui: 'Continuer',
  });
  if ($('question').returnValue === 'info') allerAnimations();
  if ($('question').returnValue === 'non') voirMedaille(neuves[0].id);
  return true;
}

// Quatre intercalaires en haut ; la barre du bas montre les pages de celui qui est ouvert.
const duCote = (toutes, cote) => toutes.filter((m) => cote.pages.some(({ id }) => id === m.page));
const coteFerme = (cote) => !depotAccessible(cote.depot);
let pageMedailles = COTES[0].pages[0].id; // celle à ouvrir en arrivant
const estCachee = (m) => m.cachee && !modeTest && !progression.revelees.includes(m.id);
function voirMedaille(id) {
  pageMedailles = mesMedailles().find((m) => m.id === id).page;
  location.hash = 'medailles';
}

function afficherMedailles(page) {
  const toutes = mesMedailles();
  const cote = COTES.find((c) => c.pages.some(({ id }) => id === page));
  const { nom } = cote.pages.find(({ id }) => id === page);
  const compte = (l) => sansCadeau(l).filter((m) => m.gagnee).length;
  const surPage = `${compte(toutes.filter((m) => m.page === page))} / ${sansCadeau(toutes.filter((m) => m.page === page)).length}`;
  const ici = toutes.filter((m) => m.page === page);
  montrerIntercalaires('depots-medailles', COTES.map((c) => c.nom), COTES.indexOf(cote), (i) => coteFerme(COTES[i]), async (i) => {
    if (coteFerme(COTES[i])) { await direDepotFerme(COTES[i].depot); return false; }
    // La première page ouverte : un défi fermé n'a rien à montrer.
    afficherMedailles((COTES[i].pages.find(({ palier: id }) => modeOuvert(id)) ?? COTES[i].pages[0]).id);
    return true;
  });
  $('pages-medailles').replaceChildren(...cote.pages.map(({ id, nom: titre, icone: dessin, palier: mode }, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    const ferme = !modeOuvert(mode);
    couper(b, icone(ferme ? 'lock' : dessin), titre);
    b.classList.toggle('clos', ferme);
    if (ferme) b.setAttribute('aria-label', `${titre}, fermé`);
    b.setAttribute('aria-pressed', String(id === page));
    b.addEventListener('click', () => { if (ferme) { direFerme(mode); return; } afficherMedailles(id); $('pages-medailles').children[i].focus(); });
    return b;
  }));
  const total = compte(toutes);
  const duMeme = sansCadeau(duCote(toutes, cote));
  $('tete-medailles').innerHTML = `<div class="etiquette">${icone('trophy')}<b>${total}</b><small>${total > 1 ? 'gagnées' : 'gagnée'}<br>sur ${sansCadeau(toutes).length}</small></div>`
    + `<div class="corps"><div class="entete"><h2>${cote.id === 'ref' ? 'Réfs' : nom}</h2><i>${cote.id === 'ref' ? `${compte(duMeme)} / ${duMeme.length}` : surPage}</i></div><p>${cote.id === 'ref' ? `${progression.refs.length} réf${progression.refs.length > 1 ? 's' : ''} trouvée${progression.refs.length > 1 ? 's' : ''} sur ${REFS.length}` : `${cote.nom}\u00a0: ${compte(duMeme)} sur ${duMeme.length}`}</p></div>`;
  $('liste-medailles').replaceChildren(...ici.map((m) => (estCachee(m) ? caseCachee(m, page) : caseMedaille(m))));
}

function caseDe(classe, haut, dessin, nom, bas) {
  const li = document.createElement('li');
  li.className = classe;
  li.innerHTML = `<button type="button"><span class="ha">${haut}</span><span class="mi">${icone(dessin)}<b>${nom}</b></span><span class="ba">${bas}</span></button>`;
  return li;
}

function caseMedaille(m) {
  const avancee = `${m.fait.toLocaleString('fr-FR')} / ${m.but.toLocaleString('fr-FR')}`;
  const li = caseDe(m.gagnee ? 'gagnee' : '', m.gagnee ? 'Gagnée' : m.but === 1 ? 'À gagner' : avancee, m.icone, m.nom, m.texte);
  li.style.setProperty('--part', m.fait / m.but);
  li.firstChild.setAttribute('aria-label', `${m.nom}, ${m.gagnee ? 'gagnée' : m.but === 1 ? 'à gagner' : `${m.fait} sur ${m.but}`}\u00a0: ${m.texte}`); // le nom d'abord
  li.firstChild.addEventListener('click', () => demander({
    image: m.icone, sujet: m.gagnee ? 'Médaille gagnée' : 'Médaille à gagner', note: m.gagnee || m.but === 1 ? '' : avancee, titre: m.nom,
    texte: m.detail, jauge: m.gagnee || m.but === 1 ? null : m.fait / m.but, oui: 'Compris', // « gagnée » ou « à gagner » suffit
  }));
  return li;
}

// Trois appuis, puis une question : une surprise ne se gâche pas par erreur.
function caseCachee(m, page) {
  const li = caseDe('cachee', 'Cachée', 'lock', '? ? ?', '3 appuis pour révéler');
  let reste = 3;
  li.firstChild.addEventListener('click', async () => {
    reste -= 1;
    if (reste) { li.querySelector('.ba').textContent = `Encore ${reste} appui${reste > 1 ? 's' : ''}`; return; }
    const oui = await demander({
      image: 'lock', sujet: 'Médaille cachée', titre: 'Révéler cette médaille\u00a0?',
      texte: 'Tu verras son nom et ce qu’il faut faire. C’est définitif.', non: 'Garder la surprise', oui: 'Révéler',
    });
    if (oui) { progression = devoiler(progression, m.id); sauver(); }
    afficherMedailles(page);
  });
  return li;
}

// Seule la caisse fragile peut rendre un plateau sans issue : partout ailleurs, on peut revenir sur ses pas.
// Le calcul est long : une fois par déplacement de cette caisse, et après l'animation.
let minuteurBlocage = 0;
function surveillerBlocage() {
  clearTimeout(minuteurBlocage);
  if (mode !== 'fra' || !pieces.some((p) => p.use)) return;
  minuteurBlocage = setTimeout(() => {
    const ouvert = () => mode === 'fra' && !$('ecran-jeu').hidden && !$('question').open && pieces.some((p) => p.use) && !estResolu(pieces) && !perdu();
    if (ouvert() && !resoudre(pieces)) direBloque();
  }, 350);
}

async function direBloque() {
  await demander({ image: 'wine_bar', sujet: 'Caisse fragile', titre: 'Colis bloqué', texte: 'La caisse fragile a déjà bougé, le colis ne peut plus sortir.', non: 'Recommencer', oui: 'Revenir en arrière' });
  const choix = $('question').returnValue;
  if (choix === 'non') { compter((c) => ajouter(c, 'recommencees')); sauver(); oublierPartie(); commencer(numero); }
  if (choix !== 'oui') return; // toucher à côté : le plateau reste tel quel
  while (historique.length && pieces.some((p) => p.use)) pieces = historique.pop();
  effacerIndice();
  garderPartie();
  dessiner();
}

function auHasard() {
  const ouverts = Object.entries(MODES).filter(([, m]) => m.champ).flatMap(([prefixe, { champ, total }]) =>
    Array.from({ length: total() }, (_, i) => i + 1).filter((n) => ouvertA(n, champ)).map((n) => `${prefixe}/${n}`))
    .filter((n) => !tirage || n !== `${mode}/${numero}`);
  return `hasard/${ouverts[Math.floor(Math.random() * ouverts.length)]}`;
}

// Raccourcis de l'icône (manifeste) : « ?aller= » mène droit au plateau, puis disparaît de l'adresse.
function suivreRaccourci() {
  // Sans raccourci ni adresse, le réglage « Ouvrir le jeu sur » décide.
  const aller = new URLSearchParams(location.search).get('aller') ?? (progression.ouvrir === 'jour' && !location.hash && modeOuvert('jour') ? 'jour' : null);
  const cibles = {
    jour: () => `jour/${dateParis(new Date())}`,
    continuer: () => `jeu/${suivantDe('jeu')}`,
    hasard: () => (hasardOuvert() ? auHasard() : 'hasard'),
  };
  if (!aller || !Object.hasOwn(cibles, aller)) return;
  const cible = cibles[aller]();
  // L'accueil d'abord : le geste retour y mène au lieu de quitter le jeu.
  history.replaceState({ pas: 0 }, '', location.pathname);
  history.pushState({ pas: 1 }, '', `#${cible}`);
}

// L'invitation d'Android arrive quand le navigateur le décide et ne sert qu'une fois ; Apple n'en a pas.
const CLE_INSTALLER = 'rush-parcels-installer';
const INSTALLER = { image: 'add_home', sujet: 'Installer le jeu', titre: 'Rush Parcels sur ton écran d’accueil\u00a0?', texte: 'Plein écran, sans réseau, toujours à jour.', app: true };
let invitation = null;
let installe = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
let dejaPropose = false; // même si le stockage refuse la note, pas deux fois dans la même ouverture
const installable = () => !installe && (invitation !== null || surApple(navigator));

async function installer() {
  if (!invitation) { await demander({ ...INSTALLER, etapes: true, oui: 'Compris' }); return; }
  const i = invitation;
  invitation = null;
  $('ligne-installer').hidden = !installable();
  await i.prompt().catch(() => {}); // refus : le navigateur invitera de nouveau s'il le veut
}

async function proposerInstallation() {
  if (dejaPropose || !installable() || majPrete || $('ecran-accueil').hidden || $('question').open || !$('rideau').hidden) return;
  const livres = colisNotes();
  let vu = lireVu(null);
  try { vu = lireVu(localStorage.getItem(CLE_INSTALLER)); } catch { /* stockage refusé : dejaPropose suffit */ }
  if (!aProposer({ livres, vu, maintenant: Date.now() })) return;
  dejaPropose = true;
  try { localStorage.setItem(CLE_INSTALLER, `${vu.fois + 1}|${Date.now()}`); } catch { /* idem */ }
  if (!invitation) { installer(); return; }
  if (await demander({ ...INSTALLER, non: 'Plus tard', oui: 'Installer' }) && invitation) installer();
}

function suivreInstallation() {
  $('ligne-installer').hidden = !installable();
  addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault(); // la fiche du jeu remplace le bandeau du navigateur
    invitation = e;
    $('ligne-installer').hidden = !installable();
    if (niveaux.length) proposerInstallation();
  });
  addEventListener('appinstalled', () => { installe = true; invitation = null; $('ligne-installer').hidden = true; });
  $('installer').addEventListener('click', installer);
}

let majPrete = false;
function passerMaj() {
  majPrete = true;
  const aLire = !$('rideau').hidden && $('rideau').classList.contains('attend'); // rechargée, son annonce serait perdue
  if ($('ecran-jeu').hidden && !$('question').open && !aLire) location.reload();
}

// ---------- Atelier de test ----------
// Tout ce qui s'annonce, se demande ou s'anime, à la main. Visible en mode test seulement (ou tant qu'une copie attend d'être rendue).
const clesDuJeu = () => Object.keys(localStorage).filter((c) => c === CLE || c.startsWith(`${CLE}-`)).filter((c) => c !== CLE_ATELIER);
function garderMaPartie() {
  if (atelierActif()) return true;
  try {
    localStorage.setItem(CLE_ATELIER, JSON.stringify(Object.fromEntries(clesDuJeu().map((c) => [c, localStorage.getItem(c)]))));
    majPastilles();
    return true;
  } catch {
    signaler('Atelier indisponible', `Ta partie ne peut pas être mise de côté. ${STOCKAGE}`, { sujet: 'Atelier de test', unique: false });
    return false;
  }
}
// La copie n'est jetée qu'une fois tout réécrit : une écriture refusée en route la laisse pour un autre essai.
function rendrePartie(hash = location.hash) {
  try {
    const copie = JSON.parse(localStorage.getItem(CLE_ATELIER));
    for (const c of clesDuJeu()) localStorage.removeItem(c);
    for (const [c, v] of Object.entries(copie)) localStorage.setItem(c, v);
    localStorage.removeItem(CLE_ATELIER);
  } catch {
    signaler('Partie non rendue', `Elle reste de côté. ${STOCKAGE}`, { sujet: 'Atelier de test', unique: false });
    return;
  }
  history.replaceState(history.state, '', `${location.pathname}${location.search}${hash}`);
  location.reload();
}
function majPastilles() {
  const atelier = atelierActif();
  $('bandeau-test').hidden = !modeTest || atelier;
  $('bandeau-atelier').hidden = !atelier;
  document.body.classList.toggle('en-test', modeTest || atelier);
}

const lotsDeSituation = () => ({ niveaux, palettes, fragiles, doubles, colis });
const GOUTS_ESSAI = () => Object.fromEntries(prog.GOUTS.filter((c) => c !== 'depuis').map((c) => [c, progression[c]]));
function installerSituation(id) {
  if (!garderMaPartie()) return;
  const { p, date, hash, apres } = fabriquer(id, lotsDeSituation(), dateParis(new Date()), GOUTS_ESSAI());
  try {
    for (const c of clesDuJeu()) localStorage.removeItem(c);
    localStorage.setItem(CLE, prog.ecrire(p));
    localStorage.setItem(CLE_EXPORT, '{"vu":"9999-12-31"}');
    localStorage.setItem(CLE_SIMULATION, JSON.stringify({ date, apres }));
  } catch {
    signaler('Situation impossible', STOCKAGE, { sujet: 'Atelier de test', unique: false });
    return;
  }
  history.replaceState(history.state, '', `${location.pathname}${location.search}${hash ? `#${hash}` : ''}`);
  location.reload();
}

const attendre = (ms) => new Promise((ok) => { setTimeout(ok, ms); });
async function jusqua(condition) {
  for (let i = 0; i < 80 && !condition(); i++) await attendre(100);
  return condition();
}
// Un tutoriel, une médaille ou un article en route arrêterait la démonstration : tout est tenu pour vu (la copie le rendra).
const sansAnnonces = () => {
  noterAnnoncees([...IDENTIFIANTS]);
  noterHabits(9999);
  progression = { ...progression, vus: [...new Set([...progression.vus, ...prog.CONSIGNES])] };
};
async function ouvrirNiveau(hash) {
  sansAnnonces();
  try { localStorage.removeItem(CLE_PARTIE); localStorage.removeItem(CLE_PARTIE_JOUR); } catch { /* la partie reprise se verra, c'est tout */ }
  location.hash = hash;
  const prete = await jusqua(() => !$('ecran-jeu').hidden && $('plateau').querySelector('.piece') && !estResolu(pieces));
  await attendre(400);
  return prete;
}
// Joue la solution tout seul ; « detour » ajoute des allers-retours, deux coups de trop chacun.
async function jouerSeul(hash, detour = 0) {
  if (!await ouvrirNiveau(hash)) return;
  const depart = location.hash;
  const coups = resoudre(pieces);
  const inutile = coupsPossibles(pieces).find((c) => !estExpress(pieces[c.piece]) && !pieces[c.piece].fragile);
  for (let i = 0; i < detour; i++) coups.unshift(inutile, { ...inutile, delta: -inutile.delta });
  for (const c of coups) {
    if (location.hash !== depart || $('ecran-jeu').hidden || $('question').open || perdu() || estResolu(pieces)) return;
    tenter(c.piece, c.delta);
    await attendre(detour > 4 ? 120 : 350);
  }
}
// Camion, rush, Sans faute : colis après colis, avec le bouton « suivant » quand le jeu ne les enchaîne pas lui-même.
async function jouerSuite(colisMax, detour = 0) {
  sansAnnonces();
  for (let k = 0; k < colisMax; k++) {
    const pret = () => !$('ecran-jeu').hidden && $('rideau').hidden && !$('question').open && $('plateau').querySelector('.piece') && !estResolu(pieces) && !perdu() && !enAttente();
    if (!await jusqua(pret)) return;
    await attendre(500);
    const coups = resoudre(pieces);
    const inutile = coupsPossibles(pieces).find((c) => !estExpress(pieces[c.piece]) && !pieces[c.piece].fragile);
    for (let i = 0; i < detour; i++) coups.unshift(inutile, { ...inutile, delta: -inutile.delta });
    for (const c of coups) {
      if ($('ecran-jeu').hidden || $('question').open || perdu() || estResolu(pieces)) break;
      tenter(c.piece, c.delta);
      await attendre(detour ? 120 : 250);
    }
    await attendre(900);
    if (!$('choix-victoire').hidden && !$('suivant').hidden && mode !== 'course' && k < colisMax - 1) $('suivant').click();
    if (perdu()) return;
  }
}
async function camion() {
  location.hash = 'chrono';
  if (!await jusqua(() => !$('ecran-chrono').hidden)) return;
  $('depart').click();
}
async function sansFaute(rate) {
  location.hash = 'sans';
  if (!await jusqua(() => !$('ecran-sans').hidden)) return;
  $('depart-sans').click();
  await jouerSuite(rate ? 1 : 2, rate ? 40 : 0);
}
// Trois colis livrés sans Express : de quoi lancer un rush.
function aAmeliorer() {
  progression = { ...progression, meilleurs: { ...progression.meilleurs, ...Object.fromEntries([1, 2, 3].map((n) => [n, niveaux[n - 1].m + 2])) } };
  sauver();
}

// Un coup de la caisse fragile après lequel le colis ne peut plus sortir.
async function bloquer(hash = 'fra/1') {
  if (location.hash !== `#${hash}` && !await ouvrirNiveau(hash)) return;
  const i = pieces.findIndex((p) => p.fragile);
  const delta = deltasPermis(i).find((d) => !resoudre(jouer(pieces, { piece: i, delta: d })));
  if (delta !== undefined) tenter(i, delta);
}
async function avecIndice(plus) {
  commeUnJoueur = true;
  if (!await ouvrirNiveau('jeu/12')) return;
  // Avant le colis du jour le bouton est fermé : la partie d'essai a ses deux colis, pour montrer la fiche voulue.
  const livraisons = Math.max(progression.compteurs.livraisons, 2);
  progression = { ...progression, compteurs: { ...progression.compteurs, livraisons }, ...plus };
  libelleIndice();
  montrerIndice();
}
const sansTutoSpeciaux = () => { progression = { ...progression, vus: progression.vus.filter((c) => c !== TUTO_SPECIAUX) }; };
const sansTutoIndices = () => { progression = { ...progression, vus: progression.vus.filter((c) => c !== TUTO_INDICES) }; };
function voirFermeture(id) {
  const e = $(id);
  e.hidden = false;
  e.classList.add('montre');
  e.addEventListener('click', (x) => { x.stopPropagation(); e.classList.remove('montre'); if (id === 'maintenance') e.hidden = true; }, { once: true, capture: true });
}
function medailleEssai(n) {
  const l = mesMedailles().slice(0, n);
  return demander({
    image: 'military_tech', sujet: n > 1 ? `${n} médailles gagnées` : 'Médaille gagnée', titre: n > 1 ? 'Belle série\u00a0!' : l[0].nom,
    texte: n > 1 ? `${l.map((m) => m.nom).join(', ')}.` : `${l[0].texte}.`, medaille: { icones: l.map((m) => m.icone), anime: !systemeImmobile() }, info: true, non: 'Voir', oui: 'Continuer',
  });
}
function surpriseEssai(ids) {
  const { titre, lignes } = lignesSurprise(ids);
  return jouerSurprise(ids, titre, lignes);
}
const chapitreEssai = () => tournees(niveaux, progression, 'meilleurs');
const moisEssai = () => dateParis(new Date()).slice(0, 7);
const jourEssai = () => dateParis(new Date());

// Chaque bouton : [nom, geste, « dans la revue »]. La revue enchaîne ceux qui se ferment d'un toucher.
const ATELIER = [
  ['animation', 'Anim.', () => [
    ['Indice auto', () => avecIndice({ utilises: 0, speciaux: 0, confirmerIndice: false, coupIndice: 'auto' })],
    ['Rideau au lancement', () => { try { sessionStorage.removeItem(CLE_LANCEMENT); } catch { /* il ne se rejouera pas */ } progression = { ...progression, rideauLancement: true }; leverAuLancement(baisserAuLancement()); }],
    ['Rideau de chapitre', () => { progression = { ...progression, rideau: true }; jouerRideau(bilanRideau('jeu', chapitreEssai()[0]), null); }],
    ['Rideau du Dépôt 2', () => { progression = { ...progression, rideauDepot: true }; jouerRideau({ ...FICHE_DEPOT, attend: true }, null); }],
    ['Rideau du palier', () => { progression = { ...progression, rideau: true }; jouerRideau({ avant: ['Missions agrandies', '', 'Séries 5 à 8', 'Au camion, quatre séries de plus. Au Sans faute, vingt colis de plus.'], icone: 'timer', attend: true }, null); }],
    ['Rideau du camion', () => camion()],
    ['Surprise, 1 gain', () => surpriseEssai([`paire:${jourEssai()}`])],
    ['Surprise, 3 gains', () => surpriseEssai([`paire:${jourEssai()}`, `m7:${moisEssai()}`, `exp:${jourEssai()}`])],
    ['Surprise, mois', () => surpriseEssai([`mois:${moisEssai()}`])],
    ['Une médaille', () => medailleEssai(1)],
    ['Trois médailles', () => medailleEssai(3)],
    ['Sortie au quai', () => jouerSeul('jeu/12')],
    ['Deux quais', () => jouerSeul('dou/1')],
    ['Caisse qui tremble', async () => {
      if (!await ouvrirNiveau('jeu/12')) return;
      const i = pieces.findIndex((p, k) => !p.fixe && !deltasPermis(k).includes(filer(pieces, k)));
      const b = $('plateau').querySelectorAll('.piece')[i];
      b?.classList.add('refus');
    }],
    ['Indice', () => avecIndice({ utilises: 0, confirmerIndice: false })],
    ['Solution rejouée', async () => { await jouerSeul('jeu/12'); if (await jusqua(() => !$('choix-victoire').hidden)) $('revoir').click(); }],
    ['Son de glissement', () => effet('glisse', progression)],
    ['Son de victoire', () => effet('victoire', progression)],
    [`Vitesse\u00a0: ${progression.animations}`, () => { progression = { ...progression, animations: prog.ANIMATIONS[(prog.ANIMATIONS.indexOf(progression.animations) + 1) % 3] }; afficherEffets(); afficherAtelier(); }],
  ]],
  ['flag', 'Annonces', () => [
    ...PALIERS.map((p) => [p.nom, () => ficheMode(p), true]),
    ['Collection', () => { const { seuil, articles } = nouveautes(0, SEUIL_COLLECTION); return ficheArticles(seuil, articles); }, true],
    ['Prime', () => { const { titre, lignes } = lignesSurprise([`paire:${jourEssai()}`, `m7:${moisEssai()}`]); return demander({ image: 'inventory_2', sujet: 'Prime', titre, texte: '', nouveautes: lignes.map((l) => [l.image, l.titre, l.detail]), oui: 'Super\u00a0!' }); }, true],
    ['Premiers indices', () => { sansTutoIndices(); return direIndices(); }, true],
    ['Indices spéciaux', () => { sansTutoSpeciaux(); return direSpeciaux(); }, true],
    ['Réf trouvée', () => direRef(REFS[0], true), true],
    ['Réf déjà vue', () => direRef(REFS[0], false), true],
    ['Réfs cachées', () => direRefsCachees(), true],
    ['Rush, tutoriel', () => montrerRush(true), true],
    ['Quoi de neuf', () => direNouveautes(), true],
    ['Remise à zéro', () => demander(FICHE_ZERO), true],
    ['Nouveau départ', () => demander(FICHE_NOUVEAU_DEPART), true],
    ['Installer, Android', () => demander({ ...INSTALLER, non: 'Plus tard', oui: 'Installer' }), true],
    ['Installer, iPhone', () => demander({ ...INSTALLER, etapes: true, oui: 'Compris' }), true],
    ['Rappel', () => ficheRappel({}), true],
    ['Bandeau discret', () => discret('Nouveau mode\u00a0: Palettes'), true],
    ['Abandonner le Sans faute', () => demander(abandonSans()), true],
    // Sur une progression vide : la fiche se montre même à qui a déjà fini ces chapitres.
    ['Séries fermées', () => direSeriesFermees('chrono', 5, prog.vide()), true],
    ['Colis fermés', () => direSeriesFermees('sans', 5, prog.vide()), true],
  ]],
  ['warning', 'Fiches', () => [
    ['Indice', () => avecIndice({ utilises: 0, confirmerIndice: true, speciaux: 0 })],
    ['Choix d’indice', () => demander(ficheChoix({ normaux: 10, speciaux: 5, ici: 5, possible: true })), true],
    ['Choix, 5 utilisés', () => demander(ficheChoix({ normaux: 10, speciaux: 5, ici: 0, possible: true })), true],
    ['Choix sans normal', () => demander(ficheChoix({ normaux: 0, speciaux: 5, ici: 5, possible: true })), true],
    ['Plus d’indice', () => avecIndice({ utilises: 999, speciaux: 0 })],
    ['Recommen\u00adcer', async () => { await jouerSeulUnCoup(); $('recommencer').click(); }],
    ['Tout effacer', () => demander(ficheEffacer())],
    ['Quitter le test', () => demander(FICHE_QUITTER)],
    ['Colis bloqué', () => bloquer()],
    ['Abandonner la série', () => demander({ ...ABANDON, non: 'Accueil', milieu: 'Les séries', oui: 'Reprendre' }), true],
    ['Quitter un niveau', () => demander({ ...FICHE_PARTIE, non: 'Accueil', milieu: 'Chapitres', oui: 'Reprendre' }), true],
    ['Jour raté', () => demander({ ...ficheSauvetage([voisin(jourEssai(), -1)], 5, 5), note: 'tu en as 3' }), true],
    ['Deux jours ratés', () => demander({ ...ficheSauvetage([voisin(jourEssai(), -2), voisin(jourEssai(), -1)], 5, 0), note: 'tu en as 3' }), true],
    ['Une médaille', async () => { location.hash = 'medailles'; if (await jusqua(() => $('liste-medailles').querySelector('button'))) $('liste-medailles').querySelector('button').click(); }],
    ['À améliorer', async () => { aAmeliorer(); location.hash = 'tournees'; if (await jusqua(() => document.querySelector('#ecran-tournees .ameliorer'))) document.querySelector('#ecran-tournees .ameliorer').click(); }],
    ['Mode fermé', () => direFerme('doubles'), true],
    ['Mission fermée', () => direFerme('sans'), true],
    ['Dépôt 2 fermé', () => direDepotFerme(2), true],
    ['Chapitre fermé', () => { const t = chapitreEssai(); return direChapitreFerme('jeu', t[2], t.slice(0, 2).map((g) => ({ ...g, livres: 12 }))); }, true],
    ['Hasard fermé', () => direHasardFerme(), true],
    ['Collection fermée', () => direCollectionFermee(), true],
    ['Rush fermé', () => direRushFerme('jeu'), true],
    ['Illisible', () => signaler('Progression illisible', 'Le jeu repart de zéro, une copie reste sur l’appareil. Importe ta dernière sauvegarde.', { non: 'Plus tard', oui: 'Importer', unique: false }), true],
    ['Non enregistrée', () => signaler('Progression non enregistrée', STOCKAGE, { unique: false }), true],
    ['Partie perdue', () => signaler('Partie en cours non enregistrée', STOCKAGE, { unique: false }), true],
    ['Import impossible', () => signaler('Import impossible', 'Sauvegarde illisible\u00a0: choisis un fichier exporté par Rush Parcels.', { unique: false }), true],
    ['Niveaux absents', () => signaler('Niveaux non chargés', 'Vérifie ta connexion, puis réessaie.', { sujet: 'Connexion', oui: 'Réessayer', unique: false }), true],
  ]],
  ['landscape', 'Écrans', () => [
    ['Victoire Express', () => jouerSeul('jeu/12')],
    ['Victoire Standard', () => jouerSeul('jeu/12', 1)],
    ['Victoire Différé', () => jouerSeul('jeu/12', Math.ceil(niveaux[11].m / 8) + 2)],
    ['Record battu', () => { progression = { ...progression, meilleurs: { ...progression.meilleurs, 12: niveaux[11].m + 4 } }; sauver(); return jouerSeul('jeu/12'); }],
    ['Défaite', () => jouerSeul('jeu/12', 60)],
    ['Bilan du rush', async () => { aAmeliorer(); lancerRush('jeu', 1); await jouerSuite(4); }],
    ['Temps du camion', async () => { await camion(); await jouerSuite(5); }],
    ['Sans faute réussi', () => sansFaute(false)],
    ['Sans faute raté', () => sansFaute(true)],
    ...[['jeu', 'Tuto Tournées'], ['pal', 'Tuto Palettes'], ['fra', 'Tuto Fragile'], ['dou', 'Tuto Double']].map(([id, nom]) => [nom, () => document.querySelector(`[data-revoir="${id}"]`).click()]),
    ['Statistiques', () => { location.hash = 'stats'; }],
    ['Collection', () => { location.hash = 'collection'; }],
    ['Médailles', () => { location.hash = 'medailles'; }],
    ['Sans pop-up d’indice', () => demander(ficheSansPopup(true))],
    ['Bon mystère', () => demander(ficheBonEssai(false))],
    ['Bon connu', () => demander(ficheBonEssai(true))],
    ['Bon des 2 jours', () => demander(fichePrime(fichePaire(1)))],
    ['Chapitres', async () => {
      await ficheNiveau(1, 'jeu', niveaux[0].m + 2);
      for (const cle of ['jeu', 'pal', 'fra', 'dou', 'chrono', 'sans']) await ficheAideMode(cle);
      await demander(fichePrime({ sujet: 'Prime', note: '?', titre: 'Encore un peu de patience', texte: 'Encore 5 Express dans ce chapitre pour découvrir ce qu’elle cache.' }));
    }, true],
    ['Jour livré', () => ficheJour(voisin(dateParis(new Date()), -1), 9, { normal: 1, special: 0 })],
    // Les deux versions à la suite : l'onglet n'a pas la place pour un bouton chacune.
    ['Aide du jour', async () => { await ficheAide(prog.vide()); await ficheAide({ ...prog.vide(), speciaux: 5 }); }, true],
    ['Raté, manqué, payé', async () => { await fichePerdu(dateParis(new Date()), false); await fichePerdu(voisin(dateParis(new Date()), -40), false); await fichePerdu(dateParis(new Date()), true); }, true],
    ['Choix, colis du jour', () => demander(ficheChoix({ normaux: 10, speciaux: 5, ici: 0, possible: true, jour: true }))],
    ['Maintenance', () => voirFermeture('maintenance')],
    ['Téléphone couché', () => voirFermeture('paysage')],
  ]],
  ['calendar_today', 'Jour', () => GROUPE_JOUR.map(([id, nom]) => [nom, () => installerSituation(id)])],
  ['route', 'Jeu', () => GROUPE_JEU.map(([id, nom]) => [nom, () => installerSituation(id)])],
];
async function jouerSeulUnCoup() {
  if (!await ouvrirNiveau('jeu/12')) return;
  const [c] = resoudre(pieces);
  tenter(c.piece, c.delta);
  await attendre(300);
}

const CLE_ONGLET = `${CLE}-onglet-atelier`; // dans la session seulement : rendre la partie recharge la page
let ongletAtelier = Number(sessionStorage.getItem(CLE_ONGLET)) || 0;
function afficherAtelier() {
  const [, , boutons] = ATELIER[ongletAtelier];
  const liste = boutons();
  const lancer = async (geste) => { if (garderMaPartie()) await geste(); };
  const bouton = ([nom, geste]) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = nom;
    b.addEventListener('click', () => lancer(geste));
    return b;
  };
  $('atelier-boutons').replaceChildren(...liste.map(bouton));
  const revue = liste.filter(([, , r]) => r);
  $('atelier-revue').hidden = !revue.length;
  $('atelier-revue').textContent = `Tout en revue (${revue.length})`;
  $('atelier-revue').onclick = () => lancer(async () => {
    for (const [, geste] of revue) {
      await geste();
      await attendre(350);
      if (location.hash !== '#atelier') return; // une fiche a mené ailleurs : la revue s'arrête là
    }
  });
  [...$('onglets-atelier').children].forEach((b, i) => b.setAttribute('aria-pressed', String(i === ongletAtelier)));
}
function brancherAtelier() {
  $('onglets-atelier').replaceChildren(...ATELIER.map(([dessin, nom], i) => {
    const b = document.createElement('button');
    b.type = 'button';
    couper(b, icone(dessin), nom);
    b.setAttribute('aria-label', nom); // sous 360 px le nom des onglets fermés est caché
    b.addEventListener('click', () => { ongletAtelier = i; sessionStorage.setItem(CLE_ONGLET, String(i)); afficherAtelier(); });
    return b;
  }));
  $('ouvrir-atelier').addEventListener('click', () => { location.hash = 'atelier'; });
  $('retour-atelier').addEventListener('click', () => rendrePartie('#atelier'));
  $('atelier-rendre').addEventListener('click', () => { if (atelierActif()) rendrePartie(''); else location.hash = ''; });
  majPastilles();
}

async function demarrer() {
  charger();
  // Demande au navigateur de ne pas effacer la sauvegarde quand le stockage manque ; un refus ne change rien au jeu.
  navigator.storage?.persist?.().catch(() => {});
  appliquerTheme();
  surveillerMaj(navigator.serviceWorker, document, passerMaj);
  // Un échec laisse le jeu utilisable en ligne : pas de message.
  navigator.serviceWorker?.register('sw.js').catch(() => {});
  afficherEffets();
  brancherCommandes();
  brancherAtelier();
  const rideauBaisse = baisserAuLancement();
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', teinterBarre);
  suivreInstallation();
  try {
    const lots = ['levels', 'levels-palettes', 'levels-fragiles', 'levels-doubles'];
    const lus = await Promise.all([...lots, ...lots.map((f) => `${f}-2`), 'levels-jour'].map(async (f) => {
      const reponse = await fetch(`${f}.json`);
      if (!reponse.ok) throw new Error();
      return reponse.json();
    }));
    // Les dépôts se suivent : 1 à 100, puis 101 à 200.
    [niveaux, palettes, fragiles, doubles] = lots.map((_, k) => [...lus[k], ...lus[k + lots.length]]);
    colis = lus.at(-1);
  } catch {
    fermerRideau();
    // Rien d'autre à l'écran ne répondrait : un seul bouton, au centre, qui reste une fois la fiche fermée.
    $('ecran-panne').hidden = false;
    $('retour').hidden = $('maison').hidden = $('ouvrir-reglages').hidden = $('barre').hidden = true;
    $('reessayer').addEventListener('click', () => location.reload());
    signaler('Niveaux non chargés', 'Vérifie ta connexion, puis réessaie.', { sujet: 'Connexion', oui: 'Réessayer' }).then((oui) => { if (oui) location.reload(); });
    return;
  }
  // Après le chargement des niveaux : sans leurs minimums, on ne sait pas compter les Express. Enregistré avec le prochain colis, pas ici : rien n'a changé pour le joueur.
  // Un article porté dont le palier a reculé rend celui de départ, et ne revient pas seul une fois le palier atteint.
  if (!modeTest) progression = { ...progression, ...Object.fromEntries(CATEGORIES.map(({ cle }) => [cle, actif(progression, cle, compterExpress()).id])) };
  addEventListener('popstate', encaisserRecul);
  addEventListener('hashchange', (e) => {
    if (couche.matches && location.hash === adresseDite) return; // l'écran affiché est déjà le bon : la garde a remis son adresse
    if (retenirRecul(e.oldURL)) return;
    if ($('question').open) $('question').close();
    naviguer();
    if (couche.matches) { poserGarde(); suspendreCourse(); } // un écran arrivé tout seul sous le rideau, ou touché juste avant
  });
  try {
    parcours = lireParcours(localStorage.getItem(CLE_SANS));
    // Un parcours encore là au lancement vient d'une appli fermée ou rechargée : il est terminé.
    const clos = cloreSans();
    if (clos !== null) bilanSans = `Parcours terminé\u00a0: ${clos} colis`;
    if (location.hash.startsWith('#sans/')) history.replaceState(null, '', '#sans');
    const deja = lireAnnoncees(localStorage.getItem(CLE_MEDAILLES));
    // Premier lancement avec les médailles : celles déjà méritées sont acquises sans annonce.
    if (deja) annoncees = deja;
    else noterAnnoncees(gagnees().map((m) => m.id));
  } catch { annoncees = gagnees().map((m) => m.id); /* stockage refusé */ }
  try { departADire = localStorage.getItem(CLE_DEPART) !== null; } catch { /* rien à dire */ }
  try { derniereAnnonce = JSON.parse(localStorage.getItem(CLE_ANNONCE)); } catch { /* aucune annonce connue */ }
  try {
    // Premier lancement avec ces annonces : ce qui est déjà ouvert l'est sans fiche (décidé par Antoni).
    const deja = localStorage.getItem(CLE_HABITS);
    if (/^\d{1,4}$/.test(deja ?? '')) habitsAnnonces = Number(deja); else noterHabits(compterExpress());
  } catch { habitsAnnonces = compterExpress(); /* stockage refusé */ }
  suivreRaccourci();
  naviguer();
  leverAuLancement(rideauBaisse);
  if (simulation.apres === 'bloquer') bloquer();
  couche.addEventListener('change', suivreCouche);
  suivreCouche(); // ouvert téléphone couché
}

// Rien du jeu ne démarre : la sauvegarde est lue pour le thème, jamais écrite.
function fermerLeQuai() {
  try { progression = prog.lire(localStorage.getItem(CLE)); } catch { /* aucune sauvegarde, ou illisible : le thème du système suffit */ }
  appliquerTheme();
  for (const e of document.body.children) if (e.id !== 'maintenance' && e.id !== 'paysage') e.inert = true;
  document.querySelector('#maintenance [data-icone]').innerHTML = icone('warehouse');
  $('maintenance').hidden = false;
  document.title = 'Maintenance · Rush Parcels';
  $('maintenance-titre').focus({ preventScroll: true });
  // Rouvre seul : la version suivante recharge la page dès qu'elle est prête.
  surveillerMaj(navigator.serviceWorker, document, () => location.reload());
  navigator.serviceWorker?.register('sw.js').catch(() => {});
  $('maintenance-verifier').addEventListener('click', async () => {
    $('maintenance-etat').textContent = 'Recherche…';
    const resultat = await chercherMaj(navigator.serviceWorker, navigator.onLine);
    if (resultat === 'mise-a-jour') { location.reload(); return; }
    $('maintenance-etat').textContent = { 'a-jour': 'Pas encore prête\u00a0: reviens un peu plus tard.', 'hors-ligne': 'Pas de réseau\u00a0: reconnecte-toi puis réessaie.', echec: 'Recherche impossible\u00a0: ferme puis rouvre l’appli.' }[resultat];
  });
}

if (MAINTENANCE) fermerLeQuai();
else demarrer();
