// Habillages et ambiances débloqués par les tampons Express, sans DOM.
const choix = (seuils, liste) => liste.map(([id, nom], i) => ({ id, nom, seuil: seuils[i] }));

// Même rang, même famille : les caisses et leur colis s'ouvrent ensemble, puis leur thème (ordre décidé par Antoni le 29/12/2026). Les identifiants des colis datent d'anciens dessins et restent dans les sauvegardes.
const TENUES = [0, 5, 15, 25, 40, 55, 70, 90];
export const CATEGORIES = [
  { cle: 'caisse', titre: 'Caisses', choix: choix(TENUES, [['carton', 'Carton'], ['postal', 'Courrier'], ['conteneur', 'Conteneur'], ['bagage', 'Bagages'], ['chimie', 'Chimie'], ['frigo', 'Frigo'], ['fragile', 'Fragile'], ['bois', 'Bois']]) },
  { cle: 'colis', titre: 'Colis express', choix: choix(TENUES, [['orange', 'Carton'], ['recommande', 'Enveloppe'], ['douane', 'Conteneur'], ['avion', 'Valise'], ['danger', 'Cuve'], ['medical', 'Glacière'], ['prioritaire', 'Vitrine'], ['confidentiel', 'Rondin']]) },
  { cle: 'ambiance', titre: 'Thèmes', choix: choix([0, 10, 20, 30, 45, 58, 80, 100], [['entrepot', 'Entrepôt'], ['tri', 'Bureau de tri'], ['port', 'Port'], ['aero', 'Aéroport'], ['labo', 'Laboratoire'], ['froid', 'Chambre froide'], ['verrerie', 'Verrerie'], ['menuiserie', 'Menuiserie']]) },
];

const categorie = (cle) => CATEGORIES.find((c) => c.cle === cle);

export const defauts = () => Object.fromEntries(CATEGORIES.map((c) => [c.cle, c.choix[0].id]));

export const connu = (cle, id) => categorie(cle).choix.some((h) => h.id === id);

// Seul le nombre d'Express décide : changer l'ordre ou les paliers ouvre et referme (décidé par Antoni le 29/12/2026).
export const ouvert = (h, express) => express >= h.seuil;

// Après un effacement de la progression ou un changement de palier, un choix redevenu verrouillé cède la place à celui offert.
export function actif(progression, cle, express) {
  const { choix: liste } = categorie(cle);
  return liste.find((h) => h.id === progression[cle] && ouvert(h, express)) ?? liste[0];
}

// La famille d'un thème : la caisse et le colis de même rang. On porte ce qui est ouvert, on dit le palier du reste.
export function assortir(theme, express) {
  const rang = categorie('ambiance').choix.findIndex((h) => h.id === theme);
  const famille = ['caisse', 'colis'].map((cle) => [cle, categorie(cle).choix[rang]]);
  const fermes = famille.filter(([, h]) => !ouvert(h, express));
  const ids = (l) => Object.fromEntries(l.map(([cle, h]) => [cle, h.id]));
  return {
    famille: ids(famille),
    porter: ids(famille.filter((f) => !fermes.includes(f))),
    manque: fermes.length ? { quoi: fermes.map(([cle]) => cle), seuil: fermes[0][1].seuil } : null,
  };
}

// Le prochain article à ouvrir, le plus proche d'abord ; null quand tout est ouvert.
export function suivant(express) {
  const [h] = CATEGORIES.flatMap(({ cle, choix: liste }) => liste.filter((x) => !ouvert(x, express)).map((x) => ({ cle, ...x }))).sort((a, b) => a.seuil - b.seuil);
  return h ? { ...h, reste: h.seuil - express, part: express / h.seuil } : null;
}

// Ce qui vient de s'ouvrir depuis « annonce » Express, un palier à la fois.
export function nouveautes(annonce, express) {
  const neufs = CATEGORIES.flatMap(({ cle, choix: liste }) => liste.filter((h) => h.seuil > annonce && h.seuil <= express).map((h) => ({ cle, ...h })));
  const seuil = Math.min(...neufs.map((h) => h.seuil));
  return { seuil, articles: neufs.filter((h) => h.seuil === seuil) };
}
