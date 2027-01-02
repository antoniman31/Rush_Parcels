// La surprise du colis du jour : un colis tombe, on le touche, les indices jaillissent hors de l'écran puis retombent un par un.
// Sans DOM : chaque image se calcule à partir du temps, en secondes, dans une scène de 412 × 891.
export const SCENE = { l: 412, h: 891 };
export const DUREES_SURPRISE = { arrivee: 1.1, ouverture: 4.3, fin: 3 }; // « fin » : les derniers confettis, puis plus rien ne bouge

const borne = (x) => Math.max(0, Math.min(1, x));
const part = (t, a, b) => borne((t - a) / (b - a));
const entre = (a, b, k) => a + (b - a) * k;
const doux = (k) => k * k * (3 - 2 * k);
const freine = (k) => 1 - (1 - k) ** 3;
const ressort = (k) => (k <= 0 ? 0 : k >= 1 ? 1 : 1 + 2.2 * (k - 1) ** 3 + 1.2 * (k - 1) ** 2);
function rebond(k) {
  const n = 7.5625;
  const d = 2.75;
  if (k < 1 / d) return n * k * k;
  if (k < 2 / d) return n * (k - 1.5 / d) ** 2 + 0.75;
  return k < 2.5 / d ? n * (k - 2.25 / d) ** 2 + 0.9375 : n * (k - 2.625 / d) ** 2 + 0.984375;
}
const rad = (d) => d * Math.PI / 180;

// Où se posent les jetons au-dessus du colis ouvert : x, y, inclinaison.
const PLACES = [[], [[0, -40, 0]], [[-42, -30, -7], [42, -30, 7]], [[-78, -18, -11], [0, -40, 0], [78, -18, 11]], [[-106, -8, -13], [-36, -38, -4], [36, -38, 4], [106, -8, 13]]];
const FERME = { x: 206, y: 560, taille: 1.3 };
const OUVERT = { x: 206, y: 418, taille: 1.15 };

// Toujours les mêmes confettis : rien d'aléatoire, un essai peut les comparer.
const CONFETTIS = Array.from({ length: 46 }, (_, i) => ({ a: -90 + ((i * 61) % 130) - 65, v: 430 + ((i * 97) % 330), r: (i * 73) % 360, w: (i * 131) % 700 - 350, c: ['var(--accent)', 'var(--accent-trait)', 'var(--bande)'][i % 3] }));

const TRAIT = 'stroke="#5b3a16" stroke-width="5" stroke-linejoin="round"';

function rabat(gauche, angle) {
  const s = gauche ? 1 : -1;
  const bout = (x, y, long) => `${x + s * long * Math.cos(rad(angle))} ${y - long * Math.sin(rad(angle)) * 0.92}`;
  const [x1, x2] = gauche ? [34, 56] : [206, 184];
  return `<path d="M${x1} 62L${bout(x1, 62, 86)}L${bout(x2, 42, 64)}L${x2} 42z" fill="${angle < 90 ? '#d9ab6b' : '#c99757'}"/>`;
}

function jeton({ nom, x, y, r = 0, s = 1 }, trace) {
  const indice = nom === 'lightbulb';
  return `<g class="jeton" transform="translate(${x} ${y}) rotate(${r}) scale(${s})"><rect x="-32" y="-27" width="64" height="64" rx="14" fill="var(--accent-trait)"/><rect x="-32" y="-32" width="64" height="64" rx="14" fill="${indice ? 'var(--accent)' : 'var(--bande)'}" stroke="var(--accent-trait)" stroke-width="3"/><svg x="-20" y="-20" width="40" height="40" viewBox="0 -960 960 960" fill="${indice ? 'var(--sur-accent)' : 'var(--bande-accent)'}">${trace(nom)}</svg></g>`;
}

// L'état du colis à un instant : sa place, ses rabats, la lumière, les jetons, les confettis et les textes.
function etat(phase, t, noms) {
  if (phase === 'arrivee') {
    const k = rebond(borne(t / DUREES_SURPRISE.arrivee));
    const choc = borne((t - 0.4) / 0.13) * borne(1 - (t - 0.53) / 0.22);
    return { x: FERME.x, y: entre(-140, FERME.y, k), sx: FERME.taille * (1 + 0.1 * choc), sy: FERME.taille * (1 - 0.13 * choc), haut: 1 - k, rayons: part(t, 0.5, 1.1), cri: part(t, 0.6, 1.1) };
  }
  if (phase === 'attente') {
    const p = t % 2.4;
    return { ...FERME, sx: FERME.taille, sy: FERME.taille * (1 + 0.012 * Math.sin(t * 3)), r: p < 0.6 ? Math.sin(p * 32) * 2.4 * (1 - p / 0.6) : 0, rayons: 1, cri: 1, aide: 1 };
  }
  const ecrase = Math.sin(Math.PI * borne(t / 0.5));
  const saute = Math.sin(Math.PI * part(t, 0.45, 1.05));
  const monte = doux(part(t, 0.45, 1.3));
  const taille = entre(FERME.taille, OUVERT.taille, monte);
  const rabats = 150 * ressort(part(t, 0.6, 1.05));
  const places = PLACES[noms.length];
  return {
    x: FERME.x, y: entre(FERME.y, OUVERT.y, monte) - 70 * saute, sx: taille * (1 + 0.16 * ecrase - 0.05 * saute), sy: taille * (1 - 0.24 * ecrase + 0.08 * saute), haut: saute * 0.4,
    ruban: part(t, 0, 0.7), rabats, lumiere: part(t, 0.6, 0.9) * (1 - 0.45 * part(t, 1.2, 2)), rayons: 1, cri: 1 - part(t, 0, 0.4), confettis: t - 0.75, fiche: part(t, 2.9, 4.2),
    jetons: noms.map((nom, i) => {
      const depart = 0.72 + i * 0.1;
      const envol = part(t, depart, depart + 0.5);
      const chute = part(t, 1.75 + i * 0.3, 2.35 + i * 0.3);
      const [x, y, r] = places[i];
      if (!envol) return null;
      if (!chute) return envol < 1 ? { nom, x: 120 + (i - (noms.length - 1) / 2) * 30 * envol, y: entre(95, -420, freine(envol)), r: envol * 300, s: entre(0.4, 1, envol) } : null;
      return { nom, x: 120 + x, y: entre(-420, y, rebond(chute)), r: r * chute };
    }).filter(Boolean),
  };
}

