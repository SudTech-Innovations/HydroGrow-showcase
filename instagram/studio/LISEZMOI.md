# Studio Instagram HydroGrow

Un outil local pour créer les publications Instagram dans la charte graphique v2 : couleurs, polices (Cal Sans, Inter), marges, cercles concentriques, logotype et ton de voix.

## Lancer

```
node instagram/studio/serveur.mjs
```

Puis ouvrir http://localhost:4400. Il faut Node 22 ou plus et Chrome (ou Edge) pour l'export. Aucune dépendance à installer.

### Les articles et photos du site

Le studio les télécharge depuis `https://hydrogrow.fr/studio/contenu.json` (au lancement, puis toutes les heures, et quand on ouvre la liste des articles) et les garde dans `instagram/site-cache`. Il n'a pas besoin du code du site, et continue avec sa copie si le site ne répond pas. Un article apparaît donc une fois **publié en ligne**.

| Variable | Rôle | Par défaut |
|---|---|---|
| `HG_SITE` | Adresse du site à lire (par exemple `http://localhost:4321` avec `npm run dev`) | `https://hydrogrow.fr` |
| `STUDIO_DONNEES` | Dossier des données : projets, médias, réglages, statistiques, jeton | `instagram` |

## Avec une IA, en même temps que vous

Une IA (Claude ou une autre) peut créer, relire et modifier les posts pendant que vous travaillez. Ses changements apparaissent en direct, et les vôtres ne sont jamais écrasés. Avec Claude Code dans ce dépôt, il suffit d'accepter le serveur `studio-instagram`. Tout est expliqué dans [IA.md](IA.md).

Un projet au statut « Publié » est en lecture seule pour l'IA : vous seul pouvez encore le modifier, dans le studio.

## Créer un post

Le bouton vert « Créer », en haut de la barre latérale, réunit tous les points de départ.

| Mode | Quoi | Pour |
|---|---|---|
| **Depuis un article** (automatique) | Un article du blog devient un carrousel : couverture avec sa photo, une fiche par grande partie (6 au plus), une diapo de fin, la légende et des hashtags adaptés. | Recycler le blog en quelques secondes. |
| **Depuis un plan écrit** (semi-automatique) | Vous écrivez le fond avec quelques repères (`#`, `##`, `>`, `=`, `1.`, `"`, `!`, `[…]`), le studio choisit le modèle de chaque diapo. L'aide est dans la fenêtre. | Écrire vite sans penser mise en page. |
| **Comparateur** | Plusieurs versions d'un même sujet, à comparer ; seules celles que vous retenez deviennent des projets. | Hésiter avant, pas après. |
| **Mosaïque de profil** | Un grand visuel découpé en trois publications qui se rejoignent sur votre profil. | Une annonce, une belle photo large. |
| **Vierge** | Carrousel, post unique ou story, à remplir modèle par modèle. | Le cas par cas. |
| **Épisode de série** | Le numéro suivant d'une série récurrente (« Le chiffre de la semaine »…), créé depuis son modèle. | Les rendez-vous réguliers. |
| **Depuis mes modèles** | Un nouveau projet à partir d'une diapo ou d'un carrousel que vous avez enregistré. | Réutiliser ce qui a bien marché. |
| **Depuis une idée** | Une idée notée dans la banque d'idées devient un carrousel, un plan ou une story. | Ne rien perdre de ce qui vient en tête. |

### Comparer avant de créer

1. Bouton « Créer », « Comparateur » : écrivez le sujet, le nombre de propositions (4 par défaut, 8 au plus) et, si vous voulez, des précisions.
2. « Demander à l'IA » enregistre la demande ; l'IA connectée y répond à sa prochaine action (sinon, demandez-lui de « traiter les demandes du studio »). « Mises en page sans IA » propose tout de suite les mises en page du studio avec votre sujet, mais leurs textes restent à écrire.
3. Faites défiler les diapos de chaque version (ou de toutes ensemble), ouvrez-en une en grand, écartez celles qui ne conviennent pas.
4. Cochez « Retenir », puis créez les projets. L'IA reçoit une demande de mise au propre pour chacun ; décochez la case pour les finir vous-même.

Rien n'est écrit dans `instagram/projets` avant cette dernière étape. Les versions non retenues sont effacées. Une comparaison en cours reste dans la barre latérale et peut attendre.

