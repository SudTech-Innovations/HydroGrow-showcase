import { defineCollection } from "astro:content";
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const seoSchema = z
  .object({
    page_description: z.string().nullable(),
    canonical_url: z.string().nullable(),
    featured_image: z.string().nullable(),
    featured_image_alt: z.string().nullable(),
    author_twitter_handle: z.string().nullable(),
    open_graph_type: z.string().nullable(),
    no_index: z.boolean(),
  })
  .optional();

const blogCollection = defineCollection({
  loader: glob({ pattern: "**/*.md", base: "./src/content/blog" }),
  schema: z.object({
    date: z.date(),
    // Dernière modification de fond (facultative ; le champ peut rester vide)
    updated: z.preprocess((value) => (value === "" ? null : value), z.date().nullish()),
    title: z.string(),
    tags: z.array(z.string()),
    author: z.string(),
    thumb_image: z.object({
      image: z.string(),
      image_alt: z.string(),
    }),
    featured_image: z.object({
      image: z.string(),
      image_alt: z.string(),
    }),
    seo: seoSchema,
    draft: z.boolean(),
  }),
});

// Toutes les pages de src/content/pages/ suivent la même structure :
//   _schema : le type de page. Hérité du modèle Sendit de CloudCannon, où il désignait le formulaire
//             d'édition ; ici il dit seulement comment lire le fichier :
//             « default » = page en blocs (content_blocks), « paginated_collection » = liste du blog.
//   title, seo, puis le contenu.
// Une page en blocs commence toujours par un en-tête (global/hero ou global/simple-hero) qui porte
// title et description : c'est lui qui anime l'arrivée du titre (classe hero-in). Le build échoue sinon.
const PAGE_HEADERS = ["global/hero", "global/simple-hero"];

const pageSchema = z.object({
  _schema: z.literal("default"),
  hidden: z.boolean().optional().default(false),
  title: z.string(),
  description: z.undefined().optional(),
  seo: seoSchema,
  content_blocks: z
    .array(z.object({ _name: z.string() }).passthrough())
    .min(1)
    .refine((blocks) => PAGE_HEADERS.includes(blocks[0]._name), {
      message: `Le premier bloc doit être un en-tête de page : ${PAGE_HEADERS.join(" ou ")}.`,
    })
    .refine((blocks) => typeof blocks[0].title === "string" && typeof blocks[0].description === "string", {
      message: "L'en-tête de page doit avoir un title et une description.",
    }),
});

// Liste du blog : l'en-tête (global/simple-hero) est construit à partir de title et description.
const paginatedCollectionSchema = z.object({
  _schema: z.literal("paginated_collection"),
  hidden: z.literal(true).optional().default(true),
  title: z.string(),
  description: z.string(),
  page_size: z.number().positive(),
  seo: seoSchema,
  content_blocks: z.undefined().optional(),
});

const pagesCollection = defineCollection({
  loader: glob({ pattern: "**/*.md", base: "./src/content/pages" }),
  schema: z.discriminatedUnion("_schema", [pageSchema, paginatedCollectionSchema]),
});

export const collections = {
  blog: blogCollection,
  pages: pagesCollection,
};
