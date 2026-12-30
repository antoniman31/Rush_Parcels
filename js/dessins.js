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

const nervures = (w) => Array.from({length: Math.floor((w-16)/10)}, (_, i) => r(9+i*10, 4, 4, HAUT-8, '#000', 'opacity=".16" rx="2"')).join('');
const rayures = (w) => [2, HAUT-11].map(y => r(2,y,w-4,9,'#e6b800') + Array.from({length: Math.floor((w-14)/14)}, (_, i) => `<path d="M${6+i*14} ${y+9}l7-9h6l-7 9z" fill="${C.noir}"/>`).join('')).join('');
const losange = (x, y, s) => `<path d="M${x} ${y-15}l15 15-15 15-15-15z" fill="#e6b800" stroke="${C.noir}" stroke-width="2"/>` + t(x, y+6, s, 16, C.noir);
const timbre = (x, y) => r(x,y,22,22,C.papier,'stroke="#8a7b5c" stroke-width="2" stroke-dasharray="3 2"') + r(x+4,y+4,14,14,'#2563eb') + `<circle cx="${x+11}" cy="${y+11}" r="4" fill="${C.papier}"/>`;
const bordAvion = (w) => Array.from({length: Math.floor((w-12)/16)}, (_, i) => [2, HAUT-8].map(y => r(6+i*16, y, 8, 6, i%2 ? '#2563eb' : '#c81e14')).join('')).join('');
const ficelle = (w) => `<path d="M2 ${milieu}H${w-2}M${w/2+20} 2V${HAUT-2}" stroke="#7a4a12" stroke-width="2.5"/><circle cx="${w/2+20}" cy="${milieu}" r="4" fill="#7a4a12"/>`;
const valise = (w,f,b) => boite(w,f,b) + [18,w-26].map(x=>r(x,1,8,HAUT-2,b,'opacity=".7"')).join('') + [[5,5],[w-9,5],[5,HAUT-9],[w-9,HAUT-9]].map(([x,y])=>r(x,y,4,4,'#e8d3a8','rx="1"')).join('');
// Étiquette de vol : son propre code-barres, plus fin et centré.
const etiquetteVol = (x) => r(x, 8, 40, 40, '#f5e6c8', 'rx="2"') +
  [[0, 2], [3.6, 1], [6.2, 3], [10.8, 1], [13.4, 1], [16, 2], [19.6, 2], [23.2, 1], [25.8, 2]].map(([d, l]) => r((x + 6.1 + d).toFixed(1), 13, l, 17, C.noir)).join('') +
  t(x + 20, 42, 'TLSE', 11, C.noir, 'letter-spacing="0.4"');
const trefle = (x, y) => [0, 120, 240].map((a) => `<circle cx="${x}" cy="${y - 5}" r="3.6" fill="${C.noir}" transform="rotate(${a} ${x} ${y + 1})"/>`).join('');

// Les premiers dessins de chaque habillage : trois à 2 cases, trois à 3 cases ; SUITE les complète.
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
  conteneur: {
    2: [
      (w) => boite(w,'#3b7a8c','#1d4652') + nervures(w) + r(w/2-30, milieu-10, 60, 20, C.papier, 'rx="2"') + t(w/2, milieu+4, 'RPCU 27', 10, '#1d4652'),
      (w) => boite(w,'#b45a3c','#6b2f1c') + nervures(w) + [w/2-6,w/2+6].map(x=>r(x-1.5,3,3,HAUT-6,'#6b2f1c')).join('') + r(w/2-12,milieu-3,24,6,'#d8d0c0','rx="2"'),
      (w) => boite(w,'#5c6b3a','#323c1c') + nervures(w) + etiquette(9,9),
    ],
    3: [
      (w) => boite(w,'#3b7a8c','#1d4652') + nervures(w) + r(w/2-44, milieu-11, 88, 22, C.papier, 'rx="2"') + t(w/2, milieu+4.5, 'MARITIME', 11, '#1d4652','letter-spacing="1"'),
      (w) => boite(w,'#b45a3c','#6b2f1c') + nervures(w) + etiquette(10,milieu-11) + tampon(w-70, milieu-10, 56, '22 T', C.papier),
      (w) => boite(w,'#5c6b3a','#323c1c') + nervures(w) + [w/3,2*w/3].map(x=>r(x-2,3,4,HAUT-6,'#323c1c')).join(''),
    ],
  },

  chimie: {
    2: [
      (w) => boite(w,'#d9d5cc','#5f5a50') + rayures(w) + losange(w/2, milieu, '!'),
      (w) => boite(w,'#d9d5cc','#5f5a50') + sangle(14,'#e6b800') + sangle(w-28,'#e6b800') + losange(w/2, milieu, '') + trefle(w/2, milieu),
      (w) => boite(w,'#d9d5cc','#5f5a50') + bande(w,'#e6b800',18) + t(w/2, milieu+4, 'ACIDE', 11, C.noir,'letter-spacing="2"'),
    ],
    3: [
      (w) => boite(w,'#d9d5cc','#5f5a50') + rayures(w) + losange(w/2, milieu, '!') ,
      (w) => boite(w,'#d9d5cc','#5f5a50') + bande(w,'#e6b800',20) + t(w/2, milieu+4.5, 'CHIMIQUE', 12, C.noir,'letter-spacing="2"') + losange(24,milieu,'!'),
      (w) => boite(w,'#d9d5cc','#5f5a50') + losange(30,milieu, '') + trefle(30,milieu) + losange(w-30,milieu,'!') + etiquette(w/2-17, milieu-11),
    ],
  },

  postal: {
    2: [
      (w) => carton(w) + `<path d="M2 3L${w/2} ${milieu+4}L${w-2} 3" fill="none" stroke="${C.kraftBord}" stroke-width="2"/>` + timbre(w-32, HAUT-32),
      (w) => carton(w) + bordAvion(w) + timbre(10,10) + r(w/2-6, milieu-6, 46, 3, C.kraftBord) + r(w/2-6, milieu+4, 34, 3, C.kraftBord),
      (w) => carton(w) + ficelle(w) + etiquette(9,9),
    ],
    3: [
      (w) => carton(w) + bordAvion(w) + etiquette(w/2-17, milieu-11) + timbre(w-36, 10),
      (w) => carton(w) + ficelle(w) + timbre(12, 12) + tampon(w-74, milieu-10, 60, 'POSTE', '#8c1007'),
      (w) => carton(w) + `<path d="M2 3L${w/2} ${milieu+6}L${w-2} 3" fill="none" stroke="${C.kraftBord}" stroke-width="2"/>` + timbre(w-36, HAUT-32) + etiquette(12, HAUT-28),
    ],
  },

  bagage: { 2: [
    (w) => valise(w,'#8a4b2a','#4a2613') + etiquetteVol(39), (w) => valise(w,'#2f5d50','#17352c'), (w) => valise(w,'#2b3f66','#151f36') ],
    3: [ (w) => valise(w,'#8a4b2a','#4a2613') + tampon(w/2-24,milieu-10,48,'CDG','#f5e6c8'), (w) => valise(w,'#2f5d50','#17352c') + etiquetteVol(70), (w) => valise(w,'#2b3f66','#151f36') + etiquette(w/2-17,milieu-11) ] },
};

// Traits communs aux colis express et aux caisses ajoutées.
const trait = (d, f, s = 'none', l = 2, plus = '') => `<path d="${d}" fill="${f}" stroke="${s}" stroke-width="${l}" stroke-linecap="round" stroke-linejoin="round" ${plus}/>`;
const rond = (x, y, a, f, s = 'none', l = 2) => `<circle cx="${x}" cy="${y}" r="${a}" fill="${f}" stroke="${s}" stroke-width="${l}"/>`;
const coins = (l, c) => [[1, 1], [117 - l, 1], [1, 55 - l], [117 - l, 55 - l]].map(([x, y]) => r(x, y, l, l, c, 'rx="2"')).join('');
const avion = (x, y, k, c, a = 0) => `<g transform="translate(${x} ${y}) rotate(${a}) scale(${k})">${trait('M22 0q0-3-5-3H6L-4-16h-5l5 13h-10l-5-6h-4l3 9-3 9h4l5-6h10l-5 13h5L6 3h11q5 0 5-3z', c)}</g>`;
const cristal = (x, y, c) => `<g transform="translate(${x} ${y})">${[0, 60, 120].map((a) => `<g transform="rotate(${a})">${trait('M0-10V10M-3-8L0-5L3-8M-3 8L0 5L3 8', 'none', c, 2.6)}</g>`).join('')}</g>`;
const sable = '#e8c795';

