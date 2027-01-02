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

// Un colis bloqué par sa caisse fragile est raté : le chrono prend trente secondes et l'on passe au suivant (décidé par Antoni).
export const PENALITE = 30000;

// Entre deux séries ratées, celle qui a le moins de ratés, puis la plus rapide.
const mieux = (a, b) => a.r.length - b.r.length || a.t - b.t;

// « rates » : rangs des colis ratés, de 1 à 5. Avec un raté, le temps se voit dans la liste et c'est tout (décidé par Antoni) :
// il vit à part, donc ni record, ni compte des séries, ni médaille, ni statistique ne peut le prendre pour un vrai.
export function noterSerie(p, cle, temps, rates) {
  const avant = p.series[cle];
  if (rates.length) {
    const essai = { t: temps, r: rates };
    if (avant || (p.ratees[cle] && mieux(p.ratees[cle], essai) <= 0)) return p;
    return { ...p, ratees: { ...p.ratees, [cle]: essai } };
  }
  if (avant && avant <= temps) return p;
  const { [cle]: _, ...ratees } = p.ratees;
  return { ...p, series: { ...p.series, [cle]: temps }, ratees };
}
