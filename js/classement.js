// Reclassement du 29/12/2026 : les 400 premiers niveaux ont changé de numéro, pas de plateau. Sans DOM.
// Chaque niveau garde son ancien numéro (« a ») : c'est lui qui dit où ranger un score d'avant.

export const CLASSEMENT = 1;
const CHAMPS = ['meilleurs', 'palettes', 'fragiles', 'doubles'];

export function reclasser(p, lots) {
  // Des niveaux sans ancien numéro viennent d'une version d'avant, restée en cache : ne rien déplacer.
  if (p.classement >= CLASSEMENT || !CHAMPS.every((champ) => lots[champ].every((n) => n.a))) return p;
  const ranger = (champ) => Object.fromEntries(lots[champ].flatMap((n, i) => (p[champ][n.a] === undefined ? [] : [[i + 1, p[champ][n.a]]])));
  return { ...p, ...Object.fromEntries(CHAMPS.map((champ) => [champ, ranger(champ)])), classement: CLASSEMENT };
}
