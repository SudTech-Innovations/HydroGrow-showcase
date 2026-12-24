// Contenu public du site, généré au build : le studio Instagram (dépôt séparé) le télécharge
// au lieu de lire les fichiers du site. Articles publiés et images, rien d'autre.
import { getCollection } from "astro:content";
import { createHash } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";

const IMAGES = /\.(png|jpe?g|webp|avif|svg)$/i;

// Adresse servie de chaque image de src/assets/images (le fichier d'origine, sans redimensionnement)
const assets = import.meta.glob<string>("/src/assets/images/**/*.{webp,png,jpg,jpeg,avif}", {
  eager: true,
  query: "?url",
  import: "default",
});

// L'empreinte évite au studio de télécharger à nouveau une image inchangée
const empreinte = async (fichier: string) =>
  createHash("sha256")
    .update(await readFile(join(process.cwd(), fichier)))
    .digest("hex")
    .slice(0, 16);

export async function GET() {
  const posts = await getCollection("blog", ({ data }) => !data.draft);
  const articles = posts
    .sort((a, b) => b.data.date.getTime() - a.data.date.getTime())
    .map(({ id, data, body = "" }) => ({
      slug: id,
      titre: data.title,
      date: data.date.toISOString().slice(0, 10),
      tags: data.tags,
      image: data.featured_image.image,
      imageAlt: data.featured_image.image_alt,
      description: data.seo?.page_description ?? "",
      corps: body,
    }));

  const optimisees = await Promise.all(
    Object.entries(assets).map(async ([fichier, url]) => ({
      chemin: fichier.replace("/src/assets", ""),
      url,
      empreinte: await empreinte(fichier),
      publique: false,
    })),
  );
  // Images servies telles quelles (public/images) : logos, SVG, favicons
  const publiques = await Promise.all(
    (await readdir(join(process.cwd(), "public/images"), { recursive: true }))
      .map((nom) => nom.replace(/\\/g, "/"))
      .filter((nom) => IMAGES.test(nom))
      .map(async (nom) => ({
        chemin: `/images/${nom}`,
        url: encodeURI(`/images/${nom}`),
        empreinte: await empreinte(`public/images/${nom}`),
        publique: true,
      })),
  );

  return Response.json({ version: 1, articles, images: [...optimisees, ...publiques] });
}
