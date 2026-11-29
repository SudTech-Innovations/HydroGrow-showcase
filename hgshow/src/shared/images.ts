import type { ImageMetadata } from "astro";

// Images rangées dans src/assets/images : Astro les redimensionne et les convertit au build
const assets = import.meta.glob<ImageMetadata>("/src/assets/images/**/*.{webp,png,jpg,jpeg,avif}", {
  eager: true,
  import: "default",
});

/**
 * Traduit un chemin écrit dans les contenus (« /images/blog/photo.webp ») en image à optimiser.
 * Un fichier resté dans public/ (SVG, favicon…) garde son chemin.
 */
export const resolveImage = (path: string): ImageMetadata | string => assets[`/src/assets${path}`] ?? path;
