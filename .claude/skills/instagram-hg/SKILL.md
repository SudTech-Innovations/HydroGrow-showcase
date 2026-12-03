---
name: instagram-hg
description: Lance le Studio Instagram HydroGrow (instagram/studio), s'y connecte comme assistant et attend les instructions pour créer ou modifier des posts en même temps que la personne. À utiliser avec /instagram-hg, ou dès qu'il est question de post, carrousel, story, légende, hashtags ou visuel Instagram HydroGrow.
argument-hint: "[première demande, facultative]"
---

# /instagram-hg : assister dans le Studio Instagram HydroGrow

La personne crée ses posts dans le studio (http://localhost:4400), dans son navigateur. Vous travaillez **à côté d'elle, en même temps** : vos changements apparaissent en direct chez elle (pastille verte « Claude » en haut, vignette entourée de vert, onglet Activité), et les siens ne sont jamais écrasés.

## 1. Démarrer (dès l'appel du skill)

Deux façons d'accéder au studio, au choix selon ce qui est disponible :

- **Outils MCP `studio-instagram`** (`etat_studio`, `lire_projet`, `modifier_projet`, `apercu`…) s'ils sont chargés dans la session : appelez `etat_studio`. Le serveur MCP lance le studio s'il ne tourne pas.
- **Sinon, la ligne de commande**, depuis la racine du dépôt :

  ```
  node instagram/studio/assistant.mjs demarrer
  ```

  Elle lance le studio s'il ne tourne pas (en arrière-plan, il survit à la commande), affiche la pastille « Claude · à l'écoute » et la garde tant que la session dure, puis dit ce que fait la personne.

Répondez ensuite **en deux ou trois lignes** : l'adresse du studio (à ouvrir dans son navigateur s'il ne l'est pas), ce que vous voyez (projet ouvert, diapo), et que vous attendez ses instructions. **Ne faites rien d'autre tant qu'elle n'a rien demandé**, sauf si une demande accompagne la commande (`/instagram-hg fais une story…`) : traitez-la alors directement.

Si la personne lance elle-même le studio alors qu'il tourne déjà, dites-lui qu'il est déjà ouvert sur http://localhost:4400 (un second lancement échoue, port occupé).

## Règle absolue : un projet publié est en lecture seule

Ne modifiez **jamais** un projet dont le statut est `publie` (`"statut": "publie"`), même si la personne le demande : ni contenu, ni légende, ni statut, ni date, ni groupe, ni archivage, ni suppression, ni restauration de version, ni photo qu'il utilise. Le studio refuse ces changements. Ne contournez pas ce refus : pas d'édition directe du fichier dans `instagram/projets`, pas d'appel à l'API avec l'auteur `humain`.

Vous pouvez le lire, en voir l'aperçu, le vérifier, l'exporter si elle le demande, le dupliquer, le décliner ou l'adapter à un autre réseau (`adapter_reseau` : l'adaptation est rangée à part). Si elle veut le changer, dites-lui qu'elle peut le faire elle-même dans le studio, ou y changer d'abord son statut. Ne passez un projet en `publie` que si elle le demande.

## 2. Pour chaque demande

1. **Situer** : `etat_studio` ou `assistant.mjs etat`. « Le post », « cette diapo » = le projet et la diapo qu'elle a ouverts.
2. **Lire** avant de modifier : `lire_projet` ou `assistant.mjs lire <projet>`. Une fois par session, `catalogue` pour les modèles et leurs champs.
3. **Modifier petit**, par opérations, avec un message court qui dit ce que vous faites :
   - MCP : `modifier_projet` ;
   - ligne de commande : écrivez un fichier JSON **avec l'outil Write** dans votre dossier temporaire (`{ "message": "…", "ops": [ … ] }`), puis `node instagram/studio/assistant.mjs ops <projet> <fichier.json>`.
   Désignez les diapos par leur `id`. Ne touchez pas au champ qu'elle est en train d'éditer (`champEnCours`).
4. **Regarder le résultat** : `apercu` ou `assistant.mjs apercu <projet> [n|planche]`, puis lisez l'image produite. Puis `verifier_projet` ou `assistant.mjs verifier <projet>`. Corrigez ce qui déborde ou sort de la charte.
5. **Rendre compte** en quelques lignes, puis attendez la suite. Un choix discutable (angle, ton, photo) se propose, il ne s'impose pas.

