// Studio Instagram HydroGrow : serveur local, sans dépendance.
//   node instagram/studio/serveur.mjs          → http://localhost:4400
// Sert l'éditeur, les images du site, enregistre les projets (instagram/projets/*.json,
// ou instagram/projets/<groupe>/*.json pour les projets rangés dans un groupe)
// et exporte les PNG avec Chrome sans interface (instagram/exports/<projet>/1.png, 2.png…).
//
// Plusieurs éditeurs peuvent travailler en même temps (vous dans le navigateur, une IA via
// mcp.mjs ou l'API HTTP) : les modifications passent par des opérations appliquées sur la
// dernière version, et chaque changement est diffusé en direct (/api/evenements).
// Voir IA.md pour l'API.
import { execFile } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, watch } from "node:fs";
import { readFile, writeFile, unlink, readdir, mkdir, rename, rmdir, stat } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { basename, dirname, extname, join, normalize, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { appliquer, assurerIds, difference } from "./public/operations.js";
import { altAuto, depuisArticle, depuisPlan, diapo, legendeDepuisDiapos, verifier } from "./public/auto.js";
import { FONDS, FORMATS, ICONES, MODELES, nouvelId } from "./public/modeles.js";
import { decliner, episodeSuivant, filtrerProjets, planning, projetEpisode, resumeListe, serieDepuisProjet, trierProjets } from "./public/gestion.js";

const ici = dirname(fileURLToPath(import.meta.url));
export const DOSSIERS = {
  public: join(ici, "public"),
  instagram: resolve(ici, ".."),
  exports: resolve(ici, "../exports"),
  projets: resolve(ici, "../projets"),
  medias: resolve(ici, "../medias"),
  images: resolve(ici, "../../hgshow/src/assets/images"), // photos optimisées par le site
  imagesPubliques: resolve(ici, "../../hgshow/public/images"), // logos, SVG, favicons
  blog: resolve(ici, "../../hgshow/src/content/blog"),
  bibliotheque: resolve(ici, "../bibliotheque"), // idées, séries, blocs et groupes de hashtags favoris, réglages
  historique: resolve(ici, "../historique"), // versions successives des projets (EDI-05), hors git
};
for (const d of [DOSSIERS.projets, DOSSIERS.medias, DOSSIERS.exports, DOSSIERS.bibliotheque, DOSSIERS.historique]) mkdirSync(d, { recursive: true });

export const PORT = Number(process.env.PORT ?? 4400);
let portActif = PORT;
const CHROMES = [
  process.env.CHROME,
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
].filter(Boolean);

const TYPES = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8", ".json": "application/json; charset=utf-8", ".svg": "image/svg+xml",
  ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp", ".avif": "image/avif", ".gif": "image/gif",
  ".md": "text/markdown; charset=utf-8",
};
const IMAGES = new Set([".png", ".jpg", ".jpeg", ".webp", ".avif", ".svg"]);
const SLUG = /^[a-z0-9][a-z0-9-]{0,80}$/;

// Chemin sûr à l'intérieur d'un dossier (pas de « .. »)
function dans(base, rel) {
  const p = normalize(join(base, decodeURIComponent(rel)));
  return p === base || p.startsWith(base + sep) ? p : null;
}

// ---------- Diffusion en direct (Server-Sent Events) ----------

const abonnes = new Set();
export function diffuser(evt) {
  const msg = `data: ${JSON.stringify({ ...evt, quand: Date.now() })}\n\n`;
  for (const res of abonnes) res.write(msg);
}
setInterval(() => { for (const res of abonnes) res.write(": ping\n\n"); }, 25000).unref();

// Qui fait quoi : le navigateur et les IA signalent ce qu'ils regardent ou font
const presences = new Map();
function presencesActives() {
  const limite = Date.now() - 90_000;
  for (const [k, v] of presences) if (v.quand < limite) presences.delete(k);
  return [...presences.values()];
}
function signaler(p) {
  const qui = String(p.qui ?? "inconnu").slice(0, 40);
  const v = { qui, ia: p.ia ?? qui !== "humain", projet: p.projet ?? null, diapo: p.diapo ?? null, numero: p.numero ?? null, onglet: p.onglet ?? null, champ: p.champ ?? null, activite: p.activite ? String(p.activite).slice(0, 140) : "", quand: Date.now() };
  presences.set(qui, v);
  diffuser({ type: "presence", presences: presencesActives() });
  return v;
}

// ---------- Projets : lecture, écriture, verrou par projet ----------

// ---------- Groupes de publications (GES-06) ----------
// Un groupe est un vrai sous-dossier de instagram/projets ; un projet sans groupe reste à la
// racine. L'emplacement d'un fichier fait foi : il n'est pas recopié dans le JSON.

