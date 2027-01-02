// Primes du colis du jour, sans DOM. Tout se rejoue depuis le premier jour livré ; seuls sont gardés les jours payés, le dernier
// refus, les essais, et les gains déjà ouverts : un gain n'entre dans la réserve qu'à l'ouverture de la surprise.
import { colisDu, voisin, mois } from './jour.js';

export const ESSAIS_PAR_JOUR = 4;
export const PALIERS_MOIS = [7, 14, 21]; // jours livrés dans le mois, même pas d'affilée
export const JOURS_PAYABLES = 2; // au-delà, la série ne voudrait plus rien dire
// Ce que rapporte chaque gain : { special } ou { normal }.
const VALEURS = { paire: { normal: 1 }, m7: { special: 2 }, m14: { special: 2 }, m21: { special: 2 }, mois: { special: 4 }, exp: { special: 1 } };
export const gainValable = (id) => /^((paire|exp):\d{4}-\d{2}-\d{2}|(m7|m14|m21|mois):\d{4}-\d{2})$/.test(id);
export const valeur = (id) => VALEURS[id.split(':')[0]];
const somme = (ids, quoi) => ids.reduce((n, id) => n + (valeur(id)[quoi] ?? 0), 0);

// Les indices déjà en réserve, moins ceux qui ont payé un jour raté.
export const normauxGagnes = (p) => somme(p.ouvertes, 'normal');
export const speciauxGagnes = (p) => somme(p.ouvertes, 'special') - p.payes.length;

// Rejoue chaque jour jusqu'à « aujourdhui ». « colis » : les listes de plateaux, pour reconnaître un Express.
export function rejouer(p, colis, aujourdhui) {
  const dates = Object.keys(p.jour).filter((d) => d <= aujourdhui).sort();
  const gains = [];
  let [serie, record, paire, express, compte] = [0, 0, 0, 0, 0];
  const jourDe = {}; // le jour où chaque gain est tombé, pour le calendrier : les paliers du mois ne portent que le mois
  if (!dates.length) return { serie, record, paire, express, compte, gains, jourDe };
  for (let date = dates[0]; date <= aujourdhui; date = voisin(date, 1)) {
    const m = date.slice(0, 7);
    if (date.endsWith('-01')) compte = 0; // chaque mois repart de zéro, la série continue
    const coups = p.jour[date];
    const avant = gains.length;
    if (coups !== undefined) {
      serie += 1;
      paire += 1;
      compte += 1;
      express = coups <= colisDu(colis, date).m ? express + 1 : 0;
      if (paire % 2 === 0) gains.push(`paire:${date}`);
      if (PALIERS_MOIS.includes(compte)) gains.push(`m${compte}:${m}`);
      if (express && express % 7 === 0) gains.push(`exp:${date}`);
    } else if (p.payes.includes(date)) {
      serie += 1; // il tient la série et le mois, sans rapporter lui-même
      express = 0;
    } else if (date === aujourdhui) {
      break; // il peut encore être livré
    } else {
      serie = 0;
      paire = 0;
      express = 0;
      compte = Math.min(21, compte - compte % 7); // les jours depuis la dernière prime sont perdus
    }
    record = Math.max(record, serie);
    if (voisin(date, 1).endsWith('-01') && moisComplet(p, date)) gains.push(`mois:${m}`);
    for (const id of gains.slice(avant)) jourDe[id] ??= date;
  }
  return { serie, record, paire, express, compte, gains: [...new Set(gains)], jourDe };
}

// Tous les jours du mois livrés ou payés.
export const moisComplet = (p, date) => mois(date).every((d) => !d || p.jour[d] !== undefined || p.payes.includes(d));

// Ce que chaque jour a débloqué. Seuls les gains ouverts : la case ne doit pas dévoiler une surprise en attente.
export function gainsParJour(p, colis, aujourdhui) {
  const { gains, jourDe } = rejouer(p, colis, aujourdhui);
  const jours = {};
  for (const id of gains.filter((g) => p.ouvertes.includes(g))) {
    const j = (jours[jourDe[id]] ??= { normal: 0, special: 0 });
    j.normal += valeur(id).normal ?? 0;
    j.special += valeur(id).special ?? 0;
  }
  return jours;
}

export const aOuvrir = (p, colis, aujourdhui) => rejouer(p, colis, aujourdhui).gains.filter((id) => !p.ouvertes.includes(id));
export const ouvrir = (p, ids) => ({ ...p, ouvertes: [...new Set([...p.ouvertes, ...ids])] });

