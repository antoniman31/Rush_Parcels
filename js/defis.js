// Le camion et le Sans faute, dépôt par dépôt : les cent niveaux du premier, ceux du second, ou cinquante de chaque. Sans DOM.
import { ONGLETS, series } from './chrono.js';
import { PAR_DEPOT, bornes } from './depots.js';
import { PAR_TOURNEE } from './tournees.js';

export const MIXTE = 3;
export const LOTS = [1, 2, MIXTE];
export const nomLot = (lot) => (lot === MIXTE ? 'Dépôt 1 + 2' : `Dépôt ${lot}`);
// Le premier dépôt garde les clés d'avant l'arrivée du second : ses records restent les siens.
const SUFFIXES = { 1: '', 2: '@2', [MIXTE]: '@1+2' };
export const cleDefi = (mode, lot) => `${mode}${SUFFIXES[lot]}`;
export const CLES_DEFIS = LOTS.flatMap((lot) => ONGLETS.map(([mode]) => cleDefi(mode, lot)));
export const cleSerieValable = (cle) => { const [, defi, n] = /^(.*)-([1-9]|1\d|20)$/.exec(cle) ?? []; return n !== undefined && CLES_DEFIS.includes(defi); };
// D'une clé de record au mode et au dépôt : « palettes@2 » donne ['palettes', 2].
export const lireCle = (cle) => { const [mode, suffixe] = cle.split('@'); return [mode, suffixe === undefined ? 1 : suffixe === '2' ? 2 : MIXTE]; };

const dansOrdre = (niveaux) => series(niveaux).flat().map((n) => niveaux[n - 1]);
const somme = (l) => l.reduce((n, x) => n + x.m, 0);

// Un niveau sur deux de chaque dépôt, le plus dur compris, puis des séries à trois colis de l'un et deux de l'autre, en alternant.
function melanger(tous) {
  const [un, deux] = [1, 2].map((d) => dansOrdre(tous.slice(bornes(d).debut - 1, bornes(d).fin)).filter((_, i) => i % 2));
  const lots = Array.from({ length: 20 }, (_, k) => {
    const [a, b] = [un, deux].map((l, i) => l.splice(0, k % 2 === i ? 3 : 2));
    return [...a, ...b].sort((x, y) => x.m - y.m);
  });
  return lots.sort((a, b) => somme(a) - somme(b));
}

// Tout ce qu'il faut pour jouer un défi : le lot, ses séries, et son parcours du plus facile au plus dur (des numéros dans le lot).
export function defi(tous, lot) {
  if (lot !== MIXTE) {
    const niveaux = tous.slice(bornes(lot).debut - 1, bornes(lot).fin);
    const s = series(niveaux);
    return { niveaux, series: s, ordre: s.flat() };
  }
  const lots = melanger(tous);
  const niveaux = lots.flat();
  return {
    niveaux,
    series: lots.map((_, i) => Array.from({ length: 5 }, (__, k) => i * 5 + k + 1)),
    ordre: Array.from({ length: PAR_DEPOT }, (_, i) => i + 1).sort((a, b) => niveaux[a - 1].m - niveaux[b - 1].m || a - b),
  };
}

// Le camion et le Sans faute s'ouvrent par paliers (demande d'Antoni) : leurs vingt séries reprennent les niveaux du mode,
// autant ne pas y faire courir des colis bien plus durs que ceux déjà livrés.
export const SERIES_PALIER = 4;
const CHAMPS = { tournees: 'meilleurs', palettes: 'palettes', fragiles: 'fragiles', doubles: 'doubles' };
export function chapitresFinis(p, mode, depot) {
  const { debut } = bornes(depot);
  const fini = (k) => Array.from({ length: PAR_TOURNEE }, (_, i) => p[CHAMPS[mode]][debut + k * PAR_TOURNEE + i]).every((coups) => coups !== undefined);
  let n = 0;
  while (n < PAR_DEPOT / PAR_TOURNEE && fini(n)) n += 1;
  return n;
}
// « 1 + 2 » suit le dépôt le moins avancé.
export const seriesOuvertes = (p, mode, lot) => Math.min(PAR_DEPOT / 5, SERIES_PALIER * (1 + Math.min(...(lot === MIXTE ? [1, 2] : [lot]).map((d) => chapitresFinis(p, mode, d)))));
