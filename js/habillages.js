// Habillages et ambiances débloqués par les tampons Express, sans DOM.
const choix = (seuils, liste) => liste.map(([id, nom, texte = ''], i) => ({ id, nom, texte, seuil: seuils[i] }));

export const CATEGORIES = [
  { cle: 'caisse', titre: 'Caisses', choix: choix([0, 10, 25, 50], [['carton', 'Carton'], ['fragile', 'Fragile'], ['frigo', 'Frigo'], ['bois', 'Bois']]) },
  { cle: 'colis', titre: 'Colis express', choix: choix([0, 10, 25, 50], [['orange', 'Orange', 'EXPRESS'], ['cadeau', 'Cadeau', 'EXPRESS'], ['avion', 'Avion', 'PAR AVION'], ['lingot', 'Lingot', '★ EXPRESS']]) },
  // Les thèmes s'ouvrent plus tôt que les habillages (demande d'Antoni).
  { cle: 'ambiance', titre: 'Thèmes', choix: choix([0, 5, 10, 20], [['entrepot', 'Entrepôt'], ['froid', 'Chambre froide'], ['chantier', 'Chantier'], ['foret', 'Forêt']]) },
];

const categorie = (cle) => CATEGORIES.find((c) => c.cle === cle);

export const defauts = () => Object.fromEntries(CATEGORIES.map((c) => [c.cle, c.choix[0].id]));

export const connu = (cle, id) => categorie(cle).choix.some((h) => h.id === id);

// Après un effacement de la progression, un choix redevenu verrouillé cède la place à celui offert.
export function actif(progression, cle, express) {
  const { choix: liste } = categorie(cle);
  return liste.find((h) => h.id === progression[cle] && express >= h.seuil) ?? liste[0];
}