const fleche = (x, y, c, k = 1) => trait(`M${x} ${y + 12 * k}V${y - 10 * k}M${x - 7 * k} ${y - 3 * k}l${7 * k}-${8 * k} ${7 * k} ${8 * k}`, 'none', c, 3.4 * k);
const fleches = (x, y, c, k = 1) => fleche(x - 10 * k, y, c, k) + fleche(x + 10 * k, y, c, k) + trait(`M${x - 18 * k} ${y + 17 * k}H${x + 18 * k}`, 'none', c, 3 * k);
const parapluie = (x, y, c) => trait(`M${x - 15} ${y + 1}q2-15 15-15t15 15z`, c) + trait(`M${x} ${y}v12q0 5 5 5t5-5`, 'none', c, 2.6);
const qr = (x, y, n = 30) => r(x, y, n, n, C.papier, 'rx="2"') + [[3, 3], [n - 11, 3], [3, n - 11]].map(([a, b]) => r(x + a, y + b, 8, 8, C.noir) + r(x + a + 2.5, y + b + 2.5, 3, 3, C.papier)).join('') +
  [[13, 4], [14, 13], [20, 14], [13, 21], [18, 24], [24, 20], [4, 14], [24, 25]].map(([a, b]) => r(x + a, y + b, 3.2, 3.2, C.noir)).join('');
const croix = (w, c, l = 12) => `<g><path d="M9 8.5L${w - 9} ${HAUT - 8.5}M${w - 9} 8.5L9 ${HAUT - 8.5}" stroke="${c}" stroke-width="${l}" stroke-linecap="round"/></g>`;
const biais = (w, c, pas = 22, l = 9) => Array.from({ length: Math.floor((w - 20) / pas) }, (_, i) => `<path d="M${12 + i * pas} ${HAUT - 3}l${18}-${HAUT - 6}h${l}l-18 ${HAUT - 6}z" fill="${c}"/>`).join('');
const chevrons = (w, c, y = milieu, h = 9) => Array.from({ length: Math.floor((w - 16) / 20) }, (_, i) => trait(`M${12 + i * 20} ${y - h}l9 ${h}-9 ${h}`, 'none', c, 5)).join('');
const angles = (w, c, l = 18) => [`rotate(0)`, `translate(${w} 0) scale(-1 1)`, `translate(0 ${HAUT}) scale(1 -1)`, `translate(${w} ${HAUT}) scale(-1 -1)`].map((m) => `<path d="M8 2H${l + 2}L2 ${l + 2}V8q0-6 6-6z" fill="${c}" transform="${m}"/>`).join('');
const pastille = (x, y, a, f, texte, taille, encre = C.papier) => rond(x, y, a, f, C.papier, 2) + t(x, y + taille * 0.36, texte, taille, encre);
const bouteille = (x, y, c) => trait(`M${x - 3} ${y - 19}h6v9q6 4 6 10v15q0 3-3 3h-12q-3 0-3-3v-15q0-6 6-10z`, c) ;
const bandeau = (w, fond, texte, encre, taille = 15, h = 26) => r(2, milieu - h / 2, w - 4, h, fond) + t(w / 2, milieu + taille * 0.36, texte, taille, encre, 'letter-spacing="2"');
const givre = (w, c = '#f4fbff') => { const n = Math.round((w - 6) / 16); const p = (w - 4) / n; return trait(`M2 3H${w - 2}v13${Array.from({ length: n }, (_, i) => `q-${p / 2} ${i % 2 ? 22 : 11} -${p} 0`).join('')}z`, c); };
const lait = (x) => trait(`M${x - 4} 9h8v8q6 4 6 10v15q0 3-3 3h-14q-3 0-3-3V27q0-6 6-10z`, '#f4fbff', C.froidFonce) + r(x - 5.5, 7, 11, 5, C.froidFonce, 'rx="1.5"') + r(x - 9, 29, 18, 8, C.froidBande);
const esquimau = (x) => r(x - 2.5, 36, 5, 13, C.adhesif, `rx="2.5" stroke="${C.kraftBord}" stroke-width="1.4"`) + trait(`M${x - 10} 38V18a10 10 0 0 1 20 0v20z`, '#2f6594', C.froidFonce) + trait(`M${x - 4} 18v13M${x + 4} 18v13`, 'none', C.froidBande, 2.6);
const poisson = (x, y, c) => trait(`M${x - 20} ${y}q14-15 30 0q-16 15-30 0z`, c) + trait(`M${x + 8} ${y}l12-9v18z`, c) + rond(x - 11, y - 2, 1.8, C.papier);
const debout = (w, fond, joint, n) => boite(w, fond, C.boisBord) + Array.from({ length: n - 1 }, (_, i) => r((w / n) * (i + 1) - 1, 2, 2, HAUT - 4, joint)).join('');
const cagette = (w) => boite(w, '#5b3f1f', C.boisBord) + [3, 21, 39].map((y) => r(3, y, w - 6, 14, '#d6ab70', 'rx="2"')).join('');
const caisseMer = (w, f, b) => boite(w, f, b) + nervures(w);
const vague = (w, y, c, l = 5) => trait(`M6 ${y}${'q6-9 12 0t12 0'.repeat(Math.floor((w - 12) / 24))}`, 'none', c, l);
const ancre = (x, y, c, k = 1) => `<g transform="translate(${x} ${y}) scale(${k})">${trait('M0-7V13M-7-3H7M-12 4q1 10 12 10t12-10', 'none', c, 3.4) + rond(0, -11, 3.4, 'none', c, 3)}</g>`;
const portes = (w, c) => r(w / 2 - 1.5, 3, 3, HAUT - 6, c) + [w / 2 - 14, w / 2 + 11].map((x) => r(x, 6, 3, HAUT - 12, '#d8d0c0') + r(x - 3, milieu + 4, 9, 4, '#d8d0c0')).join('');
const etoile = (x, y, a, c) => `<path d="M${Array.from({ length: 10 }, (_, i) => { const q = (Math.PI / 5) * i - Math.PI / 2, d = i % 2 ? a * 0.45 : a; return `${(x + d * Math.cos(q)).toFixed(1)} ${(y + d * Math.sin(q)).toFixed(1)}`; }).join('L')}z" fill="${c}"/>`;
const labo = (w, f = '#d9d5cc') => boite(w, f, '#5f5a50');
const flamme = (x, y, k = 1) => `<g transform="translate(${x} ${y}) scale(${k})">${trait('M0-15q11 9 11 18a11 11 0 0 1-22 0q0-6 5-10q1 5 4 5q3-5 2-13z', C.noir) + trait('M0 0q5 4 5 8a5 5 0 0 1-10 0q0-3 5-8z', '#e6b800')}</g>`;
const fiole = (x, y, c) => trait(`M${x - 5} ${y - 18}h10v11l11 19q2 5-4 5h-24q-6 0-4-5l11-19z`, C.papier, C.noir, 2.2) + trait(`M${x - 10} ${y + 4}h20l5 9q1 3-2 3h-26q-3 0-2-3z`, c);
const atome = (x, y, c) => [0, 60, 120].map((a) => `<ellipse cx="${x}" cy="${y}" rx="20" ry="7.5" fill="none" stroke="${c}" stroke-width="2.4" transform="rotate(${a} ${x} ${y})"/>`).join('') + rond(x, y, 4, c);
const adresse = (x, y, l, c = C.kraftBord) => [0, 9, 18].map((d, i) => r(x, y + d, l * [1, 0.75, 0.9][i], 3.4, c)).join('');
const rondCachet = (x, y, c) => rond(x, y, 15, 'none', c, 2.4) + rond(x, y, 9.5, 'none', c, 1.4) + t(x, y + 3.2, '28', 9, c);
const cachet = (x, y, c) => rondCachet(x, y, c) + [-8, 0, 8].map((d) => trait(`M${x + 19} ${y + d}q5-5 10 0t10 0t10 0`, 'none', c, 2.2)).join('');
const rabat = (w, c, y = 34) => trait(`M2 3L${w / 2} ${y}L${w - 2} 3`, 'none', c, 2.4);
const coeurCire = (x, y) => rond(x, y, 12, '#c8372d', '#7a1710', 2.4) + etoile(x, y, 7, '#f0b6ab');
const rainures = (w, c) => [12, 22, 32, 42].map((y) => r(8, y, w - 16, 3, c, 'opacity=".6" rx="1.5"')).join('');
const anse = (w, c) => r(w / 2 - 16, 3, 32, 8, 'none', `stroke="${c}" stroke-width="3" rx="3"`);
const cloutee = (w, c) => Array.from({ length: Math.floor((w - 8) / 12) }, (_, i) => rond(9 + i * 12, 6, 1.9, c) + rond(9 + i * 12, HAUT - 6, 1.9, c)).join('');
const damier = (w, c) => Array.from({ length: Math.floor((w - 8) / 12) * 4 }, (_, i) => { const a = Math.floor(i / 4), b = i % 4; return (a + b) % 2 ? '' : r(5 + a * 12, 4 + b * 12, 12, 12, c); }).join('');

