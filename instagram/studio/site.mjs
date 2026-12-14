// Contenu du site hydrogrow.fr (articles, photos, logos) : téléchargé depuis le flux
// /studio/contenu.json et gardé dans un cache local. Le studio n'a pas besoin du code du site,
// et continue avec le cache quand le site ne répond pas.
import { existsSync, mkdirSync } from "node:fs";
import { readFile, rename, writeFile } from "node:fs/promises";
import { dirname, join, normalize, resolve, sep } from "node:path";

const HEURE = 3600_000;
const IMAGE = /^\/images\/[^?#\\]+\.(png|jpe?g|webp|avif|svg)$/i;

export function creerSite({ cache, adresse = process.env.HG_SITE ?? "https://hydrogrow.fr", journal = console.error }) {
  const origine = new URL(adresse).origin;
  const dossiers = { images: join(cache, "images"), imagesPubliques: join(cache, "images-publiques") };
  const fichierArticles = join(cache, "articles.json");
  const fichierEmpreintes = join(cache, "empreintes.json");
  for (const d of Object.values(dossiers)) mkdirSync(d, { recursive: true });

  const lire = async (f, defaut) => {
    try { return JSON.parse(await readFile(f, "utf8")); } catch { return defaut; }
  };
  // Écriture en deux temps : une coupure ne laisse pas un fichier à moitié écrit
  const ecrire = async (f, donnees) => {
    mkdirSync(dirname(f), { recursive: true });
    await writeFile(`${f}.tmp`, donnees);
    await rename(`${f}.tmp`, f);
  };
  async function telecharger(url) {
    const u = new URL(url, origine);
    if (u.origin !== origine) throw new Error(`adresse hors du site : ${u.href}`);
    const r = await fetch(u, { signal: AbortSignal.timeout(20000) });
    if (!r.ok) throw new Error(`${u.pathname} : erreur ${r.status}`);
    return Buffer.from(await r.arrayBuffer());
  }
  // « /images/blog/photo.webp » → chemin dans le cache, jamais en dehors
  function cible(base, chemin) {
    if (!IMAGE.test(chemin)) return null;
    const p = normalize(join(base, chemin.slice("/images/".length)));
    return p.startsWith(resolve(base) + sep) ? p : null;
  }

  let dernier = 0, enCours = null;
  async function copier() {
    const contenu = JSON.parse((await telecharger("/studio/contenu.json")).toString("utf8"));
    if (contenu.version !== 1 || !Array.isArray(contenu.articles) || !Array.isArray(contenu.images)) throw new Error("flux du site non reconnu");
    const connues = await lire(fichierEmpreintes, {});
    let echecs = 0;
    for (const { chemin, url, empreinte, publique } of contenu.images) {
      const p = cible(publique ? dossiers.imagesPubliques : dossiers.images, String(chemin));
      if (!p || (connues[chemin] === empreinte && existsSync(p))) continue;
      try {
        await ecrire(p, await telecharger(url));
        connues[chemin] = empreinte;
      } catch (e) {
        echecs++;
        journal(`Image du site non copiée (${chemin}) : ${e.message}`);
      }
    }
    // Une image retirée du site reste dans le cache : d'anciens posts peuvent l'utiliser
    await ecrire(fichierEmpreintes, JSON.stringify(connues));
    await ecrire(fichierArticles, JSON.stringify(contenu.articles));
    if (!echecs) dernier = Date.now();
  }

  // Ne relance rien si la dernière copie date de moins de « age » ; n'échoue jamais
  function synchroniser(age = HEURE) {
    if (Date.now() - dernier < age) return Promise.resolve();
    enCours ??= copier()
      .catch((e) => journal(`Site ${origine} injoignable, le studio garde sa dernière copie : ${e.message}`))
      .finally(() => { enCours = null; });
    return enCours;
  }

  return {
    dossiers,
    synchroniser,
    // Au lancement : attend la première copie seulement s'il n'y a encore rien
    async demarrer() {
      const premiere = !existsSync(fichierArticles);
      const copie = synchroniser(0);
      setInterval(() => synchroniser(0), HEURE).unref();
      if (premiere) await copie;
    },
    articles: () => lire(fichierArticles, []),
  };
}
