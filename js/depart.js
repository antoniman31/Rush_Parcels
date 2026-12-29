// « Nouveau départ » : proposé une fois, après le reclassement du 29/12/2026, à qui avait déjà des scores. Sans DOM.
import { avance, atteint, marque, PALIERS } from './paliers.js';

export const INDICES_DEPART = 50;
export const MEDAILLE_DEPART = 'nouveau-depart';
export const CHAMPS_NIVEAUX = ['meilleurs', 'palettes', 'fragiles', 'doubles'];
export const niveauxLivres = (p) => CHAMPS_NIVEAUX.reduce((n, champ) => n + Object.keys(p[champ]).length, 0);

// Seuls les scores des niveaux partent. « express » : tampons Express comptés avant ; « gagnees » : médailles déjà gagnées.
export function repartir(p, express, gagnees) {
  const vides = Object.fromEntries(CHAMPS_NIVEAUX.map((champ) => [champ, {}]));
  const q = {
    ...p, ...vides,
    // Les médailles se déduisent des scores : sans cette note, elles partiraient avec eux.
    acquises: [...new Set([...p.acquises, ...gagnees, MEDAILLE_DEPART])],
    // Les niveaux livrés avant l'arrivée du compteur ne comptent que par leur score : le compteur les reprend, sinon des modes se refermeraient.
    compteurs: { ...p.compteurs, livraisons: avance(p) },
  };
  // Un mode ouvert dont les scores partent ressemblerait à un mode neuf, donc à annoncer.
  const vus = [...new Set([...p.vus, ...PALIERS.filter(({ id }) => atteint(p, id)).map(({ id }) => marque(id))])];
  return { ...q, vus, offerts: p.offerts + INDICES_DEPART + express };
}
