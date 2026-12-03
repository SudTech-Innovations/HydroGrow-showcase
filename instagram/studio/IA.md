# Travailler à deux : vous et une IA dans le studio

Le studio accepte plusieurs éditeurs en même temps : vous dans le navigateur, et une IA (Claude ou une autre) qui crée, relit et modifie les posts à côté de vous.

- **Rien n'est écrasé.** Chaque éditeur n'envoie que ses changements (des « opérations »). Le serveur les applique sur la dernière version. Si vous tapez un titre pendant que l'IA change la légende, les deux restent.
- **Tout est en direct.** Les changements de l'IA apparaissent tout de suite dans votre navigateur : les vignettes touchées clignotent en vert, et le curseur reste là où vous tapiez.
- **Vous voyez l'IA.** Une pastille verte en haut de l'écran indique ce qu'elle fait (« Claude · ajoute un chiffre clé · diapo 3 »). Sa vignette de travail est entourée de vert. L'onglet **Activité** détaille chaque modification.
- **L'IA vous voit.** Elle sait quel projet vous avez ouvert, sur quelle diapo vous êtes et quel champ vous éditez, pour ne pas y toucher en même temps.
- **Un projet publié est en lecture seule pour l'IA.** Dès que le statut est « Publié », le studio refuse toute modification qui ne vient pas de vous : contenu, légende, statut, date, groupe, archivage, suppression, version restaurée, et photos qu'il utilise. L'IA peut encore le lire, l'exporter, le dupliquer, le décliner ou l'adapter à un autre réseau (l'adaptation est rangée à part, le projet ne change pas). Pour lui rendre la main, changez le statut vous-même.
- **« Annuler » n'annule que votre travail.** Ctrl+Z ne défait pas les changements de l'IA.

## Avec Claude Code (ce dépôt)

Le plus simple : tapez **`/instagram-hg`** dans Claude Code. Claude lance le studio s'il ne tourne pas, s'y connecte (sa pastille verte apparaît) et attend vos demandes dans la suite de la conversation. Vous pouvez aussi donner la demande tout de suite : `/instagram-hg fais une story qui présente nos 3 premiers posts`.

Sans les outils MCP, Claude passe par [`assistant.mjs`](assistant.mjs), une petite ligne de commande qui fait la même chose via l'API (`node instagram/studio/assistant.mjs` affiche son aide).

Le serveur MCP est déclaré dans [`.mcp.json`](../../.mcp.json) à la racine. Ouvrez Claude Code dans le dépôt et acceptez le serveur `studio-instagram` quand il le propose. Vous pouvez ensuite demander par exemple :

- « Regarde le carrousel que j'ai ouvert et propose des titres plus courts. »
- « Prépare un post sur la récolte du basilic, format carré, pour vendredi. »
- « Fais la légende et les hashtags du projet ouvert. »
- « Vérifie que tout est dans la charte et corrige ce qui déborde. »

Si le studio n'est pas lancé, le serveur MCP le démarre lui-même. Ouvrez alors http://localhost:4400 pour suivre.

## Avec une autre IA

### Un client MCP (Claude Desktop, Cursor, etc.)

Ajoutez ce serveur dans la configuration MCP du client, avec le chemin complet :

```json
{
  "mcpServers": {
    "studio-instagram": {
      "command": "node",
      "args": ["C:/Users/<vous>/Desktop/HydroGrow-showcase/instagram/studio/mcp.mjs"],
      "env": { "STUDIO_IA_NOM": "Claude" }
    }
  }
}
```

`STUDIO_IA_NOM` est le nom affiché dans le studio. Pour deux IA en même temps, donnez à chacune un nom différent.

Outils disponibles :

