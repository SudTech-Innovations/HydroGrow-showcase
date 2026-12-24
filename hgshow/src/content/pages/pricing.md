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
    title: Une offre en deux choix
    description: >-
      Une formule pour suivre, un pack pour mesurer et agir. HydroGrow est en cours de développement : **les tarifs seront annoncés au lancement.**
  - _name: global/pricing-plans
    steps:
      - id: logiciel
        title: Choisissez votre formule
        description: "L'application : suivi, alertes et conseils."
        plans:
          - name: Germination
            icon: ph-plant
            audience: Pour découvrir
            description: Prendre en main l'outil et suivre ses cultures à la main.
            features:
              - Carnet de culture numérique
              - Base de connaissances plantes
              - Accès à la communauté
          - name: Cultivateur
            icon: ph-plugs-connected
            audience: Pour une installation
            description: Connecter et automatiser une première installation.
            highlight: true
            includes: "Tout Germination, plus :"
            features:
              - pH et nutriments en direct
              - Alertes sur mobile
              - Mode hors-ligne
              - Historique sur 30 jours
              - Automatisation simple
          - name: Agronome Pro
            icon: ph-buildings
            audience: Pour plusieurs sites
            description: Gérer plusieurs installations et une équipe.
            includes: "Tout Cultivateur, plus :"
            features:
              - Installations illimitées
              - Conseils de l'IA Nexus
              - Export des données
              - Équipe et rôles
              - Support prioritaire
      - id: materiel
        title: Ajoutez votre pack matériel
        description: Les capteurs et le boîtier, livrés pré-assemblés et calibrés.
        plans:
          - name: Pack Essentiel
            icon: ph-gauge
            audience: Pour surveiller
            description: Suivre l'eau de votre installation.
            features:
              - Sonde pH et EC
              - Température et niveau d'eau
              - Contrôle de la pompe
              - Boîtier étanche (IP65)
          - name: Pack Confort
            icon: ph-sliders-horizontal
            audience: Pour automatiser
            description: L'autonomie au quotidien.
            highlight: true
            includes: "Tout Essentiel, plus :"
            features:
              - Régulation automatique du pH
              - Dosage des nutriments
              - Capteurs d'air et de lumière
              - Relais pour éclairage LED
          - name: Pack Total IA
            icon: ph-camera
            audience: Pour tout suivre
            description: Caméra et santé des plantes.
            includes: "Tout Confort, plus :"
            features:
              - Caméra et suivi de santé
              - CO2 et débit d'eau
              - Agronome Pro inclus 1 an
              - Garantie 3 ans
  - _name: global/pricing-matrix
    note: Contenu prévu, susceptible d'évoluer d'ici le lancement.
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
  - _name: global/icon-grid
    title: Pensé pour
    title_suffix: les entreprises
    items:
      - icon: ph-lock-key
        title: Vos données restent à vous
        text: Elles ne seront pas partagées.
      - icon: ph-wifi-slash
        title: Conçu pour tenir sans internet
        text: Régulation et mesures sur place.
      - icon: ph-shield-check
        title: Matériel garanti
        text: 2 ans prévus, 3 ans avec Total IA.
      - icon: ph-arrows-clockwise
        title: Une offre qui évolue
        text: Changez de formule selon vos besoins.
  - _name: global/faq
    title: Vos
    title_suffix: questions
    faq_group: pricing
  - _name: global/cta
    title: "Un projet sur plusieurs sites ?"
    description: "Parlez-nous de votre installation : restaurant, ferme urbaine, école ou collectivité."
    button:
      text: Être informé du lancement
      link: /contact/?sujet=lancement
    secondary_button:
      text: "Parler à l'équipe"
      link: /contact/?sujet=projet
---
