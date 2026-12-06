---
name: hydrogrow-da
description: Charte graphique HydroGrow v2.0 appliquée au site (hgshow) et à tout visuel de la marque. À lire AVANT d'écrire ou de modifier une page, un composant, du CSS, des classes Tailwind, une animation, une maquette ou un visuel HydroGrow, et avant de livrer. Couleurs et proportions, aplats sans dégradé, rayons 14/20/28, typographie Cal Sans/Inter, icônes, motifs (point, cercles concentriques), modèle des en-têtes de page, ton de voix, checklist finale et contrôle automatique `npm run check:da`.
---

# Charte graphique HydroGrow (DA) v2.0

La source de vérité est `hydrogrow DA/HydroGrow - Charte graphique (DA) v2.md`, transcription des 16 planches PNG du même dossier. Ce skill la traduit en règles pour le code du site. En cas de doute, ou pour le logo (construction, versions, usages interdits), lire la charte elle-même.

**Personnalité :** premium (peu d'éléments, beaucoup d'espace, finitions soignées), épurée (un seul geste graphique : le point et le signal qu'il émet), tech (données, capteurs, précision). Le site se vend à des **entreprises** : sobre et professionnel avant tout. Dans le doute, enlever plutôt qu'ajouter.

## 1. Couleurs

Toujours passer par les jetons définis dans `hgshow/src/styles/global.css` (`@theme`). Jamais d'hexadécimal, de `rgb()` ou de couleur Tailwind par défaut (`white`, `blue-500`…) dans un composant.

| Jeton CSS | Classe Tailwind | Couleur | Usage |
|---|---|---|---|
| `--color-night` #08172B | `bg-night`, `text-night` | Nuit marine | **Fond de page**, ~55 % de la surface |
| `--color-deep` #12305A | `bg-deep` | Bleu profond | Cartes, surfaces, ~25 % |
| `--color-mist` #EAF3EE | `text-mist` | Brume | Textes sur sombre, ~10 % |
| `--color-growth` #5BE3A8 | `text-primary`, `bg-primary`, `border-primary` (pas de `--color-primary` en CSS : écrire `var(--color-growth)`) | Vert pousse | **Actions, chiffres clés, état actif**, ~7 % seulement |
| `--color-pixel` #2D5083 | `border-pixel`, `bg-pixel` | Bleu pixel | Points, cercles, bordures fines |
| `--color-vivid` #1F6FEB | `text-vivid`, `bg-vivid` | Bleu vif | Information, liens, graphiques (~3 %). Texte large seulement sur fond Brume (4,1:1) |
| `--color-leaf` #3DBE8A | `text-leaf` | Vert feuille | Moitié basse de la feuille, ombres vertes |
| `--color-amber` #F2B94B | `text-amber` | Ambre | **Attention uniquement** (état de l'app, coût, réserve). Jamais en décoration |
| `--color-alert` #FF7A6B | `text-alert` | Alerte | **Erreur uniquement** |

- L'échelle `gray-50` à `gray-900` est réinterprétée pour le thème sombre : `text-gray-400/500/600` pour les textes secondaires, `gray-900` = Brume.
- Transparences : `color-mix(in srgb, var(--color-…) N%, transparent)` ou `bg-deep/40`, `border-pixel/50`. Le noir `rgba(0,0,0,…)` reste permis pour les ombres et les voiles de modale.
- Le vert est rare. Il signale l'action principale, l'élément actif ou un chiffre clé. Pas de grands aplats verts, pas de vert sur chaque icône d'une grille.
- Pas de couleur « par étape » ou « par catégorie » inventée : une seule couleur d'accent, le vert pousse.

## 2. Formes et surfaces

- **Aplats, aucun dégradé décoratif** : pas de `linear-gradient`, `radial-gradient`, `bg-gradient-to-*`, pas de halo, de lueur floue ni de bordure en dégradé. Pour mettre en avant, utiliser une bordure vert pousse unie, un fond `deep` plus franc ou le badge vert.
- **Rayons** : 14 px pour les boutons, champs et tuiles d'icône (`rounded-[14px]`, `rounded-button`), 20 px pour les cartes (`rounded-[20px]`, `rounded-card`), 28 px pour les grands blocs et sections encadrées (`rounded-[28px]`, `rounded-block`). Pastilles et cercles : `rounded-full`. Pas de `rounded-lg`, `rounded-xl` ou `rounded-2xl`.
- **Motifs de la marque, les seuls** : le point (trame de points, `DotGrid.astro`) et les cercles concentriques, avec un point vert au centre et des cercles fins bleu pixel (`Rings.astro`). Aucune autre forme décorative (vagues, blobs, étoiles, grilles de lignes…).
- Ombres : discrètes, noires, jamais colorées en néon.
- Bordures : fines (1 px), `pixel` à 30-60 % d'opacité ; vert pousse pour l'élément actif ou recommandé.

## 3. Typographie

- **Cal Sans** (`font-display`, appliquée d'office aux `h1`-`h6`) : titres et chiffres clés. Une seule graisse : ne pas mettre `font-bold` sur un titre.
- **Inter** : texte courant (400), boutons (500), étiquettes (600). Interlignage 1,5.
- Hiérarchie : H1 Cal Sans 56/58, H2 32/36, H3 22/26, corps Inter 16/25, légende Inter 600 13/18. Sur le site, passer par `Heading` (props `level`, `size`) et `Text` (`hgshow/src/components/shared/`).
- Mot mis en valeur dans un titre de section : prop `title_suffix` affichée en `text-primary`, un seul segment par titre.

## 4. Icônes

- Phosphor, style **regular** (`ph-…`, chargé dans `Layout.astro`). Vérifier qu'une icône existe dans `node_modules/@phosphor-icons/web/src/regular/style.css`. Pas de style `fill` ni `duotone` : « jamais pleines ».
- Couleur : vert pousse à l'état actif ou comme accent ponctuel, Brume sinon.
- Seules, ou dans une tuile arrondie de 14 px (`bg` vert ou deep à faible opacité, bordure fine).

## 5. Composants et modèles de page

- **Boutons** : `Button.astro`. `primary` = action principale (plein vert pousse, texte nuit), `secondary` = contour, `link` = lien discret. Au plus une action principale par bloc. Hauteur 48 px.
- **En-tête de page** :
  - Pages avec visuel : `global/hero`. Autres pages : `global/simple-hero`.
  - Dans les deux cas, fond **Nuit marine**, comme toutes les pages : pas de bande `bg-deep` en haut.
  - **Pas de badge ni d'étiquette au-dessus du titre**, puisque les pages d'origine n'en ont pas.
  - Une nouvelle page reprend ce modèle ; elle n'invente pas son propre en-tête.
  - Le titre et la description y entrent au chargement (classe `hero-in`, délais 100 et 260 ms). L'animation suit donc les champs `title` et `description` de l'en-tête : il n'y a rien à ajouter page par page.
  - Structure d'un fichier de `src/content/pages/` : `_schema: default`, `title`, `seo`, puis `content_blocks`, dont le premier bloc est l'en-tête. Le build échoue sinon (`src/content.config.ts`). La liste du blog fait exception : `_schema: paginated_collection`, et l'en-tête est construit à partir de `title` et `description`.
- **Cohérence d'abord** : avant de créer un élément (badge, pastille, encadré, en-tête), vérifier qu'il existe déjà sur les autres pages. S'il n'est que sur la nouvelle, ne pas l'ajouter, ou l'ajouter partout.
- **Sections** : `max-w-7xl mx-auto px-6 lg:px-14`, padding vertical `pt-16 pb-16 lg:pt-24 lg:pb-24`, titre centré, H2 + `title_suffix`, description `Text size="lg"`.
- **Espacements** : multiples de 4 px (4, 8, 12, 16, 24, 32, 48, 56). Marges 24 px sur mobile, 56 px sur bureau. Zones tactiles d'au moins 44 px.

## 6. Animations

- Discrètes et premium : seulement `opacity` et `transform`, durées de 0,3 à 0,7 s, courbe `cubic-bezier(0.22, 1, 0.36, 1)`.
- Toujours dans `@media (prefers-reduced-motion: no-preference)`, et activées par JS (classe `is-ready` ou `.js`) : sans JS, le contenu reste visible.
- Pas d'effet gadget : pas de halo qui suit la souris, de lueur pulsante, de rebond exagéré ni de parallaxe.

## 7. Ton de voix et contenu

- Expert, calme, rassurant. On explique simplement, on ne dramatise jamais. Pas de majuscules criardes ni de points d'exclamation en série.
- Mots justes : cultiver, pousser, récolter, local, frais, simple. Ni jargon, ni grandes promesses.
- HydroGrow est **en cours de développement** : écrire au futur, ne jamais inventer de chiffre, de client ou de résultat. Les prix sont « annoncés au lancement ».
- Signature : « L'avenir est local. Cultivez-le avec HydroGrow. » Slogan d'action : « Planter. Connecter. Savourer. »

## 8. Logo (rappel)

Logotype horizontal : icône et « hydrogrow » en Cal Sans minuscule, « hydro » en Brume et « grow » en Vert pousse, sur fond sombre seulement. On ne le déforme pas, on ne le recolore pas, on ne lui ajoute ni ombre ni effet, on ne sépare pas l'icône du texte. Détails dans les planches 04 à 10.

## 9. Avant de livrer

1. `cd hgshow && npm run check:da` : aucun écart. Un écart voulu porte un commentaire `da-ok: raison` (motif de marque, maquette d'appareil, rayon concentrique d'un élément imbriqué) ; ne jamais s'en servir pour faire taire une vraie entorse.
2. Relire ce que le script ne voit pas :
   - le vert reste rare ;
   - l'ambre et le corail ne servent qu'aux états ;
   - l'en-tête suit le modèle commun, sans badge ;
   - aucun élément n'existe sur une seule page ;
   - le ton reste calme et au futur.
3. Comparer visuellement avec une page d'origine (Accueil, Fonctionnalités) dans le navigateur, en haut de page, sur bureau et en 375 px.
4. `npm run build` : le contrôle de la charte et celui des liens doivent passer.