### Faire une mosaïque de profil

Choisissez une photo large (environ 3100 × 1350 px, sinon elle sera floue : le studio le signale), ou un fond HydroGrow avec ses cercles. Glissez la photo dans l'aperçu pour la cadrer. Le visuel se raccorde sur les vignettes du profil, qu'Instagram rogne en 3:4 ; ouvert seul, chaque post montre en plus un bord de ses voisins.

- **Ordre** : publiez la partie droite, puis le centre, puis la gauche, sans autre post entre les trois. Les dates et la grille du profil en tiennent compte.
- **Décalage** : chaque nouveau post décale la grille d'une case. La mosaïque est entière juste après sa publication, puis tous les trois posts. Un post épinglé la décale aussi, et le studio ne voit pas vos épingles.
- **Ensuite** : changer la photo, le cadrage ou le fond d'un morceau change les autres, sauf ceux déjà publiés. Textes, légende et date restent propres à chacun. Vous pouvez ajouter des diapos derrière un morceau.
- « Mosaïque », au-dessus de l'aperçu, montre les trois morceaux et ce qui empêche le raccord. L'onglet Vérifier le signale aussi.

## Les pages du studio

La barre latérale mène à huit pages : Accueil, Projets, Idées, Médias, Modèles, Statistiques, Sauvegardes et Corbeille. Elle disparaît dans l'éditeur, qui vous ramène ensuite à la page d'où vous venez.

### Accueil

La prochaine publication (à envoyer au téléphone ou à ouvrir), les posts dont la date est passée (« Marquer comme publié »), les 7 prochains jours, les brouillons à terminer et un champ pour noter une idée.

### Projets

Quatre vues : grille, calendrier, profil et sujets. Les groupes restent visibles, les autres filtres sont derrière le bouton « Filtres ».

- **Recherche et tri** : texte libre (titres, diapos, légendes, `#hashtag`), filtres par statut, format, hashtag et série, tri par date, modification, titre ou statut.
- **Groupes** : « + Groupe » crée un groupe, qui est un vrai dossier de `instagram/projets`. Glissez une carte sur un groupe pour l'y ranger (son fichier y est déplacé), ou sur « Sans groupe » pour l'en sortir ; le menu « Groupe » de l'éditeur fait de même. Un groupe sélectionné peut être renommé (le dossier aussi) ou supprimé : ses projets reviennent alors sans groupe, rien n'est effacé. Un projet créé pendant qu'un groupe est affiché y est rangé, et une déclinaison suit le groupe de son original.
- **Calendrier éditorial** : vue mois ou semaine à partir du champ « Date ». Glissez un post sur un autre jour pour le replanifier, ou dans « Sans date ». Chaque semaine affiche le nombre de posts prévus face à l'objectif (2 par semaine par défaut, réglable) ; les semaines en dessous et les longues périodes sans publication sont signalées.
- **Dates clés** (dans le calendrier) : saisons, journées mondiales et salons utiles. Cliquez sur une date pour voir des idées de post, en noter une ou créer le brouillon, déjà daté. « Ajouter une date » sert aux vôtres (un marché, un anniversaire, un nouveau salon), et une date inutile se masque. Les saisons et les journées reviennent seules chaque année ; les salons changent de dates, et seuls ceux annoncés jusqu'en juin 2027 sont fournis : ajoutez les suivants à la main.
- **Sujets** : la part de chaque thème dans les posts publiés et prévus. Le studio signale un thème jamais abordé, délaissé (rien depuis 30 jours et rien de prévu), trop présent (plus de 40 % des posts) ou qui revient trois fois d'affilée. Le thème est déduit des mots du post ; s'il est faux, dépliez le thème et choisissez le bon. « Modifier les thèmes » change les noms et les mots reconnus.
- **Profil** : les couvertures côte à côte, comme sur le profil Instagram (trois par ligne, rognées en 3:4), une fois tous les posts datés publiés. Les voisines au même fond sont signalées. Glissez un post à venir sur un autre pour échanger leurs dates. Les stories et les idées n'y figurent pas. Vos mosaïques y sont listées, avec leur état.
- **Menu « ⋯ » d'une carte** : dupliquer (une copie en brouillon, sans date), envoyer vers le téléphone, archiver ou supprimer. Un projet **archivé** sort des listes ; il se retrouve avec le filtre « Archivés ». S'il est publié, il reste compté dans le calendrier et la grille du profil. Un projet **supprimé** va dans la **Corbeille** : il est récupérable pendant 30 jours, avec son historique, puis effacé. Ses images exportées ne sont pas touchées.

