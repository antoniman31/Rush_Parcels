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
const valise = (w,f,b) => boite(w,f,b) + [18,w-26].map(x=>r(x,1,8,HAUT-2,b,'opacity=".7"')).join('') + r(w/2-16,3,32,8,'none','stroke="#e8d3a8" stroke-width="3" rx="3"') + [[5,5],[w-9,5],[5,HAUT-9],[w-9,HAUT-9]].map(([x,y])=>r(x,y,4,4,'#e8d3a8','rx="1"')).join('');
const trefle = (x, y) => [0, 120, 240].map((a) => `<circle cx="${x}" cy="${y - 5}" r="3.6" fill="${C.noir}" transform="rotate(${a} ${x} ${y + 1})"/>`).join('');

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
    (w) => valise(w,'#8a4b2a','#4a2613'), (w) => valise(w,'#2f5d50','#17352c'), (w) => valise(w,'#2b3f66','#151f36') ],
    3: [ (w) => valise(w,'#8a4b2a','#4a2613') + tampon(w/2-24,milieu-10,48,'CDG','#f5e6c8'), (w) => valise(w,'#2f5d50','#17352c'), (w) => valise(w,'#2b3f66','#151f36') + etiquette(w/2-17,milieu-11) ] },
};

// Colis express : un objet du lieu, dessiné avec les règles des caisses (aplats, trait de 2, mêmes étiquettes). Tous différents ; la couleur vive les désigne.
// Chaque dessin reçoit son fond f et son papier p : échangés, ils donnent le second colis de la double livraison.
const trait = (d, f, s = 'none', l = 2, plus = '') => `<path d="${d}" fill="${f}" stroke="${s}" stroke-width="${l}" stroke-linecap="round" stroke-linejoin="round" ${plus}/>`;
const rond = (x, y, a, f, s = 'none', l = 2) => `<circle cx="${x}" cy="${y}" r="${a}" fill="${f}" stroke="${s}" stroke-width="${l}"/>`;
const coins = (l, c) => [[1, 1], [117 - l, 1], [1, 55 - l], [117 - l, 55 - l]].map(([x, y]) => r(x, y, l, l, c, 'rx="2"')).join('');
const avion = (x, y, k, c, a = 0) => `<g transform="translate(${x} ${y}) rotate(${a}) scale(${k})">${trait('M22 0q0-3-5-3H6L-4-16h-5l5 13h-10l-5-6h-4l3 9-3 9h4l5-6h10l-5 13h5L6 3h11q5 0 5-3z', c)}</g>`;
const cristal = (x, y, c) => `<g transform="translate(${x} ${y})">${[0, 60, 120].map((a) => `<g transform="rotate(${a})">${trait('M0-10V10M-3-8L0-5L3-8M-3 8L0 5L3 8', 'none', c, 2.6)}</g>`).join('')}</g>`;
const sable = '#e8c795';

