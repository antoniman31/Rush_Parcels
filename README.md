# Rush_Parcels

Casse-tête à blocs coulissants, thème entrepôt de colis, en PWA sans librairie.

État actuel :

- Modes : quatre modes à niveaux (tournées, palettes, caisse fragile, double livraison), chacun avec deux dépôts de 100 niveaux ; colis du jour (quatre essais, série et primes en indices) ; « Le camion part » (séries fixes contre la montre, avec le temps de chaque colis à l’arrivée et une pénalité pour une caisse fragile mal jouée) et « Sans faute » (parcours à trois vies), sur le Dépôt 1, le 2 ou les deux.
- Jeu : deux touches sur le colis express l’envoient au quai quand le chemin est libre, la porte du quai s’ouvre et se referme sur son passage, indices en stock, tampons, limite de coups avec écran de défaite, mission « Sans faute », une fiche quand une caisse fragile bloque le niveau, « Annuler » qui rend le coup, « Revoir la solution » après une victoire, avec la suite toujours proposée, « Quitter » ou « Abandonner » sur chaque plateau, « Pause » au camion, « Au hasard » à l’accueil, qui enchaîne les tirages, raccourcis de l’icône, un tutoriel par mode.
- Déblocage : modes et missions de 2 à 28 colis livrés, camion et Sans faute agrandis à chaque chapitre fini, Collection à 5 Express, Dépôt 2 à 60 Tournées, rush d’amélioration à 4 colis sans Express ; chaque ouverture est annoncée par une fiche ; le mode test ouvre tout.
- Atelier de test : en mode test, un écran des réglages déclenche animations, annonces, fiches, écrans et situations fabriquées, puis rend la partie telle quelle.
- Accueil en trois onglets dans la barre du bas : Quai (bordereau, colis du jour, modes), Missions (mois du colis du jour, camion, sans faute) et Bureau (compteurs, statistiques, collection, médailles).
- Bureau : collection (habillages et thèmes), statistiques en six pages (Résumé, Modes, Activité, Records, Jour, Détails), dépôt par dépôt, avec la semaine en barres et les huit dernières semaines en cases, 136 médailles, pages de chapitres en bons de livraison (tampon et coups en trop sur chaque niveau, fiche « À améliorer », mention « Parfaite »).
- Réglages : huit menus à icône, une ligne chacun, un seul ouvert à la fois (Affichage, Sons et vibrations, Jeu, Confort, Animations, Revoir un tutoriel, Ma progression, À propos) : thème, vitesse des animations et un interrupteur pour chacune, volume, double appui, confirmations, écran allumé, enchaînement automatique, barre pour gaucher.
- Écrans : aucun défilement aux tailles testées (portrait et PC), sauf les réglages quand une section ouverte dépasse ; un téléphone couché affiche « Redresse ton téléphone » sur le rideau, geste retour sans effet, et met en pause le chrono du camion, comme une fiche ouverte ou l’appli en arrière-plan. Maison en haut à gauche sur tous les écrans sauf l’accueil ; pendant une partie, la flèche la précède ; un rideau à lames se lève à chaque démarrage, en fin de chapitre, à l’ouverture du Dépôt 2 et au départ du camion ; roue des réglages à droite, barre du bas pour les chapitres, onglets et gestes, icônes sur les onglets.
- PWA hors ligne publiée sur GitHub Pages, qui se met à jour seule et propose de s’installer (étapes iPhone non essayées sur un vrai appareil) ; Antoni essaie chaque nouveauté sur son S26.

En local : `node tools/serveur.mjs`. Icônes : Material Symbols (Apache-2.0). Ce qui reste est dans `RESTE-A-FAIRE.md`.
