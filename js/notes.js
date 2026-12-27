// Le tampon d'envoi note une réussite par rapport au minimum du niveau. Il se déduit du meilleur score : rien de plus à sauvegarder.
export const seuilStandard = (min) => min + Math.max(2, Math.ceil(min / 4));

// Au-delà, le camion part sans le colis. « Annuler » coûte le coup : les six de marge laissent tâtonner, surtout sur les petits niveaux.
export const limite = (min) => 2 * min + 6;

export function tampon(coups, min) {
  const [id, nom] =
    coups <= min ? ['express', 'Express'] : coups <= seuilStandard(min) ? ['standard', 'Standard'] : ['differe', 'Différé'];
  return { id, nom, deTrop: coups - min };
}

// Le bordereau de l'écran de jeu : les trois tampons, celui qu'on vise et ceux qu'on a perdus pour cet essai.
export function bordereau(coups, min, aide) {
  const seuil = seuilStandard(min);
  const vise = tampon(aide ? Math.max(coups, min + 1) : coups, min).id;
  const cases = [['express', 'Express', `${min} coups`, min], ['standard', 'Standard', `${min + 1} à ${seuil}`, seuil],
    ['differe', 'Différé', `${seuil + 1} et plus`, Infinity]];
  return cases.map(([id, nom, texte, limite]) => ({ id, nom, texte, vise: id === vise, perdu: coups > limite || (aide && id === 'express') }));
}
