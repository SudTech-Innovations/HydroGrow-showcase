// Contrôle des liens internes (pages, images, ancres, redirections).
// Deux lectures complémentaires :
//   - les sources (rapide, donne le fichier et la ligne) : checkSources()
//   - le site construit dans dist/ (exhaustif, voit les liens fabriqués par les composants) : checkDist()

import GithubSlugger, { slug as githubSlug } from "github-slugger";
import MarkdownIt from "markdown-it";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { ELEMENT_NODE, parse, walkSync } from "ultrahtml";
import { isMap, isScalar, isSeq, parseDocument } from "yaml";
import { tagSlug } from "../../src/shared/tags.ts";

const SITE_HOSTS = new Set(["hydrogrow.fr", "www.hydrogrow.fr"]);
const BASE = "https://hydrogrow.fr";
// Adresses sans page, interceptées par un script : /signup ouvre une fenêtre (SignupModal.astro)
const VIRTUAL_PATHS = new Set(["/signup", "/signup/"]);
// Extensions qu'Astro sait optimiser depuis src/assets (voir src/shared/images.ts)
const ASSET_IMAGE = /\.(webp|png|jpe?g|avif)$/;

const markdown = new MarkdownIt({ html: true });

const listFiles = (dir) =>
  existsSync(dir)
    ? readdirSync(dir, { recursive: true, withFileTypes: true })
        .filter((entry) => entry.isFile())
        .map((entry) => path.join(entry.parentPath, entry.name))
    : [];

const toPosix = (file) => file.split(path.sep).join("/");