// Les jours ratés que l'on peut encore payer : juste après le dernier jour tenu, deux au plus, et seulement si la réserve suffit.
export function aSauver(p, aujourdhui, speciaux) {
  const tenus = [...Object.keys(p.jour), ...p.payes].filter((d) => d < aujourdhui).sort();
  const dernier = tenus.at(-1);
  if (!dernier) return [];
  const manques = [];
  for (let d = voisin(dernier, 1); d < aujourdhui && manques.length <= JOURS_PAYABLES; d = voisin(d, 1)) manques.push(d);
  if (!manques.length || manques.length > JOURS_PAYABLES || manques.length > speciaux || p.refus >= manques.at(-1)) return [];
  return manques;
}
export const payer = (p, dates) => ({ ...p, payes: [...new Set([...p.payes, ...dates])].sort() });
export const refuser = (p, dates) => ({ ...p, refus: dates.at(-1) });

// Un essai est compté dès son premier coup : le quitter ou le recommencer ne le rend pas.
export const essaisFaits = (p, date) => p.tentatives[date]?.n ?? 0;
// Mode test : Antoni veut rejouer autant qu’il faut pour vérifier, sans que rien ne soit compté.
let illimite = false;
export const sansLimite = () => { illimite = true; };
export const essaisRestants = (p, date) => (illimite ? ESSAIS_PAR_JOUR : Math.max(0, ESSAIS_PAR_JOUR - essaisFaits(p, date)));
export const entamer = (p, date) => ({ ...p, tentatives: { ...p.tentatives, [date]: { ...p.tentatives[date], n: Math.min(ESSAIS_PAR_JOUR, essaisFaits(p, date) + 1) } } });
// « r » : le rang de l'essai qui a livré le colis, pour les statistiques. Rejouer ensuite ne le change pas.
export function livrerJour(p, date, coups) {
  const t = p.tentatives[date] ?? { n: 1 };
  return { ...p, jour: { ...p.jour, [date]: Math.min(p.jour[date] ?? Infinity, coups) }, tentatives: { ...p.tentatives, [date]: { ...t, r: t.r ?? t.n } } };
}
export const jourPerdu = (p, date) => p.jour[date] === undefined && essaisRestants(p, date) === 0;
// Refaire n'a de sens que sans Express, et s'il reste un essai.
export const rejouable = (p, date, min) => essaisRestants(p, date) > 0 && !(p.jour[date] <= min);

// Passé un premier mois joué du 1er au dernier jour, les primes n'ont plus rien à cacher (décidé par Antoni).
function premierMoisEntier(p, aujourdhui) {
  const debut = Object.keys(p.jour).sort()[0];
  if (!debut) return false;
  const plein = debut.endsWith('-01') ? debut : voisin(mois(debut).filter(Boolean).at(-1), 1);
  return aujourdhui.slice(0, 7) > plein.slice(0, 7);
}

// Ce que montre le bandeau pour le mois de « date » : quatre primes, les gagnées puis la prochaine.
// « sauvables » : les jours ratés que l'on peut encore payer ; ils ne condamnent pas le mois complet.
export function bandeau(p, colis, date, aujourdhui, sauvables = []) {
  const { gains, compte } = rejouer(p, colis, aujourdhui);
  const m = date.slice(0, 7);
  const enCours = m === aujourdhui.slice(0, 7);
  const prochain = enCours ? PALIERS_MOIS.find((n) => !gains.includes(`m${n}:${m}`)) : undefined;
  const revelees = premierMoisEntier(p, aujourdhui);
  // Gagnée une fois, quel que soit le mois : on sait ce qu'elle contient.
  const connue = (nom) => revelees || gains.some((g) => g.startsWith(`${nom}:`));
  const cases = PALIERS_MOIS.map((n) => ({ jours: n, gagnee: gains.includes(`m${n}:${m}`), reste: n === prochain ? n - compte : null, connue: connue(`m${n}`) }));
  const jours = mois(date).filter(Boolean);
  const tenu = (d) => p.jour[d] !== undefined || p.payes.includes(d);
  const du = (nom) => somme(gains.filter((g) => g.split(':')[1].startsWith(m)), nom);
  return {
    cases: [...cases, { jours: 0, gagnee: gains.includes(`mois:${m}`), reste: null, connue: connue('mois') }],
    enCours,
    compte,
    total: jours.length,
    livres: jours.filter(tenu).length,
    restants: jours.filter((d) => d >= aujourdhui && !tenu(d)).length,
    perdu: jours.some((d) => d < aujourdhui && !tenu(d) && !sauvables.includes(d)),
    normal: du('normal'),
    special: du('special'),
  };
}

// Le bon des 2 jours : « faits » vaut 0 ou 1 jour livré vers le prochain indice.
export function fichePaire(faits) {
  return {
    sujet: 'Prime des 2 jours',
    note: `${faits} / 2`,
    titre: '1 indice',
    texte: `${faits ? 'Encore 1 jour d’affilée.' : 'Livre le colis du jour 2 jours de suite.'} Un jour raté, sans rattrapage, repart de zéro.`,
    part: faits / 2,
  };
}

