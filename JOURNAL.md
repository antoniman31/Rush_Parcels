# Journal

L'histoire du dépôt : chaque lot s'ajoute en fin de fichier, sous `### Titre — jj/mm/aaaa`.

### Règles et fichiers de suivi — 27/12/2026

`CLAUDE.md` (bloc commun copié de `regles-communes`, `BLOC.md`), `README.md`, `JOURNAL.md` et `RESTE-A-FAIRE.md`. Plan en PR successives validé, habillage « Carton » choisi sur maquettes.

### Moteur, solveur et CI — 27/12/2026

`js/engine.js` et `js/solver.js` (parcours en largeur), tests dont une contre-épreuve naïve, lint par `node --check`, CI sur Node 26.

### Générateur et niveaux — 27/12/2026

`tools/generate.mjs` (graine 2026, 6000 tirages) et `levels.json` : 100 niveaux de 2 à 41 coups, chacun re-résolu par les tests.

### Écran de jeu — 27/12/2026

Niveaux, jeu au doigt et au clavier, victoire avec tampon d'envoi, réglages (thème, export, import, effacement, À propos avec logo AM.31 repris de `Bricks_List`). Thème sombre presque noir ; orange du clair foncé pour atteindre 4,5:1. Essais Playwright et job CI « Navigateur ».

### Indice — 27/12/2026

Bouton « Indice » : la caisse à bouger clignote, une ombre et une consigne montrent où. Après un indice, pas de tampon Express pour cet essai (recommencer remet à zéro).

### Accueil et tournées — 27/12/2026

Écran d'accueil (maquette B1 « carton géant ») et liste des niveaux en 5 tournées avec livraisons et Express. Palettes sera ouvert dès le départ.

### Palettes — 27/12/2026

Mode « Palettes » : 20 niveaux (3 à 24 coups) avec 1 ou 2 cases-murs qui allongent réellement la solution, ouvert dès le départ. `levels.json` inchangé. Image de palette « planches larges ».

### Indices en stock — 27/12/2026

3 indices au départ, 1 de plus par tampon Express. Revoir l’indice d’une même position est gratuit ; un import ne rend pas les indices dépensés.

### Niveaux de respiration — 27/12/2026

Du niveau 10 au 95, un sur cinq est nettement plus facile (mêmes plateaux, autre ordre). Fait avant publication : la progression est rangée par numéro.

### Règles communes mises à jour — 27/12/2026

Bloc commun de `CLAUDE.md` aligné sur `regles-communes` (BLOC.md, commit ee8accc), par la propagation automatique.

### Colis du jour — 27/12/2026

Un plateau par jour, à la date de Paris : 7 listes de 53 (3 coups le lundi, 15 le dimanche), série de jours sur l’accueil. `levels.json` inchangé.

### 100 niveaux Palettes — 27/12/2026

Le mode Palettes passe de 20 à 100 niveaux (3 à 31 coups), avec la même respiration que les tournées. `levels.json` inchangé.

### Sons et vibrations — 27/12/2026

Un choc au déplacement, trois notes à la victoire (synthétisés, sans fichier), vibration ; deux boutons dans les réglages, activés au départ. À vérifier sur le S26.

### Tutoriel du niveau 1 — 27/12/2026

Une flèche et une cible qui pulse montrent le premier geste, sans texte ; elles partent au premier coup et ne reviennent plus une fois le niveau livré.

### Collection — 27/12/2026

Quatre habillages de caisses et de colis express (10, 25, 50 tampons Express), quatre thèmes clair et sombre (5, 10, 20). Contrastes des thèmes mesurés par `tools/contraste.mjs`. À vérifier sur le S26.

### PWA et déploiement — 27/12/2026

Icône carton « RUSH », manifeste, service worker (jeu hors ligne), publication sur GitHub Pages avec commit et date du build. À vérifier sur le S26.

### Partie en cours et sauvegarde protégée — 27/12/2026

Les coups du dernier niveau joué sont gardés et rejoués à la réouverture ; le navigateur est prié de ne pas effacer la sauvegarde.

### Calendrier du colis du jour — 27/12/2026

Le mode ouvre un calendrier du mois ; les jours passés se rejouent, sans réparer la série.

### Joker de série — 27/12/2026

Un joker tous les 7 jours livrés d’affilée (2 au plus) couvre un jour raté.

### Statistiques — 27/12/2026

Écran depuis l’accueil : colis livrés, tampons, série record, indices, Express par mode.

### Nouveaux colis — 27/12/2026

Caisses et colis express redessinés en SVG (étiquettes, adhésifs, marquages), trois variantes par habillage et par taille.

### Camion de victoire — 27/12/2026

À la victoire, le colis express choisi monte dans le camion, qui part ; scène absente si le système demande moins d’animations.

### Thèmes assortis aux colis — 27/12/2026

Chantier et Forêt remplacés par Verrerie et Menuiserie ; accent et motif de sol propres à chaque thème. Les anciens choix sont convertis. Caisses et thèmes restent des choix séparés.

### Carton sans pastille — 27/12/2026

Pastille rouge retirée de la troisième variante du carton à 2 cases (essai sur le S26).

### Camion de victoire retiré — 27/12/2026

Retiré à la demande d’Antoni.

### Colis express refaits — 27/12/2026

Même construction que les caisses. Confidentiel et Médical remplacent Cadeau et Lingot ; les anciens choix sont convertis.

### Écran de jeu en bordereau — 27/12/2026

Seuils des trois tampons visibles, case visée mise en avant, place dans la tournée, plateau centré et commandes en bas.

### Icône en bordereau — 27/12/2026

Nouvelle icône : un colis sur son bordereau.

### Accueil et listes en bordereau — 27/12/2026

Accueil, tournées, palettes et colis du jour présentés en fiches d’expédition ; le bouton carton est remplacé par le bordereau du prochain colis.

### Victoire, collection, statistiques et réglages en bordereau — 27/12/2026

Accusé de livraison en plein écran à la victoire ; les trois autres écrans en fiches.

### Le camion part — 27/12/2026

Mode contre la montre : cinq niveaux existants à la suite, record gardé.

### Décompte du camion — 27/12/2026

3, 2, 1, GO sur le premier plateau figé ; le chrono part à GO.

### Caisse fragile — 27/12/2026

100 niveaux où une caisse ne bouge qu’une fois ; générateur à part, les coups n’y étant plus réversibles.

### Double livraison — 27/12/2026

100 niveaux à deux colis express et deux quais ; le premier arrivé part.

### Accueil en groupes, avec icônes — 27/12/2026

Aperçu du prochain plateau aux habillages choisis, code-barres, avancement de la tournée ; modes en tuiles rangés en Niveaux, Défis et Suivi.

### Quai en pointillés — 27/12/2026

Le quai devient une case vide en pointillés avec une flèche, à droite du plateau.

### Écran de jeu enrichi — 27/12/2026

Record à battre, avancement de la tournée et boutons plus grands.

### Quai de l’aperçu — 27/12/2026

L’aperçu de l’accueil reprend le quai en pointillés du plateau.

### Tutoriel pas à pas et consignes — 27/12/2026

Niveau 1 guidé coup par coup (« Passer le tuto », « Revoir le tutoriel » dans Réglages) ; une consigne au premier passage en Palettes, Caisse fragile et Double livraison. La flèche sans texte disparaît.

### Transition et victoire — 27/12/2026

Le colis glisse dans le quai, le tampon tombe, le bordereau monte ; il montre aussi le record et l’avancement de la tournée.

### Limite de coups et défaite — 27/12/2026

Deux fois le minimum, au moins 6 ; « Annuler » recule le plateau sans rendre le coup. Au dernier coup sans livraison : écran « Non livré » et « Recommencer ». Pas de limite dans « Le camion part ».

### Groupes de vingt dans tous les modes à niveaux — 27/12/2026

Allées (palettes), Cargaisons (fragile) et Convois (double), comme les Tournées : bilan par groupe, avancement en jeu et à la victoire.

### Listes sans double cadre — 27/12/2026

Les allées, cargaisons et convois ne sont plus enfermés dans une carte de plus.

### Un tutoriel par mode — 27/12/2026

Niveau 1 guidé en entier en Palettes, Caisse fragile et Double livraison (revoir depuis Réglages) ; une carte au premier passage pour le Colis du jour et Le camion part.

### Transition vers la défaite — 27/12/2026

Vue sur le S26 : le plateau sautait et la feuille arrivait par le bas. Désormais rien ne bouge, le tampon « Non livré » frappe, puis l’écran apparaît en fondu.

### Aperçu de l’accueil sans quai — 27/12/2026

Vu sur le S26 : les pointillés mordaient sur « Niveau ». Le quai reste sur le plateau de jeu.

### Statistiques en registre — 27/12/2026

Total sur 400, prochain déblocage, tampons en une barre, livrés et Express par mode, records (séries, camion, indices).

### Icônes des records — 27/12/2026

Oubliées dans la PR des statistiques.

### Réglages en cartes et mise à jour — 27/12/2026

Interrupteurs pour les sons et vibrations, tutoriels en grille, progression comptée, et « Vérifier » qui cherche la dernière version sans fermer l’appli.

### Mode test caché — 27/12/2026

7 touches sur la version dans les réglages : tous les niveaux, habillages et thèmes, indices illimités, bandeau « Mode test ».

### Quitter le mode test depuis le bandeau — 27/12/2026

Bouton « Quitter » dans le bandeau ; les 7 touches restent possibles.

### Limite de coups élargie — 27/12/2026

2 × le minimum + 6 (au lieu de 2 × le minimum, au moins 6), pour laisser de la place à « Annuler ».

### Limite de coups : Différé + 10 — 27/12/2026

À la place de 2 × le minimum + 6 : dix coups après le début du Différé.

### Animations revues — 27/12/2026

Victoire en fondu sans saut du plateau ; la caisse du tutoriel et de l’indice pulse ; plus de voile au « GO » du camion.

### Tampon de fin au milieu du plateau — 27/12/2026

Il apparaissait décalé sur le S26. Il est désormais posé dans le plateau, et son animation ne déborde plus.

### Douze nouveaux habillages — 27/12/2026

Caisses Conteneur, Chimie, Courrier, Bagages ; colis Douane, Danger, Recommandé, Prioritaire ; thèmes Port, Laboratoire, Bureau de tri, Aéroport.

### Calendrier fermé avant le premier usage — 27/12/2026

Les jours d’avant la première ouverture de l’appli ne se rattrapent plus (sauf en mode test).

### Le camion part : des séries fixes — 27/12/2026

20 séries de 5 par mode, à la place du tirage au hasard ; meilleur temps par série.

### Accueil en trois onglets — 27/12/2026

Titre sur une ligne, compteurs, onglets Jouer, Défis et Suivi ; colis du jour jouable depuis l’accueil, barres d’avancement et prochain déblocage.

### Collection : essayage et onglets — 27/12/2026

Plateau d’aperçu où l’on essaie les articles, verrouillés compris (rien n’est gardé), prochain palier, un onglet par catégorie, grandes cartes en couleurs.

