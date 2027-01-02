// La piste du bandeau : des zones, et la place du colis entre 0 et 1. Sans DOM, pour être testée.
import { bordereau, limite, seuilStandard } from './notes.js';

// Trois zones de même largeur : à l'échelle, l'Express d'un long niveau écraserait les deux autres.
export function piste(coups, min, aide) {
  const seuil = seuilStandard(min);
  const textes = [`${min} max`, `${seuil} max`, `${seuil + 1} et plus`];
  const zones = bordereau(coups, min, aide).map((z, i) => ({ ...z, texte: textes[i], part: 1 }));
  const rang = zones.findIndex((z) => z.vise);
  // « + 1 » : au dernier coup permis, le colis est encore dans sa zone, pas sur la limite.
  const [avant, longueur] = [[0, min + 1], [min, seuil - min + 1], [seuil, limite(min) - seuil]][rang];
  // Un indice fait quitter l'Express avant d'en avoir joué les coups : le colis entre alors dans la zone suivante.
  return { zones, x: (rang + Math.min(1, Math.max(0, coups - avant) / longueur)) / 3 };
}

// Minimum masqué : la piste mène au record du joueur, qu'il connaît déjà. Elle ne peut donc rien trahir.
export function pisteRecord(coups, record) {
  if (!record) return { zones: [{ id: 'vide', nom: 'Premier essai', part: 1 }], x: 0 };
  return {
    zones: [{ id: 'express', nom: `Ton record\u00a0: ${record}`, vise: coups <= record, part: 4 }, { id: 'vide', nom: '', part: 1 }],
    x: coups <= record ? (0.8 * coups) / (record + 1) : Math.min(1, 0.8 + (coups - record) / 50),
  };
}

export const pisteSans = (coups, min, masquer) => ({
  zones: [{ id: 'express', nom: 'Express', texte: masquer ? 'masqué' : `${min} max`, vise: true, part: 3 }, { id: 'rate', nom: 'Raté', texte: 'une vie', part: 1 }],
  x: masquer ? 0 : Math.min(1, (0.75 * coups) / (min + 1)),
});

// « rates » : rangs des colis ratés, de 1 à 5. Celui du dernier est barré dès l'arrêt, avant le passage au suivant.
export const pisteCourse = (rang, temps, total, rates = []) => ({
  zones: Array.from({ length: total }, (_, i) => (rates.includes(i + 1)
    ? { id: 'manque', nom: 'raté', vise: i === rang, part: 1 }
    : { id: i < rang ? 'express' : 'vide', nom: i < rang ? temps[i] : i === rang ? 'ici' : String(i + 1), vise: i === rang, part: 1 })),
  x: (Math.min(rang, total - 1) + 0.5) / total,
});

export const pisteSolution = (rang, total, record) => ({ zones: [{ id: 'express', nom: record ? `Ton record\u00a0: ${record}` : 'Solution', vise: true, part: 1 }], x: rang / total });
