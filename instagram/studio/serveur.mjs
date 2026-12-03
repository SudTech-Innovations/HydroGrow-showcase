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
import { createHash } from "node:crypto";
import { createReadStream, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, watch } from "node:fs";
import { copyFile, readFile, writeFile, unlink, readdir, mkdir, rename, rm, rmdir, stat, utimes } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { basename, dirname, extname, join, normalize, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { appliquer, assurerIds, difference } from "./public/operations.js";
import { altAuto, depuisArticle, depuisPlan, diapo, legendeDepuisDiapos, verifier } from "./public/auto.js";
import { CHAMPS_DECOR, FONDS, FORMATS, ICONES, MODELES, nouvelId } from "./public/modeles.js";
import { aujourdhui, copieProjet, decliner, diaposDuModele, episodeSuivant, filtrerProjets, grilleProfil, modeleDepuisProjet, planning, projetDepuisModele, projetEpisode, resumeListe, serieDepuisProjet, trierProjets } from "./public/gestion.js";
import { THEMES_DEPART, equilibreSujets, nettoyerTheme } from "./public/sujets.js";
import { datesCles, datesMasquees, estJour, nettoyerDateCle } from "./public/dates-cles.js";
import { CHAMPS_MOSAIQUE, etatMosaique, listeMosaiques, phraseAlignement, projetsMosaique } from "./public/mosaique.js";
import { CONSIGNE_FINITION, DIRECTIONS, NOMBRE_MAX, ebauche, nettoyerDemande, nettoyerProposition, projetDe, semblables } from "./public/comparateur.js";
import { CONTENU_DECORS } from "./public/decor.js";
import { champsDecor, contextePrompt, positionConseillee } from "./public/images-ia.js";
import { analyserLecture, analyserMotsCles, nettoyerMotsCles } from "./public/analyse.js";
import { analyserLexique, corrigerProjet } from "./public/lexique.js";
import { RESEAUX, corrigerAdaptation, empreinteSource, estReseau, nettoyerContenu, newsletterHtml, newsletterTexte, proposer, textePret, verifierAdaptation, visuels } from "./public/adaptation.js";
import { nomAutomatique, nomConseille, nomFichier } from "./public/medias.js";
import { REPERES_MAX, nettoyerReperes, numeros } from "./public/reperes.js";
import { TEXTE_MAX, calculerBilan, estMois, moisDisponibles, nomMois } from "./public/bilan.js";
import { planVideo } from "./public/video.js";
import { creerSauvegardes, deplacer as deplacerFichier } from "./sauvegarde.mjs";
import { creerStatistiques } from "./statistiques.mjs";
import { ouvrirNavigateur } from "./navigateur.mjs";
import { apercuVideo, rendreVideos } from "./video.mjs";
import { arreterPartage, partageDe, partager, plageVideo, renommerPartage, zip } from "./transfert.mjs";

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
  corbeille: resolve(ici, "../corbeille"), // projets et médias supprimés, récupérables 30 jours (GES-03, GES-07), hors git
  sauvegardes: resolve(ici, "../sauvegardes"), // archives de toutes les données (GES-09), hors git
  releves: resolve(ici, "../releves"), // un fichier par relevé des statistiques Instagram (PUB-06), hors git
  prive: resolve(ici, "../prive"), // jeton Instagram (PUB-06) : hors git et hors sauvegardes
};
for (const d of [DOSSIERS.projets, DOSSIERS.medias, DOSSIERS.exports, DOSSIERS.bibliotheque, DOSSIERS.historique, DOSSIERS.corbeille, DOSSIERS.sauvegardes, DOSSIERS.releves]) mkdirSync(d, { recursive: true });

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
  ".md": "text/markdown; charset=utf-8", ".pdf": "application/pdf", ".zip": "application/zip", ".mp4": "video/mp4",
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
  const v = { qui, ia: p.ia ?? qui !== "humain", projet: nomActuel(p.projet) ?? null, diapo: p.diapo ?? null, numero: p.numero ?? null, onglet: p.onglet ?? null, champ: p.champ ?? null, activite: p.activite ? String(p.activite).slice(0, 140) : "", quand: Date.now() };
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
  // Avant tout déplacement : un refus ne laisse pas le travail à moitié fait
  const concernes = slugs.filter((s) => SLUG.test(s) && !memeNom(groupeDe(s) ?? "", groupe));
  refuserSiPublie(await Promise.all(concernes.map((s) => charger(s).catch(() => null))), meta);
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
  if (p.origine) p.origine = nomActuel(p.origine);
  p.version ??= 1;
  return p;
}

// ---------- Projets publiés : lecture seule pour les IA (GES-08) ----------
// Seul le studio (auteur « humain ») modifie un projet publié. Tout autre auteur, même inconnu, est refusé.
const protege = (p, meta) => p?.statut === "publie" && meta.auteur !== "humain";
function refuserSiPublie(projets, meta) {
  const l = projets.filter((p) => protege(p, meta));
  if (!l.length) return;
  const titres = l.map((p) => `« ${p.titre} »`).join(", ");
  throw Object.assign(new Error(`${titres} : ${l.length > 1 ? "projets publiés" : "projet publié"}, en lecture seule pour les IA. Rien n'a été modifié. Seule la personne peut le faire, dans le studio. Vous pouvez dupliquer ou décliner un projet publié pour travailler sur la copie.`), { code: 423 });
}
// Avant de renommer, remplacer ou supprimer une photo, qui toucherait aux projets qui la citent
async function refuserSiPhotoPubliee(urls, meta) {
  if (meta.auteur === "humain") return;
  const tous = await Promise.all([...indexer().keys()].map((s) => charger(s).catch(() => null)));
  refuserSiPublie(tous.filter((p) => p && urls.some((u) => cite(JSON.stringify(p), u))), meta);
}

// ---------- Nom des fichiers (GES-10) ----------
// Le nom d'un projet est « numéro-titre ». Quand le titre change, le fichier, l'historique et les
// images exportées suivent ; le numéro reste. Le projet garde ses anciens noms (anciensNoms) : un
// lien, une page ouverte ou une sauvegarde qui les emploie le retrouve. Un projet publié garde le sien.

let anciens = null; // ancien nom → nom actuel, relu dans les projets au besoin
function nomsAnciens() {
  if (anciens) return anciens;
  anciens = new Map();
  for (const [slug, groupe] of [...indexer()])
    try { for (const a of JSON.parse(readFileSync(fichierProjet(slug, groupe), "utf8")).anciensNoms ?? []) anciens.set(a, slug); } catch {}
  return anciens;
}
export const nomActuel = (slug) => (!slug || groupeDe(slug) !== undefined ? slug : nomsAnciens().get(slug) ?? slug);

// Le nom que le titre demande, ou le nom actuel s'il convient déjà
function nomVoulu(slug, p) {
  const n = slug.match(/^\d+(?=-)/)?.[0]; // sans numéro : le fichier a été nommé à la main
  if (!n || !String(p.titre ?? "").trim() || p.statut === "publie") return slug;
  const voulu = `${n}-${slugifier(p.titre)}`;
  const pris = (s) => groupeDe(s) !== undefined || [fichierCorbeille(s), dossierVersions(s), join(DOSSIERS.exports, s)].some((x) => existsSync(x));
  let nom = voulu;
  for (let i = 2; nom !== slug && pris(nom); i++) nom = `${voulu}-${i}`;
  return nom;
}

// On attend que le titre ne bouge plus : il s'enregistre pendant la frappe
const DELAI_NOM = Number(process.env.DELAI_NOM ?? 5000);
const nomsPrevus = new Map(); // slug → { titre, minuterie }
function planifierNom(slug, p) {
  const prevu = nomsPrevus.get(slug);
  if (prevu && prevu.titre === p.titre && p.statut !== "publie") return;
  clearTimeout(prevu?.minuterie);
  nomsPrevus.delete(slug);
  if (nomVoulu(slug, p) === slug) return;
  const suivant = { titre: p.titre };
  const armer = (ms) => (suivant.minuterie = setTimeout(essayer, ms)).unref();
  const essayer = () => {
    if (porte || ecritures) return armer(1000); // un export en cours peut durer : ne pas bloquer les autres
    nomsPrevus.delete(slug);
    exclusif(() => suivreTitre(slug)).catch((e) => console.error(`« ${slug} » garde son nom : ${e.message}`)); // réessayé à la prochaine modification
  };
  nomsPrevus.set(slug, suivant);
  armer(DELAI_NOM);
}

// Au lancement du studio : un titre a pu changer juste avant son arrêt, ou dans un fichier pendant qu'il était fermé
export async function rattraperNoms() {
  for (const p of await listeProjets()) planifierNom(p.slug, p);
}

// À appeler sous exclusif() : aucune écriture ni aucun export en cours
async function suivreTitre(slug) {
  const groupe = groupeDe(slug);
  if (groupe === undefined) return;
  const p = JSON.parse(await readFile(fichierProjet(slug, groupe), "utf8"));
  const nouveau = nomVoulu(slug, p);
  if (nouveau === slug) return;
  const cible = fichierProjet(nouveau, groupe), faits = [];
  const bouger = async (de, vers) => {
    if (!existsSync(de)) return;
    await deplacerFichier(de, vers);
    faits.push([vers, de]);
  };
  // version et modifie ne bougent pas : le contenu est le même, les images exportées restent à jour
  Object.assign(p, { slug: nouveau, anciensNoms: [...new Set([slug, ...(p.anciensNoms ?? [])])].filter((x) => x !== nouveau).slice(0, 20) });
  const texte = JSON.stringify(p, null, 2) + "\n";
  try {
    await bouger(dossierVersions(slug), dossierVersions(nouveau));
    await bouger(join(DOSSIERS.exports, slug), join(DOSSIERS.exports, nouveau));
    for (const f of ["png", "jpg", "animees", "reel"]) await bouger(join(DOSSIERS.exports, nouveau, `${slug}-${f}.zip`), join(DOSSIERS.exports, nouveau, `${nouveau}-${f}.zip`));
    derniersEcrits.set(nouveau, texte);
    await writeFile(cible, texte);
    await unlink(fichierProjet(slug, groupe));
  } catch (e) {
    derniersEcrits.delete(nouveau);
    if (existsSync(fichierProjet(slug, groupe))) await unlink(cible).catch(() => {});
    for (const [de, vers] of faits.reverse()) await deplacerFichier(de, vers).catch(() => {});
    throw e;
  }
  emplacements.delete(slug);
  emplacements.set(nouveau, groupe);
  derniersEcrits.delete(slug);
  anciens = null;
  renommerPartage(slug, nouveau);
  for (const v of presences.values()) if (v.projet === slug) v.projet = nouveau;
  for (const nom of ["adaptations", "stats-publications"])
    if ((await lireCollection(nom)).some((x) => x.projet === slug))
      await modifierCollection(nom, (l) => l.map((x) => (x.projet !== slug ? x : { ...x, projet: nouveau, ...(nom === "adaptations" ? { id: `${nouveau}--${x.reseau}` } : {}) })));
  diffuser({ type: "renomme", slug, nouveau, titre: p.titre });
  diffuser({ type: "presence", presences: presencesActives() });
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
    refuserSiPublie([courant], meta);
    const ancien = assurerIds(structuredClone(v.projet));
    ancien.demandes = courant.demandes; // les demandes à l'IA en cours ne reviennent pas en arrière
    ancien.prompts = courant.prompts; // ni les prompts d'image déjà rédigés
    const ops = difference(courant, ancien);
    if (!ops.length) return { projet: courant, ops: 0 };
    const nouveau = appliquer(courant, ops);
    nouveau.version = courant.version + 1;
    const quand = new Date(v.quand ?? dateVersion(id)).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short", timeZone: process.env.TZ || undefined });
    const projet = await ecrire(slug, nouveau, { auteur: meta.auteur ?? "inconnu", source: meta.source ?? null, message: `Version du ${quand} restaurée`, ops, jalon: true });
    return { projet, ops: ops.length };
  });
}

// Un nouveau projet va dans `groupe` s'il est donné ; un projet existant reste où il est
async function ecrire(slug, p, { auteur = "inconnu", message = "", source = null, ops = null, groupe, jalon = false, avant = null, discret = false } = {}) {
  p.slug = slug;
  delete p.groupe;
  p = suivreRenommages(p);
  await completerRatios(p);
  if (!discret) p.modifie = new Date().toISOString(); // discret : une photo a changé de nom, pas le contenu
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
  if (p.anciensNoms?.length) anciens = null;
  planifierNom(slug, p);
  if (!discret) await instantane(slug, p, { auteur, message, jalon, avant }).catch(() => {});
  diffuser({ type: "projet", slug, version: p.version, auteur, message, source, ops });
  return p;
}

// Applique des opérations sur la dernière version, sans écraser les autres éditeurs
export async function modifierProjet(slug, ops, meta = {}) {
  let avant;
  const r = await sousVerrou(slug, async () => {
    const courant = (avant = await charger(slug));
    refuserSiPublie([courant], meta);
    const erreurs = [];
    const nouveau = appliquer(courant, ops, { erreurs });
    nouveau.version = courant.version + 1;
    return { projet: await ecrire(slug, nouveau, { ...meta, ops, avant: courant }), erreurs };
  });
  if (r.projet.mosaique && !meta.accord && visuelMosaique(avant) !== visuelMosaique(r.projet)) await accorderMosaique(slug, meta);
  return r;
}

// ---------- Mosaïque de profil (CRE-09) ----------
// Trois projets liés par le champ « mosaique ». Le visuel (photo, cadrage, fond) est le même pour
// tous : le changer dans l'un le change dans les autres, sauf s'ils sont publiés.

const morceau = (p) => p.diapos.find((d) => d.modele === "mosaique");
const visuelMosaique = (p) => JSON.stringify([p.format, ...CHAMPS_MOSAIQUE.map((c) => morceau(p)?.champs[c])]);
export async function accorderMosaique(slug, meta = {}) {
  const p = await charger(slug);
  const source = morceau(p);
  if (!p.mosaique || !source) throw refus("Ce projet n'est pas un morceau de mosaïque.");
  const valeurs = Object.fromEntries(CHAMPS_MOSAIQUE.map((c) => [c, source.champs[c]]));
  const accordes = [], publies = [];
  for (const r of (await listeProjets()).filter((x) => x.mosaique === p.mosaique && x.slug !== p.slug)) {
    const q = await charger(r.slug);
    const d = morceau(q);
    if (!d || visuelMosaique(q) === visuelMosaique(p)) continue;
    if (q.statut === "publie") { publies.push(q.titre); continue; }
    await modifierProjet(q.slug, [{ op: "projet", champ: "format", valeur: p.format }, { op: "champs", diapo: d.id, valeurs }], { auteur: meta.auteur, accord: true, message: `Mosaïque accordée à « ${p.titre} ».` });
    accordes.push(q.slug);
  }
  return { projet: p.slug, accordes, ...(publies.length ? { publies, attention: "Les morceaux déjà publiés n'ont pas changé : sur Instagram, la mosaïque ne se raccorde plus. Pour la réparer, accordez les autres sur le morceau publié." } : {}) };
}
export async function mosaiques() {
  const l = await listeProjets();
  return listeMosaiques(l, grilleProfil(l).cases).map((e) => ({ ...e, alignement: phraseAlignement(e) }));
}
export async function mosaique(id) {
  const l = await listeProjets();
  if (!l.some((p) => p.mosaique === id)) throw refus(`Mosaïque « ${id} » introuvable.`, 404);
  const e = etatMosaique(id, l, grilleProfil(l).cases);
  return { ...e, alignement: phraseAlignement(e) };
}
// Le visuel tel qu'on le verra sur le profil (trois vignettes 3:4 et leurs intervalles), en PNG
export async function apercuMosaique(id) {
  await mosaique(id);
  return avecProfil(async (tmp) => {
    const png = join(tmp, "mosaique.png");
    await capturer(`http://127.0.0.1:${portActif}/rendu.html?mosaique=${encodeURIComponent(id)}`, 1088, 480, png);
    return readFile(png);
  });
}
export async function creerMosaique({ groupe = "", ...m } = {}, meta = {}) {
  if (!String(m.titre ?? "").trim()) throw refus("Donnez un titre à la mosaïque.");
  if (m.date && !estJour(m.date)) throw refus("Date au format AAAA-MM-JJ.");
  if (m.image && !imageExiste(m.image)) throw refus(`Image « ${m.image} » introuvable dans la médiathèque.`, 404);
  const champs = Object.fromEntries(MODELES.mosaique.champs.map((c) => [c.id, c.options]));
  for (const c of ["voile", "fond", "cercles"]) if (m[c] && !Object.hasOwn(champs[c], m[c])) throw refus(`${c} : « ${m[c]} » inconnu (${Object.keys(champs[c]).join(", ")}).`);
  const id = nouvelId();
  const crees = [];
  // Dans l'ordre de publication : le numéro des fichiers le suit
  for (const p of projetsMosaique(m, id)) crees.push((await creerProjet({ ...p, groupe }, meta)).slug);
  return { ...(await mosaique(id)), crees, ordreDePublication: crees };
}

