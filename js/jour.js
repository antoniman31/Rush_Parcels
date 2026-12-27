// Colis du jour : la date, lue en heure de Paris, désigne un plateau pré-généré. Aucune requête, aucun serveur.
const PARIS = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit' });
export const dateParis = (instant) => PARIS.format(instant);

// Une date seule se calcule en UTC : ni fuseau ni changement d'heure ne la décalent.
const enJours = (date) => Date.parse(`${date}T00:00:00Z`) / 86400000;
const enDate = (jours) => new Date(jours * 86400000).toISOString().slice(0, 10);
const jourSemaine = (date) => (enJours(date) + 3) % 7; // 0 = lundi ; le 1er janvier 1970 était un jeudi

export const colisDu = (listes, date) => {
  const liste = listes[jourSemaine(date)];
  return liste[Math.floor((enJours(date) + 3) / 7) % liste.length];
};

export function libelleDate(date) {
  const noms = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];
  return `${noms[jourSemaine(date)]} ${date.slice(8)}/${date.slice(5, 7)}`;
}

// Jours d'affilée jusqu'à aujourd'hui ; tant que le colis du jour n'est pas fait, la série d'hier tient.
export function serie(faits, aujourdhui) {
  let jour = enJours(aujourdhui);
  if (faits[enDate(jour)] === undefined) jour -= 1;
  let n = 0;
  while (faits[enDate(jour - n)] !== undefined) n += 1;
  return n;
}

// Les cases d'une grille de mois : null avant le premier jour, puis une date par jour.
export function mois(date) {
  const premier = enJours(`${date.slice(0, 7)}-01`);
  const cases = Array(jourSemaine(enDate(premier))).fill(null);
  for (let j = premier; enDate(j).startsWith(date.slice(0, 7)); j++) cases.push(enDate(j));
  return cases;
}

const MOIS = ['Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin', 'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'];
export const libelleMois = (date) => `${MOIS[Number(date.slice(5, 7)) - 1]} ${date.slice(0, 4)}`;

// Un jour livré après coup est noté à part : il rapporte son tampon, sans réparer la série.
export function livrer(p, date, coups, aujourdhui) {
  const tard = date !== aujourdhui && p.jour[date] === undefined;
  return {
    ...p,
    jour: { ...p.jour, [date]: Math.min(p.jour[date] ?? Infinity, coups) },
    rattrapes: tard ? [...p.rattrapes, date] : p.rattrapes,
  };
}

export const aTemps = (p) => Object.fromEntries(Object.entries(p.jour).filter(([d]) => !p.rattrapes.includes(d)));
