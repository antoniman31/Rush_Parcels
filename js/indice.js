// Indice : le premier coup d'une solution minimale depuis la position en cours.
import { deplacer } from './engine.js';
import { resoudre } from './solver.js';
import { INDICES_OFFERTS } from './paliers.js';

export function indice(pieces) {
  const coup = resoudre(pieces)?.[0];
  if (!coup) return null;
  const { piece, delta } = coup;
  const vertical = pieces[piece].vertical;
  const n = Math.abs(delta);
  const sens = vertical ? (delta < 0 ? 'le haut' : 'le bas') : delta < 0 ? 'la gauche' : 'la droite';
  const nom = piece === 0 ? 'Colis express' : `Caisse ${piece}`;
  return { piece, delta, cible: deplacer(pieces, coup)[piece], texte: `${nom} : ${n} case${n > 1 ? 's' : ''} vers ${sens}.` };
}

// La note se déduit du meilleur score enregistré : après un indice, on retient au moins un coup de trop.
export const scoreRetenu = (coups, min, aide) => (aide ? Math.max(coups, min + 1) : coups);

// 3 indices au départ, puis 1 par tampon Express obtenu : seuls les indices dépensés sont sauvegardés.
// « modes » : nombre de modes ouverts puis essayés, chacun offre ses indices.
// « offerts » : ceux de « Nouveau départ ».
export const stock = (utilises, express, modes = 0, offerts = 0) => Math.max(0, 3 + express + INDICES_OFFERTS * modes + offerts - utilises);