| Outil | Rôle |
|---|---|
| `etat_studio` | Ce que vous regardez et la liste des projets. |
| `catalogue` | Modèles, champs, fonds, icônes, syntaxe du plan, opérations et règles de la charte. |
| `lire_projet` | Contenu complet d'un projet. |
| `creer_projet` | Nouveau projet depuis un plan écrit, un article du blog ou une liste de diapos. |
| `modifier_projet` | Applique des opérations, avec un message qui vous est affiché. |
| `apercu` | Image du rendu réel (une diapo ou la planche complète). |
| `verifier_projet` | Les vérifications de l'onglet Vérifier, débordements compris, avec la taille qui les corrigerait et les photos en basse résolution. |
| `ajuster_texte` | Corrige un débordement en réduisant un peu le texte des diapos (champ `taille`, de 100 à 85 %, jamais sous 24 px). |
| `versions` | Historique d'un projet : lister, lire une version, la restaurer (réversible). |
| `exporter_projet` | Export des PNG et de la légende, avec des JPG (`format: jpg`) et une archive (`zip`) au besoin. |
| `envoyer_telephone` | Ouvre pour 30 minutes la page à récupérer sur le téléphone ; le QR code s'affiche dans le studio. Images, ou vidéos déjà créées (`format: reel` ou `animees`). Arrêt possible. |
| `video_projet` | Reel ou diapos animées en MP4, sans son : voir les durées (`plan`) et un aperçu, créer, suivre, annuler. Créer seulement si la personne le demande. |
| `organiser_projet` | Dupliquer, archiver, sortir des archives, mettre à la corbeille. |
| `sauvegardes` | Créer une archive de toutes les données, les lister, en comparer une au studio, la fusionner si la personne le demande (un projet publié n'est jamais remplacé). Tout remplacer et supprimer une sauvegarde restent réservés à la personne. |
| `statistiques` | Résultats Instagram déjà relevés : lire le compte et les publications, comparer ce qui marche (`impact`), lire un relevé complet, corriger le projet associé à une publication. Interroger Instagram (« Actualiser ») et connecter le compte restent réservés à la personne. |
| `bilan` | Bilan mensuel à partager : lister les mois, lire les chiffres, voir la page, écrire le mot du mois, enregistrer le PDF et l'image si la personne le demande. N'interroge jamais Instagram. |
| `corbeille` | Lister et restaurer les projets supprimés (pour les photos, voir `mediatheque`). L'effacement définitif reste réservé à la personne, dans le studio. |
| `modeles` | Diapos et carrousels enregistrés (« Mes modèles ») : lister, lire, enregistrer, créer un projet, insérer, renommer, supprimer. |
| `grille_profil` | Grille du profil une fois les posts datés publiés, et couvertures voisines au même fond. |
| `mosaique` | Mosaïque de profil : lister (ordre de publication, raccord, ligne décalée), créer les trois projets, voir les trois vignettes côte à côte, accorder les morceaux. |
| `comparateur` | Plusieurs ébauches d'un même sujet avant toute création : lire la demande, proposer, voir une ébauche, en écarter, ouvrir une comparaison, créer celles que la personne retient. |
| `envoyer_message` | Un message affiché dans le studio. |
| `signaler` | Ce que l'IA est en train de faire. |
| `lister_articles`, `lister_images` | Articles du blog et images disponibles. |
| `mediatheque` | Lister les images (définition, étiquettes, projets et modèles qui les utilisent, doublons, nom conseillé), en voir une, importer, renommer sans casser les projets, étiqueter, remplacer partout, fusionner les doublons, supprimer (30 jours) et restaurer. L'effacement définitif reste réservé à la personne. |
| `rechercher_projets` | Recherche et tri des projets (texte, statut, format, hashtag, série, groupe, période). |
| `groupes` | Groupes de publications (dossiers de `instagram/projets`) : lister, créer, renommer, supprimer, ranger des projets. |
| `calendrier` | Posts prévus semaine par semaine, semaines sous le rythme visé, longues périodes sans post et dates clés. |
| `dates_cles` | Saisons, journées mondiales, salons et dates ajoutées : lister avec des idées de post, noter une idée rattachée à la date, ajouter, modifier, supprimer, masquer. |
| `equilibre_sujets` | Part de chaque thème, thèmes jamais abordés, délaissés ou trop présents, posts d'affilée sur le même thème ; classer un post non publié, gérer les thèmes. |
| `replanifier` | Change la date de publication prévue d'un projet. |
| `idees` | Banque d'idées : lister, ajouter, modifier, supprimer, transformer en projet. |
| `series` | Séries récurrentes : lister, créer (depuis un projet), modifier, supprimer, créer l'épisode suivant. |
| `decliner_projet` | Story ou carré à partir d'un post, dans un nouveau projet lié. |
| `favoris` | Blocs de légende et groupes de hashtags favoris. |
| `images_ia` | Prompts d'image pour Gemini (onglet Images IA) : lire le contexte d'une diapo, proposer un prompt, lister, retirer ; poser une image de la médiathèque sur une diapo, ou l'enlever. |
| `annoter_photo` | Pastilles numérotées et loupes sur la photo d'une diapo : voir la photo avec une grille de 10 %, ajouter, modifier, retirer, remplacer, vider, choisir l'affichage des légendes. |
| `densite_lecture` | Temps de lecture estimé de chaque diapo, total, et diapos trop denses. |
| `mots_cles` | Mots-clés du post : présence dans les 2 premières phrases de la légende et sur la couverture ; les choisir, ou revenir aux mots déduits. |
| `lexique` | Unités et termes techniques : vérifier un post, le corriger, ou contrôler un texte avant de l'écrire. |
| `adapter_reseau` | Le post pour LinkedIn ou une newsletter : lire la proposition, écrire, corriger le lexique, voir les diapos adaptées, exporter (seulement si la personne le demande). |
| `demandes` | Les demandes faites à l'IA depuis le studio (accroches, relecture, prompt d'image, adaptation, ébauches à comparer, mot d'un bilan, mise au propre d'une ébauche retenue) : lister, traiter. |
| `proposer_accroches` | Plusieurs accroches de légende, affichées dans l'onglet Légende pour que la personne choisisse. |