// Un mot dans l'écriture du jeu, seul ou sur deux lignes centrées ; petit, ses lettres se resserrent.
const mot = (x, y, texte, taille, encre) => t(x, y, texte, taille, encre, `letter-spacing="${taille < 9 ? 0.4 : 1}"`);
const lignes = (x, haut, bas, taille, encre) => mot(x, milieu - 3.2, haut, taille, encre) + mot(x, milieu + taille + 0.6, bas, taille, encre);
const cadre = (x, y, l, h, c) => r(x, y, l, h, 'none', `stroke="${c}" stroke-width="2" rx="3"`);
const papier = (x, y, l, h, c = C.papier) => r(x, y, l, h, c, 'rx="2"');

// Malle de transport jaune, coins et arêtes en métal, clin d'œil à une célèbre caisse de plutonium.
const malle = (w) => boite(w, '#f2c61f', '#4b4f54') + [3, HAUT - 7].map((y) => r(8, y, w - 16, 4, '#aeb4ba')).join('') +
  [[2, 2], [w - 12, 2], [2, HAUT - 12], [w - 12, HAUT - 12]].map(([x, y]) => r(x, y, 10, 10, '#aeb4ba', 'rx="3" stroke="#4b4f54" stroke-width="1.4"')).join('');
const radio = (x, y, a) => rond(x, y, a + 2, '#f8df6a', '#7d2a6b', 2) + [60, 180, 300].map((g) => // une pale en bas, comme le vrai symbole
  `<path d="M${x} ${y}L${x - a / 2} ${(y - a * 0.866).toFixed(1)}A${a} ${a} 0 0 1 ${x + a / 2} ${(y - a * 0.866).toFixed(1)}z" fill="#7d2a6b" transform="rotate(${g} ${x} ${y})"/>`).join('') + rond(x, y, 3.4, '#7d2a6b', '#f8df6a', 1.8);

