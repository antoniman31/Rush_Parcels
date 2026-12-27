// Signature de Réglages › À propos (règle commune « Interface »).
export const MENTION = 'Fait par AntoniMan31/Claude Code';

const JOUR_PARIS = new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', day: '2-digit', month: '2-digit', year: 'numeric' });

export function versionTexte(commit, dateIso) {
  const date = new Date(dateIso || NaN);
  const jour = Number.isNaN(date.getTime()) ? '' : ` · ${JOUR_PARIS.format(date)}`;
  return `version ${commit?.trim() || 'inconnue'}${jour}`;
}

// Un « dblclick » n'arrive pas partout au doigt et ne se tape pas au clavier : on compte deux appuis rapprochés.
export const estDoubleClic = (dernier, maintenant) => dernier > 0 && maintenant >= dernier && maintenant - dernier < 350;