function safeDecode(value) {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

/** « /blog » et « /blog/ » désignent la même page ; un fichier garde son nom exact. */
const pageKey = (pathname) => (pathname.length > 1 ? pathname.replace(/\/+$/, "") : "/");

/**
 * Décompose un lien. Renvoie null s'il est hors périmètre (externe, mailto:, « # » seul…).
 * `from` est l'adresse de la page qui porte le lien, pour résoudre les chemins relatifs.
 */
export function parseLink(raw, from = "/") {
  const link = raw.trim();
  if (!link || link === "#") return null;
  let url;
  try {
    url = new URL(link, new URL(from, BASE));
  } catch {
    return { invalid: true };
  }
  if (!/^https?:$/.test(url.protocol) || !SITE_HOSTS.has(url.hostname)) return null;
  return {
    pathname: safeDecode(url.pathname),
    hash: safeDecode(url.hash.slice(1)),
    samePage: link.startsWith("#"),
  };
}

// ---------------------------------------------------------------------------
// Redirections de vercel.json
// ---------------------------------------------------------------------------

export function readRedirects(root) {
  const file = path.join(root, "vercel.json");
  if (!existsSync(file)) return [];
  const { redirects = [] } = JSON.parse(readFileSync(file, "utf-8"));
  return redirects
    .filter((r) => !r.has && !r.missing) // redirections conditionnelles : non évaluables ici
    .map(({ source, destination }) => {
      const pattern = safeDecode(source)
        .split(/(:\w+[*+?]?|\(\.\*\))/)
        .map((part) => {
          if (part === "(.*)") return "(.*)";
          if (/^:\w+[*+]$/.test(part)) return "(.*)";
          if (/^:\w+/.test(part)) return "([^/]+)";
          return part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        })
        .join("");
      return { source, destination, regex: new RegExp(`^${pattern}$`) };
    });
}

// Comme Vercel avec ses réglages par défaut : la correspondance est exacte, barre finale comprise.
// On essaie aussi l'autre écriture, pour qu'un lien sans barre finale vers une ancienne adresse soit vu.
function findRedirect(redirects, pathname) {
  const variants = [pathname, pathname.endsWith("/") ? pathname.slice(0, -1) : `${pathname}/`];
  for (const variant of variants) {
    const found = redirects.find((r) => r.regex.test(variant));
    if (found) return found;
  }
}

/** Message d'erreur pour un lien, ou null s'il est bon. `site` décrit ce qui existe. */
function diagnose(link, site, redirects) {
  if (link.invalid) return "adresse illisible";
  const { pathname, hash } = link;
  if (VIRTUAL_PATHS.has(pathname)) return null;
  const redirect = findRedirect(redirects, pathname);
  if (redirect) return `ancienne adresse redirigée, utiliser « ${redirect.destination} »`;
  const key = pageKey(pathname);
  if (site.pages.has(key)) {
    if (hash && hash !== "top" && !hash.startsWith(":~:") && !site.hasId(key, hash)) {
      return `ancre « #${hash} » absente de la page ${pathname}`;
    }
    return null;
  }
  if (site.hasFile(pathname)) return null;
  return /\.[a-z0-9]+$/i.test(pathname) ? "fichier introuvable" : "page introuvable";
}

// ---------------------------------------------------------------------------
// Lecture des sources
// ---------------------------------------------------------------------------

function splitFrontmatter(text) {
  const match = text.match(/^---\r?\n([\s\S]*?)\r?\n---[ \t]*(\r?\n|$)/);
  if (!match) return { yaml: "", yamlOffset: 0, body: text, bodyOffset: 0 };
  return {
    yaml: match[1],
    yamlOffset: text.indexOf("\n") + 1,
    body: text.slice(match[0].length),
    bodyOffset: match[0].length,
  };
}

const lineAt = (text, index) => text.slice(0, index).split("\n").length;

const LINK_KEY = /(link|url|href|src|image|logo|icon|video|canonical|poster)/i;

/** Parcourt un document YAML ou JSON et signale les valeurs qui sont des liens. */
function linksInData(source, offset, text, add, publicOnly = () => false) {
  const document = parseDocument(source);
  if (document.errors.length) throw new Error(document.errors[0].message);
  const visit = (node, keys) => {
    if (isMap(node)) node.items.forEach((pair) => visit(pair.value, [...keys, String(pair.key)]));
    else if (isSeq(node)) node.items.forEach((item) => visit(item, keys));
    else if (isScalar(node) && typeof node.value === "string") {
      const value = node.value.trim();
      const start = offset + node.range[0];
      const key = keys.at(-1) ?? "";
      const looksLikeLink = /^(\/|#|https?:\/\/(www\.)?hydrogrow\.fr)/.test(value) && !/\s/.test(value);
      if (
        looksLikeLink &&
        !key.endsWith("_alt") &&
        (LINK_KEY.test(key) || /^\/(images|videos)\//.test(value) || /^https?:/.test(value))
      ) {
        add(value, lineAt(text, start), { assets: !publicOnly(keys) });
      } else {
        // Texte pouvant contenir du Markdown ou du HTML (descriptions, réponses de FAQ…)
        for (const { href } of linksInMarkdown(value)) {
          const found = text.indexOf(href, start);
          add(href, lineAt(text, found < 0 ? start : found), {});
        }
      }
    }
  };
  visit(document.contents, []);
}

const HTML_ATTRIBUTE = /(?<![\w-])(?:href|src|poster)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;

/** Liens, images et titres d'un texte Markdown. */
function linksInMarkdown(body) {
  const links = [];
  const visit = (tokens, map) => {
    for (const token of tokens) {
      const lines = token.map ?? map;
      const href =
        token.type === "link_open" ? token.attrGet("href") : token.type === "image" ? token.attrGet("src") : null;
      if (href) links.push({ href, lines });
      if (token.type === "html_inline" || token.type === "html_block") {
        for (const match of token.content.matchAll(HTML_ATTRIBUTE)) links.push({ href: match[1] ?? match[2], lines });
      }
      if (token.children) visit(token.children, lines);
    }
  };
  visit(markdown.parse(body, {}));
  return links;
}

/** Identifiants d'ancre produits par un texte Markdown (titres, comme Astro, et id HTML). */
function markdownIds(body) {
  const slugger = new GithubSlugger();
  const tokens = markdown.parse(body, {});
  const ids = [];
  tokens.forEach((token, i) => {
    if (token.type !== "heading_open") return;
    const title = tokens[i + 1].children.map((child) => (child.type === "image" ? "" : child.content)).join("");
    ids.push(slugger.slug(title));
  });
  for (const match of body.matchAll(/(?<![\w-])(?:id|name)\s*=\s*["']([^"']+)["']/g)) ids.push(match[1]);
  return ids;
}

// Commentaires effacés (à longueur égale, pour garder les numéros de ligne)
const blankComments = (code) =>
  code.replace(/<!--[\s\S]*?-->|(?<=^|[\s{}(;,])\/\*[\s\S]*?\*\/|(?<=^|[\s;{}(),])\/\/[^\n]*/g, (comment) =>
    comment.replace(/[^\n]/g, " "),
  );

// Chaînes écrites en dur dans le code. Les adresses calculées (`/blog/${slug}/`) sont vérifiées sur dist/.
const CODE_LINK_PATTERNS = [
  /(?<![\w-])(?:href|src|poster|action|link|url|image|logo)\s*[=:]\s*\{?\s*(["'`])([/#][^"'`\n]*?)\1/g,
  /(?:\|\||\?\?)\s*(["'`])(\/[^"'`\n]*?)\1/g,
  /(["'`])(\/(?:images|videos)\/[^"'`\n]*?|https?:\/\/(?:www\.)?hydrogrow\.fr[^"'`\n]*?)\1/g,
  /url\(\s*(["']?)(\/[^"')\n]+)\1\s*\)/g,
];

function linksInCode(code, add) {
  const clean = blankComments(code);
  const seen = new Set();
  for (const pattern of CODE_LINK_PATTERNS) {
    for (const match of clean.matchAll(pattern)) {
      const href = match[2];
      const position = match.index + match[0].lastIndexOf(href);
      if (seen.has(position) || href.includes("${") || href.startsWith("//")) continue;
      seen.add(position);
      add(href, lineAt(code, position), { assets: true });
    }
  }
}

function codeIds(code) {
  const exact = [];
  const patterns = [];
  for (const match of blankComments(code).matchAll(/(?<![\w-])id\s*=\s*\{?\s*(["'`])([^"'`\n]+)\1/g)) {
    const id = match[2];
    if (!id.includes("${")) exact.push(id);
    else {
      const parts = id.split(/\$\{[^}]*\}/).map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
      patterns.push(new RegExp(`^${parts.join(".+")}$`));
    }
  }
  return { exact, patterns };
}

/** Ancres posées par les blocs d'une page : les champs « id » de son content_blocks. */
function blockIds(value) {
  if (!value || typeof value !== "object") return [];
  return Object.entries(value).flatMap(([key, item]) =>
    key === "id" && typeof item === "string" ? [item] : blockIds(item),
  );
}

/** Lit le projet : adresses publiées et liens écrits dans les sources. */
function readProject(root) {
  const relative = (file) => toPosix(path.relative(root, file));
  const read = (file) => readFileSync(file, "utf-8").replace(/^﻿/, "");
  const errors = [];
  const links = []; // { file, line, href, from, draft, assets }
  const pages = new Map(); // clé d'adresse → identifiants propres à la page
  const draftPages = new Map();
  const sharedIds = { exact: new Set(), patterns: [] };
  const addPage = (url, ids = [], target = pages) =>
    target.set(pageKey(url), new Set([...(target.get(pageKey(url)) ?? []), ...ids]));

  const publicDir = path.join(root, "public");
  const files = new Set(listFiles(publicDir).map((file) => `/${toPosix(path.relative(publicDir, file))}`));
  const assetsDir = path.join(root, "src/assets");
  const assets = new Set(
    listFiles(assetsDir)
      .filter((file) => ASSET_IMAGE.test(file))
      .map((file) => `/${toPosix(path.relative(assetsDir, file))}`),
  );
  // Fichiers générés au build
  files.add("/sitemap-index.xml").add("/sitemap-0.xml");

  const guard = (file, task) => {
    try {
      task();
    } catch (error) {
      errors.push({
        file: relative(file),
        line: 1,
        href: "",
        message: `fichier illisible : ${error.message.split("\n")[0]}`,
      });
    }
  };
  const collector =
    (file, from, draft = false) =>
    (href, line, options) =>
      links.push({ file: relative(file), line, href, from, draft, ...options });

  // Composants, mises en page, pages et styles
  for (const file of listFiles(path.join(root, "src")).filter((f) => /\.(astro|jsx?|tsx?|mdx|css)$/.test(f))) {
    guard(file, () => {
      const code = read(file);
      const name = relative(file);
      const isPage = name.startsWith("src/pages/");
      let url;
      if (isPage && !name.includes("[")) {
        const route = name.slice("src/pages/".length);
        if (/\.(astro|md|mdx)$/.test(route)) url = `/${route.replace(/\.\w+$/, "").replace(/(^|\/)index$/, "$1")}`;
        else files.add(`/${route.replace(/\.(js|ts)$/, "")}`);
      }
      const { exact, patterns } = codeIds(code);
      if (url) addPage(url, exact);
      else if (!isPage) {
        exact.forEach((id) => sharedIds.exact.add(id));
        sharedIds.patterns.push(...patterns);
      }
      linksInCode(code, collector(file, url ?? "/"));
    });
  }

  // Contenus
  const pagesDir = path.join(root, "src/content/pages");
  const blogDir = path.join(root, "src/content/blog");
  const posts = [];
  let pageSize = 10;
  for (const file of listFiles(path.join(root, "src/content")).filter((f) => f.endsWith(".md"))) {
    guard(file, () => {
      const text = read(file);
      const { yaml, yamlOffset, body, bodyOffset } = splitFrontmatter(text);
      const data = parseDocument(yaml).toJS() ?? {};
      const isBlog = file.startsWith(blogDir + path.sep);
      const collectionDir = isBlog ? blogDir : pagesDir;
      // Identifiant tel que le calcule le chargeur glob() d'Astro
      const id =
        data.slug ??
        toPosix(path.relative(collectionDir, file))
          .replace(/\.md$/, "")
          .split("/")
          .map((segment) => githubSlug(segment))
          .join("/")
          .replace(/\/index$/, "");
      const draft = isBlog && data.draft === true;
      const url = isBlog ? `/blog/${id}/` : `/${id.replace(/index$/, "")}`;
      if (isBlog) {
        addPage(url, markdownIds(body), draft ? draftPages : pages);
        if (!draft) posts.push(data);
      } else {
        if (id === "blog") pageSize = data.page_size ?? pageSize;
        if (!data.hidden) addPage(url, [...markdownIds(`${body}\n`), ...blockIds(data.content_blocks)]);
      }
      const add = collector(file, url, draft);
      // Image de partage d'une page : utilisée telle quelle, elle doit se trouver dans public/
      linksInData(yaml, yamlOffset, text, add, (keys) => !isBlog && keys.join(".") === "seo.featured_image");
      let searchFrom = bodyOffset;
      for (const { href, lines } of linksInMarkdown(body)) {
        // markdown-it encode les adresses : on cherche aussi la forme écrite par l'auteur
        const candidates = [href, safeDecode(href)];
        const blockStart =
          bodyOffset +
          body
            .split("\n")
            .slice(0, lines?.[0] ?? 0)
            .join("\n").length;
        let found = -1;
        for (const candidate of candidates) {
          found = text.indexOf(candidate, Math.max(blockStart, searchFrom));
          if (found < 0) found = text.indexOf(candidate, blockStart);
          if (found >= 0) break;
        }
        if (found >= 0) searchFrom = found + 1;
        add(safeDecode(href), lineAt(text, found < 0 ? blockStart + 1 : found), {});
      }
    });
  }

  // Données de configuration (menus, pied de page, coordonnées…)
  for (const file of listFiles(path.join(root, "data")).filter((f) => f.endsWith(".json"))) {
    guard(file, () => {
      const text = read(file);
      linksInData(text, 0, text, collector(file, "/"));
    });
  }

  // Pagination du blog et pages de mots-clés, comme dans src/pages/blog et src/pages/tags
  const paginate = (url, count) => {
    addPage(url);
    for (let n = 2; n <= Math.ceil(count / pageSize); n++) addPage(`${url}${n}/`);
  };
  paginate("/blog/", posts.length);
  const tagCounts = new Map();
  for (const post of posts) {
    for (const tag of post.tags ?? []) tagCounts.set(tagSlug(tag), (tagCounts.get(tagSlug(tag)) ?? 0) + 1);
  }
  for (const [slug, count] of tagCounts) paginate(`/tags/${slug}/`, count);

  return { errors, links, pages, draftPages, files, assets, sharedIds };
}

/** Contrôle rapide à partir des sources. Chaque erreur indique le fichier et la ligne. */
export function checkSources(root) {
  const project = readProject(root);
  const errors = [...project.errors];
  let redirects = [];
  try {
    redirects = readRedirects(root);
  } catch (error) {
    errors.push({ file: "vercel.json", line: 1, href: "", message: `fichier illisible : ${error.message}` });
  }

  const siteFor = ({ draft, assets }) => {
    // Un brouillon peut pointer vers un autre brouillon ; une page publiée, non
    const pages = draft ? new Map([...project.pages, ...project.draftPages]) : project.pages;
    return {
      pages,
      hasFile: (file) => project.files.has(file) || Boolean(assets && project.assets.has(file)),
      hasId: (key, id) =>
        pages.get(key).has(id) || project.sharedIds.exact.has(id) || project.sharedIds.patterns.some((p) => p.test(id)),
    };
  };

  for (const entry of project.links) {
    const link = parseLink(entry.href, entry.from.endsWith("/") ? entry.from : `${entry.from}/`);
    if (!link) continue;
    // Ancre seule dans un composant ou une donnée : la page qui l'affiche n'est pas connue
    if (link.samePage && !entry.file.endsWith(".md")) continue;
    let message = diagnose(link, siteFor(entry), redirects);
    if (message === "page introuvable" && project.draftPages.has(pageKey(link.pathname))) {
      message = "l'article visé est un brouillon (draft: true)";
    }
    if (message) errors.push({ file: entry.file, line: entry.line, href: entry.href, message, target: targetOf(link) });
  }

  // Les redirections elles-mêmes : destination existante, sans enchaînement
  if (redirects.length) {
    const text = readFileSync(path.join(root, "vercel.json"), "utf-8");
    for (const { destination, source } of redirects) {
      const link = parseLink(destination);
      // Les destinations à paramètres (« /blog/:slug ») ne désignent pas une adresse précise
      if (!link || /\/:\w/.test(destination)) continue;
      const message = diagnose(link, siteFor({}), redirects);
      if (message) {
        const line = lineAt(text, Math.max(0, text.indexOf(`"${source}"`)));
        errors.push({
          file: "vercel.json",
          line,
          href: destination,
          message: `destination de « ${source} » : ${message}`,
        });
      }
    }
  }

  return { errors: sortErrors(errors), checked: project.links.length };
}

const targetOf = (link) => (link.invalid ? undefined : `${pageKey(link.pathname)}#${link.hash}`);

const sortErrors = (errors) => errors.sort((a, b) => a.file.localeCompare(b.file) || a.line - b.line);

// ---------------------------------------------------------------------------
// Lecture du site construit
// ---------------------------------------------------------------------------

/** Contrôle de tout ce que contient le site construit : liens, images, ancres, flux RSS. */
export function checkDist(root, distDir = path.join(root, "dist")) {
  const redirects = readRedirects(root);
  const all = listFiles(distDir);
  const files = new Set(all.map((file) => `/${toPosix(path.relative(distDir, file))}`));
  const pages = new Map(); // clé d'adresse → identifiants
  const found = []; // { href, from, file }

  for (const file of all) {
    const name = toPosix(path.relative(distDir, file));
    if (name.endsWith(".xml") && !name.startsWith("sitemap")) {
      for (const match of readFileSync(file, "utf-8").matchAll(/<(?:link|guid)[^>]*>([^<]+)</g)) {
        found.push({ href: match[1], from: `/${name}`, file: name });
      }
    }
    if (!name.endsWith(".html")) continue;
    const url = `/${name.replace(/(^|\/)index\.html$/, "$1").replace(/\.html$/, "/")}`;
    const ids = new Set();
    pages.set(pageKey(url), ids);
    const add = (href) => href !== undefined && found.push({ href: unescapeHtml(href), from: url, file: name });
    walkSync(parse(readFileSync(file, "utf-8")), (node) => {
      if (node.type !== ELEMENT_NODE) return;
      const a = node.attributes;
      if (a.id) ids.add(unescapeHtml(a.id));
      if (node.name === "a" && a.name) ids.add(unescapeHtml(a.name));
      if (node.name === "link" && /preconnect|dns-prefetch/.test(a.rel ?? "")) return;
      add(a.href);
      add(a.src);
      add(a.poster);
      add(a["data-src"]);
      if (node.name === "form") add(a.action);
      for (const set of [a.srcset, a.imagesrcset]) set?.split(",").forEach((item) => add(item.trim().split(/\s+/)[0]));
      if (node.name === "meta" && /^(og:(image|url)|twitter:image)$/.test(a.property ?? a.name ?? "")) add(a.content);
    });
  }

  const site = { pages, hasFile: (file) => files.has(file), hasId: (key, id) => pages.get(key).has(id) };
  const errors = [];
  for (const { href, from, file } of found) {
    const link = parseLink(href, from);
    if (!link) continue;
    const message = diagnose(link, site, redirects);
    if (message) errors.push({ file: `dist/${file}`, href, message, target: targetOf(link) });
  }
  return { errors, checked: found.length };
}

const unescapeHtml = (value) =>
  value.replace(/&(#x?[0-9a-f]+|amp|lt|gt|quot|apos);/gi, (_entity, code) => {
    if (code[0] !== "#") return { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" }[code.toLowerCase()];
    return String.fromCodePoint(
      parseInt(code.slice(code[1].toLowerCase() === "x" ? 2 : 1), code[1].toLowerCase() === "x" ? 16 : 10),
    );
  });

// ---------------------------------------------------------------------------
// Affichage
// ---------------------------------------------------------------------------

/** Erreurs de dist/ absentes des sources, regroupées par lien (un lien de menu est sur toutes les pages). */
export function distOnlyErrors(distErrors, sourceErrors) {
  const known = new Set(sourceErrors.map((error) => error.target).filter(Boolean));
  const grouped = new Map();
  for (const error of distErrors) {
    if (known.has(error.target)) continue;
    const key = `${error.href}|${error.message}`;
    if (!grouped.has(key)) grouped.set(key, { ...error, others: new Set() });
    else if (grouped.get(key).file !== error.file) grouped.get(key).others.add(error.file);
  }
  return [...grouped.values()].map(({ others, ...error }) => ({
    ...error,
    file: others.size ? `${error.file} (et ${others.size} autres pages)` : error.file,
  }));
}

export function formatErrors(errors) {
  const count = `${errors.length} lien${errors.length > 1 ? "s" : ""} interne${errors.length > 1 ? "s" : ""} à corriger`;
  const lines = errors.map(
    ({ file, line, href, message }) =>
      `  ${file}${line ? `:${line}` : ""}\n      ${href ? `« ${href} » : ` : ""}${message}`,
  );
  return `${count}\n${lines.join("\n")}`;
}