### Idées

Un sujet en une ligne, modifiable d'un clic, puis « Carrousel », « Plan » ou « Story » pour en faire un brouillon.

### Médias

Toutes les images : vos photos et celles du site. Recherche par nom, étiquette ou projet, et filtres (mes médias, images du site, inutilisées, doublons, basse résolution). Cliquez une image pour ouvrir sa fiche : définition, étiquettes, projets et modèles qui l'utilisent. Une image de moins de 1080 px de côté est signalée : en plein cadre, elle serait floue.

- **Importer** : avec le bouton ou en déposant des fichiers sur la page. Une photo déjà présente n'est pas copiée deux fois.
- **Renommer** : les projets, les modèles, les séries, l'historique et la corbeille suivent, aucun lien ne casse. Pour un nom donné par un appareil ou une IA, le studio en propose un plus clair, tiré du projet.
- **Remplacer partout** : met une autre photo à sa place dans tous les projets et modèles. L'ancienne reste dans la médiathèque. Vérifiez ensuite le cadrage.
- **Doublons** : les copies identiques sont signalées et peuvent être fusionnées. La photo gardée prend leur place, les copies vont à la corbeille.
- **Supprimer** : la photo va à la corbeille pour 30 jours. Si des projets l'utilisent, ils sont d'abord affichés ; l'onglet Vérifier y signale ensuite « Photo introuvable ».

Les images du site s'utilisent et s'étiquettent, mais ne se renomment pas et ne se suppriment pas ici : le site en dépend.

### Modèles

Les diapos et carrousels que vous avez enregistrés. Cliquez un modèle pour en faire un nouveau projet.

### Statistiques

Les résultats Instagram du compte : abonnés et leur courbe, portée, vues, interactions sur 28 jours, portée de chaque jour, puis chaque publication avec ses chiffres et ce qu'elle a gagné depuis le relevé précédent. Le studio ne fait que lire : il ne publie rien.

**Ce qui marche** compare vos publications de plus de 48 heures selon leur format, leur nombre de diapos, leur couverture, leur groupe, le jour et l'heure, la légende et les hashtags. Un groupe de moins de 3 publications est signalé : il est trop petit pour conclure.

Pour connecter le compte, une seule fois :

