// Dessins des colis en SVG, sans DOM : les mêmes pour le plateau et la collection.
// Chaque dessin est fait couché (case de 62, marge de 3) puis tourné pour une pièce debout.
const CASE = 62;
const HAUT = CASE - 6;

// Les couleurs des colis sont celles des objets : identiques en clair et en sombre.
const C = {
  kraft: '#b98c54', kraftBord: '#6d4d29', adhesif: '#d9bb85', papier: '#fffaf0', noir: '#2b2014', gris: '#8a7b5c',
  rouge: '#c81e14', rougeFonce: '#8c1007', froid: '#cfe6f5', froidBande: '#8fc0e0', froidBord: '#3f7ba6', froidFonce: '#2c5a80',
  bois: '#b98d55', boisBord: '#5b3f1f', boisJoint: '#7a5630', latte: '#8a6134', clou: '#2e2011', marque: '#3f2a12', metal: '#4a4a4a',
};

const r = (x, y, w, h, fill, plus = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" ${plus}/>`;
const t = (x, y, texte, taille, fill, plus = '') =>
  `<text x="${x}" y="${y}" text-anchor="middle" font-family="system-ui,sans-serif" font-weight="900" font-size="${taille}" fill="${fill}" ${plus}>${texte}</text>`;
const boite = (w, fond, bord) => r(1, 1, w - 2, HAUT - 2, fond, `rx="7" stroke="${bord}" stroke-width="2"`);
function codeBarres(x, y, w, h) {
  let s = '';
  const largeurs = [2, 1, 3, 1, 1, 2];
  for (let px = x, i = 0; px < x + w - 3; px += largeurs[i++ % 6] + 1.6) s += r(px, y, largeurs[i % 6], h, C.noir);
  return s;
}
const etiquette = (x, y) => r(x, y, 34, 22, C.papier, 'rx="2"') + codeBarres(x + 3, y + 4, 28, 9) + r(x + 3, y + 16, 20, 2.5, C.gris);
const tampon = (x, y, w, texte, encre) =>
  r(x, y, w, 20, 'none', `stroke="${encre}" stroke-width="2" rx="3"`) + t(x + w / 2, y + 14, texte, 10, encre, 'letter-spacing="1"');
const milieu = HAUT / 2;

const carton = (w) => boite(w, C.kraft, C.kraftBord);
const bande = (w, couleur, h = 14) => r(1, milieu - h / 2, w - 2, h, couleur);
const sangle = (x, couleur, l = 14) => r(x, 1, l, HAUT - 2, couleur);
const verre = (x, y) =>
  r(x, y, 26, 26, C.papier, 'rx="2"') +
  `<path d="M${x + 6} ${y + 5}h14l-2 8q-5 5-10 0zM${x + 13} ${y + 16}v6M${x + 8} ${y + 22}h10" fill="none" stroke="${C.rouge}" stroke-width="2"/>`;
const flocon = (x, y) =>
  `<path d="M${x} ${y - 9}v18M${x - 8} ${y - 4.5}l16 9M${x - 8} ${y + 4.5}l16-9" stroke="${C.froidFonce}" stroke-width="2.2" stroke-linecap="round"/>`;
const floconEtiquette = (x, y) => r(x, y, 26, 26, C.papier, 'rx="2"') + flocon(x + 13, y + 13);
const degres = (x, y) => r(x, y, 32, 14, C.froidFonce, 'rx="2"') + t(x + 16, y + 10.5, '-18°', 9, C.papier);
const isotherme = (w) => boite(w, C.froid, C.froidBord);
const planches = (w) =>
  boite(w, C.bois, C.boisBord) +
  [HAUT / 3, (2 * HAUT) / 3].map((y) => `<path d="M2 ${y}H${w - 2}" stroke="${C.boisJoint}" stroke-width="1.5"/>`).join('');
const latte = (x) =>
  r(x, 2, 10, HAUT - 4, C.latte) + [9, HAUT - 9].map((y) => `<circle cx="${x + 5}" cy="${y}" r="2.2" fill="${C.clou}"/>`).join('');

// Pour chaque habillage : trois variantes à 2 cases, trois à 3 cases.
const CAISSES = {
  carton: {
    2: [
      (w) => carton(w) + bande(w, C.adhesif) + etiquette(9, 9),
      (w) => carton(w) + sangle(w / 2 - 8, C.adhesif, 16) + `<circle cx="24" cy="${milieu}" r="10" fill="${C.papier}"/>` +
        t(24, milieu + 4, '12', 10, C.rouge) + `<path d="M${w / 2 + 16} ${HAUT - 14}h34" stroke="${C.kraftBord}" stroke-width="2" stroke-dasharray="4 3"/>`,
      (w) => carton(w) + bande(w, C.adhesif, 12) + sangle(w / 2 - 6, C.adhesif, 12),
    ],
    3: [
      (w) => carton(w) + bande(w, C.adhesif) + etiquette(9, 9) + tampon(w - 66, milieu - 10, 52, 'COLIS', C.kraftBord),
      (w) => carton(w) + sangle(w * 0.22, C.adhesif) + sangle(w * 0.72, C.adhesif) + etiquette(w / 2 - 17, milieu - 11),
      (w) => carton(w) + sangle(w / 2 - 7, C.adhesif) + etiquette(10, milieu - 11) + tampon(w - 68, milieu - 10, 54, 'LOURD', C.boisBord),
    ],
  },
  fragile: {
    2: [
      (w) => carton(w) + bande(w, C.rouge, 16) + t(w / 2 + 14, milieu + 3.5, 'FRAGILE', 9, C.papier, 'letter-spacing="1.5"') + verre(9, milieu - 13),
      (w) => carton(w) + sangle(w - 34, C.rouge) + verre(10, milieu - 13) + tampon(40, milieu - 10, 40, 'HAUT', C.rougeFonce),
      (w) => carton(w) + r(1, 6, w - 2, 6, C.rouge) + r(1, HAUT - 12, w - 2, 6, C.rouge) + verre(w / 2 - 13, milieu - 13),
    ],
    3: [
      (w) => carton(w) + bande(w, C.rouge, 16) + [0.36, 0.7].map((p) => t(w * p, milieu + 3.5, 'FRAGILE', 9, C.papier, 'letter-spacing="1.5"')).join('') +
        verre(9, milieu - 13),
      (w) => carton(w) + verre(10, milieu - 13) + verre(w - 36, milieu - 13) + tampon(w / 2 - 40, milieu - 10, 80, 'FRAGILE', C.rougeFonce),
      (w) => carton(w) + [8, 18, w - 22, w - 12].map((x) => r(x, 2, 5, HAUT - 4, C.rouge)).join('') +
        t(w / 2, milieu - 2, 'NE PAS', 10, C.rougeFonce, 'letter-spacing="1"') + t(w / 2, milieu + 12, 'EMPILER', 10, C.rougeFonce, 'letter-spacing="1"'),
    ],
  },
  frigo: {
    2: [
      (w) => isotherme(w) + bande(w, C.froidBande) + floconEtiquette(9, 9) + degres(w - 42, HAUT - 24),
      (w) => isotherme(w) + r(4, 4, w - 8, 10, C.froidBord) + [28, w / 2, w - 28].map((x) => flocon(x, milieu + 7)).join(''),
      (w) => isotherme(w) + `<path d="M2 16H${w - 2}" stroke="${C.froidBord}" stroke-width="2"/>` + r(w / 2 - 14, 11, 28, 9, C.froidFonce, 'rx="2"') +
        t(w / 2, HAUT - 12, '-18°', 18, C.froidFonce),
    ],
    3: [
      (w) => isotherme(w) + bande(w, C.froidBande) + floconEtiquette(9, 9) + degres(w / 2 - 16, milieu - 7) + floconEtiquette(w - 35, HAUT - 35),
      (w) => isotherme(w) + sangle(w * 0.3, C.froidBord, 12) + sangle(w * 0.7 - 12, C.froidBord, 12) + flocon(26, milieu) + flocon(w - 26, milieu) +
        degres(w / 2 - 16, milieu - 7),
      (w) => isotherme(w) + flocon(26, milieu) + flocon(w - 26, milieu) + r(w / 2 - 46, milieu - 12, 92, 24, C.froidFonce, 'rx="3"') +
        t(w / 2, milieu + 5, 'SURGELÉ', 12, C.papier, 'letter-spacing="1"'),
    ],
  },
  bois: {
    2: [
      (w) => planches(w) + latte(8) + latte(w - 18) + r(w / 2 - 20, milieu - 9, 40, 18, '#e8d3a8', 'rx="2"') + t(w / 2, milieu + 3.5, 'LOT 7', 9, C.boisBord),
      (w) => planches(w) + `<path d="M12 ${HAUT - 9}L${w - 12} 9" stroke="${C.latte}" stroke-width="10"/>` + latte(5) + latte(w - 15),
      (w) => planches(w) + `<path d="M3 18V3h15M${w - 18} 3h15v15M${w - 3} ${HAUT - 18}v15h-15M18 ${HAUT - 3}H3v-15" fill="none" stroke="${C.metal}" stroke-width="5"/>` +
        tampon(w / 2 - 26, milieu - 10, 52, 'FR-08', C.marque),
    ],
    3: [
      (w) => planches(w) + latte(8) + latte(w / 2 - 5) + latte(w - 18),
      (w) => planches(w) + latte(8) + latte(w - 18) + tampon(w / 2 - 42, milieu - 10, 84, 'OUTILS', C.marque),
      (w) => planches(w) + [[8, w / 2], [w / 2, w - 8]].map(([a, b]) =>
        `<path d="M${a + 6} 8L${b - 6} ${HAUT - 8}M${a + 6} ${HAUT - 8}L${b - 6} 8" stroke="${C.latte}" stroke-width="8"/>`).join('') +
        latte(5) + latte(w / 2 - 5) + latte(w - 15),
    ],
  },
};

// Colis express : adhésif vertical, pastille à pictogramme et étiquette à bandeau ; la couleur pleine le désigne.
const picto = {
  chevrons: (c) => `<path d="M-7-6l7 6-7 6M1-6l7 6-7 6" fill="none" stroke="${c}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`,
  avion: (c) => `<path d="M9 0L-9-8l4 8-4 8z" fill="${c}"/>`,
  cadenas: (c) => r(-7, -1, 14, 10, c, 'rx="2"') + `<path d="M-4-1v-3a4 4 0 0 1 8 0v3" fill="none" stroke="${c}" stroke-width="2.4"/>`,
  croix: (c) => `<path d="M-3-8h6v5h5v6h-5v5h-6v-5h-5v-6h5z" fill="${c}"/>`,
};
const express = ({ fond, bord, adhesif, texte, taille, signe }, inverse = false) => (w) =>
  // Inversé (second colis de la double livraison) : corps papier, couleur sur l'adhésif.
  boite(w, inverse ? C.papier : fond, bord) + r(4, 4, w - 8, 5, C.papier, 'rx="2.5" opacity=".28"') + r(12, 2, 14, HAUT - 4, inverse ? fond : adhesif) +
  `<circle cx="19" cy="${milieu}" r="12" fill="${C.papier}" stroke="${bord}" stroke-width="1.5"/><g transform="translate(19 ${milieu})">${picto[signe](bord)}</g>` +
  r(37, 9, 74, 39, '#000', 'rx="4" opacity=".22"') + r(36, 7, 74, 39, C.papier, 'rx="4"') +
  `<path d="M36 11a4 4 0 0 1 4-4h66a4 4 0 0 1 4 4v13H36z" fill="${bord}"/>` +
  t(73, 19.5, texte, taille, C.papier, 'letter-spacing=".4"') + codeBarres(41, 28, 44, 11) +
  [[29, 15], [33, 11], [37, 15]].map(([y, l]) => r(90, y, l, 2, C.gris)).join('');

const HABITS_EXPRESS = {
  orange: { fond: '#f97316', bord: '#9a3d0b', adhesif: '#ffd9b8', texte: 'EXPRESS', taille: 11, signe: 'chevrons' },
  confidentiel: { fond: '#374151', bord: '#111827', adhesif: '#ef4444', texte: 'CONFIDENTIEL', taille: 8.3, signe: 'cadenas' },
  avion: { fond: '#2563eb', bord: '#1e3a8a', adhesif: '#bfdbfe', texte: 'PAR AVION', taille: 10, signe: 'avion' },
  medical: { fond: '#059669', bord: '#065f46', adhesif: '#a7f3d0', texte: 'MÉDICAL', taille: 11, signe: 'croix' },
};

function svg(dessin, long, debout) {
  const w = long * CASE - 6;
  const [lv, hv] = debout ? [HAUT, w] : [w, HAUT];
  const corps = debout ? `<g transform="translate(${HAUT} 0) rotate(90)">${dessin(w)}</g>` : dessin(w);
  return `<svg viewBox="0 0 ${lv} ${hv}" preserveAspectRatio="none" aria-hidden="true" focusable="false">${corps}</svg>`;
}

export const dessinCaisse = (habillage, long, variante, debout) => svg(CAISSES[habillage][long][variante], long, debout);
export const dessinExpress = (habillage, debout = false) => svg(express(HABITS_EXPRESS[habillage]), 2, debout);
export const dessinSecond = (habillage) => svg(express(HABITS_EXPRESS[habillage], true), 2, false);

// La variante dépend du rang de la pièce parmi celles de sa taille : stable pendant tout le niveau.
export function variantes(pieces) {
  const vues = {};
  return pieces.map((p, i) => {
    if (i === 0 || p.fixe) return null;
    vues[p.long] = (vues[p.long] ?? -1) + 1;
    return vues[p.long] % 3;
  });
}
