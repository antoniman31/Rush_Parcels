// Les médailles se déduisent de la progression : rien de plus à sauvegarder, et l'historique du joueur compte d'office.
import { statistiques } from './stats.js';
import { tournees, PAR_TOURNEE } from './tournees.js';
import { ONGLETS } from './chrono.js';
import { colisDu } from './jour.js';
import { REFS } from './dessins.js';
import { UNIVERS, PALIERS_REFS, CACHEES, idUnivers } from './refs.js';

export const PAGES = [['livraisons', 'Livraisons', 'local_shipping'], ['express', 'Express', 'bolt'], ['defis', 'Défis', 'flag'], ['exploits', 'Exploits', 'workspace_premium']];
// Côté réf : neuf univers par page au plus, puis les paliers du nombre de réf trouvées.
export const PAGES_REF = [['univers-1', 'Univers 1', 'category'], ['univers-2', 'Univers 2', 'category'], ['univers-3', 'Univers 3', 'category'], ['trouvees', 'Trouvées', 'trophy']];
const PAR_PAGE = 9;

// Ce qu'il faut faire, en entier : la case n'en montre qu'un résumé.
const DETAILS = {
  'colis-1': 'Livre ton premier colis, dans n’importe quel mode.',
  'colis-50': 'Livre 50 colis, tous modes confondus. Les colis du jour comptent.',
  'colis-100': 'Livre 100 colis, tous modes confondus. Les colis du jour comptent.',
  'colis-200': 'Livre 200 colis, tous modes confondus. Les colis du jour comptent.',
  'colis-300': 'Livre 300 colis, tous modes confondus. Les colis du jour comptent.',
  'tournees': 'Livre les 100 niveaux des Tournées, quel que soit le tampon.',
  'palettes': 'Livre les 100 niveaux des Palettes, quel que soit le tampon.',
  'fragiles': 'Livre les 100 niveaux de Caisse fragile, quel que soit le tampon.',
  'doubles': 'Livre les 100 niveaux de Double livraison, quel que soit le tampon.',
  'niveaux': 'Livre les 400 niveaux des quatre modes. Les colis du jour ne comptent pas.',
  'express-1': 'Livre un colis au minimum de coups, sans indice.',
  'express-50': 'Obtiens 50 tampons Express, tous modes confondus. Les colis du jour comptent.',
  'express-150': 'Obtiens 150 tampons Express, tous modes confondus. Les colis du jour comptent.',
  'express-300': 'Obtiens 300 tampons Express, tous modes confondus. Les colis du jour comptent.',
  'polyvalent': 'Obtiens un tampon Express dans chacun des quatre modes à niveaux.',
  'parfaite': 'Obtiens l’Express sur les 20 colis d’un même chapitre. L’avancée montre ton meilleur chapitre.',
  'parfaites': 'Termine un chapitre tout en Express dans chacun des quatre modes.',
  'casse-tete': 'Obtiens l’Express sur un niveau dont le minimum est d’au moins 20 coups.',
  'genie': 'Obtiens l’Express sur un niveau dont le minimum est d’au moins 30 coups.',
  'perfection': 'Obtiens l’Express sur les 400 niveaux des quatre modes.',
  'jour-1': 'Livre un colis du jour, dans l’onglet Défis.',
  'jours-7': 'Livre le colis du jour 7 jours d’affilée. L’avancée montre ta meilleure série ; un jour rattrapé ne compte pas.',
  'jours-30': 'Livre le colis du jour 30 jours d’affilée. L’avancée montre ta meilleure série ; un jour rattrapé ne compte pas.',
  'jours-100': 'Livre le colis du jour 100 jours d’affilée. L’avancée montre ta meilleure série ; un jour rattrapé ne compte pas.',
  'dimanche': 'Obtiens l’Express sur un colis du jour du dimanche, le plus dur de la semaine.',
  'camion-1': 'Termine une série de 5 colis dans « Le camion part ».',
  'chauffeur': 'Termine une série du camion dans chacun des quatre modes.',
  'camion-20': 'Termine 20 séries différentes dans « Le camion part ».',
  'camion-80': 'Termine les 80 séries du camion, dans les quatre modes.',
  'sans-faute': 'Boucle les 100 colis d’un parcours « Sans faute », dans le mode de ton choix. L’avancée montre ton meilleur record.',
  'quatre-routes': 'Passe 25 colis d’un parcours « Sans faute » dans chacun des quatre modes.',
  'grand-chelem': 'Boucle le parcours « Sans faute » de 100 colis dans chacun des quatre modes.',
  'affilee-10': 'Obtiens l’Express sur 10 colis de suite, avec tampon. Refaire un colis déjà en Express ne compte pas.',
  'affilee-25': 'Obtiens l’Express sur 25 colis de suite, avec tampon. Refaire un colis déjà en Express ne compte pas.',
  'affilee-50': 'Obtiens l’Express sur 50 colis de suite, avec tampon. Refaire un colis déjà en Express ne compte pas.',
  'cerveau': 'Obtiens l’Express sur 10 niveaux dont le minimum est d’au moins 20 coups.',
  'pointeuse': 'Joue 10 heures en tout. Une pause de plus d’une minute ne compte pas.',
  'assidu': 'Joue 50 jours différents, d’affilée ou non : un seul coup suffit.',
  'grosse-journee': 'Livre 30 colis le même jour, tous modes et défis confondus.',
  'manutention': 'Joue 10 000 coups, tous modes et défis confondus.',
};

