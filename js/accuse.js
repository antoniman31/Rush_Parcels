// Ce que dit l'étiquette du bas sur le colis géant, sans DOM : jamais plus de deux lignes, et rien qui soit déjà écrit ailleurs sur l'écran.
const s = (n, mot) => `${n} ${mot}${n > 1 ? 's' : ''}`;

// Victoire : ce que ce colis a rapporté ou manqué, puis le prochain article à ouvrir.
export function lignesVictoire({ aide = false, special = false, express, gagne = 0, reserve, deTrop = 0, avant = 0, record, speciaux = 0, prochain = null }) {
  const battu = avant && record < avant ? `Record battu : ${avant} → ${record}` : '';
  const lignes = [];
  if (aide) lignes.push({ image: 'lightbulb', titre: 'Pas d’Express', sous: battu || 'Tu as pris un indice' });
  else if (gagne) lignes.push({ image: 'lightbulb', titre: `+ ${s(gagne, 'indice')}`, sous: battu || `Tu en as ${reserve}` });
  else if (special && express) lignes.push({ image: 'diamond', titre: 'Express gardé', sous: battu || 'Indice spécial : pas d’indice gagné' });
  else if (deTrop) lignes.push({ image: 'bolt', titre: `${s(deTrop, 'coup')} de trop`, sous: battu || 'pour décrocher l’Express' });
  // Un chapitre fini ne se reproduit pas : il passe avant l'article, qui sera là au colis suivant.
  if (speciaux) lignes.push({ image: 'diamond', titre: `+ ${speciaux} indices spéciaux`, sous: 'Chapitre terminé' });
  else if (prochain) lignes.push({ article: prochain, titre: `${prochain.cle === 'ambiance' ? 'Thème' : prochain.cle === 'colis' ? 'Colis' : 'Caisses'} ${prochain.nom}`, sous: `encore ${prochain.reste} Express`, part: prochain.part });
  return lignes;
}

// Défaite : le minimum se tait s'il est masqué. Au « Sans faute », « vies » est donné et compte seul.
export function lignesDefaite({ minimum, masquer = false, vies = null, livres = 0, record = 0 }) {
  const faisable = masquer ? '' : `Faisable en ${s(minimum, 'coup')}`;
  if (vies === null) return faisable ? [{ image: 'bolt', titre: faisable }] : [];
  if (vies) return [{ image: 'local_fire_department', titre: `Il reste ${s(vies, 'vie')}`, sous: faisable }];
  return [{ image: 'trophy', titre: livres ? `${livres} colis livrés`.replace(/^1 colis livrés/, '1 colis livré') : 'Aucun colis livré', sous: `Ton record : ${record} colis` }];
}
