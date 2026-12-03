# Studio Instagram : idées d'amélioration

Effort estimé : **S** petit, **M** moyen, **L** gros chantier. Ces estimations viennent d'une lecture du code, elles restent indicatives.

Pour demander une idée, citez son identifiant (par exemple `GES-01`).

La colonne « Statut » indique ce qui a été développé (les 1er et 2 décembre 2026). Les idées développées sont aussi accessibles à l'IA par le serveur MCP (voir `instagram/studio/IA.md`).

## 1. Gérer les publications (GES)

| ID | Idée | Apport | Effort | Statut |
|---|---|---|---|---|
| GES-01 | Calendrier éditorial | Vue mois et semaine à partir du champ « Date », glisser pour replanifier, repérage des trous | M | Développé |
| GES-02 | Aperçu de la grille du profil | Voir les couvertures côte à côte avant de publier, pour alterner les fonds | S | Développé |
| GES-03 | Dupliquer, archiver, supprimer un projet | Absent de l'accueil aujourd'hui, avec une corbeille récupérable | S | Développé |
| GES-04 | Recherche et tri | Par texte, format, date ou hashtag, en plus du statut | S | Développé |
| GES-05 | Banque d'idées | Noter un sujet en une ligne, puis le transformer en brouillon | S | Développé |
| GES-06 | Groupes de publications | Classer les publications librement en créant, renommant et remplissant des groupes. Chaque groupe est un vrai dossier dans `instagram/projets`, où sont rangés les fichiers de ses projets | M | Développé |
| GES-07 | Pages du studio et gestion des médias | Barre latérale (Accueil, Projets, Idées, Médias, Modèles, Corbeille) et bouton « Créer ». Page Médias : renommer une photo sans casser les projets, la remplacer partout, fusionner les doublons, la supprimer avec une corbeille de 30 jours | L | Développé |
| GES-08 | Projets publiés protégés | Un projet au statut « Publié » est en lecture seule pour les IA (MCP, ligne de commande, API) : seule la personne le modifie, dans le studio | S | Développé |
| GES-09 | Import et export de toutes les données | Sauvegarder absolument tout (images, textes, révisions) dans une seule archive, et la réimporter pour restaurer le studio ou le déplacer sur un autre poste. Détails ci-dessous | M à L | Développé |
| GES-10 | Nom des fichiers selon le titre | Quand le titre d'un projet change, son fichier prend le nouveau nom, avec son historique, ses images exportées et ses liens. Un projet publié garde le sien | S | Développé |

### Détail de GES-09 : import et export des données

- **Export complet** : un seul fichier ZIP avec les projets et leurs groupes, les textes (légendes, idées, séries, favoris, modèles enregistrés), les images (médiathèque et photos utilisées par les projets), l'historique des révisions, la corbeille et, en option, les images exportées.
- **Import** : choisir une archive, voir un résumé de son contenu, puis soit **fusionner** avec les données en place, soit **tout remplacer**. En cas de conflit (même projet des deux côtés), demander quoi garder.

L'état actuel est sauvegardé avant tout import, l'archive est vérifiée fichier par fichier, et l'accueil rappelle la dernière sauvegarde après 7 jours. L'historique et la corbeille ne sont pas suivis par git : cet export est leur seule copie de secours. L'IA peut sauvegarder et fusionner, sans toucher aux projets publiés ; tout remplacer est réservé à la personne.

## 2. Créer plus vite (CRE)

| ID | Idée | Apport | Effort | Statut |
|---|---|---|---|---|
| CRE-01 | Nouveaux modèles | Avant/après, mythe/réalité, question-réponse, checklist, sondage story, annonce d'événement, portrait d'équipe | M | Développé |
| CRE-02 | Graphiques | Courbe ou jauge à partir de quelques valeurs (pH, EC, température) | M | Développé |
| CRE-03 | Mes modèles | Enregistrer une diapo ou un carrousel réussi pour le réutiliser | M | Développé |
| CRE-04 | Déclinaison en un clic | Créer la story ou le carré à partir d'un post 4:5 | S à M | Développé |
| CRE-05 | Séries récurrentes | « Le chiffre de la semaine », « Coulisses », avec une numérotation automatique | S | Développé |
| CRE-06 | Annotateur de photo technique (loupe et légendes) | Ajouter des pastilles numérotées (1), (2), (3) ou un cercle de zoom agrandi sur un détail précis d'une photo (soudure, racine, capteur) | M | Développé |
| CRE-07 | Prompts d'image pour décorer le post | Nouveau menu « Images IA » qui fournit un prompt prêt à coller dans un générateur d'images, pour créer le décor ou le visuel d'une diapo, puis à importer dans la médiathèque. Deux modes, détaillés ci-dessous | M | Développé |
| CRE-09 | Décors des autres saisons | Printemps, été et automne, sur le principe du décor « Hiver » | M | Développé |