### Collection : cadenas sur les articles verrouillés — 27/12/2026

Pastille cadenas en coin et seuil sur étiquette sombre : les pointillés seuls ne se voyaient pas.

### Collection : essayage des thèmes — 27/12/2026

L’aperçu ne changeait pas avec un thème à l’essai ; il montre maintenant son fond, son cadre et le motif du sol.

### Thèmes sombres doux — 27/12/2026

Fonds, sols et cadres sombres teintés comme le thème clair, à la place du presque noir (demande d’Antoni).

### Accueil : icône et grand titre — 27/12/2026

Retour d’un logo en tête d’accueil : icône de l’appli à côté de « Rush Parcels ».

### Test d’import stabilisé — 27/12/2026

Le test « effacer puis importer » lisait le bilan avant la fin de l’import : il attend désormais que le champ soit vidé.

### Réglages en accordéon — 27/12/2026

Quatre sections repliables, une à la fois, toutes fermées en arrivant ; l’en-tête garde son style.

### Limite de coups cachée — 27/12/2026

Le nombre maximum de coups n’est plus affiché, ni en jeu ni sur l’écran de défaite. La règle ne change pas.

### Rideau de fin de chapitre — 27/12/2026

Rideau de quai dans les quatre modes à niveaux, au passage au niveau suivant (après le tampon pour le dernier chapitre), une seule fois. Bouton d’essai en mode test.

### Chapitres repliables — 27/12/2026

Dans les quatre listes, chaque groupe de 20 se replie ; seul celui en cours est ouvert, un seul à la fois.

### Accueil : remplir l’écran — 27/12/2026

L’onglet Jouer s’étire à la hauteur de l’écran ; trop court, il défile comme avant.

### Marge sous l’en-tête — 27/12/2026

Collection et camion ne collent plus aux boutons de l’en-tête.

### « livré » au singulier — 27/12/2026

À 0 et 1, l’appli écrit « livré » : listes, accueil et statistiques.

### Règle des palettes sur la liste — 27/12/2026

La liste des palettes affiche sa règle, comme le fragile et le double.

### Plateau immobile — 27/12/2026

La ligne « ton record » garde sa place même vide : le plateau ne saute plus d’un niveau à l’autre.

### Revoir la solution — 27/12/2026

Après une victoire, « Revoir la solution » rejoue les coups au minimum : lecture, pause, précédent, suivant ; le retour ramène à l’accusé.

### À améliorer — 27/12/2026

En tête de chaque liste, un bandeau compte les colis livrés sans Express et rejoue le premier.

### Tournée parfaite — 27/12/2026

Un chapitre dont les vingt colis sont en Express porte la mention « Parfaite » et un cadre à l’accent.

### Accueil adapté à l’appareil — 27/12/2026

L’accueil suit la hauteur de l’écran (vérifié de 320×568 à 412×891, les trois onglets, sans défiler), la roue des réglages est à côté du titre et l’intertitre « Niveaux » devient « Modes de jeu ».

### Au hasard — 27/12/2026

À côté de « Livrer », « Au hasard » ouvre un niveau tiré parmi tous les niveaux déjà ouverts des quatre modes (ni colis du jour ni camion).

### Pastille de test — 28/12/2026

Le bandeau du mode test devient une pastille « TEST » à côté des réglages : aucune hauteur prise ; la toucher propose de quitter.

### Règle : aucun écran ne défile — 28/12/2026

Règle propre au dépôt ajoutée dans CLAUDE.md, demandée par Antoni.

### Barre du bas — 28/12/2026

La flèche retour et les onglets de l’accueil passent dans une barre en bas, sous le pouce ; la roue reste en haut à droite. Sur un écran court (moins de 700 px de haut), le colis du jour reste dans « Défis ».

### Écran de jeu sans défilement — 28/12/2026

Annuler, Indice, Recommencer, la relecture et la suite après la fin passent dans la barre du bas ; le plateau prend la hauteur disponible. Vérifié de 320×568 à 412×891.

### Accueil : onglets de nouveau en haut — 28/12/2026

À la demande d’Antoni, l’accueil retrouve ses onglets en haut, sans barre en bas ; le colis du jour y est de nouveau affiché à toutes les tailles.

### Listes de niveaux : un chapitre par page — 28/12/2026

Chaque liste tient sur une page : un groupe de 20 à la fois, ses cinq boutons dans la barre du bas, un glissement pour passer au voisin. Remplace les chapitres repliables. Sous 700 px de haut, le bilan, la consigne et le décompte des tampons sont masqués.

### Victoire sur téléphone : la barre reste à l’écran — 28/12/2026

Le colis sorti dépassait le bord droit ; sur téléphone, la page s’élargissait et la barre du bas passait sous l’écran (capture d’Antoni). Test en mode téléphone après une vraie victoire.

### Collection : une seule page — 28/12/2026

Aperçu et décompte resserrés, huit articles sur deux rangées, les trois catégories dans la barre du bas. Sous 760 px de haut, l’aide et la phrase du prochain palier sont masquées.

### Collection : les thèmes montrés comme en jeu — 28/12/2026

À la demande d’Antoni, chaque vignette de thème montre son sol à motif avec la caisse et l’express portés, au lieu d’un rectangle de couleur.

### Statistiques : trois volets — 28/12/2026

Résumé, Par mode et Records dans la barre du bas, chacun sur une page.

### Calendrier : une seule page — 28/12/2026

Explication derrière un bouton « ? », « Jouer » dans la barre du bas, semaines resserrées ; sous 660 px de haut, la fiche du jour (date et tampons) est masquée.

### Le camion part : une seule page — 28/12/2026

Les quatre modes dans la barre du bas, séries resserrées (cinq par rangée sous 760 px de haut, sans la phrase d’explication).

### Réglages : chaque section tient sur une page — 28/12/2026

Sous 780 px de haut : sections resserrées, sous-titres masqués, logo à côté de la mention. « Voir le rideau » (mode test) passe à côté de « Vérifier ».

### Téléphone couché : demande de le redresser — 28/12/2026

Décidé par Antoni : les écrans ne tiennent pas en paysage ; l’appli installée est déjà verrouillée en portrait par le manifeste, le navigateur affiche désormais « Redresse ton téléphone ».

### Raccourcis sur l’icône — 28/12/2026

Appui long sur l’icône : Colis du jour, Continuer, Au hasard.

### Retour de nouveau en haut à gauche — 28/12/2026

À la demande d’Antoni, la flèche retour quitte la barre du bas ; les barres qui n’avaient qu’elle disparaissent.

### Réglages : « Bon de réglages », toujours une section ouverte — 28/12/2026

La section ouverte est encadrée comme un bon de livraison ; une reste toujours ouverte, le bon en arrivant.

### Réglage : confirmer « Recommencer » — 28/12/2026

Activé d’office ; la question ne porte pas sur « Recommencer » après une défaite.

### Réglages : code-barres dans chaque section, « Affichage » — 28/12/2026

Le code-barres de la maquette, oublié, est ajouté au pied de la section ouverte ; « Bon de réglages » devient « Affichage ».

### Réglages : six menus à icône — 28/12/2026

Sur le modèle « menu » choisi par Antoni : une ligne à icône par section, « Sons et vibrations » et « Jeu » à part. Sur petit écran, les menus fermés passent deux par deux.

### Réglages : cartes comme les statistiques — 28/12/2026

À la demande d’Antoni, le cadre pointillé et le code-barres sont retirés ; une marge sépare le trait du titre et le bord de la carte des boutons.

### Onglets : une icône au-dessus du nom — 28/12/2026

Accueil, collection, statistiques et camion ; « Thèmes » reçoit l’icône palette de Material Symbols.

### Réglage : écran toujours allumé — 28/12/2026

Coupé d’office ; verrou de veille (Screen Wake Lock) pendant une partie seulement, interrupteur masqué sans l’API.

### Réglage : masquer le minimum — 28/12/2026

Coupé d’office ; cache le minimum et les seuils des tampons à l’accueil, en partie, au calendrier et après une défaite. Le tampon obtenu montre toujours le minimum.

### README et reste à faire remis à jour — 28/12/2026

Ils ne mentionnaient ni les réglages ajoutés, ni le retour en haut, ni les icônes d’onglets.

### Deux touches sur le colis express : au quai — 28/12/2026

À la demande d’Antoni : chemin libre, deux touches l’envoient au quai (un coup), sinon rien. La consigne est dans les tutoriels guidés, au colis du jour et au camion.

### Carte du camion : « Course contre la montre » — 28/12/2026

À la demande d’Antoni, un grand chronomètre dit d’un coup d’œil que le temps compte ; la carte n’est plus collée à celle du colis du jour.

### Listes : la carte s’arrête sous le dernier niveau — 28/12/2026

Signalé par Antoni sur le S26 : la carte du chapitre s’étirait jusqu’à la barre du bas. Elle prend maintenant la hauteur de ses niveaux.

### Chapitres nommés comme leur mode — 28/12/2026

À la demande d’Antoni : Tournée 1, Palette 1, Caisse fragile 1, Double livraison 1 (avant : Allée, Cargaison, Convoi). La mention est « Parfaite » partout.

### Idées abandonnées : grades, jours spéciaux et ordre de livraison — 28/12/2026

Décision d’Antoni. Restent les médailles et le défi de la semaine.

### Questions dans le style du jeu — 28/12/2026

À la demande d’Antoni, les trois fenêtres du système (recommencer, tout effacer, quitter le mode test) deviennent une fiche du jeu en bas de l’écran. Toucher à côté ou revenir en arrière annule.

### Indices : un message par cas — 28/12/2026

À la demande d’Antoni, l’indice demande avant de se dépenser : un message pour le premier (l’Express est perdu), un autre pour les suivants. « Plus d’indice » et « Plus de solution d’ici » passent aussi dans la fiche du jeu. Revoir, après « Recommencer », un indice déjà payé prévient que l’Express sera perdu.

### Quai : un volet dans le mur — 28/12/2026

La case en pointillés posée à côté du plateau est remplacée par une porte à deux battants, prise dans le mur de droite (choix d’Antoni parmi trois versions animées : baie, volet, seuil rayé). Elle dépasse moins : le plateau y gagne un peu de largeur. Deux portes en Double livraison. L’aperçu de l’accueil reste sans quai, comme décidé auparavant. L’animation de sortie suit dans une autre PR.

### Sortie du colis animée — 28/12/2026

Mélange choisi par Antoni après un essai animé : la porte s’ouvre, le colis prend un peu d’élan et file au travers, la porte se referme, puis le tampon tombe. Après un glissement, il repart de l’endroit où le doigt l’a lâché. Les caisses se calent plus en douceur, sur un temps qui suit la distance. L’aperçu de l’accueil reste le seul carré du niveau, sans volet (redemandé par Antoni).

### Mode au hasard — 28/12/2026

