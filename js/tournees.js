// Les niveaux rangés par tournées de vingt, avec leur bilan. Le déblocage reste niveau par niveau.
import { tampon } from './notes.js';

export const PAR_TOURNEE = 20;

export function tournees(niveaux, progression) {
  return Array.from({ length: Math.ceil(niveaux.length / PAR_TOURNEE) }, (_, t) => {
    const debut = t * PAR_TOURNEE + 1;
    const fin = Math.min(debut + PAR_TOURNEE - 1, niveaux.length);
    let livres = 0;
    let express = 0;
    for (let n = debut; n <= fin; n++) {
      const coups = progression.meilleurs[n];
      if (coups === undefined) continue;
      livres += 1;
      if (tampon(coups, niveaux[n - 1].m).id === 'express') express += 1;
    }
    return { numero: t + 1, debut, fin, livres, express };
  });
}
