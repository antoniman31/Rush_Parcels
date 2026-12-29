// « Nouveau départ » : proposé une fois, après le reclassement du 29/12/2026, à qui avait déjà des scores. Sans DOM.
import { avance, atteint, marque, PALIERS, tutosVus } from './paliers.js';

export const SPECIAUX_DEPART = 20;
export const MEDAILLE_DEPART = 'nouveau-depart';
export const CHAMPS_NIVEAUX = ['meilleurs', 'palettes', 'fragiles', 'doubles'];
export const niveauxLivres = (p) => CHAMPS_NIVEAUX.reduce((n, champ) => n + Object.keys(p[champ]).length, 0);

export const sansNiveaux = (p) => ({ ...p, ...Object.fromEntries(CHAMPS_NIVEAUX.map((champ) => [champ, {}])) });

// Seuls les scores des niveaux partent. « perdus » : tampons Express qui partent avec eux ; « gagnees » : médailles déjà gagnées.
export function repartir(p, perdus, gagnees) {
  const q = {
    ...sansNiveaux(p),
    depot: 1, // le second se referme avec les scores
    // Les médailles se déduisent des scores : sans cette note, elles partiraient avec eux.
    acquises: [...new Set([...p.acquises, ...gagnees, MEDAILLE_DEPART])],
    // Les niveaux livrés avant l'arrivée du compteur ne comptent que par leur score : le compteur les reprend, sinon des modes se refermeraient.
    compteurs: { ...p.compteurs, livraisons: avance(p) },
  };
  // Un mode ouvert dont les scores partent ressemblerait à un mode neuf, donc à annoncer.
  const vus = [...new Set([...p.vus, ...tutosVus(p), ...PALIERS.filter(({ id }) => atteint(p, id)).map(({ id }) => marque(id))])];
  // Les indices normaux gagnés par ces Express sont rendus ; ceux du colis du jour restent comptés avec leurs scores.
  const aidees = p.aidees.filter((cle) => cle.startsWith('jour/'));
  return { ...q, vus, aidees, offerts: p.offerts + perdus - (p.aidees.length - aidees.length), speciaux: p.speciaux + SPECIAUX_DEPART };
}