// Dix dessins de plus à 2 cases et deux à 3 cases : aucun niveau n'a plus de 13 caisses à 2 cases ni de 5 à 3 cases, aucune n'y paraît donc deux fois.
// Chaque famille garde sa gamme de couleurs, c'est le motif qui change ; les couleurs vives et les chevrons restent au colis express.
const SUITE = {
  carton: { 2: [
    (w) => carton(w) + fleches(w / 2, milieu - 2, C.kraftBord),
    (w) => boite(w, '#cfa873', C.kraftBord) + parapluie(28, milieu, C.kraftBord) + tampon(56, milieu - 10, 46, 'SEC', C.kraftBord),
    (w) => boite(w, '#99703f', '#5a3e20') + croix(w, C.adhesif, 11),
    (w) => boite(w, '#cfa873', C.kraftBord) + r(w / 2 - 20, milieu - 8, 40, 16, '#4a3219', 'rx="8"') + [12, w - 12].map((x) => rond(x, milieu, 3.4, C.kraftBord)).join(''),
    (w) => carton(w) + qr(w - 41, 13) + adresse(12, 17, 48),
    (w) => carton(w) + sangle(18, C.adhesif, 13) + sangle(w - 31, C.adhesif, 13) + pastille(w / 2, milieu, 14, '#6d4d29', '24H', 10),
    (w) => boite(w, '#99703f', '#5a3e20') + angles(w, C.adhesif, 19) + tampon(w / 2 - 28, milieu - 10, 56, 'COLIS', '#f1dcb5'),
    (w) => boite(w, '#cfa873', C.kraftBord) + r(1, 8, w - 2, 9, C.adhesif) + r(1, HAUT - 17, w - 2, 9, C.adhesif) + t(w / 2, milieu + 5, 'N° 07', 13, C.kraftBord),
    (w) => carton(w) + r(w * 0.56, 1, w * 0.44 - 1, HAUT - 2, '#99703f') + trait(`M${w * 0.56} 3V${HAUT - 3}`, 'none', C.papier, 2.4, 'stroke-dasharray="4 5"') + etiquette(14, milieu - 11),
    (w) => boite(w, '#e3cfa6', C.kraftBord) + bande(w, C.adhesif, 12) + etoile(w / 2, milieu, 17, C.papier) + etoile(w / 2, milieu, 12, '#6d4d29'),
  ], 3: [
    (w) => boite(w, '#cfa873', C.kraftBord) + fleches(30, milieu - 2, C.kraftBord) + fleches(w - 30, milieu - 2, C.kraftBord) + parapluie(w / 2, milieu, C.kraftBord),
    (w) => boite(w, '#99703f', '#5a3e20') + croix(w, C.adhesif, 11) + qr(w / 2 - 15, milieu - 15),
  ] },
  fragile: { 2: [
    (w) => boite(w, '#cfa873', C.kraftBord) + angles(w, C.rouge, 22) + verre(w / 2 - 13, milieu - 13),
    (w) => carton(w) + [0.25, 0.5, 0.75].map((p) => sangle(w * p - 4, C.rouge, 8)).join(''),
    (w) => carton(w) + bandeau(w, C.papier, 'VERRE', C.rouge),
    (w) => boite(w, '#99703f', '#5a3e20') + croix(w, C.rouge, 9) + verre(w / 2 - 13, milieu - 13),
    (w) => carton(w) + fleches(30, milieu - 2, C.rougeFonce) + fleches(w - 30, milieu - 2, C.rougeFonce),
    (w) => boite(w, '#cfa873', C.kraftBord) + r(10, 5, w - 20, HAUT - 10, C.papier, 'rx="3"') + [w / 2 - 26, w / 2, w / 2 + 26].map((x) => bouteille(x, milieu + 1, C.rouge)).join(''),
    (w) => boite(w, '#99703f', '#5a3e20') + r(9, 9, w - 18, HAUT - 18, C.papier, `rx="3" stroke="${C.rouge}" stroke-width="2"`) + t(w / 2, milieu + 5, 'FRAGILE', 14, C.rougeFonce, 'letter-spacing="1"'),
    (w) => boite(w, '#99703f', '#5a3e20') + sangle(16, C.papier, 14) + sangle(w - 30, C.papier, 14) + pastille(w / 2, milieu, 15, C.rouge, '!', 19),
    (w) => carton(w) + biais(w, C.rouge, 24, 10),
    (w) => boite(w, '#e3cfa6', C.rougeFonce) + trait(`M${w * 0.62} 3l-12 15 13 8-16 13 5 14`, 'none', C.rougeFonce, 3.4) + verre(14, milieu - 13) + r(w - 32, milieu - 13, 7, 26, C.rouge),
  ], 3: [
    (w) => carton(w) + biais(w, C.rouge, 24, 10) + r(w / 2 - 46, milieu - 13, 92, 26, C.papier, 'rx="3"') + t(w / 2, milieu + 5, 'FRAGILE', 14, C.rougeFonce, 'letter-spacing="1"'),
    (w) => boite(w, '#99703f', '#5a3e20') + r(1, 8, w - 2, 7, C.rouge) + r(1, HAUT - 15, w - 2, 7, C.rouge) + pastille(w / 2, milieu, 16, C.rouge, '!', 20) + fleche(32, milieu, C.papier) + fleche(w - 32, milieu, C.papier),
  ] },
  frigo: { 2: [
    (w) => isotherme(w) + [w / 2 - 27, w / 2, w / 2 + 27].map(lait).join(''),
    (w) => isotherme(w) + r(18, 13, w - 36, 30, C.froidFonce, 'rx="4"') + mot(w / 2, 33.4, 'FROID', 15, C.papier),
    (w) => boite(w, '#6fa9cf', C.froidBord) + `<g transform="translate(${w / 2} ${milieu}) scale(1.9)">${cristal(0, 0, '#e7f4fd')}</g>`,
    (w) => isotherme(w) + biais(w, C.froidBord, 24, 11),
    (w) => boite(w, '#6fa9cf', C.froidBord) + givre(w) + t(w / 2, HAUT - 9, 'GIVRE', 11, '#123a57', 'letter-spacing="2"'),
    (w) => isotherme(w) + pastille(30, milieu, 17, C.froidFonce, '+4°', 13) + adresse(60, 17, 42, C.froidBord),
    (w) => boite(w, '#f4fbff', C.froidBord) + r(2, HAUT - 13, w - 4, 11, C.froidBande) + poisson(w / 2, milieu - 6, C.froidBord),
    (w) => boite(w, '#f4fbff', C.froidBord) + [2, w * 0.4, w * 0.8 - 2].map((x) => r(x, 2, w * 0.2, HAUT - 4, C.froid)).join('') + [36.5, 81.5].map(esquimau).join(''),
    (w) => boite(w, '#2f6590', '#1b3f5e') + r(1, 1, w - 2, 17, '#e7f4fd', 'rx="6"') + [22, w - 34].map((x) => r(x, 11, 12, 15, '#c9d3da', 'rx="2" stroke="#1b3f5e" stroke-width="1.6"')).join('') + anse(w, '#1b3f5e'),
    (w) => boite(w, '#6fa9cf', C.froidBord) + bandeau(w, C.papier, 'FRAIS', C.froidFonce),
  ], 3: [
    (w) => boite(w, '#2f6590', '#1b3f5e') + givre(w) + [36, w / 2, w - 36].map((x) => cristal(x, HAUT - 15, '#e7f4fd')).join(''),
    (w) => isotherme(w) + biais(w, C.froidBande, 24, 11) + r(w / 2 - 46, 12, 92, 32, '#f4fbff', `rx="4" stroke="${C.froidFonce}" stroke-width="2"`) + lignes(w / 2, 'CHAÎNE', 'DU FROID', 10.4, C.froidFonce),
  ] },
  bois: { 2: [
    (w) => debout(w, '#c79a5f', C.boisJoint, 7) + r(3, 9, w - 6, 9, C.latte) + r(3, HAUT - 18, w - 6, 9, C.latte),
    (w) => cagette(w),
    (w) => planches(w) + `<path d="M12 9L${w - 12} ${HAUT - 9}M12 ${HAUT - 9}L${w - 12} 9" stroke="${C.latte}" stroke-width="9"/>` + rond(w / 2, milieu, 6, C.metal, C.clou),
    (w) => boite(w, '#8a6134', '#432c12') + r(8, 7, w - 16, HAUT - 14, '#e8d3a8', 'rx="3"') + [w / 2 - 22, w / 2, w / 2 + 22].map((x) => bouteille(x, milieu + 1, '#5b3f1f')).join(''),
    (w) => planches(w) + [20, w - 32].map((x) => r(x, 1, 12, HAUT - 2, C.metal) + rond(x + 6, 9, 2, '#cfcfcf') + rond(x + 6, HAUT - 9, 2, '#cfcfcf')).join(''),
    (w) => boite(w, '#8a6134', '#432c12') + [HAUT / 3, (2 * HAUT) / 3].map((y) => r(2, y - 1, w - 4, 2, '#5b3f1f')).join('') + fleches(w / 2, milieu - 2, '#f1dcb5'),
    (w) => debout(w, '#d6ab70', C.boisJoint, 5) + trait(`M${w / 2 - 26} ${milieu - 8}q26 30 52 0`, 'none', '#f1e3c4', 6) + trait(`M${w / 2 - 26} ${milieu - 8}q26 30 52 0`, 'none', '#8a6134', 1.6, 'stroke-dasharray="3 4"') + [w / 2 - 26, w / 2 + 26].map((x) => rond(x, milieu - 9, 5, C.boisBord)).join(''),
    (w) => planches(w) + t(w / 2, milieu + 13, '42', 36, C.marque),
    (w) => boite(w, '#d6ab70', C.boisBord) + r(8, 8, w - 16, HAUT - 16, C.bois, `stroke="${C.boisJoint}" stroke-width="2"`) + [14, w - 14].map((x) => rond(x, 14, 2, C.clou) + rond(x, HAUT - 14, 2, C.clou)).join('') + trait(`M${w / 2 - 16} ${milieu + 10}q-2-24 32-22q2 24-32 22zM${w / 2 - 16} ${milieu + 10}l18-13`, '#8a6134', '#432c12', 1.8),
    (w) => boite(w, '#8a6134', '#432c12') + r(2, milieu - 1, w - 4, 2, '#5b3f1f') + angles(w, C.metal, 17) + r(w / 2 - 9, milieu - 9, 18, 18, '#b9b2a4', 'rx="3" stroke="#432c12" stroke-width="2"') + rond(w / 2, milieu - 1, 2.6, '#432c12') + r(w / 2 - 1.2, milieu, 2.4, 6, '#432c12'),
  ], 3: [
    (w) => cagette(w) + r(w / 2 - 34, milieu - 11, 68, 22, C.papier, 'rx="2"') + t(w / 2, milieu + 4.5, 'FRUITS', 13, C.marque, 'letter-spacing="1"'),
    (w) => debout(w, '#8a6134', '#5b3f1f', 9) + [28, w - 40].map((x) => r(x, 1, 12, HAUT - 2, C.metal) + rond(x + 6, 9, 2, '#cfcfcf') + rond(x + 6, HAUT - 9, 2, '#cfcfcf')).join('') + t(w / 2, milieu + 10, '108', 28, '#f1dcb5'),
  ] },
  conteneur: { 2: [
    (w) => caisseMer(w, '#5c6b3a', '#323c1c') + portes(w, '#323c1c'),
    (w) => caisseMer(w, '#3b7a8c', '#1d4652') + vague(w, milieu - 6, '#d8e4ee') + vague(w, milieu + 12, '#d8e4ee'),
    (w) => caisseMer(w, '#7d858c', '#3b4248') + t(w / 2, milieu + 11, '40', 32, C.papier),
    (w) => caisseMer(w, '#b45a3c', '#6b2f1c') + r(1, milieu - 7, w - 2, 14, C.papier) + r(1, milieu - 2, w - 2, 4, '#b45a3c'),
    (w) => caisseMer(w, '#3b7a8c', '#1d4652') + ancre(w / 2, milieu, C.papier, 1.35),
    (w) => caisseMer(w, '#5c6b3a', '#323c1c') + etoile(w / 2, milieu, 20, '#efe3b8'),
    (w) => caisseMer(w, '#7d858c', '#3b4248') + r(w / 2, 2, w / 2 - 3, HAUT - 4, '#e2d8c2') + t(w * 0.75, milieu + 7, 'B', 20, '#3b4248') + t(w * 0.25, milieu + 7, 'A', 20, '#e2d8c2'),
    (w) => boite(w, '#4a4f55', '#22262a') + r(8, 9, w - 16, HAUT - 18, '#c3c9ce', 'rx="19" stroke="#22262a" stroke-width="2"') + [w * 0.35, w * 0.65].map((x) => r(x - 2, 10, 4, HAUT - 20, '#4a4f55')).join(''),
    (w) => boite(w, '#eef1f2', '#66707a') + r(w - 46, 8, 38, 40, '#c3c9ce', 'rx="3" stroke="#66707a" stroke-width="2"') + rond(w - 27, milieu, 13, '#66707a') + [0, 60, 120].map((a) => `<path d="M${w - 38} ${milieu}h22" stroke="#eef1f2" stroke-width="3" transform="rotate(${a} ${w - 27} ${milieu})"/>`).join('') + cristal(36, milieu, '#3b7a8c'),
    (w) => caisseMer(w, '#b45a3c', '#6b2f1c') + biais(w, '#e2d8c2', 26, 10),
  ], 3: [
    (w) => caisseMer(w, '#3b7a8c', '#1d4652') + vague(w, HAUT - 13, '#d8e4ee') + t(w / 2, milieu + 2, 'OCÉAN', 18, C.papier, 'letter-spacing="3"'),
    (w) => caisseMer(w, '#5c6b3a', '#323c1c') + portes(w, '#323c1c') + ancre(30, milieu, C.papier, 1.1) + ancre(w - 30, milieu, C.papier, 1.1),
  ] },
  chimie: { 2: [
    (w) => boite(w, '#6d7a84', '#333c43') + [22, w / 2 - 5, w - 32].map((x) => r(x, 1, 10, HAUT - 2, '#93a0aa', 'stroke="#333c43" stroke-width="1.6"')).join(''),
    (w) => labo(w) + flamme(w / 2, milieu + 1, 1.5),
    (w) => malle(w) + radio(28, milieu, 14) + t(80, milieu + 0.5, 'PLUTONIUM', 10.5, C.noir) + r(50, milieu + 5, 60, 1.8, C.noir) + t(80, milieu + 15, 'FRAGILE', 7, C.noir, 'letter-spacing="1.5"'),
    (w) => boite(w, '#6d7a84', '#333c43') + r(8, 9, w - 16, HAUT - 18, '#e4e1d9', 'rx="19" stroke="#333c43" stroke-width="2"') + t(w / 2, milieu + 7, 'GAZ', 19, '#333c43', 'letter-spacing="2"'),
    (w) => boite(w, '#e6b800', C.noir) + biais(w, C.noir, 22, 11),
    (w) => labo(w, '#f1eee6') + fiole(28, milieu, '#8a8478') + fiole(w / 2, milieu, '#e6b800') + fiole(w - 28, milieu, '#8a8478'),
    (w) => boite(w, '#3d3a36', C.noir) + r(16, 9, w - 32, HAUT - 18, '#e6b800', 'rx="3"') + t(w / 2, milieu + 8, 'pH 2', 21, C.noir),
    (w) => boite(w, '#f1eee6', '#5f5a50') + r(2, 2, 14, HAUT - 4, '#8a8478') + r(w - 16, 2, 14, HAUT - 4, '#8a8478') + atome(w / 2, milieu, '#333c43'),
    (w) => labo(w) + r(w / 2 - 34, 6, 68, 44, '#f1eee6', `rx="2" stroke="${C.noir}" stroke-width="2.4"`) + r(w / 2 - 34, milieu - 1, 68, 2.4, C.noir) + t(w / 2, milieu - 6, '33', 14, C.noir) + t(w / 2, milieu + 16, '1203', 14, C.noir),
    (w) => boite(w, '#93a0aa', '#333c43') + bandeau(w, '#f1eee6', 'BIO', '#333c43', 18, 28) + trefle(20, milieu) + trefle(w - 20, milieu),
  ], 3: [
    (w) => boite(w, '#e6b800', C.noir) + biais(w, C.noir, 22, 11) + r(w / 2 - 42, milieu - 15, 84, 30, '#f1eee6', `rx="3" stroke="${C.noir}" stroke-width="2"`) + t(w / 2, milieu + 6, 'DANGER', 16, C.noir),
    (w) => labo(w, '#f1eee6') + atome(34, milieu, '#333c43') + atome(w - 34, milieu, '#333c43') + fiole(w / 2, milieu, '#e6b800'),
  ] },
  postal: { 2: [
    (w) => boite(w, '#f4ead6', C.kraftBord) + rabat(w, C.kraftBord) + coeurCire(w / 2, 33),
    (w) => carton(w) + croix(w, '#7a4a12', 3) + coeurCire(w / 2, milieu),
    (w) => boite(w, '#f4ead6', C.kraftBord) + cachet(32, milieu, '#3b4a78'),
    (w) => boite(w, '#cfa873', C.kraftBord) + rabat(w, C.kraftBord, 30) + t(w / 2, HAUT - 7, 'LETTRE', 12, C.kraftBord, 'letter-spacing="1"'),
    (w) => boite(w, '#f4ead6', C.kraftBord) + adresse(14, 18, 50) + r(w - 38, 7, 28, 34, C.papier, 'stroke="#8c1007" stroke-width="2.4" stroke-dasharray="3 2"') + etoile(w - 24, 24, 10, '#c81e14'),
    (w) => boite(w, '#99703f', '#5a3e20') + r(w / 2 - 25, 5, 50, HAUT - 10, C.papier, 'stroke="#5a3e20" stroke-width="2" stroke-dasharray="4 3"') + r(w / 2 - 20, 10, 40, HAUT - 20, '#3b4a78') + avion(w / 2 - 2, milieu, 0.75, C.papier, -20),
    (w) => carton(w) + bandeau(w, '#c81e14', 'URGENT', C.papier, 16),
    (w) => boite(w, '#f4ead6', C.kraftBord) + bordAvion(w) + avion(w / 2, milieu, 1, '#3b4a78'),
    (w) => boite(w, '#99703f', '#5a3e20') + [30, w - 30].map((x) => trait(`M${x} 2V${HAUT - 2}`, 'none', '#f1e3c4', 3)).join('') + trait(`M2 ${milieu}H${w - 2}`, 'none', '#f1e3c4', 3) + trait(`M${w / 2} ${milieu}q-17-16-19-2t19 2q17-16 19-2t-19 2l-9 14M${w / 2} ${milieu}l9 14`, 'none', '#f1e3c4', 3.2),
    (w) => boite(w, '#99703f', '#5a3e20') + r(12, 8, w - 24, HAUT - 16, '#f4ead6', 'rx="2"') + t(w / 2, milieu + 8, '75 011', 21, '#5a3e20'),
  ], 3: [
    (w) => boite(w, '#f4ead6', C.kraftBord) + rabat(w, C.kraftBord) + coeurCire(w / 2, 33) + rondCachet(26, HAUT - 20, '#3b4a78') + timbre(w - 34, HAUT - 32),
    (w) => boite(w, '#f4ead6', C.kraftBord) + bordAvion(w) + avion(30, milieu, 0.9, '#3b4a78') + t(w / 2 + 18, milieu + 6, 'AÉRIEN', 17, '#3b4a78', 'letter-spacing="1"'),
  ] },
  bagage: { 2: [
    (w) => valise(w, '#8a4b2a', '#4a2613') + pastille(36, 33, 12, '#e8d3a8', 'NYC', 9, '#4a2613') + etoile(w - 38, 33, 11, '#f5e6c8'),
    (w) => boite(w, '#4a4f55', '#22262a') + rainures(w, '#22262a') + etiquetteVol(70),
    (w) => boite(w, '#a87443', '#4a2613') + r(2, milieu - 2, w - 4, 4, '#4a2613') + r(12, milieu + 5, w - 24, 17, '#935f33', 'rx="3" stroke="#4a2613" stroke-width="1.8"'),
    (w) => boite(w, '#e2d8c2', '#6b5a3c') + damier(w, '#8a5a3a'),
    (w) => boite(w, '#5b4636', '#2c1f16') + cloutee(w, '#e8d3a8') + r(w / 2 - 10, milieu - 9, 20, 18, '#e8d3a8', 'rx="2"') + rond(w / 2, milieu, 3, '#2c1f16'),
    (w) => boite(w, '#2f5d50', '#17352c') + [28, w - 28].map((x) => r(x - 16, 14, 32, 30, '#47776a', 'rx="6" stroke="#17352c" stroke-width="2"') + r(x - 10, 20, 20, 3, '#17352c')).join(''),
    (w) => boite(w, '#2b3f66', '#151f36') + rainures(w, '#151f36') + pastille(w / 2, milieu, 13, '#8a4b2a', 'LUX', 9),
    (w) => boite(w, '#e2d8c2', '#6b5a3c') + r(2, 12, w - 4, 8, '#8a4b2a') + r(2, 24, w - 4, 8, '#2b3f66') + r(2, 36, w - 4, 8, '#2f5d50'),
    (w) => boite(w, '#4a4f55', '#22262a') + croix(w, '#22262a', 5) + r(w / 2 - 17, milieu - 11, 34, 22, '#e8d3a8', 'rx="2" stroke="#22262a" stroke-width="2"') + t(w / 2, milieu + 5, 'SAC', 12, '#22262a'),
    (w) => boite(w, '#5b4636', '#2c1f16') + r(w - 44, 5, 34, 46, '#f5e6c8', 'rx="2"') + codeBarres(w - 40, 10, 26, 16) + t(w - 27, 44, 'ORY', 11, '#2c1f16'),
  ], 3: [
    (w) => boite(w, '#5b4636', '#2c1f16') + cloutee(w, '#e8d3a8') + [44, w - 56].map((x) => r(x, 1, 12, HAUT - 2, '#a87443')).join('') + r(w / 2 - 10, milieu - 9, 20, 18, '#e8d3a8', 'rx="2"') + rond(w / 2, milieu, 3, '#2c1f16'),
    (w) => boite(w, '#4a4f55', '#22262a') + rainures(w, '#22262a') + pastille(38, milieu, 14, '#8a4b2a', 'TYO', 10) + etoile(w / 2, milieu, 14, '#e8d3a8') + pastille(w - 38, milieu, 14, '#2f5d50', 'RIO', 10),
  ] },
};
for (const [id, tailles] of Object.entries(SUITE)) for (const long of [2, 3]) CAISSES[id][long].push(...tailles[long]);

