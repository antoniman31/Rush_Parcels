// « Nouveau départ » : la grande mise à jour du 29/12/2026 remet tout le monde à zéro (décidé par Antoni). Sans DOM.
import { vide, GOUTS, CLASSEMENT } from './progression.js';
import { toutLivre } from './paliers.js';
import { MEDAILLE_DEPART } from './medailles.js';

export { MEDAILLE_DEPART };

export const SPECIAUX_DEPART = 20;

// Niveaux renumérotés et paliers déplacés : les scores d'avant ne correspondent plus à rien.
export const tropAncienne = (p) => p.classement < CLASSEMENT;

// À qui n'a encore rien fait, il n'y a rien à annoncer.
const TRACES = ['series', 'ratees', 'sans', 'essais'];
export const dejaServi = (p) => toutLivre(p) > 0 || p.utilises > 0 || p.refs.length > 0 || TRACES.some((champ) => Object.keys(p[champ]).length > 0);

// Seuls les réglages restent. « depuis » n'en est pas un : le calendrier repart du jour même.
export function repartir(p) {
  const q = { ...vide(), ...Object.fromEntries(GOUTS.filter((cle) => cle !== 'depuis').map((cle) => [cle, p[cle]])) };
  // Les articles portés se referment avec les Express qui les ouvraient.
  const { caisse, colis, ambiance } = vide();
  return { ...q, caisse, colis, ambiance, ...(dejaServi(p) ? { acquises: [MEDAILLE_DEPART], speciaux: SPECIAUX_DEPART } : {}) };
}
