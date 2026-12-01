# Studio Instagram HydroGrow

Un outil local pour créer les publications Instagram dans la charte graphique v2 : couleurs, polices (Cal Sans, Inter), marges, cercles concentriques, logotype et ton de voix.

## Lancer

```
node instagram/studio/serveur.mjs
```

Puis ouvrir http://localhost:4400. Il faut Node 22 ou plus et Chrome (ou Edge) pour l'export. Aucune dépendance à installer.

## Avec une IA, en même temps que vous

Une IA (Claude ou une autre) peut créer, relire et modifier les posts pendant que vous travaillez. Ses changements apparaissent en direct, et les vôtres ne sont jamais écrasés. Avec Claude Code dans ce dépôt, il suffit d'accepter le serveur `studio-instagram`. Tout est expliqué dans [IA.md](IA.md).

## Trois façons de créer

| Mode | Quoi | Pour |
|---|---|---|
| **Depuis un article** (automatique) | Un article du blog devient un carrousel : couverture avec sa photo, une fiche par grande partie (6 au plus), une diapo de fin, la légende et des hashtags adaptés. | Recycler le blog en quelques secondes. |
| **Depuis un plan écrit** (semi-automatique) | Vous écrivez le fond avec quelques repères (`#`, `##`, `>`, `=`, `1.`, `"`, `!`, `[…]`), le studio choisit le modèle de chaque diapo. L'aide est dans la fenêtre. | Écrire vite sans penser mise en page. |
| **Vierge** | Carrousel, post unique ou story, à remplir modèle par modèle. | Le cas par cas. |
| **Épisode de série** | Le numéro suivant d'une série récurrente (« Le chiffre de la semaine »…), créé depuis son modèle. | Les rendez-vous réguliers. |
| **Depuis une idée** | Une idée notée dans la banque d'idées devient un carrousel, un plan ou une story. | Ne rien perdre de ce qui vient en tête. |

## L'accueil

- **Recherche et tri** : texte libre (titres, diapos, légendes, `#hashtag`), filtres par statut, format, hashtag et série, tri par date, modification, titre ou statut.
- **Groupes** : « + Groupe » crée un groupe, qui est un vrai dossier de `instagram/projets`. Glissez une carte sur un groupe pour l'y ranger (son fichier y est déplacé), ou sur « Sans groupe » pour l'en sortir ; le menu « Groupe » de l'éditeur fait de même. Un groupe sélectionné peut être renommé (le dossier aussi) ou supprimé : ses projets reviennent alors sans groupe, rien n'est effacé. Un projet créé pendant qu'un groupe est affiché y est rangé, et une déclinaison suit le groupe de son original.
- **Calendrier éditorial** : vue mois ou semaine à partir du champ « Date ». Glissez un post sur un autre jour pour le replanifier, ou dans « Sans date ». Chaque semaine affiche le nombre de posts prévus face à l'objectif (2 par semaine par défaut, réglable) ; les semaines en dessous et les longues périodes sans publication sont signalées.
- **Banque d'idées** : un sujet en une ligne, modifiable d'un clic, puis « Carrousel », « Plan » ou « Story » pour en faire un brouillon.

## Les modèles

Couverture photo · Couverture signal · Fin / appel à l'action · Fiche · Liste en cartes · Chiffre clé · Étapes · Comparaison · Citation · Écran d'app · Notifications · Photo · Graphique (courbe, barres ou jauge, avec plage idéale) · Check-list · Mythe / réalité · Question-réponse · Sondage (story) · Annonce d'événement · Portrait d'équipe · Avant / après. Le groupe **Fêtes** réunit les modèles de saison, avec flocons et branches : Couverture d'hiver · Carte de fêtes (sapin en points ou photo) · Vœux · Astuce d'hiver · Idées cadeaux · Calendrier de l'Avent · Fin / appel à l'action (hiver).

