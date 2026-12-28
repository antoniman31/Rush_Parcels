# Rush_Parcels — règles du projet

## Règles communes (le même bloc dans tous les dépôts d'Antoni, existants et futurs : le modifier ici, c'est le modifier partout)

Décidées par Antoni le 16/11/2026, mises à jour le 27/12/2026. Les règles propres à ce dépôt suivent ce bloc ; en cas de conflit, ce bloc l'emporte.

- **Avec Antoni** : français, tutoiement, réponses courtes, franches, sans flatterie. Il est seul utilisateur (Galaxy S26 Ultra, PC Windows).
- **Proposer d'abord** : présenter un plan détaillé (étapes, fichiers touchés, approche) et ses propres suggestions d'amélioration, attendre un « ok » explicite avant de toucher quoi que ce soit, ne jamais régénérer un fichier de son propre chef. « Pose des questions » veut dire `AskUserQuestion`, avec des choix concrets et un recommandé. Pour une nouvelle fonctionnalité ou une modification de fonctionnalité ou de design : proposer sans coder, poser des questions si besoin et proposer des visuels (image, ou maquette HTML simple sans canvas). Jamais d'ASCII, nulle part : ni maquette ni schéma dessiné avec des caractères, dans les réponses comme dans les fichiers. Pour un audit : lister d'abord les écarts par ordre d'impact, sans toucher à la logique métier, puis proposer les modifications avec extraits de code, et attendre l'accord d'Antoni avant d'appliquer.
- **Fusion** : PR en brouillon, fusion par squash **seulement sur le « go » d'Antoni**, CI verte. Jamais de fusion de sa propre initiative, même verte.
- **Une PR, un sujet** : une PR ne traite qu'un sujet ; une correction annexe repérée en route est signalée, pas glissée dedans.
- **Branche** : celle que la session impose. Aucun nom de branche n'est écrit dans ce dépôt : l'environnement le change à chaque session.
- **Identité de commit** : `AntoniMan31 <268696974+antoniman31@users.noreply.github.com>`. Jamais l'adresse personnelle d'Antoni : GitHub refuse le push qui l'expose.
- **Noms de modèle** : autorisés (ligne de co-auteur des commits comprise).
- **Secrets** : jamais de clé, de jeton ni de mot de passe dans le dépôt ou la conversation ; ils se saisissent dans l'application ou dans les secrets GitHub/Cloudflare. Jamais d'export de données personnelles ni de `.env` commité.
- **Rien de payant, rien qui piste** : aucun service payant sans l'accord d'Antoni ; ni traqueur, ni statistiques d'usage, ni script ou police chargés depuis un serveur tiers à l'exécution (les appels aux API dont l'appli a besoin restent permis).
- **Tests** : le lint et les tests du dépôt passent avant chaque commit. Un test ne compte qu'après l'avoir **vu échouer** sur le code d'avant. Jamais affaiblir un contrôle pour obtenir du vert (test sauté, seuil baissé, exception sans raison écrite).
- **CI, trois niveaux** : *rapide* (lint, tests unitaires, données) à chaque PR ; *lourd* (navigateur, e2e, Windows, compilation Android) seulement si la PR touche autre chose que des `.md`, sinon le job est marqué « sauté », jamais retiré ; *appareil réel* : une PR qui touche l'interface finit par une courte liste « à vérifier sur le S26 ou le PC ». Sur `main`, tout tourne toujours. Une seule CI par PR. Un test qui échoue au hasard a droit à une relance, puis on en cherche la cause.
- **Interface** : de vrais boutons (jamais un `div` cliquable) ; zones tactiles, contraste et focus selon les seuils de « Design », vérifiés par l'outil du dépôt. Chaque site ou appli qui a une interface affiche, dans Réglages › À propos, « Fait par AntoniMan31/Claude Code » suivi de la version déployée (commit court et date du build, heure de Paris), même texte dans toutes les langues ; le test du dépôt vérifie le texte et une version non vide. La mention est précédée du logo AM.31, teinté à l'accent de l'appli, en bouton d'au moins 48 px ; un double clic alterne entre la couleur de l'appli et le bleu d'origine ; aucune requête réseau, aucun lien. Un projet sans interface n'a ni logo ni mention.
- **Design** : chaque projet garde son identité visuelle mais partage le même socle : couleurs, tailles et espacements par jetons, jamais en dur ; au moins deux thèmes, clair et sombre, qui suivent le réglage du système et se changent dans l'appli ; contraste du texte d'au moins 4,5:1 (AA), mesuré par l'outil du dépôt ; dans une appli utilisée au doigt, **zones tactiles d'au moins 48 px** (48 dp sous Android) ; focus toujours visible ; animations coupées quand le système demande de les réduire ; icônes Material Symbols de Google (variante arrondie), embarquées dans l'appli, sans police ni requête réseau (sous Android, les Material Icons de Compose ; sous Windows, les Segoe Fluent Icons du système), jamais d'emoji comme icône, le texte (flèches typographiques, journaux, messages Discord) n'étant pas concerné ; un message d'erreur dit ce qui s'est passé et comment corriger, en une phrase. Une appli hors navigateur (Android, bureau) l'applique avec les moyens de sa plateforme.
- **Standards UI/UX** : une appli suit les standards officiels (m3.material.io, developer.android.com/design, web.dev/progressive-web-apps). Un audit vérifie en priorité : hiérarchie visuelle et typographie, composants adaptatifs à la largeur, contrastes et zones tactiles (seuils de « Design »), texte agrandi (taille système et zoom 200 % sans perte), libellés pour lecteurs d'écran (ARIA, `contentDescription`), bord à bord et zones sûres, mode autonome d'une PWA.
- **Standards UI/UX (Windows)** : une appli Windows suit les directives Fluent (learn.microsoft.com/windows/apps/design), icônes comprises (voir « Design ») ; l'audit vérifie hiérarchie et typographie, espacements et coins arrondis cohérents, matériaux (Mica, Acrylique) seulement avec repli opaque, modes clair et sombre, redimensionnement de la fenêtre, mise à l'échelle DPI de 100 à 200 %, navigation au clavier.
- **Robustesse** : une écriture qui peut échouer (stockage, réseau) se voit à l'écran ; toute donnée venue d'un fichier, du stockage ou du réseau est une entrée non fiable. Exporter les données avant toute opération destructive.
- **Heure de Paris** : toute date ou heure affichée, écrite ou calculée l'est en heure de Paris (`Europe/Paris`) ; les changements d'heure sont testés.
- **Versions et API** : vérifier dans la doc officielle les versions à jour avant d'utiliser une librairie ou une API ; jamais de code déprécié sans le signaler.
- **Dépendances** : toute nouvelle librairie ou nouveau service se demande d'abord ; la bibliothèque standard et ce qui est déjà installé passent en premier.
- **Contradiction** : si une demande contredit une règle de ce fichier, le signaler avant d'appliquer.
- **Règles à jour** : avant chaque nouvelle tâche, `git fetch origin`, puis relire le bloc « Règles communes » de `CLAUDE.md` sur la branche par défaut (`git show origin/<branche par défaut>:CLAUDE.md`) ; s'il a changé, appliquer la nouvelle version et le dire en une phrase.
- **Écrit** : commentaires en français qui disent **pourquoi** ; aucun chiffre écrit sans l'avoir mesuré ; ne jamais écrire « ça marche » pour ce qui n'a pas tourné sur l'appareil réel.
- **Suivi, trois fichiers à la racine** : `README.md` dit l'**état actuel** ; `JOURNAL.md` garde l'**histoire** (chaque lot s'y ajoute en fin de fichier, sous `### Titre — jj/mm/aaaa`) ; `RESTE-A-FAIRE.md` dit **ce qui reste**, mis à jour à chaque lot. Un fichier de suivi retiré part en entier dans `JOURNAL.md`, sous « Ancien X.md ».

## Règles propres à ce dépôt

PWA de casse-tête à blocs coulissants, thème entrepôt de colis : sortir le colis express par le quai, à droite.

### Écrans sans défilement

Décidé par Antoni le 28/12/2026, pour ce dépôt seulement : chaque écran du jeu tient en entier sur une seule page, sans défiler, quel que soit l’appareil, mode test compris. Un contenu trop long se découpe (pages, onglets) ou rétrécit, cibles d’au moins 48 px ; il ne s’allonge pas. Seule exception, imposée par la règle commune « 200 % sans perte » : avec un texte agrandi ou un zoom, défiler reste permis. Tout nouvel écran arrive avec son test à plusieurs tailles. Au 28/12/2026, tous les écrans la respectent aux tailles testées, en portrait (320×568 à 412×891) et en fenêtre PC. Exception décidée le 28/12/2026 : un téléphone couché affiche « Redresse ton téléphone » au lieu du jeu.

### Décisions

- Maquettes : toujours en HTML rendu en image, jamais en ASCII (demande d’Antoni).
- Grille 6×6 ; colis express horizontal de 2 cases ; autres caisses de 2 ou 3 cases.
- Un coup = un glissement, quelle que soit la distance.
- 100 niveaux pré-générés, par minimum croissant avec un niveau de respiration tous les cinq (10 à 95), débloqués un par un, rangés en tournées de 20. Dans les listes, un groupe de 20 par page, ouverte sur celui en cours ; les cinq boutons de chapitre sont dans la barre du bas, un glissement change aussi de page.
- En tête de chaque liste, « À améliorer » compte les colis livrés sans Express et rejoue le premier.
- Un chapitre dont les 20 colis sont en Express porte la mention « Parfaite ». Les chapitres portent le nom de leur mode : Tournée 1, Palette 1, Caisse fragile 1, Double livraison 1.
- Palettes : 100 niveaux (respiration comprise) à 1 ou 2 cases-murs, ouverts dès le départ, progression à part (`palettes`).
- Caisse fragile : 100 niveaux où une caisse (minuscule dans le plateau) ne bouge qu’une fois, ouverts dès le départ, progression à part (`fragiles`).
- Double livraison : 100 niveaux à deux colis express (« A » rangée 2, « 2 » rangée 5), deux quais ; le premier arrivé part. Ouverts dès le départ, progression à part (`doubles`).
- Colis du jour : date de Paris ; une liste de 53 plateaux par jour de semaine, de 3 coups le lundi à 15 le dimanche ; série de jours.
- Collection : caisses et colis express débloqués à 10, 25, 50, 75, 100, 150, 200 tampons Express ; thèmes à 5, 10, 20, 30, 40, 60, 80 (chacun clair et sombre). Même ordre dans les trois rayons : chaque thème a ses caisses et son colis. Ce qui était ouvert avant ce rangement le reste (`gardes`).
- Colis express : un objet différent par thème (carton fléché, glacière, vitrine, rondin, conteneur, cuve, enveloppe, valise), dessiné avec les règles des caisses : aplats, trait de 2, mêmes étiquettes, une couleur vive pour le reconnaître. Le second colis de la double livraison est le même, couleurs inversées.
- Le camion part : un onglet par mode (Tournées, Palettes, Fragile, Double), 20 séries fixes de 5 niveaux existants, de plus en plus dures, les mêmes pour tous ; meilleur temps par série, ni tampon ni indice, pas de classement en ligne.
- Colis du jour livré : « jour d’avant » et « jour d’après », avec leur date, grisés si le jour est fermé.
- Calendrier du colis du jour : mois en cours, jours passés rejouables depuis le premier usage de l’appli (tous en mode test) ; un jour rattrapé rapporte son tampon sans réparer la série. Joker : 1 tous les 7 jours d’affilée, 2 au plus, dépensé tout seul.
- Accueil : icône et titre, compteurs (livrés, Express, série ; le colis du jour compte dans les trois), onglets Jouer (bordereau avec « Livrer », modes à niveaux, colis du jour), Défis (colis du jour en haut, puis camion et sans faute en deux colonnes ; jamais de rappel des médailles) et Suivi (statistiques et semaine en haut, puis collection et médailles en deux colonnes). Les cartes portent une étiquette de colis claire, avec l’icône et le chiffre à retenir ; les modes montrent une pastille par chapitre. Étiquettes et icône de l’en-tête suivent le thème ; l’icône de l’application ne change pas. Le bandeau du colis du jour est le même dans Jouer et Défis : date sur l’étiquette, sept derniers jours en pastilles, « Jouer » puis « Calendrier » une fois livré, sans aperçu du plateau. L’accueil suit la hauteur de l’appareil, sans défiler ; la roue des réglages est à côté du titre. Chaque retour à l’accueil ouvre « Jouer ».
- Quai : une porte à deux battants dans le mur de droite, à la rangée de chaque colis express ; pas de quai dans l’aperçu de l’accueil.
- Double appui sur une caisse : un seul côté libre, elle file au bout, en un coup ; deux côtés libres ou coincée, elle tremble sans bouger. Le colis express va d’abord au quai s’il est atteignable, sinon même règle. La caisse fragile ne bouge qu’en glissant. Le tutoriel guidé l’explique aux étapes où le geste mène aux pointillés.
- Sortie du colis (double touche ou glissement) : la porte s’ouvre pendant que le colis prend son élan, il file au travers, elle se referme ; le tampon attend qu’il soit dehors. Au camion, la sortie tient avant l’arrivée du colis suivant. Rien ne bouge en animations réduites.
- Écran de jeu : les gestes de la partie (et la suite après la fin) sont dans la barre du bas ; le plateau se dimensionne sur la place disponible.
- Questions et messages (recommencer, tout effacer, quitter le mode test, indices) : une fiche du jeu en bas de l’écran, jamais une fenêtre du système ; toucher à côté ou revenir en arrière annule.
- Nouvelle version : l’appli la cherche au lancement et à chaque retour, puis se recharge seule et sans message ; en pleine partie, au camion ou devant le temps d’une série, elle attend le changement d’écran.
- Installer le jeu : une fiche à l’accueil après 3 colis livrés, une seconde et dernière fois 7 jours plus tard, jamais si le jeu est installé ; « Installer » reste dans Réglages › À propos. Sur Android elle lance l’invitation du navigateur, sur iPhone elle montre les étapes.
- Barre de notification : la couleur du fond du jeu, en direct, selon le thème choisi dans l’appli (sur iPhone, Safari reprend de lui-même le fond de la page).
- Raccourcis de l’icône (manifeste) : Colis du jour, Continuer, Au hasard.
- Maison (retour à l’accueil) sur tous les écrans sauf l’accueil : en haut à gauche, à côté de la flèche, ou à sa place quand il n’y en a pas ; la roue des réglages reste seule en haut à droite. La flèche n’apparaît que si elle mène ailleurs : d’un niveau à sa liste ou au calendrier, de la solution à l’accusé de livraison. Barre en bas, pour l’usage à une main, seulement quand elle a autre chose à montrer (chapitres, onglets, gestes) : ni à l’accueil ni aux réglages.
- « Au hasard », à côté de « Livrer » : un niveau tiré parmi tous les niveaux ouverts des quatre modes à niveaux. Le titre (dé et « Au hasard ») l’annonce pendant la partie et à la fin ; « Au hasard » y remplace « Niveau suivant », jamais deux fois de suite le même niveau, et le retour mène toujours à l’accueil.
- Habillage « Carton » (clair), version sombre douce, teintée comme le thème clair (pas presque noire), mêmes caisses.
- Thèmes Entrepôt (départ) et Menuiserie (20 tampons) : habillages échangés en entier le 28/12/2026, noms et paliers gardés. Entrepôt est brun, sol en planches ; Menuiserie est orange, sol uni.
- Note par tampon d’envoi : Express au minimum ; Standard jusqu’au minimum + un quart (au moins 2 coups) ; Différé au-delà.
- Caisse fragile sans issue : dès le coup qui bloque (et si on rouvre une partie bloquée), une fiche propose « Recommencer » ou « Revenir en arrière », juste avant le déplacement de la caisse fragile ; toucher à côté ne change rien. Les autres modes ne se bloquent jamais : tout déplacement y est réversible.
- Sans faute (onglet Défis) : un parcours fixe par mode, ses 100 niveaux du plus facile au plus dur, les mêmes pour tous et ouverts d’office comme au camion. Express obligatoire, sans Annuler, ni indice, ni Recommencer ; les colis s’enchaînent seuls. Trois vies : un raté en coûte une et rejoue le colis, le troisième ramène au premier. Ni tampon ni niveau noté. Un parcours en cours par mode, qui survit à la fermeture ; le record par mode (`sans`) et les cinq derniers essais de chaque mode (`essais` : colis passés et date, notés quand le parcours finit) entrent dans la sauvegarde.
- Statistiques : quatre pages (Résumé, Par mode, Activité, Records). Barre des tampons : Express plein, Standard en rayures, Différé pâle. L’activité (temps, coups, livraisons, annulations, reprises, jours joués, Express d’affilée) se compte dans `compteurs`, sur l’appareil et dans la sauvegarde seulement ; le temps va d’un coup à l’autre, une pause de plus d’une minute ne compte pas ; un import garde le plus grand des deux, jamais la somme ; refaire un colis déjà en Express ne change pas la suite d’Express.
- Réglages : sept sections. « Jeu » : confirmer « Recommencer », masquer le minimum, double appui, confirmer l’indice. « Confort » : écran allumé, rideau de chapitre, enchaîner seul (3 secondes, un toucher l’arrête), barre pour gaucher. Animations normales, rapides (deux fois plus vite) ou coupées ; volume bas, moyen ou fort. « Tout effacer » garde les réglages.
- Médailles (carte dans Suivi) : 40, en quatre planches de dix timbres (Livraisons, Express, Défis, Exploits), cachet « Gagnée » sur ceux obtenus, jauge sur les autres, déduites de la progression et des compteurs ; chaque case garde un résumé et l’avancée, la toucher ouvre une fiche en bas (quoi faire, jauge) ; sans rien à sauvegarder de plus. Une fiche les annonce après la livraison, jamais par-dessus une partie ; celles déjà méritées avant leur arrivée ou importées sont acquises sans annonce.
- Limite de coups : le seuil du Différé + 10 (pas en course) ; « Annuler » rend le coup. Elle n’est affichée nulle part.
- Fin de chapitre : quand son dernier colis est livré, un rideau de quai (4 s, un toucher le passe) donne le bilan puis ouvre le chapitre suivant ; « Voir le rideau » dans les réglages en mode test.
- Mode test : 7 touches sur la version (Réglages › À propos) ouvrent tout sans toucher à la progression ; les niveaux livrés pendant le test restent notés. Une pastille « TEST » à côté des réglages, sans prendre de hauteur, le signale et permet de quitter après confirmation.
- Indice : montre la caisse et sa cible ; après un indice, pas d’Express pour cet essai. Stock : 3, plus 1 par tampon Express. Une question avant chaque indice dépensé, avec un message pour le premier et un autre pour les suivants.
- Après une victoire, « Revoir la solution » rejoue la solution au minimum, sans toucher aux scores ; la suite (« Niveau suivant », « Au hasard » ou le jour d’après s’il est ouvert) reste proposée dessous.
- HTML, CSS et JS sans librairie, hors ligne, GitHub Pages. Seule dépendance admise : Playwright, en développement.
- Jeu original : nom, habillage et niveaux propres au projet.

### Commandes

- `npm run lint` : syntaxe de tous les fichiers JS.
- `npm test` : tests avec `node --test`, sans dépendance.
- `npm run e2e` : essais dans Chromium avec Playwright (`npm ci` avant).
- `node tools/contraste.mjs` : contrastes mesurés des deux thèmes.
- `node tools/serveur.mjs` : sert le jeu en local.
- `node tools/generate.mjs` : réécrit `levels.json`, `levels-palettes.json`, `levels-fragiles.json`, `levels-doubles.json` et `levels-jour.json` (`node tools/generate.mjs fragiles` ne refait que les fragiles ; graines fixes, plusieurs dizaines de minutes : à lancer en arrière-plan). Ils ne se retouchent jamais à la main.

### Organisation

`js/engine.js` (règles, sans DOM), `js/solver.js` (minimum de coups), `js/app.js` (interface), `js/progression.js`, `js/notes.js`, `js/indice.js`, `js/installer.js`, `js/maj.js`, `js/medailles.js`, `js/sansfaute.js`, `js/tournees.js`, `js/jour.js`, `js/effets.js`, `js/habillages.js`, `js/partie.js`, `js/stats.js`, `js/chrono.js`, `js/compteurs.js`, `js/dessins.js` (colis en SVG) et `js/mention.js` (logique testable). Les couleurs sont les jetons `light-dark()` de `css/style.css`. Un niveau est un texte de 36 caractères (`#` : palette fixe) ; `levels.json` donne pour chacun le plateau (`g`) et le minimum (`m`).

### Piège

Régénérer change les plateaux : la progression sauvegardée d’un joueur, rangée par numéro de niveau, ne leur correspondrait plus.