1. Passez le compte Instagram en **professionnel** (entreprise ou créateur).
2. Sur [developers.facebook.com](https://developers.facebook.com/apps/) (un compte Facebook, à votre vrai nom, est demandé), créez une application de type **Entreprise**, ajoutez-lui Instagram et rattachez-la à un portefeuille business. Meta peut refuser de créer le portefeuille pendant les premières heures d'un compte Facebook neuf.
3. Dans « API setup with Unified login », créez une configuration avec les seules autorisations `instagram_basic` et `instagram_manage_insights`, sans expiration, et indiquez une adresse de redirection en `https` (celle de votre site).
4. Sous « Generate access tokens », ajoutez votre compte (invitation de testeur à accepter sur instagram.com), cliquez sur **Generate token** et collez le jeton dans la page Statistiques. Meta ne l'affiche qu'une fois.

Une application plus ancienne, avec « API setup with Instagram business login » (`instagram_business_basic` et `instagram_business_manage_insights`), fonctionne aussi.

Pour votre propre compte, aucune validation par Meta n'est demandée, et aucun serveur n'est nécessaire.

- **Quand les chiffres sont relevés** : uniquement quand vous cliquez sur « Actualiser ». Ni le lancement du studio, ni l'ouverture de la page, ni une IA n'interrogent Instagram. Connecter le compte envoie seulement une ou deux demandes pour vérifier le jeton.
- **Ménager le compte** : le studio passe par l'API officielle, une demande après l'autre, 200 au plus par relevé, et un relevé par quart d'heure au plus. Il s'arrête de lui-même aux trois quarts de la limite qu'annonce Instagram, et attend au moins une heure si Instagram demande de patienter.
- **Ce qui est enregistré** : chaque relevé crée un fichier `instagram/releves/AAAA-MM-JJ_HHhMMmSS.json`, jamais modifié ensuite. Il contient la date et l'heure, le compte, les totaux sur 7 et 28 jours et leur détail, la portée de chaque jour, le public (à partir de 100 abonnés), toutes les publications avec tous leurs chiffres et le projet associé, et les refus d'Instagram. Ces fichiers sont hors git et compris dans les sauvegardes. Plus vous actualisez régulièrement, une fois par jour par exemple, plus la progression est précise.
- **Le jeton** de la connexion unifiée dure ce que prévoit sa configuration (sans expiration conseillée). Celui d'une application plus ancienne vaut 60 jours et le studio le prolonge tout seul. Dans les deux cas, il reste dans `instagram/prive/`, hors git et hors sauvegardes.
- **Lien avec les projets** : une publication est associée au projet dont la légende commence de la même façon. La liste déroulante permet de corriger. Les chiffres s'affichent aussi en haut de l'éditeur du projet.
- **Limites** : jusqu'à 200 publications ; celles de plus de 30 jours sont relevées une fois par semaine et celles de plus de 90 jours gardent leur dernier relevé ; une story n'est relevée que si vous actualisez pendant ses 24 heures en ligne ; Instagram peut compter avec 48 heures de retard et ne donne pas certains chiffres sous 100 abonnés.

### Bilan mensuel

Bouton « Bilan mensuel » de la page Statistiques. Une page par mois, à partager avec l'équipe ou des partenaires : abonnés et leur évolution, posts publiés, semaines où le rythme visé est tenu, meilleurs posts, portée de chaque jour et tableau de tous les posts.

- **Mot du mois** : quelques phrases affichées en haut, à écrire vous-même ou à demander à l'IA (« Demander à l'IA »). Elle ne remplace jamais un texte que vous avez écrit sans que vous le demandiez.
- **Enregistrer en PDF** (A4) ou **en image** : le fichier est téléchargé, et gardé dans `instagram/exports/_bilans`.
- **D'où viennent les chiffres** : des relevés déjà enregistrés. Instagram n'est pas interrogé. Pour un mois complet, cliquez sur « Actualiser » dans Statistiques au début du mois suivant ; la page prévient s'il manque un relevé. Les chiffres d'un post sont ceux de son dernier relevé, même fait après la fin du mois.
- Une semaine, du lundi au dimanche, compte dans le mois de son jeudi. Sans compte connecté, le bilan ne montre que les projets marqués comme publiés.

### Sauvegardes

Une sauvegarde est un fichier ZIP qui contient tout : projets et groupes, photos (y compris celles du site que vos projets utilisent), idées, séries, modèles, favoris, réglages, statistiques relevées, historique des révisions et corbeille. Les images exportées sont en option. Le jeton Instagram n'y est jamais : après un changement d'ordinateur, reconnectez le compte.

- **Sauvegarder et télécharger** : le navigateur télécharge l'archive, à ranger ailleurs que sur cet ordinateur. Une copie reste dans `instagram/sauvegardes` (les 5 plus récentes). L'accueil vous le rappelle après 7 jours sans sauvegarde.
- **Importer** : choisissez ou déposez une archive. Le studio vérifie qu'elle est complète et la compare à vos données ; rien ne change avant votre confirmation.
- **Fusionner** ajoute ce qui manque et ne supprime rien. Pour chaque projet différent des deux côtés, vous choisissez : garder celui d'ici, prendre celui de la sauvegarde, ou garder les deux. Une photo déjà présente n'est pas copiée, même si elle a changé de nom.
- **Tout remplacer** remet le studio exactement dans l'état de la sauvegarde, projets publiés compris.
- **Revenir en arrière** : avant chaque import, l'état actuel est sauvegardé (« avant import », les 3 dernières). Restaurez cette archive avec « Tout remplacer ».

Pour changer d'ordinateur : copiez le dépôt, lancez le studio, puis importez votre sauvegarde. Une archive est limitée à 4 Go.

### Corbeille

Les projets et les photos supprimés depuis moins de 30 jours. Un projet revient avec son historique, une photo reprend sa place dans les projets.

## Les modèles

