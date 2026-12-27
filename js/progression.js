// Progression, sans DOM ni stockage : { v, meilleurs: { numéro: coups }, theme }.
export const THEMES = ['systeme', 'clair', 'sombre'];

export const vide = () => ({ v: 1, meilleurs: {}, theme: 'systeme' });

const estObjet = (o) => typeof o === 'object' && o !== null && !Array.isArray(o);

// Le texte vient du stockage ou d'un fichier importé : tout ce qui n'a pas la forme attendue est refusé.
export function lire(texte) {
  const refus = () => new Error('Sauvegarde illisible : choisis un fichier exporté par Rush_Parcels.');
  let o;
  try {
    o = JSON.parse(texte);
  } catch {
    throw refus();
  }
  if (!estObjet(o) || o.v !== 1 || !estObjet(o.meilleurs)) throw refus();
  const theme = o.theme ?? 'systeme';
  const bons = Object.entries(o.meilleurs).every(([n, c]) => /^[1-9]\d{0,3}$/.test(n) && Number.isInteger(c) && c > 0);
  if (!bons || !THEMES.includes(theme)) throw refus();
  return { v: 1, meilleurs: { ...o.meilleurs }, theme };
}

export const ecrire = (p) => JSON.stringify(p);

export function reussir(p, niveau, coups) {
  const avant = p.meilleurs[niveau] ?? Infinity;
  return { ...p, meilleurs: { ...p.meilleurs, [niveau]: Math.min(avant, coups) } };
}

export const debloque = (p, niveau) => niveau === 1 || p.meilleurs[niveau - 1] !== undefined;

export function courant(p, total) {
  for (let n = 1; n <= total; n++) if (p.meilleurs[n] === undefined) return n;
  return total;
}

// L'import complète la progression au lieu de l'écraser.
export const fusionner = (ici, fichier) =>
  Object.entries(fichier.meilleurs).reduce((p, [n, c]) => reussir(p, n, c), ici);