export async function listeProjets() {
  const liste = [];
  for (const [slug, groupe] of [...indexer()]) {
    try {
      const p = JSON.parse(await readFile(fichierProjet(slug, groupe), "utf8"));
      liste.push({ ...resumeListe(p, slug), ...(p.origine ? { origine: nomActuel(p.origine) } : {}), groupe });
    } catch {}
  }
  return liste;
}

// Recherche et tri (GES-04) : { q, statut, format, hashtag, serie, depuis, jusqua, sansDate, tri }
export async function rechercherProjets(criteres = {}) {
  return trierProjets(filtrerProjets(await listeProjets(), criteres), criteres.tri ?? "date");
}

// ---------- Dupliquer, archiver, supprimer (GES-03) ----------

export async function dupliquerProjet(slug, meta = {}) {
  return creerProjet({ ...copieProjet(await charger(slug)), groupe: groupeDe(slug) ?? "" }, meta);
}

export async function archiverProjet(slug, archive = true, meta = {}) {
  const { projet } = await modifierProjet(slug, [{ op: "projet", champ: "archive", valeur: !!archive }], { ...meta, message: archive ? "Projet archivé." : "Projet sorti des archives." });
  return { projet: slug, titre: projet.titre, archive: projet.archive };
}

// Corbeille : instagram/corbeille/<projet>.json = { supprime, par, groupe, projet }. Un projet
// supprimé y reste 30 jours, avec son historique ; les images déjà exportées ne bougent pas.
const GARDE_CORBEILLE = 30 * 24 * 3600_000;
const fichierCorbeille = (slug) => join(DOSSIERS.corbeille, `${slug}.json`);
const slugsCorbeille = () => readdirSync(DOSSIERS.corbeille).filter((f) => f.endsWith(".json") && SLUG.test(f.slice(0, -5))).map((f) => f.slice(0, -5));
async function lireCorbeille(slug) {
  if (!SLUG.test(slug)) throw Object.assign(new Error("Nom de projet invalide."), { code: 400 });
  try { return JSON.parse(await readFile(fichierCorbeille(slug), "utf8")); }
  catch { throw Object.assign(new Error(`« ${slug} » n'est pas dans la corbeille.`), { code: 404 }); }
}

export function supprimerProjet(slug, meta = {}) {
  return sousVerrou(slug, async () => {
    const projet = await charger(slug);
    refuserSiPublie([projet], meta);
    const groupe = groupeDe(slug) ?? "";
    await writeFile(fichierCorbeille(slug), JSON.stringify({ supprime: new Date().toISOString(), par: meta.auteur ?? "inconnu", groupe, projet }, null, 2) + "\n");
    await unlink(fichierProjet(slug, groupe));
    emplacements.delete(slug);
    derniersEcrits.delete(slug);
    arreterPartage(slug);
    diffuser({ type: "supprime", slug, titre: projet.titre, auteur: meta.auteur ?? "inconnu", source: meta.source ?? null });
    return { ok: true, projet: slug, titre: projet.titre, corbeille: true, jours: 30 };
  });
}

export async function corbeille() {
  const out = [];
  for (const slug of slugsCorbeille()) {
    const c = await lireCorbeille(slug).catch(() => null);
    if (!c) continue;
    const reste = Date.parse(c.supprime) + GARDE_CORBEILLE - Date.now();
    if (reste <= 0) await effacerDefinitivement(slug, { silencieux: true });
    else out.push({ ...resumeListe(c.projet, slug), texte: undefined, sujet: undefined, groupe: c.groupe ?? "", supprime: c.supprime, par: c.par, joursRestants: Math.ceil(reste / 864e5) });
  }
  return out.sort((a, b) => b.supprime.localeCompare(a.supprime));
}

// Le projet revient dans son groupe (recréé au besoin), sous son nom, avec son historique
export function restaurerCorbeille(slug, meta = {}) {
  return sousVerrou(slug, async () => {
    const c = await lireCorbeille(slug);
    if (groupeDe(slug) !== undefined) throw Object.assign(new Error(`Un projet « ${slug} » existe déjà : renommez ou déplacez son fichier avant de restaurer celui-ci.`), { code: 409 });
    const p = assurerIds(c.projet);
    p.version = (p.version ?? 1) + 1;
    await ecrire(slug, p, { ...meta, message: "Projet sorti de la corbeille.", groupe: c.groupe ?? "", jalon: true });
    await unlink(fichierCorbeille(slug));
    if (c.groupe) diffuserGroupes(meta, "");
    diffuser({ type: "nouveau", slug, titre: p.titre, auteur: meta.auteur ?? "inconnu", restaure: true });
    return { ok: true, projet: slug, titre: p.titre, groupe: groupeDe(slug) };
  });
}

// Sans retour : le projet et son historique disparaissent du disque
export async function effacerDefinitivement(slug, { silencieux = false } = {}) {
  await lireCorbeille(slug);
  await unlink(fichierCorbeille(slug));
  if (groupeDe(slug) === undefined) {
    rmSync(dossierVersions(slug), { recursive: true, force: true });
    if ((await lireCollection("adaptations")).some((a) => a.projet === slug)) await modifierCollection("adaptations", (l) => l.filter((a) => a.projet !== slug));
  }
  if (!silencieux) diffuser({ type: "corbeille" });
  return { ok: true };
}
export async function viderCorbeille() {
  const slugs = slugsCorbeille();
  for (const s of slugs) await effacerDefinitivement(s, { silencieux: true });
  const photos = await corbeilleMedias();
  for (const x of photos) await effacerMedia(x.id, { silencieux: true });
  diffuser({ type: "corbeille" });
  return { ok: true, effaces: slugs.length, medias: photos.length };
}

// ---------- Mes modèles (CRE-03) ----------

const memeModele = (a, b) => a.type === b.type && memeNom(a.nom, b.nom);
async function lireModele(id) {
  const m = (await lireCollection("modeles")).find((x) => x.id === id);
  if (!m) throw Object.assign(new Error(`Modèle « ${id} » introuvable.`), { code: 404 });
  return m;
}
// Enregistre une diapo (diapo = id ou numéro) ou tout le projet. Le même nom remplace l'ancien modèle.
export async function enregistrerModele({ depuis, nom, diapo = null } = {}, meta = {}) {
  if (!depuis) throw Object.assign(new Error("Indiquez le projet à enregistrer comme modèle (depuis)."), { code: 400 });
  const m = modeleDepuisProjet(await charger(depuis), { nom, diapo });
  const existant = (await lireCollection("modeles")).find((x) => memeModele(x, m));
  if (existant) return { ...(await majElement("modeles", existant.id, m, { ...meta, message: `Modèle « ${m.nom} » remplacé` })), remplace: true };
  return ajouterElement("modeles", m, { ...meta, message: `Modèle « ${m.nom} » enregistré` });
}
export async function projetDuModele({ modele, titre, format, date = "", groupe = "" } = {}, meta = {}) {
  return creerProjet({ ...projetDepuisModele(await lireModele(modele), { titre, format }), date, groupe }, meta);
}
// Ajoute les diapos d'un modèle à un projet existant (apres : id, numéro, 0 = en tête, absent = à la fin)
export async function insererModele(slug, { modele, apres } = {}, meta = {}) {
  const m = await lireModele(modele);
  let precedente = apres;
  const ops = diaposDuModele(m).map((d) => {
    const op = { op: "ajouter", ...d, ...(precedente != null ? { apres: precedente } : {}) };
    precedente = d.id;
    return op;
  });
  return modifierProjet(slug, ops, { ...meta, message: `Modèle « ${m.nom} » inséré` });
}

// ---------- Bibliothèque : idées, séries, blocs et groupes de hashtags (instagram/bibliotheque) ----------