export function medailles(p, lots, aujourdhui) {
  const s = statistiques(p, lots, aujourdhui);
  const niveaux = s.modes.filter((m) => m.total !== null); // sans le colis du jour
  const champs = [['meilleurs', lots.niveaux], ['palettes', lots.palettes], ['fragiles', lots.fragiles], ['doubles', lots.doubles]];
  // Le chapitre le plus avancé en Express, mode par mode.
  const chapitres = champs.map(([champ, lot]) => Math.max(0, ...tournees(lot, p, champ).map((t) => t.express)));
  const dimanche = Object.entries(p.jour).some(([d, c]) => new Date(`${d}T12:00:00Z`).getUTCDay() === 0 && c <= colisDu(lots.colis, d).m);
  const series = Object.keys(p.series);
  const camions = ONGLETS.filter(([id]) => series.some((k) => k.startsWith(`${id}-`))).length;
  const sansA = (n) => Object.values(p.sans).filter((r) => r >= n).length;
  const oui = (v) => (v ? 1 : 0);
  const [tou, pal, fra, dou] = niveaux.map((m) => m.livres);
  const trouvees = p.refs.length;
  const deLUnivers = (u) => REFS.filter((r) => r.univers === u);
  const refs = [
    ...Object.entries(UNIVERS).map(([u, [nom, medaille, icone]], i) => ({
      page: PAGES_REF[Math.floor(i / PAR_PAGE)][0], id: idUnivers(u), icone, nom: medaille, texte: nom, but: deLUnivers(u).length,
      detail: `Trouve les ${deLUnivers(u).length} réf de l’univers ${nom} : appuie longtemps sur la caisse qui la porte.`, fait: deLUnivers(u).filter((r) => p.refs.includes(r.id)).length,
    })),
    ...PALIERS_REFS.map(([but, nom, icone]) => ({
      page: 'trouvees', id: `refs-${but}`, icone, nom, texte: but === 1 ? '1 réf trouvée' : but === REFS.length ? `Les ${but} réf` : `${but} réf trouvées`, but,
      detail: `Trouve ${but} réf cachée${but > 1 ? 's' : ''} dans les caisses : appuie longtemps sur une caisse qui te rappelle quelque chose.`, fait: trouvees,
    })),
  ].map((m) => ({ ...m, fait: Math.min(m.fait, m.but), gagnee: m.fait >= m.but, cachee: m.id.startsWith('ref-') && !m.fait })); // la première réf d'un univers le dévoile
  return [...[
    ['livraisons', 'colis-1', 'package_2', 'Premier colis', '1 colis livré', s.livres, 1],
    ['livraisons', 'colis-50', 'inventory_2', 'Cinquante colis', '50 colis livrés', s.livres, 50],
    ['livraisons', 'colis-100', 'warehouse', 'Cent colis', '100 colis livrés', s.livres, 100],
    ['livraisons', 'colis-200', 'conveyor_belt', 'Deux cents colis', '200 colis livrés', s.livres, 200],
    ['livraisons', 'colis-300', 'forklift', 'Trois cents colis', '300 colis livrés', s.livres, 300],
    ['livraisons', 'tournees', 'route', 'Tournées bouclées', 'Les 100 Tournées', tou, 100],
    ['livraisons', 'palettes', 'pallet', 'Palettes bouclées', 'Les 100 Palettes', pal, 100],
    ['livraisons', 'fragiles', 'wine_bar', 'Rien de cassé', 'Les 100 Caisses fragiles', fra, 100],
    ['livraisons', 'doubles', 'move_group', 'Doublé', 'Les 100 Doubles', dou, 100],
    ['livraisons', 'niveaux', 'trophy', 'Entrepôt vide', 'Les 400 niveaux', s.niveaux, 400],
    ['express', 'express-1', 'bolt', 'Premier Express', '1 tampon Express', s.express, 1],
    ['express', 'express-50', 'approval', 'Cinquante Express', '50 tampons Express', s.express, 50],
    ['express', 'express-150', 'stars', 'Cent cinquante', '150 tampons Express', s.express, 150],
    ['express', 'express-300', 'military_tech', 'Trois cents', '300 tampons Express', s.express, 300],
    ['express', 'polyvalent', 'category', 'Polyvalent', 'Un Express par mode', niveaux.filter((m) => m.express).length, 4],
    ['express', 'parfaite', 'verified', 'Parfaite', 'Chapitre tout en Express', Math.max(...chapitres), PAR_TOURNEE],
    ['express', 'parfaites', 'workspace_premium', 'Quatre Parfaites', 'Une par mode', chapitres.filter((n) => n >= PAR_TOURNEE).length, 4],
    ['express', 'casse-tete', 'psychology', 'Casse-tête', 'Express à 20 coups ou plus', oui(s.dur >= 20), 1],
    ['express', 'genie', 'neurology', 'Génie du quai', 'Express à 30 coups ou plus', oui(s.dur >= 30), 1],
    ['express', 'perfection', 'diamond', 'Perfection', 'Les 400 en Express', niveaux.reduce((n, m) => n + m.express, 0), 400],
    ['defis', 'jour-1', 'today', 'Premier jour', 'Un colis du jour', oui(Object.keys(p.jour).length), 1],
    ['defis', 'jours-7', 'date_range', 'Semaine pleine', '7 jours d’affilée', s.record, 7],
    ['defis', 'jours-30', 'calendar_month', 'Mois plein', '30 jours d’affilée', s.record, 30],
    ['defis', 'jours-100', 'event_available', 'Cent jours', '100 jours d’affilée', s.record, 100],
    ['defis', 'dimanche', 'wb_sunny', 'Dimanche Express', 'Colis du dimanche en Express', oui(dimanche), 1],
    ['defis', 'camion-1', 'timer', 'Premier départ', 'Une série du camion', oui(series.length), 1],
    ['defis', 'chauffeur', 'swap_horiz', 'Chauffeur', 'Une série par mode', camions, 4],
    ['defis', 'camion-20', 'speed', 'Longue route', '20 séries du camion', series.length, 20],
    ['defis', 'camion-80', 'sports_score', 'Terminus', 'Les 80 séries', series.length, 80],
    ['defis', 'sans-faute', 'local_fire_department', 'Sans faute', 'Un parcours de 100 colis', Math.max(0, ...Object.values(p.sans)), 100],
    ['exploits', 'quatre-routes', 'route', 'Quatre routes', 'Sans faute : 25 par mode', sansA(25), 4],
    ['exploits', 'grand-chelem', 'workspace_premium', 'Grand chelem', 'Sans faute : 100 par mode', sansA(100), 4],
    ['exploits', 'affilee-10', 'stars', 'Dans le mille', '10 Express d’affilée', s.affilee, 10],
    ['exploits', 'affilee-25', 'diamond', 'Orfèvre', '25 Express d’affilée', s.affilee, 25],
    ['exploits', 'affilee-50', 'verified', 'Infaillible', '50 Express d’affilée', s.affilee, 50],
    ['exploits', 'cerveau', 'neurology', 'Cerveau d’acier', '10 Express dès 20 coups', s.durs20, 10],
    ['exploits', 'pointeuse', 'timer', 'Pointeuse', '10 heures de jeu', Math.floor(s.temps / 3600000), 10],
    ['exploits', 'assidu', 'event_available', 'Assidu', '50 jours joués', s.joursJoues, 50],
    ['exploits', 'grosse-journee', 'local_shipping', 'Grosse journée', '30 colis en un jour', s.grosseJournee, 30],
    ['exploits', 'manutention', 'swap_horiz', 'Manutention', '10 000 coups joués', s.coups, 10000],
  ].map(([page, id, icone, nom, texte, fait, but]) => ({ page, id, icone, nom, texte, detail: DETAILS[id], fait: Math.min(fait, but), but, gagnee: fait >= but, cachee: fait < but && CACHEES.includes(id) })), ...refs];
}

// Les médailles déjà annoncées, ou null si le jeu n'en a jamais tenu la liste (elles sont alors acquises en silence).
export function lireAnnoncees(texte) {
  try {
    const l = JSON.parse(texte);
    return Array.isArray(l) && l.every((id) => typeof id === 'string') ? l : null;
  } catch {
    return null;
  }
}
