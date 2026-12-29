// Reclassement du 29/12/2026 : les 400 premiers niveaux ont changé de numéro, pas de plateau. Sans DOM.
// Chaque niveau garde son ancien numéro (« a ») : c'est lui qui dit où ranger un score d'avant.
import { tampon } from './notes.js';

export const CLASSEMENT = 1;
const CHAMPS = ['meilleurs', 'palettes', 'fragiles', 'doubles'];
const PAR_CHAPITRE = 20;

// Un chapitre parfait d'avant est éparpillé par le reclassement : ses médailles, déjà gagnées, sont notées à part.
function parfaites(p, lots) {
  const modes = CHAMPS.filter((champ) => {
    const express = lots[champ].filter((n) => p[champ][n.a] !== undefined && tampon(p[champ][n.a], n.m).id === 'express');
    const compte = {};
    for (const { a } of express) { const c = Math.ceil(a / PAR_CHAPITRE); compte[c] = (compte[c] ?? 0) + 1; }
    return Object.values(compte).some((n) => n >= PAR_CHAPITRE);
  }).length;
  return [...(modes ? ['parfaite'] : []), ...(modes === CHAMPS.length ? ['parfaites'] : [])];
}

export function reclasser(p, lots) {
  // Des niveaux sans ancien numéro viennent d'une version d'avant, restée en cache : ne rien déplacer.
  if (p.classement >= CLASSEMENT || !CHAMPS.every((champ) => lots[champ].every((n) => n.a))) return p;
  const ranger = (champ) => Object.fromEntries(lots[champ].flatMap((n, i) => (p[champ][n.a] === undefined ? [] : [[i + 1, p[champ][n.a]]])));
  return { ...p, ...Object.fromEntries(CHAMPS.map((champ) => [champ, ranger(champ)])), classement: CLASSEMENT, acquises: [...new Set([...p.acquises, ...parfaites(p, lots)])] };
}
