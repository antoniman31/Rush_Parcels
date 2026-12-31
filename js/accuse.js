import { duree, PENALITE } from './chrono.js';
import { EXPRESS_PAR_INDICE } from './indice.js';

// Ce que dit l'étiquette du bas sur le colis géant, sans DOM : jamais plus de deux lignes, et rien qui soit déjà écrit ailleurs sur l'écran.
const s = (n, mot) => `${n} ${mot}${n > 1 ? 's' : ''}`;

// Victoire : ce que ce colis a rapporté ou manqué, puis le prochain article à ouvrir.
export function lignesVictoire({ aide = false, special = false, express, gagne = 0, reserve, deTrop = 0, avant = 0, record, speciaux = 0, prochain = null, serie = 0, surprise = false, chapitre = null }) {
  const battu = avant && record < avant ? `Record battu\u00a0: ${avant} → ${record}` : '';
  const suite = serie ? `Série de ${s(serie, 'jour')}` : '';
  const lignes = [];
  if (aide) lignes.push({ image: 'lightbulb', titre: 'Pas d’Express', sous: battu || 'Tu as pris un indice' });
  // « chapitre » : les Express du chapitre, quand ce colis vient d’en ajouter un ; un indice tous les cinq.
  else if (gagne) lignes.push({ image: 'lightbulb', titre: `+${s(gagne, 'indice')}`, sous: battu || suite || (gagne === 1 && chapitre && chapitre % EXPRESS_PAR_INDICE === 0 ? `${chapitre} Express dans ce chapitre` : `Tu en as ${reserve}`) });
  else if (surprise) lignes.push({ image: 'inventory_2', titre: 'Une surprise t’attend', sous: battu || suite });
  else if (special && express) lignes.push({ image: 'diamond', titre: 'Express gardé', sous: battu || 'Mais pas d’indice gagné' });
  else if (chapitre) {
    const reste = EXPRESS_PAR_INDICE - (chapitre % EXPRESS_PAR_INDICE);
    lignes.push({ image: 'lightbulb', titre: battu ? `Indice dans ${reste} Express` : 'Prochain indice', sous: battu || `encore ${reste} Express`, part: (chapitre % EXPRESS_PAR_INDICE) / EXPRESS_PAR_INDICE });
  }
  else if (deTrop) lignes.push({ image: 'bolt', titre: `${s(deTrop, 'coup')} de trop`, sous: battu || suite || 'pour décrocher l’Express' });
  else if (suite) lignes.push({ image: 'local_fire_department', titre: suite, sous: battu });
  // Un chapitre fini ne se reproduit pas : il passe avant l'article, qui sera là au colis suivant.
  if (speciaux) lignes.push({ image: 'diamond', titre: `+${speciaux} indices spéciaux`, sous: 'Chapitre terminé' });
  else if (prochain) lignes.push({ article: prochain, titre: `${prochain.cle === 'ambiance' ? 'Thème' : prochain.cle === 'colis' ? 'Colis' : 'Caisses'} «\u00a0${prochain.nom}\u00a0»`, sous: `encore ${prochain.reste} Express`, part: prochain.part });
  return lignes;
}

// Défaite : le minimum se tait s'il est masqué. Au « Sans faute », « vies » est donné et compte seul.
export function lignesDefaite({ minimum, masquer = false, vies = null, livres = 0, record = 0, essais = null, livre = false }) {
  const faisable = masquer ? '' : `Faisable en ${s(minimum, 'coup')}`;
  if (essais !== null) return [{ image: 'inventory_2', titre: essais ? `Il reste ${s(essais, 'essai')}` : 'Plus d’essai aujourd’hui', sous: livre ? 'Ton colis reste livré' : essais ? faisable : 'Reviens demain' }];
  if (vies === null) return faisable ? [{ image: 'bolt', titre: faisable }] : [];
  // Le raté tombe sur le dernier coup permis : « faisable en 2 coups » sous « 2 coups » se lirait comme une réussite.
  if (vies) return [{ image: 'local_fire_department', titre: `Il reste ${s(vies, 'vie')}`, sous: masquer ? '' : `Le colis devait sortir en ${s(minimum, 'coup')}` }];
  return [{ image: 'trophy', titre: livres ? `${livres} colis livrés`.replace(/^1 colis livrés/, '1 colis livré') : 'Aucun colis livré', sous: `Ton record\u00a0: ${record} colis` }];
}

// L'écart se compte sur les secondes affichées, sinon « 0:52 » et « 1:01 » pourraient donner 8 ou 10.
function ecart(ms, autre) {
  const n = Math.abs(Math.floor(ms / 1000) - Math.floor(autre / 1000));
  return !n ? 'Moins d’une seconde' : n < 60 ? `${n} s` : `${Math.floor(n / 60)} min ${String(n % 60).padStart(2, '0')} s`;
}

// Arrivée du camion : le temps de chaque colis, l'écart avec le record, puis le cadeau de la toute première série.
// Avec un raté, le temps n'est pas retenu : ni record ni écart, mais la raison de la pénalité (décidé par Antoni).
export function lignesArrivee({ colis, temps, avant = 0, offerts = 0, rates = [] }) {
  if (rates.length) {
    const quels = [rates.slice(0, -1).join(', '), rates.at(-1)].filter(Boolean).join(' et ');
    return [
      { colis: colis.map((t, i) => (rates.includes(i + 1) ? 'raté' : t)), rates },
      { image: 'close', titre: `+${duree(rates.length * PENALITE)} de pénalité`, sous: `Colis ${quels} bloqué${rates.length > 1 ? 's' : ''} par la caisse fragile` },
      { image: 'timer', titre: 'Temps non retenu', sous: avant ? `ton record reste ${duree(avant)}` : 'Refais la série sans raté' },
    ];
  }
  const lignes = [{ colis }];
  if (!avant) lignes.push({ image: 'timer', titre: 'Premier temps', sous: 'à battre la prochaine fois' });
  else if (temps < avant) lignes.push({ image: 'trophy', titre: `${ecart(temps, avant)} de mieux`, sous: `ancien temps\u00a0: ${duree(avant)}` });
  else lignes.push({ image: 'timer', titre: `${ecart(temps, avant)} de trop`, sous: `ton record\u00a0: ${duree(avant)}` });
  if (offerts) lignes.push({ image: 'lightbulb', titre: `+${s(offerts, 'indice')}`, sous: 'offerts pour ta première série' });
  return lignes;
}
