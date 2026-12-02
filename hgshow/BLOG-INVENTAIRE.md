# Inventaire des articles de blog HydroGrow

À consulter avant de créer ou de modifier un article, pour choisir son mot-clé et placer les liens internes (maillage). Pour le ton, la structure et la validation, voir les [consignes de rédaction](BLOG-CONSIGNES.md). État au 2 décembre 2026.

## Avant de publier

1. **Un mot-clé principal par article.** Vérifier dans le tableau qu'il n'est pas déjà pris : deux articles sur le même sujet se concurrencent.
2. **Placer ce mot-clé** dans le titre, la description (`page_description`) et l'introduction ou un intertitre, sans le répéter de force.
3. **Ajouter 3 à 5 liens** vers des articles liés, dans le texte, et au moins un vers une page produit. C'est un repère maison, pas une règle de Google.
4. **Recevoir des liens** : modifier au moins 2 articles existants pour qu'ils pointent vers le nouveau.
5. **Écrire un texte de lien descriptif** (voir « Textes de lien »), jamais « cliquez ici ».
6. **Format des adresses** : `/blog/nom-du-fichier/`, avec la barre finale. Ne pas renommer un fichier publié : son adresse changerait.
7. **Dater** : date du jour dans `date` à la création, dans `updated` après une modification de fond ([règles](BLOG-CONSIGNES.md#9-dates)).
8. **Mettre à jour cet inventaire** : tableau, fiche du nouvel article, lignes « Pointe vers » et « Reçoit de », [variante du chapitre HydroGrow](#variantes-du-chapitre-hydrogrow).

Le bloc « À lire aussi » en bas de chaque article est automatique (mots-clés `tags` communs) : il ne remplace pas les liens dans le texte.

## Sources

- Sourcer chaque chiffre, seuil ou affirmation scientifique. Une fonction du produit n'a pas besoin de source externe, mais doit être présentée comme prévue.
- Préférer les études (avec leur DOI), les universités et les organismes publics. Ouvrir la page et vérifier qu'elle dit bien ce que le texte affirme.
- Placer le lien près de l'affirmation, avec un texte qui annonce ce qu'on va trouver.
- Ne pas élargir ce que dit la source : préciser la culture, le type de système et les conditions.
- Citer des sources fiables n'est pas pénalisé par Google ([règles sur les liens](https://developers.google.com/search/docs/crawling-indexing/links-crawlable?hl=fr)).
- Un lien payé ou sponsorisé doit porter `rel="sponsored"` ou `rel="nofollow"`.

## Vue d'ensemble

| N° | Mot-clé principal | Thème | Liens reçus | Liens externes |
|---|---|---|---|---|
| A01 | [hydroponie ou culture en terre](src/content/blog/pourquoi-passer-a-l-hydroponie.md) | Découvrir | 2 | 6 |
| A02 | [capteurs hydroponie](src/content/blog/5-donnees-a-surveiller-hydroponie.md) | Pilotage | 3 | 3 |
| A03 | [pH en hydroponie](src/content/blog/ph-en-hydroponie-pourquoi-quelques-dixiemes-changent-tout.md) | Eau et nutriments | 10 | 11 |
| A04 | [EC en hydroponie](src/content/blog/ec-en-hydroponie-plus-de-nutriments-ne-veut-pas-dire-plus-de-croissance.md) | Eau et nutriments | 9 | 9 |
| A05 | [température de l'eau en hydroponie](src/content/blog/pourquoi-surveiller-temperature-eau-hydroponie.md) | Eau et nutriments | 7 | 10 |
| A06 | [qualité de l'eau en hydroponie](src/content/blog/qualite-eau-peut-ruiner-culture-hydroponique.md) | Eau et nutriments | 7 | 10 |
| A07 | [consommation d'eau en hydroponie](src/content/blog/economiser-de-leau-grace-a-lhydroponie.md) | Durabilité | 3 | 5 |
| A08 | [maladies en hydroponie](src/content/blog/hydroponie-maladies-sans-terre-risques.md) | Prévention | 5 | 5 |
| A09 | [panne de pompe en hydroponie](src/content/blog/panne-de-pompe-culture-en-danger.md) | Prévention | 5 | 10 |
| A10 | [surveillance hydroponique](src/content/blog/detecter-probleme-avant-symptomes.md) | Pilotage | 3 | 2 |
| A11 | [automatisation hydroponique](src/content/blog/automatiser-sans-perdre-controle-hydroponie.md) | Pilotage | 3 | 2 |
| A12 | [hydroponie connectée](src/content/blog/pourquoi-un-simple-minuteur-ne-suffit-plus.md) | Technologie | 2 | 1 |
| A13 | [intelligence artificielle en hydroponie](src/content/blog/comprendre-architecture-ia-nexus.md) | Technologie | 5 | 0 |
| A14 | [vision par ordinateur en hydroponie](src/content/blog/la-vision-par-ordinateur-au-service-des-plantes.md) | Technologie | 2 | 1 |
| A15 | [algues en hydroponie](src/content/blog/algues-en-hydroponie.md) | Prévention | 3 | 7 |
| A16 | [engrais hydroponie](src/content/blog/engrais-en-hydroponie.md) | Eau et nutriments | 2 | 18 |

## Variantes du chapitre HydroGrow

Pour un nouvel article, prendre la variante la moins utilisée ([règle de choix et mode d'emploi](BLOG-CONSIGNES.md#le-chapitre-hydrogrow)), puis mettre à jour ce tableau.

| Variante | Utilisations | Articles |
|---|---|---|
| Étapes | 2 | A11, A03 |
| Déjà testé / au programme | 2 | A02, A07 |
| Questions du lecteur | 3 | A13, A04, A15 |
| Mise en situation | 2 | A09, A10 |
| Chronologie | 2 | A01, A12 |
| Avant / avec | 2 | A06, A05 |
| Duo | 3 | A08, A14, A16 |

## Fiches

### A01. Hydroponie ou culture en terre : rendement, eau et énergie

- **Adresse :** `/blog/pourquoi-passer-a-l-hydroponie/`
- **Description :** Hydroponie ou pleine terre : ce que disent les études sur le rendement et l'eau, le coût en énergie et les points à maîtriser avant de se lancer.
- **Mot-clé principal :** hydroponie ou culture en terre
- **Mots-clés secondaires :** culture hors-sol, rendement hydroponique, solution nutritive, DWC, NFT
- **Faire un lien ici quand :** on définit l'hydroponie ou on la compare à la pleine terre
- **Textes de lien :** hydroponie ou culture en terre ; la culture hors-sol
- **Variante HydroGrow :** Chronologie
- **Pointe vers :** A07, A03, A04, A05, A06 ; pages : `/about/`, `/pricing/`, `/contact/`
- **Reçoit de :** A07, A08
- **Sources :** [l'essai comparatif de Wang et al. (2023)](https://doi.org/10.3389/fpls.2023.1165856) ; [comparaison sur la laitue (Barbosa et al., 2015)](https://doi.org/10.3390/ijerph120606879) ; [University of Minnesota juge les herbes aromatiques, les légumes-feuilles et les cultures courtes particulièrement adaptés](https://extension.umn.edu/how/small-scale-hydroponics) ; [Oregon State University souligne que les canaux conviennent surtout aux plantes à cycle court ou à petites racines](https://extension.oregonstate.edu/catalog/pub/em9457) ; [en manquer favorise leur pourriture (University of Minnesota)](https://extension.umn.edu/how/small-scale-hydroponics) ; [Oregon State University indique que le NFT vertical peut nettement augmenter la densité de culture](https://extension.oregonstate.edu/catalog/pub/em9457)

### A02. Capteurs en hydroponie : les 5 données à surveiller

- **Adresse :** `/blog/5-donnees-a-surveiller-hydroponie/`
- **Description :** pH, EC, température de l'eau, niveau et climat : les 5 données à suivre avec des capteurs pour piloter une installation hydroponique.
- **Mot-clé principal :** capteurs hydroponie
- **Mots-clés secondaires :** paramètres à surveiller, pH, EC, température de l'eau, niveau du réservoir, climat de culture, tableau de bord
- **Faire un lien ici quand :** on parle de capteurs ou de mesures en général
- **Textes de lien :** les 5 données à surveiller ; les capteurs en hydroponie
- **Variante HydroGrow :** Déjà testé / au programme
- **Pointe vers :** A03, A04, A05, A07, A09, A10 ; pages : `/about/`, `/pricing/`, `/contact/`
- **Reçoit de :** A04, A05, A11
- **Sources :** [la disponibilité des nutriments (Penn State)](https://extension.psu.edu/hydroponics-systems-and-principles-of-plant-nutrition-essential-nutrients-function-deficiency-and-excess) ; [Oklahoma State University conseille un contrôle quotidien, à la même heure](https://extension.okstate.edu/fact-sheets/electrical-conductivity-and-ph-guide-for-hydroponics) ; [étalonnage avec des solutions de référence](https://extension.psu.edu/a-water-quality-toolkit-for-greenhouse-and-nursery-production)

### A03. pH en hydroponie : valeur idéale, tableau et réglage

- **Adresse :** `/blog/ph-en-hydroponie-pourquoi-quelques-dixiemes-changent-tout/`
- **Description :** pH idéal en hydroponie : tableau par culture, comment baisser ou monter le pH, et mesurer pour garder une solution stable.
- **Mot-clé principal :** pH en hydroponie
- **Mots-clés secondaires :** acidité de la solution, dérive du pH, alcalinité, étalonnage de sonde, valeur idéale du pH, tableau du pH par culture, baisser le pH, monter le pH, régulateur de pH automatique
- **Faire un lien ici quand :** on mentionne le pH ou l'acidité
- **Textes de lien :** pH en hydroponie ; pH (acidité de l'eau)
- **Variante HydroGrow :** Étapes
- **Pointe vers :** A06, A04, A11 ; pages : `/features/`, `/pricing/`, `/contact/`
- **Reçoit de :** A01, A02, A04, A06, A10, A12, A13, A14, A15, A16
- **Sources :** [Oklahoma State University recommande 5 à 6, souvent 5,5](https://extension.okstate.edu/fact-sheets/electrical-conductivity-and-ph-guide-for-hydroponics) ; [logarithmique, selon Penn State](https://extension.psu.edu/hydroponics-systems-and-principles-of-plant-nutrition-essential-nutrients-function-deficiency-and-excess) ; [University of Minnesota indique 5,4 à 7](https://extension.umn.edu/how/small-scale-hydroponics) ; [University of Kentucky retient 5,5 à 6,5](https://ccd.uky.edu/sites/default/files/2025-06/ccd-ta-01_monitoring-ph-ec.pdf) ; [tableau des cultures hydroponiques d'Oklahoma State University](https://extension.okstate.edu/fact-sheets/electrical-conductivity-and-ph-guide-for-hydroponics) ; [un essai sur sept variétés de laitue, en NFT sous climat subtropical](https://doi.org/10.56093/ijas.v96i2.169868) ; [peu alcaline voit son pH changer facilement](https://extension.psu.edu/hydroponics-systems-and-principles-of-plant-nutrition-essential-nutrients-function-deficiency-and-excess) ; [University of Minnesota](https://extension.umn.edu/how/small-scale-hydroponics) ; [de l'acide sulfurique ou nitrique pour réduire l'alcalinité (Purdue)](https://www.extension.purdue.edu/extmedia/HO/HO-242-W.pdf) ; [un essai en table à marées (Singh et al., 2019)](https://doi.org/10.2478/johr-2019-0004) ; [Étalonnez le pH-mètre avec des solutions de référence](https://extension.psu.edu/a-water-quality-toolkit-for-greenhouse-and-nursery-production)

### A04. EC en hydroponie : valeurs idéales et tableau par culture

- **Adresse :** `/blog/ec-en-hydroponie-plus-de-nutriments-ne-veut-pas-dire-plus-de-croissance/`
- **Description :** EC en hydroponie : valeurs idéales par culture, calcul de la dose d'engrais, EC de l'eau du robinet et lecture des mesures.
- **Mot-clé principal :** EC en hydroponie
- **Mots-clés secondaires :** conductivité électrique, concentration en nutriments, sur-fertilisation, stress osmotique, mS/cm, dS/m, tableau EC par culture, calcul de la dose d'engrais, EC de l'eau du robinet, pH et EC
- **Faire un lien ici quand :** on mentionne l'EC ou le dosage des engrais
- **Textes de lien :** EC en hydroponie ; EC (concentration en nutriments)
- **Variante HydroGrow :** Questions du lecteur
- **Pointe vers :** A03, A06, A02, A16 ; pages : `/pricing/`, `/contact/`
- **Reçoit de :** A01, A02, A03, A06, A10, A12, A13, A14, A16
- **Sources :** [tableau des cultures hydroponiques d'Oklahoma State University](https://extension.okstate.edu/fact-sheets/electrical-conductivity-and-ph-guide-for-hydroponics) ; [University of Kentucky indique ainsi, pour la plupart des plantes en serre](https://ccd.uky.edu/sites/default/files/2025-06/ccd-ta-01_monitoring-ph-ec.pdf) ; [deux unités équivalentes](https://extension.psu.edu/a-water-quality-toolkit-for-greenhouse-and-nursery-production) ; [les différents sels n'y contribuent pas de la même façon](https://ccd.uky.edu/sites/default/files/2025-06/ccd-ta-01_monitoring-ph-ec.pdf) ; [faire flétrir les plantes alors qu'elles sont arrosées (Penn State)](https://extension.psu.edu/hydroponics-systems-and-principles-of-plant-nutrition-essential-nutrients-function-deficiency-and-excess) ; [décrite par Oklahoma State University](https://extension.okstate.edu/fact-sheets/electrical-conductivity-and-ph-guide-for-hydroponics) ; [Purdue relie cette valeur à la concentration en azote](https://www.extension.purdue.edu/extmedia/HO/HO-286-w.pdf) ; [L'eau claire a sa propre EC, qui ne compte pas comme fertilisation (University of New Hampshire)](https://extension.unh.edu/resource/calculators-monitoring-and-adjusting-water-soluble-fertilizer) ; [ajuster la recette à ce que l'eau apporte déjà (Penn State)](https://extension.psu.edu/hydroponics-systems-nutrient-solution-programs-and-recipes)

### A05. Température de l'eau en hydroponie : pourquoi la surveiller ?

- **Adresse :** `/blog/pourquoi-surveiller-temperature-eau-hydroponie/`
- **Description :** Température de l'eau en hydroponie : effet sur les racines et l'oxygène dissous, repères à adapter et intérêt de la mesure continue.
- **Mot-clé principal :** température de l'eau en hydroponie
- **Mots-clés secondaires :** oxygène dissous, zone racinaire, sonde de température, baisser la température de l'eau, refroidisseur
- **Faire un lien ici quand :** on parle de chaleur, d'oxygène ou de santé des racines
- **Textes de lien :** température de l'eau en hydroponie ; l'oxygène dissous
- **Variante HydroGrow :** Avant / avec
- **Pointe vers :** A08, A09, A02 ; pages : `/pricing/`, `/contact/`
- **Reçoit de :** A01, A02, A08, A09, A10, A13, A15
- **Sources :** [plus l'eau se réchauffe, moins elle contient d'oxygène dissous (USGS)](https://www.usgs.gov/water-science-school/science/dissolved-oxygen-and-water) ; [Oklahoma State University situe l'optimum autour de 22 à 24 °C](https://extension.okstate.edu/fact-sheets/electrical-conductivity-and-ph-guide-for-hydroponics) ; [Le guide de University of Kentucky pour les serres](https://ccd.uky.edu/sites/default/files/2025-06/ccd-ta-01_monitoring-ph-ec.pdf) ; [une étude sur la laitue rouge (Levine et al., 2023)](https://doi.org/10.1093/aob/mcad127) ; [certaines pourritures des racines](https://doi.org/10.1590/S0100-54052006000400001) ; [la solution est sensible à la température ambiante (Oregon State University)](https://extension.oregonstate.edu/catalog/pub/em9457) ; [conserve mieux la chaleur que le NFT](https://extension.okstate.edu/fact-sheets/principles-of-small-scale-aquaponics) ; [guide hydroponique de l'University of Hawaii](https://www.ctahr.hawaii.edu/oc/freepubs/pdf/vc-1.pdf) ; [un essai d'été sur laitue, en serre près de Pékin](https://doi.org/10.3390/agronomy15122768) ; [envelopper les tuyaux de deux couches de toile de jute mouillée](https://doi.org/10.3389/fpls.2024.1340641)

### A06. Qualité de l'eau en hydroponie : les points à analyser

- **Adresse :** `/blog/qualite-eau-peut-ruiner-culture-hydroponique/`
- **Description :** Qualité de l'eau en hydroponie : pH, EC, alcalinité, dureté et ions à connaître avant de préparer la solution nutritive.
- **Mot-clé principal :** qualité de l'eau en hydroponie
- **Mots-clés secondaires :** analyse d'eau, alcalinité, dureté, bicarbonates, sodium, eau de pluie, eau du robinet, chlore et chloramine, changer l'eau, vidange
- **Faire un lien ici quand :** on parle de l'eau de départ ou de la recette nutritive
- **Textes de lien :** qualité de l'eau en hydroponie ; analyse de l'eau
- **Variante HydroGrow :** Avant / avec
- **Pointe vers :** A03, A04, A07, A08, A16 ; pages : `/pricing/`, `/contact/`
- **Reçoit de :** A01, A03, A04, A07, A08, A15, A16
- **Sources :** [Penn State conseille une analyse complète dans un laboratoire accrédité](https://extension.psu.edu/a-water-quality-toolkit-for-greenhouse-and-nursery-production) ; [Oregon State University liste les éléments à faire analyser dans une eau d'irrigation](https://extension.oregonstate.edu/sites/extd8/files/catalog/auto/EM9522.pdf) ; [gêne l'absorption du potassium, du calcium et du magnésium](https://extension.psu.edu/hydroponics-systems-and-principles-of-plant-nutrition-essential-nutrients-function-deficiency-and-excess) ; [Oklahoma State University publie des valeurs acceptables dans l'eau de départ](https://extension.okstate.edu/fact-sheets/electrical-conductivity-and-ph-guide-for-hydroponics) ; [Oklahoma State University prévoit de remplir le bac avec de l'eau du robinet ou filtrée](https://extension.okstate.edu/fact-sheets/electrical-conductivity-and-ph-guide-for-hydroponics) ; [questions-réponses de l'agence américaine de l'environnement (EPA)](https://www.mawc.org/sites/default/files/chloramine_general_facts.pdf) ; [surveiller l'eau et, si nécessaire, la traiter](https://doi.org/10.3390/ijerph120707457) ; [Solution neuve tous les 7 à 10 jours (Purdue)](https://www.extension.purdue.edu/extmedia/HO/HO-286-w.pdf) ; [Rarement en cours de culture (University of Minnesota)](https://extension.umn.edu/how/small-scale-hydroponics) ; [Toutes les trois cultures au plus tard](https://www.ctahr.hawaii.edu/Hawaii/downloads/Three_Non-circulating_Hydroponic_Methods_for_Growing_lettuce.pdf)

### A07. Hydroponie et eau : quelle économie peut-on vraiment attendre ?

- **Adresse :** `/blog/economiser-de-leau-grace-a-lhydroponie/`
- **Description :** Consommation d'eau en hydroponie : ce que le circuit fermé permet d'économiser, les pertes qui restent et comment les mesurer.
- **Mot-clé principal :** consommation d'eau en hydroponie
- **Mots-clés secondaires :** économie d'eau, circuit fermé, recirculation, évaporation, bilan hydrique
- **Faire un lien ici quand :** on parle d'économie d'eau, de fuites ou de vidanges
- **Textes de lien :** consommation d'eau en hydroponie ; le circuit fermé
- **Variante HydroGrow :** Déjà testé / au programme
- **Pointe vers :** A01, A06, A09, A15 ; pages : `/pricing/`, `/contact/`
- **Reçoit de :** A01, A02, A06
- **Sources :** [comparaison sur la laitue (Barbosa et al., 2015)](https://doi.org/10.3390/ijerph120606879) ; [Oklahoma State University estime les pertes à environ 1 à 5 % par jour](https://extension.okstate.edu/fact-sheets/principles-of-small-scale-aquaponics) ; [Oklahoma State University conseille un remplacement complet toutes les deux semaines](https://extension.okstate.edu/fact-sheets/electrical-conductivity-and-ph-guide-for-hydroponics) ; [University of Minnesota juge qu'une culture courte comme la laitue peut s'en passer dans un petit système](https://extension.umn.edu/how/small-scale-hydroponics) ; [Oklahoma State University recommande de vérifier qu'elle convient](https://extension.okstate.edu/fact-sheets/principles-of-small-scale-aquaponics)

### A08. Maladies en hydroponie : sans terre, mais pas sans risques

- **Adresse :** `/blog/hydroponie-maladies-sans-terre-risques/`
- **Description :** Maladies en hydroponie : les sources de contamination qui subsistent sans sol, les signes sur les racines et les gestes de prévention.
- **Mot-clé principal :** maladies en hydroponie
- **Mots-clés secondaires :** contamination, racines brunes, hygiène, ravageurs, pathogènes
- **Faire un lien ici quand :** on parle de santé des plantes ou d'hygiène
- **Textes de lien :** maladies en hydroponie ; la prévention sanitaire
- **Variante HydroGrow :** Duo
- **Pointe vers :** A01, A06, A05, A10, A14, A15 ; pages : `/pricing/`, `/contact/`
- **Reçoit de :** A05, A06, A10, A14, A15
- **Sources :** [une revue scientifique (Sutton et al., 2006)](https://doi.org/10.1590/S0100-54052006000400001) ; [les maladies les plus courantes comprenaient l'oïdium, le mildiou et les pourritures des racines (University of Minnesota)](https://extension.umn.edu/how/small-scale-hydroponics) ; [prévention recommandée par l'University of Minnesota](https://extension.umn.edu/how/small-scale-hydroponics) ; [facteurs étudiés dans la progression de la maladie](https://doi.org/10.1590/S0100-54052006000400001) ; [la qualité microbiologique de l'eau doit être suivie](https://doi.org/10.3390/ijerph120707457)

### A09. Panne de pompe en hydroponie : quel délai avant le danger ?

- **Adresse :** `/blog/panne-de-pompe-culture-en-danger/`
- **Description :** Panne de pompe en hydroponie : délai avant danger, quelle pompe choisir (eau ou air) et cultiver sans pompe avec la méthode Kratky.
- **Mot-clé principal :** panne de pompe en hydroponie
- **Mots-clés secondaires :** NFT, alimentation de secours, maintenance, débit, irrigation, pompe à eau, pompe à air, choisir sa pompe, hydroponie sans pompe, méthode Kratky
- **Faire un lien ici quand :** on parle de pompe, de coupure ou de fiabilité
- **Textes de lien :** panne de pompe en hydroponie
- **Variante HydroGrow :** Mise en situation
- **Pointe vers :** A05, A12, A13, A15 ; pages : `/pricing/`, `/contact/`
- **Reçoit de :** A02, A05, A07, A12, A15
- **Sources :** [une coupure de courant ou une panne de pompe peut entraîner un flétrissement immédiat (Oregon State University)](https://extension.oregonstate.edu/catalog/pub/em9457) ; [les systèmes qui dépendent de pompes privent les plantes d'eau en cas de panne, et elles peuvent sécher vite (University of Minnesota)](https://extension.umn.edu/how/small-scale-hydroponics) ; [eau chaude contient moins d'oxygène dissous (USGS)](https://www.usgs.gov/water-science-school/science/dissolved-oxygen-and-water) ; [maintenir une pente d'au moins 2 %](https://extension.oregonstate.edu/catalog/pub/em9457) ; [brasse le réservoir d'une culture en eau profonde (Oregon State University)](https://extension.oregonstate.edu/catalog/pub/em-9455-hydro-hints-deep-water-culture) ; [La courbe du fabricant montre ce qu'elle débite selon ces conditions (Oregon State University)](https://extension.oregonstate.edu/catalog/em-9713-saving-water-saving-energy) ; [des spécialistes de l'University of Minnesota ont jugé idéal pour la laitue un débit d'environ 0,25 à 0,3 L par minute](https://extension.umn.edu/how/small-scale-hydroponics) ; [les sels d'engrais peuvent corroder certains matériaux (Penn State)](https://extension.psu.edu/hydroponics-systems-nutrient-solution-programs-and-recipes) ; [méthode décrite par B. Kratky (University of Hawaii)](https://www.ctahr.hawaii.edu/Hawaii/downloads/Three_Non-circulating_Hydroponic_Methods_for_Growing_lettuce.pdf) ; [son guide pour producteurs](https://www.ctahr.hawaii.edu/oc/freepubs/pdf/vc-1.pdf)

### A10. Surveillance hydroponique : agir avant les symptômes

- **Adresse :** `/blog/detecter-probleme-avant-symptomes/`
- **Description :** Surveillance hydroponique : comment les tendances de pH, EC, niveau et température permettent d'inspecter avant les symptômes visibles.
- **Mot-clé principal :** surveillance hydroponique
- **Mots-clés secondaires :** détection précoce, alertes, tendances, anomalie, score de risque
- **Faire un lien ici quand :** on parle d'alertes ou d'anticipation
- **Textes de lien :** surveillance hydroponique ; repérer un problème avant les symptômes
- **Variante HydroGrow :** Mise en situation
- **Pointe vers :** A04, A03, A05, A08, A13 ; pages : `/pricing/`, `/contact/`
- **Reçoit de :** A02, A08, A14
- **Sources :** [vérifier le pH et l'EC chaque jour](https://extension.okstate.edu/fact-sheets/electrical-conductivity-and-ph-guide-for-hydroponics) ; [examiner les feuilles et les racines à la recherche de carences, de mildiou ou de pourriture](https://extension.umn.edu/how/small-scale-hydroponics)

### A11. Automatisation hydroponique : garder le contrôle

- **Adresse :** `/blog/automatiser-sans-perdre-controle-hydroponie/`
- **Description :** Automatisation hydroponique : une méthode progressive, des capteurs aux actionneurs, avec des seuils révisables et des garde-fous.
- **Mot-clé principal :** automatisation hydroponique
- **Mots-clés secondaires :** actionneurs, seuils, garde-fous, dosage, alertes
- **Faire un lien ici quand :** on parle d'automatiser une action
- **Textes de lien :** automatisation hydroponique ; des garde-fous
- **Variante HydroGrow :** Étapes
- **Pointe vers :** A02, A12, A13 ; pages : `/pricing/`, `/contact/`
- **Reçoit de :** A03, A12, A13
- **Sources :** [Oklahoma State University conseille d'ajouter le correcteur lentement et d'attendre plusieurs minutes avant d'en remettre](https://extension.okstate.edu/fact-sheets/electrical-conductivity-and-ph-guide-for-hydroponics) ; [la gestion manuelle du pH et de l'EC prend beaucoup de temps ; un suivi automatisé économise du travail et limite les erreurs (Oklahoma State University)](https://extension.okstate.edu/fact-sheets/electrical-conductivity-and-ph-guide-for-hydroponics)

### A12. Hydroponie connectée : pourquoi un minuteur ne suffit plus

- **Adresse :** `/blog/pourquoi-un-simple-minuteur-ne-suffit-plus/`
- **Description :** Hydroponie connectée : les limites du minuteur et ce qu'apportent capteurs, objets connectés et pilotage local face aux pannes.
- **Mot-clé principal :** hydroponie connectée
- **Mots-clés secondaires :** IoT, objets connectés, edge computing, mode hors ligne, Raspberry Pi, isolation galvanique, pompes péristaltiques
- **Faire un lien ici quand :** on parle d'objets connectés, de minuteur ou de fonctionnement hors ligne
- **Textes de lien :** hydroponie connectée ; les limites du minuteur
- **Variante HydroGrow :** Chronologie
- **Pointe vers :** A09, A03, A04, A13, A11 ; pages : `/about/`, `/pricing/`, `/contact/`
- **Reçoit de :** A09, A11
- **Sources :** [disponibilité des nutriments (Penn State)](https://extension.psu.edu/hydroponics-systems-and-principles-of-plant-nutrition-essential-nutrients-function-deficiency-and-excess)

### A13. IA en hydroponie : comment Nexus est conçu pour décider

- **Adresse :** `/blog/comprendre-architecture-ia-nexus/`
- **Description :** Intelligence artificielle en hydroponie : comment Pulse, Orbit, Nexus et Argos sont conçus pour surveiller, anticiper, arbitrer et observer.
- **Mot-clé principal :** intelligence artificielle en hydroponie
- **Mots-clés secondaires :** Nexus, Pulse, Orbit, Argos, Atlas, Echo, Edgia, Edge AI, score de confiance
- **Faire un lien ici quand :** on mentionne l'IA ou Nexus
- **Textes de lien :** intelligence artificielle en hydroponie ; l'IA Nexus
- **Variante HydroGrow :** Questions du lecteur
- **Pointe vers :** A03, A05, A04, A11, A14 ; pages : `/pricing/`, `/contact/`
- **Reçoit de :** A09, A10, A11, A12, A14
- **Sources :** aucune

### A14. Vision par ordinateur en hydroponie : au quotidien

- **Adresse :** `/blog/la-vision-par-ordinateur-au-service-des-plantes/`
- **Description :** Vision par ordinateur en hydroponie : ce que la caméra HydroGrow prévoit de vous montrer, et une routine d'observation à lancer dès maintenant.
- **Mot-clé principal :** vision par ordinateur en hydroponie
- **Mots-clés secondaires :** caméra, time-lapse, chlorose, flétrissement, score de santé, routine d'observation, Argos
- **Faire un lien ici quand :** on parle de caméra, d'images, d'observation ou de l'aspect des feuilles
- **Textes de lien :** vision par ordinateur ; la caméra de suivi
- **Variante HydroGrow :** Duo
- **Pointe vers :** A03, A04, A08, A10, A13 ; pages : `/pricing/`, `/contact/`
- **Reçoit de :** A08, A13
- **Sources :** [une étude de référence sur la détection de maladies (Mohanty et al., 2016)](https://doi.org/10.3389/fpls.2016.01419)

### A15. Algues en hydroponie : les comprendre et les éviter

- **Adresse :** `/blog/algues-en-hydroponie/`
- **Description :** Algues en hydroponie : pourquoi elles apparaissent dans le réservoir, ce qu'elles coûtent à la culture et les gestes simples pour les prévenir.
- **Mot-clé principal :** algues en hydroponie
- **Mots-clés secondaires :** réservoir opaque, lumière, nettoyage entre deux cultures, algicides, clarification UV, eau oxygénée
- **Faire un lien ici quand :** on parle d'algues, de réservoir couvert, de lumière sur la solution ou de nettoyage du circuit
- **Textes de lien :** algues en hydroponie ; les algues qui encrassent le circuit
- **Variante HydroGrow :** Questions du lecteur
- **Pointe vers :** A09, A05, A08, A03, A06 ; pages : `/pricing/`, `/contact/`
- **Reçoit de :** A07, A08, A09
- **Sources :** [UConn rappelle que les algues ont besoin d'eau, de lumière et d'éléments minéraux pour pousser](https://ipm.cahnr.uconn.edu/managing-algae-in-the-greenhouse/) ; [Oklahoma State University note qu'une eau peu profonde et stagnante, riche en nutriments, favorise leur croissance](https://extension.okstate.edu/fact-sheets/algae-control-for-greenhouse-production) ; [UConn signale que des algues abondantes sur les allées présentent un risque de chute pour les personnes qui y travaillent](https://ipm.cahnr.uconn.edu/managing-algae-in-the-greenhouse/) ; [Oklahoma State University conseille de couvrir les bacs hydroponiques d'un couvercle ou d'un plastique noir](https://extension.okstate.edu/fact-sheets/algae-control-for-greenhouse-production) ; [L'University of Minnesota cite des désinfectants à base de peroxyde d'hydrogène et d'acide peracétique](https://extension.umn.edu/how/small-scale-hydroponics) ; [en eau profonde, sur laitue (Lau et Mattson, 2021)](https://doi.org/10.3390/horticulturae7050106) ; [en table à marées, sur laitue et basilic (Hendrickson et al., 2022)](https://doi.org/10.3390/horticulturae8070569)

### A16. Engrais hydroponie : quel engrais choisir et doser

- **Adresse :** `/blog/engrais-en-hydroponie/`
- **Description :** Engrais pour hydroponie : tableaux minéral, organique, liquide ou poudre, dosage à partir de l'EC et critères de choix, sans marque ni jargon.
- **Mot-clé principal :** engrais hydroponie (variantes : engrais pour hydroponie, engrais pour l'hydroponie)
- **Mots-clés secondaires :** dosage engrais hydroponie, engrais liquide hydroponie, engrais liquide pour hydroponie, engrais minéral, engrais bio, engrais organique, engrais naturel hydroponie, choisir ses engrais, NPK, solution mère, calcium et magnésium, stockage
- **Faire un lien ici quand :** on parle de choisir, comparer, doser, préparer ou stocker des engrais
- **Textes de lien :** engrais en hydroponie ; choisir ses engrais
- **Variante HydroGrow :** Duo
- **Pointe vers :** A04 (deux fois), A03, A06 ; pages : `/pricing/`, `/features/`, `/contact/`
- **Reçoit de :** A04 (fin du premier paragraphe sous « Ce que l'EC mesure »), A06 (section sur le prélèvement)
- **Sources :** [une fiche d'Ohio State University sur la tomate sous serre](https://cfaes.osu.edu/fact-sheet/hydroponic-nutrient-solution-optimized-greenhouse-tomato-production) ; [University of Hawaii (Kratky, VC-7) : azote ammoniacal, rapport nitrate/ammonium, solutions mères](https://www3.ctahr.hawaii.edu/oc/freepubs/pdf/vc-7.pdf) ; [Penn State Extension : engrais complet, qualité serre, concentrations des solutions mères](https://extension.psu.edu/hydroponics-systems-nutrient-solution-programs-and-recipes) ; [lecture d'une étiquette (Clemson)](https://hgic.clemson.edu/factsheet/reading-a-fertilizer-label/) ; [University of New Hampshire, « Hydroponics at Home » (2023) : liquide ou sec, un ou deux flacons, organique](https://extension.unh.edu/resource/hydroponics-home) ; [UF/IFAS : engrais minéraux et organiques, stockage](https://edis.ifas.ufl.edu/publication/AG494/pdf) ; [Cornell (Mattson et Peters) : cuves séparées, azote de la laitue](https://hort.cornell.edu/greenhouse/crops/factsheets/hydroponic-recipes.pdf) ; [laitue (Chowdhury et al., 2024)](https://www.frontiersin.org/journals/plant-science/articles/10.3389/fpls.2024.1401089/full) ; [laitue en NFT (Alkaabi et al., 2025)](https://pure.psu.edu/en/publications/vertical-hydroponic-lettuce-impact-of-organic-nutrients-on-antiox/) ; [laitue en substrat (Son et al., 2026)](https://www.frontiersin.org/journals/plant-science/articles/10.3389/fpls.2026.1785126/full) ; [laitue en NFT (Hooks et al., 2022)](https://www.maxapress.com/article/doi/10.48130/TIH-2022-0001) ; [règlement (UE) 2018/848, annexe II, partie I (texte lu sur legislation.gov.uk)](https://www.legislation.gov.uk/eur/2018/848/data.html)

## Pages du site à cibler

| Adresse | Faire un lien quand |
|---|---|
| `/features/` | on présente ce que la solution est conçue pour faire |
| `/pricing/` | on cite une formule, un pack ou un capteur inclus |
| `/contact/` | on invite à être informé du lancement |
| `/about/` | on parle de l'histoire du projet ou de l'équipe |
