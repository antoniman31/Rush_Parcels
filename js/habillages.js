// Habillages et ambiances débloqués par les tampons Express, sans DOM.
const choix = (seuils, liste) => liste.map(([id, nom], i) => ({ id, nom, seuil: seuils[i] }));

export const CATEGORIES = [
  { cle: 'caisse', titre: 'Caisses', choix: choix([0, 10, 25, 50, 75, 100, 150, 200], [['carton', 'Carton'], ['fragile', 'Fragile'], ['frigo', 'Frigo'], ['bois', 'Bois'], ['conteneur', 'Conteneur'], ['chimie', 'Chimie'], ['postal', 'Courrier'], ['bagage', 'Bagages']]) },
  { cle: 'colis', titre: 'Colis express', choix: choix([0, 10, 25, 50, 75, 100, 150, 200], [['orange', 'Orange'], ['confidentiel', 'Confidentiel'], ['avion', 'Avion'], ['medical', 'Médical'], ['douane', 'Douane'], ['danger', 'Danger'], ['recommande', 'Recommandé'], ['prioritaire', 'Prioritaire']]) },
  // Les thèmes s'ouvrent plus tôt que les habillages (demande d'Antoni).
  { cle: 'ambiance', titre: 'Thèmes', choix: choix([0, 5, 10, 20, 30, 40, 60, 80], [['entrepot', 'Entrepôt'], ['froid', 'Chambre froide'], ['verrerie', 'Verrerie'], ['menuiserie', 'Menuiserie'], ['port', 'Port'], ['labo', 'Laboratoire'], ['tri', 'Bureau de tri'], ['aero', 'Aéroport']]) },
];

const categorie = (cle) => CATEGORIES.find((c) => c.cle === cle);

export const defauts = () => Object.fromEntries(CATEGORIES.map((c) => [c.cle, c.choix[0].id]));

export const connu = (cle, id) => categorie(cle).choix.some((h) => h.id === id);

// Après un effacement de la progression, un choix redevenu verrouillé cède la place à celui offert.
export function actif(progression, cle, express) {
  const { choix: liste } = categorie(cle);
  return liste.find((h) => h.id === progression[cle] && express >= h.seuil) ?? liste[0];
}