// La fiche d'un bon. « noms » : le mois affiché et le suivant, en toutes lettres.
export function ficheBon(b, i, { mois: nom, suivant }) {
  const c = b.cases[i];
  const nomDe = (x) => (x.jours ? `la prime des ${x.jours} jours` : 'le mois complet');
  const sujet = c.jours ? `Prime des ${c.jours} jours` : 'Mois complet';
  const titre = `${valeur(c.jours ? `m${c.jours}` : 'mois').special} indices spéciaux`;
  const Nom = nom[0].toUpperCase() + nom.slice(1);
  const de = /^[aeiouâéè]/.test(nom) ? `d’${nom}` : `de ${nom}`;
  const tard = `Plus assez de jours en ${nom}\u00a0: nouvelle chance en ${suivant}.`;
  if (c.gagnee) return { sujet, note: 'Gagnée', titre, texte: 'Ils sont dans ta réserve.', part: 1 };
  if (!c.connue) {
    const secret = { sujet: 'Prime', note: '?', titre: 'Encore un peu de patience' };
    if (!b.enCours) return { ...secret, titre: 'Pas encore découverte', texte: `${Nom} est fini\u00a0: gagne-la un autre mois pour la découvrir.` };
    // Les mystères se lèvent dans l'ordre : on renvoie au premier encore fermé.
    const premier = b.cases.findIndex((x) => !x.gagnee && !x.connue);
    if (i !== premier) return { ...secret, texte: `Elle attend son tour\u00a0: découvre d’abord ${nomDe(b.cases[premier])}.` };
    if (!c.jours) return { ...secret, texte: b.perdu ? tard : `Livre tous les jours ${de} pour découvrir ce qu’elle cache.` };
    const manque = c.jours - b.compte;
    return { ...secret, texte: manque > b.restants ? tard : `Livre ${manque} colis du jour de plus ce mois-ci pour découvrir ce qu’elle cache.` };
  }
  if (!b.enCours) return { sujet, note: 'Manquée', titre, texte: `${Nom} est fini.` };
  if (!c.jours) {
    const fiche = { sujet, note: `${b.livres} / ${b.total}`, titre };
    if (b.perdu) return { ...fiche, texte: `Raté pour ${nom}\u00a0: il fallait livrer tous les jours. Nouvelle chance en ${suivant}.` };
    return { ...fiche, texte: `Il faut livrer tous les jours ${de}.`, part: b.livres / b.total };
  }
  const manque = c.jours - b.compte;
  const fiche = { sujet, note: `${b.compte} / ${c.jours}`, titre };
  if (manque > b.restants) return { ...fiche, texte: tard };
  return { ...fiche, texte: `Encore ${manque} colis du jour livré${manque > 1 ? 's' : ''} ce mois-ci.`, part: b.compte / c.jours };
}

// Ce que dit la surprise. Les gains de même sorte se réunissent : jamais plus de quatre lignes, même après un mois sans passer.
const s = (n, mot) => `${n} ${mot}${n > 1 ? 's' : ''}`;
export function lignesSurprise(ids) {
  const de = (nom) => ids.filter((id) => id.startsWith(`${nom}:`));
  const paliers = PALIERS_MOIS.filter((n) => de(`m${n}`).length);
  const special = (n, detail) => ({ image: 'diamond', titre: `+${n} ${n > 1 ? 'indices spéciaux' : 'indice spécial'}`, detail });
  const lignes = [];
  if (de('mois').length) lignes.push(special(somme(de('mois'), 'special'), 'mois complet'));
  if (paliers.length) lignes.push(special(somme(paliers.flatMap((n) => de(`m${n}`)), 'special'), `${[paliers.slice(0, -1).join(', '), paliers.at(-1)].filter(Boolean).join(' et ')} jours livrés`));
  if (de('exp').length) lignes.push(special(somme(de('exp'), 'special'), '7 Express d’affilée'));
  if (de('paire').length) lignes.push({ image: 'lightbulb', titre: `+${s(somme(de('paire'), 'normal'), 'indice')}`, detail: '2 jours d’affilée' });
  return { titre: de('mois').length ? 'Mois complet\u00a0!' : paliers.length ? `${paliers.at(-1)} jours livrés\u00a0!` : de('exp').length ? '7 Express d’affilée\u00a0!' : '2 jours d’affilée\u00a0!', lignes };
}
// Les jetons qui sortent du colis : quatre au plus, au moins un de chaque sorte.
export function jetons(ids) {
  const n = Math.min(4, somme(ids, 'normal'));
  const d = Math.min(4 - Math.min(n, 1), somme(ids, 'special'));
  const l = [...Array(d).fill('diamond')];
  for (let i = 0; i < Math.min(n, 4 - d); i++) l.splice(Math.ceil(l.length / 2), 0, 'lightbulb');
  return l;
}