const RESERVES = /^(con|prn|aux|nul|com\d|lpt\d)$/i;
export function nomGroupe(brut) {
  const n = String(brut ?? "").normalize("NFC").replace(/[<>:"/\\|?*\u0000-\u001f]/g, " ").replace(/\s+/g, " ").trim().replace(/^[.\s]+|[.\s]+$/g, "").slice(0, 60).trim();
  if (!n) throw Object.assign(new Error("Donnez un nom au groupe."), { code: 400 });
  if (RESERVES.test(n)) throw Object.assign(new Error(`« ${n} » est un nom réservé par Windows.`), { code: 400 });
  return n;
}
const memeNom = (a, b) => a.localeCompare(b, "fr", { sensitivity: "base" }) === 0;

const emplacements = new Map(); // slug → groupe ("" = racine)
function indexer() {
  emplacements.clear();
  const voir = (groupe) => {
    for (const e of readdirSync(join(DOSSIERS.projets, groupe), { withFileTypes: true })) {
      if (e.isFile() && e.name.endsWith(".json") && !emplacements.has(e.name.slice(0, -5))) emplacements.set(e.name.slice(0, -5), groupe);
      else if (!groupe && e.isDirectory() && !e.name.startsWith(".")) voir(e.name);
    }
  };
  voir("");
  return emplacements;
}
export function groupeDe(slug) {
  const g = emplacements.get(slug);
  if (g !== undefined && existsSync(join(DOSSIERS.projets, g, `${slug}.json`))) return g;
  return indexer().get(slug);
}
const fichierProjet = (slug, groupe = groupeDe(slug) ?? "") => join(DOSSIERS.projets, groupe, `${slug}.json`);

export async function listeGroupes() {
  const parGroupe = new Map();
  for (const g of indexer().values()) parGroupe.set(g, (parGroupe.get(g) ?? 0) + 1);
  const dossiers = readdirSync(DOSSIERS.projets, { withFileTypes: true }).filter((e) => e.isDirectory() && !e.name.startsWith(".")).map((e) => e.name);
  return {
    groupes: dossiers.sort((a, b) => a.localeCompare(b, "fr", { sensitivity: "base", numeric: true })).map((nom) => ({ nom, projets: parGroupe.get(nom) ?? 0 })),
    sansGroupe: parGroupe.get("") ?? 0,
  };
}
function groupeExistant(nom) {
  const n = nomGroupe(nom);
  const trouve = readdirSync(DOSSIERS.projets, { withFileTypes: true }).find((e) => e.isDirectory() && memeNom(e.name, n));
  if (!trouve) throw Object.assign(new Error(`Groupe « ${n} » introuvable.`), { code: 404 });
  return trouve.name;
}
const diffuserGroupes = (meta, message) => diffuser({ type: "groupes", auteur: meta.auteur ?? "inconnu", message });

export async function creerGroupe(nom, meta = {}) {
  const n = nomGroupe(nom);
  if (readdirSync(DOSSIERS.projets).some((x) => memeNom(x, n))) throw Object.assign(new Error(`Le groupe « ${n} » existe déjà.`), { code: 409 });
  await mkdir(join(DOSSIERS.projets, n));
  diffuserGroupes(meta, `Groupe « ${n} » créé`);
  return { nom: n, projets: 0 };
}

export async function renommerGroupe(ancien, nouveau, meta = {}) {
  const a = groupeExistant(ancien);
  const n = nomGroupe(nouveau);
  if (a === n) return { nom: n };
  if (!memeNom(a, n) && readdirSync(DOSSIERS.projets).some((x) => memeNom(x, n))) throw Object.assign(new Error(`Le groupe « ${n} » existe déjà.`), { code: 409 });
  const slugs = [...indexer()].filter(([, g]) => g === a).map(([s]) => s);
  await Promise.all(slugs.map((s) => verrous.get(s))); // laisse finir les écritures en cours
  await rename(join(DOSSIERS.projets, a), join(DOSSIERS.projets, n));
  indexer();
  diffuserGroupes(meta, `Groupe « ${a} » renommé en « ${n} »`);
  return { nom: n, projets: slugs.length };
}

// Supprime le dossier ; ses projets reviennent à la racine (« Sans groupe »), rien n'est effacé
export async function supprimerGroupe(nom, meta = {}) {
  const a = groupeExistant(nom);
  const slugs = [...indexer()].filter(([, g]) => g === a).map(([s]) => s);
  if (slugs.length) await deplacerProjets(slugs, "", { ...meta, silencieux: true });
  try { await rmdir(join(DOSSIERS.projets, a)); }
  catch { throw Object.assign(new Error(`Les projets de « ${a} » sont revenus sans groupe, mais le dossier contient d'autres fichiers : il n'a pas été supprimé.`), { code: 409 }); }
  indexer();
  diffuserGroupes(meta, `Groupe « ${a} » supprimé`);
  return { ok: true, deplaces: slugs };
}

// Range des projets dans un groupe ("" = sans groupe). Un groupe inconnu est créé.
export async function deplacerProjets(slugs, groupe = "", meta = {}) {
  if (!Array.isArray(slugs) || !slugs.length) throw Object.assign(new Error("Indiquez les projets à déplacer."), { code: 400 });
  let cible = "";
  if (groupe) {
    const n = nomGroupe(groupe);
    cible = readdirSync(DOSSIERS.projets, { withFileTypes: true }).find((e) => e.isDirectory() && memeNom(e.name, n))?.name ?? n;
    await mkdir(join(DOSSIERS.projets, cible), { recursive: true });
  }
  const deplaces = [];
  for (const slug of slugs) {
    if (!SLUG.test(slug)) throw Object.assign(new Error(`Nom de projet invalide : ${slug}`), { code: 400 });
    await sousVerrou(slug, async () => {
      const avant = groupeDe(slug);
      if (avant === undefined) throw Object.assign(new Error(`Projet « ${slug} » introuvable.`), { code: 404 });
      if (avant === cible) return;
      await rename(fichierProjet(slug, avant), fichierProjet(slug, cible));
      emplacements.set(slug, cible);
      deplaces.push(slug);
      diffuser({ type: "deplace", slug, groupe: cible, avant, auteur: meta.auteur ?? "inconnu" });
    });
  }
  if (!meta.silencieux) diffuserGroupes(meta, `${deplaces.length} projet${deplaces.length > 1 ? "s" : ""} ${cible ? `rangé${deplaces.length > 1 ? "s" : ""} dans « ${cible} »` : `sorti${deplaces.length > 1 ? "s" : ""} de leur groupe`}`);
  return { groupe: cible, deplaces };
}
const derniersEcrits = new Map(); // slug → contenu écrit par le serveur (pour ignorer nos propres écritures)
const verrous = new Map();
function sousVerrou(slug, fn) {
  const suite = (verrous.get(slug) ?? Promise.resolve()).then(fn, fn);
  verrous.set(slug, suite.catch(() => {}));
  return suite;
}

export async function charger(slug) {
  if (!SLUG.test(slug)) throw Object.assign(new Error("Nom de projet invalide."), { code: 400 });
  let brut;
  try { brut = await readFile(fichierProjet(slug), "utf8"); }
  catch { throw Object.assign(new Error(`Projet « ${slug} » introuvable.`), { code: 404 }); }
  const p = assurerIds(JSON.parse(brut));
  p.slug = slug;
  p.version ??= 1;
  return p;
}

// ---------- Historique des versions (EDI-05) ----------
// Chaque écriture met à jour la photo de la tranche de 10 minutes en cours : on garde donc l'état
// du projet toutes les 10 minutes d'édition, pendant 2 jours, puis le dernier état de chaque jour
// pendant 90 jours. Une restauration ouvre toujours une nouvelle tranche, pour pouvoir revenir
// en arrière. Fichiers : instagram/historique/<projet>/<début de la tranche>.json (hors git).

const TRANCHE = 10 * 60_000, RECENT = 48 * 3600_000, GARDE = 90 * 24 * 3600_000;
const dossierVersions = (slug) => join(DOSSIERS.historique, slug);
const idVersion = (quand) => new Date(quand).toISOString().replace(/[:.]/g, "-");
const dateVersion = (id) => Date.parse(id.replace(/T(\d\d)-(\d\d)-(\d\d)-(\d+)Z$/, "T$1:$2:$3.$4Z"));
const ID_VERSION = /^\d{4}-\d\d-\d\dT\d\d-\d\d-\d\d-\d{3}Z$/;
const idsVersions = async (slug) => (await readdir(dossierVersions(slug)).catch(() => [])).filter((f) => ID_VERSION.test(f.slice(0, -5))).map((f) => f.slice(0, -5)).sort();

async function instantane(slug, p, { auteur = "inconnu", message = "", jalon = false, avant = null } = {}) {
  const dossier = dossierVersions(slug);
  await mkdir(dossier, { recursive: true });
  let ids = await idsVersions(slug);
  // Premier passage sur un projet existant : on garde aussi l'état d'avant la modification
  if (!ids.length && avant) {
    const id = idVersion(Date.parse(avant.modifie ?? "") || Date.now() - TRANCHE);
    await writeFile(join(dossier, `${id}.json`), JSON.stringify({ quand: avant.modifie ?? null, version: avant.version, auteurs: [], message: "État avant les modifications suivies", projet: avant }));
    ids = [id];
  }
  const maintenant = Date.now();
  const dernier = ids.at(-1);
  let id = idVersion(maintenant), auteurs = [auteur], messages = message ? [message] : [];
  if (dernier && !jalon && maintenant - dateVersion(dernier) < TRANCHE) {
    try {
      const a = JSON.parse(await readFile(join(dossier, `${dernier}.json`), "utf8"));
      if (!a.jalon) {
        id = dernier;
        auteurs = [...new Set([...(a.auteurs ?? []), auteur])];
        messages = [...new Set([...(a.messages ?? []), ...messages])].slice(-8);
      }
    } catch {}
  }
  await writeFile(join(dossier, `${id}.json`), JSON.stringify({ quand: new Date(maintenant).toISOString(), version: p.version, auteurs, messages, ...(jalon ? { jalon: true } : {}), projet: p }));
  // Élagage : tout ce qui a moins de 2 jours, puis le dernier état de chaque jour
  const parJour = new Map();
  for (const x of await idsVersions(slug)) {
    const age = maintenant - dateVersion(x);
    if (age > GARDE) await unlink(join(dossier, `${x}.json`)).catch(() => {});
    else if (age > RECENT) {
      const jour = x.slice(0, 10);
      if (parJour.has(jour)) await unlink(join(dossier, `${parJour.get(jour)}.json`)).catch(() => {});
      parJour.set(jour, x);
    }
  }
}

export async function versions(slug) {
  if (!SLUG.test(slug)) throw Object.assign(new Error("Nom de projet invalide."), { code: 400 });
  const out = [];
  for (const id of (await idsVersions(slug)).reverse()) {
    try {
      const v = JSON.parse(await readFile(join(dossierVersions(slug), `${id}.json`), "utf8"));
      out.push({ id, debut: new Date(dateVersion(id)).toISOString(), quand: v.quand, version: v.version, auteurs: v.auteurs ?? [], messages: v.messages ?? [], restauration: !!v.jalon, titre: v.projet?.titre, format: v.projet?.format, decor: v.projet?.decor, diapos: v.projet?.diapos?.length ?? 0, apercu: v.projet?.diapos?.[0] ?? null });
    } catch {}
  }
  return out;
}

export async function lireVersion(slug, id) {
  if (!SLUG.test(slug) || !ID_VERSION.test(String(id))) throw Object.assign(new Error("Version invalide."), { code: 400 });
  try { return JSON.parse(await readFile(join(dossierVersions(slug), `${id}.json`), "utf8")); }
  catch { throw Object.assign(new Error(`Version « ${id} » introuvable.`), { code: 404 }); }
}

// Remet le projet dans l'état d'une version, par des opérations : les autres éditeurs suivent en direct
export async function restaurerVersion(slug, id, meta = {}) {
  const v = await lireVersion(slug, id);
  return sousVerrou(slug, async () => {
    const courant = await charger(slug);
    const ancien = assurerIds(structuredClone(v.projet));
    ancien.demandes = courant.demandes; // les demandes à l'IA en cours ne reviennent pas en arrière
    const ops = difference(courant, ancien);
    if (!ops.length) return { projet: courant, ops: 0 };
    const nouveau = appliquer(courant, ops);
    nouveau.version = courant.version + 1;
    const quand = new Date(v.quand ?? dateVersion(id)).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short", timeZone: process.env.TZ || undefined });
    await ecrire(slug, nouveau, { auteur: meta.auteur ?? "inconnu", source: meta.source ?? null, message: `Version du ${quand} restaurée`, ops, jalon: true });
    return { projet: nouveau, ops: ops.length };
  });
}

// Un nouveau projet va dans `groupe` s'il est donné ; un projet existant reste où il est
async function ecrire(slug, p, { auteur = "inconnu", message = "", source = null, ops = null, groupe, jalon = false, avant = null } = {}) {
  p.slug = slug;
  delete p.groupe;
  p.modifie = new Date().toISOString();
  const texte = JSON.stringify(p, null, 2) + "\n";
  derniersEcrits.set(slug, texte);
  let g = groupeDe(slug);
  if (g === undefined) {
    g = groupe ? nomGroupe(groupe) : "";
    if (g) {
      g = readdirSync(DOSSIERS.projets, { withFileTypes: true }).find((e) => e.isDirectory() && memeNom(e.name, g))?.name ?? g;
      await mkdir(join(DOSSIERS.projets, g), { recursive: true });
    }
  }
  await writeFile(fichierProjet(slug, g), texte);
  emplacements.set(slug, g);
  await instantane(slug, p, { auteur, message, jalon, avant }).catch(() => {});
  diffuser({ type: "projet", slug, version: p.version, auteur, message, source, ops });
  return p;
}

// Applique des opérations sur la dernière version, sans écraser les autres éditeurs
export function modifierProjet(slug, ops, meta = {}) {
  return sousVerrou(slug, async () => {
    const courant = await charger(slug);
    const erreurs = [];
    const nouveau = appliquer(courant, ops, { erreurs });
    nouveau.version = courant.version + 1;
    await ecrire(slug, nouveau, { ...meta, ops, avant: courant });
    return { projet: nouveau, erreurs };
  });
}

export async function listeProjets() {
  const liste = [];
  for (const [slug, groupe] of [...indexer()]) {
    try {
      const p = JSON.parse(await readFile(fichierProjet(slug, groupe), "utf8"));
      liste.push({ ...resumeListe(p, slug), groupe });
    } catch {}
  }
  return liste;
}

// Recherche et tri (GES-04) : { q, statut, format, hashtag, serie, depuis, jusqua, sansDate, tri }
export async function rechercherProjets(criteres = {}) {
  return trierProjets(filtrerProjets(await listeProjets(), criteres), criteres.tri ?? "date");
}

// ---------- Bibliothèque : idées, séries, blocs et groupes de hashtags (instagram/bibliotheque) ----------

export const COLLECTIONS = {
  idees: "Banque d'idées (GES-05) : { id, texte, format?, note?, cree }",
  series: "Séries récurrentes (CRE-05) : { id, nom, titre (avec {n}), format, pied, decor, depart, diapos, legende }",
  blocs: "Blocs de légende favoris (LEG-02) : { id, nom, texte }",
  groupes: "Groupes de hashtags favoris (LEG-02) : { id, nom, hashtags: [] }",
};
const fichierCollection = (nom) => join(DOSSIERS.bibliotheque, `${nom}.json`);
function verifierCollection(nom) {
  if (!COLLECTIONS[nom]) throw Object.assign(new Error(`Collection « ${nom} » inconnue (${Object.keys(COLLECTIONS).join(", ")}).`), { code: 404 });
}
export async function lireCollection(nom) {
  verifierCollection(nom);
  try { return JSON.parse(await readFile(fichierCollection(nom), "utf8")); } catch { return []; }
}
// fn reçoit la liste et la modifie (ou en renvoie une nouvelle) ; écrit sous verrou
export function modifierCollection(nom, fn, meta = {}) {
  verifierCollection(nom);
  return sousVerrou(`c:${nom}`, async () => {
    const liste = await lireCollection(nom);
    const res = (await fn(liste)) ?? liste;
    await writeFile(fichierCollection(nom), JSON.stringify(res, null, 2) + "\n");
    diffuser({ type: "collection", nom, auteur: meta.auteur ?? "inconnu", message: meta.message ?? "" });
    return res;
  });
}
export async function ajouterElement(nom, el, meta) {
  let cree;
  await modifierCollection(nom, (l) => {
    let id = el.id ?? (nom === "series" ? slugifier(el.nom ?? "serie") : nouvelId());
    while (l.some((x) => x.id === id)) id = `${id}-2`;
    cree = { ...el, id, cree: el.cree ?? new Date().toISOString() };
    l.push(cree);
  }, meta);
  return cree;
}
export async function majElement(nom, id, valeurs, meta) {
  let maj;
  await modifierCollection(nom, (l) => {
    const i = l.findIndex((x) => x.id === id);
    if (i < 0) throw Object.assign(new Error(`« ${id} » introuvable dans ${nom}.`), { code: 404 });
    maj = l[i] = { ...l[i], ...valeurs, id };
  }, meta);
  return maj;
}
export const retirerElement = (nom, id, meta) => modifierCollection(nom, (l) => l.filter((x) => x.id !== id), meta);

const REGLAGES = join(DOSSIERS.bibliotheque, "reglages.json");
export async function reglages() {
  try { return { rythme: 2, ...JSON.parse(await readFile(REGLAGES, "utf8")) }; } catch { return { rythme: 2 }; }
}
export async function changerReglages(v, meta = {}) {
  const r = { ...(await reglages()), ...v };
  r.rythme = Math.max(0, Math.min(14, Number(r.rythme) || 0));
  await writeFile(REGLAGES, JSON.stringify(r, null, 2) + "\n");
  diffuser({ type: "collection", nom: "reglages", auteur: meta.auteur ?? "inconnu" });
  return r;
}

// Calendrier (GES-01) : posts prévus par semaine et semaines sous le rythme visé
export async function calendrier({ debut, fin, rythme } = {}) {
  const r = await reglages();
  return planning(await listeProjets(), { debut: debut || undefined, fin: fin || undefined, rythme: rythme ?? r.rythme });
}

// Idée → projet (GES-05). mode : "vierge" (couverture + fin) | "carrousel" | "plan" (avec plan) | "serie" (avec serie)
export async function transformerIdee(id, { mode = "carrousel", plan, format, date, serie } = {}, meta = {}) {
  const idee = (await lireCollection("idees")).find((x) => x.id === id);
  if (!idee) throw Object.assign(new Error(`Idée « ${id} » introuvable.`), { code: 404 });
  const titre = idee.texte.replace(/\s+/g, " ").trim().slice(0, 90);
  let p;
  if (mode === "serie") p = await nouvelEpisode(serie, { date }, meta);
  else
    p = await creerProjet(
      {
        titre,
        format: format ?? idee.format ?? "portrait",
        date: date ?? "",
        ...(mode === "plan" ? { plan: plan || `# ${titre}\n---\n## Premier point\n---\n! À retenir` } : mode === "carrousel" ? { diapos: [{ modele: "couverture", champs: { titre } }, { modele: "fiche", champs: { titre: "Premier point" } }, { modele: "fin" }] } : { pied: (format ?? idee.format) === "story" ? "logo" : "site", diapos: [{ modele: "couverture", champs: { titre, ...((format ?? idee.format) === "story" ? { alignement: "centre", cercles: "centre", logoHaut: false } : { sur: "", logoHaut: false }) } }] }),
        legende: { texte: idee.note ? `${titre}\n\n${idee.note}` : "", hashtags: ["hydroponie", "HydroGrow"] },
      },
      meta,
    );
  await retirerElement("idees", id, { ...meta, message: `Idée transformée en « ${p.titre} »` });
  return p;
}

// Épisode suivant d'une série (CRE-05)
export async function nouvelEpisode(serieId, { date = "", numero } = {}, meta = {}) {
  const serie = (await lireCollection("series")).find((x) => x.id === serieId);
  if (!serie) throw Object.assign(new Error(`Série « ${serieId} » introuvable.`), { code: 404 });
  const n = Number(numero) || episodeSuivant(serie, await listeProjets());
  const e = projetEpisode(serie, n);
  return creerProjet({ ...e, date }, meta);
}

export async function creerSerie({ depuis, nom, titre, depart, ...reste } = {}, meta = {}) {
  const base = depuis ? serieDepuisProjet(await charger(depuis), { nom, titre }) : { nom, titre: titre ?? `${nom} n°{n}`, format: "portrait", pied: "pagination", diapos: [], legende: { texte: "", hashtags: [] } };
  if (!base.nom) throw Object.assign(new Error("Donnez un nom à la série."), { code: 400 });
  const serie = await ajouterElement("series", { ...base, ...reste, depart: Number(depart) || 1 }, meta);
  // Le projet d'origine devient le premier épisode s'il n'a pas encore de numéro
  if (depuis) {
    const p = await charger(depuis);
    if (!p.serie) await modifierProjet(depuis, [{ op: "projet", champ: "serie", valeur: serie.id }, { op: "projet", champ: "numero", valeur: p.numero ?? serie.depart }], { ...meta, message: `Projet rattaché à la série « ${serie.nom} »` });
  }
  return serie;
}

// Déclinaison d'un post dans un autre format (CRE-04)
export async function declinerProjet(slug, options = {}, meta = {}) {
  const p = await charger(slug);
  if (options.format === (p.format ?? "portrait")) throw Object.assign(new Error("Choisissez un autre format que celui du projet."), { code: 400 });
  return creerProjet(decliner(p, options), meta);
}

// Demandes en attente pour l'IA (accroches, relecture…), tous projets confondus
export async function demandesEnAttente() {
  const out = [];
  for (const r of (await listeProjets()).filter((x) => x.demandes)) {
    const p = await charger(r.slug).catch(() => null);
    for (const d of p?.demandes ?? []) out.push({ projet: r.slug, titre: p.titre, ...d });
  }
  return out;
}

const slugifier = (s) =>
  String(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").replace(/^(.{0,50})(-.*)?$/, "$1") || "post";

// Crée un projet depuis un titre, un plan écrit, un article du blog ou une liste de diapos
export async function creerProjet({ titre, format = "portrait", pied, plan, article, diapos, legende, statut = "brouillon", date = "", serie, numero, origine, decor, groupe } = {}, meta = {}) {
  let base = { titre: titre ?? "Nouveau post", diapos: [], legende: null };
  if (article) {
    const a = (await articles()).find((x) => x.slug === article);
    if (!a) throw Object.assign(new Error(`Article « ${article} » introuvable.`), { code: 404 });
    base = { ...depuisArticle(a), ...(titre ? { titre } : {}) };
  } else if (plan) base.diapos = depuisPlan(plan);
  else if (diapos?.length) base.diapos = appliquer({ diapos: [] }, diapos.map((d) => ({ op: "ajouter", ...d }))).diapos;
  else base.diapos = [diapo("couverture"), diapo("fin")];
  if (!FORMATS[format]) format = "portrait";

  const liste = await listeProjets();
  const n = Math.max(0, ...liste.map((p) => parseInt(p.slug) || 0)) + 1;
  let slug = `${n}-${slugifier(base.titre)}`;
  while (liste.some((p) => p.slug === slug)) slug += "-2";
  const p = assurerIds({
    slug, version: 1, titre: base.titre, format, pied: pied ?? (base.diapos.length > 1 ? "pagination" : "site"), site: "hydrogrow.fr", statut, date,
    ...(serie ? { serie, numero: numero ?? null } : {}), ...(origine ? { origine } : {}), ...(decor ? { decor } : {}),
    legende: legende ?? base.legende ?? { texte: "", hashtags: ["hydroponie", "HydroGrow"] },
    diapos: base.diapos,
  });
  if (!p.legende.texte) p.legende.texte = legendeDepuisDiapos(p.diapos);
  for (const d of p.diapos) d.alt ||= altAuto(d);
  await ecrire(slug, p, { ...meta, groupe: groupe ?? (origine ? groupeDe(origine) : "") });
  diffuser({ type: "nouveau", slug, titre: p.titre, auteur: meta.auteur ?? "inconnu" });
  return p;
}

// Les modifications faites directement dans les fichiers JSON (par une IA, un éditeur de
// texte, git…) sont aussi diffusées au studio.
function surveillerFichiers() {
  const delais = new Map();
  try {
    let groupesPlusTard;
    watch(DOSSIERS.projets, { recursive: true }, (_, nom) => {
      if (!nom) return;
      if (!nom.endsWith(".json")) {
        // Dossier créé, renommé ou supprimé à la main : l'accueil recharge ses groupes
        clearTimeout(groupesPlusTard);
        groupesPlusTard = setTimeout(() => diffuser({ type: "groupes", auteur: "fichier", message: "" }), 300);
        return;
      }
      const slug = basename(nom).slice(0, -5);
      clearTimeout(delais.get(slug));
      delais.set(slug, setTimeout(async () => {
        const texte = await readFile(fichierProjet(slug), "utf8").catch(() => null);
        if (texte == null || texte === derniersEcrits.get(slug)) return;
        derniersEcrits.set(slug, texte);
        try {
          const p = JSON.parse(texte);
          diffuser({ type: "projet", slug, version: p.version ?? 0, auteur: "fichier", message: "Le fichier du projet a été modifié." });
        } catch {}
      }, 150));
    });
  } catch {}
}

// ---------- Articles et images ----------

async function fichiersImages(base, prefixe, sous = "") {
  const out = [];
  for (const e of await readdir(join(base, sous), { withFileTypes: true }).catch(() => [])) {
    const rel = sous ? `${sous}/${e.name}` : e.name;
    if (e.isDirectory()) out.push(...(await fichiersImages(base, prefixe, rel)));
    else if (IMAGES.has(extname(e.name).toLowerCase()) && !/^(logo|favicon|_)/.test(e.name)) out.push(`${prefixe}/${rel}`);
  }
  return out;
}
export async function images() {
  const site = await Promise.all([DOSSIERS.images, DOSSIERS.imagesPubliques].map((d) => fichiersImages(d, "/images")));
  return { medias: await fichiersImages(DOSSIERS.medias, "/medias"), site: site.flat().sort() };
}

// ---------- Médiathèque (EDI-04) ----------
// Étiquettes libres (instagram/bibliotheque/medias.json : { "/medias/x.jpg": ["basilic"] }),
// définition lue dans l'en-tête des fichiers, projets qui utilisent chaque image.

export const DEFINITION_MIN = 1080; // px : en dessous, une photo plein cadre est agrandie, donc floue
const ETIQUETTES = join(DOSSIERS.bibliotheque, "medias.json");
const normal = (s) => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

// Largeur et hauteur d'une image d'après son en-tête (png, jpeg, webp, avif, svg)
export function dimensions(b) {
  try {
    if (b.length > 24 && b.readUInt32BE(0) === 0x89504e47) return { l: b.readUInt32BE(16), h: b.readUInt32BE(20) };
    if (b[0] === 0xff && b[1] === 0xd8) {
      for (let o = 2; o + 9 < b.length; ) {
        if (b[o] !== 0xff) { o++; continue; }
        const m = b[o + 1];
        if (m === 0xff || m === 0x01 || (m >= 0xd0 && m <= 0xd8)) { o += m === 0xff ? 1 : 2; continue; }
        if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return { h: b.readUInt16BE(o + 5), l: b.readUInt16BE(o + 7) };
        o += 2 + b.readUInt16BE(o + 2);
      }
    }
    if (b.toString("ascii", 0, 4) === "RIFF" && b.toString("ascii", 8, 12) === "WEBP") {
      const t = b.toString("ascii", 12, 16);
      if (t === "VP8X") return { l: 1 + b.readUIntLE(24, 3), h: 1 + b.readUIntLE(27, 3) };
      if (t === "VP8L") { const v = b.readUInt32LE(21); return { l: (v & 0x3fff) + 1, h: ((v >>> 14) & 0x3fff) + 1 }; }
      if (t === "VP8 ") return { l: b.readUInt16LE(26) & 0x3fff, h: b.readUInt16LE(28) & 0x3fff };
    }
    if (b.toString("ascii", 4, 8) === "ftyp") {
      const i = b.indexOf("ispe");
      if (i > 0) return { l: b.readUInt32BE(i + 8), h: b.readUInt32BE(i + 12) };
    }
    const svg = b.toString("utf8", 0, 2000);
    if (/<svg/i.test(svg)) return { vectoriel: true };
  } catch {}
  return null;
}

const cacheDimensions = new Map(); // chemin → { cle, dims }
async function dimensionsFichier(chemin) {
  const st = await stat(chemin).catch(() => null);
  if (!st) return null;
  const cle = `${st.size}:${st.mtimeMs}`;
  const c = cacheDimensions.get(chemin);
  if (c?.cle === cle) return c.dims;
  const dims = { ...(dimensions(await readFile(chemin)) ?? {}), poids: st.size };
  cacheDimensions.set(chemin, { cle, dims });
  return dims;
}

export async function lireEtiquettes() {
  try { return JSON.parse(await readFile(ETIQUETTES, "utf8")); } catch { return {}; }
}
export function etiqueterMedia(url, etiquettes, meta = {}) {
  if (!/^\/(medias|images)\//.test(String(url ?? ""))) throw Object.assign(new Error("Indiquez l'adresse d'une image (/medias/… ou /images/…)."), { code: 400 });
  const liste = [...new Set((Array.isArray(etiquettes) ? etiquettes : String(etiquettes ?? "").split(","))
    .map((t) => String(t).replace(/^#/, "").replace(/\s+/g, " ").trim().toLowerCase().slice(0, 40)).filter(Boolean))].slice(0, 20);
  return sousVerrou("c:medias", async () => {
    const tout = await lireEtiquettes();
    if (liste.length) tout[url] = liste;
    else delete tout[url];
    await writeFile(ETIQUETTES, JSON.stringify(tout, null, 2) + "\n");
    diffuser({ type: "collection", nom: "medias", auteur: meta.auteur ?? "inconnu", message: "" });
    return { url, etiquettes: liste };
  });
}

// Projets et diapos qui utilisent chaque image (champs de type image des modèles)
async function usagesImages() {
  const usages = new Map();
  for (const [slug, groupe] of [...indexer()]) {
    let p;
    try { p = JSON.parse(await readFile(fichierProjet(slug, groupe), "utf8")); } catch { continue; }
    (p.diapos ?? []).forEach((d, i) => {
      for (const c of MODELES[d.modele]?.champs ?? []) {
        if (c.type !== "image") continue;
        if (d.modele === "fetes" && c.id === "image" && d.champs?.visuel !== "photo") continue;
        const url = d.champs?.[c.id] ?? c.defaut;
        if (!url) continue;
        if (!usages.has(url)) usages.set(url, []);
        const u = usages.get(url);
        const deja = u.find((x) => x.projet === slug);
        if (deja) deja.diapos.push(i + 1);
        else u.push({ projet: slug, titre: p.titre, statut: p.statut, date: p.date ?? "", diapos: [i + 1] });
      }
    });
  }
  return usages;
}

// criteres : { q (nom ou étiquette), etiquette, filtre: "medias" | "site" | "utilisees" | "inutilisees" | "basses" }
export async function mediatheque({ q = "", etiquette = "", filtre = "" } = {}) {
  const sources = [
    ["medias", DOSSIERS.medias, "/medias"],
    ["site", DOSSIERS.images, "/images"],
    ["site", DOSSIERS.imagesPubliques, "/images"],
  ];
  const [etiq, usages] = await Promise.all([lireEtiquettes(), usagesImages()]);
  const vus = new Set();
  const out = [];
  for (const [source, base, prefixe] of sources) {
    for (const url of await fichiersImages(base, prefixe)) {
      if (vus.has(url)) continue;
      vus.add(url);
      const d = (await dimensionsFichier(dans(base, url.slice(prefixe.length + 1)))) ?? {};
      const basse = !d.vectoriel && d.l > 0 && Math.min(d.l, d.h) < DEFINITION_MIN;
      out.push({ url, nom: url.split("/").pop(), source, ...(d.vectoriel ? { vectoriel: true } : { l: d.l ?? null, h: d.h ?? null }), poids: d.poids ?? null, basse, etiquettes: etiq[url] ?? [], usages: usages.get(url) ?? [] });
    }
  }
  const mots = normal(q).split(/\s+/).filter(Boolean);
  return out
    .filter((m) => !mots.length || mots.every((w) => normal(`${m.url} ${m.etiquettes.join(" ")} ${m.usages.map((u) => u.titre).join(" ")}`).includes(w)))
    .filter((m) => !etiquette || m.etiquettes.some((t) => normal(t) === normal(etiquette)))
    .filter((m) => ({ medias: m.source === "medias", site: m.source === "site", utilisees: m.usages.length > 0, inutilisees: !m.usages.length, basses: m.basse })[filtre] ?? true)
    .sort((a, b) => (a.source === b.source ? 0 : a.source === "medias" ? -1 : 1));
}

// Lecture volontairement simple du front matter des articles (une clé par ligne)
function lireArticle(nom, md) {
  const m = md.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/);
  if (!m) return null;
  const fm = m[1];
  const champ = (cle) => fm.match(new RegExp(`^${cle}:\\s*(.*)$`, "m"))?.[1]?.trim() ?? "";
  const sansGuillemets = (s) => s.replace(/^"(.*)"$/, "$1");
  if (champ("draft") === "true") return null;
  let tags = [];
  try { tags = JSON.parse(champ("tags") || "[]"); } catch {}
  return {
    slug: nom.replace(/\.md$/, ""),
    titre: sansGuillemets(champ("title")),
    date: champ("date"),
    tags,
    image: champ("featured_image").match(/image:\s*([^,}]+)/)?.[1]?.trim() ?? "",
    imageAlt: champ("featured_image").match(/image_alt:\s*([^}]+)/)?.[1]?.trim() ?? "",
    description: fm.match(/page_description:\s*"([^"]*)"/)?.[1] ?? "",
    corps: m[2],
  };
}
export async function articles() {
  const out = [];
  for (const f of (await readdir(DOSSIERS.blog).catch(() => [])).filter((f) => f.endsWith(".md"))) {
    const a = lireArticle(f, await readFile(join(DOSSIERS.blog, f), "utf8"));
    if (a) out.push(a);
  }
  return out.sort((a, b) => b.date.localeCompare(a.date));
}

// ---------- Rendu avec Chrome ----------

function chrome() {
  const c = CHROMES.find((p) => existsSync(p));
  if (!c) throw new Error("Chrome ou Edge introuvable. Indiquez son chemin dans la variable CHROME.");
  return c;
}
const lancer = (exe, args, opts = {}) =>
  new Promise((ok, ko) => execFile(exe, args, { timeout: 90000, maxBuffer: 64 * 1024 * 1024, ...opts }, (err, stdout) => (err ? ko(err) : ok(stdout))));

async function avecProfil(fn) {
  const tmp = mkdtempSync(join(tmpdir(), "hg-studio-"));
  try { return await fn(tmp); }
  finally { try { rmSync(tmp, { recursive: true, force: true }); } catch {} }
}
const argsChrome = (tmp, l, h, echelle = 1) => [
  "--headless=new", "--disable-gpu", "--hide-scrollbars", `--force-device-scale-factor=${echelle}`,
  `--window-size=${l},${h}`, "--virtual-time-budget=15000", `--user-data-dir=${join(tmp, "profil")}`,
];

async function capturer(url, l, h, png, echelle = 1) {
  await avecProfil((tmp) => lancer(chrome(), [...argsChrome(tmp, l, h, echelle), `--screenshot=${png}`, url]));
}

// Planche : toutes les diapos côte à côte, en petit (pour qu'une IA voie le carrousel d'un coup)
export function taillePlanche(p, larg = 360) {
  const f = FORMATS[p.format ?? "portrait"];
  const cols = Math.min(3, p.diapos.length), lignes = Math.ceil(p.diapos.length / 3);
  const h = Math.round((larg * f.h) / f.l);
  return { l: cols * larg + (cols + 1) * 16, h: lignes * (h + 36) + 16, larg };
}

// Image PNG d'une diapo (1 = première) ou de la planche complète. echelle 0.5 = moitié de la taille réelle.
export async function apercu(slug, quoi = "planche", echelle = 1) {
  echelle = Math.min(1, Math.max(0.25, Number(echelle) || 1));
  const p = await charger(slug);
  const f = FORMATS[p.format ?? "portrait"];
  return avecProfil(async (tmp) => {
    const png = join(tmp, "apercu.png");
    if (quoi === "planche") {
      const t = taillePlanche(p);
      await capturer(`http://127.0.0.1:${portActif}/rendu.html?projet=${slug}&planche=${t.larg}`, t.l, t.h, png, echelle);
    } else {
      const i = Number(quoi) - 1;
      if (!(i >= 0 && i < p.diapos.length)) throw Object.assign(new Error(`Diapo ${quoi} introuvable (le projet en a ${p.diapos.length}).`), { code: 404 });
      await capturer(`http://127.0.0.1:${portActif}/rendu.html?projet=${slug}&diapo=${i}`, f.l, f.h, png, echelle);
    }
    return readFile(png);
  });
}

// Mesures sur le rendu réel (même rendu que l'export) : débordement, ajustement possible,
// contraste, petit texte, résolution des photos
async function mesurerProjet(slug) {
  const dom = await avecProfil((tmp) => lancer(chrome(), [...argsChrome(tmp, 1200, 1000), "--dump-dom", `http://127.0.0.1:${portActif}/rendu.html?projet=${slug}&mesure=1`]));
  try { return JSON.parse(dom.match(/<pre id="mesure">([\s\S]*?)<\/pre>/)[1].replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&")); } catch { return { deborde: [] }; }
}

// Vérifie la charte sur le projet
export async function verifierProjet(slug) {
  const p = await charger(slug);
  const m = await mesurerProjet(slug);
  return verifier(p, new Set(m.deborde ?? []), { autres: await listeProjets(), mesures: m });
}

// Ajustement automatique du texte (EDI-02) : réduit la taille du corps des diapos qui débordent,
// sans descendre sous 85 % ni sous 24 px. diapos : numéros ou ids (toutes par défaut).
export async function ajusterTexte(slug, { diapos } = {}, meta = {}) {
  const p = await charger(slug);
  const m = await mesurerProjet(slug);
  const vise = (d, i) => !diapos?.length || diapos.some((x) => String(x) === String(i + 1) || x === d.id);
  const ops = [], ajustees = [], impossibles = [];
  for (const i of m.deborde ?? []) {
    const d = p.diapos[i];
    if (!d || !vise(d, i)) continue;
    const t = m.ajustements?.[i];
    if (t) ops.push({ op: "champ", diapo: d.id, champ: "taille", valeur: t }), ajustees.push({ diapo: i + 1, taille: t });
    else impossibles.push(i + 1);
  }
  if (ops.length) await modifierProjet(slug, ops, { ...meta, message: `Texte ajusté pour tenir dans le cadre (diapo${ajustees.length > 1 ? "s" : ""} ${ajustees.map((a) => a.diapo).join(", ")})` });
  return { ajustees, impossibles, ...(impossibles.length ? { conseil: "Même réduit à 85 %, le contenu de ces diapos ne tient pas : raccourcissez le texte ou retirez une carte." } : {}), ...(!ops.length && !impossibles.length ? { message: "Aucune diapo ne déborde." } : {}) };
}

// Exporte toutes les diapos d'un projet en PNG, plus sa légende en Markdown
export async function exporter(slug, { port = portActif, log = () => {} } = {}) {
  const projet = await charger(slug);
  const f = FORMATS[projet.format ?? "portrait"];
  const sortie = join(DOSSIERS.exports, slug);
  mkdirSync(sortie, { recursive: true });
  const fichiers = [];
  await avecProfil(async (tmp) => {
    for (let i = 0; i < projet.diapos.length; i++) {
      const png = join(sortie, `${i + 1}.png`);
      await lancer(chrome(), [...argsChrome(tmp, f.l, f.h), `--screenshot=${png}`, `http://127.0.0.1:${port}/rendu.html?projet=${slug}&diapo=${i}`]);
      fichiers.push(`${slug}/${i + 1}.png`);
      log(png);
    }
  });
  // Retire les PNG en trop d'un export précédent plus long
  for (const nom of readdirSync(sortie)) {
    const n = nom.match(/^(\d+)\.png$/)?.[1];
    if (n && Number(n) > projet.diapos.length) await unlink(join(sortie, nom));
  }
  await writeFile(join(sortie, "legende.md"), legendeMarkdown(projet));
  diffuser({ type: "export", slug, fichiers });
  return fichiers;
}

export function legendeMarkdown(p) {
  const tags = (p.legende?.hashtags ?? []).map((t) => `#${t}`).join(" ");
  const alts = p.diapos
    .map((d, i) => (d.alt ? `- Image ${i + 1} : ${d.alt}` : ""))
    .filter(Boolean)
    .join("\n");
  const sondages = p.diapos
    .map((d, i) => (d.modele === "sondage" ? `- Image ${i + 1} : ${String(d.champs.options ?? "").split("\n").map((x) => x.trim()).filter(Boolean).join(" / ")}` : ""))
    .filter(Boolean)
    .join("\n");
  return `# ${p.titre}\n\n${p.date ? `Publication prévue : ${p.date}\n\n` : ""}${sondages ? `## Stickers Sondage à ajouter dans Instagram\n\n${sondages}\n\n` : ""}Fichiers : ${p.diapos.length > 1 ? `\`1.png\` à \`${p.diapos.length}.png\`, dans l'ordre (carrousel)` : "`1.png`"}\n\n## Légende\n\n\`\`\`\n${(p.legende?.texte ?? "").trim()}${tags ? `\n\n${tags}` : ""}\n\`\`\`\n${alts ? `\n## Textes alternatifs\n\n${alts}\n` : ""}`;
}

// Description des modèles pour une IA (champs, types, options, valeurs par défaut)
export function catalogue() {
  return {
    formats: FORMATS,
    fonds: FONDS,
    icones: Object.keys(ICONES),
    modeles: Object.fromEntries(
      Object.entries(MODELES).map(([k, m]) => [k, { nom: m.nom, groupe: m.groupe, description: m.description, champs: m.champs.map(({ id, label, type, options, defaut, aide, min, max }) => ({ id, label, type, ...(options ? { options: Object.keys(options) } : {}), defaut, ...(aide ? { aide } : {}), ...(min != null ? { min, max } : {}) })) }]),
    ),
  };
}

// ---------- HTTP ----------

async function corpsRequete(req, max = 25 * 1024 * 1024) {
  const morceaux = [];
  let taille = 0;
  for await (const m of req) {
    taille += m.length;
    if (taille > max) throw new Error("Fichier trop lourd (25 Mo maximum).");
    morceaux.push(m);
  }
  return Buffer.concat(morceaux);
}
const corpsJson = async (req) => {
  const b = (await corpsRequete(req)).toString("utf8");
  return b ? JSON.parse(b) : {};
};

const json = (res, code, data) => {
  res.writeHead(code, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" });
  res.end(JSON.stringify(data));
};

async function servirFichier(res, chemin) {
  try {
    const data = await readFile(chemin);
    res.writeHead(200, { "content-type": TYPES[extname(chemin).toLowerCase()] ?? "application/octet-stream", "cache-control": "no-cache" });
    res.end(data);
  } catch {
    res.writeHead(404).end("Introuvable");
  }
}

async function api(req, res, url) {
  const [, , route, param, sous] = url.pathname.split("/");
  const m = req.method;

  if (route === "evenements" && m === "GET") {
    res.writeHead(200, { "content-type": "text/event-stream", "cache-control": "no-store", connection: "keep-alive" });
    res.write(`data: ${JSON.stringify({ type: "presence", presences: presencesActives() })}\n\n`);
    abonnes.add(res);
    req.on("close", () => abonnes.delete(res));
    return;
  }
  // Message libre d'un éditeur à l'autre (ex. une IA qui propose quelque chose)
  if (route === "evenements" && m === "POST") {
    const e = await corpsJson(req);
    diffuser({ type: "message", auteur: String(e.auteur ?? "IA"), texte: String(e.texte ?? "").slice(0, 400), projet: e.projet ?? null, diapo: e.diapo ?? null });
    return json(res, 200, { ok: true });
  }
  if (route === "presence") {
    if (m === "POST") return json(res, 200, signaler(await corpsJson(req)));
    if (m === "DELETE" && param) {
      presences.delete(decodeURIComponent(param));
      diffuser({ type: "presence", presences: presencesActives() });
      return json(res, 200, { ok: true });
    }
    return json(res, 200, presencesActives());
  }
  if (route === "modeles" && m === "GET") return json(res, 200, catalogue());

  if (route === "projets" && !param) {
    if (m === "GET") {
      const q = Object.fromEntries(url.searchParams);
      return json(res, 200, Object.keys(q).length ? await rechercherProjets(q) : await listeProjets());
    }
    if (m === "POST") {
      const corps = await corpsJson(req);
      return json(res, 201, await creerProjet(corps, { auteur: corps.auteur ?? "inconnu", source: corps.source ?? null }));
    }
  }

  if (route === "projets" && param) {
    if (!SLUG.test(param)) return json(res, 400, { erreur: "Nom de projet invalide." });
    if (!sous && m === "GET") return json(res, 200, { ...(await charger(param)), groupe: groupeDe(param) ?? "" });
    if (!sous && m === "PUT") {
      // Remplacement complet (création depuis le studio, scripts). Les éditeurs en cours
      // préfèrent /operations, qui ne peut pas écraser le travail des autres.
      const p = assurerIds(await corpsJson(req));
      const r = await sousVerrou(param, async () => {
        const ancien = await charger(param).catch(() => null);
        p.version = (ancien?.version ?? 0) + 1;
        return ecrire(param, p, { auteur: String(req.headers["x-auteur"] ?? "inconnu"), source: req.headers["x-source"] ?? null, message: "Projet remplacé.", groupe: decodeURIComponent(req.headers["x-groupe"] ?? ""), avant: ancien });
      });
      return json(res, 200, { ok: true, version: r.version });
    }
    if (!sous && m === "DELETE") {
      // Le projet seul est retiré ; les PNG déjà exportés restent en place
      await unlink(fichierProjet(param)).catch(() => {});
      emplacements.delete(param);
      diffuser({ type: "supprime", slug: param });
      return json(res, 200, { ok: true });
    }
    if (sous === "operations" && m === "POST") {
      const { ops, auteur = "inconnu", message = "", source = null } = await corpsJson(req);
      if (!Array.isArray(ops)) return json(res, 400, { erreur: "« ops » doit être une liste d'opérations." });
      return json(res, 200, await modifierProjet(param, ops, { auteur, message, source }));
    }
    if (sous === "apercu" && m === "GET") {
      const png = await apercu(param, url.searchParams.get("diapo") ?? "planche", url.searchParams.get("echelle") ?? 1);
      res.writeHead(200, { "content-type": "image/png", "cache-control": "no-store" });
      return res.end(png);
    }
    if (sous === "verifier" && m === "GET") return json(res, 200, await verifierProjet(param));
    if (sous === "ajuster" && m === "POST") {
      const c = await corpsJson(req);
      return json(res, 200, await ajusterTexte(param, c, { auteur: c.auteur ?? "inconnu", source: c.source ?? null }));
    }
    if (sous === "versions" && m === "GET") {
      const id = url.pathname.split("/")[5];
      return json(res, 200, id ? await lireVersion(param, decodeURIComponent(id)) : await versions(param));
    }
    if (sous === "restaurer" && m === "POST") {
      const c = await corpsJson(req);
      return json(res, 200, await restaurerVersion(param, c.version, { auteur: c.auteur ?? "inconnu", source: c.source ?? null }));
    }
    if (sous === "legende" && m === "GET") return servirTexte(res, legendeMarkdown(await charger(param)));
    if (sous === "decliner" && m === "POST") {
      const c = await corpsJson(req);
      return json(res, 201, await declinerProjet(param, c, { auteur: c.auteur ?? "inconnu", source: c.source ?? null }));
    }
  }

  if (route === "groupes") {
    const c = m === "GET" || m === "DELETE" ? {} : await corpsJson(req);
    const meta = { auteur: c.auteur ?? String(req.headers["x-auteur"] ?? "inconnu") };
    const nom = param ? decodeURIComponent(param) : null;
    if (!nom && m === "GET") return json(res, 200, await listeGroupes());
    if (!nom && m === "POST") return json(res, 201, await creerGroupe(c.nom, meta));
    if (nom && m === "PUT") return json(res, 200, await renommerGroupe(nom, c.nom, meta));
    if (nom && m === "DELETE") return json(res, 200, await supprimerGroupe(nom, meta));
  }
  if (route === "deplacer" && m === "POST") {
    const c = await corpsJson(req);
    return json(res, 200, await deplacerProjets(c.projets, c.groupe ?? "", { auteur: c.auteur ?? "inconnu" }));
  }
  if (route === "calendrier" && m === "GET") return json(res, 200, await calendrier(Object.fromEntries(url.searchParams)));
  if (route === "reglages") {
    if (m === "PUT") {
      const c = await corpsJson(req);
      return json(res, 200, await changerReglages(c, { auteur: c.auteur }));
    }
    return json(res, 200, await reglages());
  }
  if (route === "demandes" && m === "GET") return json(res, 200, await demandesEnAttente());
  if (route === "collections" && param) {
    const nom = param;
    const meta = { auteur: String(req.headers["x-auteur"] ?? "inconnu") };
    if (!sous && m === "GET") return json(res, 200, await lireCollection(nom));
    if (!sous && m === "POST") {
      const c = await corpsJson(req);
      meta.auteur = c.auteur ?? meta.auteur;
      delete c.auteur;
      return json(res, 201, nom === "series" ? await creerSerie(c, meta) : await ajouterElement(nom, nom === "idees" ? { ...c, par: meta.auteur } : c, meta));
    }
    if (sous && m === "PUT") {
      const c = await corpsJson(req);
      meta.auteur = c.auteur ?? meta.auteur;
      delete c.auteur;
      return json(res, 200, await majElement(nom, decodeURIComponent(sous), c, meta));
    }
    if (sous && m === "DELETE") return json(res, 200, { ok: true, reste: (await retirerElement(nom, decodeURIComponent(sous), meta)).length });
  }
  if (route === "episode" && m === "POST") {
    const c = await corpsJson(req);
    return json(res, 201, await nouvelEpisode(c.serie, c, { auteur: c.auteur ?? "inconnu", source: c.source ?? null }));
  }
  if (route === "transformer-idee" && m === "POST") {
    const c = await corpsJson(req);
    return json(res, 201, await transformerIdee(c.id, c, { auteur: c.auteur ?? "inconnu", source: c.source ?? null }));
  }

  if (route === "exporter" && param && m === "POST") {
    if (!SLUG.test(param)) return json(res, 400, { erreur: "Nom de projet invalide." });
    const fichiers = await exporter(param);
    return json(res, 200, { dossier: join(DOSSIERS.exports, param), fichiers });
  }

  if (route === "images" && m === "GET") return json(res, 200, await images());

  if (route === "medias" && m === "GET") return json(res, 200, await mediatheque(Object.fromEntries(url.searchParams)));
  if (route === "medias" && param === "etiquettes" && m === "PUT") {
    const c = await corpsJson(req);
    return json(res, 200, await etiqueterMedia(c.url, c.etiquettes, { auteur: c.auteur ?? "inconnu" }));
  }
  if (route === "medias" && m === "POST") {
    const nom = String(req.headers["x-nom"] ?? "image")
      .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
      .toLowerCase().replace(/[^a-z0-9.]+/g, "-").replace(/^-+|-+$/g, "");
    const ext = extname(nom);
    if (!IMAGES.has(ext) || ext === ".svg") return json(res, 400, { erreur: "Formats acceptés : jpg, png, webp, avif." });
    let final = nom, n = 1;
    while (existsSync(join(DOSSIERS.medias, final))) final = nom.replace(ext, `-${++n}${ext}`);
    await writeFile(join(DOSSIERS.medias, final), await corpsRequete(req));
    return json(res, 200, { url: `/medias/${final}` });
  }

  if (route === "blog" && m === "GET") return json(res, 200, await articles());

  return json(res, 404, { erreur: "Route inconnue." });
}

function servirTexte(res, texte) {
  res.writeHead(200, { "content-type": "text/markdown; charset=utf-8", "cache-control": "no-store" });
  res.end(texte);
}

export function demarrer(port = PORT) {
  portActif = port;
  const serveur = createServer(async (req, res) => {
    const url = new URL(req.url, "http://localhost");
    try {
      if (url.pathname.startsWith("/api/")) return await api(req, res, url);
      if (url.pathname.startsWith("/images/")) {
        const rel = url.pathname.slice(8);
        const photo = dans(DOSSIERS.images, rel);
        const p = photo && existsSync(photo) ? photo : dans(DOSSIERS.imagesPubliques, rel);
        return p ? servirFichier(res, p) : res.writeHead(403).end();
      }
      if (url.pathname.startsWith("/medias/")) {
        const p = dans(DOSSIERS.medias, url.pathname.slice(8));
        return p ? servirFichier(res, p) : res.writeHead(403).end();
      }
      if (url.pathname.startsWith("/exports/")) {
        const p = dans(DOSSIERS.exports, url.pathname.slice(9));
        return p && p.endsWith(".png") ? servirFichier(res, p) : res.writeHead(403).end();
      }
      const p = dans(DOSSIERS.public, url.pathname === "/" ? "index.html" : url.pathname.slice(1));
      return p ? servirFichier(res, p) : res.writeHead(403).end();
    } catch (e) {
      if (!res.headersSent) json(res, e.code >= 400 && e.code < 500 ? e.code : 500, { erreur: e.message });
    }
  });
  surveillerFichiers();
  return new Promise((ok, ko) => {
    serveur.once("error", ko);
    serveur.listen(port, "127.0.0.1", () => ok(serveur));
  });
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await demarrer();
  console.log(`Studio Instagram HydroGrow : http://localhost:${PORT}`);
}
