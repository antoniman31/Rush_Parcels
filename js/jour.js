// Colis du jour : la date, lue en heure de Paris, désigne un plateau pré-généré. Aucune requête, aucun serveur.
const PARIS = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit' });
// L'atelier de test peut faire croire qu'on est un autre jour : les primes du mois ne se testent pas autrement.
// Seul « maintenant » est remplacé : une date passée ou future se lit toujours telle qu'elle est.
let simulee = null;
export const simulerDate = (date) => { simulee = date; };
export const dateParis = (instant) => (simulee && Math.abs(instant - Date.now()) < 60000 ? simulee : PARIS.format(instant));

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

// Les cases d'une grille de mois : null avant le premier jour, puis une date par jour.
export function mois(date) {
  const premier = enJours(`${date.slice(0, 7)}-01`);
  const cases = Array(jourSemaine(enDate(premier))).fill(null);
  for (let j = premier; enDate(j).startsWith(date.slice(0, 7)); j++) cases.push(enDate(j));
  return cases;
}

const MOIS = ['Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin', 'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'];
export const libelleMois = (date) => `${MOIS[Number(date.slice(5, 7)) - 1]} ${date.slice(0, 4)}`;

// Date d'un essai, « 28 déc. » : la place manque pour l'année.
const COURT = new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', day: 'numeric', month: 'short' });
export const jourCourt = (ms) => COURT.format(ms);
// Le mois d'avant ou d'après, au premier jour.
export const moisVoisin = (date, ecart) => (ecart < 0 ? `${voisin(`${date.slice(0, 7)}-01`, -1).slice(0, 7)}-01` : `${voisin(`${date.slice(0, 7)}-28`, 4).slice(0, 7)}-01`);
// « de décembre », « d’avril ».
export const duMois = (date) => { const nom = MOIS[Number(date.slice(5, 7)) - 1].toLowerCase(); return `${/^[ao]/.test(nom) ? 'd’' : 'de '}${nom}`; };
