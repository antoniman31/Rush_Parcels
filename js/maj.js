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