À la demande d’Antoni, un niveau tiré au hasard ne propose plus la suite de son mode : « Au hasard » remplace « Niveau suivant », sans jamais retirer le même niveau deux fois de suite. Le titre l’annonce pendant toute la partie (choix parmi trois versions), et le retour, flèche ou geste, mène à l’accueil. L’adresse le dit (`#hasard/jeu/12`) : recharger la page garde le mode.

### Caisses en place dès l’ouverture — 28/12/2026

Défaut venu de l’animation de sortie : à l’ouverture d’un niveau, les caisses glissaient un instant jusqu’à leur place quand la fiche du tutoriel changeait la taille du plateau. Il faisait aussi échouer par moments un test du tutoriel. Elles se posent maintenant directement.

### Maison sur tous les écrans — 28/12/2026

À la demande d’Antoni, un bouton maison à côté de la roue ramène à l’accueil, en jeu, après chaque niveau et sur tous les autres écrans. La flèche disparaît là où elle ferait la même chose (listes, calendrier, collection, statistiques, camion, réglages, mode au hasard).

### Colis du jour : d’un jour à l’autre — 28/12/2026

À la demande d’Antoni, l’écran de fin du colis du jour propose le jour d’avant et le jour d’après, avec leur date, à côté de « Solution » et « Rejouer ». Un jour fermé (demain, ou avant le premier usage) reste affiché, grisé.

### Flèche et maison à gauche, roue à droite — 28/12/2026

À la demande d’Antoni, la maison suit la flèche en haut à gauche et prend sa place là où elle est absente ; la roue reste seule à droite. Dans les réglages, la pastille TEST se met à droite, à la place de la roue.

### Mise à jour seule et fiche « Installer le jeu » — 28/12/2026

À la demande d’Antoni, l’appli cherche une nouvelle version à chaque retour et se recharge seule, sans couper une partie ni une série du camion. Une fiche propose d’installer le jeu après 3 colis livrés, puis une seule fois 7 jours plus tard ; un bouton reste dans les réglages. Les deux sont dans la même PR, à sa demande.

### Barre de notification assortie au thème — 28/12/2026

À la demande d’Antoni, la barre de notification prend le fond du jeu. Elle ne suivait que le réglage du téléphone, pas le thème choisi dans l’appli ni ceux de la collection.

### Annuler, compteurs, accueil et suite de la solution — 28/12/2026

Quatre demandes d’Antoni, dans une seule PR à sa demande. « Annuler » rend le coup (il le coûtait jusque-là). Le colis du jour compte dans les « livrés » : l’accueil pouvait afficher 2 livrés pour 3 Express. Tout retour à l’accueil ouvre l’onglet « Jouer ». La solution rejouée propose la suite sous ses commandes.

### Vérifications sur le S26 — 28/12/2026

Antoni a tout essayé sur son S26, au fil des nouveautés : la liste à vérifier est vidée. Restent les quatre points tout juste mis en ligne (annuler, compteurs, accueil, suite de la solution) et l’iPhone.

### Niveau bloqué, Sans faute et médailles — 28/12/2026

Trois sujets dans une seule PR, à la demande d’Antoni, avec la liste des vérifications remise à jour. Une fiche s’ouvre quand une caisse fragile mal jouée bloque le niveau. Le défi « Sans faute » remplace l’idée du défi de la semaine, trop proche du colis du jour. D’abord tiré au hasard, il est devenu, avant toute mise en ligne, un parcours fixe de 100 colis par mode avec trois vies : Antoni veut les mêmes colis pour tous, triés par mode comme au camion. Trente médailles (douze au départ, trente à sa demande) se calculent sur la progression déjà enregistrée ; toucher une médaille détaille quoi faire et où on en est. Quatre présentations comparées en images (cases, médaillons, timbres, mur des 30) : Antoni a choisi les timbres. La liste des idées retenues est vide.

### Entrepôt et Menuiserie échangés — 28/12/2026

À la demande d’Antoni, les deux thèmes échangent tout, couleurs et dessin du sol, en clair comme en sombre ; les noms et les paliers ne bougent pas. Le jeu démarre donc en brun et l’orange s’ouvre à 20 tampons Express. La barre de notification et l’écran de lancement suivent le nouveau thème de départ.

### Double appui sur les caisses — 28/12/2026

Deux appuis rapprochés envoient une caisse au bout de son seul côté libre, en un coup. Si les deux côtés sont libres, ou si elle est coincée, elle tremble sans bouger. Le colis express va d’abord au quai s’il est atteignable, sinon il suit la même règle. La caisse fragile ne bouge qu’en glissant : un appui de trop lui coûterait son unique déplacement. Le tutoriel guidé explique le geste aux étapes où il mène aux pointillés ; le camion et le colis du jour le disent aussi.

### Sans faute : cinq derniers essais — 28/12/2026

L’écran « Sans faute » montre, pour chaque mode, les cinq derniers parcours finis : colis passés et date, le record encadré. Un essai est noté au troisième raté ou au centième colis. L’historique entre dans la sauvegarde ; un import garde les cinq plus récents des deux.

### Accueil en étiquettes, statistiques, réglages et 40 médailles — 28/12/2026

Une seule PR à la demande d’Antoni, exception à « une PR, un sujet ». Les cartes de l’accueil prennent une étiquette de colis : icône et compte pour chaque mode, avec une pastille par chapitre ; le bandeau du colis du jour montre la date et les sept derniers jours, à la même hauteur qu’avant, et il est identique dans Jouer et Défis. En clair, l’étiquette est teintée à la couleur du thème pour se détacher de la carte. L’icône de l’en-tête est redessinée pour suivre le thème, elle aussi ; le colis reste en carton. Défis met le camion et le sans faute côte à côte ; Suivi montre la semaine en barres, puis la collection et les médailles.

Statistiques en quatre pages. L’ancien contenu est gardé ; s’y ajoutent la précision, les défis par mode, l’activité et quatre records. Les compteurs d’activité partent de zéro à cette version et restent sur l’appareil. Sept réglages de plus, et « Jeu » coupé en deux avec « Confort ». Dix médailles « Exploits » : « Casse-tête », prévue dans la maquette, existait déjà ; « Infaillible » (50 Express d’affilée) la remplace.

### Barre des tampons lisible — 28/12/2026

Express et Standard se confondaient dans presque tous les thèmes (contraste mesuré de 1,01 à 1,55 entre les deux). Standard passe en rayures, Différé en teinte pâle de la couleur du thème : les trois notes se reconnaissent au motif, pas seulement à la couleur.

### Un colis express par thème — 28/12/2026

Les huit colis express étaient le même dessin recoloré. Chacun devient un objet de son thème, construit comme les caisses qui l’entourent : carton fléché, glacière, vitrine, rondin, conteneur, cuve, enveloppe et valise. La collection prend ces noms ; les identifiants sauvegardés ne changent pas, un colis déjà choisi le reste sous son nouveau dessin.

Caisses et colis s’ouvrent maintenant dans l’ordre des thèmes, aux mêmes paliers. Trois articles ont reculé (caisse Fragile, colis Rondin et Valise) : un joueur qui les avait les garde, champ `gardes` de la sauvegarde, calculé une fois pour une ancienne sauvegarde ou un ancien fichier importé.

### Barres d’avancée : tampons visibles, même dessin partout — 28/12/2026

La barre des vingt colis remplissait chaque case de la même façon, quel que soit le tampon. Elle reprend les repères des statistiques : Express plein, Standard en rayures, Différé pâle. Cela vaut pour l’accueil, l’écran de jeu, l’accusé de livraison et les sept jours du colis du jour. Les barres des quatre modes gardent cinq cases, une par chapitre, mais prennent le dessin de celle du bordereau.

### Bouton « Assortir » dans la collection — 28/12/2026

La carte d’essayage montre la tenue portée (thème, caisses, colis) à côté du plateau, et un bouton qui met d’un coup les caisses et le colis du thème. Ce qui n’est pas ouvert ne change pas ; une ligne donne son palier.

### Colis du jour, camion et sans faute enrichis — 28/12/2026

Les trois écrans prennent la fiche à étiquette de l’accueil, sans rien perdre. Le colis du jour ajoute le record de série, le prochain joker et le bilan du mois ; ses jours reprennent les motifs des tampons. Le camion ajoute le meilleur temps, le temps cumulé et les minimums de la série choisie, et ses séries courues sont pleines. « Sans faute » montre les vies, le colis en cours, ce qui manque pour battre le record et les records des autres modes ; le parcours distingue les colis passés de ce que le record avait atteint. Sur les écrans courts, les records des autres modes et les jauges sont masqués ; pour un mois de six semaines avec annonce du joker, la série passe dans l’en-tête du mois.

### Bordereau de l’accueil en étiquette — 28/12/2026

La grande carte prend la construction des autres : étiquette à gauche avec le numéro et le code-barres debout. Rien n’est retiré ; s’y ajoutent les indices restants et le compte des tampons de la tournée. Les seuils des tampons, essayés dans la maquette, n’ont pas été gardés. Sur un écran court, le code-barres et le compte sont masqués.

### Collection : Express avant Caisses — 28/12/2026

Dans la barre de la collection et sur sa carte dans Suivi, « Express » et « Caisses » échangent leur place, à la demande d’Antoni. La collection s’ouvre sur « Express ».

### « Assortir » dans l’onglet Thèmes seulement — 28/12/2026

Le bouton assortit les caisses et le colis au thème : à la demande d’Antoni, il n’apparaît plus dans les onglets Express et Caisses. La tenue portée y reste affichée.

### Colis du jour : la semaine du lundi au dimanche — 28/12/2026

Demande d’Antoni : dans le jeu, une semaine va du lundi au dimanche. Les statistiques, le calendrier et la difficulté le faisaient déjà ; le bandeau du colis du jour montrait les sept derniers jours et montre maintenant la semaine en cours. La série et les jokers comptent toujours des jours d’affilée, pas des semaines.

### Modes et défis à débloquer — 28/12/2026

Demande d’Antoni : pousser à essayer autre chose que les tournées. Un mode ou un défi s’ouvre tous les 5 colis livrés, avec une fiche qui montre son premier plateau et offre 2 indices au premier colis livré dedans. Ses modes se referment à la mise à jour sans qu’un score soit perdu ; seul le mode test passe outre (un réglage « Ouvrir tous les modes » a été essayé puis retiré avant publication : il faisait double emploi). Refaire un colis compte aussi : sinon, un joueur qui a tout livré ne pourrait plus rien ouvrir. Corrigé au passage dans la fiche commune : la première fiche ouverte effaçait l’icône de la première étape d’installation sur iPhone.

### Accueil : texte de la grande carte — 28/12/2026

Demande d’Antoni, capture à l’appui : 36 (livrés) et 37 (à jouer) se confondaient. L’étiquette compte maintenant les livrés, comme la tuile Tournées ; le numéro à jouer est en grand à côté du plateau, suivi du minimum, de la tournée et des indices en lignes à icône. Le compte des tampons colle à la barre, avec une case en légende.

### Déblocage : les colis d’avant comptent — 28/12/2026

