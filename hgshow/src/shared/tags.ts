// URLs des mots-clés : le libellé français reste affiché, l'URL en est dérivée.
// « santé des plantes » → /tags/sante-des-plantes/

export function tagSlug(tag: string): string {
  return tag
    .normalize("NFD")
    .replace(/\p{M}/gu, "") // accents détachés par NFD
    .toLowerCase()
    .replace(/œ/g, "oe")
    .replace(/æ/g, "ae")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export const tagUrl = (tag: string) => `/tags/${tagSlug(tag)}/`;

// Associe chaque slug à son libellé. Fait échouer la construction si deux libellés
// partagent une URL (« données » et « Donnees ») ou si un libellé n'en produit aucune.
export function tagsBySlug(tags: string[]): Map<string, string> {
  const bySlug = new Map<string, string>();
  for (const tag of tags) {
    const slug = tagSlug(tag);
    if (!slug) {
      throw new Error(`Mot-clé « ${tag} » : aucune URL possible, il faut au moins une lettre ou un chiffre.`);
    }
    const other = bySlug.get(slug);
    if (other !== undefined && other !== tag) {
      throw new Error(
        `Mots-clés « ${other} » et « ${tag} » : même URL /tags/${slug}/. Gardez une seule écriture dans les articles.`,
      );
    }
    bySlug.set(slug, tag);
  }
  return bySlug;
}