// Les réf : des clins d'œil à des films et des jeux, une caisse par univers et par taille. Chacune reprend le dessin d'une caisse normale
// (son numéro d'origine) et n'en change que les mots : il faut être attentif pour la remarquer. Ni logo, ni titre d'œuvre.
const sableClair = '#e8d3a8', beige = '#cfa873', creme = '#f1e6c0', bleuNuit = '#33457a';
export const REFS = [
  ['mario', 'bois', 2, 0, (w) => planches(w) + latte(8) + latte(w - 18) + papier(27, 18, 64, 20, sableClair) + mot(59, 31.2, 'WORLD 1-1', 8.8, C.boisBord)],
  ['mario', 'carton', 3, 1, (w) => carton(w) + sangle(w * 0.22, C.adhesif) + sangle(w * 0.72, C.adhesif) + lignes(90, 'ANOTHER', 'CASTLE', 11, C.kraftBord)],
  ['marvel', 'fragile', 2, 5, (w) => carton(w) + r(2, 15, w - 4, 26, C.papier) + t(59, 33.4, 'ASSEMBLE', 12.5, C.rouge, 'letter-spacing="2"')],
  ['marvel', 'carton', 3, 2, (w) => carton(w) + sangle(w / 2 - 7, C.adhesif) + etiquette(10, 17) + cadre(104, 13, 66, 30, C.kraftBord) + lignes(137, 'LIFT ONLY', 'IF WORTHY', 8.6, C.kraftBord)],
  ['tetris', 'carton', 2, 10, (w) => boite(w, beige, C.kraftBord) + r(1, 8, w - 2, 9, C.adhesif) + r(1, HAUT - 17, w - 2, 9, C.adhesif) + t(59, 33, 'LINES × 4', 11.5, C.kraftBord)],
  ['tetris', 'carton', 3, 3, (w) => boite(w, beige, C.kraftBord) + fleches(30, 26, C.kraftBord) + fleches(w - 30, 26, C.kraftBord) + lignes(90, 'ALEXEY', 'PAJITNOV', 11, C.kraftBord)],
  ['fallout', 'conteneur', 2, 0, (w) => boite(w, '#3b7a8c', '#1d4652') + nervures(w) + papier(29, 18, 60, 20) + t(59, 32, 'VAULT 101', 8, '#1d4652')],
  ['fallout', 'frigo', 3, 0, (w) => isotherme(w) + bande(w, C.froidBande) + floconEtiquette(9, 9) + lignes(106, 'WAR NEVER', 'CHANGES', 11, C.froidFonce)],
  ['jurassic', 'frigo', 2, 2, (w) => isotherme(w) + `<path d="M2 16H${w - 2}" stroke="${C.froidBord}" stroke-width="2"/>` + r(w / 2 - 14, 11, 28, 9, C.froidFonce, 'rx="2"') + t(59, 44, 'DINO DNA', 13.5, C.froidFonce)],
  ['jurassic', 'frigo', 3, 2, (w) => isotherme(w) + flocon(26, milieu) + flocon(w - 26, milieu) + r(w / 2 - 46, 16, 92, 24, C.froidFonce, 'rx="3"') + mot(90, 31.6, 'ISLA NUBLAR', 10, C.papier)],
  ['dc', 'carton', 2, 1, (w) => carton(w) + sangle(w / 2 - 8, C.adhesif, 16) + lignes(91, 'CENTRAL', 'CITY', 8.4, C.kraftBord) + `<circle cx="26" cy="28" r="10" fill="${C.papier}"/>` + mot(26, 32, '12', 11, C.rouge)],
  ['dc', 'frigo', 3, 3, (w) => boite(w, '#2f6590', '#1b3f5e') + givre(w) + mot(90, 42, 'I AM THE NIGHT', 12, '#f4fbff')],
  ['starwars', 'frigo', 2, 7, (w) => boite(w, '#6fa9cf', C.froidBord) + givre(w) + t(59, HAUT - 9, 'I KNOW', 11, '#123a57', 'letter-spacing="2"')],
  ['starwars', 'fragile', 3, 0, (w) => carton(w) + bande(w, C.rouge, 16) + verre(9, 15) + mot(106, 32, 'NOT THE DROIDS', 10, C.papier)],
  ['asterix', 'bois', 2, 10, (w) => planches(w) + papier(22, 15, 74, 26) + mot(59, 33, 'POTION', 14, C.marque)],
  ['asterix', 'fragile', 3, 1, (w) => carton(w) + verre(10, 15) + verre(w - 36, 15) + papier(47, 12, 86, 32) + lignes(90, 'ILS SONT FOUS', 'CES ROMAINS', 8.4, C.rougeFonce)],
  ['gremlins', 'carton', 2, 4, (w) => boite(w, beige, C.kraftBord) + parapluie(28, milieu, C.kraftBord) + cadre(48, 18, 62, 20, C.kraftBord) + mot(79, 31.4, 'NO WATER', 8.8, C.kraftBord)],
  ['gremlins', 'fragile', 3, 2, (w) => carton(w) + [8, 18, w - 22, w - 12].map((x) => r(x, 2, 5, HAUT - 4, C.rouge)).join('') + papier(33, 12, 114, 32) + lignes(90, 'NE PAS NOURRIR', 'APRÈS MINUIT', 9.8, C.rougeFonce)],
  ['anneaux', 'fragile', 2, 9, (w) => boite(w, '#99703f', '#5a3e20') + r(9, 9, w - 18, HAUT - 18, C.papier, `rx="3" stroke="${C.rouge}" stroke-width="2"`) + mot(59, 33, 'MY PRECIOUS', 10.4, C.rougeFonce)],
  ['anneaux', 'fragile', 3, 3, (w) => carton(w) + biais(w, C.rouge, 24, 10) + r(w / 2 - 46, 15, 92, 26, C.papier, 'rx="3"') + lignes(90, 'VOUS NE', 'PASSEREZ PAS', 8.8, C.rougeFonce)],
  ['indiana', 'carton', 2, 9, (w) => boite(w, '#99703f', '#5a3e20') + angles(w, C.adhesif, 19) + cadre(w / 2 - 28, 18, 56, 20, '#f1dcb5') + mot(59, 32, 'DR JONES', 8.2, '#f1dcb5')],
  ['indiana', 'bois', 3, 0, (w) => planches(w) + latte(8) + latte(w - 18) + papier(27, 12, 126, 32) + lignes(90, 'ARCHE D’ALLIANCE', 'N° 9906753', 9.6, C.marque)],
  ['zelda', 'bagage', 2, 11, (w) => boite(w, '#4a4f55', '#22262a') + croix(w, '#22262a', 5) + papier(28, 18, 62, 20, sableClair) + mot(59, 31.4, 'TAKE THIS', 9, '#22262a')],
  ['zelda', 'bois', 3, 1, (w) => planches(w) + latte(8) + latte(w - 18) + cadre(44, 12, 92, 32, C.marque) + lignes(90, 'OCARINA', 'INSIDE', 11, C.marque)],
  ['minecraft', 'fragile', 2, 1, (w) => carton(w) + sangle(w - 34, C.rouge) + verre(10, 15) + papier(41, 15, 41, 26) + mot(61.5, 31.2, 'TSSS…', 8.6, C.rougeFonce)],
  ['minecraft', 'bois', 3, 4, (w) => debout(w, '#8a6134', '#5b3f1f', 9) + [28, w - 40].map((x) => r(x, 1, 12, HAUT - 2, C.metal) + rond(x + 6, 9, 2, '#cfcfcf') + rond(x + 6, HAUT - 9, 2, '#cfcfcf')).join('') + papier(50, 12, 66, 32) + lignes(83, 'STEVE', '&amp; ALEX', 10.4, C.marque)],
  ['halo', 'bois', 2, 2, (w) => planches(w) + `<path d="M3 18V3h15M${w - 18} 3h15v15M${w - 3} ${HAUT - 18}v15h-15M18 ${HAUT - 3}H3v-15" fill="none" stroke="${C.metal}" stroke-width="5"/>` + cadre(25, 18, 68, 20, C.marque) + mot(59, 31.6, 'JOHN-117', 10, C.marque)],
  ['halo', 'conteneur', 3, 0, (w) => boite(w, '#3b7a8c', '#1d4652') + nervures(w) + papier(35, 17, 110, 22) + mot(90, 31.6, 'FINISH THE FIGHT', 9.4, '#1d4450')],
  ['sonic', 'postal', 2, 9, (w) => carton(w) + r(2, 15, w - 4, 26, '#c81e14') + t(59, 33.76, 'GO FAST', 15, C.papier, 'letter-spacing="2"')],
  ['sonic', 'conteneur', 3, 1, (w) => boite(w, '#b45a3c', '#6b2f1c') + nervures(w) + etiquette(10, 17) + cadre(96, 12, 70, 32, C.papier) + lignes(131, 'RING', 'INSIDE', 10.5, C.papier)],
  ['portal', 'frigo', 2, 12, (w) => boite(w, '#6fa9cf', C.froidBord) + r(2, 15, w - 4, 26, C.papier) + t(59, 33.4, 'SALLE DE TEST', 10, C.froidFonce, 'letter-spacing="2"')],
  ['portal', 'conteneur', 3, 2, (w) => boite(w, '#5c6b3a', '#323c1c') + nervures(w) + [w / 3, (2 * w) / 3].map((x) => r(x - 2, 3, 4, HAUT - 6, '#323c1c')).join('') + lignes(90, 'THE CAKE', 'IS A LIE', 11.5, creme)],
  ['gta', 'conteneur', 2, 2, (w) => boite(w, '#5c6b3a', '#323c1c') + nervures(w) + etiquette(9, 9) + mot(84, 45, 'WASTED', 9.6, creme)],
  ['gta', 'conteneur', 3, 3, (w) => caisseMer(w, '#3b7a8c', '#1d4652') + vague(w, HAUT - 13, '#d8e4ee') + t(90, 30, 'HERE WE GO AGAIN', 11, C.papier, 'letter-spacing="3"')],
  ['fantomes', 'chimie', 2, 11, (w) => labo(w) + r(w / 2 - 34, 6, 68, 44, '#f1eee6', `rx="2" stroke="${C.noir}" stroke-width="2.4"`) + r(w / 2 - 34, 27, 68, 2.4, C.noir) + t(59, 22, 'WHO YOU', 11, C.noir) + t(59, 44, 'GONNA CALL', 8.6, C.noir)],
  ['fantomes', 'chimie', 3, 0, (w) => labo(w) + rayures(w) + lignes(90, 'NE PAS CROISER', 'LES EFFLUVES', 9.4, C.noir)],
  ['futur', 'conteneur', 2, 5, (w) => caisseMer(w, '#7d858c', '#3b4248') + t(59, 35, '88 MPH', 20, C.papier)],
  ['futur', 'chimie', 3, 1, (w) => labo(w) + bande(w, '#e6b800', 20) + t(106, 32.5, '2,21 GIGOWATTS', 10.5, C.noir, 'letter-spacing="2"') + losange(24, milieu, '!')],
  ['element', 'fragile', 2, 0, (w) => carton(w) + bande(w, C.rouge, 16) + mot(73, 31.5, 'MULTIPASS', 8.8, C.papier) + verre(9, 15)],
  ['element', 'chimie', 3, 2, (w) => labo(w) + losange(30, milieu, '') + trefle(30, milieu) + losange(w - 30, milieu, '!') + lignes(90, 'BADA', 'BOOM', 12, C.noir)],
  ['ironman', 'chimie', 2, 9, (w) => boite(w, '#3d3a36', C.noir) + r(16, 9, w - 32, HAUT - 18, '#e6b800', 'rx="3"') + lignes(59, 'LOVE YOU', '× 3000', 11, C.noir)],
  ['ironman', 'chimie', 3, 4, (w) => labo(w, '#f1eee6') + atome(34, milieu, '#333c43') + atome(w - 34, milieu, '#333c43') + lignes(90, 'PROOF OF', 'A HEART', 9.6, '#333c43')],
  ['potter', 'postal', 2, 6, (w) => boite(w, beige, C.kraftBord) + rabat(w, C.kraftBord, 26) + rond(59, 23, 10.5, '#c8372d', '#7a1710', 2.2) + rond(59, 23, 6.6, 'none', '#f0b6ab', 1.2) + t(59, 26.4, 'H', 9.4, '#f0b6ab') + mot(59, 48, 'PLATFORM 9¾', 9.6, C.kraftBord)],
  ['potter', 'postal', 3, 1, (w) => carton(w) + ficelle(w) + timbre(12, 12) + r(99, 13, 70, 30, C.kraft, `stroke="${C.rougeFonce}" stroke-width="2" rx="3"`) + lignes(134, 'MÉFAIT', 'ACCOMPLI', 9.4, C.rougeFonce)],
  ['spiderman', 'bagage', 2, 5, (w) => boite(w, '#a87443', '#4a2613') + r(2, 26, w - 4, 4, '#4a2613') + r(12, 33, w - 24, 17, '#935f33', 'rx="3" stroke="#4a2613" stroke-width="1.8"') + papier(22, 15, 74, 26) + mot(59, 31.6, 'P. PARKER', 9.8, '#4a2613')],
  ['spiderman', 'postal', 3, 4, (w) => boite(w, '#f4ead6', C.kraftBord) + bordAvion(w) + avion(30, milieu, 0.9, '#3b4a78') + ['WITH GREAT POWER', 'COMES GREAT', 'RESPONSIBILITY'].map((m, i) => mot(114, 20.5 + i * 10.7, m, 8.4, bleuNuit)).join('')],
  ['pacman', 'bagage', 2, 2, (w) => valise(w, '#2b3f66', '#151f36') + lignes(59, 'WAKA', 'WAKA', 11, sableClair)],
  ['pacman', 'postal', 3, 2, (w) => carton(w) + `<rect x="140" y="8" width="26" height="26" fill="${C.papier}" stroke="${C.gris}" stroke-width="2" stroke-dasharray="3 2"/>` + r(144, 12, 18, 18, '#2563eb') + `<circle cx="153" cy="21" r="5" fill="${C.papier}"/>` + papier(14, 12, 112, 32) + mot(70, 26, 'INKY &amp; CLYDE', 11.5, C.kraftBord) + trait('M24 34h92M24 39h60', 'none', C.kraft)],
  ['monopoly', 'bagage', 2, 12, (w) => boite(w, '#5b4636', '#2c1f16') + r(w - 44, 5, 34, 46, '#f5e6c8', 'rx="2"') + codeBarres(w - 40, 10, 26, 16) + t(w - 27, 44, 'JAIL', 10, '#2c1f16')],
  ['monopoly', 'bagage', 3, 0, (w) => valise(w, '#8a4b2a', '#4a2613') + cadre(45, 12.5, 90, 31, sableClair) + lignes(90, 'NE PASSEZ PAS PAR', 'LA CASE DÉPART', 7.6, sableClair)],
  ['pokemon', 'bois', 2, 7, (w) => planches(w) + [20, w - 32].map((x) => r(x, 1, 12, HAUT - 2, C.metal) + rond(x + 6, 9, 2, '#cfcfcf') + rond(x + 6, HAUT - 9, 2, '#cfcfcf')).join('') + papier(37.5, 12, 43, 32) + lignes(59, 'PIKA', 'PIKA', 10.8, C.marque)],
  ['pokemon', 'bagage', 3, 1, (w) => valise(w, '#2f5d50', '#17352c') + lignes(90, 'IT’S SUPER', 'EFFECTIVE', 11, sableClair)],
].map(([univers, famille, long, origine, dessin]) => ({ id: `${univers}-${long}`, univers, famille, long, origine, variante: CAISSES[famille][long].push(dessin) - 1 }));
export const refDe = (habillage, long, variante) => REFS.find((x) => x.famille === habillage && x.long === long && x.variante === variante);