Le compte des paliers repartait de zéro à la mise à jour : avec 84 colis livrés, Antoni a retrouvé tous ses modes fermés, sans explication à l’écran. À sa demande, tous les colis déjà livrés comptent. Le compteur de livraisons étant plus récent que les premiers colis, le nombre de niveaux notés sert de minimum. Un mode déjà joué n’est pas annoncé.

### Caisses sans doublon et colis à chevrons — 28/12/2026

Demande d’Antoni : ne plus voir deux caisses identiques dans un niveau. Mesuré sur les 771 plateaux : jusqu’à 13 caisses à 2 cases et 5 à 3 cases, alors que chaque famille n’avait que trois dessins par taille ; 750 plateaux montraient un doublon. Chaque famille passe à 13 et 5 dessins, dans une gamme sobre, mélangés selon le niveau. Une malle de plutonium, clin d’œil demandé par Antoni, est de tous les niveaux en Chimie. Les huit colis express portent maintenant les deux chevrons du premier, au même endroit, à côté de l’emblème de leur thème.

### Caisses clins d’œil — 28/12/2026

Demande d’Antoni : glisser des références à ses films et jeux préférés sur les caisses. Après plusieurs maquettes (objets dessinés, emblèmes, pictogrammes, étiquettes), il a gardé la version la plus discrète : le dessin et l’écriture des caisses normales, avec d’autres mots. 26 univers, deux caisses chacun, soit 52 réf qui s’ajoutent aux 144 caisses normales. Une réf remplace une fois sur deux la caisse dont elle reprend le dessin, toujours de la même façon pour un niveau donné : 1,5 par niveau en moyenne, mesuré sur les 771 plateaux et les huit familles. Quatre caisses Frigo peu lisibles redessinées (lait, FROID, esquimaux, chaîne du froid), poignées retirées des valises, étiquette « TLSE » sur trois d’entre elles.

### Pages de chapitres en bons de livraison — 29/12/2026

Demande d’Antoni : que les quatre listes de niveaux se ressemblent et reprennent le style de l’accueil. Une seule fonction (`afficherGroupes`) dessine maintenant les quatre pages ; avant, les bilans et les règles étaient écrits mode par mode.

- En haut, une fiche à étiquette avec « Livrer le n » et « À améliorer ». La barre des vingt colis, sa légende et « Niveaux 21 à 40 » sont retirés : la grille le disait déjà.
- Cases carrées avec le tampon en bandeau, et les coups faits en trop sous des pointillés.
- « À améliorer » n’est plus un bandeau qui rejoue le premier niveau, mais une fiche avec ceux du chapitre.
- « Masquer le minimum » : l’écart aurait donné le minimum, les cases montrent alors le score.
- Mesuré dans Chromium de 320×568 à 1280×720 : aucun défilement, cases d’au moins 59 px à 320×568, fiche « À améliorer » pleine (vingt cases) comprise.

Essayé puis écarté en maquette : le plateau du prochain niveau en tête de page (trop chargé), des étiquettes claires et des étagères de cinq à la place des cases pleines.

### Fiches : la même étiquette partout — 29/12/2026

Demande d’Antoni : vérifier que les fenêtres du jeu se ressemblent et les mettre au style actuel. Sur treize fiches, une seule avait l’étiquette claire de l’accueil, et « À améliorer » n’avait pas d’en-tête. Toutes ont maintenant la même : icône, sujet, chiffre utile, pointillés. L’accusé de livraison, le tutoriel et le rideau aussi.

- Le chiffre passe dans l’étiquette au lieu d’être répété dans la phrase.
- Les messages d’erreur, en rouge en haut de page, passaient sous la roue des réglages. Ils deviennent des fiches ; « Progression illisible » propose d’importer une sauvegarde.
- Une même erreur ne s’affiche qu’une fois par lancement : un stockage plein échoue à chaque coup.
- Tests à 320×568, 360×640 et 412×891, avec une police plus large que celle du téléphone.

### Cases centrées — 29/12/2026

Demande d’Antoni, capture à l’appui : dans « À améliorer », une case seule restait collée à gauche. Quatre cases prennent toute la largeur ; une ligne incomplète se centre, sans changer la taille des cases. Même chose pour les cinq derniers essais du Sans faute. Le calendrier ne change pas : une colonne y est un jour de la semaine. Corrigé au passage dans ces cases : « +1 coups » devient « +1 coup ».

Essayé puis écarté en maquette : des cases plus grandes quand il y en a moins de quatre.

### Bandeau du plateau en bons coupés — 29/12/2026

Demande d’Antoni : le bandeau des coups doit ressembler au reste. Étiquette claire à gauche, puis de petits bons coupés en deux. La rangée des vingt colis de la tournée a disparu à sa demande.

- « Masquer le minimum » a sa propre version. Avant, voir l’Express se barrer donnait le minimum au coup près ; maintenant rien ne change dans le bandeau pendant la partie.
- Le camion montre le temps de chaque colis livré, en plus du total.
- Le Sans faute et la solution ont le même dessin.
- Tests à 320×568, 360×640 et 412×891 avec une police plus large que celle du téléphone : ils ont montré « Standard » coupé et l’étiquette décollée du bord sur petit écran, corrigés avant publication.

### Accusé de livraison et cachets — 29/12/2026

Demande d’Antoni : une fiche de victoire et de défaite plus jolie, dans le thème. Elle reprend l’étiquette à gauche et les bons du bandeau ; les quatre tampons deviennent des cachets de la poste, dessinés en SVG.

- « Non livré », d’abord rond et en pointillés, ressemblait trop à Différé (remarque d’Antoni) : c’est un panneau stop.
- Le cachet qui tombe sur le plateau est le même que celui de la fiche.
- Au Sans faute, une défaite montre les vies restantes, puis le record quand le parcours est fini.

Essayés puis écartés en maquette : un grand bon à fond plein, une petite scène au quai ; pour les tampons, des cases pleines, un bon à icône, un timbre ; pour « Non livré », un cachet plein, barré, cassé ou un rectangle.

### Colis du jour aux cases des chapitres — 29/12/2026

Demande d’Antoni : le mois doit ressembler aux pages de chapitres, et la fiche du haut au bandeau des niveaux, version masquée comprise. Les cases partagent le même dessin et le même code ; seule la taille change.

- Avec « Masquer le minimum », ni l’écart, ni les seuils, ni le minimum n’apparaissent, libellés pour lecteur d’écran compris.
- « Le plus facile » et « le plus dur de la semaine » ont disparu de la fiche, faute de place dans le bandeau.
- Tests à 320×568, 360×640 et 412×891 ; mois de six semaines avec l’annonce du joker compris.

Essayé puis écarté en maquette : des cases sans les coups en trop.

### Barres d’onglets et boutons de la partie en bons coupés — 29/12/2026

Demande d’Antoni : toutes les barres doivent ressembler au reste, et rien ne doit être grisé pendant une partie. Les six barres d’onglets et tous les boutons de la partie ont le même dessin.

- Un bouton sans effet garde son étiquette ; seul le haut pâlit, comme un tampon Différé. Sans indice, le bouton reste touchable : la fiche dit comment en gagner.
- Les barres gagnent 4 px de haut, sauf sur un écran court (640 px ou moins), où l’accueil et le calendrier auraient défilé.
- Tests de 320×568 à 412×891 avec une police plus large que celle du téléphone.

Essayés puis écartés en maquette : une étiquette claire entière, un carnet à souches ; pour les boutons vides, des rayures, un contour en pointillés, l’étiquette retirée, l’icône barrée.

### Test du « GO » au camion — 29/12/2026

Ce test échouait au hasard : « GO » reste affiché une demi-seconde, et Playwright peut laisser passer autant entre deux regards. La page le guette maintenant à chaque image. Le contrôle est le même : plus de voile sur le plateau. Le jeu ne change pas.

### Réf à trouver et nouvelle page des médailles — 29/12/2026

Les 52 caisses clins d’œil se trouvent maintenant : un appui long ouvre une fiche avec la caisse, son univers et une phrase. Elles rapportent 36 médailles, et 34 médailles restent cachées tant qu’on n’a pas commencé à les mériter.

- Page des médailles refaite en bons coupés, avec la fiche en tête des chapitres. Les 40 médailles d’origine gardent leur nom.
- Rien ne signale une réf dans le jeu, et une caisse ordinaire ne réagit pas : c’est à l’œil de la remarquer.
- Consignes raccourcies pour tenir sur un petit écran : « Chapitre tout en Express », « 10 Express dès 20 coups ».
- Une sauvegarde d’avant reste valable : aucune réf trouvée, rien de dévoilé.

Essayés puis écartés en maquette : une étiquette à gauche par ligne, des bons carrés sur trois colonnes.
- Fiches : si une fiche s’ouvrait juste après la fermeture d’une autre, la première répondait à sa place et le bouton ne faisait rien. Vu par la CI sur « Mes réf » ; la précédente reçoit maintenant sa réponse à l’ouverture de la suivante, avec un test qui force le cas.

### Textes du jeu raccourcis — 29/12/2026

Relecture de tous les textes à la demande d’Antoni, avec un tableau avant/après validé. Règles des modes, fiches et détails des médailles disent la même chose en moins de mots, et une règle a les mêmes mots partout.

- Gardés tels quels : les messages d’erreur et les libellés pour lecteur d’écran, où chaque mot sert.
- Une ligne du tableau n’est pas appliquée : « Une caisse aussi, si un seul côté est libre » laissait croire que la caisse file au quai.
- Statistiques : « Compté à partir de cette mise à jour » ne voulait plus rien dire, remplacé.

### Caisse fragile indispensable — 29/12/2026

Mesuré : 18 des 100 niveaux se finissaient au minimum sans toucher à la caisse fragile, qui ne servait que de mur. Le générateur vérifiait seulement qu’elle allonge la solution, ce que fait aussi une caisse qu’il vaut mieux ne pas toucher.

- Choix d’Antoni : garder ces 18 plateaux et rendre fragile une autre caisse, sans laquelle le niveau est impossible. À minimum égal, celle dont un mauvais déplacement bloque le plus souvent.
- Leur minimum baisse de 1 à 4 coups. Scores laissés tels quels, à sa demande : un ancien Express peut y devenir Standard.
- Les séries du camion et le parcours Sans faute de l’onglet Fragile sont triés par minimum : 19 séries sur 20 n’ont plus les mêmes niveaux, les temps gardés datent des anciennes.
- Un test, vu échouer sur les 18, vérifie les 100 niveaux. Les deux contrôles d’avant (montée, solution allongée) ne font exception que pour ces 18.

Essayé puis écarté : remplacer ces plateaux par d’autres au même minimum.

### Espacements uniformes — 29/12/2026

Audit demandé par Antoni : 28 vues mesurées à quatre tailles. Chaque écran posait ses propres marges, d’où des écarts de 4 à 20 px entre les cartes et de 4 à 12 px sous le titre.

