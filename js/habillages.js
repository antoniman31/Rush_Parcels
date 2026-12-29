// Habillages et ambiances débloqués par les tampons Express, sans DOM.
const choix = (seuils, liste) => liste.map(([id, nom], i) => ({ id, nom, seuil: seuils[i] }));

// Même rang, même famille : les caisses et leur colis s'ouvrent ensemble, puis leur thème (ordre décidé par Antoni le 29/12/2026). Les identifiants des colis datent d'anciens dessins et restent dans les sauvegardes.
const TENUES = [0, 5, 15, 25, 40, 55, 70, 90];
export const CATEGORIES = [
  { cle: 'caisse', titre: 'Caisses', choix: choix(TENUES, [['carton', 'Carton'], ['postal', 'Courrier'], ['conteneur', 'Conteneur'], ['bagage', 'Bagages'], ['chimie', 'Chimie'], ['frigo', 'Frigo'], ['fragile', 'Fragile'], ['bois', 'Bois']]) },
  { cle: 'colis', titre: 'Colis express', choix: choix(TENUES, [['orange', 'Carton'], ['recommande', 'Enveloppe'], ['douane', 'Conteneur'], ['avion', 'Valise'], ['danger', 'Cuve'], ['medical', 'Glacière'], ['prioritaire', 'Vitrine'], ['confidentiel', 'Rondin']]) },
  { cle: 'ambiance', titre: 'Thèmes', choix: choix([0, 10, 20, 30, 45, 60, 80, 100], [['entrepot', 'Entrepôt'], ['tri', 'Bureau de tri'], ['port', 'Port'], ['aero', 'Aéroport'], ['labo', 'Laboratoire'], ['froid', 'Chambre froide'], ['verrerie', 'Verrerie'], ['menuiserie', 'Menuiserie']]) },
];

const categorie = (cle) => CATEGORIES.find((c) => c.cle === cle);

export const defauts = () => Object.fromEntries(CATEGORIES.map((c) => [c.cle, c.choix[0].id]));

export const connu = (cle, id) => categorie(cle).choix.some((h) => h.id === id);

// Articles dont le palier a reculé quand l'ordre a changé, avec leur palier d'avant : un joueur qui les avait les garde.
// Un tableau par changement ; « ordre », dans la sauvegarde, dit lesquels sont déjà pris en compte.
const RECULES = [
  { 'caisse:fragile': 10, 'colis:confidentiel': 10, 'colis:avion': 25 },
  { 'caisse:frigo': 10, 'caisse:fragile': 25, 'caisse:bois': 50, 'colis:medical': 10, 'colis:prioritaire': 25, 'colis:confidentiel': 50, 'ambiance:froid': 5, 'ambiance:verrerie': 10, 'ambiance:menuiserie': 20, 'ambiance:labo': 40 },
];
export const ORDRE = RECULES.length;
export const GARDABLES = [...new Set(RECULES.flatMap(Object.keys))];
export const ouvertsAvant = (express, ordre = 0) => [...new Set(RECULES.slice(ordre).flatMap((r) => Object.keys(r).filter((k) => express >= r[k])))];
export const ouvert = (progression, cle, h, express) => express >= h.seuil || (progression.gardes ?? []).includes(`${cle}:${h.id}`);

// Après un effacement de la progression, un choix redevenu verrouillé cède la place à celui offert.
export function actif(progression, cle, express) {
  const { choix: liste } = categorie(cle);
  return liste.find((h) => h.id === progression[cle] && ouvert(progression, cle, h, express)) ?? liste[0];
}

// La famille d'un thème : la caisse et le colis de même rang. On porte ce qui est ouvert, on dit le palier du reste.
export function assortir(progression, theme, express) {
  const rang = categorie('ambiance').choix.findIndex((h) => h.id === theme);
  const famille = ['caisse', 'colis'].map((cle) => [cle, categorie(cle).choix[rang]]);
  const fermes = famille.filter(([cle, h]) => !ouvert(progression, cle, h, express));
  const ids = (l) => Object.fromEntries(l.map(([cle, h]) => [cle, h.id]));
  return {
    famille: ids(famille),
    porter: ids(famille.filter((f) => !fermes.includes(f))),
    manque: fermes.length ? { quoi: fermes.map(([cle]) => cle), seuil: fermes[0][1].seuil } : null,
  };
}

// Ce qui vient de s'ouvrir depuis « annonce » Express, un palier à la fois ; un article déjà gardé n'est pas une nouveauté.
export function nouveautes(progression, annonce, express) {
  const neufs = CATEGORIES.flatMap(({ cle, choix: liste }) => liste.filter((h) => h.seuil > annonce && h.seuil <= express && !(progression.gardes ?? []).includes(`${cle}:${h.id}`)).map((h) => ({ cle, ...h })));
  const seuil = Math.min(...neufs.map((h) => h.seuil));
  return { seuil, articles: neufs.filter((h) => h.seuil === seuil) };
}
