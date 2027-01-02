// Le rideau à lames, en mouvement. Fermé, il est dessiné par la feuille de style ; pour bouger, ses lames deviennent de vrais
// éléments : le bas les pousse une à une derrière celle du dessus, et la pile grossit (animation choisie par Antoni).
export const LAME = 27; // px, comme le motif de css/style.css
export const BAS = 65; // la lame de la poignée et le bas rayé
export const BARRE = 16; // le petit rideau du plateau n'a qu'une barre, sans poignée ni rayures

// Durées en ms, choisies par Antoni. Un toucher passe toujours, sauf au camion.
export const DUREES = { baisse: 1200, levee: 1620, chapitre: 6000, lancement: 2500, pause: 700, camion: 600 };

const doux = (x) => (x < 0.5 ? 4 * x ** 3 : 1 - (2 - 2 * x) ** 3 / 2);

// Le nombre de lames qui couvrent la hauteur : celle du haut peut dépasser, cachée par le coffre.
export const compterLames = (hauteur, bas) => Math.max(1, Math.ceil((hauteur - bas) / LAME));

// Places des lames, puis du bas, pour une ouverture de 0 (fermé) à 1 (rangé), depuis le haut de la première lame. « decalage » : l'à-coup du départ et le rebond.
export function places(ouverture, { n, bas, lisere, decalage = 0 }) {
  const pied = n * LAME - ouverture * (n * LAME + bas + n * lisere) + decalage;
  return [...Array.from({ length: n }, (_, i) => Math.min(i * LAME, pied - LAME - (n - 1 - i) * lisere)), pied];
}

// Un cran par lame prise : la montée ralentit un peu à chaque fois, sans jamais redescendre.
export const crans = (x, n) => x - (0.62 * Math.sin(2 * Math.PI * n * x)) / (2 * Math.PI * n);

// À l'instant « x » de la montée (0 à 1) : un à-coup, puis les crans.
export function montee(x, n) {
  const depart = 0.13;
  return x < depart ? { ouverture: 0, decalage: -9 * Math.sin((Math.PI * x) / depart) } : { ouverture: crans(doux(Math.min(1, (x - depart) / (1 - depart))), n), decalage: 0 };
}

// La descente accélère, touche le sol, puis rebondit deux fois, de moins en moins haut.
export function descente(x, n) {
  if (x < 0.68) return { ouverture: crans(1 - (x / 0.68) ** 1.9, n), decalage: 0 };
  const y = (Math.min(1, x) - 0.68) / 0.32;
  return { ouverture: 0, decalage: y < 0.6 ? -20 * Math.sin((Math.PI * y) / 0.6) : -6 * Math.sin((Math.PI * (y - 0.6)) / 0.4) };
}

const enCours = new WeakMap(); // rideau → { image demandée, toile }

export function immobiliser(rideau) {
  const mouvement = enCours.get(rideau);
  if (!mouvement) return;
  cancelAnimationFrame(mouvement.image);
  mouvement.toile.remove();
  rideau.classList.remove('bouge');
  enCours.delete(rideau);
}

const element = (classe) => { const e = document.createElement('span'); e.className = classe; return e; };

function monter(rideau, petit) {
  immobiliser(rideau);
  const bas = petit ? BARRE : BAS;
  const hauteur = rideau.clientHeight;
  const n = compterLames(hauteur, bas);
  const haut = hauteur - bas - n * LAME;
  const toile = element('toile');
  toile.setAttribute('aria-hidden', 'true');
  const ombre = toile.appendChild(element('ombre'));
  const lames = Array.from({ length: n + 1 }, (_, i) => {
    const e = toile.appendChild(element(i === n ? 'pied-rideau' : `lame${i % 2 ? ' paire' : ''}`));
    e.style.zIndex = i === n ? n + 2 : n - i + 1; // chaque lame passe derrière celle du dessus
    return e;
  });
  if (!petit) for (const classe of ['montant', 'montant droit', 'coffre']) toile.append(element(classe));
  // Le logo est peint sur les lames : chacune en porte sa tranche, qui part avec elle.
  const plaque = rideau.querySelector('.plaque');
  if (plaque) {
    const [r, p] = [rideau, plaque].map((e) => e.getBoundingClientRect());
    lames.slice(0, n).forEach((e, i) => {
      const y = p.top - r.top - haut - i * LAME;
      if (y >= LAME || y + p.height <= 0) return;
      const tranche = plaque.cloneNode(true);
      tranche.style.cssText = `position:absolute;left:${p.left - r.left}px;top:${y}px;width:${p.width}px;height:${p.height}px;margin:0`;
      e.append(tranche);
    });
  }
  rideau.append(toile);
  rideau.classList.add('bouge');
  const reglage = { n, bas, lisere: petit ? 2 : 2.9 };
  const mouvement = { toile, image: 0 };
  enCours.set(rideau, mouvement);
  const coffre = toile.querySelector('.coffre');
  const poser = ({ ouverture, decalage }) => {
    const ou = places(ouverture, { ...reglage, decalage });
    ou.forEach((y, i) => {
      lames[i].style.transform = `translateY(${(haut + y).toFixed(2)}px)`;
      if (i < n) lames[i].classList.toggle('rangee', y < i * LAME - 0.05);
    });
    ombre.style.transform = `translateY(${(haut + ou[n] + bas).toFixed(2)}px)`;
    if (coffre) coffre.style.transform = `translateY(${Math.min(0, -(ouverture - 0.97) * 47).toFixed(2) * 100}%)`; // il s'efface en dernier
  };
  return { mouvement, poser, crans: n * (petit ? 1 : 0.5) };
}

// Joue le mouvement en « ms ». Il ne fait que se montrer : c'est l'appelant qui décide de la suite, à l'heure, même si l'écran s'endort.
function jouer(rideau, ms, petit, allure, fin) {
  const { mouvement, poser, crans: n } = monter(rideau, petit);
  const debut = performance.now();
  const image = (t) => {
    const x = Math.min(1, Math.max(0, t - debut) / ms);
    poser(allure(x, n));
    if (x < 1) mouvement.image = requestAnimationFrame(image);
    else fin?.();
  };
  poser(allure(0, n));
  mouvement.image = requestAnimationFrame(image);
}

export const lever = (rideau, ms, { petit = false } = {}) => jouer(rideau, ms, petit, montee);
export const baisser = (rideau, ms) => jouer(rideau, ms, false, descente, () => immobiliser(rideau)); // posé : la feuille de style reprend la main
