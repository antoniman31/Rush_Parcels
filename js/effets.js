// Retours sonores et tactiles. Les sons sont synthétisés : aucun fichier, aucune requête.
let audio = null;

function note(frequence, debut, duree) {
  const oscillateur = audio.createOscillator();
  const volume = audio.createGain();
  const t = audio.currentTime + debut;
  oscillateur.type = 'triangle';
  oscillateur.frequency.value = frequence;
  volume.gain.setValueAtTime(0.15, t);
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

export function effet(nom, { son, vibre }) {
  const { notes, vibration } = EFFETS[nom];
  if (vibre) navigator.vibrate?.(vibration);
  if (!son) return;
  try {
    // Créé au premier geste : les navigateurs refusent le son avant.
    audio ??= new AudioContext();
    audio.resume();
    for (const n of notes) note(...n);
  } catch { /* un appareil sans audio ne doit pas bloquer la partie */ }
}