// Colis express : l'emblème du thème à gauche, et partout les deux mêmes chevrons au même endroit. C'est à eux qu'on le reconnaît ; aucune caisse n'en porte.
// Chaque dessin reçoit son fond f, son papier p et son bord b : fond et papier échangés, ils donnent le second colis de la double livraison.
const doubleChevron = (p, b) => trait('M62 15l13 13-13 13M80 15l13 13-13 13', 'none', b, 11) + trait('M62 15l13 13-13 13M80 15l13 13-13 13', 'none', p, 6);
const clair = (p, c) => (p === C.papier ? c : p);
const ecusson = (p, b) => r(9, 10, 36, 36, p, `rx="4" stroke="${b}" stroke-width="2"`);
const EXPRESS = {
  orange: ['#e8741c', '#8a3f0c', (f, p, b) => r(1, 21, 116, 14, '#f6c08c') + r(9, 9, 34, 22, C.papier, 'rx="2"') + codeBarres(12, 13, 28, 9) + r(12, 25, 20, 2.5, C.gris) + doubleChevron(p, b)],
  medical: ['#2f86cc', '#17486f', (f, p, b) => trait(`M2 9V8q0-6 6-6H110q6 0 6 6v1${'q-4.75 9-9.5 0q-4.75 2-9.5 0'.repeat(6)}z`, clair(p, '#e7f4fd')) + ecusson(p, b) + cristal(27, 28, f === C.papier ? C.papier : b) + doubleChevron(p, b)],
  prioritaire: ['#d23428', '#7a1710', (f, p, b) => r(1, 5, 116, 4, clair(p, '#f0b6ab')) + r(1, 47, 116, 4, clair(p, '#f0b6ab')) + ecusson(p, b) + trait('M19 17h16l-2 10q-6 6-12 0zM27 32v7M21 39h12', 'none', f, 2.8) + doubleChevron(p, b)],
  confidentiel: ['#d9601f', '#6b2a0c', (f, p, b) => trait('M50 9H108M54 47H112', 'none', b, 2) + rond(27, 28, 21, clair(p, sable), b, 2.4) + [15, 9.5, 4].map((a) => rond(27, 28, a, 'none', f === C.papier ? C.papier : '#93400f', 1.8)).join('') + trait('M27 28L41 15', 'none', f === C.papier ? C.papier : '#93400f', 1.8) + doubleChevron(p, b)],
  douane: ['#0f9db5', '#0a4753', (f, p, b) => nervures(118) + coins(8, b) + ecusson(p, b) + ancre(27, 28, f === C.papier ? f : b, 1) + doubleChevron(p, b)],
  danger: ['#6fa51c', '#34490d', (f, p, b) => [2, 47].map((y) => r(2, y, 114, 7, b, 'opacity=".45"')).join('') + trait('M27 7l21 21-21 21-21-21z', '#e6b800', C.noir) + t(27, 35.5, '!', 21, C.noir) + doubleChevron(p, b)],
  recommande: ['#2f62d6', '#1b347a', (f, p, b) => Array.from({ length: 7 }, (_, i) => [2, 48].map((y) => r(6 + i * 16, y, 8, 6, i % 2 ? clair(p, '#f0b6ab') : p)).join('')).join('') + r(10, 11, 34, 34, '#e9b92f', `stroke="${p}" stroke-width="2.5" stroke-dasharray="3 2"`) + avion(28, 28, 0.62, b, -20) + doubleChevron(p, b)],
  avion: ['#8248d6', '#40237a', (f, p, b) => [48, 104].map((x) => r(x, 1, 7, 54, b, 'opacity=".5"')).join('') + [[4, 4], [110, 4], [4, 48], [110, 48]].map(([x, y]) => r(x, y, 4, 4, clair(p, '#e8d3a8'), 'rx="1"')).join('') + rond(27, 28, 17, p, b) + avion(26, 28, 0.62, f, -25) + doubleChevron(p, b)],
};
const express = ([fond, bord, dessin], inverse = false) => (w) =>
  // Inversé (second colis de la double livraison) : corps papier, la couleur passe sur les détails.
  inverse ? boite(w, C.papier, bord) + dessin(C.papier, fond, bord) : boite(w, fond, bord) + dessin(fond, C.papier, bord);

