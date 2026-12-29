// Les dépôts : cent niveaux par mode et par dépôt, chacun reparti du plus simple. Sans DOM.
// Dans la sauvegarde et l'adresse, les numéros se suivent (101 : premier du Dépôt 2) ; à l'écran, chaque dépôt compte de 1 à 100.
export const PAR_DEPOT = 100;
export const SEUIL_DEPOT = 60; // Tournées livrées dans le dépôt d'avant : tout le suivant s'ouvre d'un coup, les quatre modes et leurs défis

export const depotDe = (n) => Math.ceil(n / PAR_DEPOT);
export const numeroAffiche = (n) => ((n - 1) % PAR_DEPOT) + 1;
export const bornes = (d) => ({ debut: (d - 1) * PAR_DEPOT + 1, fin: d * PAR_DEPOT });
export const dernierDuDepot = (n) => n % PAR_DEPOT === 0;
export const livresDepot = (p, champ, d) => Object.keys(p[champ]).filter((n) => depotDe(Number(n)) === d).length;
export const depotOuvert = (p, d) => d === 1 || livresDepot(p, 'meilleurs', d - 1) >= SEUIL_DEPOT;
// Le camion, le Sans faute et les médailles gardent les cent premiers niveaux : leurs records resteraient sinon sans rapport.
export const premierDepot = (lot) => lot.slice(0, PAR_DEPOT);
// À partir de trois dépôts, « Dépôt 1 » ne tiendrait plus sur les boutons.
export const nomDepot = (d, nombre) => (nombre > 2 ? `D${d}` : `Dépôt ${d}`);
