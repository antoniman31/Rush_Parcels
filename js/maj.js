// Chercher une nouvelle version sans fermer l'appli, sans DOM.
export async function chercherMaj(service, enLigne) {
  if (!enLigne) return 'hors-ligne';
  try {
    const reg = await service.getRegistration();
    const avant = reg.active;
    await reg.update();
    const nouveau = reg.installing ?? reg.waiting ?? reg.active;
    if (nouveau === avant) return 'a-jour';
    // Recharger avant l'activation resservirait l'ancien cache.
    await new Promise((fini, rate) => {
      const voir = () => {
        if (nouveau.state === 'activated') fini();
        else if (nouveau.state === 'redundant') rate(new Error());
      };
      nouveau.addEventListener?.('statechange', voir);
      voir();
    });
    return 'mise-a-jour';
  } catch {
    return 'echec';
  }
}

// Prévenir quand une nouvelle version a pris la main, et la chercher à chaque retour dans l'appli :
// sur Android elle reste ouverte en arrière-plan, et le navigateur ne cherche qu'au chargement.
export function surveillerMaj(service, doc, prete) {
  if (!service) return;
  let connu = Boolean(service.controller); // à la toute première visite, la page est déjà à jour
  service.addEventListener('controllerchange', () => {
    if (connu) prete();
    connu = true;
  });
  doc.addEventListener('visibilitychange', () => {
    if (doc.visibilityState !== 'visible') return;
    // Sans réseau, on réessaiera au prochain retour.
    service.getRegistration().then((reg) => reg?.update()).catch(() => {});
  });
}
