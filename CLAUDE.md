# HydroGrow

Site vitrine dans `hgshow/` (Astro, Tailwind v4), destiné à des clients professionnels. Charte graphique dans `hydrogrow DA/`.

Le Studio Instagram est dans le dépôt privé `HydroGrow-studio`. Il lit les articles et les images par `/studio/contenu.json` (`hgshow/src/pages/studio/`) : ne pas retirer ni changer ce flux sans adapter le studio.

## Charte graphique : obligatoire

- Avant de créer ou de modifier une page, un composant, du CSS, des classes Tailwind, une animation ou un visuel HydroGrow : **lire le skill `hydrogrow-da`** (`.claude/skills/hydrogrow-da/SKILL.md`) et l'appliquer.
- En résumé :
  - fond Nuit marine ;
  - jetons de couleur uniquement ;
  - vert pousse rare ;
  - ambre et corail réservés aux états ;
  - aplats, sans dégradé ;
  - rayons de 14, 20 ou 28 px ;
  - point et cercles concentriques comme seuls motifs ;
  - en-têtes de page identiques partout, sans badge.
- Avant de livrer, lancer `npm run check:da` dans `hgshow/` : aucun écart. `npm run build` échoue s'il en reste un.
- Ne jamais contourner le contrôle. Un écart voulu se justifie par un commentaire `da-ok: raison`.

## Standards HydroGrow : obligatoires

Les règles communes (charte, déploiement, CI/CD, nginx, comptes, sécurité, données) sont dans `../HydroGrow-standards/` (GitHub : `SudTech-Innovations/HydroGrow-standards`). Avant de toucher à l'un de ces sujets, lire son `CLAUDE.md` (skill `hydrogrow-standards`). Après la modification : `node ../HydroGrow-standards/outils/verifier.mjs vitrine`.
