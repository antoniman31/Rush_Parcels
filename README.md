# Rush_Parcels

Casse-tête à blocs coulissants, thème entrepôt de colis, en PWA sans librairie.

État actuel :

- **Fermé pour maintenance** depuis le 29/12/2026, en attendant la grande mise à jour (`js/maintenance.js`).
- Modes : 100 niveaux en tournées (2 à 41 coups), 100 à palettes, 100 à caisse fragile, 100 en double livraison, colis du jour (calendrier et série), « Le camion part » (80 séries fixes contre la montre).
- Jeu : deux touches sur le colis express l’envoient au quai quand le chemin est libre, la porte du quai s’ouvre et se referme sur son passage, indices en stock, tampons, limite de coups avec écran de défaite, défi « Sans faute », une fiche quand une caisse fragile bloque le niveau, « Annuler » qui rend le coup, « Revoir la solution » après une victoire, avec la suite toujours proposée, « Au hasard » à l’accueil, qui enchaîne les tirages, raccourcis de l’icône, un tutoriel par mode.
- Déblocage : un mode ou défi s’ouvre tous les 5 colis livrés, annoncé par une fiche avec 2 indices à gagner ; le mode test ouvre tout.
- Accueil en étiquettes de colis : icône et compte de chaque mode, une pastille par chapitre ; colis du jour avec la semaine en cours ; Défis et Suivi en deux colonnes.
- Suivi : collection (habillages et thèmes), statistiques en quatre pages (Résumé, Par mode, Activité, Records) avec la semaine en barres, 40 médailles, pages de chapitres en bons de livraison (tampon et coups en trop sur chaque niveau, fiche « À améliorer », mention « Parfaite »).
- Réglages : sept menus à icône (Affichage, Sons et vibrations, Jeu, Confort, Revoir un tutoriel, Ma progression, À propos) : thème, animations, volume, double appui, confirmations, écran allumé, rideau de chapitre, enchaînement automatique, barre pour gaucher.
- Écrans : aucun défilement aux tailles testées (portrait et PC) ; un téléphone couché affiche « Redresse ton téléphone ». Maison en haut à gauche sur tous les écrans sauf l’accueil ; pendant une partie, la flèche la précède ; roue des réglages à droite, barre du bas pour les chapitres, onglets et gestes, icônes sur les onglets.
- PWA hors ligne publiée sur GitHub Pages, qui se met à jour seule et propose de s’installer (étapes iPhone non essayées sur un vrai appareil) ; Antoni essaie chaque nouveauté sur son S26.

En local : `node tools/serveur.mjs`. Icônes : Material Symbols (Apache-2.0). Ce qui reste est dans `RESTE-A-FAIRE.md`.
