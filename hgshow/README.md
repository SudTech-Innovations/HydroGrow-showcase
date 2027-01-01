# HydroGrow : site vitrine

Site de présentation d'HydroGrow, en ligne sur [hydrogrow.fr](https://hydrogrow.fr). Construit avec Astro, Preact et Tailwind CSS, hébergé sur Vercel.

## Développement

```bash
npm install
npm run dev
```

`npm run build` génère le site dans `dist/`.

`npm run check:types` contrôle les types (aussi lancé par GitHub Actions).

## Icônes

Les icônes viennent de Phosphor : `<i class="ph-leaf" aria-hidden="true"></i>`. En développement, tout le jeu est disponible. Au build, `integrations/icons/` ne garde que les icônes dont le nom figure en toutes lettres dans `src/` ou `data/` : ne pas composer un nom par morceaux (`ph-${nom}`).

## Liens internes

Après avoir renommé un article, un mot-clé ou une image :

```bash
npm run check:links
```

La commande lit les sources et liste, avec le fichier et la ligne, les liens à corriger. Sont contrôlés : les liens et images des contenus Markdown, des composants, des pages et de `data/`, les ancres (`#section`), les adresses absolues vers `hydrogrow.fr`, les liens vers un brouillon, et les liens vers une ancienne adresse redirigée dans `vercel.json`. Les liens externes ont leur propre commande (voir plus bas).

| Quand | Ce qui se passe |
|---|---|
| `npm run dev` | Avertissement `[liens-internes]` dans le terminal, mis à jour à chaque enregistrement. Le serveur continue de tourner. |
| `npm run build` | Contrôle des sources puis de tout le site construit (y compris les adresses calculées par les composants). Le build échoue au premier lien à corriger. |
| GitHub Actions et Vercel | Les deux lancent le build : la vérification passe au rouge et le déploiement n'a pas lieu. |

Une adresse calculée (`/blog/${slug}/`) n'est vérifiée qu'au build. Dans les sources, les ancres sont jugées avec indulgence quand elles viennent d'un composant : le build tranche. Une nouvelle route dynamique dans `src/pages/` est à déclarer dans `integrations/links/check.mjs`. `npm test` vérifie le contrôle lui-même.

## Charte graphique

Le site suit la charte HydroGrow v2.0 (`hydrogrow DA/` à la racine du dépôt). Un contrôle relit `src/` :

```bash
npm run check:da
```

| Règle | Ce qui est signalé |
|---|---|
| `couleur` | Un hexadécimal hors palette, un `rgb()` ou `hsl()` libre (le noir reste permis pour les ombres), une couleur Tailwind par défaut (`text-white`, `bg-blue-500`…). Les jetons se définissent dans `src/styles/global.css`. |
| `degrade` | Tout `gradient(` ou `bg-gradient-to-*` : la charte demande des aplats. Les masques de fondu (`mask-image`) restent permis. |
| `rayon` | Un rayon autre que 14 (boutons), 20 (cartes) ou 28 px (grands blocs). Restent permis les pastilles et cercles (999 px, 50 %) et les petits filets (8 px au plus). |

Un écart voulu se justifie par un commentaire `da-ok: raison` sur la ligne ou la ligne au-dessus (trame de points de la marque, maquette de téléphone, rayon concentrique d'un élément imbriqué). Comme pour les liens : avertissement `[charte-graphique]` en `npm run dev`, échec de `npm run build`. `npm test` vérifie le contrôle lui-même. Ce qu'un script ne voit pas (usage de l'ambre, ton, en-têtes de page) est décrit dans le skill `.claude/skills/hydrogrow-da/`.

## Liens externes

Les liens vers d'autres sites (sources scientifiques des articles, etc.) se vérifient à la demande, jamais pendant le build :

```bash
npm run check:external          # articles du blog
npm run check:external -- --all # tout src/ et data/
```

Chaque adresse reçoit une requête (`HEAD`, puis `GET` si le serveur la refuse). Sont signalés comme **cassés** (code de sortie 1) : les 404, les 410 et les domaines introuvables. Sont **à vérifier** : les adresses déplacées définitivement (à mettre à jour), les délais dépassés, et les réponses 403, 429 ou 5xx, fréquentes quand un site refuse les robots. Le fichier et la ligne de chaque occurrence sont indiqués.

## Analyse Lighthouse

[Unlighthouse](https://unlighthouse.dev) mesure toutes les pages du sitemap (performance, accessibilité, bonnes pratiques, SEO), en simulant un mobile. L'analyse porte sur le site construit, servi en local :

```bash
npm run build
npm run preview       # à laisser tourner
npm run lighthouse    # dans un autre terminal : rapport interactif dans le navigateur
```

`npm run lighthouse:ci` fait la même analyse sans interface et écrit les scores dans `.unlighthouse/` (ignoré par git). Ajouter `-- --desktop` pour simuler un ordinateur. Réglages : `unlighthouse.config.ts`.

## Contenu

| Quoi | Où |
|---|---|
| Pages (accueil, fonctionnalités, tarifs, à propos, contact) | `src/content/pages/` |
| Articles de blog | `src/content/blog/` (voir `BLOG-CONSIGNES.md`) |
| Mentions légales et confidentialité | `src/pages/` |
| Navigation, pied de page, coordonnées, FAQ | `data/` |
| Images | `src/assets/images/` (photos, optimisées au build), `public/images/` (logos, SVG, favicons) |

L'URL de production est définie dans `astro.config.mjs` et `public/robots.txt`.

La recherche du blog (`src/shared/search.ts`) tolère les fautes de frappe. Elle porte sur le titre, les mots-clés, la description et le texte des articles publiés, et se met à jour toute seule au build. `npm test` la vérifie.

Les adresses des mots-clés (`/tags/…`) sont déduites des libellés par `src/shared/tags.ts`. Les redirections permanentes sont dans `vercel.json` ; elles ne s'appliquent que sur Vercel, pas avec `npm run dev`.

## Origine

Le site est construit à partir du modèle Sendit de CloudCannon, sous licence MIT (voir `LICENSE.md`).
