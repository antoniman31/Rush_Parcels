// Compteurs d'activité, sans DOM : ils restent sur l'appareil et dans la sauvegarde exportée, rien n'est envoyé.
// { temps : ms, coups, livraisons, annulations, recommencees, suite : Express d'affilée en cours, affilee : leur record, jours : { date : livraisons du jour } }
export const PAUSE = 60000; // au-delà d'une minute sans coup, le joueur est parti : ce temps-là n'est pas du jeu

// Depuis les statistiques « Détails » : cases parcourues, glissements mesurés, colis ratés au camion, rushs finis et leurs Express.
const NOMBRES = ['temps', 'coups', 'livraisons', 'annulations', 'recommencees', 'suite', 'affilee', 'cases', 'glisses', 'camionRates', 'rushs', 'rushExpress'];
const NIVEAU = /^(jeu|pal|fra|dou)\/[1-9]\d{0,3}$/;
export const neufs = () => ({ ...Object.fromEntries(NOMBRES.map((n) => [n, 0])), jours: {}, essais: {} });

export const ajouter = (c, nom, n = 1) => ({ ...c, [nom]: c[nom] + n });

export const tempsDepuis = (dernier, maintenant) => {
  const ms = dernier === null ? 0 : maintenant - dernier;
  return ms > 0 && ms <= PAUSE ? Math.round(ms) : 0;
};

export const noterCoup = (c, date, ms) => ({ ...c, coups: c.coups + 1, temps: c.temps + ms, jours: { ...c.jours, [date]: c.jours[date] ?? 0 } });
export const noterLivraison = (c, date) => ({ ...c, livraisons: c.livraisons + 1, jours: { ...c.jours, [date]: (c.jours[date] ?? 0) + 1 } });

// Un glissement : sa longueur en cases.
export const noterGlissement = (c, cases) => ({ ...c, cases: c.cases + Math.abs(cases), glisses: c.glisses + 1 });
// Un essai commence au premier coup d'un niveau : c'est ce qui désigne la bête noire.
export const noterDebut = (c, cle) => ({ ...c, essais: { ...c.essais, [cle]: (c.essais[cle] ?? 0) + 1 } });

export function noterExpress(c, ok) {
  const suite = ok ? c.suite + 1 : 0;
  return { ...c, suite, affilee: Math.max(c.affilee, suite) };
}

// Du lundi au dimanche de la semaine de « date ». Tout en UTC : une date de Paris n'est ici qu'un jour du calendrier.
export function semaine(jours, date) {
  const jour = new Date(`${date}T12:00:00Z`);
  const lundi = jour.getTime() - ((jour.getUTCDay() + 6) % 7) * 86400000;
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(lundi + i * 86400000).toISOString().slice(0, 10);
    return [d, jours[d] ?? 0];
  });
}

// Les « nombre » dernières semaines entières, celle de « date » comprise.
export const semaines = (jours, date, nombre) => Array.from({ length: nombre }, (_, i) => {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - (nombre - 1 - i) * 7);
  return semaine(jours, d.toISOString().slice(0, 10));
}).flat();

const entier = (n) => Number.isSafeInteger(n) && n >= 0;
// null si la forme n'est pas la bonne : la sauvegarde est alors refusée en entier.
export function lireCompteurs(o) {
  if (typeof o !== 'object' || o === null || Array.isArray(o)) return null;
  const c = { ...neufs(), ...Object.fromEntries(NOMBRES.filter((n) => n in o).map((n) => [n, o[n]])) };
  const jours = o.jours ?? {};
  if (typeof jours !== 'object' || Array.isArray(jours)) return null;
  if (!NOMBRES.every((n) => entier(c[n])) || !Object.entries(jours).every(([d, n]) => /^\d{4}-\d{2}-\d{2}$/.test(d) && entier(n))) return null;
  const essais = o.essais ?? {};
  if (typeof essais !== 'object' || Array.isArray(essais) || !Object.entries(essais).every(([k, n]) => NIVEAU.test(k) && entier(n))) return null;
  return { ...c, jours: { ...jours }, essais: { ...essais } };
}

// Le plus grand des deux, jamais la somme : réimporter sa propre sauvegarde doublerait tout.
export function fusionnerCompteurs(a, b) {
  const jours = { ...a.jours };
  for (const [d, n] of Object.entries(b.jours)) jours[d] = Math.max(jours[d] ?? 0, n);
  const essais = { ...a.essais };
  for (const [k, n] of Object.entries(b.essais)) essais[k] = Math.max(essais[k] ?? 0, n);
  return { ...Object.fromEntries(NOMBRES.map((n) => [n, Math.max(a[n], b[n])])), suite: a.suite, jours, essais };
}
