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

export const voisin = (date, ecart) => enDate(enJours(date) + ecart);
const MOIS_COURTS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
export const dateCourte = (date) => `${Number(date.slice(8))} ${MOIS_COURTS[Number(date.slice(5, 7)) - 1]}`;

// La série se rejoue depuis le premier jour : rien à sauvegarder. Un joker est gagné tous les 7 jours
// d'affilée (2 au plus) et couvre tout seul un jour raté, sans compter comme livré.
export function bilanSerie(faits, aujourdhui) {
  const dates = Object.keys(faits).sort();
  let [serie, jokers, record, dernierJoker] = [0, 0, 0, ''];
  const fin = enJours(aujourdhui);
  for (let j = dates.length ? enJours(dates[0]) : fin + 1; j <= fin; j++) {
    const date = enDate(j);
    if (faits[date] !== undefined) {
      serie += 1;
      if (serie % 7 === 0) jokers = Math.min(2, jokers + 1);
      record = Math.max(record, serie);
    } else if (j === fin) {
      break; // aujourd'hui peut encore être fait
    } else if (jokers > 0) {
      jokers -= 1;
      dernierJoker = date;
    } else {
      serie = 0;
    }
  }
  return { serie, jokers, record, dernierJoker };
}

export const serie = (faits, aujourdhui) => bilanSerie(faits, aujourdhui).serie;

// Vrai si la date tombe dans les 7 derniers jours : l'annonce du joker ne reste pas affichée pour toujours.
export const recent = (date, aujourdhui) => date !== '' && enJours(aujourdhui) - enJours(date) < 7;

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

// Date d'un essai, « 28 déc. » : la place manque pour l'année.
const COURT = new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', day: 'numeric', month: 'short' });
export const jourCourt = (ms) => COURT.format(ms);