Couverture photo · Couverture signal · Fin / appel à l'action · Fiche · Liste en cartes · Chiffre clé · Étapes · Comparaison · Citation · Écran d'app · Notifications · Photo · Photo annotée · Graphique (courbe, barres ou jauge, avec plage idéale) · Check-list · Mythe / réalité · Question-réponse · Sondage (story) · Annonce d'événement · Portrait d'équipe · Avant / après. Le groupe **Fêtes** réunit les modèles de saison, avec flocons et branches : Couverture d'hiver · Carte de fêtes (sapin en points ou photo) · Vœux · Astuce d'hiver · Idées cadeaux · Calendrier de l'Avent · Fin / appel à l'action (hiver).

Le modèle **Sondage** laisse une zone vide pour le sticker Sondage d'Instagram, à poser dans l'app : le studio la montre en pointillés (jamais à l'export) et les réponses à recopier sont rappelées dans `legende.md`.

Chaque modèle a quatre fonds possibles (nuit marine, bleu profond, bleu vif, brume). Le logotype change tout seul de version selon le fond, comme le veut la charte (planche 08). Dans les textes, `*mot*` met le mot en vert pousse.

Formats : post 4:5 (1080 × 1350), carré (1080 × 1080), story (1080 × 1920, avec les zones couvertes par Instagram laissées libres).

**Décors de saison** : le réglage « Décor », en haut de l'éditeur, habille toutes les diapos du projet, dans les trois formats.

| Décor | Motifs |
|---|---|
| Printemps | Rameaux en fleurs, jeunes pousses, pétales et gouttes |
| Été | Soleil en points, feuilles de basilic, tomates cerises et gouttes |
| Automne | Feuilles qui tombent, épis, baies et vent |
| Hiver | Neige, flocons, étoiles et branches de sapin |

Ils restent dans les marges et gardent les couleurs de la charte : l'automne est vert et bleu, sans orange. Leurs formes vont au-delà du seul point (planche 13) : à réserver aux posts de saison et aux fêtes. Le décor choisi donne aussi l'ambiance proposée par défaut dans « Images IA ».

## Dans l'éditeur

- **Diapos** : glisser pour réordonner, dupliquer (Ctrl+D), supprimer, annuler (Ctrl+Z) et rétablir (Ctrl+Y).
- **Sur l'aperçu** : cliquez un texte de la diapo (titre, sur-titre, texte, une ligne de liste…) pour le modifier sur place. Pendant la saisie, la syntaxe `*accent*` reste visible. Entrée valide un texte d'une ligne, Ctrl+Entrée un texte de plusieurs lignes, Échap annule. Glissez la photo pour la recadrer et utilisez la molette pour zoomer : le zoom agrandit la photo autour du point cadré.
- **Taille du texte** : quand le contenu déborde, « Ajuster » (onglet Vérifier ou réglage « Taille du texte » de la diapo) réduit tout le texte de la diapo juste assez pour qu'il tienne. La réduction s'arrête à 85 % et jamais sous 24 px. Au-delà, il faut raccourcir le texte.
- **Historique** : l'état du projet est gardé toutes les 10 minutes d'édition pendant 2 jours, puis un par jour pendant 90 jours. Vous pouvez revoir une version et la restaurer, même après avoir fermé la page. Une restauration est réversible : bouton « Annuler », ou l'état d'avant, qui reste dans l'historique.
- **Diapo** : les champs du modèle, le choix de photo dans la médiathèque (images du site ou vos propres photos, rangées dans `instagram/medias`) et le texte alternatif.
- **Légende** : rédaction automatique depuis les diapos, appels à l'action, hashtags par thème, compteur de caractères et aperçu de l'accroche. « Demander des accroches à l'IA » : l'IA connectée propose plusieurs débuts de légende, « Utiliser » remplace le premier paragraphe. **Mes blocs** (passages réutilisables) et **Mes groupes** de hashtags ; le petit chiffre sur un hashtag dit dans combien des 5 derniers posts il a servi.
- **Images IA** : un prompt à coller dans Gemini pour illustrer la diapo affichée, puis l'image à poser dessus. Voir « Images IA » plus bas.
- **Repères sur la photo** (onglet Diapo, modèle « Photo annotée » et modèles avec une photo cadrable, sauf « Avant / après ») : « + Pastille » pose un numéro, « + Loupe » agrandit un détail dans un cercle. Cliquez le bouton, puis le détail sur l'aperçu. Glissez un repère pour le déplacer. Les textes s'affichent en liste numérotée, en étiquettes sur la photo, ou pas du tout. Les repères restent sur leur détail quand vous recadrez la photo ; après un changement de format ou de photo, l'onglet Vérifier signale ceux qui sortent du cadre, passent sous un texte ou seraient flous.
- **Temps de lecture** : estimé pour chaque diapo à 3,5 mots par seconde, sur sa vignette et en barres dans l'onglet Vérifier. Au-delà de 7 s, un conseil ; au-delà de 10 s, une alerte. Pour la couverture d'un carrousel : 4 s et 6 s.
- **Mots-clés** (onglet Légende) : le studio en déduit jusqu'à 3 du titre et des diapos, vous pouvez les remplacer par les vôtres (5 au plus). Il vérifie que chacun figure dans les 2 premières phrases de la légende et sur la couverture, au pluriel près. Sans objet pour une story.
- **Lexique technique** (onglet Vérifier) : le studio repère les unités et les termes écrits autrement que d'habitude, dans les diapos, les textes alternatifs et la légende : « ph » → « pH », « 1.5 ms/cm » → « 1,5 mS/cm », « 1800 µS/cm » → « 1,8 mS/cm », « 20° » → « 20 °C », « micro-pousses » → « micropousses »… « Corriger » s'applique à une diapo ou à la légende, « Corriger tout le lexique technique » à tout le post ; Ctrl+Z annule. Une valeur impossible (pH 65) est signalée, jamais changée. La liste des règles est sous les vérifications ; elles sont écrites dans `public/lexique.js`.
- **Activité** : ce qu'une IA ou un autre onglet a changé, diapo par diapo.
- **Vérifier** : texte qui déborde (avec « Ajuster » quand une réduction suffit), photo en basse résolution (agrandie au-delà de sa définition), titre trop long, trop de vert, mots en capitales ou alarmistes, « !! », texte alternatif manquant, plus de 20 diapos, légende trop longue, trop de hashtags. Et aussi : fautes fréquentes et typographie (espaces, majuscules, mots répétés), contraste du texte sur la photo, texte trop petit pour un téléphone, chiffre clé ou graphique sans source, accroche de plus de 125 caractères, mêmes hashtags que les derniers posts, sujet trop proche d'un autre post. « Demander une relecture à l'IA » confie le reste à l'IA connectée.
- **Aperçu Instagram** : le carrousel à faire défiler dans un cadre de téléphone, avec la légende coupée à « … plus », ou la story avec ses barres de progression.
- **Décliner…** : crée la story ou le carré à partir du post (toutes les diapos, la couverture seule, ou la couverture et la fin), dans un nouveau projet lié à l'original.
- **Autres réseaux…** : reprend le post sur LinkedIn ou dans une newsletter. Voir « Adapter à un autre réseau » plus bas.
- **Série…** : fait de ce post le modèle d'une série numérotée (`{n}` dans les textes devient le numéro), ou crée l'épisode suivant.
- **Modèle…** : enregistre la diapo affichée ou tout le post (diapos et légende) dans « Mes modèles ». Vous les retrouvez à la page « Modèles » et en tête de « + Ajouter une diapo ». Enregistrer sous un nom existant remplace le modèle.
- **Exporter** : les images en PNG ou en JPG, une par une ou toutes dans un ZIP avec la légende et les textes alternatifs.
- **Vidéo…** : fait du post un Reel ou des diapos animées, en MP4. Voir « Vidéos et Reels » plus bas.
- **Envoyer vers le téléphone** (icône de téléphone, en haut) : un QR code à viser avec le téléphone, connecté au même Wi-Fi. La page donne les images à enregistrer et la légende à copier. Voir « Envoi vers le téléphone » plus bas.
- **Zones Instagram** : montre ce qui est rogné dans la grille du profil, ou couvert par l'interface en story.

L'enregistrement est automatique.

## Où vont les fichiers

| Fichier | Contenu |
|---|---|
| `instagram/projets/<projet>.json` | Le projet (diapos, légende, statut, date prévue). |
| `instagram/projets/<groupe>/<projet>.json` | Un projet rangé dans un groupe : le dossier est le groupe. |
| `instagram/exports/<projet>/1.png, 2.png…` | Les images exportées, dans l'ordre du carrousel. |
| `instagram/exports/<projet>/legende.md` | La légende, les hashtags et les textes alternatifs, prêts à copier. |
| `instagram/exports/<projet>/*.jpg, *.zip` | Copies faites à la demande. |
| `instagram/exports/<projet>/reel.mp4, reel-couverture.jpg` | Le Reel et sa couverture. |
| `instagram/exports/<projet>/video-1.mp4, video-2.mp4…` | Les diapos animées ; le numéro est celui de la diapo. |
| `instagram/exports/_bilans/` | Les bilans mensuels, en PDF et en image. |
| `instagram/exports/<projet>/linkedin.*, newsletter.*` | Le post adapté à un autre réseau. |

`<projet>` est le numéro du post suivi de son titre : `12-mon-titre`. Quand vous changez le titre, le fichier prend le nouveau nom quelques secondes plus tard, avec son historique et ses images exportées. Le numéro ne change pas, et les liens entre projets sont gardés. Un projet publié garde son nom. Ne renommez pas ces fichiers dans l'explorateur : l'historique et les images ne suivraient pas.

Tout `instagram/exports/` est local et exclu de git : le studio le refait à la demande.

| Fichier | Contenu |
|---|---|
| `instagram/medias/` | Les photos importées. Renommez-les dans la page « Médias », pas dans l'explorateur : les projets ne suivraient pas. |
| `instagram/bibliotheque/` | Banque d'idées, séries, thèmes (`themes.json`), dates clés ajoutées (`dates.json`), blocs et groupes de hashtags favoris, réglages (rythme visé), étiquettes des images (`medias.json`), mes modèles (`modeles.json`), posts adaptés à LinkedIn ou à une newsletter (`adaptations.json`), mots des bilans mensuels (`bilans.json`). |
| `instagram/bibliotheque/stats-*.json` | Les chiffres relevés sur Instagram. Exclus de git, compris dans les sauvegardes. |
| `instagram/releves/` | Un fichier JSON complet par relevé Instagram, et les vignettes des publications. Exclus de git, compris dans les sauvegardes. |
| `instagram/prive/` | Le jeton d'accès Instagram. Secret : exclu de git et des sauvegardes. |
| `instagram/historique/<projet>/` | Les versions successives de chaque projet. Ce dossier est local : il est exclu de git. |
| `instagram/sauvegardes/` | Les archives de toutes les données. Ce dossier est local : il est exclu de git. |
| `instagram/corbeille/` | Les projets et les photos (`medias/`) supprimés depuis moins de 30 jours. Ce dossier est local : il est exclu de git. |

## Export sans ouvrir le studio

```
node instagram/studio/exporter.mjs 2-les-5-donnees
node instagram/studio/exporter.mjs --prets
node instagram/studio/exporter.mjs --tous
```

`--prets` exporte les projets au statut « Prêt ». Ajoutez `--jpg` pour avoir aussi des JPG et `--zip` pour une archive avec la légende. Pour des vidéos à la place des images : `--reel` ou `--animees`, avec `--rythme` pour le style rythmé. Les projets archivés sont ignorés par `--prets` et `--tous`. Si Chrome n'est pas trouvé, indiquez son chemin dans la variable d'environnement `CHROME`.

## Images IA

Le studio ne crée pas d'images : il fournit le **prompt**, vous le collez dans Gemini, puis vous rapportez l'image.

1. Choisissez la diapo, puis l'onglet **Images IA**. Un **prompt de base** s'affiche tout de suite, composé d'après la diapo et la charte, avec un bouton « Copier ».
2. Pour un prompt plus précis :
   - **Automatique** : « Rédiger le prompt avec l'IA ». L'IA connectée lit le post et rédige ; son prompt remplace celui de base. Elle voit la demande à sa prochaine action : dites-lui « traite les demandes du studio ».
   - **Je choisis** : sujet, position, style, ambiance, couleurs, éléments à éviter, format. Envoyez la demande à l'IA, ou copiez la « Demande pour Claude Code ». Les champs vides sont complétés par l'IA.
3. Déposez l'image obtenue dans « Poser l'image obtenue ». Elle est rangée dans la médiathèque (étiquette « image ia ») et posée sur la diapo, derrière le texte : en fond, en haut, en bas ou dans un coin. « Photo de la diapo » remplace la photo des modèles qui en ont une.
4. Réglez position, taille, opacité et intégration. **Fond uni effacé** fait disparaître un fond noir (ou blanc sur une diapo brume) : c'est ce que demande le prompt pour un coin. **Bords fondus** estompe les bords.

L'onglet Vérifier signale un texte ou un logo devenu peu lisible sur le décor. Les prompts de l'IA restent enregistrés avec le projet.

## Vidéos et Reels

« Vidéo… », au-dessus de l'aperçu, anime le post et l'enregistre en MP4 (H.264, 30 images par seconde).

| | Résultat | Pour |
|---|---|---|
| **Un Reel** | Une vidéo verticale qui enchaîne les diapos, et sa couverture | Reel, story, TikTok |
| **Des diapos animées** | Une vidéo par diapo choisie, au format du post | Un carrousel qui mêle vidéos et images |

- **Deux styles** : *Calme* (les textes apparaissent en douceur) et *Rythmé* (titres mot à mot, diapos qui glissent).
- **Durées** : elles suivent le temps de lecture de chaque diapo. Vous pouvez les changer, de 1 à 30 secondes, et retirer des diapos. La fenêtre signale une diapo trop courte pour être lue, ou une vidéo trop longue pour Instagram.
- **Sans son** : ajoutez la musique dans Instagram, dont la bibliothèque est déjà autorisée.
- **Durée du rendu** : à peu près celle de la vidéo. Vous pouvez continuer à travailler pendant ce temps, ou annuler. Une seule vidéo est créée à la fois.
- Le projet n'est pas modifié : un post déjà publié peut donc devenir un Reel. Si vous changez le post ensuite, la fenêtre indique que la vidéo date d'avant.
- Les vidéos se téléchargent, ou s'envoient au téléphone comme les images. Elles ne sont pas dans les sauvegardes : recréez-les au besoin.

Google Chrome doit être installé, comme pour l'export des images.

## Adapter à un autre réseau

« Autres réseaux… », au-dessus de l'aperçu, propose une version du post déjà remplie à partir de la légende et des diapos. Vous la retouchez, avec l'aperçu à côté ; elle s'enregistre toute seule.

| | Texte | Format | À la fin |
|---|---|---|---|
| **LinkedIn** | Titre du document, texte, hashtags | Les diapos en un PDF à faire défiler. Une story est reprise en 4:5 | « Copier le texte », « Créer le PDF des diapos » |
| **Newsletter** | Objet, pré-en-tête, corps, bouton | E-mail HTML aux couleurs d'HydroGrow, avec la couverture en carré | « Copier le HTML », « Créer l'e-mail (ZIP) » |

- **Le post Instagram ne change pas** : l'adaptation est rangée à part. Vous pouvez donc adapter un post déjà publié, et l'IA aussi.
- « Lien en bio » n'a pas de sens ailleurs : la formule devient « hydrogrow.fr », dans le texte et sur les images adaptées. Une diapo avec un sticker Sondage est retirée.
- La fenêtre signale ce qui ne convient pas au réseau (texte trop long, formule d'Instagram restée, adresse manquante) et le lexique technique.
- Si le post change après coup, elle le dit : « Elle convient encore », ou « Repartir du post ».
- « Demander à l'IA de rédiger », avec une consigne si vous voulez. Vous pouvez toujours revenir à votre texte.

Le studio n'envoie et ne publie rien. Pour LinkedIn, ajoutez le PDF comme document. Pour la newsletter, téléversez l'image dans votre outil d'e-mailing et gardez le lien de désinscription qu'il ajoute.

## Envoi vers le téléphone

Le studio n'est accessible que depuis cet ordinateur. Pour un envoi, il ouvre à côté une petite page en lecture seule sur le réseau local (port 4480, ou un autre s'il est pris) :

- elle ne montre que les images ou les vidéos et la légende du post envoyé, derrière une adresse impossible à deviner ;
- elle se ferme au bout de 30 minutes, avec « Arrêter le partage », ou quand le studio s'arrête ;
- elle est en `http`, donc non chiffrée : évitez les Wi-Fi publics.

Si la page ne s'ouvre pas : vérifiez que le téléphone est sur le même Wi-Fi (pas un réseau « invité »), coupez le VPN, et autorisez Node.js sur les réseaux privés quand Windows le demande. La variable `PORT_TELEPHONE` change le port.

## Les trois premiers posts

Les publications 1 à 3 ont été reprises dans `instagram/projets/`. Un nouvel export les redonne à l'identique, à quelques pixels près. Leurs anciennes images et l'ancien fichier de légendes `legendes.md` restent disponibles dans l'historique git.
