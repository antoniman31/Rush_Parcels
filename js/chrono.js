// « Le camion part » : cinq colis à la suite contre la montre, tirés dans les niveaux existants. Sans DOM.
// Les tranches de minimum s'arrêtent à 16 coups : au-delà, une course de cinq niveaux devient interminable.
export const TRANCHES = [[2, 4], [5, 7], [8, 10], [11, 13], [14, 16]];

// Numéros de niveaux (à partir de 1), un par tranche.
export const tirer = (niveaux, alea = Math.random) => TRANCHES.map(([bas, haut]) => {
  const choix = niveaux.flatMap((n, i) => (n.m >= bas && n.m <= haut ? [i + 1] : []));
  return choix[Math.floor(alea() * choix.length)];
});

export function duree(ms) {
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