- Un seul écart, `--entre`, posé par le conteneur de l’écran ; les marges propres à chaque écran sont retirées.
- L’accueil ne saute plus d’un onglet à l’autre, le tableau des chapitres ne touche plus la barre du bas, dont les boutons s’alignent sur les cartes.
- Camion et Sans faute : cadre épais sur la fiche du haut, comme les autres. Statistiques : cases à trait fin, les pointillés étant réservés au verrouillé et au vide.
- Collection : cadenas en entier, seuil sur une ligne. Une icône par sens (tutoriel, À propos, réf).
- Un test mesure les écarts sur 17 vues et quatre tailles, vu échouer sur l’ancien code. Le test de l’en-tête demandait au moins 10 px sous le titre : il en demande 8, la valeur choisie.

### Habillage commun de Réglages, Statistiques et Collection — 29/12/2026

Demande d’Antoni : ces trois écrans n’avaient pas l’habillage du reste. Version A retenue sur maquettes (étiquettes et bons coupés).

- Étiquette claire à gauche des fiches de tête et des sections des Réglages, chiffres des Statistiques en bons coupés, articles de la Collection dessinés comme les cases des chapitres.
- Records : séries et plus grosse journée passent en lignes dans la fiche de tête, les chapitres parfaits sur l’étiquette.
- « Tout est assorti » devient « Assorti » et « Registre d’expédition » « Registre », pour tenir sur une ligne à 320 px.
- Un test vérifie l’habillage et l’absence de débordement à quatre tailles, avec une police large ; vu échouer sur l’ancien code. Les tests qui citaient les anciens textes ou l’ancien nombre de fiches suivent.

### Fiche de déblocage et nouveaux paliers de la collection — 29/12/2026

Demande d'Antoni : une fiche quand un article s'ouvre, pour l'équiper tout de suite ou voir la collection. L'essai de paliers comptés en colis livrés a été abandonné : ils restent en tampons Express, 100 au plus au lieu de 200. Les caisses et leur colis s'ouvrent ensemble, leur thème juste après, dans le même ordre de familles partout.

Dix articles s'ouvrent plus tard qu'avant : un joueur qui les avait les garde. Un test compare l'ancien et le nouvel ordre à chaque nombre d'Express, de 0 à 210. « Laboratoire » se coupe s'il ne tient pas dans sa case.

### Écran de victoire et geste retour — 29/12/2026

Demandes d'Antoni : un tampon plus grand sur le plateau, un bouton vers la page du chapitre, et le geste retour du téléphone vers l'accueil.

- Le tampon du plateau prend presque toute sa largeur. Il était resté petit à cause d'une règle plus précise qui écrasait sa taille.
- La barre de victoire a deux rangées : « Rejouer » et la suite en haut, le chapitre (ou le calendrier) et « Solution » en bas. La rangée du haut est posée au-dessus de la barre, pour que le plateau ne bouge pas pendant la sortie du colis.
- Le geste retour mène à l'accueil depuis toute partie, avec un avertissement dès qu'un coup est joué, et toujours au camion. Sur Android, c'est `CloseWatcher` qui le reçoit ; ailleurs, l'historique. Chaque entrée de l'historique note sa distance à l'accueil.

### Étiquettes blanches et couleurs de l'Entrepôt — 29/12/2026

Demande d'Antoni, sur maquettes : étiquettes blanc pur dans tous les thèmes ; le caramel du thème sombre de départ passe au thème clair, et le sombre prend un kraft clair.

Le caramel n'a que 1,8 de contraste sur le fond clair : il ne sert donc qu'aux aplats. Un second jeton, `--accent-trait`, garde le marron foncé pour les textes, les contours et le bord des barres ; dans les sept autres thèmes, il vaut l'accent. L'outil mesure ce jeton à la place de l'accent.

### Rush d'amélioration — 29/12/2026

Demande d'Antoni : pouvoir enchaîner les colis à améliorer, avec un plateau et un accusé à eux, en gardant le choix d'en jouer un seul.

« Lancer le rush », dans la fiche « À améliorer », joue à la suite les colis sans Express du chapitre ouvert. Tout le rush tient dans une seule entrée de l'historique : la page du chapitre reste juste derrière. Une nouvelle version attend la fin du rush pour se charger.

### Accessibilité : texte agrandi, lecteur d'écran, textes trop petits — 29/12/2026

Suites de l'audit, corrections 1, 2, 3, 5, 7 et 8. Sur quatorze vues, à 200 %, une mesure trouvait 171 textes coupés ou hors de l'écran : 59 en zoom, 112 en police doublée. Il n'en reste aucun.

Le résultat ne prend le focus qu'une fois affiché : la carte attend la sortie du colis, et rien d'invisible ne peut prendre le focus. Il n'est plus une zone d'annonce, sinon il serait lu deux fois.

Le champ `id` du manifeste, prévu par l'audit, n'est pas ajouté : il n'apporterait rien et risquerait de couper l'appli déjà installée de ses mises à jour. L'affichage sur deux colonnes sur PC est écarté par Antoni.

### Collection : seuls les nouveaux paliers comptent — 29/12/2026

Demande d'Antoni : ce qui avait été ouvert sous un ancien ordre doit suivre les nouveaux paliers. La liste des articles gardés disparaît de la sauvegarde ; une ancienne sauvegarde qui la contient reste lisible, la liste n'est plus lue.

Les scores et les tampons ne bougent pas. Rien n'est annoncé pour ce qui s'ouvre ou se referme à la mise à jour, seulement les paliers suivants.

### Les 400 niveaux reclassés en dents de scie — 29/12/2026

Demande d'Antoni, d'après les conseils trouvés en ligne pour les jeux de puzzle. Mesuré avant : les chapitres 1 à 4 finissaient sur une respiration (4, 7, 10 et 14 coups aux Tournées), aucun ne repartait plus facile, et les Tournées restaient à 18 ou 19 coups du niveau 39 au 74, hors respirations.

Mêmes plateaux, autre ordre. Les scores suivent leur plateau, la partie en cours aussi ; une copie de la progression d'avant reste sur l'appareil (`rush-parcels-avant-classement`). Des trous apparaissent dans les chapitres déjà passés : « Livrer » mène au premier.

Le compte des chapitres parfaits, lui, suit le nouvel ordre ; seules les médailles déjà gagnées sont gardées.

### Nouveau départ — 29/12/2026

Demande d'Antoni : prévenir que les niveaux ont été reclassés, et récompenser qui repart de zéro. La fiche ne conseille pas d'effacer : les scores suivent déjà leur plateau, et effacer referme la Collection.

Les médailles se déduisent des scores : celles déjà gagnées sont notées dans `acquises` avant d'effacer. Le compteur de livraisons reprend les niveaux effacés, sinon des modes se refermeraient. Les indices que rapportaient les Express effacés sont rendus (`offerts`), sauf ceux du colis du jour, dont les scores restent : les rendre aussi les comptait deux fois.

