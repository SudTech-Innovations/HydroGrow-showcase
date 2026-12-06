---
_schema: default
title: Tarifs
seo:
  page_description: Formules logicielles et packs matériel prévus par HydroGrow pour l'hydroponie professionnelle. Les tarifs seront annoncés au lancement.
  canonical_url:
  featured_image:
  featured_image_alt:
  author_twitter_handle:
  open_graph_type:
  no_index: false
content_blocks:
  - _name: global/simple-hero
    title: Une offre modulable, pensée pour les professionnels
    description: >-
      Un pack matériel pour mesurer et agir, une formule logicielle pour suivre et décider. HydroGrow est en cours de développement : voici les offres envisagées. **Les tarifs seront annoncés au lancement.**
  - _name: global/pricing-plans
    title: "Deux briques, "
    title_suffix: une installation pilotée
    description: >-
      Choisissez la formule logicielle qui correspond à votre organisation, puis le pack matériel adapté à votre niveau d'automatisation.
    catalogs:
      - key: logiciel
        label: Formules logicielles
        hint: Application, alertes et IA
        icon: ph-app-window
        note: Les packs Essentiel et Confort se combinent avec la formule de votre choix. Le Pack Total IA inclut un an d'Agronome Pro.
        plans:
          - name: Germination
            icon: ph-plant
            audience: Pour découvrir
            description: Prendre en main l'outil et suivre ses cultures manuellement.
            features:
              - Carnet de culture numérique
              - Base de connaissances plantes
              - Accès à la communauté
            button:
              text: En savoir plus
              link: /contact/?sujet=question
          - name: Cultivateur
            icon: ph-plugs-connected
            audience: Pour une installation
            highlight: true
            description: Connecter et automatiser une première installation.
            includes: Germination
            features:
              - 1 installation connectée
              - Suivi en direct de l'acidité (pH) et des nutriments (EC)
              - Alertes sur mobile
              - Mode hors-ligne
              - Historique sur 30 jours
              - Automatisation simple
            button:
              text: Être informé du lancement
              link: /contact/?sujet=lancement
          - name: Agronome Pro
            icon: ph-buildings
            audience: Pour plusieurs sites
            description: Producteurs, fermes urbaines et gestion de plusieurs sites.
            includes: Cultivateur
            features:
              - Installations illimitées
              - Gestion par parcelles
              - IA Nexus (conseils d'optimisation)
              - Export des données (CSV, API)
              - Gestion d'équipe et rôles
              - Support prioritaire
            button:
              text: Contacter l'équipe
              link: /contact/?sujet=projet
      - key: materiel
        label: Packs matériel
        hint: Capteurs et boîtier de contrôle
        icon: ph-cpu
        note: Tous les packs sont prévus pour être livrés pré-assemblés et calibrés.
        plans:
          - name: Pack Essentiel
            icon: ph-gauge
            audience: Pour surveiller
            description: Suivre l'acidité (pH), les nutriments (EC), la température et le niveau d'eau.
            features:
              - Sonde pH et EC professionnelle
              - Capteur de température de l'eau
              - Capteur de niveau d'eau
              - Contrôle de la pompe d'irrigation
              - Boîtier protégé contre l'eau et la poussière (IP65)
            button:
              text: Être informé
              link: /contact/?sujet=lancement
          - name: Pack Confort
            icon: ph-sliders-horizontal
            audience: Pour automatiser
            highlight: true
            description: L'autonomie au quotidien, avec la régulation du pH.
            includes: le Pack Essentiel
            features:
              - Capteurs d'air (température, humidité, lumière)
              - Pompes de régulation du pH
              - Dosage automatique des nutriments
              - Relais pour éclairage LED
            button:
              text: Être informé
              link: /contact/?sujet=lancement
          - name: Pack Total IA
            icon: ph-camera
            audience: Pour tout suivre
            description: Le suivi complet, avec caméra et analyse de santé des plantes.
            includes: le Pack Confort
            features:
              - Capteur de CO2 et mesure du débit d'eau
              - Caméra IA (accéléré, suivi de santé)
              - Sondes isolées électriquement (isolation galvanique)
              - Abonnement Agronome Pro (1 an)
              - Garantie 3 ans
            button:
              text: Nous contacter
              link: /contact/?sujet=projet
  - _name: global/pricing-matrix
    title: "Comparer "
    title_suffix: en détail
    description: >-
      Le contenu prévu de chaque offre, ligne par ligne.
    note: Contenu prévu, susceptible d'évoluer d'ici le lancement.
    remove_top_padding: true
    tables:
      - key: logiciel
        label: Formules logicielles
        columns: [Germination, Cultivateur, Agronome Pro]
        highlight: 1
        groups:
          - label: Suivi des cultures
            icon: ph-notebook
            rows:
              - label: Carnet de culture numérique
                values: [true, true, true]
              - label: Base de connaissances plantes
                values: [true, true, true]
              - label: Accès à la communauté
                values: [true, true, true]
              - label: Connexion des capteurs
                values: [false, true, true]
              - label: Suivi en direct du pH et de l'EC
                values: [false, true, true]
              - label: Historique des mesures
                values: [false, "30 jours", true]
          - label: Alertes et automatisation
            icon: ph-bell-ringing
            rows:
              - label: Alertes sur mobile
                values: [false, true, true]
              - label: Mode hors-ligne
                hint: Régulation et mesures sans connexion
                values: [false, true, true]
              - label: Automatisation simple
                values: [false, true, true]
              - label: Connexion de votre propre matériel
                hint: Identifiants MQTT (Arduino, ESP32)
                values: [false, true, true]
          - label: Organisation et données
            icon: ph-users-three
            rows:
              - label: Installations connectées
                values: [false, "1", "Illimitées"]
              - label: Gestion par parcelles
                values: [false, false, true]
              - label: Gestion d'équipe et rôles
                values: [false, false, true]
              - label: Export des données
                hint: Tableur (CSV) ou vos outils (API)
                values: [false, false, true]
          - label: Intelligence et accompagnement
            icon: ph-sparkle
            rows:
              - label: IA Nexus (conseils d'optimisation)
                values: [false, false, true]
              - label: Support prioritaire
                values: [false, false, true]
      - key: materiel
        label: Packs matériel
        columns: [Essentiel, Confort, Total IA]
        highlight: 1
        groups:
          - label: Mesures de l'eau
            icon: ph-drop
            rows:
              - label: Sonde pH et EC professionnelle
                values: [true, true, true]
              - label: Température de l'eau
                values: [true, true, true]
              - label: Niveau d'eau
                values: [true, true, true]
              - label: Débit d'eau
                values: [false, false, true]
          - label: Air et observation
            icon: ph-wind
            rows:
              - label: Température, humidité et lumière de l'air
                values: [false, true, true]
              - label: CO2
                values: [false, false, true]
              - label: Caméra IA
                hint: Vidéo en accéléré, suivi de santé
                values: [false, false, true]
          - label: Pilotage
            icon: ph-sliders-horizontal
            rows:
              - label: Contrôle de la pompe d'irrigation
                values: [true, true, true]
              - label: Régulation automatique du pH
                values: [false, true, true]
              - label: Dosage automatique des nutriments
                values: [false, true, true]
              - label: Relais pour éclairage LED
                values: [false, true, true]
          - label: Fiabilité et services
            icon: ph-shield-check
            rows:
              - label: Pré-assemblé et calibré
                values: [true, true, true]
              - label: Boîtier IP65
                hint: Protégé contre l'eau et la poussière
                values: [true, true, true]
              - label: Sondes isolées électriquement
                values: [false, false, true]
              - label: Garantie prévue
                values: ["2 ans", "2 ans", "3 ans"]
              - label: Abonnement Agronome Pro inclus
                values: [false, false, "1 an"]
  - _name: global/pricing-commitments
    title: "Pensé pour "
    title_suffix: les entreprises
    description: >-
      Ce que nous prévoyons pour que HydroGrow s'intègre à votre activité.
    remove_top_padding: true
    items:
      - icon: ph-lock-key
        title: Vos données vous appartiennent
        text: Vos données de culture restent les vôtres et ne seront pas partagées.
      - icon: ph-package
        title: Prêt à poser
        text: Des capteurs livrés pré-assemblés et calibrés, sans réglage à faire vous-même.
      - icon: ph-shield-check
        title: Matériel garanti
        text: Une garantie prévue de 2 ans sur les capteurs, pompes et boîtiers, 3 ans avec le Pack Total IA.
      - icon: ph-wifi-slash
        title: Continuité de service
        text: Le mode hors-ligne est conçu pour réguler et enregistrer sur place, puis synchroniser au retour de la connexion.
      - icon: ph-tree-structure
        title: Plusieurs sites, une interface
        text: Avec Agronome Pro, vos installations, parcelles et équipes se gèrent depuis un seul compte.
      - icon: ph-arrows-clockwise
        title: Une offre qui évolue avec vous
        text: Vous pourrez changer de formule selon vos besoins. Les modalités seront précisées au lancement.
    cta:
      title: Un projet sur plusieurs sites ?
      text: >-
        Restaurant, ferme urbaine, établissement scolaire ou collectivité : parlez-nous de votre installation, nous vous tiendrons informé du lancement et des installations pilotes.
      button:
        text: Parler à l'équipe
        link: /contact/?sujet=projet
      secondary_button:
        text: Voir comment ça marche
        link: /comment-ca-marche/
  - _name: global/faq
    title: Des
    title_suffix: questions ?
    description: >-
      Tout ce que vous devez savoir sur les offres HydroGrow.
    faq_group: pricing
---
