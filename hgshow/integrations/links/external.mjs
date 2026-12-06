// Contrôle des liens externes : `npm run check:external`. À lancer à la main, jamais pendant le build
// (un site tiers lent ou en panne ne doit pas bloquer un déploiement).
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

const SITE_HOSTS = new Set(["hydrogrow.fr", "www.hydrogrow.fr"]);
const URL_PATTERN = /https?:\/\/[^\s)\]"'<>`]+/g;
const TEXT_FILE = /\.(md|mdx|astro|json|ya?ml|tsx?|jsx?|mjs)$/;
const USER_AGENT = "Mozilla/5.0 (compatible; HydroGrowLinkCheck/1.0; +https://hydrogrow.fr)";

function* walk(dir) {
  for (const name of readdirSync(dir)) {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) yield* walk(full);
    else if (TEXT_FILE.test(name)) yield full;
  }
}

/** Liste les adresses externes des fichiers sous `dirs` : { url, locations: [{ file, line }] } */
export function extractExternalLinks(root, dirs = ["src/content/blog"]) {
  const found = new Map();
  for (const dir of dirs) {
    const start = path.join(root, dir);
    try {
      statSync(start);
    } catch {
      continue;
    }
    for (const file of walk(start)) {
      const relative = path.relative(root, file).split(path.sep).join("/");
      readFileSync(file, "utf-8")
        .split("\n")
        .forEach((text, index) => {
          for (const match of text.matchAll(URL_PATTERN)) {
            // La ponctuation finale d'une phrase n'appartient pas à l'adresse
            const raw = match[0].replace(/[.,;:!?]+$/, "");
            let url;
            try {
              url = new URL(raw);
            } catch {
              continue;
            }
            if (SITE_HOSTS.has(url.hostname)) continue;
            const key = url.href;
            if (!found.has(key)) found.set(key, { url: key, locations: [] });
            found.get(key).locations.push({ file: relative, line: index + 1 });
          }
        });
    }
  }
  return [...found.values()];
}

async function request(url, method, timeout) {
  return fetch(url, {
    method,
    redirect: "manual",
    headers: { "user-agent": USER_AGENT, accept: "text/html,application/xhtml+xml,*/*;q=0.8" },
    signal: AbortSignal.timeout(timeout),
  });
}

/** Suit les redirections à la main pour repérer les redirections permanentes. */
export async function checkUrl(url, { timeout = 15000, maxRedirects = 5 } = {}) {
  let current = url;
  let permanentTo = null;
  try {
    for (let hop = 0; hop <= maxRedirects; hop++) {
      let response = await request(current, "HEAD", timeout);
      // Beaucoup de serveurs refusent ou faussent HEAD
      if (response.status >= 400) response = await request(current, "GET", timeout);
      response.body?.cancel().catch(() => {});
      const { status } = response;
      if (status >= 300 && status < 400 && response.headers.get("location")) {
        const next = new URL(response.headers.get("location"), current).href;
        // Un DOI redirige toujours vers l'éditeur : c'est sa forme stable, il n'y a rien à mettre à jour
        const isDoi = new URL(url).hostname === "doi.org";
        if ((status === 301 || status === 308) && !permanentTo && !isDoi) permanentTo = next;
        current = next;
        continue;
      }
      return classify(url, status, permanentTo ? current : null);
    }
    return { url, level: "warning", message: `Plus de ${maxRedirects} redirections` };
  } catch (error) {
    const code = error.cause?.code ?? error.name;
    if (code === "ENOTFOUND") return { url, level: "error", message: "Domaine introuvable" };
    if (code === "TimeoutError" || code === "AbortError") return { url, level: "warning", message: "Délai dépassé" };
    return { url, level: "warning", message: `Échec de la requête (${code})` };
  }
}

function classify(url, status, movedTo) {
  if (status === 404 || status === 410) return { url, level: "error", status, message: `Page introuvable (${status})` };
  if (status >= 200 && status < 300) {
    return movedTo
      ? { url, level: "warning", status, message: `Adresse déplacée, à mettre à jour : ${movedTo}` }
      : { url, level: "ok", status };
  }
  // Refus aux robots, limite de débit, panne passagère : à vérifier à la main
  return { url, level: "warning", status, message: `Réponse ${status} (vérifier à la main)` };
}

/** Contrôle toutes les adresses, `concurrency` à la fois. */
export async function checkLinks(links, { concurrency = 5, ...options } = {}, onProgress = () => {}) {
  const results = new Array(links.length);
  let next = 0;
  let done = 0;
  async function worker() {
    while (next < links.length) {
      const index = next++;
      results[index] = { ...links[index], ...(await checkUrl(links[index].url, options)) };
      onProgress(++done, links.length);
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, links.length) }, worker));
  return results;
}

export function formatReport(results) {
  const lines = [];
  for (const level of ["error", "warning"]) {
    const group = results.filter((result) => result.level === level);
    if (!group.length) continue;
    lines.push(level === "error" ? `\n✗ ${group.length} lien(s) cassé(s)` : `\n⚠ ${group.length} lien(s) à vérifier`);
    for (const result of group) {
      lines.push(`  ${result.url}\n    ${result.message}`);
      for (const { file, line } of result.locations) lines.push(`    - ${file}:${line}`);
    }
  }
  return lines.join("\n");
}
