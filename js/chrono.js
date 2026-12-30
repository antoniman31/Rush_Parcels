// « Le camion part » : des séries fixes de cinq colis contre la montre, les mêmes pour tous. Sans DOM.
export const ONGLETS = [['tournees', 'Tournées', 'local_shipping'], ['palettes', 'Palettes', 'pallet'], ['fragiles', 'Fragile', 'wine_bar'], ['doubles', 'Double', 'move_group']];

// Numéros de niveaux (à partir de 1), du plus facile au plus dur, coupés par cinq : la série 1 est la plus facile.
// À minimum égal, l'ancien numéro départage : le reclassement ne change ni les séries, ni leurs temps, ni les parcours sans faute.
export function series(niveaux) {
  const rang = (n) => niveaux[n - 1].a ?? n;
  const ranges = niveaux.map((_, i) => i + 1).sort((a, b) => niveaux[a - 1].m - niveaux[b - 1].m || rang(a) - rang(b));
  return Array.from({ length: Math.ceil(ranges.length / 5) }, (_, i) => ranges.slice(i * 5, i * 5 + 5));
}

export const cleSerie = (onglet, n) => `${onglet}-${n}`;

export function duree(ms) {
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

// Le temps de chaque colis, en secondes entières comptées sur le total : leur somme est toujours le temps affiché à l'arrivée.
export function parColis(temps) {
  let total = 0;
  return temps.map((ms) => {
    const avant = Math.floor(total / 1000);
    total += ms;
    return duree((Math.floor(total / 1000) - avant) * 1000);
  });
}