export const COLLECTIONS = {
  idees: "Banque d'idées (GES-05) : { id, texte, format?, note?, date?, pour?, cree } (date et pour : date clé visée, GES-12)",
  themes: "Thèmes des publications (GES-11) : { id, nom, mots: [] }",
  dates: "Dates clés ajoutées par la personne (GES-12) : { id, nom, type, debut, fin, lieu, lien, pourquoi, idees: [], chaqueAnnee }",
  series: "Séries récurrentes (CRE-05) : { id, nom, titre (avec {n}), format, pied, decor, depart, diapos, legende }",
  blocs: "Blocs de légende favoris (LEG-02) : { id, nom, texte }",
  groupes: "Groupes de hashtags favoris (LEG-02) : { id, nom, hashtags: [] }",
  modeles: "Mes modèles (CRE-03) : { id, nom, type: diapo | carrousel, format, pied, decor, diapos, legende }",
  "stats-publications": "Statistiques Instagram par publication (PUB-06), en lecture seule : { id, compte, date, type, texte, lien, diapos, mesures, details, releve, projet?, choisi? }",
  "stats-compte": "Relevés quotidiens du compte Instagram (PUB-06), en lecture seule : { id, compte, jour, abonnes, suivis, publications, periodes: { j7, j28, avant28 }, details }. Le détail de chaque relevé est dans instagram/releves",
  comparaisons: "Comparateur avant création (CRE-10) : { id, sujet, consigne, format, nombre, propositions: [{ id, nom, angle, titre, pied, decor, diapos, legende?, auteur }], demande? }. Se modifie avec /api/comparaisons",
  bilans: "Bilans mensuels (PUB-08) : { id: AAAA-MM, texte, auteur, modifie, demande? }, le mot qui accompagne les chiffres. Se modifie avec /api/bilan/<mois>",
  adaptations: "Posts adaptés à d'autres réseaux (PUB-07) : { id: <projet>--<réseau>, projet, reseau, contenu, auteur, modifie, source, precedent?, demande? }",
};
// Collections dont les éléments sont vérifiés à chaque écriture
const NETTOYER = { themes: nettoyerTheme, dates: nettoyerDateCle };
const fichierCollection = (nom) => join(DOSSIERS.bibliotheque, `${nom}.json`);
function verifierCollection(nom) {
  if (!COLLECTIONS[nom]) throw Object.assign(new Error(`Collection « ${nom} » inconnue (${Object.keys(COLLECTIONS).join(", ")}).`), { code: 404 });
}
export async function lireCollection(nom) {
  verifierCollection(nom);
  try { return JSON.parse(await readFile(fichierCollection(nom), "utf8")); } catch { return nom === "themes" ? structuredClone(THEMES_DEPART) : []; }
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
    let id = el.id ?? (["series", "modeles", "themes"].includes(nom) ? slugifier(el.nom ?? nom) : nouvelId());
    while (l.some((x) => x.id === id)) id = `${id}-2`;
    cree = { ...(NETTOYER[nom]?.(el) ?? el), id, cree: el.cree ?? new Date().toISOString() };
    l.push(cree);
  }, meta);
  return cree;
}
export async function majElement(nom, id, valeurs, meta) {
  let maj;
  await modifierCollection(nom, (l) => {
    const i = l.findIndex((x) => x.id === id);
    if (i < 0) throw Object.assign(new Error(`« ${id} » introuvable dans ${nom}.`), { code: 404 });
    const v = { ...l[i], ...valeurs };
    maj = l[i] = { ...(NETTOYER[nom]?.(v) ?? v), ...(l[i].cree ? { cree: l[i].cree } : {}), id };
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
  if (r.datesMasquees) r.datesMasquees = [...new Set([r.datesMasquees].flat().map(String))].slice(0, 100);
  r.rythme = Math.max(0, Math.min(14, Number(r.rythme) || 0));
  await writeFile(REGLAGES, JSON.stringify(r, null, 2) + "\n");
  diffuser({ type: "collection", nom: "reglages", auteur: meta.auteur ?? "inconnu" });
  return r;
}

// Dates clés (GES-12) : saisons, journées mondiales, salons et dates ajoutées, avec les posts de ces jours-là
export async function calendrierDates({ debut, fin } = {}) {
  for (const d of [debut, fin]) if (d && !estJour(d)) throw Object.assign(new Error("Dates au format AAAA-MM-JJ."), { code: 400 });
  const [r, perso, projets] = await Promise.all([reglages(), lireCollection("dates"), listeProjets()]);
  const posts = projets.filter((p) => p.date && p.statut !== "idee" && !p.archive);
  return {
    dates: datesCles({ debut, fin, perso, masquees: r.datesMasquees }).map((d) => ({ ...d, projets: posts.filter((p) => p.date >= d.debut && p.date <= d.fin).map((p) => p.slug) })),
    masquees: datesMasquees(r.datesMasquees),
  };
}

// Équilibre des sujets (GES-11)
export async function sujets({ jours } = {}) {
  const [themes, idees, projets] = await Promise.all([lireCollection("themes"), lireCollection("idees"), listeProjets()]);
  return equilibreSujets(projets, { themes, idees, jours });
}

// Calendrier (GES-01) : posts prévus par semaine et semaines sous le rythme visé
export async function calendrier({ debut, fin, rythme } = {}) {
  const r = await reglages();
  const plan = planning(await listeProjets(), { debut: debut || undefined, fin: fin || undefined, rythme: rythme ?? r.rythme });
  const dates = datesCles({ debut: plan.debut, fin: plan.fin, perso: await lireCollection("dates"), masquees: r.datesMasquees });
  return { ...plan, datesCles: dates.map(({ id, nom, type, debut, fin }) => ({ id, nom, type, debut, fin })) };
}

// Idée → projet (GES-05). mode : "vierge" (couverture + fin) | "carrousel" | "plan" (avec plan) | "serie" (avec serie)
export async function transformerIdee(id, { mode = "carrousel", plan, format, date, serie } = {}, meta = {}) {
  const idee = (await lireCollection("idees")).find((x) => x.id === id);
  if (!idee) throw Object.assign(new Error(`Idée « ${id} » introuvable.`), { code: 404 });
  // Une idée tirée d'une date clé garde son jour, tant qu'il n'est pas passé
  date ??= estJour(idee.date) && idee.date >= aujourdhui() ? idee.date : "";
  const titre = idee.texte.replace(/\s+/g, " ").trim().slice(0, 90);
  let p;
  if (mode === "serie") p = await nouvelEpisode(serie, { date }, meta);
  else
    p = await creerProjet(
      {
        titre,
        format: format ?? idee.format ?? "portrait",
        date,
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
  const source = depuis ? await charger(depuis) : null;
  if (source && !source.serie) refuserSiPublie([source], meta); // il deviendrait le premier épisode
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
    if (p?.statut === "publie") continue; // en lecture seule : l'IA ne pourrait pas y répondre
    for (const d of p?.demandes ?? []) out.push({ projet: r.slug, titre: p.titre, ...d });
  }
  // Comparateur : des ébauches à préparer, sans créer de projet
  for (const c of await lireCollection("comparaisons")) {
    if (c.demande) out.push({ type: "comparateur", comparaison: c.id, titre: c.sujet, format: c.format, manque: Math.max(1, c.nombre - c.propositions.length), ...c.demande, ...(c.consigne ? { consigne: c.consigne } : {}) });
  }
  for (const b of await lireCollection("bilans")) if (b.demande) out.push({ type: "bilan", mois: b.id, titre: `Bilan de ${nomMois(b.id).toLowerCase()}`, ...b.demande });
  // Adaptations à un autre réseau : possibles même sur un projet publié, qui n'est pas modifié
  for (const a of await lireCollection("adaptations")) {
    const p = a.demande && groupeDe(a.projet) !== undefined ? await charger(a.projet).catch(() => null) : null;
    if (p) out.push({ projet: a.projet, titre: p.titre, type: "adaptation", reseau: a.reseau, ...a.demande });
  }
  return out;
}

// ---------- Comparateur avant création (CRE-10) ----------
// Les ébauches restent dans la bibliothèque. Un projet n'existe que pour celles que la personne retient.

const trouverComparaison = (l, id) => {
  const c = l.find((x) => x.id === id);
  if (!c) throw refus(`Comparaison « ${id ?? ""} » introuvable : elle a peut-être déjà été terminée.`, 404);
  return c;
};
export const lireComparaison = async (id) => trouverComparaison(await lireCollection("comparaisons"), id);
async function changerComparaison(id, fn, meta) {
  let c;
  await modifierCollection("comparaisons", async (l) => {
    c = trouverComparaison(l, id);
    await fn(c, l);
  }, meta);
  return c;
}
const nouvelleDemande = () => ({ id: nouvelId(), quand: new Date().toISOString() });

function formerProposition(p, c, meta) {
  const erreurs = [];
  const ops = p?.plan ? [{ op: "plan", texte: p.plan }] : (Array.isArray(p?.diapos) ? p.diapos : []).map((d) => ({ ...d, op: "ajouter" }));
  const { diapos } = appliquer({ diapos: [] }, ops, { erreurs });
  if (erreurs.length) throw refus(`Proposition « ${p?.nom ?? ""} » : ${erreurs.join(" ; ")}.`);
  const absentes = imagesAbsentes({ diapos });
  if (absentes.length) throw refus(`Proposition « ${p.nom ?? ""} » : image introuvable (${absentes.join(", ")}). Choisissez-la avec mediatheque ou lister_images.`);
  if (p.decor && !Object.hasOwn(CONTENU_DECORS, p.decor)) throw refus(`Décor « ${p.decor} » inconnu (${Object.keys(CONTENU_DECORS).filter(Boolean).join(", ")}).`);
  return { id: nouvelId(), ...nettoyerProposition(p, diapos, c), auteur: meta.auteur ?? "inconnu", quand: new Date().toISOString() };
}
// Ébauches du studio, sans IA : les directions pas encore montrées d'abord
function ebauchesStudio(c, n, meta) {
  const vues = new Set(c.propositions.map((p) => p.direction));
  return [...DIRECTIONS.filter((d) => !vues.has(d.id)), ...DIRECTIONS.filter((d) => vues.has(d.id))].slice(0, n).map((d) => formerProposition(ebauche(d, c), c, { ...meta, auteur: "Studio" }));
}

// ia : true = l'IA prépare les ébauches (demande en attente) ; false = le studio propose ses mises en page
export async function creerComparaison({ ia = true, ...d } = {}, meta = {}) {
  const c = { ...nettoyerDemande(d), propositions: [] };
  if (ia) c.demande = nouvelleDemande();
  else c.propositions = ebauchesStudio(c, c.nombre, meta);
  return ajouterElement("comparaisons", c, { ...meta, message: `Comparateur : « ${c.sujet} »` });
}
// propositions : [{ id? (remplace), nom, angle, titre?, diapos | plan, legende?, pied?, decor? }]
export async function proposerEbauches(id, { propositions } = {}, meta = {}) {
  const recues = (Array.isArray(propositions) ? propositions : [propositions]).filter(Boolean);
  if (!recues.length) throw refus("Donnez au moins une proposition.");
  const ressemblances = [];
  let ids = [];
  const c = await changerComparaison(id, (x) => {
    ids = recues.map((p) => {
      const n = formerProposition(p, x, meta);
      const k = p.id ? x.propositions.findIndex((y) => y.id === p.id) : -1;
      if (p.id && k < 0) throw refus(`Proposition « ${p.id} » introuvable.`, 404);
      if (k >= 0) x.propositions[k] = { ...n, id: p.id };
      else x.propositions.push(n);
      const proches = semblables({ ...n, id: p.id ?? n.id }, x.propositions);
      if (proches.length) ressemblances.push(`« ${n.nom} » ouvre sur le même modèle et le même fond que « ${proches.join(" », « ")} » : changez-en pour que la comparaison serve.`);
      return p.id ?? n.id;
    });
    if (x.propositions.length > NOMBRE_MAX) throw refus(`${NOMBRE_MAX} propositions au plus par comparaison.`);
    if (x.propositions.length >= x.nombre) delete x.demande;
  }, { ...meta, message: `${recues.length} proposition${recues.length > 1 ? "s" : ""} pour « ${(await lireComparaison(id)).sujet} »` });
  return { comparaison: id, propositions: ids, recues: c.propositions.length, demandees: c.nombre, ...(ressemblances.length ? { ressemblances } : {}) };
}
export const ecarterProposition = (id, proposition, meta = {}) =>
  changerComparaison(id, (c) => {
    const avant = c.propositions.length;
    c.propositions = c.propositions.filter((p) => p.id !== proposition);
    if (c.propositions.length === avant) throw refus(`Proposition « ${proposition ?? ""} » introuvable.`, 404);
    if (!c.demande) c.nombre = Math.max(1, c.propositions.length);
  }, meta);
export const autresPropositions = (id, { nombre = 2, consigne, ia = true } = {}, meta = {}) =>
  changerComparaison(id, (c) => {
    const n = Math.min(Math.max(1, Math.round(Number(nombre)) || 2), NOMBRE_MAX - c.propositions.length);
    if (n < 1) throw refus(`${NOMBRE_MAX} propositions au plus : écartez-en avant d'en demander d'autres.`);
    if (consigne != null) c.consigne = String(consigne).trim().slice(0, 600);
    c.nombre = c.propositions.length + n;
    if (ia) c.demande = nouvelleDemande();
    else (c.propositions.push(...ebauchesStudio(c, n, meta)), delete c.demande);
  }, meta);
export const cloreDemandeComparaison = (id, meta = {}) => changerComparaison(id, (c) => (delete c.demande, (c.nombre = Math.max(1, c.propositions.length))), meta);
export async function abandonnerComparaison(id, meta = {}) {
  const c = await lireComparaison(id);
  await retirerElement("comparaisons", id, meta);
  return c; // pour pouvoir annuler
}
// Les ébauches retenues deviennent des projets, avec une demande de mise au propre ; les autres disparaissent
export async function retenirPropositions(id, { propositions, finition = true, groupe = "", date = "" } = {}, meta = {}) {
  let c;
  await modifierCollection("comparaisons", (l) => {
    c = trouverComparaison(l, id);
    const voulues = [propositions].flat().filter(Boolean);
    const inconnue = voulues.find((x) => !c.propositions.some((p) => p.id === x));
    if (!voulues.length || inconnue) throw refus(inconnue ? `Proposition « ${inconnue} » introuvable.` : "Choisissez au moins une proposition.");
    c = { ...c, propositions: c.propositions.filter((p) => voulues.includes(p.id)) };
    return l.filter((x) => x.id !== id); // retirée d'abord : un double clic ne crée pas deux fois les projets
  }, { ...meta, message: "Comparaison terminée" });
  const crees = [];
  try {
    for (const p of c.propositions) {
      const base = projetDe(c, p);
      const titre = c.propositions.filter((x) => projetDe(c, x).titre === base.titre).length > 1 ? `${base.titre} · ${p.nom}` : base.titre;
      const cree = await creerProjet({ ...base, titre, groupe, date }, meta);
      if (finition) await modifierProjet(cree.slug, [{ op: "demander", type: "finition", consigne: [CONSIGNE_FINITION, c.consigne && `Précisions de la personne : ${c.consigne}`].filter(Boolean).join(" ") }], { ...meta, message: "Mise au propre demandée à l'IA." });
      crees.push({ projet: cree.slug, titre });
    }
  } catch (e) {
    // Rien n'est perdu : ce qui n'a pas pu être créé revient dans le comparateur
    await modifierCollection("comparaisons", (l) => void l.push({ ...c, propositions: c.propositions.slice(crees.length) }), meta);
    throw e;
  }
  return { crees };
}
export async function apercuProposition(id, proposition) {
  const c = await lireComparaison(id);
  const p = c.propositions.find((x) => x.id === proposition);
  if (!p) throw refus(`Proposition « ${proposition ?? ""} » introuvable.`, 404);
  const t = taillePlanche({ format: c.format, diapos: p.diapos });
  return avecProfil(async (tmp) => {
    const png = join(tmp, "apercu.png");
    await capturer(`http://127.0.0.1:${portActif}/rendu.html?comparaison=${encodeURIComponent(id)}&proposition=${encodeURIComponent(proposition)}&planche=${t.larg}`, t.l, t.h, png);
    return readFile(png);
  });
}

// Prompts d'image (CRE-07). Une diapo se désigne par son id ou son numéro.
const trouverDiapo = (p, ref) => {
  const d = p.diapos.find((x) => x.id === ref) ?? (/^\d+$/.test(String(ref)) ? p.diapos[Number(ref) - 1] : null);
  if (!d) throw Object.assign(new Error(`Diapo « ${ref ?? ""} » introuvable.`), { code: 404 });
  return d;
};
export async function contexteImage(slug, ref) {
  const p = await charger(slug);
  return contextePrompt(p, trouverDiapo(p, ref));
}
// Enregistre un prompt et clôt la demande en attente pour cette diapo
export async function proposerPrompt(slug, { diapo: ref, texte, position } = {}, meta = {}) {
  if (!String(texte ?? "").trim()) throw Object.assign(new Error("Le texte du prompt est vide."), { code: 400 });
  const p = await charger(slug);
  const d = trouverDiapo(p, ref);
  const demandes = p.demandes.filter((x) => x.type === "image" && x.diapo === d.id);
  const ops = [{ op: "prompt", id: nouvelId(), diapo: d.id, texte, position: position || demandes.at(-1)?.choix?.position || positionConseillee(d), auteur: meta.auteur }, ...demandes.map((x) => ({ op: "traiter", id: x.id }))];
  return modifierProjet(slug, ops, { ...meta, message: meta.message || `Prompt d'image proposé pour la diapo ${p.diapos.indexOf(d) + 1} (onglet Images IA)` });
}
export async function poserDecor(slug, { diapo: ref, url, position } = {}, meta = {}) {
  const p = await charger(slug);
  const d = trouverDiapo(p, ref);
  if (url && !(await mediatheque({})).some((m) => m.url === url)) throw Object.assign(new Error(`Image « ${url} » introuvable dans la médiathèque.`), { code: 404 });
  let valeurs;
  try { valeurs = url ? champsDecor(d, url, position || positionConseillee(d)) : { decorImage: "" }; } catch (e) { throw Object.assign(e, { code: 400 }); }
  return modifierProjet(slug, [{ op: "champs", diapo: d.id, valeurs }], { ...meta, message: `${url ? "Image posée sur" : "Image de décor retirée de"} la diapo ${p.diapos.indexOf(d) + 1}` });
}

// ---------- Repères sur photo (CRE-06) ----------
// Pastilles numérotées et loupes. Voir public/reperes.js pour leur forme.

const refus = (texte, code = 400) => Object.assign(new Error(texte), { code });
async function definition(url) {
  const [, prefixe, rel] = String(url ?? "").match(/^\/(medias|images)\/(.+)$/) ?? [];
  if (!rel) return null;
  for (const base of prefixe === "medias" ? [DOSSIERS.medias] : [DOSSIERS.images, DOSSIERS.imagesPubliques]) {
    const d = await dimensionsFichier(dans(base, rel)).catch(() => null);
    if (d?.l && d?.h) return { l: d.l, h: d.h };
  }
  return null;
}
// La proportion de la photo suit l'image : sans elle, les repères seraient décalés
async function completerRatios(p) {
  for (const d of p.diapos ?? []) {
    if (!d.champs?.reperes?.length || !d.champs.image) continue;
    const t = await definition(d.champs.image).catch(() => null);
    if (t) d.champs.photoRatio = Math.round((t.l / t.h) * 1000) / 1000;
  }
}
const annotable = (d) => MODELES[d.modele]?.champs.some((c) => c.id === "reperes") && !(d.modele === "fetes" && d.champs.visuel !== "photo");
function diapoAnnotable(p, ref) {
  const d = trouverDiapo(p, ref);
  if (!annotable(d)) throw refus(`Le modèle « ${d.modele} » n'a pas de photo à annoter. Modèles possibles : ${Object.keys(MODELES).filter((k) => MODELES[k].champs.some((c) => c.id === "reperes")).join(", ")}${d.modele === "fetes" ? " (fetes : avec visuel = photo)" : ""}.`);
  if (!d.champs.image) throw refus("Choisissez d'abord la photo de la diapo.");
  return d;
}
const etatReperes = async (p, d) => {
  const reperes = nettoyerReperes(d.champs.reperes);
  const n = numeros(reperes);
  return { diapo: p.diapos.indexOf(d) + 1, id: d.id, modele: d.modele, image: d.champs.image, definition: await definition(d.champs.image), legendes: d.champs.reperesLegendes ?? "liste", reperes: reperes.map((r, i) => ({ numero: n[i], ...r })) };
};
export async function lireReperes(slug, ref) {
  const p = await charger(slug);
  return etatReperes(p, diapoAnnotable(p, ref));
}
// action : ajouter (reperes) | modifier (id, valeurs) | retirer (id) | remplacer (reperes) | vider ; legendes : règle l'affichage des textes
export async function modifierReperes(slug, { diapo: ref, action, id, valeurs, reperes, legendes } = {}, meta = {}) {
  const p = await charger(slug);
  const d = diapoAnnotable(p, ref);
  const actuels = nettoyerReperes(d.champs.reperes);
  const recus = reperes == null ? [] : Array.isArray(reperes) ? reperes : [reperes];
  const champ = MODELES[d.modele].champs.find((c) => c.id === "reperesLegendes");
  if (legendes != null && !Object.hasOwn(champ.options, legendes)) throw refus(`Légendes : ${Object.keys(champ.options).join(", ")}.`);
  for (const r of action === "modifier" ? [valeurs ?? {}] : recus) {
    if (action !== "modifier" && !(Number.isFinite(r?.x) && Number.isFinite(r?.y))) throw refus("Chaque repère a besoin de x et y, en % de l'image (0 à 100).");
    for (const k of ["x", "y", "bx", "by"]) if (r?.[k] != null && !(r[k] >= 0 && r[k] <= 100)) throw refus(`${k} doit être entre 0 et 100 (% de l'image pour x et y, du cadre pour bx et by).`);
    if (r?.type != null && !["pastille", "loupe"].includes(r.type)) throw refus("type : pastille ou loupe.");
  }
  let liste = actuels, message;
  const vise = () => {
    const r = actuels.find((x) => x.id === id);
    if (!r) throw refus(`Repère « ${id ?? ""} » introuvable.`, 404);
    return r;
  };
  if (action === "ajouter") (liste = [...actuels, ...recus]), (message = `${recus.length > 1 ? `${recus.length} repères ajoutés` : "Repère ajouté"} sur la photo`);
  else if (action === "remplacer") (liste = recus), (message = "Repères de la photo refaits");
  else if (action === "vider") (liste = []), (message = "Repères retirés de la photo");
  else if (action === "retirer") (liste = actuels.filter((x) => x !== vise())), (message = "Repère retiré de la photo");
  else if (action === "modifier") {
    const r = vise();
    liste = actuels.map((x) => (x === r ? { ...r, ...valeurs, id: r.id } : x));
    message = "Repère modifié sur la photo";
  } else if (action) throw refus(`Action « ${action} » inconnue.`);
  else if (legendes == null) throw refus("Précisez une action.");
  if (["ajouter", "remplacer"].includes(action) && !recus.length) throw refus("Donnez au moins un repère.");
  if (liste.length > REPERES_MAX) throw refus(`${REPERES_MAX} repères au plus par photo (${liste.length} demandés).`);
  const ops = [{ op: "champs", diapo: d.id, valeurs: { ...(action ? { reperes: nettoyerReperes(liste) } : {}), ...(legendes != null ? { reperesLegendes: legendes } : {}) } }];
  const { projet } = await modifierProjet(slug, ops, { ...meta, message: `${message ?? "Affichage des légendes changé"} (diapo ${p.diapos.indexOf(d) + 1})` });
  return etatReperes(projet, projet.diapos.find((x) => x.id === d.id));
}
// PNG de la photo entière, avec une grille de 10 % et les repères : pour viser un détail
export async function grillePhoto(slug, ref) {
  const p = await charger(slug);
  const d = diapoAnnotable(p, ref);
  const t = (await definition(d.champs.image)) ?? { l: 3, h: 2 };
  const l = t.l >= t.h ? 1200 : Math.round((1200 * t.l) / t.h);
  return avecProfil(async (tmp) => {
    const png = join(tmp, "grille.png");
    await capturer(`http://127.0.0.1:${portActif}/rendu.html?projet=${slug}&grille=${p.diapos.indexOf(d)}`, l, Math.round((l * t.h) / t.l), png);
    return readFile(png);
  });
}

// ---------- Lecture et mots-clés (LEG-05, LEG-06) ----------

export const lectureProjet = async (slug) => analyserLecture(await charger(slug));
export const motsClesProjet = async (slug) => analyserMotsCles(await charger(slug));
export async function definirMotsCles(slug, liste, meta = {}) {
  const { projet } = await modifierProjet(slug, [{ op: "projet", champ: "motsCles", valeur: liste ?? [] }], { ...meta, message: liste?.length ? "Mots-clés du post choisis (onglet Légende)" : "Mots-clés du post de nouveau automatiques" });
  return analyserMotsCles(projet);
}

// ---------- Lexique technique (LEG-07) ----------

export const lexiqueProjet = async (slug) => analyserLexique(await charger(slug));
export async function corrigerLexique(slug, { diapos } = {}, meta = {}) {
  const { ops, corrections } = corrigerProjet(await charger(slug), { diapos });
  const n = corrections.length;
  if (n) await modifierProjet(slug, ops, { ...meta, message: `Lexique technique : ${n} correction${n > 1 ? "s" : ""}` });
  return { corrections, alertes: (await lexiqueProjet(slug)).alertes };
}

// ---------- Adaptation à d'autres réseaux (PUB-07) ----------
// Rangée à part du projet, qui n'est jamais modifié : un post publié peut donc être adapté.

const idAdaptation = (slug, reseau) => `${slug}--${reseau}`;
function verifierReseau(reseau) {
  if (!estReseau(reseau)) throw refus(`Réseau « ${reseau ?? ""} » inconnu (${Object.keys(RESEAUX).join(", ")}).`, 404);
}
const trouverAdaptation = async (slug, reseau) => (await lireCollection("adaptations")).find((a) => a.id === idAdaptation(slug, reseau));

export async function lireAdaptation(slug, reseau) {
  verifierReseau(reseau);
  const p = await charger(slug);
  const a = await trouverAdaptation(slug, reseau);
  const contenu = { ...proposer(p, reseau), ...(a?.contenu ?? {}) };
  const v = visuels(p, reseau);
  return {
    projet: slug, titre: p.titre, statut: p.statut, reseau,
    enregistree: !!a?.contenu, // faux : proposition automatique, encore liée au post
    contenu,
    ...(a?.contenu ? { auteur: a.auteur, modifie: a.modifie, postChange: a.source !== empreinteSource(p, reseau) } : {}),
    ...(a?.precedent ? { precedent: { auteur: a.precedent.auteur } } : {}),
    ...(a?.demande ? { demande: a.demande } : {}),
    verifications: verifierAdaptation(reseau, contenu, p),
    visuels: { format: v.projet.format, diapos: v.projet.diapos.length, changements: v.changements, retirees: v.retirees },
    textePret: textePret(reseau, contenu),
  };
}
export async function listeAdaptations(slug) {
  const l = (await lireCollection("adaptations")).filter((a) => a.projet === slug);
  return Object.fromEntries(Object.keys(RESEAUX).map((r) => { const a = l.find((x) => x.reseau === r); return [r, a ? { enregistree: !!a.contenu, auteur: a.auteur, modifie: a.modifie, demande: a.demande ?? null } : null]; }));
}
// action : enregistrer (contenu, même partiel) | corriger (lexique) | retablir (contenu précédent) |
//          repartir (du post, sans adaptation enregistrée) | vu (le post a changé, rien à reprendre) | demander (consigne, à l'IA) | traiter (clôt la demande)
export async function modifierAdaptation(slug, reseau, { action = "enregistrer", contenu, consigne = "" } = {}, meta = {}) {
  verifierReseau(reseau);
  const p = await charger(slug);
  const auteur = meta.auteur ?? "inconnu";
  const id = idAdaptation(slug, reseau);
  await modifierCollection("adaptations", (l) => {
    const i = l.findIndex((x) => x.id === id);
    const a = i >= 0 ? l[i] : { id, projet: slug, reseau, cree: new Date().toISOString() };
    const ecrireContenu = (c) => {
      // Un cran en arrière : ce que l'auteur précédent avait écrit, pas chaque frappe
      if (a.contenu && a.auteur !== auteur) a.precedent = { contenu: a.contenu, auteur: a.auteur };
      Object.assign(a, { contenu: c, auteur, modifie: new Date().toISOString(), source: !a.source || (action === "enregistrer" && auteur !== "humain") ? empreinteSource(p, reseau) : a.source });
    };
    const actuel = { ...proposer(p, reseau), ...(a.contenu ?? {}) };
    if (action === "enregistrer") {
      const c = nettoyerContenu(reseau, contenu ?? {});
      if (!Object.keys(c).length) throw refus(`Donnez au moins un champ : ${Object.keys(RESEAUX[reseau].champs).join(", ")}.`, 400);
      ecrireContenu({ ...actuel, ...c });
      if (auteur !== "humain") delete a.demande;
    } else if (action === "corriger") ecrireContenu(corrigerAdaptation(reseau, actuel));
    else if (action === "retablir") {
      if (!a.precedent) throw refus("Pas de contenu précédent à rétablir.", 409);
      const autre = { contenu: a.contenu, auteur: a.auteur };
      Object.assign(a, { contenu: a.precedent.contenu, auteur: a.precedent.auteur, modifie: new Date().toISOString(), precedent: autre });
    } else if (action === "repartir") {
      if (a.contenu) a.precedent = { contenu: a.contenu, auteur: a.auteur };
      for (const k of ["contenu", "auteur", "modifie", "source"]) delete a[k];
    } else if (action === "demander") a.demande = { id: nouvelId(), consigne: String(consigne).slice(0, 500), quand: new Date().toISOString() };
    else if (action === "traiter") delete a.demande;
    else if (action === "vu") { if (a.contenu) a.source = empreinteSource(p, reseau); } // le post a changé, l'adaptation convient encore
    else throw refus(`Action « ${action} » inconnue.`, 400);
    const utile = a.contenu || a.precedent || a.demande;
    if (i >= 0) utile ? (l[i] = a) : l.splice(i, 1);
    else if (utile) l.push(a);
  }, meta);
  diffuser({ type: "adaptation", slug, titre: p.titre, reseau, action, auteur, source: meta.source ?? null, message: meta.message ?? "" });
  return lireAdaptation(slug, reseau);
}

// LinkedIn : linkedin.pdf et linkedin.txt ; newsletter : newsletter.html, .txt, .jpg et un ZIP des trois.
// Dans exports/<projet>, à côté des images d'Instagram, qui ne changent pas.
export const exporterAdaptation = (slug, reseau) => sousVerrou(`export:${slug}`, async () => {
  const a = await lireAdaptation(slug, reseau);
  const p = await charger(slug);
  if (!p.diapos.length) throw refus("Le projet n'a aucune diapo.", 409);
  const dossier = join(DOSSIERS.exports, slug);
  mkdirSync(dossier, { recursive: true });
  const page = `http://127.0.0.1:${portActif}/rendu.html?projet=${slug}&reseau=${reseau}`;
  const fichiers = [`${reseau}.txt`];
  await writeFile(join(dossier, `${reseau}.txt`), a.textePret + "\n");
  let deborde = [];
  const numeros = visuels(p, reseau).projet.diapos.map((d) => d.n);
  if (reseau === "linkedin" || a.contenu.visuel === "couverture") deborde = ((await mesurerPage(`${page}&mesure=1`)).deborde ?? []).map((i) => numeros[i]);
  if (reseau === "linkedin") {
    await avecProfil((tmp) => lancer(chrome(), [...argsChrome(tmp, 1080, 1350), "--no-pdf-header-footer", `--print-to-pdf=${join(dossier, "linkedin.pdf")}`, `${page}&pdf=1`]));
    fichiers.unshift("linkedin.pdf");
  } else {
    const avecImage = a.contenu.visuel === "couverture";
    if (avecImage) await capturer(`${page}&diapo=0`, 1080, 1080, join(dossier, "newsletter.jpg"));
    else await unlink(join(dossier, "newsletter.jpg")).catch(() => {});
    const html = newsletterHtml(a.contenu, { image: avecImage ? "newsletter.jpg" : "", alt: p.diapos[0].alt ?? "" });
    await writeFile(join(dossier, "newsletter.html"), html);
    await writeFile(join(dossier, "newsletter.zip"), zip([
      { nom: "newsletter.html", donnees: html }, { nom: "newsletter.txt", donnees: a.textePret },
      ...(avecImage ? [{ nom: "newsletter.jpg", donnees: await readFile(join(dossier, "newsletter.jpg")) }] : []),
    ]));
    fichiers.unshift("newsletter.zip", "newsletter.html", ...(avecImage ? ["newsletter.jpg"] : []));
  }
  return { dossier, fichiers: fichiers.map((f) => `${slug}/${f}`), deborde, ...(deborde.length ? { attention: `Le texte dépasse du cadre sur ${deborde.length > 1 ? "les diapos" : "la diapo"} ${deborde.join(", ")}, même réduit.` } : {}), graves: a.verifications.filter((v) => v.niveau === "erreur").map((v) => v.texte) };
});

const slugifier = (s) =>
  String(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").replace(/^(.{0,50})(-.*)?$/, "$1").slice(0, 70) || "post";

// Crée un projet depuis un titre, un plan écrit, un article du blog ou une liste de diapos
export async function creerProjet({ titre, format = "portrait", pied, plan, article, diapos, legende, statut = "brouillon", date = "", serie, numero, origine, decor, groupe, motsCles, theme, mosaique } = {}, meta = {}) {
  let base = { titre: titre ?? "Nouveau post", diapos: [], legende: null };
  if (article) {
    const a = (await articles()).find((x) => x.slug === article);
    if (!a) throw Object.assign(new Error(`Article « ${article} » introuvable.`), { code: 404 });
    base = { ...depuisArticle(a), ...(titre ? { titre } : {}) };
  } else if (plan) base.diapos = depuisPlan(plan);
  else if (diapos?.length) base.diapos = appliquer({ diapos: [] }, diapos.map((d) => ({ op: "ajouter", ...d }))).diapos;
  else base.diapos = [diapo("couverture"), diapo("fin")];
  if (!FORMATS[format]) format = "portrait";

  // Les noms de la corbeille restent réservés : un projet restauré retrouve le sien
  const pris = [...indexer().keys(), ...slugsCorbeille()];
  const n = Math.max(0, ...pris.map((s) => parseInt(s) || 0)) + 1;
  let slug = `${n}-${slugifier(base.titre)}`;
  while (pris.includes(slug)) slug += "-2";
  const p = assurerIds({
    slug, version: 1, titre: base.titre, format, pied: pied ?? (base.diapos.length > 1 ? "pagination" : "site"), site: "hydrogrow.fr", statut, date,
    ...(serie ? { serie, numero: numero ?? null } : {}), ...(origine ? { origine } : {}), ...(decor ? { decor } : {}), ...(motsCles?.length ? { motsCles: nettoyerMotsCles(motsCles) } : {}), ...(theme ? { theme } : {}), ...(mosaique ? { mosaique: String(mosaique).replace(/[^\w-]/g, "").slice(0, 40) } : {}),
    legende: legende ?? base.legende ?? { texte: "", hashtags: ["hydroponie", "HydroGrow"] },
    diapos: base.diapos,
  });
  if (!p.legende.texte) p.legende.texte = legendeDepuisDiapos(p.diapos);
  for (const d of p.diapos) d.alt ||= altAuto(d);
  const ecrit = await ecrire(slug, p, { ...meta, groupe: groupe ?? (origine ? groupeDe(origine) : "") });
  diffuser({ type: "nouveau", slug, titre: p.titre, auteur: meta.auteur ?? "inconnu" });
  return ecrit;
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
        if (texte === derniersEcrits.get(slug)) return;
        anciens = null;
        if (texte == null) return;
        derniersEcrits.set(slug, texte);
        try {
          const p = JSON.parse(texte);
          diffuser({ type: "projet", slug, version: p.version ?? 0, auteur: "fichier", message: "Le fichier du projet a été modifié." });
          planifierNom(slug, p);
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

// criteres : { q (nom ou étiquette), etiquette, filtre: "medias" | "site" | "utilisees" | "inutilisees" | "doublons" | "automatiques" | "basses" }
export async function mediatheque({ q = "", etiquette = "", filtre = "" } = {}) {
  const sources = [
    ["medias", DOSSIERS.medias, "/medias"],
    ["site", DOSSIERS.images, "/images"],
    ["site", DOSSIERS.imagesPubliques, "/images"],
  ];
  const [etiq, usages, gardes, copies] = await Promise.all([lireEtiquettes(), usagesImages(), usagesModeles(), copiesIdentiques()]);
  const vus = new Set();
  const out = [];
  for (const [source, base, prefixe] of sources) {
    for (const url of await fichiersImages(base, prefixe)) {
      if (vus.has(url)) continue;
      vus.add(url);
      const d = (await dimensionsFichier(dans(base, url.slice(prefixe.length + 1)))) ?? {};
      const basse = !d.vectoriel && d.l > 0 && Math.min(d.l, d.h) < DEFINITION_MIN;
      out.push({ url, nom: url.split("/").pop(), source, ...(d.vectoriel ? { vectoriel: true } : { l: d.l ?? null, h: d.h ?? null }), poids: d.poids ?? null, basse, etiquettes: etiq[url] ?? [], usages: usages.get(url) ?? [], modeles: gardes.get(url) ?? [], doublons: copies.get(url) ?? [] });
    }
  }
  // Nom conseillé pour les photos restées avec un nom d'appareil ou de générateur
  const pris = new Set([...out.filter((m) => m.source === "medias").map((m) => m.nom.replace(/\.[^.]+$/, "")), ...(await nomsCorbeille())]);
  for (const m of out) {
    if (m.source !== "medias" || !nomAutomatique(m.nom)) continue;
    m.nomAutomatique = true;
    const base = nomConseille(m);
    if (!base) continue;
    let n = base, i = 1;
    while (pris.has(n)) n = `${base}-${++i}`;
    pris.add(n);
    m.nomConseille = n;
  }
  const mots = normal(q).split(/\s+/).filter(Boolean);
  return out
    .filter((m) => !mots.length || mots.every((w) => normal(`${m.url} ${m.etiquettes.join(" ")} ${m.usages.map((u) => u.titre).join(" ")}`).includes(w)))
    .filter((m) => !etiquette || m.etiquettes.some((t) => normal(t) === normal(etiquette)))
    .filter((m) => ({ medias: m.source === "medias", site: m.source === "site", utilisees: m.usages.length > 0, inutilisees: !m.usages.length && !m.modeles.length, doublons: m.doublons.length > 0, automatiques: !!m.nomAutomatique, basses: m.basse })[filtre] ?? true)
    .sort((a, b) => (a.source === b.source ? 0 : a.source === "medias" ? -1 : 1));
}

// ---------- Gestion des médias (GES-07) ----------
// Renommer, remplacer, fusionner ou supprimer une photo sans casser ce qui l'utilise. Une photo
// est citée par son adresse (« /medias/x.jpg ») dans les projets, les modèles et les séries, et
// dans les copies locales : historique et corbeille.

const meta30 = (iso) => Math.ceil((Date.parse(iso) + GARDE_CORBEILLE - Date.now()) / 864e5);
const remplacerAdresse = (texte, ancien, nouveau) => texte.split(JSON.stringify(ancien)).join(JSON.stringify(nouveau));
const cite = (texte, url) => texte.includes(JSON.stringify(url));

// Adresses renommées depuis le démarrage : une page restée ouverte peut encore envoyer l'ancienne
const renommages = new Map();
function adresseActuelle(url) {
  for (let i = 0; renommages.has(url) && i < 50; i++) url = renommages.get(url);
  return url;
}
function suivreRenommages(p) {
  if (!renommages.size) return p;
  let t = JSON.stringify(p);
  const avant = t;
  for (const ancien of renommages.keys()) t = remplacerAdresse(t, ancien, adresseActuelle(ancien));
  return t === avant ? p : JSON.parse(t);
}

function cheminMedia(url) {
  const rel = String(url ?? "").match(/^\/medias\/(.+)$/)?.[1];
  const p = rel && normalize(join(DOSSIERS.medias, rel));
  if (!p?.startsWith(DOSSIERS.medias + sep) || !IMAGES.has(extname(p).toLowerCase())) throw refus("Indiquez une de vos photos (/medias/…). Les images du site ne se modifient pas ici : hydrogrow.fr les utilise aussi.");
  if (!existsSync(p)) throw refus(`Photo « ${url} » introuvable.`, 404);
  return p;
}
function imageExiste(url) {
  const [, prefixe, rel] = String(url).match(/^\/(medias|images)\/(.+)$/) ?? [];
  if (!rel) return true; // adresse extérieure : rien à vérifier ici
  return (prefixe === "medias" ? [DOSSIERS.medias] : [DOSSIERS.images, DOSSIERS.imagesPubliques]).some((d) => existsSync(join(d, rel)));
}
// Photos citées par un projet mais absentes du disque
export function imagesAbsentes(p) {
  return [...new Set((p.diapos ?? []).flatMap((d) => (MODELES[d.modele]?.champs ?? []).filter((c) => c.type === "image").map((c) => d.champs?.[c.id]).filter((u) => u && !imageExiste(u))))];
}

// Mes modèles et séries qui utilisent chaque image
async function usagesModeles() {
  const out = new Map();
  for (const [collection, type] of [["modeles", "modèle"], ["series", "série"]])
    for (const el of await lireCollection(collection))
      for (const url of new Set((el.diapos ?? []).flatMap((d) => (MODELES[d.modele]?.champs ?? []).filter((c) => c.type === "image").map((c) => d.champs?.[c.id]).filter(Boolean))))
        out.set(url, [...(out.get(url) ?? []), { type, id: el.id, nom: el.nom }]);
  return out;
}

// Photos au contenu identique. On ne lit que les fichiers de même poids.
const cacheEmpreintes = new Map(); // chemin → { cle, empreinte }
async function empreinte(chemin) {
  const st = await stat(chemin);
  const cle = `${st.size}:${st.mtimeMs}`;
  const c = cacheEmpreintes.get(chemin);
  if (c?.cle === cle) return c.empreinte;
  const e = createHash("sha1").update(await readFile(chemin)).digest("hex");
  cacheEmpreintes.set(chemin, { cle, empreinte: e });
  return e;
}
const cheminBrut = (url) => join(DOSSIERS.medias, url.slice(8));
async function parPoids() {
  const poids = new Map();
  for (const url of await fichiersImages(DOSSIERS.medias, "/medias")) {
    const st = await stat(cheminBrut(url)).catch(() => null);
    if (st) poids.set(st.size, [...(poids.get(st.size) ?? []), url]);
  }
  return poids;
}
async function copiesIdentiques() {
  const out = new Map();
  for (const urls of (await parPoids()).values()) {
    if (urls.length < 2) continue;
    const groupes = new Map();
    for (const u of urls) {
      const e = await empreinte(cheminBrut(u)).catch(() => u);
      groupes.set(e, [...(groupes.get(e) ?? []), u]);
    }
    for (const g of groupes.values()) if (g.length > 1) for (const u of g) out.set(u, g.filter((x) => x !== u));
  }
  return out;
}

// Change une adresse partout. copies : aussi dans l'historique et la corbeille (même photo, autre
// nom) ; sans elles, les anciennes versions gardent l'ancienne photo.
async function changerAdresse(ancien, nouveau, { copies = true, discret = true, message } = {}, meta = {}) {
  const projets = [], modeles = [];
  for (const slug of [...indexer().keys()])
    await sousVerrou(slug, async () => {
      const courant = await charger(slug).catch(() => null);
      const avant = JSON.stringify(courant);
      if (!courant || !cite(avant, ancien)) return;
      const p = JSON.parse(remplacerAdresse(avant, ancien, nouveau));
      const ops = difference(courant, p);
      p.version = courant.version + 1;
      await ecrire(slug, p, { auteur: meta.auteur ?? "inconnu", source: meta.source ?? null, message, ops, discret, avant: courant });
      projets.push({ projet: slug, titre: p.titre, statut: p.statut });
    });
  for (const nom of ["modeles", "series", "comparaisons"]) {
    if (!cite(JSON.stringify(await lireCollection(nom)), ancien)) continue;
    await modifierCollection(nom, (l) => {
      modeles.push(...l.filter((x) => cite(JSON.stringify(x), ancien)).map((x) => x.nom ?? x.sujet));
      return JSON.parse(remplacerAdresse(JSON.stringify(l), ancien, nouveau));
    }, meta);
  }
  if (copies) {
    const reecrire = async (f) => {
      const t = await readFile(f, "utf8").catch(() => null);
      if (t && cite(t, ancien)) await writeFile(f, remplacerAdresse(t, ancien, nouveau));
    };
    for (const e of await readdir(DOSSIERS.historique, { withFileTypes: true }))
      if (e.isDirectory()) await sousVerrou(e.name, async () => {
        for (const f of await readdir(join(DOSSIERS.historique, e.name))) if (f.endsWith(".json")) await reecrire(join(DOSSIERS.historique, e.name, f));
      });
    for (const slug of slugsCorbeille()) await sousVerrou(slug, () => reecrire(fichierCorbeille(slug)));
  }
  return { projets, modeles };
}

// Toutes les opérations sur les fichiers passent l'une après l'autre
const surMedias = (fn) => sousVerrou("c:medias", fn);
const diffuserMedias = (meta, message = "") => diffuser({ type: "collection", nom: "medias", auteur: meta.auteur ?? "inconnu", message });
const ecrireEtiquettes = (tout) => writeFile(ETIQUETTES, JSON.stringify(tout, null, 2) + "\n");

async function nomLibre(base, ext, dossier = "") {
  const reserves = new Set(await nomsCorbeille());
  let nom = base, n = 1;
  // Le nom compte sans son extension : serre.jpg et serre.png côte à côte se confondraient
  const pris = new Set((await readdir(join(DOSSIERS.medias, dossier)).catch(() => [])).map((f) => f.replace(/\.[^.]+$/, "").toLowerCase()));
  while (pris.has(nom) || reserves.has(nom)) nom = `${base}-${++n}`;
  return `${nom}${ext}`;
}

export function importerMedia(brut, contenu, { projet = "" } = {}, meta = {}) {
  const ext = extname(String(brut)).toLowerCase();
  if (!IMAGES.has(ext) || ext === ".svg") throw refus("Formats acceptés : jpg, png, webp, avif.");
  if (!contenu.length) throw refus("Le fichier est vide.");
  return surMedias(async () => {
    const e = createHash("sha1").update(contenu).digest("hex");
    for (const url of (await parPoids()).get(contenu.length) ?? []) if ((await empreinte(cheminBrut(url)).catch(() => "")) === e) return { url, existante: true };
    let base = nomFichier(brut) || "image";
    // Photo importée depuis un projet avec un nom d'appareil : elle prend le nom du projet
    if (projet && nomAutomatique(base)) base = nomConseille({ usages: [{ titre: (await charger(projet).catch(() => null))?.titre }] }) || base;
    if (RESERVES.test(base)) base = `image-${base}`;
    const nom = await nomLibre(base, ext);
    await writeFile(join(DOSSIERS.medias, nom), contenu);
    renommages.delete(`/medias/${nom}`);
    diffuserMedias(meta, "Photo importée");
    return { url: `/medias/${nom}` };
  });
}

export function renommerMedia(url, brut, meta = {}) {
  return surMedias(async () => {
    const source = cheminMedia(url);
    const base = nomFichier(brut);
    if (!base) throw refus("Donnez un nom à la photo, avec au moins une lettre ou un chiffre.");
    if (RESERVES.test(base)) throw refus(`« ${base} » est un nom réservé par Windows.`);
    const dossier = dirname(url.slice(8)) === "." ? "" : dirname(url.slice(8));
    const nom = `${base}${extname(source).toLowerCase()}`;
    const nouvelle = `/medias/${dossier ? `${dossier}/` : ""}${nom}`;
    if (nouvelle === url) return { url, ancienne: url, projets: [], modeles: [] };
    const cible = cheminBrut(nouvelle);
    const memeFichier = cible.toLowerCase() === source.toLowerCase(); // seule la casse change
    if (!memeFichier && existsSync(cible)) throw refus(`Une photo s'appelle déjà « ${nom} ».`, 409);
    if ((await nomsCorbeille()).includes(base)) throw refus(`« ${base} » est le nom d'une photo de la corbeille : choisissez-en un autre, ou effacez-la d'abord.`, 409);
    await refuserSiPhotoPubliee([url], meta);
    // La copie existe avant que les projets changent d'adresse : aucun moment sans photo
    if (memeFichier) await rename(source, cible);
    else await copyFile(source, cible);
    renommages.delete(nouvelle);
    renommages.set(url, nouvelle);
    const r = await changerAdresse(url, nouvelle, { message: `Photo renommée en « ${nom} »` }, meta);
    const etiq = await lireEtiquettes();
    if (etiq[url]) {
      etiq[nouvelle] = etiq[url];
      delete etiq[url];
      await ecrireEtiquettes(etiq);
    }
    if (!memeFichier) await unlink(source);
    diffuserMedias(meta, `Photo renommée en « ${nom} »`);
    return { url: nouvelle, ancienne: url, ...r };
  });
}

// Les projets et modèles qui utilisent `url` prennent l'image `par` ; l'ancienne photo reste dans la médiathèque
export function remplacerMedia(url, par, meta = {}) {
  return surMedias(async () => {
    if (!/^\/(medias|images)\//.test(String(url ?? ""))) throw refus("Indiquez l'image à remplacer (/medias/… ou /images/…).");
    if (!/^\/(medias|images)\//.test(String(par ?? "")) || !(await mediatheque({})).some((m) => m.url === par)) throw refus(`Image « ${par ?? ""} » introuvable dans la médiathèque.`, 404);
    if (url === par) throw refus("Choisissez une autre image que celle à remplacer.");
    await refuserSiPhotoPubliee([url], meta);
    const r = await changerAdresse(url, par, { copies: false, discret: false, message: `Photo « ${basename(url)} » remplacée par « ${basename(par)} »` }, meta);
    diffuserMedias(meta, "Photo remplacée");
    return { url, par, ...r };
  });
}

async function versCorbeille(url, meta) {
  const source = cheminMedia(url);
  const id = `${Date.now().toString(36)}-${nouvelId()}`;
  const dossier = join(CORBEILLE_MEDIAS, id);
  await mkdir(dossier, { recursive: true });
  const etiq = await lireEtiquettes();
  await copyFile(source, join(dossier, basename(source)));
  await writeFile(join(dossier, "infos.json"), JSON.stringify({ url, supprime: new Date().toISOString(), par: meta.auteur ?? "inconnu", etiquettes: etiq[url] ?? [] }, null, 2) + "\n");
  await unlink(source);
  if (etiq[url]) {
    delete etiq[url];
    await ecrireEtiquettes(etiq);
  }
  return id;
}

// Copies identiques : `url` est gardée, les autres lui cèdent leur place partout puis vont à la corbeille
export function fusionnerDoublons(url, meta = {}) {
  return surMedias(async () => {
    cheminMedia(url);
    const copies = (await copiesIdentiques()).get(url) ?? [];
    if (!copies.length) throw refus("Cette photo n'a pas de copie identique.");
    await refuserSiPhotoPubliee(copies, meta);
    const projets = new Map(), modeles = new Set();
    for (const c of copies) {
      const r = await changerAdresse(c, url, { message: `Doublon de « ${basename(url)} » fusionné` }, meta);
      r.projets.forEach((p) => projets.set(p.projet, p));
      r.modeles.forEach((m) => modeles.add(m));
      const etiq = await lireEtiquettes();
      if (etiq[c]) {
        etiq[url] = [...new Set([...(etiq[url] ?? []), ...etiq[c]])].slice(0, 20);
        await ecrireEtiquettes(etiq);
      }
      await versCorbeille(c, meta);
      renommages.set(c, url);
    }
    renommages.delete(url);
    diffuserMedias(meta, "Doublons fusionnés");
    return { url, fusionnees: copies, projets: [...projets.values()], modeles: [...modeles] };
  });
}

// Une photo utilisée n'est supprimée qu'avec forcer : ses projets la signalent alors comme introuvable
export function supprimerMedia(url, { forcer = false } = {}, meta = {}) {
  return surMedias(async () => {
    cheminMedia(url);
    const m = (await mediatheque({ filtre: "medias" })).find((x) => x.url === url);
    const usages = m?.usages ?? [], modeles = m?.modeles ?? [];
    if ((usages.length || modeles.length) && !forcer) throw refus(`Photo utilisée par ${[...usages.map((u) => `« ${u.titre} »`), ...modeles.map((x) => `${x.type} « ${x.nom} »`)].join(", ")}. Remplacez-la d'abord, ou confirmez la suppression (forcer).`, 409);
    await refuserSiPhotoPubliee([url], meta); // même avec forcer
    const id = await versCorbeille(url, meta);
    diffuserMedias(meta, "Photo mise à la corbeille");
    return { ok: true, id, url, usages, modeles, jours: 30 };
  });
}

const CORBEILLE_MEDIAS = join(DOSSIERS.corbeille, "medias");
const ID_CORBEILLE = /^[a-z0-9]+-[a-z0-9-]+$/i;
async function lireMediaSupprime(id) {
  if (!ID_CORBEILLE.test(String(id ?? ""))) throw refus("Identifiant invalide.");
  try { return { id, ...JSON.parse(await readFile(join(CORBEILLE_MEDIAS, id, "infos.json"), "utf8")) }; }
  catch { throw refus("Cette photo n'est pas dans la corbeille.", 404); }
}
export async function corbeilleMedias() {
  const out = [];
  for (const id of await readdir(CORBEILLE_MEDIAS).catch(() => [])) {
    const x = await lireMediaSupprime(id).catch(() => null);
    if (!x) continue;
    const joursRestants = meta30(x.supprime);
    if (joursRestants <= 0) await effacerMedia(id, { silencieux: true });
    else out.push({ ...x, nom: basename(x.url), apercu: `/api/medias/corbeille/${id}`, joursRestants });
  }
  return out.sort((a, b) => b.supprime.localeCompare(a.supprime));
}
// Le nom d'une photo supprimée reste réservé : restaurée, elle retrouve sa place dans les projets
const nomsCorbeille = async () => (await corbeilleMedias()).map((x) => x.nom.replace(/\.[^.]+$/, "").toLowerCase());

export function restaurerMedia(id, meta = {}) {
  return surMedias(async () => {
    const x = await lireMediaSupprime(id);
    let url = x.url;
    if (existsSync(cheminBrut(url))) url = `/medias/${await nomLibre(basename(url).replace(/\.[^.]+$/, ""), extname(url))}`;
    await mkdir(dirname(cheminBrut(url)), { recursive: true });
    await copyFile(join(CORBEILLE_MEDIAS, id, basename(x.url)), cheminBrut(url));
    renommages.delete(url);
    if (x.etiquettes?.length) await ecrireEtiquettes({ ...(await lireEtiquettes()), [url]: x.etiquettes });
    await rm(join(CORBEILLE_MEDIAS, id), { recursive: true, force: true });
    diffuserMedias(meta, "Photo restaurée");
    return { ok: true, url, nom: basename(url) };
  });
}
export async function effacerMedia(id, { silencieux = false } = {}) {
  await lireMediaSupprime(id);
  await rm(join(CORBEILLE_MEDIAS, id), { recursive: true, force: true });
  if (!silencieux) diffuser({ type: "corbeille" });
  return { ok: true };
}
// Photo réduite en PNG : pour qu'une IA voie ce qu'elle nomme
export async function apercuMedia(url, largeur = 640) {
  const t = await definition(url);
  if (!t) throw refus(`Image « ${url ?? ""} » introuvable, ou vectorielle.`, 404);
  const l = Math.min(1200, Math.max(200, Number(largeur) || 640), t.l);
  return avecProfil(async (tmp) => {
    const png = join(tmp, "media.png");
    await capturer(`http://127.0.0.1:${portActif}/rendu.html?media=${encodeURIComponent(url)}`, l, Math.round((l * t.h) / t.l), png);
    return readFile(png);
  });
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
// reseau : les diapos adaptées à ce réseau (PUB-07)
export async function apercu(slug, quoi = "planche", echelle = 1, reseau = "") {
  echelle = Math.min(1, Math.max(0.25, Number(echelle) || 1));
  if (reseau) verifierReseau(reseau);
  const p = reseau ? visuels(await charger(slug), reseau).projet : await charger(slug);
  const plus = reseau ? `&reseau=${reseau}` : "";
  const f = FORMATS[p.format ?? "portrait"];
  return avecProfil(async (tmp) => {
    const png = join(tmp, "apercu.png");
    if (quoi === "planche") {
      const t = taillePlanche(p);
      await capturer(`http://127.0.0.1:${portActif}/rendu.html?projet=${slug}&planche=${t.larg}${plus}`, t.l, t.h, png, echelle);
    } else {
      const i = Number(quoi) - 1;
      if (!(i >= 0 && i < p.diapos.length)) throw Object.assign(new Error(`Diapo ${quoi} introuvable (le projet en a ${p.diapos.length}).`), { code: 404 });
      await capturer(`http://127.0.0.1:${portActif}/rendu.html?projet=${slug}&diapo=${i}${plus}`, f.l, f.h, png, echelle);
    }
    return readFile(png);
  });
}

// Mesures sur le rendu réel (même rendu que l'export) : débordement, ajustement possible,
// contraste, petit texte, résolution des photos
const mesurerProjet = (slug) => mesurerPage(`http://127.0.0.1:${portActif}/rendu.html?projet=${slug}&mesure=1`);
async function mesurerPage(adresse) {
  const dom = await avecProfil((tmp) => lancer(chrome(), [...argsChrome(tmp, 1200, 1000), "--dump-dom", adresse]));
  try { return JSON.parse(dom.match(/<pre id="mesure">([\s\S]*?)<\/pre>/)[1].replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&")); } catch { return { deborde: [] }; }
}

// Vérifie la charte sur le projet
export async function verifierProjet(slug) {
  const p = await charger(slug);
  const m = await mesurerProjet(slug);
  return verifier(p, new Set(m.deborde ?? []), { autres: await listeProjets(), mesures: m, absentes: imagesAbsentes(p) });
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
export const exporter = (slug, options) => sousVerrou(`export:${slug}`, () => exporterPng(slug, options));
async function exporterPng(slug, { port = portActif, log = () => {} } = {}) {
  const debut = new Date();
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
    // Les JPG et le ZIP d'un export précédent ne correspondent plus aux nouveaux PNG
    if ((n && Number(n) > projet.diapos.length) || /^\d+\.jpg$|\.zip$/.test(nom)) await unlink(join(sortie, nom));
  }
  // Datée du début du rendu : une modification faite pendant l'export le rend périmé (exportAJour)
  await writeFile(join(sortie, "legende.md"), legendeMarkdown(projet));
  await utimes(join(sortie, "legende.md"), debut, debut);
  diffuser({ type: "export", slug, fichiers });
  return fichiers;
}

// ---------- Vidéos (PUB-04) ----------
// Un rendu prend à peu près la durée de la vidéo : il continue en arrière-plan, un seul à la fois.
// exports/<projet>/ : reel.mp4 et reel-couverture.jpg, ou video-<diapo>.mp4 ; videos.json les décrit.

let rendu = null; // { slug, type, style, total, fait, arret } ; le projet peut changer de nom pendant le rendu
const enRendu = (slug) => !!rendu && nomActuel(rendu.slug) === slug;
let dernierEchec = null; // { slug, erreur }
const ficheVideos = (slug) => join(DOSSIERS.exports, slug, "videos.json");
const numeroVideo = (nom) => Number(nom.match(/^video-(\d+)$/)?.[1] ?? 0);
export async function videosProjet(slug) {
  const p = await charger(slug);
  const fiches = await readFile(ficheVideos(slug), "utf8").then(JSON.parse).catch(() => ({}));
  const modifie = Date.parse(p.modifie ?? "") || 0;
  const videos = Object.entries(fiches)
    .filter(([nom]) => existsSync(join(DOSSIERS.exports, slug, `${nom}.mp4`)))
    .sort(([a], [b]) => numeroVideo(a) - numeroVideo(b))
    .map(([nom, v]) => ({ nom, fichier: `${slug}/${nom}.mp4`, ...(numeroVideo(nom) ? { diapo: numeroVideo(nom) } : { couverture: `${slug}/reel-couverture.jpg` }), ...v, perimee: Date.parse(v.rendu) < modifie }));
  return {
    projet: slug, dossier: join(DOSSIERS.exports, slug),
    enCours: enRendu(slug) ? { type: rendu.type, style: rendu.style, fait: rendu.fait, total: rendu.total } : null,
    ...(dernierEchec && nomActuel(dernierEchec.slug) === slug ? { erreur: dernierEchec.erreur } : {}),
    videos,
  };
}

// Rend la promesse de la fin du rendu (elle n'est pas attendue par l'API)
export async function creerVideos(slug, options = {}, meta = {}) {
  const p = await charger(slug);
  const plan = planVideo(p, options);
  if (rendu) throw refus(enRendu(slug) ? "Une vidéo de ce projet est déjà en cours de rendu." : "Une autre vidéo est en cours de rendu. Attendez qu'elle soit finie, ou annulez-la.", 409);
  const r = (rendu = { slug, type: plan.type, style: plan.style, fait: 0, total: plan.videos.reduce((a, v) => a + Math.round(v.duree * plan.ips), 0), arret: false });
  dernierEchec = null;
  const debut = new Date().toISOString();
  const auteur = meta.auteur ?? "inconnu";
  diffuser({ type: "video", slug, fait: 0, total: r.total, auteur });
  const choix = JSON.stringify({ type: plan.type, style: plan.style, durees: options.durees ?? {}, diapos: plan.videos.flatMap((v) => v.segments.map((s) => s.n)) });
  const fin = avecProfil(async (tmp) => {
    const origine = `http://127.0.0.1:${portActif}`;
    const chemin = (nom) => join(tmp, nom === "reel-couverture" ? "reel-couverture.jpg" : `${nom}.mp4`);
    const { deborde, fichiers } = await rendreVideos({
      exe: chrome(), profil: join(tmp, "profil"), origine, adresse: `${origine}/film.html?projet=${slug}&options=${encodeURIComponent(choix)}`, taille: plan, chemin,
      suivi: (fait) => { r.fait = fait; if (fait % 15 === 0) diffuser({ type: "video", slug: nomActuel(slug), fait, total: r.total }); },
      arret: () => r.arret,
    });
    // Les fichiers n'arrivent dans exports/ qu'une fois tous prêts, sous le nom actuel du projet
    await ecriture(async () => {
      const actuel = nomActuel(slug);
      if (groupeDe(actuel) === undefined) throw refus("Le projet a été supprimé pendant le rendu.", 404);
      const sortie = join(DOSSIERS.exports, actuel);
      mkdirSync(sortie, { recursive: true });
      const fiches = await readFile(ficheVideos(actuel), "utf8").then(JSON.parse).catch(() => ({}));
      if (plan.type === "diapos") for (const nom of Object.keys(fiches)) if (numeroVideo(nom)) (delete fiches[nom], await unlink(join(sortie, `${nom}.mp4`)).catch(() => {}));
      for (const f of fichiers) {
        await copyFile(chemin(f.nom), join(sortie, `${f.nom}.mp4`));
        fiches[f.nom] = { duree: f.duree, poids: f.poids, style: plan.style, rendu: debut, ...(deborde.length ? { deborde } : {}) };
      }
      if (plan.type === "reel") await copyFile(chemin("reel-couverture"), join(sortie, "reel-couverture.jpg"));
      await writeFile(ficheVideos(actuel), JSON.stringify(fiches, null, 2) + "\n");
    });
  }).then(
    () => { rendu = null; diffuser({ type: "video", slug: nomActuel(slug), fini: true, titre: p.titre, auteur }); },
    (e) => {
      rendu = null;
      if (!e.annulee) dernierEchec = { slug: r.slug, erreur: e.message };
      diffuser({ type: "video", slug: nomActuel(slug), fini: true, annulee: !!e.annulee, erreur: e.annulee ? "" : e.message, auteur });
      throw e;
    },
  );
  fin.catch(() => {});
  return { plan, fin };
}
export function annulerVideo(slug) {
  if (!enRendu(slug)) return false;
  return (rendu.arret = true);
}

// Le carrousel animé, dans l'ordre : la vidéo des diapos choisies, l'image des autres
async function medias(slug, format) {
  const video = async (nom, as = nom) => ({ nom: `${as}.mp4`, type: "video/mp4", donnees: await readFile(join(DOSSIERS.exports, slug, `${nom}.mp4`)).catch(() => { throw refus("Créez d'abord la vidéo de ce projet.", 409); }) });
  if (format === "reel") return [await video("reel"), { nom: "couverture.jpg", type: "image/jpeg", donnees: await readFile(join(DOSSIERS.exports, slug, "reel-couverture.jpg")) }];
  if (format !== "animees") return imagesExportees(slug, format);
  const { videos } = await videosProjet(slug);
  const animees = new Set(videos.map((v) => v.diapo).filter(Boolean));
  if (!animees.size) throw refus("Créez d'abord les vidéos de ce projet.", 409);
  return Promise.all((await imagesExportees(slug, "jpg")).map((im, i) => (animees.has(i + 1) ? video(`video-${i + 1}`, im.nom.replace(/\.jpg$/, "")) : im)));
}
const EN_VIDEO = new Set(["reel", "animees"]);

// ---------- JPG, ZIP et envoi vers le téléphone (PUB-02, PUB-03) ----------

const nombreExportees = (slug) => {
  let n = 0;
  while (existsSync(join(DOSSIERS.exports, slug, `${n + 1}.png`))) n++;
  return n;
};
// L'export correspond-il au projet actuel ? (legende.md est écrite en dernier)
async function exportAJour(slug) {
  const p = await charger(slug);
  const st = await stat(join(DOSSIERS.exports, slug, "legende.md")).catch(() => null);
  return !!st && nombreExportees(slug) === p.diapos.length && st.mtimeMs >= (Date.parse(p.modifie ?? "") || 0);
}

// Convertit les PNG exportés en JPG (qualité 95), une fois par export : exports/<projet>/1.jpg…
export function exporterJpg(slug, { port = portActif } = {}) {
  return sousVerrou(`export:${slug}`, async () => {
    const dossier = join(DOSSIERS.exports, slug);
    const n = nombreExportees(slug);
    if (!n) throw Object.assign(new Error("Exportez d'abord les images de ce projet."), { code: 409 });
    const fichiers = Array.from({ length: n }, (_, i) => `${slug}/${i + 1}.jpg`);
    if (fichiers.every((f) => existsSync(join(DOSSIERS.exports, f)))) return fichiers;
    const dom = await avecProfil((tmp) => lancer(chrome(), [...argsChrome(tmp, 800, 600), "--dump-dom", `http://127.0.0.1:${port}/conversion.html?projet=${slug}&n=${n}`]));
    const images = [...dom.matchAll(/<pre data-jpg="(\d+)">([^<]+)<\/pre>/g)];
    if (images.length !== n) throw new Error("La conversion en JPG a échoué.");
    for (const [, i, b64] of images) await writeFile(join(dossier, `${i}.jpg`), Buffer.from(b64, "base64"));
    return fichiers;
  });
}

const formatImage = (f) => EN_VIDEO.has(f) ? f : (String(f).toLowerCase().startsWith("jp") ? "jpg" : "png");
async function imagesExportees(slug, format) {
  const ext = formatImage(format);
  if (ext === "jpg") await exporterJpg(slug);
  const n = nombreExportees(slug);
  if (!n) throw Object.assign(new Error("Exportez d'abord les images de ce projet."), { code: 409 });
  return Promise.all(Array.from({ length: n }, async (_, i) => ({ nom: `${String(i + 1).padStart(String(n).length, "0")}.${ext}`, type: ext === "jpg" ? "image/jpeg" : "image/png", donnees: await readFile(join(DOSSIERS.exports, slug, `${i + 1}.${ext}`)) })));
}

// Archive des images exportées, avec la légende prête à coller
export async function archiveExport(slug, format = "png") {
  const p = await charger(slug);
  const t = textesPublication(p);
  if (format === "animees" && !(await exportAJour(slug))) await exporter(slug);
  const images = await medias(slug, format);
  return zip([
    ...images,
    { nom: "legende.txt", donnees: t.legende },
    ...(t.alts.some(Boolean) ? [{ nom: "textes-alternatifs.txt", donnees: t.alts.map((a, i) => `Image ${i + 1} : ${a || "(vide)"}`).join("\n") }] : []),
    ...(t.sondages ? [{ nom: "stickers-sondage.txt", donnees: t.sondages }] : []),
  ]);
}
// La même archive, écrite à côté des images (ligne de commande, IA)
export async function ecrireArchive(slug, format = "png") {
  const chemin = join(DOSSIERS.exports, slug, `${slug}-${formatImage(format)}.zip`);
  await writeFile(chemin, await archiveExport(slug, format));
  return chemin;
}

// Ouvre le partage sur le réseau local ; exporte d'abord si le projet a changé depuis le dernier export
export async function partagerTelephone(slug, { format = "jpg" } = {}, meta = {}) {
  if (format !== "reel" && !(await exportAJour(slug))) await exporter(slug);
  await medias(slug, format);
  const p = await charger(slug);
  const r = await partager(
    slug,
    { titre: p.titre, ...textesPublication(p), video: EN_VIDEO.has(format), images: () => medias(slug, format), zip: () => archiveExport(slug, format) },
    { surVisite: (n) => diffuser({ type: "partage", slug, visites: n }), surFin: () => diffuser({ type: "partage", slug, fini: true }) },
  );
  diffuser({ type: "partage", slug, titre: p.titre, ouvert: true, auteur: meta.auteur ?? "inconnu" });
  return r;
}

// Textes à coller dans Instagram
function textesPublication(p) {
  const tags = (p.legende?.hashtags ?? []).map((t) => `#${t}`).join(" ");
  return {
    legende: [(p.legende?.texte ?? "").trim(), tags].filter(Boolean).join("\n\n"),
    alts: p.diapos.map((d) => d.alt ?? ""),
    sondages: p.diapos.map((d, i) => (d.modele === "sondage" ? `Image ${i + 1} : ${String(d.champs.options ?? "").split("\n").map((x) => x.trim()).filter(Boolean).join(" / ")}` : "")).filter(Boolean).join("\n"),
  };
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

// ---------- Sauvegardes (GES-09) ----------
// Pendant une sauvegarde ou un import, les écritures attendent : l'archive correspond à un seul
// moment. Toutes les modifications passent par l'API, c'est donc là qu'elles sont retenues.

let porte = null, ecritures = 0, remplacements = 0;
export async function exclusif(fn) {
  while (porte) await porte;
  let ouvrir;
  porte = new Promise((r) => (ouvrir = r));
  try {
    while (ecritures) await new Promise((r) => setTimeout(r, 20));
    return await fn();
  } finally {
    porte = null;
    ouvrir();
  }
}
async function ecriture(fn) {
  const avant = remplacements;
  while (porte) await porte;
  if (avant !== remplacements) throw refus("Les données du studio viennent d'être remplacées : ce changement n'a pas été appliqué.", 409);
  ecritures++;
  try { return await fn(); } finally { ecritures--; }
}

// Tous les fichiers ont changé : rien de ce qui est en mémoire n'est encore vrai
async function oublierTout() {
  remplacements++;
  for (const slug of emplacements.keys()) arreterPartage(slug);
  for (const m of [renommages, cacheDimensions, cacheEmpreintes, derniersEcrits]) m.clear();
  for (const n of nomsPrevus.values()) clearTimeout(n.minuterie);
  nomsPrevus.clear();
  anciens = null;
  for (const [slug, groupe] of indexer()) derniersEcrits.set(slug, await readFile(fichierProjet(slug, groupe), "utf8").catch(() => ""));
}

export const sauvegardes = creerSauvegardes({
  DOSSIERS, SLUG, ID_VERSION, IMAGES, RESERVES, COLLECTIONS, REGLAGES,
  refus, exclusif, diffuser, ecrire, indexer, groupeDe, fichierProjet, refuserSiPublie, protege, slugsCorbeille, nomsCorbeille, nomActuel,
  parPoids, empreinte, cheminBrut, imageExiste, lireEtiquettes, ecrireEtiquettes, lireCollection, modifierCollection, oublierTout,
  oublierRenommage: (url) => renommages.delete(url),
});

// ---------- Statistiques Instagram (PUB-06) ----------

async function textesProjets() {
  const liste = [];
  for (const [slug, groupe] of [...indexer()]) {
    try {
      const p = JSON.parse(await readFile(fichierProjet(slug, groupe), "utf8"));
      // Au-delà du rapprochement, ces champs décrivent la publication dans les fichiers de relevé
      liste.push({
        slug, titre: p.titre ?? slug, legende: p.legende?.texte ?? "", date: p.date ?? "", statut: p.statut ?? "brouillon",
        groupe, serie: p.serie ?? null, format: p.format ?? "portrait", decor: p.decor ?? "", modeles: (p.diapos ?? []).map((d) => d.modele), hashtags: p.legende?.hashtags ?? [],
      });
    } catch {}
  }
  return liste;
}
export const statistiques = creerStatistiques({
  DOSSIERS, refus, diffuser, ecriture, lireCollection, modifierCollection, listeProjets, textesProjets,
  existe: (slug) => SLUG.test(slug) && groupeDe(slug) !== undefined,
});

// ---------- Bilan mensuel (PUB-08) ----------
// Les chiffres sont recalculés à chaque lecture ; seul le mot du mois est enregistré.

export async function bilan(mois) {
  if (!estMois(mois)) throw refus("Mois au format AAAA-MM.");
  if (mois > aujourdhui().slice(0, 7)) throw refus("Ce mois n'a pas encore commencé.");
  const [stats, projets, themes, notes, r] = await Promise.all([statistiques.pourBilan(), listeProjets(), lireCollection("themes"), lireCollection("bilans"), reglages()]);
  return calculerBilan({ mois, stats, projets, themes, rythme: r.rythme, note: notes.find((x) => x.id === mois), auj: aujourdhui() });
}
export async function listeBilans() {
  const [stats, projets, notes] = await Promise.all([statistiques.lire(), listeProjets(), lireCollection("bilans")]);
  return moisDisponibles(stats, projets, aujourdhui()).map((m) => ({ mois: m, nom: nomMois(m), texte: !!notes.find((x) => x.id === m)?.texte }));
}
// action : ecrire (texte) | demander (consigne) | traiter. Le mot écrit par la personne n'est remplacé que si elle l'a demandé
export async function noterBilan(mois, { action = "ecrire", texte = "", consigne = "" } = {}, meta = {}) {
  await bilan(mois); // vérifie le mois
  const auteur = meta.auteur ?? "inconnu";
  await modifierCollection("bilans", (l) => {
    const i = l.findIndex((x) => x.id === mois);
    const n = i < 0 ? { id: mois, texte: "" } : l[i];
    if (action === "ecrire") {
      if (auteur !== "humain" && n.texte && n.auteur === "humain" && !n.demande) throw refus("La personne a écrit ce texte elle-même : proposez le vôtre avec envoyer_message.", 409);
      const t = String(texte ?? "").trim();
      if (t.length > TEXTE_MAX) throw refus(`Texte trop long : ${TEXTE_MAX} signes au plus.`);
      Object.assign(n, { texte: t, auteur, modifie: new Date().toISOString() });
      if (auteur !== "humain") delete n.demande;
    } else if (action === "demander") n.demande = { ...nouvelleDemande(), consigne: String(consigne ?? "").slice(0, 600) };
    else if (action === "traiter") delete n.demande;
    else throw refus(`Action « ${action} » inconnue.`);
    const utile = n.texte || n.demande;
    if (i >= 0) utile ? (l[i] = n) : l.splice(i, 1);
    else if (utile) l.push(n);
  }, { ...meta, message: action === "ecrire" && auteur !== "humain" ? `a rédigé le mot du bilan de ${nomMois(mois).toLowerCase()}` : "" });
  return bilan(mois);
}
// PDF (A4) et image du bilan, dans exports/_bilans
const pageBilan = (mois, fn) => avecProfil(async (tmp) => {
  const nav = await ouvrirNavigateur(chrome(), join(tmp, "profil"));
  try {
    const p = await nav.page(`http://127.0.0.1:${portActif}/bilan.html?mois=${mois}`, { l: 794, h: 1123 });
    await p.attendrePret();
    return await fn(p);
  } finally { await nav.fermer(); }
});
const imageBilan = async (p, echelle) => {
  const height = await p.evaluer("Math.ceil(document.body.getBoundingClientRect().height)");
  return Buffer.from(await p.photo({ format: "png", quality: undefined, captureBeyondViewport: true, clip: { x: 0, y: 0, width: 794, height, scale: echelle } }), "base64");
};
export const apercuBilan = async (mois) => (await bilan(mois), pageBilan(mois, (p) => imageBilan(p, 1)));
export const exporterBilan = (mois) => sousVerrou("export:_bilans", async () => {
  await bilan(mois);
  const dossier = join(DOSSIERS.exports, "_bilans");
  mkdirSync(dossier, { recursive: true });
  await pageBilan(mois, async (p) => {
    await writeFile(join(dossier, `bilan-${mois}.png`), await imageBilan(p, 2));
    await writeFile(join(dossier, `bilan-${mois}.pdf`), Buffer.from((await p.cdp("Page.printToPDF", { printBackground: true, preferCSSPageSize: true })).data, "base64"));
  });
  return { dossier, pdf: `_bilans/bilan-${mois}.pdf`, image: `_bilans/bilan-${mois}.png` };
});

// Description des modèles pour une IA (champs, types, options, valeurs par défaut)
export function catalogue() {
  return {
    formats: FORMATS,
    fonds: FONDS,
    decors: CONTENU_DECORS,
    icones: Object.keys(ICONES),
    champsCommuns: CHAMPS_DECOR.map(({ decor, facultatif, options, ...c }) => ({ ...c, ...(options ? { options: Object.keys(options) } : {}) })), // image de décor, sur toutes les diapos
    modeles: Object.fromEntries(
      Object.entries(MODELES).map(([k, m]) => [k, { nom: m.nom, groupe: m.groupe, description: m.description, champs: m.champs.filter((c) => !c.decor && !c.interne).map(({ id, label, type, options, defaut, aide, min, max }) => ({ id, label, type, ...(options ? { options: Object.keys(options) } : {}), defaut, ...(aide ? { aide } : {}), ...(min != null ? { min, max } : {}) })) }]),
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

const imagePng = (res, png) => {
  res.writeHead(200, { "content-type": "image/png", "cache-control": "no-store" });
  res.end(png);
};

// Les vidéos se lisent par morceaux : on peut y avancer, et Safari l'exige
async function servirVideo(req, res, chemin) {
  const st = await stat(chemin).catch(() => null);
  if (!st) return res.writeHead(404).end("Introuvable");
  const { debut, fin, entetes, code } = plageVideo(req.headers.range, st.size);
  res.writeHead(code, { "content-type": "video/mp4", "cache-control": "no-cache", ...entetes });
  if (code === 416) return res.end();
  createReadStream(chemin, { start: debut, end: fin }).on("error", () => res.destroy()).pipe(res);
}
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
  let [, , route, param, sous] = url.pathname.split("/");
  if (route === "projets" || route === "exporter") param = nomActuel(param); // une page ou une IA peut encore employer l'ancien nom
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
    diffuser({ type: "message", auteur: String(e.auteur ?? "IA"), texte: String(e.texte ?? "").slice(0, 400), projet: nomActuel(e.projet) ?? null, diapo: e.diapo ?? null });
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
        refuserSiPublie([ancien], { auteur: String(req.headers["x-auteur"] ?? "inconnu") });
        p.version = (ancien?.version ?? 0) + 1;
        if (ancien?.anciensNoms) p.anciensNoms = ancien.anciensNoms;
        return ecrire(param, p, { auteur: String(req.headers["x-auteur"] ?? "inconnu"), source: req.headers["x-source"] ?? null, message: "Projet remplacé.", groupe: decodeURIComponent(req.headers["x-groupe"] ?? ""), avant: ancien });
      });
      return json(res, 200, { ok: true, version: r.version });
    }
    // Vers la corbeille ; les images déjà exportées restent en place
    if (!sous && m === "DELETE") return json(res, 200, await supprimerProjet(param, { auteur: String(req.headers["x-auteur"] ?? "inconnu") }));
    if (sous === "dupliquer" && m === "POST") {
      const c = await corpsJson(req);
      return json(res, 201, await dupliquerProjet(param, { auteur: c.auteur ?? "inconnu", source: c.source ?? null }));
    }
    if (sous === "archiver" && m === "POST") {
      const c = await corpsJson(req);
      return json(res, 200, await archiverProjet(param, c.archive ?? true, { auteur: c.auteur ?? "inconnu", source: c.source ?? null }));
    }
    if (sous === "inserer-modele" && m === "POST") {
      const c = await corpsJson(req);
      return json(res, 200, await insererModele(param, c, { auteur: c.auteur ?? "inconnu", source: c.source ?? null }));
    }
    if (sous === "telephone") {
      if (m === "GET") return json(res, 200, (await partageDe(param)) ?? { projet: param, url: null });
      if (m === "POST") {
        const c = await corpsJson(req);
        return json(res, 200, await partagerTelephone(param, c, { auteur: c.auteur ?? "inconnu" }));
      }
      if (m === "DELETE") return json(res, 200, { ok: arreterPartage(param) });
    }
    if (sous === "video" && url.pathname.split("/")[5] === "apercu" && m === "GET") {
      let o;
      try { o = JSON.parse(url.searchParams.get("options") ?? "{}"); } catch { return json(res, 400, { erreur: "« options » doit être du JSON." }); }
      planVideo(await charger(param), o);
      const origine = `http://127.0.0.1:${portActif}`;
      return imagePng(res, await avecProfil((tmp) => apercuVideo({ exe: chrome(), profil: join(tmp, "profil"), adresse: `${origine}/film.html?projet=${param}&options=${encodeURIComponent(JSON.stringify(o))}` })));
    }
    if (sous === "video") {
      if (m === "GET") return json(res, 200, await videosProjet(param));
      if (m === "DELETE") return json(res, 200, { ok: annulerVideo(param) });
      if (m === "POST") {
        const c = await corpsJson(req);
        const { plan } = await creerVideos(param, c, { auteur: c.auteur ?? "inconnu" });
        return json(res, 202, { ...(await videosProjet(param)), plan });
      }
    }
    if (sous === "operations" && m === "POST") {
      const { ops, auteur = "inconnu", message = "", source = null } = await corpsJson(req);
      if (!Array.isArray(ops)) return json(res, 400, { erreur: "« ops » doit être une liste d'opérations." });
      return json(res, 200, await modifierProjet(param, ops, { auteur, message, source }));
    }
    if (sous === "apercu" && m === "GET") {
      const png = await apercu(param, url.searchParams.get("diapo") ?? "planche", url.searchParams.get("echelle") ?? 1, url.searchParams.get("reseau") ?? "");
      res.writeHead(200, { "content-type": "image/png", "cache-control": "no-store" });
      return res.end(png);
    }
    if (sous === "verifier" && m === "GET") return json(res, 200, await verifierProjet(param));
    if (sous === "prompt-image") {
      if (m === "GET") return json(res, 200, await contexteImage(param, url.searchParams.get("diapo")));
      if (m === "POST") {
        const c = await corpsJson(req);
        return json(res, 200, await proposerPrompt(param, c, { auteur: c.auteur ?? "inconnu", source: c.source ?? null, message: c.message }));
      }
    }
    if (sous === "decor-image" && m === "POST") {
      const c = await corpsJson(req);
      return json(res, 200, await poserDecor(param, c, { auteur: c.auteur ?? "inconnu", source: c.source ?? null }));
    }
    if (sous === "reperes") {
      if (m === "GET" && url.searchParams.has("grille")) {
        const png = await grillePhoto(param, url.searchParams.get("diapo"));
        res.writeHead(200, { "content-type": "image/png", "cache-control": "no-store" });
        return res.end(png);
      }
      if (m === "GET") return json(res, 200, await lireReperes(param, url.searchParams.get("diapo")));
      if (m === "POST") {
        const c = await corpsJson(req);
        return json(res, 200, await modifierReperes(param, c, { auteur: c.auteur ?? "inconnu", source: c.source ?? null }));
      }
    }
    if (sous === "images-absentes" && m === "GET") return json(res, 200, imagesAbsentes(await charger(param)));
    if (sous === "lecture" && m === "GET") return json(res, 200, await lectureProjet(param));
    if (sous === "mots-cles") {
      if (m === "GET") return json(res, 200, await motsClesProjet(param));
      if (m === "PUT") {
        const c = await corpsJson(req);
        if (!Array.isArray(c.motsCles)) return json(res, 400, { erreur: "« motsCles » doit être une liste (vide = automatiques)." });
        return json(res, 200, await definirMotsCles(param, c.motsCles, { auteur: c.auteur ?? "inconnu", source: c.source ?? null }));
      }
    }
    if (sous === "lexique") {
      if (m === "GET") return json(res, 200, await lexiqueProjet(param));
      if (m === "POST") {
        const c = await corpsJson(req);
        return json(res, 200, await corrigerLexique(param, c, { auteur: c.auteur ?? "inconnu", source: c.source ?? null }));
      }
    }
    if (sous === "adaptations") {
      const [reseau, action] = url.pathname.split("/").slice(5);
      if (!reseau && m === "GET") return json(res, 200, await listeAdaptations(param));
      if (reseau && !action && m === "GET") return json(res, 200, await lireAdaptation(param, reseau));
      if (reseau && action === "exporter" && m === "POST") return json(res, 200, await exporterAdaptation(param, reseau));
      if (reseau && !action && m === "POST") {
        const c = await corpsJson(req);
        return json(res, 200, await modifierAdaptation(param, reseau, c, { auteur: c.auteur ?? "inconnu", source: c.source ?? null, message: c.message }));
      }
    }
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

  if (route === "corbeille") {
    if (!param && m === "GET") return json(res, 200, await corbeille());
    if (!param && m === "DELETE") return json(res, 200, await viderCorbeille());
    if (param && sous === "restaurer" && m === "POST") {
      const c = await corpsJson(req);
      return json(res, 200, await restaurerCorbeille(param, { auteur: c.auteur ?? "inconnu" }));
    }
    if (param && !sous && m === "DELETE") return json(res, 200, await effacerDefinitivement(param));
  }
  if (route === "profil" && m === "GET") return json(res, 200, grilleProfil(await listeProjets()));
  if (route === "mosaiques") {
    if (!param && m === "GET") return json(res, 200, await mosaiques());
    if (!param && m === "POST") {
      const c = await corpsJson(req);
      return json(res, 201, await creerMosaique(c, { auteur: c.auteur ?? "inconnu", source: c.source ?? null }));
    }
    if (param === "accorder" && m === "POST") {
      const c = await corpsJson(req);
      return json(res, 200, await accorderMosaique(nomActuel(c.projet), { auteur: c.auteur ?? "inconnu" }));
    }
    if (param && !sous && m === "GET") return json(res, 200, await mosaique(param));
    if (param && sous === "apercu" && m === "GET") return imagePng(res, await apercuMosaique(param));
  }
  if (route === "comparaisons") {
    if (!param && m === "GET") return json(res, 200, await lireCollection("comparaisons"));
    if (param && !sous && m === "GET") return json(res, 200, await lireComparaison(param));
    if (param && sous === "apercu" && m === "GET") return imagePng(res, await apercuProposition(param, url.searchParams.get("proposition")));
    if (param && !sous && m === "DELETE") return json(res, 200, await abandonnerComparaison(param, { auteur: String(req.headers["x-auteur"] ?? "inconnu") }));
    if (m === "POST") {
      const c = await corpsJson(req);
      const meta = { auteur: c.auteur ?? "inconnu", source: c.source ?? null };
      if (!param) return json(res, 201, await creerComparaison(c, meta));
      if (sous === "proposer") return json(res, 200, await proposerEbauches(param, c, meta));
      if (sous === "ecarter") return json(res, 200, await ecarterProposition(param, c.proposition, meta));
      if (sous === "autres") return json(res, 200, await autresPropositions(param, c, meta));
      if (sous === "traiter") return json(res, 200, await cloreDemandeComparaison(param, meta));
      if (sous === "retenir") return json(res, 201, await retenirPropositions(param, c, meta));
    }
  }
  if (route === "bilan") {
    if (!param && m === "GET") return json(res, 200, await listeBilans());
    if (param && !sous && m === "GET") return json(res, 200, await bilan(param));
    if (param && sous === "apercu" && m === "GET") return imagePng(res, await apercuBilan(param));
    if (param && sous === "exporter" && m === "POST") return json(res, 200, await exporterBilan(param));
    if (param && !sous && m === "POST") {
      const c = await corpsJson(req);
      return json(res, 200, await noterBilan(param, c, { auteur: c.auteur ?? "inconnu" }));
    }
  }
  if (route === "projet-modele" && m === "POST") {
    const c = await corpsJson(req);
    return json(res, 201, await projetDuModele(c, { auteur: c.auteur ?? "inconnu", source: c.source ?? null }));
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
    return json(res, 200, await deplacerProjets(Array.isArray(c.projets) ? c.projets.map(nomActuel) : c.projets, c.groupe ?? "", { auteur: c.auteur ?? "inconnu" }));
  }
  if (route === "calendrier" && m === "GET") return json(res, 200, await calendrier(Object.fromEntries(url.searchParams)));
  if (route === "dates-cles" && m === "GET") return json(res, 200, await calendrierDates(Object.fromEntries(url.searchParams)));
  if (route === "sujets" && m === "GET") return json(res, 200, await sujets(Object.fromEntries(url.searchParams)));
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
    if (nom.startsWith("stats-")) return json(res, 400, { erreur: "Les statistiques viennent d'Instagram : voir /api/statistiques." });
    if (nom === "comparaisons") return json(res, 400, { erreur: "Les comparaisons se modifient avec /api/comparaisons." });
    if (nom === "bilans") return json(res, 400, { erreur: "Le mot d'un bilan se modifie avec /api/bilan/<mois>." });
    if (nom === "adaptations") return json(res, 400, { erreur: "Les adaptations se modifient avec /api/projets/<projet>/adaptations/<réseau>." });
    if (!sous && m === "POST") {
      const c = await corpsJson(req);
      meta.auteur = c.auteur ?? meta.auteur;
      delete c.auteur;
      if (c.depuis) c.depuis = nomActuel(c.depuis);
      return json(res, 201, nom === "series" ? await creerSerie(c, meta) : nom === "modeles" && c.depuis ? await enregistrerModele(c, meta) : await ajouterElement(nom, nom === "idees" ? { ...c, par: meta.auteur } : c, meta));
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

  if (route === "exporter" && param && !sous && m === "POST") {
    if (!SLUG.test(param)) return json(res, 400, { erreur: "Nom de projet invalide." });
    // Corps facultatif : { format: "jpg", zip: true } ajoute les JPG et l'archive à côté des PNG
    const c = await corpsJson(req);
    const fichiers = await exporter(param);
    const jpg = formatImage(c.format) === "jpg" ? await exporterJpg(param) : null;
    return json(res, 200, { dossier: join(DOSSIERS.exports, param), fichiers: jpg ?? fichiers, ...(c.zip ? { zip: await ecrireArchive(param, c.format) } : {}) });
  }
  if (route === "exporter" && param && sous === "jpg" && m === "POST") {
    if (!SLUG.test(param)) return json(res, 400, { erreur: "Nom de projet invalide." });
    return json(res, 200, { fichiers: await exporterJpg(param) });
  }
  if (route === "exporter" && param && sous === "zip" && m === "GET") {
    if (!SLUG.test(param)) return json(res, 400, { erreur: "Nom de projet invalide." });
    const f = url.searchParams.get("format") ?? "png";
    const archive = await archiveExport(param, f);
    res.writeHead(200, { "content-type": "application/zip", "content-length": archive.length, "cache-control": "no-store", "content-disposition": `attachment; filename="${param}-${formatImage(f)}.zip"` });
    return res.end(archive);
  }

  if (route === "images" && m === "GET") return json(res, 200, await images());

  if (route === "statistiques") {
    if (!param && m === "GET") return json(res, 200, await statistiques.lire());
    if (param === "releve" && m === "GET") return json(res, 200, await statistiques.lireReleve(url.searchParams.get("nom")));
    if (param === "vignette" && m === "GET") {
      const f = statistiques.vignette(url.searchParams.get("id"));
      return f ? servirFichier(res, f) : res.writeHead(404).end();
    }
    const c = m === "GET" ? {} : await corpsJson(req);
    const meta = { auteur: c.auteur ?? decodeURIComponent(String(req.headers["x-auteur"] ?? "inconnu")) };
    if (param === "connexion" && m === "POST") return json(res, 200, await statistiques.connecter(c.jeton, meta));
    if (param === "connexion" && m === "DELETE") return json(res, 200, await statistiques.deconnecter(meta));
    if (param === "actualiser" && m === "POST") return json(res, 200, await statistiques.actualiser(meta));
    if (param === "lien" && m === "PUT") return json(res, 200, await statistiques.lier(c.publication, nomActuel(c.projet) ?? null, meta));
  }

  if (route === "sauvegardes") {
    const recue = param === "analyser" && /zip|octet-stream/.test(req.headers["content-type"] ?? ""); // l'archive elle-même, sinon son nom en JSON
    const c = m === "POST" && !recue ? await corpsJson(req) : {};
    const meta = { auteur: c.auteur ?? decodeURIComponent(String(req.headers["x-auteur"] ?? "inconnu")) };
    if (!param && m === "GET") return json(res, 200, await sauvegardes.lister());
    if (!param && m === "POST") return json(res, 201, await sauvegardes.creer({ exports: c.exports === true }, meta));
    if (param === "analyser" && m === "POST") return json(res, 200, await sauvegardes.analyser(recue ? await sauvegardes.recevoir(req) : c.archive, meta));
    if (param === "importer" && m === "POST") return json(res, 200, await sauvegardes.importer(c, meta));
    if (param === "annuler" && m === "POST") return json(res, 200, await sauvegardes.oublier(c.archive));
    if (param && m === "DELETE") return json(res, 200, await sauvegardes.supprimer(param, meta));
    if (param && m === "GET") {
      const { flux, taille } = await sauvegardes.telecharger(param);
      res.writeHead(200, { "content-type": "application/zip", "content-length": taille, "cache-control": "no-store", "content-disposition": `attachment; filename="${param}"` });
      return flux.on("error", () => res.destroy()).pipe(res);
    }
  }

  if (route === "medias" && !param && m === "GET") return json(res, 200, await mediatheque(Object.fromEntries(url.searchParams)));
  if (route === "medias" && param === "etiquettes" && m === "PUT") {
    const c = await corpsJson(req);
    return json(res, 200, await etiqueterMedia(c.url, c.etiquettes, { auteur: c.auteur ?? "inconnu" }));
  }
  if (route === "medias" && param === "apercu" && m === "GET") {
    const png = await apercuMedia(url.searchParams.get("url"), url.searchParams.get("largeur"));
    res.writeHead(200, { "content-type": "image/png", "cache-control": "no-store" });
    return res.end(png);
  }
  if (route === "medias" && param === "corbeille") {
    if (!sous && m === "GET") return json(res, 200, await corbeilleMedias());
    if (sous && m === "GET") {
      const x = await lireMediaSupprime(sous);
      return servirFichier(res, join(CORBEILLE_MEDIAS, x.id, basename(x.url)));
    }
    if (sous && m === "DELETE") return json(res, 200, await effacerMedia(sous));
  }
  if (route === "medias" && param && m === "POST") {
    const c = await corpsJson(req);
    const meta = { auteur: c.auteur ?? "inconnu" };
    if (param === "renommer") return json(res, 200, await renommerMedia(c.url, c.nom, meta));
    if (param === "remplacer") return json(res, 200, await remplacerMedia(c.url, c.par, meta));
    if (param === "fusionner") return json(res, 200, await fusionnerDoublons(c.url, meta));
    if (param === "supprimer") return json(res, 200, await supprimerMedia(c.url, { forcer: c.forcer === true }, meta));
    if (param === "restaurer") return json(res, 200, await restaurerMedia(c.id, meta));
  }
  if (route === "medias" && !param && m === "POST") {
    // Le nom est encodé (accents) ; x-projet : projet depuis lequel la photo est importée
    let nom = String(req.headers["x-nom"] ?? "image");
    try { nom = decodeURIComponent(nom); } catch {}
    return json(res, 200, await importerMedia(nom, await corpsRequete(req), { projet: nomActuel(String(req.headers["x-projet"] ?? "")) }, { auteur: String(req.headers["x-auteur"] ?? "inconnu") }));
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
    // Le studio ne répond qu'à cet ordinateur, y compris si un site détourne son nom de domaine vers 127.0.0.1
    if (!/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i.test(req.headers.host ?? "")) return res.writeHead(403, { "content-type": "text/plain; charset=utf-8" }).end("Le studio n'est accessible que depuis cet ordinateur.");
    try {
      if (url.pathname.startsWith("/api/")) {
        const route = url.pathname.split("/")[2];
        if (req.method === "GET" || ["evenements", "presence"].includes(route)) return await api(req, res, url);
        // Sauvegardes et statistiques se réservent elles-mêmes l'accès ; un autre site ouvert dans le navigateur ne peut pas les lancer
        if (route === "sauvegardes" || route === "statistiques") {
          if (req.headers.origin && !/^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i.test(req.headers.origin)) return json(res, 403, { erreur: "Demande refusée : elle ne vient pas du studio." });
          return await api(req, res, url);
        }
        return await ecriture(() => api(req, res, url));
      }
      if (url.pathname.startsWith("/images/")) {
        const rel = url.pathname.slice(8);
        const photo = dans(DOSSIERS.images, rel);
        const p = photo && existsSync(photo) ? photo : dans(DOSSIERS.imagesPubliques, rel);
        return p ? servirFichier(res, p) : res.writeHead(403).end();
      }
      if (url.pathname.startsWith("/medias/")) {
        const p = dans(DOSSIERS.medias, url.pathname.slice(8));
        // Photo renommée pendant qu'une page était ouverte
        const ancienne = p && !existsSync(p) ? decodeURIComponent(url.pathname) : null;
        if (ancienne && adresseActuelle(ancienne) !== ancienne) return res.writeHead(302, { location: encodeURI(adresseActuelle(ancienne)), "cache-control": "no-store" }).end();
        return p ? servirFichier(res, p) : res.writeHead(403).end();
      }
      if (url.pathname.startsWith("/exports/")) {
        const [projet, ...fichier] = url.pathname.slice(9).split("/");
        const p = dans(DOSSIERS.exports, [fichier.length ? nomActuel(projet) : projet, ...fichier].join("/"));
        if (p?.endsWith(".mp4")) return servirVideo(req, res, p);
        return p && /\.(png|jpg|pdf)$|newsletter\.zip$/.test(p) ? servirFichier(res, p) : res.writeHead(403).end();
      }
      const p = dans(DOSSIERS.public, url.pathname === "/" ? "index.html" : url.pathname.slice(1));
      return p ? servirFichier(res, p) : res.writeHead(403).end();
    } catch (e) {
      if (!res.headersSent) json(res, e.code >= 400 && e.code < 500 ? e.code : 500, { erreur: e.message });
    }
  });
  surveillerFichiers();
  corbeille().catch(() => {}); // efface les projets et photos supprimés depuis plus de 30 jours
  corbeilleMedias().catch(() => {});
  sauvegardes.menage().catch(() => {}); // restes d'un import interrompu
  return new Promise((ok, ko) => {
    serveur.once("error", ko);
    serveur.listen(port, "127.0.0.1", () => ok(serveur));
  });
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await demarrer();
  await rattraperNoms();
  console.log(`Studio Instagram HydroGrow : http://localhost:${PORT}`);
}