Quand la personne clique sur « Demander des accroches à l'IA », « Demander une relecture à l'IA », « Rédiger le prompt avec l'IA » (onglet Images IA) ou « Demander à l'IA de rédiger » (fenêtre « Autres réseaux… ») ou « Demander à l'IA » (pages Comparateur et Bilan mensuel), la demande est enregistrée et `etat_studio` la signale (`demandesEnAttente`). L'IA ne la voit qu'à sa prochaine action : dites-lui par exemple « traite les demandes du studio ».

### N'importe quel programme : l'API HTTP

Le studio tourne sur `http://127.0.0.1:4400` et ne répond qu'à cet ordinateur.

Une requête qui modifierait un projet publié reçoit une erreur 423, et rien n'est changé. L'auteur `humain` est réservé au studio : une IA ou un script ne doit jamais l'utiliser.

`<projet>` est le nom du fichier (`12-mon-titre`). Il suit le titre quelques secondes après un changement, sauf pour un projet publié. L'ancien nom reste accepté partout : le projet garde la liste dans `anciensNoms`. Le flux `/api/evenements` annonce `{ type: "renomme", slug, nouveau, titre }`.

| Méthode | Chemin | Rôle |
|---|---|---|
| GET | `/api/projets` | Liste des projets. |
| POST | `/api/projets` | Crée un projet : `{ titre, format?, plan? \| article? \| diapos?, legende?, date?, auteur }`. |
| GET | `/api/projets/<projet>` | Le projet complet (`version` et un `id` par diapo). |
| POST | `/api/projets/<projet>/operations` | `{ ops: [...], auteur, message }` : modifie le projet sans rien écraser. |
| GET | `/api/projets/<projet>/apercu?diapo=3&echelle=0.5` | PNG d'une diapo, ou de la planche avec `diapo=planche`. |
| GET | `/api/projets/<projet>/verifier` | Liste des points à revoir. |
| POST | `/api/exporter/<projet>` | Export PNG et légende. `{ format: "jpg", zip: true }` ajoute les JPG et l'archive. |
| POST | `/api/exporter/<projet>/jpg` | Convertit en JPG les PNG déjà exportés. |
| GET | `/api/exporter/<projet>/zip?format=png` | Archive des images déjà exportées (`png` ou `jpg`), avec la légende. |
| GET / POST / DELETE | `/api/projets/<projet>/telephone` | Partage en cours, ouverture (`{ format?, auteur }`, renvoie `url`, `adresses` et `fin`) ou arrêt. |
| GET / POST / DELETE | `/api/projets/<projet>/video` | Vidéos existantes et rendu en cours ; POST `{ type: reel \| diapos, style?: calme \| rythme, diapos?: [1, 2], durees?: { "1": 3.5 }, auteur }` lance le rendu et répond tout de suite (202) : suivre avec GET, ou l'événement `video` ; DELETE l'annule. Fichiers : `/exports/<projet>/reel.mp4`, `video-<n>.mp4`. |
| GET | `/api/projets/<projet>/video/apercu?options=<JSON>` | Plusieurs instants de la vidéo, en une image PNG (mêmes options). |
| GET | `/api/bilan` | Mois disponibles : `[{ mois, nom, texte }]`. |
| GET / POST | `/api/bilan/<AAAA-MM>` | Les chiffres du bilan ; POST `{ action: ecrire, texte }`, `{ action: demander, consigne? }` ou `{ action: traiter }`, avec `auteur`. |
| GET | `/api/bilan/<AAAA-MM>/apercu` | La page du bilan en PNG (`/bilan.html?mois=AAAA-MM` dans un navigateur). |
| POST | `/api/bilan/<AAAA-MM>/exporter` | Enregistre le PDF et l'image : `{ dossier, pdf, image }`, à lire sous `/exports/`. |
| GET | `/api/modeles` | Catalogue des modèles et de leurs champs. |
| GET / POST | `/api/presence` | Qui fait quoi. En POST : `{ qui, ia: true, activite, projet, diapo }`. |
| GET | `/api/evenements` | Flux en direct (Server-Sent Events) de tous les changements. |
| POST | `/api/evenements` | `{ auteur, texte, projet? }` : affiche un message dans le studio. |
| GET | `/api/blog`, `/api/images` | Articles du blog et images disponibles. |
| GET | `/api/projets?q=&statut=&format=&hashtag=&serie=&groupe=&sansGroupe=&depuis=&jusqua=&tri=` | Recherche et tri. Chaque projet indique son `groupe` (vide = racine). Les projets archivés sont absents d'une recherche, sauf avec `archive=oui` (eux seuls) ou `archive=tous` ; sans aucun critère, tous sont renvoyés, avec le champ `archive`. |
| DELETE | `/api/projets/<projet>` | Met le projet à la corbeille (30 jours). |
| POST | `/api/projets/<projet>/dupliquer` | `{ auteur }` : copie en brouillon, sans date. |
| POST | `/api/projets/<projet>/archiver` | `{ archive: true \| false, auteur }`. |
| GET / DELETE | `/api/corbeille` | Liste des projets supprimés ; DELETE vide la corbeille, photos comprises, sans retour. |
| POST | `/api/corbeille/<projet>/restaurer` | `{ auteur }` : le projet revient dans son groupe. |
| DELETE | `/api/corbeille/<projet>` | Efface définitivement un projet supprimé et son historique. |
| GET | `/api/profil` | `{ cases, voisins, sansDate }` : grille du profil. |
| GET / POST | `/api/mosaiques` | Mosaïques de profil et leur état ; POST `{ titre, image?, posX?, posY?, zoom?, voile?, fond?, cercles?, textes?: [{ sur, titre, texte }], legendes?, hashtags?, date?, ecart?, groupe?, auteur }` crée les trois projets. `textes` et `legendes` vont de gauche à droite. |
| GET | `/api/mosaiques/<id>`, `/api/mosaiques/<id>/apercu` | Une mosaïque ; ses trois vignettes en PNG. |
| POST | `/api/mosaiques/accorder` | `{ projet, auteur }` : recopie le visuel de ce morceau sur les autres, sauf ceux publiés. |
| GET / POST | `/api/comparaisons` | Comparaisons en cours ; POST `{ sujet, consigne?, format?, nombre?, ia?, auteur }` en ouvre une. `ia: false` : le studio propose tout de suite ses mises en page, à compléter. |
| GET / DELETE | `/api/comparaisons/<id>` | Une comparaison et ses propositions ; DELETE l'abandonne. |
| GET | `/api/comparaisons/<id>/apercu?proposition=<id>` | Planche d'une proposition en PNG. |
| POST | `/api/comparaisons/<id>/<action>` | `proposer` : `{ propositions: [{ id?, nom, angle, titre?, plan \| diapos, legende?, pied?, decor? }] }`. `ecarter` : `{ proposition }`. `autres` : `{ nombre, consigne?, ia? }`. `traiter` : clôt la demande. `retenir` : `{ propositions: [id], finition?, groupe?, date? }` crée les projets et efface le reste. |
| POST | `/api/projet-modele` | `{ modele, titre?, format?, date?, groupe?, auteur }` : nouveau projet depuis un modèle enregistré. |
| POST | `/api/projets/<projet>/inserer-modele` | `{ modele, apres?, auteur }` : ajoute les diapos d'un modèle. |
| GET / POST | `/api/groupes` | `{ groupes: [{ nom, projets }], sansGroupe }` ; création avec `{ nom }`. |
| PUT / DELETE | `/api/groupes/<nom>` | Renomme (`{ nom }`) ou supprime le dossier ; ses projets reviennent à la racine. |
| POST | `/api/deplacer` | `{ projets: [...], groupe }` : range des projets (groupe créé au besoin, vide = sans groupe). |
| GET | `/api/calendrier?debut=&fin=&rythme=` | Semaines, trous et silences, et `datesCles` de la période. |
| GET | `/api/dates-cles?debut=&fin=` | `{ dates: [{ id, nom, type, debut, fin, lieu, lien, pourquoi, idees, perso?, projets }], masquees }`. Par défaut : 90 jours à partir d'aujourd'hui. |
| GET | `/api/sujets?jours=90` | Équilibre des sujets : `{ total, themes: [{ id, nom, n, part, publies, prevus, brouillons, idees, dernier, prochain, etat, posts }], sansTheme, suites }`. `etat` : ok, jamais, delaisse, repete. Le thème d'un post se choisit avec l'opération `projet`, champ `theme`. |
| GET / PUT | `/api/reglages` | `{ rythme, datesMasquees: [id] }` : posts visés par semaine, dates clés du studio à ne pas afficher. |
| POST | `/api/projets/<projet>/decliner` | `{ format, contenu: tout \| couverture \| couverture-fin, auteur }`. |
| GET / POST | `/api/collections/<idees\|series\|blocs\|groupes\|modeles\|themes\|dates>` | Liste ou ajout. Une série se crée avec `{ depuis: <projet>, nom, titre }`, un modèle avec `{ depuis: <projet>, nom, diapo? }`. |
| PUT / DELETE | `/api/collections/<collection>/<id>` | Modifie ou retire un élément. |
| POST | `/api/episode` | `{ serie, date?, numero?, auteur }` : épisode suivant d'une série. |
| POST | `/api/transformer-idee` | `{ id, mode: carrousel \| vierge \| plan \| serie, format?, date?, plan?, serie? }`. |
| GET | `/api/demandes` | Demandes à l'IA en attente, tous projets. |
| POST | `/api/projets/<projet>/ajuster` | `{ diapos?, auteur }` : réduit le texte des diapos qui débordent. Renvoie `{ ajustees, impossibles }`. |
| GET | `/api/projets/<projet>/prompt-image?diapo=2` | Contexte pour rédiger le prompt d'image d'une diapo (id ou numéro) : contenu, choix de la personne, contraintes par position, charte, prompt de base. |
| POST | `/api/projets/<projet>/prompt-image` | `{ diapo, texte, position?, auteur }` : affiche un prompt et clôt la demande en attente. |
| POST | `/api/projets/<projet>/decor-image` | `{ diapo, url, position?, auteur }` : pose une image de la médiathèque sur la diapo ; `url` vide la retire. |
| GET | `/api/projets/<projet>/reperes?diapo=2` | Repères de la photo d'une diapo, définition de l'image, affichage des légendes. Avec `&grille=1` : PNG de la photo entière avec une grille de 10 %. |
| POST | `/api/projets/<projet>/reperes` | `{ diapo, action, reperes?, id?, valeurs?, legendes?, auteur }`. `action` : ajouter, modifier, retirer, remplacer, vider. Un repère : `{ type: "pastille" \| "loupe", x, y, texte }`, `x` et `y` en % de l'image ; loupe : `bx`, `by` (% du cadre), `taille`, `grossissement`. |
| GET | `/api/projets/<projet>/lecture` | Temps de lecture par diapo et total. |
| GET, POST | `/api/projets/<projet>/lexique` | Corrections possibles et valeurs à vérifier ; POST `{ diapos?, auteur }` les applique (`diapos` : numéros, ids ou `"legende"` ; tout par défaut). |
| GET | `/api/projets/<projet>/adaptations` | Les adaptations du post. |
| GET, POST | `/api/projets/<projet>/adaptations/<linkedin \| newsletter>` | Contenu (proposition tirée du post si rien n'est enregistré) et vérifications ; POST `{ action, contenu?, consigne?, auteur, message? }`. `action` : enregistrer, corriger, retablir, repartir, vu, demander, traiter. |
| POST | `/api/projets/<projet>/adaptations/<réseau>/exporter` | Écrit le PDF, ou l'e-mail et son ZIP, dans `instagram/exports/<projet>`. |
| GET, PUT | `/api/projets/<projet>/mots-cles` | Analyse des mots-clés ; PUT `{ motsCles: [], auteur }` les choisit (liste vide = déduits du post). |
| GET | `/api/projets/<projet>/versions` | Versions gardées, de la plus récente à la plus ancienne. |
| GET | `/api/projets/<projet>/versions/<id>` | Une version : `{ quand, auteurs, messages, projet }`. |
| POST | `/api/projets/<projet>/restaurer` | `{ version, auteur }` : remet le projet dans cet état, par des opérations. |
| GET | `/api/medias?q=&etiquette=&filtre=` | Médiathèque. Le filtre vaut `medias`, `site`, `utilisees`, `inutilisees`, `doublons`, `automatiques` (noms donnés par un appareil ou une IA) ou `basses`. |
| PUT | `/api/medias/etiquettes` | `{ url, etiquettes: [...] }` : remplace les étiquettes d'une image. |
| POST | `/api/medias` | Importe une photo : le fichier en corps, son nom encodé dans l'en-tête `x-nom`, `x-projet` facultatif. `existante: true` si elle était déjà là. |
| GET | `/api/medias/apercu?url=&largeur=` | La photo en petit, en PNG. |
| POST | `/api/medias/renommer` | `{ url, nom, auteur }` : les projets, modèles, séries, versions et la corbeille suivent. |
| POST | `/api/medias/remplacer` | `{ url, par, auteur }` : met l'image `par` à la place dans les projets, modèles et séries. |
| POST | `/api/medias/fusionner` | `{ url, auteur }` : garde `url`, ses copies identiques vont à la corbeille. |
| POST | `/api/medias/supprimer` | `{ url, forcer, auteur }` : corbeille, 30 jours. Refusé si la photo est utilisée, sauf `forcer`. |
| GET | `/api/medias/corbeille` | Photos supprimées. |
| POST | `/api/medias/restaurer` | `{ id, auteur }` : la photo reprend sa place. |
| DELETE | `/api/medias/corbeille/<id>` | Efface définitivement une photo supprimée. |
| GET / POST | `/api/sauvegardes` | Liste et âge de la dernière (`rappel` après 7 jours) ; POST `{ exports, auteur }` en crée une. |
| GET | `/api/sauvegardes/<nom>` | Télécharge l'archive. |
| POST | `/api/sauvegardes/analyser` | `{ archive, auteur }` pour une sauvegarde du dossier, ou le ZIP en corps (`content-type: application/zip`). Vérifie l'archive et la compare au studio, sans rien changer. Le champ `archive` de la réponse sert à l'importer. |
| POST | `/api/sauvegardes/importer` | `{ archive, mode: "fusionner", choix: { "<projet>": "garder" \| "archive" \| "deux" }, bibliotheque: "garder" \| "archive", auteur }`. L'état actuel est sauvegardé avant. Le mode `remplacer` est refusé aux IA (403). |
| POST | `/api/sauvegardes/annuler` | `{ archive }` : oublie un ZIP envoyé et pas importé. |
| GET | `/api/statistiques` | Compte connecté (jamais le jeton), relevés et leurs écarts, publications avec leurs chiffres et le projet associé. N'interroge pas Instagram. |
| GET | `/api/statistiques/releve?nom=…` | Un relevé complet, tel qu'enregistré dans `instagram/releves`. |
| POST | `/api/statistiques/actualiser` | Relève de nouveau les chiffres sur Instagram. Réservé à la personne, une fois par quart d'heure au plus. |
| PUT | `/api/statistiques/lien` | `{ publication, projet, auteur }` : projet `""` = aucun, `null` = rapprochement automatique. Le projet n'est pas modifié. |
| POST / DELETE | `/api/statistiques/connexion` | Connecte (`{ jeton }`) ou déconnecte le compte. Réservé à la personne. |
| GET | `/api/projets/<projet>/images-absentes` | Les images citées par le projet dont le fichier n'existe plus. |

Les opérations sont décrites en tête de [`public/operations.js`](public/operations.js). En voici un exemple :

```json
{
  "auteur": "Claude",
  "message": "Titre raccourci et chiffre clé ajouté.",
  "ops": [
    { "op": "champ", "diapo": "k3j9x2ab", "champ": "titre", "valeur": "Le *pH*" },
    { "op": "ajouter", "apres": "k3j9x2ab", "modele": "chiffre", "champs": { "chiffre": "6,0", "unite": "pH" } },
    { "op": "hashtags", "valeur": ["hydroponie", "HydroGrow", "capteurs"] }
  ]
}
```

Les diapos se désignent par leur `id`, qui ne change pas quand on les réordonne, plutôt que par leur position.

Opérations ajoutées : `variantes` (accroches proposées), `demander` et `traiter` (demandes à l'IA), `prompt` et `retirer-prompt` (prompts d'image), et les champs de projet `serie`, `numero`, `origine` (projet décliné) et `archive` dans l'opération `projet`.

Chaque modèle a un champ `taille` (de 85 à 100, 100 par défaut) qui réduit d'un bloc le texte de la diapo. Pour un modèle avec photo, `zoom` (de 100 à 200) agrandit la photo autour du point cadré par `posX` et `posY`.

Le champ de projet `decor` habille toutes les diapos : `printemps`, `ete`, `automne`, `hiver`, ou vide.

Toutes les diapos acceptent une image de décor derrière le texte : `decorImage`, `decorPosition` (`fond`, `haut`, `bas`, `haut-droite`, `haut-gauche`, `bas-droite`, `bas-gauche`), `decorTaille` (15 à 100), `decorOpacite` (10 à 100) et `decorFusion` (`net`, `fondu`, `detoure`).

### Modifier directement les fichiers

Une IA peut aussi modifier `instagram/projets/<projet>.json` (ou `instagram/projets/<groupe>/<projet>.json`) à la main : le studio le voit et se met à jour. Dans ce cas, la fusion fine n'a pas lieu. Si vous éditez le même projet au même moment, l'API reste préférable. Ne renommez pas le fichier : changez le titre, le studio s'en charge.