### Détail de CRE-07 : prompts d'image

Le prompt s'affiche toujours dans un **encadré** avec un bouton « Copier ».

- **Mode automatique** : un clic, et l'IA connectée lit le post (sujet, ton, format, couleurs de la charte) et rédige elle-même le prompt, qui apparaît dans l'encadré. Aucune saisie.
- **Mode manuel ou semi-automatique** : un formulaire de choix, où chaque champ rempli alimente un texte de demande à coller dans Claude Code. Claude Code en tire le prompt final, qui s'affiche ensuite dans l'encadré. Champs possibles : sujet, position dans la diapo (haut, bas, fond, coin), style (photo, illustration, aplat, 3D), ambiance et lumière, couleurs de la charte à privilégier, éléments à éviter (texte, logo, personnes), format de l'image. Les champs laissés vides sont complétés par l'IA.

Développé le 2 décembre 2026 pour Gemini, dans l'onglet « Images IA » de l'éditeur. En plus de l'idée de départ : un prompt de base affiché sans attendre l'IA, et l'image obtenue se pose sur n'importe quelle diapo, derrière le texte. Les deux pistes ci-dessous sont faites.

Pistes : rappeler automatiquement les contraintes de la charte dans chaque prompt (palette, pas de texte dans l'image, zones à laisser libres pour le titre), et garder les prompts déjà générés avec le projet.

## 3. Édition (EDI)

| ID | Idée | Apport | Effort | Statut |
|---|---|---|---|---|
| EDI-01 | Édition directe sur l'aperçu | Cliquer un titre sur la diapo pour le modifier | M | Développé |
| EDI-02 | Ajustement automatique du texte | Corriger un débordement en réduisant un peu le corps, dans les limites de la charte | M | Développé |
| EDI-03 | Recadrage à la souris | Glisser et zoomer la photo au lieu d'utiliser les curseurs | S | Développé |
| EDI-04 | Médiathèque | Étiquettes, recherche, photos déjà utilisées, alerte si la résolution est trop faible | M | Développé |
| EDI-05 | Historique des versions | Revenir à un état d'hier, même après fermeture de la page | M | Développé |

## 4. Légende et qualité (LEG)

| ID | Idée | Apport | Effort | Statut |
|---|---|---|---|---|
| LEG-01 | Variantes d'accroche | Plusieurs débuts de légende à comparer, rédigés par l'IA connectée | S à M | Développé |
| LEG-02 | Blocs et hashtags favoris | Réutiliser ses formules, éviter de répéter les mêmes hashtags d'un post à l'autre | S | Développé |
| LEG-03 | Vérifications en plus | Orthographe, contraste sur photo, texte trop petit sur mobile, sujet trop proche d'un post précédent | M | Développé |
| LEG-04 | Chiffre sans source | Avertissement quand une diapo « Chiffre clé » n'a pas de source | S | Développé |
| LEG-05 | Simulateur de densité de lecture | Estimer le temps de lecture par diapo (en secondes) et signaler les diapos trop denses, qui risquent de faire décrocher le lecteur avant la fin du carrousel | S à M | Développé |
| LEG-06 | Détecteur de mots-clés SEO Instagram | Vérifier que les mots-clés principaux du sujet apparaissent bien dans les 2 premières phrases de la légende et sur la diapo de couverture | S à M | Développé |
| LEG-07 | Lexique technique | Vérifier les unités et les termes (pH, EC en mS/cm, températures) et les écrire toujours de la même façon | S | Développé |

## 5. Exporter et publier (PUB)

| ID | Idée | Apport | Effort | Statut |
|---|---|---|---|---|
| PUB-01 | Aperçu « comme sur Instagram » | Carrousel à faire défiler dans un cadre de téléphone | S | Développé |
| PUB-02 | Export ZIP et JPG | Tout télécharger d'un coup | S | Développé |
| PUB-03 | Envoi vers le téléphone | QR code sur le réseau local pour récupérer images et légende (demande d'ouvrir le studio au réseau, avec un accès protégé) | M | Développé |
| PUB-04 | Vidéo et Reels | Diapos animées exportées en MP4 | L | À faire |
| PUB-05 | Publication programmée | Nécessite un compte professionnel, un service connecté et des images accessibles en ligne | L | À faire |
| PUB-06 | Statistiques | Rapporter les résultats Instagram sur chaque projet publié, garder chaque relevé et comparer ce qui marche | L | Développé |
| PUB-08 | Adaptation à d'autres réseaux | Décliner un post pour LinkedIn ou une newsletter, texte et format compris | M | Développé |
