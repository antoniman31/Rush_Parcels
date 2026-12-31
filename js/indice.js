// Indice : le premier coup d'une solution minimale depuis la position en cours.
import { deplacer } from './engine.js';
import { resoudre } from './solver.js';
import { INDICES_OFFERTS, chapitresFinis, atteint } from './paliers.js';
import { SPECIAUX_DU_JOUR, normauxGagnes, speciauxGagnes } from './primes.js';

export function indice(pieces) {
  const suite = resoudre(pieces);
  const coup = suite?.[0];
  if (!coup) return null;
  const { piece, delta } = coup;
  return { piece, delta, reste: suite.length, cible: deplacer(pieces, coup)[piece], ...direCoup(pieces, coup) };
}

// « nom » n'est dit qu'au lecteur d'écran : aucune caisse ne porte de numéro sur le plateau, où elle est entourée.
export function direCoup(pieces, { piece, delta }) {
  const n = Math.abs(delta);
  const sens = pieces[piece].vertical ? (delta < 0 ? 'le haut' : 'le bas') : delta < 0 ? 'la gauche' : 'la droite';
  const nom = pieces[piece].id === '2' ? 'Second colis express' : piece === 0 ? 'Colis express' : `Caisse ${piece}`;
  return { nom, texte: `${n} case${n > 1 ? 's' : ''} vers ${sens}.` };
}

// La note se déduit du meilleur score enregistré : après un indice, on retient au moins un coup de trop.
export const scoreRetenu = (coups, min, aide) => (aide ? Math.max(coups, min + 1) : coups);

// 3 indices au départ, puis 1 par tampon Express obtenu : seuls les indices dépensés sont sauvegardés.
// « modes » : nombre de modes ouverts puis essayés, chacun offre ses indices.
export const stock = (utilises, express, modes = 0) => Math.max(0, 3 + express + INDICES_OFFERTS * modes - utilises);

// Indices spéciaux, offerts par « Nouveau départ » (« speciaux ») et par chaque chapitre fini : ils laissent l'Express possible. « speciales » note combien chaque
// niveau en a pris, pour toujours : une limite par essai se contournerait en recommençant.
export const SPECIAUX_PAR_NIVEAU = 5;
// Déduits des scores, pas notés : refaire un chapitre fini n'en redonne pas.
export const SPECIAUX_PAR_CHAPITRE = 5;
// Offerts avec le colis du jour, déduits de son palier. Les primes ouvertes s'ajoutent, les jours sauvés se retirent.
export const offertsDuJour = (p) => (atteint(p, 'jour') ? SPECIAUX_DU_JOUR : 0);
export const speciauxRestants = (p) => Math.max(0, p.speciaux + offertsDuJour(p) + speciauxGagnes(p) + SPECIAUX_PAR_CHAPITRE * chapitresFinis(p) - Object.values(p.speciales).reduce((s, n) => s + n, 0));
// Fermés tant qu'aucun n'a été reçu : un « 0 » ne dirait rien à qui débute.
export const speciauxOuverts = (p) => p.speciaux > 0 || offertsDuJour(p) > 0 || chapitresFinis(p) > 0;
export const speciauxIci = (p, cle) => Math.min(speciauxRestants(p), SPECIAUX_PAR_NIVEAU - (p.speciales[cle] ?? 0));
export const depenserSpecial = (p, cle) => ({ ...p, speciales: { ...p.speciales, [cle]: (p.speciales[cle] ?? 0) + 1 } });

// « aidees » : niveaux dont l'Express vient d'un indice spécial, donc sans indice gagné, jusqu'à un Express obtenu seul.
export function noterAide(p, cle, { avant, express, special }) {
  if (!express) return p;
  if (!special) return p.aidees.includes(cle) ? { ...p, aidees: p.aidees.filter((c) => c !== cle) } : p;
  return avant || p.aidees.includes(cle) ? p : { ...p, aidees: [...p.aidees, cle] };
}

export const normaux = (p, express) => stock(p.utilises, express - p.aidees.length + normauxGagnes(p), p.cadeaux.length);
