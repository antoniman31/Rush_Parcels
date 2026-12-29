// Proposer d'installer le jeu, sans DOM. Rien ne sort de l'appareil.
const SEMAINE = 7 * 86400000;

// Safari n'a pas d'invitation : il faut guider à la main. L'iPad se présente comme un Mac, mais tactile.
export const surApple = ({ userAgent, platform, maxTouchPoints }) => /iPhone|iPad|iPod/.test(userAgent) || (platform === 'MacIntel' && maxTouchPoints > 1);

// « fois|date » ; une note abîmée compte comme jamais vue.
export function lireVu(brut) {
  const [fois, quand] = (brut || '').split('|').map(Number);
  return Number.isInteger(fois) && fois > 0 && Number.isFinite(quand) ? { fois, quand } : { fois: 0, quand: 0 };
}

export const aProposer = ({ livres, vu, maintenant }) => livres >= 6 && (vu.fois === 0 || (vu.fois === 1 && maintenant - vu.quand >= SEMAINE));
