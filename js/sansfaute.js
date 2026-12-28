// « Sans faute » : des colis au hasard, l'Express à chaque fois ; le premier raté arrête la série. Sans DOM.
// La série en cours est gardée à part de la progression, comme la partie en cours : seul le record est sauvegardé.

// Le minimum le plus long qui peut sortir : la série commence court et se durcit.
export const plafond = (n) => 6 + 2 * n;

export const neuve = (precedent = '') => ({ n: 0, faits: precedent ? [precedent] : [], ici: '', fini: false });

// Jamais deux fois le même colis dans une série : refaire un niveau connu gonflerait le record.
export function tirer(niveaux, serie, hasard = Math.random) {
  const libres = niveaux.filter((x) => !serie.faits.includes(x.cle));
  const lot = libres.length ? libres : niveaux;
  const court = Math.min(...lot.map((x) => x.m));
  const candidats = lot.filter((x) => x.m <= Math.max(plafond(serie.n), court));
  return candidats[Math.floor(hasard() * candidats.length)].cle;
}

// Le texte vient du stockage : au moindre écart, pas de série en cours.
export function lireSerie(texte) {
  try {
    const o = JSON.parse(texte);
    const cle = (c) => typeof c === 'string' && /^(jeu|pal|fra|dou)\/[1-9]\d{0,2}$/.test(c);
    if (!Number.isInteger(o.n) || o.n < 0 || !Array.isArray(o.faits) || !o.faits.every(cle) || !cle(o.ici) || typeof o.fini !== 'boolean') return null;
    return { n: o.n, faits: o.faits, ici: o.ici, fini: o.fini };
  } catch {
    return null;
  }
}
