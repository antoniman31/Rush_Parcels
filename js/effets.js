// Retours sonores et tactiles. Les sons sont synthétisés : aucun fichier, aucune requête.
let audio = null;

// Le niveau « moyen » est celui d'avant le réglage.
const VOLUMES = { bas: 0.05, moyen: 0.15, fort: 0.4 };

function note(force, frequence, debut, duree) {
  const oscillateur = audio.createOscillator();
  const volume = audio.createGain();
  const t = audio.currentTime + debut;
  oscillateur.type = 'triangle';
  oscillateur.frequency.value = frequence;
  volume.gain.setValueAtTime(force, t);
  volume.gain.exponentialRampToValueAtTime(0.001, t + duree);
  oscillateur.connect(volume).connect(audio.destination);
  oscillateur.start(t);
  oscillateur.stop(t + duree);
}

// « glisse » : un choc sourd ; « victoire » : trois notes qui montent.
const EFFETS = {
  glisse: { notes: [[150, 0, 0.08]], vibration: 12 },
  victoire: { notes: [[523, 0, 0.15], [659, 0.12, 0.15], [784, 0.24, 0.3]], vibration: [30, 60, 80] },
};

// Un jeu web ne règle pas la puissance du vibreur, seulement sa durée : « longues » allonge les secousses, pas les silences.
export const secousses = (vibration, longues) => (longues ? [vibration].flat().map((ms, i) => (i % 2 ? ms : Math.round(ms * 2.5))) : vibration);

export function effet(nom, { son, vibre, volume, fete, vibrations }) {
  const { notes, vibration } = EFFETS[nom];
  if (vibre) navigator.vibrate?.(secousses(vibration, vibrations === 'longues'));
  if (!son || (nom === 'victoire' && fete === false)) return;
  try {
    // Créé au premier geste : les navigateurs refusent le son avant.
    audio ??= new AudioContext();
    audio.resume();
    for (const n of notes) note(VOLUMES[volume] ?? VOLUMES.moyen, ...n);
  } catch { /* un appareil sans audio ne doit pas bloquer la partie */ }
}
