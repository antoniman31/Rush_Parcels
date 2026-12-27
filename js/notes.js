// Le tampon d'envoi note une réussite par rapport au minimum du niveau. Il se déduit du meilleur score : rien de plus à sauvegarder.
export const seuilStandard = (min) => min + Math.max(2, Math.ceil(min / 4));

export function tampon(coups, min) {
  const [id, nom] =
    coups <= min ? ['express', 'Express'] : coups <= seuilStandard(min) ? ['standard', 'Standard'] : ['differe', 'Différé'];
  return { id, nom, deTrop: coups - min };
}