Le modèle **Sondage** laisse une zone vide pour le sticker Sondage d'Instagram, à poser dans l'app : le studio la montre en pointillés (jamais à l'export) et les réponses à recopier sont rappelées dans `legende.md`.

Chaque modèle a quatre fonds possibles (nuit marine, bleu profond, bleu vif, brume). Le logotype change tout seul de version selon le fond, comme le veut la charte (planche 08). Dans les textes, `*mot*` met le mot en vert pousse.

Formats : post 4:5 (1080 × 1350), carré (1080 × 1080), story (1080 × 1920, avec les zones couvertes par Instagram laissées libres).

**Décor « Hiver »** : le réglage « Décor », en haut de l'éditeur, ajoute neige, flocons, étoiles et branches de sapin à toutes les diapos du projet, dans les trois formats. Il reste dans les marges et garde les couleurs de la charte ; ses formes vont au-delà du seul point (planche 13), à réserver aux fêtes.

## Dans l'éditeur

- **Diapos** : glisser pour réordonner, dupliquer (Ctrl+D), supprimer, annuler (Ctrl+Z) et rétablir (Ctrl+Y).
- **Diapo** : les champs du modèle, le choix de photo (images du site ou vos propres photos, rangées dans `instagram/medias`) et le texte alternatif.
- **Légende** : rédaction automatique depuis les diapos, appels à l'action, hashtags par thème, compteur de caractères et aperçu de l'accroche. « Demander des accroches à l'IA » : l'IA connectée propose plusieurs débuts de légende, « Utiliser » remplace le premier paragraphe. **Mes blocs** (passages réutilisables) et **Mes groupes** de hashtags ; le petit chiffre sur un hashtag dit dans combien des 5 derniers posts il a servi.
- **Activité** : ce qu'une IA ou un autre onglet a changé, diapo par diapo.
- **Vérifier** : texte qui déborde, titre trop long, trop de vert, mots en capitales ou alarmistes, « !! », texte alternatif manquant, plus de 20 diapos, légende trop longue, trop de hashtags. Et aussi : fautes fréquentes et typographie (espaces, majuscules, mots répétés), contraste du texte sur la photo, texte trop petit pour un téléphone, chiffre clé ou graphique sans source, accroche de plus de 125 caractères, mêmes hashtags que les derniers posts, sujet trop proche d'un autre post. « Demander une relecture à l'IA » confie le reste à l'IA connectée.
- **Aperçu Instagram** : le carrousel à faire défiler dans un cadre de téléphone, avec la légende coupée à « … plus », ou la story avec ses barres de progression.
- **Décliner…** : crée la story ou le carré à partir du post (toutes les diapos, la couverture seule, ou la couverture et la fin), dans un nouveau projet lié à l'original.
- **Série…** : fait de ce post le modèle d'une série numérotée (`{n}` dans les textes devient le numéro), ou crée l'épisode suivant.
- **Zones Instagram** : montre ce qui est rogné dans la grille du profil, ou couvert par l'interface en story.

L'enregistrement est automatique.

## Où vont les fichiers

| Fichier | Contenu |
|---|---|
| `instagram/projets/<projet>.json` | Le projet (diapos, légende, statut, date prévue). |
| `instagram/projets/<groupe>/<projet>.json` | Un projet rangé dans un groupe : le dossier est le groupe. |
| `instagram/exports/<projet>/1.png, 2.png…` | Les images exportées, dans l'ordre du carrousel. |
| `instagram/exports/<projet>/legende.md` | La légende, les hashtags et les textes alternatifs, prêts à copier. |
| `instagram/medias/` | Les photos importées. |
| `instagram/bibliotheque/` | Banque d'idées, séries, blocs et groupes de hashtags favoris, réglages (rythme visé). |

## Export sans ouvrir le studio

```
node instagram/studio/exporter.mjs 2-les-5-donnees
node instagram/studio/exporter.mjs --prets
node instagram/studio/exporter.mjs --tous
```

`--prets` exporte les projets au statut « Prêt ». Si Chrome n'est pas trouvé, indiquez son chemin dans la variable d'environnement `CHROME`.

## Les trois premiers posts

Les publications 1 à 3 ont été reprises dans `instagram/projets/`. Un nouvel export les redonne à l'identique, à quelques pixels près. Leurs images et l'ancien fichier de légendes `legendes.md` sont rangés dans `instagram/exports/`.