Les 50 indices prévus d'abord sont devenus 20 indices spéciaux, à la demande d'Antoni : ils laissent l'Express possible, sans rapporter d'indice normal, cinq par niveau au plus. La limite est notée par niveau et non par essai, sinon recommencer la contournerait. Un sixième indice serait un normal et ferait perdre l'Express : la question revient donc même coupée dans les réglages. À l'inverse, un spécial n'est pas gâché quand l'Express est déjà perdu : un normal sert à sa place. Le calcul exact attend le toucher (jusqu'à 0,5 s mesurée sur les plateaux durs) ; le bouton, lui, change dès que les coups atteignent le minimum.

Les tutoriels déjà vus ne reviennent plus après une remise à zéro. Un niveau 1 livré avant leur arrivée vaut pour vu.

La réponse « Garder mes scores » se note au toucher : attendre la fermeture de la fiche la perdait si la page se rechargeait entre les deux.

### Dépôt 2 — 29/12/2026

Demande d'Antoni : cent niveaux de plus par mode, comme un nouveau démarrage. Le Dépôt 2 repart du plus simple et suit la même courbe en dents de scie que le premier, avec ses respirations. Minimums mesurés : 2 à 35 coups en tournées, 3 à 28 aux palettes, 6 à 31 en caisse fragile, 3 à 40 en double livraison. Aucun plateau n'est commun aux deux dépôts, un test le vérifie.

Dans la sauvegarde, ses niveaux portent les numéros 101 à 200 : les scores du Dépôt 1 n'ont pas bougé. Le camion, le Sans faute et les médailles restent sur le Dépôt 1, pour ne pas changer des records ni des paliers déjà gagnés.

Les onglets de l'accueil n'affichent pas de compte : « 78 sur 400 » laissait croire à 400 niveaux dans un seul mode.

### Jeu fermé pour maintenance — 29/12/2026

Demande d'Antoni, en attendant la grande mise à jour : le jeu en ligne montre un rideau de quai baissé au lieu de démarrer, raccourcis et adresses directes compris. La sauvegarde est seulement lue, pour garder le thème choisi. Il rouvre seul dès qu'une version avec `MAINTENANCE = false` est publiée, ou avec « Vérifier maintenant ».

Les essais du jeu continuent de tourner derrière l'écran : le serveur d'essai l'ouvre, sauf pour l'essai de la maintenance elle-même.

### Paliers, défis et médailles des deux dépôts — 29/12/2026

Les modes et défis s'ouvrent à 3, 8, 13, 18, 23 et 28 colis, pour ne plus tomber sur le palier d'un article de la Collection ; une seule annonce par livraison. Une frise est jouée soixante fois au hasard par un test : tous les modes du Dépôt 1 s'ouvrent avant le Dépôt 2, et rien n'est annoncé deux fois. Chambre froide passe de 60 à 58 Express, 60 étant pris par le Dépôt 2.

Le Dépôt 2 s'ouvre d'un coup à 60 Tournées, et non plus mode par mode. Le camion et le Sans faute ont gagné « Dépôt 2 » et « 1 + 2 », avec leurs propres records. Les médailles passent à 136 ; les anciennes, de carrière, disparaissent.

### Grande mise à jour : tout le monde repart de zéro — 29/12/2026

Décision d'Antoni, qui remplace « garder ou repartir » : la remise à zéro est imposée, réglages exceptés, et les sauvegardes d'avant ne se reprennent plus. Le code qui faisait suivre les scores d'un plateau à l'autre n'a plus de raison d'être : retiré. Vingt indices spéciaux et une médaille en échange, puis cinq indices spéciaux par chapitre fini.

Le rush s'ouvre à 4 colis sans Express, ou au premier chapitre fini. Trouvé par les essais : dans le premier cas, sa fiche disait « Compris » au lieu de « Lancer le rush », parce qu'elle ne cherchait que dans les chapitres finis.

### Accueil en trois onglets : Quai, Missions, Bureau — 29/12/2026

Les onglets descendent dans la barre du bas et chaque page remplit l'écran. Les compteurs quittent le haut de l'accueil pour le Bureau, le bordereau regagne sa ligne d'en-tête et sa légende. « Nouveau », avec un cadenas ouvert, reste sur ce qui vient de s'ouvrir jusqu'à la première visite.

Trouvé par les essais : de 800 à 860 px de haut, l'aperçu du plateau tombait à 125 px de large au lieu de 164.

### Statistiques : le Dépôt 2 à part, et des pages pleines — 29/12/2026

Le Dépôt 2 entrait dans les totaux, mais rien ne le séparait du premier, et un nouveau joueur lisait « 0 sur 800 » avec un dépôt fermé. Chaque page gagne une seconde moitié, sans rien perdre de la première. Sur les écrans courts, elle se coupe en deux au lieu de défiler (choix d'Antoni, plutôt que de masquer les ajouts).

### Missions et Bureau : les cartes fermées ne sont plus vides — 29/12/2026

Un nouveau joueur ouvrait Missions sur trois cartes creuses. Chacune montre maintenant ce qui l'attend, puis où il en est. Un plateau estompé sous un cadenas a été essayé en maquette et écarté : le même dessin trois fois, et encore du vide.

### Écran de partie : l’entrepôt — 30/12/2026

Le bandeau disait le minimum deux fois, en tête et dans le bon Express, et le plateau flottait entre deux vides. Une piste remplace les trois bons, un talon à code-barres amène le plateau au milieu de l’écran, et un cadre rayé le ferme. Essayés en maquette et écartés : un panneau suspendu à des fils, le logo ou des scènes en couleur sous le plateau (trop chargés), des flèches au sol (redondantes avec le camion).

Trouvé par les essais : une fiche qui change la taille du plateau faisait glisser les caisses jusqu’à leur nouvelle place. Elles sont maintenant placées en part du plateau, plus en taille de case.

### Fin de partie : le colis géant — 30/12/2026

L’accusé de livraison laissait la moitié de l’écran vide et répétait le numéro, le chapitre et le record. Trois maquettes (grand bordereau, plateau tamponné, colis géant) : Antoni a choisi le colis géant, gagné comme perdu. Le minimum n’y est plus : « 2 coups de trop » le remplace. Le prochain article à ouvrir y gagne une ligne.

### Arrivée du camion : le colis géant — 30/12/2026

C’était la seule fin sans le nouvel écran : la série finie ramenait à la liste, où le même temps se lisait quatre fois et où « Repartir » passait sous la barre des petits écrans. Trois maquettes : cachet seul, cachet et temps par colis, camion chargé. Antoni a choisi la deuxième : on voit enfin où l’on a perdu du temps.

Trouvé en l’écrivant : arrondis chacun de leur côté, les cinq temps ne faisaient pas toujours le total affiché. Ils se comptent maintenant sur le total, pendant la course aussi.

### Maintenance : nouvelle phrase — 30/12/2026

Demande d'Antoni : « Le jeu sera de nouveau accessible dès qu’elle sera prête » remplace « Le jeu rouvrira tout seul… ». Le jeu reste fermé, rien d'autre ne change.

### Bilan des écrans : 55 corrections et les textes — 30/12/2026

Antoni a validé en entier le troisième bilan, fait sur les captures de tous les écrans. Trois familles de corrections : ce qui était coupé ou trompeur, ce qui était écrit deux fois, et ce qui se comprenait mal. Deux règles changent : une carte fermée ne répète plus son palier, et le bandeau du rush montre le record du niveau à la place du compte d’Express.

Les espaces insécables manquaient presque partout, ce qui laissait un « ? » seul en début de ligne sur un petit écran. Un outil les pose et un test les surveille, plutôt qu’une relecture à refaire à chaque texte.

Trouvé en route : la grille du Sans faute débordait sur un petit écran, la page de onze médailles défilait en fenêtre PC, et « Passer » est devenu un instant noir sur noir en thème sombre. Chacun a maintenant son test.

### Écran couché et décompte du camion — 30/12/2026

Demandes d’Antoni. « Redresse ton téléphone » était un simple texte sur fond uni : c’est maintenant une fiche du jeu sur le rideau, comme la maintenance. L’idée de départ était de supprimer cet écran et de bloquer le jeu en portrait ; un site ne le peut ni sur iPhone ni dans un onglet, donc l’écran reste pour ces deux cas.

Au camion, le chrono courait derrière ce message. Il s’arrête, et un décompte le relance où il en était. Pour que coucher son téléphone ne donne pas du temps gratuit devant les caisses, le plateau est caché pendant le décompte, au départ d’une série aussi.

Le geste retour ne fait rien sous le rideau. Sur Android, un guetteur l’avale ; sur iPhone, qui ne prévient pas, une entrée de plus dans l’historique encaisse le recul, puis disparaît une fois le téléphone redressé.

### Colis raté au camion — 30/12/2026

Demande d’Antoni : au camion, bloquer un colis avec la caisse fragile ne laissait que « Annuler ». Le colis est maintenant raté, avec 30 secondes de pénalité, et la course continue. Il a choisi la grande croix rouge, « Continuer » avant le décompte, le cachet « Incomplet » dans le style de la défaite, et les cinq petits colis dans la liste.

Au Dépôt 1, 59 colis fragiles sur 100 se bloquent en un coup et 25 autres en deux : avec 30 secondes, se bloquer exprès pouvait donc rapporter. Sa règle ferme la porte : une série avec un raté se voit dans la liste, mais ne compte nulle part. Son temps est rangé à part, pour qu’aucun compte existant ne puisse le prendre.

Chercher une sortie sur un plateau bloqué a pris jusqu’à 352 ms sur la machine d’essai. Le calcul attend donc que la caisse ait fini de glisser, et le chrono s’arrête à l’instant du coup. Annuler pendant ce délai ne rattrape rien.

Trouvé en route : la pastille « 1× » de la caisse fragile dépassait du cache pendant le décompte et montrait où elle était. Elle est cachée jusqu’au « GO ». Et en texte agrandi à 200 %, la fiche écrasait le plateau : pendant l’arrêt, il garde sa largeur et l’écran défile.

### Camion en pause — 30/12/2026

Demande d’Antoni : le chrono ne doit pas courir quand on ne peut pas jouer. Mesuré avant : trois secondes sur une fiche, dans les réglages, à l’accueil ou l’appli en arrière-plan coûtaient trois secondes. Une fiche ou une appli quittée met maintenant la série en pause, plateau caché, et un décompte la relance. Partir du plateau l’annule, après la même question partout ; avant, seul le geste retour prévenait.

Revenir à l’adresse d’une série annulée remplace la page par la liste au lieu de l’ajouter : le geste retour aurait tourné en rond entre les deux.

« En pause » porte les deux traits, en bon coupé, sur le plateau comme téléphone couché : le chronomètre dessiné disait « temps », pas « arrêté » (choisi par Antoni parmi quatre dessins).

« Recommencer » au premier colis relance la série, chrono à zéro (idée d’Antoni) : il gardait le temps du premier essai, alors qu’abandonner puis repartir l’effaçait déjà. Aux colis suivants, le temps est gardé.

### Rideau à lames — 30/12/2026

Demande d’Antoni : un rideau plus joli, dans le style du jeu, partout où il apparaît. Il a choisi les lames parmi quatre dessins, le logo sur plaque blanche plutôt que le camion, pas de bruit, et trois endroits de plus : lancement, Dépôt 2, départ du camion.

Le premier essai d’animation montait d’un bloc. Il voulait voir les lames rentrer l’une dans l’autre : pendant le mouvement, ce sont donc de vrais éléments, qui portent chacun une tranche du logo. Au repos, une seule feuille de style dessine tout, et une minuterie décide de la suite : un écran en veille ne bloque pas la partie.

Au lancement, il venait d’abord une fois par jour, 4,5 s. Antoni le veut à chaque démarrage : il est passé à 2,5 s, pour ne pas faire attendre. La marque vit le temps de la session, sinon une page rechargée par une mise à jour l’aurait montré deux fois.

Coupé dans les réglages, le rideau de chapitre laissait passer le bilan sans rien dire. Le bilan se pose maintenant sur l’écran flouté.

Le soixantième niveau finit un chapitre et ouvre le Dépôt 2 : l’essai a montré le rideau du dépôt tomber sur le tampon, avant celui du chapitre. Un seul rideau porte les deux fiches.

### Fiches d’annonce en texte agrandi — 30/12/2026

À 200 %, l’image d’une fiche d’annonce restait à côté du texte et poussait celui-ci hors de l’écran : nouveau thème, mais aussi nouveau mode. L’image passe au-dessus. L’essai des écrans agrandis n’ouvrait aucune de ces fiches ; un autre les couvre.

### Menu « Animations » — 30/12/2026

Demande d’Antoni : une section à part dans les réglages, trois vitesses (lente, normale, rapide), et un interrupteur par animation à la place de « Coupées ». La vitesse quitte « Affichage », les rideaux quittent « Confort » et leur fiche.

Une huitième section ne tenait plus sur les écrans moyens : les sections fermées s’y rangent deux par deux, comme déjà sur les petits. Les interrupteurs font de même.

À vitesse lente, la sortie du colis aurait duré plus longtemps que l’attente du suivant au camion : elle y garde son temps. Ailleurs, le rideau et les fiches attendent autant que l’animation.

### Réglages en accordéon — 31/12/2026

Demande d’Antoni : une ligne par section, comme avant, quitte à ce que l’écran déborde. Les rangements en deux colonnes ajoutés pour tout faire tenir sont retirés, et les explications cachées sur les écrans courts reviennent. C’est la seule exception à « sans défilement ».

### Primes du colis du jour — 31/12/2026

Demande d’Antoni : les jokers ne se voyaient pas et ne récompensaient pas assez. Ils deviennent des primes, affichées sous le calendrier, et le gain s’ouvre dans un colis à part, pour ne pas passer inaperçu sur l’écran de victoire. Pour que cela ne se « farme » pas, les anciens jours ne se rejouent plus et chaque jour n’a que quatre essais. Le colis du jour s’ouvre au deuxième colis livré, avec deux indices spéciaux. La courbe de la semaine est refaite, dimanche calme.

En mode test, les essais sont sans limite, à sa demande, pour pouvoir tout vérifier.

### Mode gaucher : le haut aussi — 31/12/2026

Antoni a demandé que les boutons du haut s’inversent comme ceux du bas. Le réglage « Barre pour gaucher » devient « Mode gaucher ».

### « Continuer » sur la fiche des articles, et l’enchaînement repris — 31/12/2026

Antoni ne pouvait fermer la fiche qu’en touchant à côté : elle a maintenant « Continuer ». Et une fiche de victoire arrêtait « Enchaîner seul » pour de bon ; il reprend à sa fermeture.

### Un indice tous les cinq Express d’un chapitre — 31/12/2026

Un indice par Express en donnait beaucoup trop : on en gagne désormais un tous les cinq Express d’un même chapitre, avec une jauge sur l’écran de victoire. Antoni sait que le stock affiché baisse.

### Les chapitres fermés se voient — 31/12/2026

On pouvait ouvrir un chapitre dont tous les colis portaient un cadenas. Son bouton est désormais fermé, et le toucher dit quoi finir d’abord.

### Des bandeaux de couleur, des erreurs rayées — 31/12/2026

Le haut des fiches, blanc et en petites majuscules, faisait triste. Il prend la couleur du thème. Les erreurs sont en rouge avec un contour de chantier, pour ne pas les confondre.

### Des médailles qui se fêtent — 31/12/2026

La fiche d’une médaille gagnée était triste. Elle a sa rosette, tombe comme un coup de tampon, et montre la suivante à viser. Elle se coupe dans les réglages, et le jeu le dit une fois.

### Statistiques « Jour » et « Détails » — 31/12/2026

Deux pages de plus. « Jour » : primes reçues, mois complets, série, jours sauvés, essais du colis du jour. « Détails » : semaine contre semaine, bête noire à rejouer, jour préféré, distance des caisses, camion et rush. « Par mode » s’appelle « Modes » : à six onglets le nom ne tenait plus. Cases, essais par niveau, colis ratés et rushs ne se comptaient pas avant : ils partent de zéro.

### Nouveaux réglages — 31/12/2026

Sons de fête, durée des vibrations, durée de l’appui long, annonces discrètes, écran d’ouverture, rappel de sauvegarde, réglages d’origine. La « force des vibrations » demandée d’abord n’existe pas pour un jeu web : seule la durée se règle.

### « Quoi de neuf » complet — 31/12/2026

La fiche de la grande mise à jour dit maintenant tout ce qui est nouveau, en trois pages, avec « Suite » et « Retour ».

### Atelier de test — 31/12/2026

Demande d’Antoni : tout tester depuis un menu, sans jouer. En mode test, les réglages ouvrent « Atelier de test » : six onglets en bas (Anim., Annonces, Fiches, Écrans, Jour, Jeu). Les quatre premiers montrent ou jouent tout seuls ; « Jour » et « Jeu » fabriquent une partie à la veille d’un événement, à terminer soi-même. La sauvegarde entière est copiée avant, et rendue par la pastille « ESSAI », par « Revenir à ma partie » ou en rouvrant l’atelier. Les fiches « Tout effacer » et « Quitter le test » n’y agissent pas. Les fiches d’indice s’y montrent comme à un joueur, le mode test les rendant sinon illimitées.

### Intercalaires de dépôt — 31/12/2026

Signalé par Antoni sur captures : sous les onglets, les coins de la fiche faisaient des encoches, et à l’accueil le trait sous les onglets n’avait pas la couleur du haut de la fiche. Après plusieurs maquettes, il a choisi : sur les quatre écrans à onglets, ceux-ci partent un peu après le pointillé de la souche et s’arrêtent un peu avant le bord droit ; les fermés sortent de derrière la fiche, sans trait ni ombre ; l’ouvert se soude à son cadre (jonction droite), que la fiche de l’accueil prend aussi quand les onglets sont là. La fiche garde ses coins arrondis. À 200 %, « D1 », « D2 » et « D1 + D2 » côte à côte, au lieu d’onglets empilés ; le lecteur d’écran lit toujours le nom entier, et le cadenas ne s’y affiche pas (les pointillés disent « fermé »). Partis après la souche, les onglets du camion, du Sans faute et des médailles manquaient de place (noms coupés avec la police large de la suite d’essais) : le cadenas passe sous le nom, en lettres un peu plus petites. Corrigé au passage, défaut antérieur à ce lot : sur un écran court à 200 %, l’étiquette de ces trois fiches restait étroite au lieu d’une bande. L’essai de la ligne brune au pied des onglets est retiré avec la ligne elle-même.

### Sortir d’une partie, boutons sur deux lignes — 31/12/2026

Demande d’Antoni : on ne comprenait pas qu’on pouvait quitter un niveau sans le finir, et un parcours du Sans faute gardé des jours permettait de tricher. Chaque plateau a maintenant « Quitter » (partie gardée) ou « Abandonner » (camion, Sans faute), et le camion un bouton « Pause » sans limite. Le Sans faute se termine dès qu’on le quitte ou qu’on ferme l’appli.

Quatre boutons : deux lignes de deux. Mesuré pendant le codage : sous 640 px de haut et sous la consigne du tutoriel, deux lignes faisaient passer les cases sous 48 px, d’où une ligne de quatre et le mot « Refaire ». À 360 × 780, la seconde ligne est prise sur le code-barres, sinon les cases tombaient à 45 px.

Repéré, pas corrigé : à 320 × 568 sous la consigne du tutoriel, les cases font 37 px, comme avant ce lot.

### Barres de fin — 31/12/2026

Demande d’Antoni, sur maquettes : les fins de partie suivent la même règle que les boutons en partie (trois au plus par ligne, à partir de quatre deux par ligne), avec la surprise du colis du jour seule sur sa ligne, plus haute, pour que le colis qui saute reste dedans. Au camion, « Série précédente » et « Série suivante » en haut, « Recommencer » ou « Réessayer » et « Les séries » en bas, à la place de « Repartir » ; ce qui n’est pas disponible pâlit. Au Sans faute, « Réessayer » ou « Recommencer » et « Les séries », sans précédente ni suivante, et l’écran « Série passée » disparaît.

### Sans faute en vingt cases — 31/12/2026

Antoni trouvait cet écran trop différent des autres, alors que le camion leur ressemblait : sur maquette, il prend la forme du camion. Les cent petites cases deviennent vingt cases de cinq colis, celles des chapitres ; les vies passent sur la fiche du départ ; les records des autres modes et le bouton « Continuer », devenu inutile depuis que quitter termine le parcours, disparaissent. Les cinq derniers essais, absents de la maquette, sont gardés en petit sur la fiche du départ.

### Paliers du camion et du Sans faute, nouveaux seuils — 31/12/2026

Antoni trouvait que le camion s’ouvrait trop tôt et donnait tout d’un coup. Sur frise puis sur maquette : les deux missions gardent leur seuil d’ouverture mais grandissent avec les chapitres finis du mode, quatre séries (vingt colis) à la fois. Les seuils changent : Fragile 13, Double 18, Camion 23, Sans faute 28. La règle « tout ouvert avec le mode » est remplacée.

### Dépôts en intercalaires sur les pages de chapitres — 31/12/2026

Les pages de chapitres étaient les seules à choisir le dépôt dans la barre du bas. Antoni les veut comme le camion et le Sans faute : un intercalaire par dépôt sur la fiche du chapitre, et la barre ne garde que les cinq chapitres. Le compte « 37 / 100 » par dépôt disparaît avec l’ancien bouton, comme sur la maquette.

### « Quoi de neuf » et atelier à jour — 31/12/2026

La grande mise à jour annonçait tout sauf les ajouts du jour : « Quitter » et « Pause » y prennent la ligne du mode gaucher, qui rejoint le titre de celle des réglages (sur un petit écran seuls les titres se lisent), et la ligne des paliers dit que les missions grandissent par chapitre. L’atelier de test montre les nouvelles fiches (séries fermées, abandon du Sans faute) et le rideau du palier.

### Règles communes mises à jour — 31/12/2026

Bloc commun de `CLAUDE.md` aligné sur `regles-communes` (BLOC.md, commit 8e29dc6), par la propagation automatique.

### Règles communes mises à jour — 31/12/2026

Bloc commun de `CLAUDE.md` aligné sur `regles-communes` (BLOC.md, commit 6b69281), par la propagation automatique.

### Règles communes mises à jour — 31/12/2026

Bloc commun de `CLAUDE.md` aligné sur `regles-communes` (BLOC.md, commit f2010d7), par la propagation automatique.

### Règles communes mises à jour — 31/12/2026

Bloc commun de `CLAUDE.md` aligné sur `regles-communes` (BLOC.md, commit 38eb022), par la propagation automatique.

### Règles communes mises à jour — 31/12/2026

Bloc commun de `CLAUDE.md` aligné sur `regles-communes` (BLOC.md, commit a8da7ca), par la propagation automatique.

### Accueil large sur PC abandonné — 31/12/2026

Repoussé le 29/12/2026, abandonné par Antoni : la ligne quitte le reste à faire.

### Essais des tâches dans Notion — 31/12/2026

Les essais des lots du jour (intercalaires, sortie et boutons, Sans faute, paliers) sont en cases à cocher dans leur tâche Notion : ils quittent le reste à faire pour ne pas être en double.

### Règles communes mises à jour — 31/12/2026

Bloc commun de `CLAUDE.md` aligné sur `regles-communes` (BLOC.md, commit aa58eae), par la propagation automatique.

### Règles communes mises à jour — 31/12/2026

Bloc commun de `CLAUDE.md` aligné sur `regles-communes` (BLOC.md, commit 53cb549), par la propagation automatique.

### Outils de test : finir un niveau, indices illimités — 31/12/2026

Tâche Notion d’Antoni. En mode test (page d’essai et site), chaque plateau a « Test : finir le niveau », sur sa ligne en bas : Express, Standard, Différé ou Non livré, Express ou Raté au Sans faute, sans fiche au camion qui n’a pas de tampon (une fiche y arrêterait aussi le chrono). Les coups ajoutés sont de vrais coups, pour que la partie enregistrée reste relisible. Les indices spéciaux sont illimités comme les normaux, sauf au colis du jour qui n’en a jamais ; ils passent d’abord, comme chez un joueur : un indice normal ne sort qu’une fois l’Express perdu. « Voir le rideau » quitte Réglages › À propos : l’atelier le rejoue déjà. Sur 384 × 824, le plateau ne rétrécit pas ; sur 320 × 568, ses cases passent de 51 à 45 px, en mode test seulement (mesuré).

### Paliers avant le premier chapitre — 31/12/2026

Tâche Notion d’Antoni, après la frise de tous les déblocages. Palettes et « Au hasard » à 4 colis livrés (8 avant), Fragile à 8 (13), Double à 12 (18), camion à 16 (23), Sans faute à 19 (28) ; le colis du jour reste à 2. Avant, un joueur qui finissait le chapitre 1 avant le camion le trouvait avec 8 séries d’un coup, et le premier palier ne se voyait pas. Au passage, trois lignes de `CLAUDE.md` annonçaient encore 10, 20 et 25 colis.

### Indices découverts l’un après l’autre — 31/12/2026

Tâche Notion « Paliers », seconde partie. Les indices normaux étaient là dès le niveau 1, sans un mot, et les spéciaux arrivaient à 2 colis, avec le colis du jour. Désormais le bouton « Indice » est au cadenas jusqu’au colis du jour, qui en donne 5 (les 3 de départ et 2 à la place des spéciaux offerts) avec une fiche. Les spéciaux se découvrent à la première prime qui en donne ou au premier chapitre fini. Avant, pas de rattrapage d’un jour raté (refus d’Antoni de le payer d’un indice normal), et le compteur des primes ne montre pas de diamant à zéro. Les 20 spéciaux du « Nouveau départ » ne changent pas.

### Mode gaucher complet — 31/12/2026

Tâche Notion d’Antoni. Le mode gaucher n’inversait que le haut et les gestes de la partie. Il inverse maintenant aussi les boutons des cartes et des fiches, les barres d’onglets (et le sens du glissement), le plateau et ses aperçus (le colis sort à gauche) et la piste du bandeau ; l’indice, les flèches du clavier et la colonne lue suivent. Plateau retourné par la feuille de style, mots retournés une seconde fois ; le doigt et le clavier sont les seuls gestes corrigés dans le code. Recherche faite le même jour : aucune norme trouvée pour un mode gaucher, et rien qui conseille de retourner le plateau ; Antoni l’a voulu.

### Flèche retour et fiche de sortie — 31/12/2026

Tâche Notion d’Antoni. La flèche n’existait qu’en partie, et quitter un plateau n’avait pas le même effet selon le bouton : le geste retour allait à l’accueil, la flèche à la liste, et sans coup joué rien n’était demandé. La flèche est maintenant sur tous les écrans sauf l’accueil. La flèche, « Quitter » et le geste retour ouvrent la même fiche « Accueil / liste / Reprendre ». La maison ne s’affiche que si elle mène ailleurs que la flèche. Les règles « Geste retour », « Sortir d’une partie » et « Maison » de `CLAUDE.md` sont remplacées. La roue des réglages disparaît pendant une série du camion ou un parcours Sans faute, et « Reprendre » dans la fiche du camion lève aussi la pause.

### Bouton indice à deux cartes — 31/12/2026

Tâche Notion d’Antoni. Le bouton dépensait les indices spéciaux d’abord, sans laisser le choix. Il montre maintenant les deux stocks sous le mot « Indice » et ouvre « Quel indice ? » : deux cartes, chacune avec son effet, celle qui ne peut pas servir disant pourquoi. Tant que les spéciaux sont inconnus, rien ne change. Le réglage « Confirmer l’indice » devient « Pop-up d’indice » ; le couper prévient et propose de le garder. L’atelier montre les états de la fiche ; deux de ses boutons sont dans « Écrans », l’onglet « Fiches » étant plein sur PC comme sur petit téléphone.

### Indice « Auto » — 31/12/2026

Demande d’Antoni : pouvoir choisir un indice qui bouge la caisse tout seul. Nouveau réglage « L’indice », « Manuel » ou « Auto ». En « Auto », les pointillés restent une seconde puis le coup se joue. J’avais proposé plutôt de toucher les pointillés pour jouer le coup ; Antoni a préféré le réglage.

### Bons des primes à toucher — 31/12/2026

Demande d’Antoni : chaque bon des primes ouvre une fiche, mystère tant qu’il n’est pas découvert, avancée ensuite. Il a aussi voulu les bons visibles à toutes les hauteurs : le bandeau sur une ligne disparaît.

### Barre sur les pointillés — 31/12/2026

Demande d’Antoni : la barre d’avancée des bons des primes et le compte à rebours d’« Enchaîner seul » passent sur les pointillés.

### Le bon des 2 jours — 01/01/2027

Antoni ne comprenait pas la ligne « 1 indice tous les 2 jours » et ses deux cases : c’est devenu un bon comme les quatre autres, qui ouvre une fiche : sur toute la largeur sous les quatre quand l’écran est haut, en tête de rangée sinon.

### Les gains dans le calendrier — 01/01/2027

Le jour qui débloque des indices le montre dans sa case, à la place du nom du tampon. Les gains pas encore ouverts restent cachés. Les paliers du mois ne gardent que le mois dans la sauvegarde : leur jour est recalculé.

### La fiche d’un jour livré — 01/01/2027

Toucher un jour livré du calendrier montre son plateau, le score, le minimum, les gains et la solution. Le plateau est celui du départ : la sauvegarde ne garde que le meilleur score.

### « Jouer » dans le ticket du jour — 01/01/2027

La barre du bas du colis du jour ne portait qu’un bouton : il passe au pied du talon de la date (variante choisie par Antoni : date en haut, bouton en bas). La hauteur rendue fait tenir le bon des 2 jours sur toute la largeur dès 740 px de haut (mesuré ; il en fallait 860). Sous 661 px, le ticket s’efface comme avant et le bouton reste en bas.

### Le colis du jour sur ses étagères — 01/01/2027

Premier lot de la refonte validée sur maquettes : le mois en colis posés sur leurs rayons, raté et manqué différenciés, pastilles jaunes et bleues, légende comptée. Les coups en trop quittent le calendrier. Reste : série, record et primes sous le mois, puis Missions, chapitres, « À améliorer », Sans faute, camion et leurs résumés.

### Série, record et mois en billet — 01/01/2027

Sous le mois du colis du jour, les trois chiffres tiennent sur un billet à pointillés avec son code-barres (variante S3 choisie par Antoni), en jours abrégés (« j »).

### Les primes sur une seule ligne — 01/01/2027

Le bon des 2 jours ne passe plus sous les autres sur écran haut : les cinq tiennent sur une ligne (demande d’Antoni après essai).

### Jour payé en colis bleu, deux indices le même jour — 01/01/2027

Un jour payé est un colis bleu au tampon diamant, compté dans la légende ; le mot « payé » quitte la case. Deux pastilles le même jour se chevauchent ; sous 384 px de large, une seule pastille moitié jaune moitié bleue.

### Mois en étiquette, indice coloré dans le résumé — 01/01/2027

Le titre du mois est une étiquette au centre, entre les flèches. Dans le résumé d’un jour, le chiffre de l’indice gagné ne chevauche plus son icône, qui reprend sa couleur : la pastille du calendrier s’appliquait à tout le jeu.

### « Tout effacer » repart du jour même — 01/01/2027

Le calendrier gardait le premier mois joué après un effacement : on pouvait revoir des mois vides. Il repart maintenant du jour de l’effacement.

### Jour raté ou payé, carton barré, fiche du « ? » — 01/01/2027

Le carton barré remplace le panneau stop. Les jours ratés et payés ouvrent un résumé au plateau emballé. Le ticket d'un jour raté se lit pareil avec ou sans minimum masqué. Le « ? » ouvre une fiche du jeu, en deux versions selon les indices spéciaux.

### Colis du jour en carton kraft — 01/01/2027

Dans les huit thèmes, les colis livrés du calendrier sont des cartons kraft ; le thème se lit sur le ruban et les traits.
Le jour manqué a lui aussi son étiquette.

### Missions : le mois en colis — 01/01/2027

Le mois de l'onglet Missions reprend les colis et étiquettes du calendrier, avec leur légende ; il distingue désormais raté et manqué.

### Missions : mois précédents, étiquettes droites — 01/01/2027

Deux flèches feuillettent les mois depuis le premier jour de jeu ; les étiquettes du mois ne sont plus inclinées.

### Missions : camion et Sans faute en colis — 01/01/2027

Chaque mode est un colis kraft, deux par rangée ; le compte remplace la jauge.

### Colis du jour : résumé du jour manqué — 01/01/2027

Toucher un jour manqué ouvre la même fiche qu’un jour raté.

### Missions : camion et Sans faute fermés en colis scellés — 01/01/2027

Fermées, les deux cartes montrent leurs quatre modes en colis ternis ; leurs règles restent sous « Voir ».

### Colis du jour : fiches emballées, un appui pour voir — 01/01/2027

Chaque fiche d’une date arrive avec son plateau emballé ; un appui le montre.

### Missions : un colis, un onglet — 01/01/2027

Toucher un colis du camion ou du Sans faute ouvre directement son mode ; les boutons « Choisir » et « Voir » sont retirés.

Retouche d'Antoni dans la foulée : la jauge d'une carte fermée monte sous le titre, et les colis des deux cartes restent alignés dans tous les états (fermées, une ouverte, deux ouvertes). L'éclair Express des fiches emballées est foncé en sombre.

### Bureau en colis — 01/01/2027

Demandé par Antoni d'après sa capture : Collection et Médailles dans le style de Missions. Disposition choisie : Thèmes en large, pour que les colis restent alignés dans tous les états. Retirés à sa demande : jauges, bon du prochain article, dernière médaille et « Voir ».

### Chapitres en colis — 01/01/2027

Demandé par Antoni, sur le modèle du colis du jour, après maquettes : ticket à trois seuils en couleurs, bande avec « Mode Rush » et « ? », vingt colis sur étagères avec légende, primes de chapitre à découvrir comme celles du mois, fiche d’un colis livré. Le « ? » arrive aussi au camion et au Sans faute, et celui du colis du jour rejoint sa bande. Des essais qui décrivaient l’ancienne page ont été réécrits : cases carrées remplacées par « au moins 48 px, rien de coupé », « Livrer » désormais au talon, à gauche pour tout le monde.

### Ticket « Minimum masqué » — 02/01/2027

Le cadenas « Minimum masqué » des chapitres arrive à l’accueil (le bordereau ne disait plus rien) et au colis du jour, où « Ton record : à jouer » le remplaçait mal. Le record revient une fois le colis joué.

### Solution réservée aux Express — 02/01/2027

La solution donnait le minimum et les coups à qui n’avait pas l’Express : Antoni l’a fermée partout, avec un cadenas à la place. Au dernier coup, une fiche propose de la revoir ou de quitter.

### Fond en noir et blanc — 02/01/2027

Antoni voulait un fond flouté derrière les fiches, puis, maquettes à l’appui, a choisi le noir et blanc sans flou, voile foncé.

### Couleurs des tampons — 02/01/2027

Les couleurs des bons des chapitres gagnent le colis du jour, la piste de la partie (motifs gardés) et le haut des fiches d’un colis.

### Règles communes mises à jour — 01/01/2027

Bloc commun de `CLAUDE.md` aligné sur `regles-communes` (BLOC.md, commit 34a7f45), par la propagation automatique.

### Barres et cachets aux couleurs des tampons — 02/01/2027

Les barres de l’accueil, leur légende et les cachets de fin prennent les couleurs des bons des chapitres ; les rayures disparaissent de l’accueil (les statistiques les gardent).

### Indices du record et pastilles en couleur — 02/01/2027

Les fiches disent les indices de l’essai du record ; l’indice normal est jaune et le spécial bleu partout où leur compte se lit en jeu.

### Étiquettes et légendes aux couleurs des tampons — 02/01/2027

Sur les étagères, le calendrier et leurs légendes, le tampon se lit à la couleur de son icône.

### Express en orange partout — 02/01/2027

Express a la même couleur dans les huit thèmes ; les statistiques reprennent le bleu et le brun, Standard gardant ses rayures.

### Couleurs des indices et des tampons partout — 02/01/2027

L’écran de victoire, les statistiques et les fiches avaient été oubliés : la couleur est désormais posée par une règle commune à toutes les icônes.

### Fiche du rush en petits colis — 02/01/2027

Fiche « À améliorer » refaite sur maquette validée : bons des tampons en tête, colis serrés comme le calendrier, gestes en bons coupés en bas. La phrase d’explication disparaît. Première partie de la tâche « rush sur toutes les tournées ».

### Rush sur toutes les tournées — 02/01/2027

Choix « tournée ouverte » ou « Toutes » sur la fiche du rush, filtre en touchant un bon, options (faciles d’abord, 5 au hasard). Le bouton du rush reste celui du chapitre : sans colis à reprendre dans le chapitre ouvert, « Toutes » n’est pas proposé.
