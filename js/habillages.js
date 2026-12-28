// Habillages et ambiances débloqués par les tampons Express, sans DOM.
const choix = (seuils, liste) => liste.map(([id, nom], i) => ({ id, nom, seuil: seuils[i] }));

// Même rang, même famille : la caisse et le colis d'un thème s'ouvrent dans l'ordre des thèmes. Les identifiants des colis datent d'anciens dessins et restent dans les sauvegardes.
export const CATEGORIES = [
  { cle: 'caisse', titre: 'Caisses', choix: choix([0, 10, 25, 50, 75, 100, 150, 200], [['carton', 'Carton'], ['frigo', 'Frigo'], ['fragile', 'Fragile'], ['bois', 'Bois'], ['conteneur', 'Conteneur'], ['chimie', 'Chimie'], ['postal', 'Courrier'], ['bagage', 'Bagages']]) },
  { cle: 'colis', titre: 'Colis express', choix: choix([0, 10, 25, 50, 75, 100, 150, 200], [['orange', 'Carton'], ['medical', 'Glacière'], ['prioritaire', 'Vitrine'], ['confidentiel', 'Rondin'], ['douane', 'Conteneur'], ['danger', 'Cuve'], ['recommande', 'Enveloppe'], ['avion', 'Valise']]) },
  // Les thèmes s'ouvrent plus tôt que les habillages (demande d'Antoni).
  { cle: 'ambiance', titre: 'Thèmes', choix: choix([0, 5, 10, 20, 30, 40, 60, 80], [['entrepot', 'Entrepôt'], ['froid', 'Chambre froide'], ['verrerie', 'Verrerie'], ['menuiserie', 'Menuiserie'], ['port', 'Port'], ['labo', 'Laboratoire'], ['tri', 'Bureau de tri'], ['aero', 'Aéroport']]) },
];

const categorie = (cle) => CATEGORIES.find((c) => c.cle === cle);

export const defauts = () => Object.fromEntries(CATEGORIES.map((c) => [c.cle, c.choix[0].id]));

export const connu = (cle, id) => categorie(cle).choix.some((h) => h.id === id);

// Articles dont le palier a reculé quand l'ordre a changé, avec leur palier d'avant : un joueur qui les avait les garde.
const RECULES = { 'caisse:fragile': 10, 'colis:confidentiel': 10, 'colis:avion': 25 };
export const GARDABLES = Object.keys(RECULES);
export const ouvertsAvant = (express) => GARDABLES.filter((k) => express >= RECULES[k]);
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