function svg(dessin, long, debout) {
  const w = long * CASE - 6;
  const [lv, hv] = debout ? [HAUT, w] : [w, HAUT];
  const corps = debout ? `<g transform="translate(${HAUT} 0) rotate(90)">${dessin(w)}</g>` : dessin(w);
  return `<svg viewBox="0 0 ${lv} ${hv}" preserveAspectRatio="none" aria-hidden="true" focusable="false">${corps}</svg>`;
}

export const dessinCaisse = (habillage, long, variante, debout) => svg(CAISSES[habillage][long][variante], long, debout);
export const teintesExpress = (habillage) => EXPRESS[habillage].slice(0, 2); // fond et bord, pour le colis géant de la fin
export const dessinExpress = (habillage, debout = false) => svg(express(EXPRESS[habillage]), 2, debout);
export const dessinSecond = (habillage) => svg(express(EXPRESS[habillage], true), 2, false);

const NOMBRE = { 2: 13, 3: 5 };
// Un dessin présent dans tous les niveaux de son habillage (demande d'Antoni : la malle de plutonium).
const TOUJOURS = { chimie: 5 };

// Un mélange par niveau, tiré du texte de son plateau de départ : le même à chaque partie, reprise comprise, et dans l'aperçu.
export function variantes(pieces, texte, habillage) {
  let graine = [...texte].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261);
  const tirer = (n) => {
    graine = (Math.imul(graine, 1664525) + 1013904223) >>> 0;
    return Math.floor((graine / 2 ** 32) * n);
  };
  const melanger = (n) => {
    const l = Array.from({ length: n }, (_, i) => i);
    for (let i = n - 1; i > 0; i--) {
      const j = tirer(i + 1);
      [l[i], l[j]] = [l[j], l[i]];
    }
    return l;
  };
  const piles = { 2: melanger(NOMBRE[2]), 3: melanger(NOMBRE[3]) };
  const caisse = (p, i) => i > 0 && !p.fixe && p.id !== '2';
  if (habillage in TOUJOURS) {
    const place = tirer(pieces.filter((p, i) => caisse(p, i) && p.long === 2).length);
    const la = piles[2].indexOf(TOUJOURS[habillage]);
    [piles[2][la], piles[2][place]] = [piles[2][place], piles[2][la]];
  }
  // Une caisse sur deux cède sa place à la réf qui reprend son dessin : elles ne sortent donc jamais ensemble.
  return pieces.map((p, i) => {
    if (!caisse(p, i)) return null;
    const v = piles[p.long].shift();
    return (tirer(2) && REFS.find((x) => x.famille === habillage && x.long === p.long && x.origine === v)?.variante) || v;
  });
}
