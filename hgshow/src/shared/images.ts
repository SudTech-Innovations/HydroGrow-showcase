import type { ImageMetadata } from "astro";

// Images rangées dans src/assets/images : Astro les redimensionne et les convertit au build
const assets = import.meta.glob<ImageMetadata>("/src/assets/images/**/*.{webp,png,jpg,jpeg,avif}", {
  eager: true,
  import: "default",
});

/** Encodage des grandes photos : à qualité voisine, l'AVIF pèse nettement moins que le WebP par défaut */
export const photo = { format: "avif", quality: 60 } as const;

/**
 * Traduit un chemin écrit dans les contenus (« /images/blog/photo.webp ») en image à optimiser.
 * Le build s'arrête si le fichier n'est pas dans src/assets/images.
 */
export function resolveImage(path: string): ImageMetadata {
  const image = assets[`/src/assets${path}`];
  if (!image) {
    throw new Error(
      `Image introuvable : « ${path} ». Placez le fichier dans src/assets${path} (webp, png, jpg ou avif).`,
    );
  }
  return image;
}