function colis(e, trace) {
  const ferme = !e.rabats || e.rabats < 30;
  const ruban = e.ruban ?? 0;
  const envole = ruban > 0 && ruban < 1 ? `<g transform="translate(${120 + ruban * ruban * 150} ${100 - ruban * 130 + ruban * ruban * 60}) rotate(${ruban * 260})"><path d="M-12-30c10 12-8 26 6 40l18-4c-14-12 4-26-6-38z" fill="#e6c48c" stroke="#5b3a16" stroke-width="3" opacity="${1 - ruban ** 3}"/></g>` : '';
  return `<g transform="translate(${e.x} ${e.y}) rotate(${e.r ?? 0}) scale(${e.sx} ${e.sy}) translate(-120 -164)">
<ellipse cx="120" cy="${170 + (e.haut ?? 0) * 150}" rx="${98 * (1 - (e.haut ?? 0) * 0.4)}" ry="9" fill="#0004"/>
<path d="M34 62h172l-22-20H56z" ${TRAIT} fill="${e.lumiere ? '#a56a26' : '#6b4318'}"/>
${e.lumiere ? `<path d="M40 60L-30-150h300L200 60z" fill="url(#lumiere-surprise)" opacity="${e.lumiere}"/>` : ''}
<g ${TRAIT}>${rabat(true, e.rabats ?? 0)}${rabat(false, e.rabats ?? 0)}${ruban < 1 && ferme ? '<path d="M108 62l6-20h12l6 20z" fill="#e6c48c"/>' : ''}</g>
${(e.jetons ?? []).map((j) => jeton(j, trace)).join('')}
<path d="M34 62h172v102H34z" ${TRAIT} fill="#c08a4a"/><path d="M108 64h24v98h-24z" fill="#e6c48c" opacity=".55"/>
${ruban < 1 ? `<path d="M108 62h24v${52 * (1 - borne(ruban * 1.6))}h-24z" fill="#f0d5a4" stroke="#5b3a16" stroke-width="3"/>` : ''}
<rect x="150" y="112" width="44" height="34" rx="4" fill="#fff"/><path d="M156 118v22M161 118v22M165 118v22M172 118v22M177 118v22M184 118v22" stroke="#2b2015" stroke-width="2.5"/><path d="M50 128l13-13 13 13M63 116v30" fill="none" stroke="#5b3a16" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>${envole}</g>`;
}

function pluie(t) {
  if (!(t > 0)) return '';
  return CONFETTIS.map(({ a, v, r, w, c }) => {
    const x = 206 + Math.cos(rad(a)) * v * t * 0.62;
    const y = 300 + Math.sin(rad(a)) * v * t + 260 * t * t;
    const opacite = borne(2.6 - t);
    return opacite && y < 900 ? `<rect x="-4.5" y="-7.5" width="9" height="15" rx="2" transform="translate(${x} ${y}) rotate(${r + w * t}) scale(${Math.abs(Math.cos(t * 4 + r)) * 0.8 + 0.2} 1)" fill="${c}" stroke="var(--accent-trait)" stroke-width="1" opacity="${opacite}"/>` : '';
  }).join('');
}

// « phase » : arrivee, attente ou ouverture. « noms » : les jetons du colis. « trace » : le tracé d'une icône.
export function image(phase, t, noms, trace) {
  const e = etat(phase, t, noms);
  return {
    svg: `<defs><linearGradient id="lumiere-surprise" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#fff3c4" stop-opacity=".95"/><stop offset="1" stop-color="#fff3c4" stop-opacity="0"/></linearGradient></defs>${colis(e, trace)}${pluie(e.confettis)}`,
    rayons: e.rayons ?? 0, centre: e.y - 110 * e.sy, cri: e.cri ?? 0, aide: e.aide ?? 0, fiche: e.fiche ?? 0,
  };
}
