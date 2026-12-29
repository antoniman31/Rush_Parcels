// Les niveaux rangés par tournées de vingt, avec leur bilan. Le déblocage reste niveau par niveau.
import { tampon } from './notes.js';
import { PAR_DEPOT } from './depots.js';

export const PAR_TOURNEE = 20;
export const TOURNEES_DEPOT = PAR_DEPOT / PAR_TOURNEE;
// Le nom d'un groupe de vingt, propre à chaque mode.
export const GROUPES = { jeu: 'Tournée', pal: 'Palette', fra: 'Caisse fragile', dou: 'Double livraison' };

export function tournees(niveaux, progression, champ = 'meilleurs') {
  return Array.from({ length: Math.ceil(niveaux.length / PAR_TOURNEE) }, (_, t) => {
    const debut = t * PAR_TOURNEE + 1;
    const fin = Math.min(debut + PAR_TOURNEE - 1, niveaux.length);
    let livres = 0;
    const compte = { express: 0, standard: 0, differe: 0 };
    for (let n = debut; n <= fin; n++) {
      const coups = progression[champ][n];
      if (coups === undefined) continue;
      livres += 1;
      compte[tampon(coups, niveaux[n - 1].m).id] += 1;
    }
    // « rang » : le numéro affiché, qui repart de 1 dans chaque dépôt.
    return { numero: t + 1, rang: (t % TOURNEES_DEPOT) + 1, depot: Math.floor(t / TOURNEES_DEPOT) + 1, debut, fin, livres, ...compte };
  });
}