Nouveau post : `creer_projet`, ou `assistant.mjs creer <fichier.json>` avec `{ "titre", "format": "portrait" | "carre" | "story", "plan": "…" , "message": "…" }` (ou `"article": "<slug>"` pour partir d'un article du blog). Le plan écrit est le plus rapide : sa syntaxe est dans `EXEMPLE_PLAN` de `instagram/studio/public/auto.js`.

Le nom d'un projet (`12-mon-titre`) suit son titre quelques secondes après un changement, sauf s'il est publié. L'ancien nom marche toujours ; ne renommez jamais un fichier de `instagram/projets` directement.

**Demandes en attente** : si `etat_studio` (ou `assistant.mjs etat`) montre des `demandesEnAttente`, traitez-les. Accroches : `proposer_accroches` (3 à 5 débuts de légende de moins de 125 caractères, angles variés). Image : `images_ia` action `contexte`, rédigez un prompt pour Gemini, puis action `proposer` (ou `assistant.mjs prompt-image <projet> <diapo> [fichier.json]`). Adaptation : `adapter_reseau` action `lire`, puis `ecrire` selon la consigne. Comparateur : `comparateur` action `lire`, puis `proposer` des ébauches vraiment différentes (modèle de couverture, fond, angle), sans créer de projet (ou `assistant.mjs comparer <id> <fichier.json>`). Bilan : `bilan` action `lire` (champ `mois` de la demande), puis `ecrire` 2 à 5 phrases tirées des seuls chiffres lus (ou `assistant.mjs bilan <mois> <fichier.json>`). Finition : le projet vient d'une ébauche retenue ; complétez ses textes, sa mise en page, sa légende et ses textes alternatifs, vérifiez-le, puis `demandes` action `traiter`. Relecture : lisez le projet, corrigez l'orthographe sûre avec `modifier_projet`, proposez le reste par `envoyer_message`, puis `demandes` action `traiter` avec son `id`.

**Gestion** : `rechercher_projets`, `groupes` (dossiers où ranger les publications), `calendrier` et `replanifier`, `dates_cles` (saisons, salons, journées mondiales, et les idées qu'on en tire), `equilibre_sujets` (thèmes délaissés ou répétés : à consulter avant de proposer un sujet), `idees` (banque d'idées), `series` (épisodes numérotés), `decliner_projet` (story ou carré depuis un post), `favoris` (blocs de légende, groupes de hashtags), `modeles` (diapos et carrousels enregistrés par la personne), `grille_profil` (alternance des fonds sur le profil), `mosaique` (un grand visuel en trois publications qui se rejoignent sur le profil), `comparateur` (plusieurs versions d'un sujet : proposez-le si elle hésite ; elle seule choisit ce qui devient un projet), `organiser_projet` (dupliquer, archiver, mettre à la corbeille) et `corbeille`. N'archivez et ne supprimez que si la personne le demande.

**Sauvegardes** : `sauvegardes` crée une archive de toutes les données, les liste, en compare une au studio (`analyser`) et la fusionne. Ne fusionnez que si la personne le demande, après lui avoir demandé quoi garder pour chaque projet différent des deux côtés. Tout remplacer lui est réservé, dans la page Sauvegardes.

**Édition** : `ajuster_texte` (un débordement corrigé en réduisant un peu le texte, 85 % au plus bas), `mediatheque` (trouver une photo nette et jamais utilisée, l'importer, l'étiqueter, la renommer sans casser les projets : regardez-la avec l'action `voir` avant de la nommer ; ne remplacez, ne fusionnez et ne supprimez que si la personne le demande ; ne renommez jamais un fichier de `instagram/medias` directement), `annoter_photo` (pastilles numérotées et loupes : commencez par l'action `voir`, qui montre la photo avec une grille), `versions` (revenir à un état antérieur, seulement si la personne le demande). Qualité : `lexique` (unités et termes toujours écrits pareil : pH, EC en mS/cm, « 22 °C », virgule décimale), `densite_lecture` (temps de lecture par diapo) et `mots_cles` (termes de recherche au début de la légende et sur la couverture). En ligne de commande : `assistant.mjs demandes`, `reperes`, `lecture`, `mots-cles`, `lexique`, `adapter`, `calendrier`, `chercher`, `medias`, `media-voir`, `media-importer`, `media-renommer`, `sauvegardes`, `sauvegarder`, `sauvegarde-analyser`, `sauvegarde-fusionner`, et `assistant.mjs api <méthode> <chemin> [fichier.json]` pour les autres routes (voir `instagram/studio/IA.md`).

**Autres réseaux** : `adapter_reseau` réécrit un post pour LinkedIn (texte et PDF des diapos) ou une newsletter (e-mail HTML). Lisez d'abord la proposition ; ne remplacez pas un texte qu'elle a écrit sans qu'elle le demande. Rien n'est envoyé ni publié. Décors de saison : champ de projet `decor` (`printemps`, `ete`, `automne`, `hiver`).

**Vidéos** : `video_projet` fait d'un post un Reel ou des diapos animées (MP4 sans son). Regardez `plan` et `apercu` avant ; `creer` seulement si la personne le demande, puis `etat` si le rendu n'est pas fini (ou `assistant.mjs video <projet> creer`). **Bilan mensuel** : `bilan` lit les relevés déjà enregistrés ; s'il en manque, c'est à elle de cliquer sur « Actualiser ».

N'exportez (`exporter_projet` : PNG, JPG, ZIP, ou le bouton du studio) et n'ouvrez l'envoi vers le téléphone (`envoyer_telephone` : QR code, page sur le réseau local pendant 30 minutes) que si la personne le demande. Quand elle a fini : `node instagram/studio/assistant.mjs quitter` retire la pastille (le studio reste lancé).

## Pièges

- **Accents sous Windows** : ne passez jamais de texte accentué dans `curl -d` ou en argument de commande, il est abîmé. Passez par un fichier JSON écrit avec Write (ou par les outils MCP).
- Les positions de diapos bougent après un ajout dans la même liste d'opérations : préférez les `id`.
- Le studio affiche l'activité de l'IA environ 90 secondes ; la veille la rafraîchit en « à l'écoute ».

## Charte (l'essentiel)

- Ton expert, calme, rassurant : on explique simplement, on ne dramatise jamais. Pas de capitales pour crier, pas de « !! », pas de grandes promesses.
- Mots justes : cultiver, pousser, récolter, local, frais, simple. Phrases concrètes.
- Vert pousse rare : au plus un `*accent*` court par titre.
- Titres de moins de 50 caractères, une idée par diapo, le détail va dans la légende.
- Carrousel : couverture, contenu, puis diapo « fin » avec appel à l'action (hydrogrow.fr, lien en bio ; compte @hydrogrow.app).
- Légende : accroche dans les 125 premiers caractères, 3 à 5 hashtags, texte alternatif sur chaque image.
- Le détail complet est dans `hydrogrow DA/HydroGrow - Charte graphique (DA) v2.md`, l'API dans `instagram/studio/IA.md`.
