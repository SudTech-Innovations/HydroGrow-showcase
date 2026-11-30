---
_schema: default
date: 2025-11-15T00:00:00Z
updated: 2026-11-30
title: "IA en hydroponie : comment Nexus est conçu pour décider"
tags:
  - intelligence artificielle
  - technologie
  - innovation
author: Nicolas Vinckier
thumb_image:
  image: /images/blog/hydroponie-ia-nexus.webp
  image_alt: "Boîtier gris à diode verte relié par des câbles noirs, sur une table en bois entre des feuilles de laitue"
featured_image:
  image: /images/blog/hydroponie-ia-nexus.webp
  image_alt: "Boîtier gris à diode verte relié par des câbles noirs, sur une table en bois entre des feuilles de laitue"
seo:
  page_description: "Intelligence artificielle en hydroponie : comment Pulse, Orbit, Nexus et Argos sont conçus pour surveiller, anticiper, arbitrer et observer."
  canonical_url:
  featured_image: /images/blog/hydroponie-ia-nexus.webp
  featured_image_alt: "Boîtier gris à diode verte relié par des câbles noirs, sur une table en bois entre des feuilles de laitue"
  author_twitter_handle:
  open_graph_type: article
  no_index: false
draft: false
---

En hydroponie, l'intelligence artificielle touche à du vivant : une erreur de dosage ne s'annule pas d'un clic, et une solution nutritive (l'eau enrichie qui alimente les plantes) trop concentrée peut compromettre une récolte.

C'est pourquoi **HydroGrow** ne prévoit pas une seule intelligence artificielle, mais une **tétrade d'IA** : Pulse, Orbit, Nexus et Argos, chacun ayant son rôle. Elle fait partie d'**Edgia**, notre IA conçue pour s'exécuter sur place (*Edge AI*). Un duo, Atlas et Echo, est prévu à ses côtés. Voici l'architecture sur laquelle nous travaillons.

## Quatre rôles, et un duo à vos côtés

**Pulse** veille au court terme. Il est prévu pour corriger les dérives du [pH (acidité de l'eau)](/blog/ph-en-hydroponie-pourquoi-quelques-dixiemes-changent-tout/), compenser l'eau évaporée et rythmer l'arrosage. Si la [température de l'eau](/blog/pourquoi-surveiller-temperature-eau-hydroponie/) dépasse le seuil fixé (par exemple 26 °C), il doit donner l'alerte. Sa priorité : protéger la culture.

**Orbit** joue le rôle d'agronome stratège sur tout le cycle d'un lot. Il visera le rendement et la qualité en ajustant la lumière reçue chaque jour et l'[EC (concentration en nutriments)](/blog/ec-en-hydroponie-plus-de-nutriments-ne-veut-pas-dire-plus-de-croissance/) selon le stade, puis affinera la date de récolte avec Argos.

**Argos** sera l'œil de l'ensemble : des agents d'analyse d'images chargés de repérer par caméra les carences, les brûlures d'engrais, les ravageurs et les moisissures, de suivre la surface couverte par le feuillage et d'estimer la maturité. Son diagnostic restera à confirmer sur place.

**Nexus** est l'arbitre. Il doit départager les demandes d'Orbit, de Pulse, d'Argos et d'Echo, puis envoyer les ordres au matériel et les consigner dans un journal. Il est conçu en deux parties :

- **une partie cognitive**, qui analyse les situations où plusieurs besoins s'opposent et formule ses raisons en langage clair ;
- **une partie déterministe**, faite de règles strictes (seuils de pH, durée maximale d'injection, pompe bloquée si le niveau est bas), prévue pour prendre le relais si l'IA tarde ou tombe en panne.

**Atlas** analysera les mesures, les événements climatiques, les récoltes et vos retours, pour chercher des liens, affiner les fiches des espèces et conseiller Nexus, Orbit et Pulse.

**Echo** sera votre interlocuteur : il répondra à vos questions, expliquera les choix du système et transmettra vos demandes à Nexus.

## Un exemple d'arbitrage

| Situation | Proposition | Décision prévue |
|---|---|---|
| Orbit veut pousser la culture, Pulse détecte un manque d'eau | Augmenter les apports | La protection de la culture passe avant l'optimisation |
| Orbit suggère une EC de 3,5 mS/cm, limite réglée à 3 | Augmenter le dosage | Ordre bloqué |

Les valeurs de ce tableau sont des exemples de réglage, pas des recommandations pour votre culture.

## Des garde-fous contre les erreurs

Les IA génératives, capables de produire du texte, peuvent inventer des faits : on parle d'« hallucinations ». Pour une culture, c'est inacceptable. **Edgia** prévoit donc que, sous un **seuil de confiance** fixé à l'avance, la proposition soit rejetée au profit des règles de la partie déterministe. Nexus s'appuiera aussi sur un **score de confiance** (une note qui exprime à quel point une proposition est jugée sûre) et sur des **garde-fous biologiques**, des limites fixes inscrites dans le programme.

Un score élevé n'est pas une preuve. Il s'ajoute aux limites fixes et à votre contrôle, sans les remplacer.

## Ce dont l'IA a besoin

La qualité d'un conseil dépend de ce qu'on lui fournit :

- des sondes entretenues et étalonnées ;
- l'espèce cultivée, son stade et le type de système ;
- les interventions notées : appoint, vidange, changement de recette ;
- des limites adaptées à votre culture et revues à chaque étape.

Une mesure fausse peut conduire à une proposition fausse, même avec un bon modèle.

Gardez aussi une trace des propositions refusées et de leur raison. Elle permet de voir si une limite est trop stricte, si une sonde dérive ou si le conseil ne correspond pas à votre conduite de culture.

## Les questions à poser à un outil

Avant de confier un dosage à une IA, quelle qu'elle soit, vérifiez :

1. Pouvez-vous voir la raison d'une proposition ?
2. Les actions sont-elles limitées et enregistrées ?
3. Pouvez-vous refuser ou arrêter une action à tout moment ?
4. Que se passe-t-il si un capteur tombe en panne ou si la connexion est coupée ?

Commencez par comparer les conseils à vos propres décisions, sans action automatique. Cette période d'observation montre où l'outil se trompe. Demandez enfin où sont stockées les données de votre exploitation, qui peut y accéder et comment les récupérer.

L'idée n'est pas de confier votre culture à un système opaque, mais de combiner des agents qui se contrôlent pendant que vous gardez la main : c'est notre approche de l'[automatisation hydroponique](/blog/automatiser-sans-perdre-controle-hydroponie/). Avec Argos, elle s'appuiera aussi, à terme, sur la [vision par ordinateur](/blog/la-vision-par-ordinateur-au-service-des-plantes/).

## HydroGrow et Nexus : vos questions sans détour

**Nexus fonctionne-t-il déjà ?**\
Pas encore. En revanche, une première version du logiciel a affiché des mesures, tracé leur historique, émis des alertes et tenu un carnet de culture.

**De quoi va-t-il se nourrir ?**\
De mesures réelles. La température de l'eau, le niveau et le climat ont déjà été relevés par des capteurs. Le pH et l'EC se saisissaient à la main, en attendant les sondes prévues.

**Sera-t-il seul dans son coin ?**\
Non : capteurs, boîtier de contrôle, application et IA sont pensés comme un même ensemble, avec une caméra et un pilotage sur place envisagés dans les [formules et packs](/pricing/).

**Est-ce figé ?**\
Pas du tout. Nous retravaillons la méthode et le code, et cette architecture peut encore évoluer.

Curieux de voir Nexus prendre vie ? [Être informé du lancement](/contact/).
