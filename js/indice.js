// Indice : le premier coup d'une solution minimale depuis la position en cours.
import { deplacer } from './engine.js';
import { resoudre } from './solver.js';
import { INDICES_OFFERTS, chapitresFinis, atteint } from './paliers.js';
import { normauxGagnes, speciauxGagnes } from './primes.js';
import { PAR_TOURNEE } from './tournees.js';

export function indice(pieces, miroir = false) {
  const suite = resoudre(pieces);
  const coup = suite?.[0];
  if (!coup) return null;
  const { piece, delta } = coup;
  return { piece, delta, reste: suite.length, cible: deplacer(pieces, coup)[piece], ...direCoup(pieces, coup, miroir) };
}

// « nom » n'est dit qu'au lecteur d'écran : aucune caisse ne porte de numéro sur le plateau, où elle est entourée.
// « miroir » : en mode gaucher le plateau est retourné, donc gauche et droite échangées à l’écran (pas dans les règles).
export function direCoup(pieces, { piece, delta }, miroir = false) {
  const n = Math.abs(delta);
  const sens = pieces[piece].vertical ? (delta < 0 ? 'le haut' : 'le bas') : (delta < 0) !== miroir ? 'la gauche' : 'la droite';
  const nom = pieces[piece].id === '2' ? 'Second colis express' : piece === 0 ? 'Colis express' : `Caisse ${piece}`;
  return { nom, texte: `${n} case${n > 1 ? 's' : ''} vers ${sens}.` };
}

// La note se déduit du meilleur score enregistré : après un indice, on retient au moins un coup de trop.
export const scoreRetenu = (coups, min, aide) => (aide ? Math.max(coups, min + 1) : coups);

// Un indice tous les cinq Express d’un même chapitre : « comptes » donne, chapitre par chapitre, les Express obtenus
// seuls. Rien n’est noté : le stock se déduit des scores.
export const EXPRESS_PAR_INDICE = 5;
export const indicesDesChapitres = (comptes) => comptes.reduce((s, n) => s + Math.floor(n / EXPRESS_PAR_INDICE), 0);

// 3 indices au départ, plus ceux gagnés : seuls les indices dépensés sont sauvegardés.
// « modes » : nombre de modes ouverts puis essayés, chacun offre ses indices.
export const INDICES_DE_DEPART = 3;
export const stock = (utilises, gagnes, modes = 0) => Math.max(0, INDICES_DE_DEPART + gagnes + INDICES_OFFERTS * modes - utilises);

// Indices spéciaux, offerts par « Nouveau départ » (« speciaux ») et par chaque chapitre fini : ils laissent l'Express possible. « speciales » note combien chaque
// niveau en a pris, pour toujours : une limite par essai se contournerait en recommençant.
export const SPECIAUX_PAR_NIVEAU = 5;
// Déduits des scores, pas notés : refaire un chapitre fini n'en redonne pas.
export const SPECIAUX_PAR_CHAPITRE = 5;
// Les primes ouvertes s'ajoutent, les jours sauvés se retirent.
export const speciauxRestants = (p) => Math.max(0, p.speciaux + speciauxGagnes(p) + SPECIAUX_PAR_CHAPITRE * chapitresFinis(p) - Object.values(p.speciales).reduce((s, n) => s + n, 0));
// Découverts par une prime qui en donne, un chapitre fini ou le « Nouveau départ » : avant, un « 0 » ne dirait rien à qui débute.
// Un jour déjà payé compte : la prime qui l'a permis a bien été reçue.
export const speciauxOuverts = (p) => p.speciaux > 0 || chapitresFinis(p) > 0 || speciauxGagnes(p) + p.payes.length > 0;
export const speciauxIci = (p, cle) => Math.min(speciauxRestants(p), SPECIAUX_PAR_NIVEAU - (p.speciales[cle] ?? 0));
export const depenserSpecial = (p, cle) => ({ ...p, speciales: { ...p.speciales, [cle]: (p.speciales[cle] ?? 0) + 1 } });

// « aidees » : niveaux dont l'Express vient d'un indice spécial, donc qui ne comptent pas, jusqu'à un Express obtenu seul.
export function noterAide(p, cle, { avant, express, special }) {
  if (!express) return p;
  if (!special) return p.aidees.includes(cle) ? { ...p, aidees: p.aidees.filter((c) => c !== cle) } : p;
  return avant || p.aidees.includes(cle) ? p : { ...p, aidees: [...p.aidees, cle] };
}

// Les Express obtenus seuls, rangés par chapitre (« jeu/2 »). Le colis du jour n'a pas de chapitre. « min » donne le
// minimum d'un niveau, que ce module sans données ne connaît pas.
const CHAMPS = { jeu: 'meilleurs', pal: 'palettes', fra: 'fragiles', dou: 'doubles' };
export const chapitreDe = (mode, n) => `${mode}/${Math.ceil(n / PAR_TOURNEE)}`;
export function expressParChapitre(p, min) {
  const comptes = new Map();
  for (const [mode, champ] of Object.entries(CHAMPS)) {
    for (const [n, coups] of Object.entries(p[champ])) {
      if (coups > (min(champ, Number(n)) ?? 0) || p.aidees.includes(`${mode}/${n}`)) continue;
      comptes.set(chapitreDe(mode, n), (comptes.get(chapitreDe(mode, n)) ?? 0) + 1);
    }
  }
  return comptes;
}
export const indicesAcquis = (p, min) => indicesDesChapitres([...expressParChapitre(p, min).values()]);

// Les normaux arrivent avec le colis du jour : avant, le bouton est fermé. Deux de plus, à la place des spéciaux
// qu'il offrait : un joueur qui débute ne sait pas encore ce que « garder l'Express » veut dire.
export const NORMAUX_DU_JOUR = 2;
export const normauxOuverts = (p) => atteint(p, 'jour');
export const normaux = (p, min) => (normauxOuverts(p) ? stock(p.utilises, indicesAcquis(p, min) + normauxGagnes(p) + NORMAUX_DU_JOUR, p.cadeaux.length) : 0);

// « usages » : indices [normaux, spéciaux] de l'essai qui a donné le record. Absent : record d'avant qu'on le note, donc inconnu.
export function noterUsage(p, cle, avant, score, usage) {
  const total = ([n, s]) => n + s;
  const connu = p.usages[cle];
  // À score égal, l'essai le moins aidé fait foi.
  if (avant !== undefined && (score > avant || (score === avant && connu && total(usage) >= total(connu)))) return p;
  return { ...p, usages: { ...p.usages, [cle]: [...usage] } };
}