const EXPRESS = {
  orange: ['#e8741c', '#8a3f0c', (f, p, b) =>
    r(1, 21, 116, 14, '#f6c08c') + r(9, 9, 34, 22, C.papier, 'rx="2"') + codeBarres(12, 13, 28, 9) + r(12, 25, 20, 2.5, C.gris) +
    trait('M62 15l13 13-13 13M80 15l13 13-13 13', 'none', b, 11) + trait('M62 15l13 13-13 13M80 15l13 13-13 13', 'none', p, 6)],
  medical: ['#3a8ccb', '#1d5280', (f, p, b) =>
    trait(`M2 13V8q0-6 6-6H110q6 0 6 6v5${'q-4.750 11-9.500 0q-4.750 3-9.500 0'.repeat(6)}z`, p === C.papier ? '#e7f4fd' : p) +
    r(14, 23, 26, 26, p, 'rx="2"') + cristal(27, 36, p === C.papier ? b : C.papier) + r(58, 27, 46, 18, b, 'rx="2"') + t(81, 40.5, '-18°', 13, C.papier)],
  prioritaire: ['#c8372d', '#7a1710', (f, p, b) =>
    r(10, 8, 74, 40, p, `rx="3" stroke="${b}" stroke-width="2"`) +
    [25, 47, 69].map((x) => trait(`M${x - 6} 17h12l-1.500 8q-4.500 5-9 0zM${x} 30v9M${x - 5} 39h10`, 'none', f, 2.4)).join('') +
    r(92, 2, 14, 52, '#f0b6ab') + trait('M99 40V16M93.500 22l5.500-6 5.500 6', 'none', b, 2.6)],
  confidentiel: ['#cf5a22', '#6b2a0c', (f, p) =>
    trait('M50 12H104M58 28H110M50 44H96', 'none', '#93400f', 2.4) + trait('M76 20q8-3 16 0M70 36q10 3 20 0', 'none', '#93400f', 1.6) +
    r(92, 2, 14, 52, p === C.papier ? sable : p) + rond(27, 28, 22, sable, '#6b2a0c', 2.4) + [15.5, 9.5, 4].map((a) => rond(27, 28, a, 'none', '#93400f', 1.8)).join('') +
    trait('M27 28L41 15', 'none', '#93400f', 1.8)],
  douane: ['#1793a8', '#0c4b57', (f, p, b) =>
    nervures(118) + coins(8, b) + r(17, 10, 84, 36, p, `rx="3" stroke="${b}" stroke-width="2"`) +
    trait('M37 21V40M30 25H44M25.500 31q1 9 11.500 9t11.500-9', 'none', b, 3) + rond(37, 17.5, 3, p, b, 2.4) +
    [21, 29, 37].map((y) => trait(`M57 ${y}q4-4 8.500 0t8.500 0t8.500 0t8.500 0`, 'none', f, 2.6)).join('')],
  danger: ['#7ba428', '#3c5410', (f, p, b) =>
    [10, 100].map((x) => r(x, 1, 8, 54, b, 'opacity=".55"')).join('') + r(22, 6, 74, 44, '#eef4dc', 'rx="3"') +
    trait('M22 22q9-6 18.500 0t18.500 0t18.500 0t18.500 0V47q0 3-3 3H25q-3 0-3-3z', p === C.papier ? '#a9cf4a' : p) + r(22, 6, 74, 44, 'none', `rx="3" stroke="${b}" stroke-width="2"`) +
    [[33, 38, 3.4], [41, 30, 2.2], [78, 41, 3], [86, 32, 2.2]].map(([x, y, a]) => rond(x, y, a, C.papier, b, 1.2)).join('') +
    trait('M59 10l18 18-18 18-18-18z', '#e6b800', C.noir) + t(59, 34.5, '!', 18, C.noir)],
  recommande: ['#3a63c4', '#1b347a', (f, p, b) =>
    trait('M2 7L59 36L116 7', 'none', b, 2.4) + trait('M2 50L42 28M116 50L76 28', 'none', b, 1.6) +
    r(8, 25, 24, 24, '#e9b92f', `stroke="${p}" stroke-width="2.5" stroke-dasharray="3 2"`) + avion(20, 37, 0.42, b) +
    rond(59, 34, 11, '#c8372d', '#7a1710') + trait('M53.500 34l4 4l8-8.500', 'none', C.papier, 2.8) + trait('M88 34h20M88 41h13', 'none', p, 3)],
  avion: ['#7a4fc0', '#40237a', (f, p, b) =>
    [12, 98].map((x) => r(x, 1, 8, 54, b, 'opacity=".6"')).join('') + r(43, 3, 32, 8, 'none', `stroke="${p === C.papier ? '#e8d3a8' : p}" stroke-width="3" rx="3"`) +
    [[5, 5], [109, 5], [5, 47], [109, 47]].map(([x, y]) => r(x, y, 4, 4, p === C.papier ? '#e8d3a8' : p, 'rx="1"')).join('') +
    rond(44, 32, 15, p, b) + avion(43, 32, 0.56, f, -25) + r(65, 23, 28, 18, '#e8d3a8', `rx="2" stroke="${b}" stroke-width="1.6"`) + t(79, 35.8, 'VIP', 10, b)],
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
export const dessinExpress = (habillage, debout = false) => svg(express(EXPRESS[habillage]), 2, debout);
export const dessinSecond = (habillage) => svg(express(EXPRESS[habillage], true), 2, false);

// La variante dépend du rang de la pièce parmi celles de sa taille : stable pendant tout le niveau.
export function variantes(pieces) {
  const vues = {};
  return pieces.map((p, i) => {
    if (i === 0 || p.fixe) return null;
    vues[p.long] = (vues[p.long] ?? -1) + 1;
    return vues[p.long] % 3;
  });
}
