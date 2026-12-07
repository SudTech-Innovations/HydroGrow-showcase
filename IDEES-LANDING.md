# Landing page : idées d'amélioration

Effort estimé : **S** petit, **M** moyen, **L** gros chantier. Ces estimations sont indicatives, elles ne viennent pas d'une lecture détaillée du code.

Pour demander une idée, citez son identifiant (par exemple `CON-01`).

La colonne « Priorité » reprend le classement : **1** à faire en premier, **2** ensuite, **3** plus de développement mais très différenciant, **4** finition.

La page d'accueil contient déjà : le hero « L'avenir est local », « Produire… », « Pilotez vos cultures », la vidéo de présentation, « Vos cultures, en un geste », « Suivez chaque plante », les profils de culture et la FAQ. Les idées ci-dessous s'y ajoutent.

## 1. Contenu (CON)

| ID | Idée | Apport | Effort | Priorité | Statut |
|---|---|---|---|---|---|
| CON-01 | « Comment ça marche » en 3 ou 4 étapes | Installer, connecter, choisir un profil, récolter. Le bloc qui manque le plus à un produit physique : il montre que c'est simple | S | 1 | Fait : page /comment-ca-marche/ (menu Solution), téléphone animé au défilement |
| CON-02 | Chiffres clés réels | Économie d'eau en %, jours gagnés par cycle, nombre de mesures par jour. Le composant `counter` existe déjà. Chaque chiffre est sourcé ou présenté comme un objectif | S | 2 | En partie : chiffres sourcés dans `data/comparison.json` (eau, rendement, énergie, relevés). Restent les jours gagnés par cycle et la fréquence de mesure, à fixer |
| CON-03 | Bloc « Pour qui ? » | Cartes restaurateurs, maraîchers, écoles, collectivités, circuits courts, avec un bénéfice concret et un lien vers contact ou tarifs | S | 1 | Fait : bloc `audiences` avant la FAQ de l'accueil |
| CON-04 | Comparatif visuel | Culture classique, hydroponie manuelle et HydroGrow sur l'eau, le temps passé, la régularité et la traçabilité | S à M | 2 | Fait |
| CON-05 | Preuves sociales | Témoignage de bêta-testeur, citation d'un pilote, logos de partenaires ou d'écoles (composant `testimonial` existant). À défaut, une section « Programme pilote » avec une place à réserver | S | 4 | À faire |
| CON-06 | Page IA (Pulse, Orbit, Nexus, Argos, Echo, Atlas) | L'IA présentée comme différenciateur prouvé, avec un lien vers l'article sur l'architecture Nexus. Les seuils non confirmés (85 %, 12 h, 30 j) restent hors de la page | M | 2 | Fait |
| CON-07 | Derniers articles du blog sur l'accueil | Les 3 derniers articles : SEO, contenu vivant, maillage interne | S | 2 | À faire |
| CON-08 | Mini-roadmap « Prochainement » | Mode hors-ligne, MQTT, packs matériel, avec des dates ou des trimestres. Une raison de revenir et de s'inscrire | S | 4 | À faire |
| CON-09 | Bandeau d'engagements | Garantie 2 et 3 ans, données privées, support en français, juste avant l'appel à l'action | S | 1 | À faire |

## 2. Fonctionnalités (FON)

| ID | Idée | Apport | Effort | Priorité | Statut |
|---|---|---|---|---|---|
| FON-01 | Simulateur ou calculateur | Surface, culture et prix de l'eau en entrée, estimation d'économie d'eau et de rendement en sortie. Très engageant, génère des leads qualifiés | M à L | 3 | À faire |
| FON-02 | Démo interactive du tableau de bord | Faux dashboard avec pH, EC et température qui bougent, une alerte qui se déclenche. Remplace une capture statique | M à L | 3 | À faire |
| FON-03 | Sélecteur de pack guidé | 3 questions (taille, budget, niveau d'automatisation) qui recommandent Essentiel, Confort ou Total IA | M | 3 | À faire |
| FON-04 | Capture d'e-mail plus visible | Formulaire liste d'attente ou « recevoir la démo » dans le hero et en bas de page, plus un aimant à leads (guide PDF « 5 données à surveiller en hydroponie »). `SignupModal` et `form` existent déjà | S | 1 | À faire |
| FON-05 | Prise de rendez-vous directe | Bouton « Réserver une démo de 15 min » (Calendly ou Cal.com), plus rassurant qu'un formulaire de contact pour les professionnels | S | 3 | À faire |
| FON-06 | Sélecteur de langue FR/EN | Ouvre le site à un public plus large, seulement si ce marché est visé | L | 4 | À faire |
| FON-07 | Mode sombre | Cohérent avec l'univers technique du produit, priorité faible | M | 4 | À faire |

## 3. Finition et confiance (FIN)

| ID | Idée | Apport | Effort | Priorité | Statut |
|---|---|---|---|---|---|
| FIN-01 | Boucle vidéo courte dans le hero | 10 secondes en autoplay muet (plantes, dashboard, alerte), la vidéo longue en lien | S à M | 4 | À faire |
| FIN-02 | Micro-animations au scroll | Apparition des sections, compteurs, courbes qui se dessinent. `AnimatedNumber` existe déjà | S à M | 4 | À faire |
| FIN-03 | Liens et flux réseaux sociaux | Grille des derniers posts Instagram (le studio en produit) et lien LinkedIn | S | 4 | À faire |
| FIN-04 | Données structurées SEO | Schema.org `Product`, `FAQPage` et `Organization` pour des résultats enrichis dans Google. `faqs.json` existe déjà | S | 4 | À faire |

## Ordre de priorité conseillé

| Priorité | Idées | Pourquoi |
|---|---|---|
| 1 | CON-01, CON-03, CON-09, FON-04 | Elles clarifient l'offre et font collecter des contacts |
| 2 | CON-02, CON-04, CON-06, CON-07 | Elles argumentent et renforcent le SEO |
| 3 | FON-01, FON-02, FON-03, FON-05 | Plus de développement, très différenciantes |
| 4 | CON-05, CON-08, FON-06, FON-07, FIN-01 à FIN-04 | Finition |

Démarrage rapide : CON-01, CON-09, CON-07 et FON-04, qui s'appuient surtout sur des composants déjà présents.
