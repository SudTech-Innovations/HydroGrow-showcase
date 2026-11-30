// Index de la recherche du blog, généré au build et chargé seulement si l'on s'en sert
import { getCollection } from "astro:content";
import type { SearchDocument } from "../../shared/search";

export async function GET() {
  const posts = await getCollection("blog", ({ data }) => !data.draft);

  // Du plus récent au plus ancien : départage les résultats à pertinence égale
  const documents: SearchDocument[] = posts
    .sort((a, b) => b.data.date.getTime() - a.data.date.getTime())
    .map(({ id, data, body = "" }) => ({
      slug: id,
      title: data.title,
      tags: data.tags,
      description: data.seo?.page_description ?? "",
      // Texte seul : sans les adresses des liens et images ni les balises HTML
      body: body.replace(/\]\([^)]*\)/g, "]").replace(/<[^>]+>/g, " "),
    }));

  return Response.json(documents);
}
