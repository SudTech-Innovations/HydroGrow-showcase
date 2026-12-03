// Outil en ligne de commande pour une IA qui assiste dans le studio, quand les outils MCP
// ne sont pas chargés (même effet que mcp.mjs, via l'API HTTP). Utilisé par le skill /instagram-hg.
//
//   node instagram/studio/assistant.mjs demarrer            lance le studio si besoin et se connecte (pastille « Claude »)
//   node instagram/studio/assistant.mjs etat                ce que fait la personne + liste des projets
//   node instagram/studio/assistant.mjs catalogue           modèles, champs, opérations, charte
//   node instagram/studio/assistant.mjs lire <projet>
//   node instagram/studio/assistant.mjs ops <projet> <fichier.json>     { "message": "…", "ops": [ … ] }
//   node instagram/studio/assistant.mjs creer <fichier.json>            { "titre", "format", "plan" | "article" | "diapos", "message" }
//   node instagram/studio/assistant.mjs apercu <projet> [n|planche] [sortie.png] [echelle]
//   node instagram/studio/assistant.mjs verifier <projet>
//   node instagram/studio/assistant.mjs message <texte | @fichier.txt> [projet]
//   node instagram/studio/assistant.mjs signaler <activite> [projet] [diapo]
//   node instagram/studio/assistant.mjs demandes            demandes en attente (accroches, relecture) sur tous les projets
//   node instagram/studio/assistant.mjs prompt-image <projet> <diapo> [fichier.json]   sans fichier : contexte pour rédiger le prompt (CRE-07) ;
//                                                           avec { "texte", "position" } : l'enregistre dans l'onglet Images IA
//   node instagram/studio/assistant.mjs reperes <projet> <diapo> [fichier.json | sortie.png]   pastilles et loupes d'une photo (CRE-06). Sans fichier : liste,
//                                                           et photo avec une grille de 10 % ; avec { "action", "reperes" | "id" + "valeurs", "legendes" } : modifie
//   node instagram/studio/assistant.mjs lecture <projet>    temps de lecture de chaque diapo (LEG-05)
//   node instagram/studio/assistant.mjs mots-cles <projet> [fichier.json]     présence des mots-clés (LEG-06) ; avec { "motsCles": [ … ] } : les choisit
//   node instagram/studio/assistant.mjs lexique <projet> [corriger]         unités et termes techniques (LEG-07) ; corriger : applique les corrections
//   node instagram/studio/assistant.mjs adapter <projet> <linkedin|newsletter> [fichier.json | exporter]   adaptation à un autre réseau (PUB-07). Sans rien :
//                                                           contenu et vérifications ; avec { "contenu": { … }, "message" } : l'écrit ; exporter : PDF ou e-mail
//   node instagram/studio/assistant.mjs medias [filtre]     photos : définition, étiquettes, usages, doublons, nom conseillé (GES-07)
//                                                           filtre : medias, site, utilisees, inutilisees, doublons, automatiques, basses
//   node instagram/studio/assistant.mjs media-voir <url> [sortie.png]   la photo en petit, pour la nommer d'après son contenu
//   node instagram/studio/assistant.mjs media-importer <fichier> [nom]
//   node instagram/studio/assistant.mjs media-renommer <url> <nom>      les projets qui l'utilisent suivent
//   node instagram/studio/assistant.mjs calendrier [debut] [fin]        posts prévus par semaine et trous
//   node instagram/studio/assistant.mjs dates-cles [debut] [fin]        saisons, salons, journées mondiales et idées de post (GES-12)
//   node instagram/studio/assistant.mjs sujets [jours]                  part de chaque thème, thèmes délaissés ou répétés (GES-11)
//   node instagram/studio/assistant.mjs mosaiques [id] [sortie.png]     mosaïques de profil (CRE-09) ; avec un id : image des trois vignettes
//                                                           en créer une : api POST mosaiques <fichier.json> { "titre", "image", "textes", "date", "ecart" }
//   node instagram/studio/assistant.mjs comparer [id] [fichier.json | <proposition> [sortie.png]]   comparateur avant création (CRE-10). Sans rien : liste ;
//                                                           id seul : sujet et directions ; { "propositions": [{ "nom", "angle", "plan" | "diapos" }] } : propose ;
//                                                           id d'une proposition : planche de l'ébauche
//   node instagram/studio/assistant.mjs video <projet> [plan | apercu [sortie.png] | creer | annuler] [fichier.json]   vidéos MP4 (PUB-04). Sans rien : état ;
//                                                           options : { "type": "reel" | "diapos", "style": "calme" | "rythme", "diapos": [1, 2], "durees": { "1": 3.5 } }
//                                                           creer : seulement si la personne le demande ; le rendu dure à peu près autant que la vidéo
//   node instagram/studio/assistant.mjs bilan [mois] [fichier.json | exporter | sortie.png]   bilan mensuel (PUB-08). Sans rien : les mois ; AAAA-MM seul : les
//                                                           chiffres ; { "texte" } : écrit le mot du mois ; exporter : PDF et image ; sortie.png : aperçu
//   node instagram/studio/assistant.mjs chercher <mots> [tri]           recherche dans les projets
//   node instagram/studio/assistant.mjs api <GET|POST|PUT|DELETE> <chemin> [fichier.json]
//                                                           toute autre route (idées, séries, modèles, corbeille, téléphone… voir IA.md)
//   node instagram/studio/assistant.mjs sauvegardes         sauvegardes de toutes les données et âge de la dernière (GES-09)
//   node instagram/studio/assistant.mjs sauvegarder [exports]           crée une sauvegarde ; exports : avec les images exportées
//   node instagram/studio/assistant.mjs sauvegarde-analyser <nom | fichier.zip>   vérifie et compare au studio, sans rien changer
//   node instagram/studio/assistant.mjs sauvegarde-fusionner <archive> [fichier.json]   { "choix": { "<projet>": "garder" | "archive" | "deux" }, "bibliotheque" }
//                                                           tout remplacer est réservé à la personne, dans le studio
//   Un projet au statut « publie » est en lecture seule : le studio refuse toute modification par une IA (GES-08).
//   node instagram/studio/assistant.mjs quitter             retire la pastille et arrête la veille
//
// Les textes passent par des fichiers JSON en UTF-8 : sous Windows, les accents tapés
// directement dans le terminal peuvent être abîmés.
import { spawn } from "node:child_process";
import { openAsBlob, readFileSync, writeFileSync, existsSync, unlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ici = dirname(fileURLToPath(import.meta.url));
const URL_STUDIO = (process.env.STUDIO_URL ?? "http://127.0.0.1:4400").replace(/\/$/, "");
const NOM = process.env.STUDIO_IA_NOM ?? "Claude";
const FICHIER_VEILLE = join(tmpdir(), `hg-studio-veille-${NOM}.json`);
const [commande, ...args] = process.argv.slice(2);

const pause = (ms) => new Promise((r) => setTimeout(r, ms));
async function api(chemin, { methode = "GET", corps, brut = false } = {}) {
  const r = await fetch(`${URL_STUDIO}/api/${chemin}`, { method: methode, body: corps ? JSON.stringify(corps) : undefined });
  if (!r.ok) {
    const e = await r.json().catch(() => ({}));
    throw new Error(e.erreur ?? `Erreur ${r.status} sur ${chemin}`);
  }
  return brut ? Buffer.from(await r.arrayBuffer()) : r.json();
}
const joignable = () => fetch(`${URL_STUDIO}/api/presence`).then(() => true, () => false);
const afficher = (x) => console.log(typeof x === "string" ? x : JSON.stringify(x, null, 2));
const lireJson = (f) => JSON.parse(readFileSync(resolve(f), "utf8").replace(/^﻿/, ""));
// Git Bash transforme « /medias/x.jpg » en chemin Windows : on ne garde que la fin
const adresse = (u) => `/${String(u ?? "").match(/(medias|images)\/.+$/)?.[0] ?? ""}`;
const signaler = (activite, projet = null, diapo = null) => api("presence", { methode: "POST", corps: { qui: NOM, ia: true, activite, projet, diapo } });

const resume = (p) => ({
  projet: p.slug, version: p.version, titre: p.titre, format: p.format, pied: p.pied, statut: p.statut, ...(p.statut === "publie" ? { lectureSeule: "Projet publié : ne le modifiez jamais." } : {}), date: p.date, legende: p.legende,
  diapos: p.diapos.map((d, i) => ({ n: i + 1, id: d.id, modele: d.modele, champs: d.champs, alt: d.alt })),
});

async function etatPersonne(slug) {
  const h = (await api("presence")).find((p) => p.qui === "humain");
  if (!h) return "studio fermé dans le navigateur";
  return { projet: h.projet, diapo: h.numero, diapoId: h.diapo, onglet: h.onglet, champEnCours: h.champ, ...(slug && h.projet === slug && h.champ ? { attention: `La personne édite « ${h.champ} » : n'y touchez pas en même temps.` } : {}) };
}

const commandes = {
  async demarrer() {
    if (!(await joignable())) {
      const port = new URL(URL_STUDIO).port || "4400";
      const p = spawn(process.execPath, [join(ici, "serveur.mjs")], { detached: true, stdio: "ignore", windowsHide: true, env: { ...process.env, PORT: port } });
      p.unref();
      for (let i = 0; i < 50 && !(await joignable()); i++) await pause(200);
      if (!(await joignable())) throw new Error("Le studio n'a pas démarré.");
      console.log(`Studio démarré : ${URL_STUDIO}`);
    } else console.log(`Studio déjà lancé : ${URL_STUDIO}`);
    // Veille en arrière-plan : garde la pastille « Claude · à l'écoute » tant que la session dure
    const ancienne = existsSync(FICHIER_VEILLE) ? lireJson(FICHIER_VEILLE).pid : null;
    let vivante = false;
    if (ancienne) try { process.kill(ancienne, 0); vivante = true; } catch {}
    if (!vivante) {
      const v = spawn(process.execPath, [fileURLToPath(import.meta.url), "veille"], { detached: true, stdio: "ignore", windowsHide: true, env: process.env });
      v.unref();
      writeFileSync(FICHIER_VEILLE, JSON.stringify({ pid: v.pid }));
    }
    await signaler("à l'écoute");
    afficher({ studio: URL_STUDIO, ia: NOM, personne: await etatPersonne() });
  },

  // Processus de fond : rafraîchit la présence si l'IA n'a rien signalé depuis une minute
  async veille() {
    const fin = Date.now() + 12 * 3600_000;
    let absences = 0;
    while (Date.now() < fin) {
      try {
        const moi = (await api("presence")).find((p) => p.qui === NOM);
        if (!moi || Date.now() - moi.quand > 60_000) await signaler("à l'écoute", moi?.projet ?? null, null);
        absences = 0;
      } catch {
        if (++absences > 20) break; // studio arrêté depuis 10 minutes
      }
      await pause(30_000);
    }
  },

  async quitter() {
    if (existsSync(FICHIER_VEILLE)) {
      try { process.kill(lireJson(FICHIER_VEILLE).pid); } catch {}
      unlinkSync(FICHIER_VEILLE);
    }
    await api(`presence/${encodeURIComponent(NOM)}`, { methode: "DELETE" }).catch(() => {});
    console.log("Déconnecté du studio (le studio reste lancé).");
  },

  async etat() {
    const [presences, projets, demandes] = await Promise.all([api("presence"), api("projets"), api("demandes")]);
    afficher({
      personne: await etatPersonne(),
      ...(demandes.length ? { demandesEnAttente: demandes } : {}),
      autresIA: presences.filter((p) => p.ia && p.qui !== NOM).map(({ qui, projet, activite }) => ({ qui, projet, activite })),
      projets: projets.filter((p) => !p.archive).map(({ slug, titre, statut, date, format, diapos }) => ({ projet: slug, titre, statut, ...(statut === "publie" ? { lectureSeule: true } : {}), date, format, diapos })),
    });
  },

  async catalogue() {
    afficher(await api("modeles"));
    console.log("\nOpérations : voir l'en-tête de instagram/studio/public/operations.js. Plan écrit : voir EXEMPLE_PLAN dans public/auto.js.");
  },

  async lire([projet]) {
    await signaler("lit le projet", projet);
    afficher({ ...resume(await api(`projets/${projet}`)), personne: await etatPersonne(projet) });
  },

  async ops([projet, fichier]) {
    const donnees = lireJson(fichier);
    const ops = Array.isArray(donnees) ? donnees : donnees.ops;
    const message = Array.isArray(donnees) ? "" : donnees.message ?? "";
    const cible = ops.find((o) => o.diapo != null)?.diapo ?? null;
    await signaler(message || "modifie le projet", projet, typeof cible === "string" ? cible : null);
    const r = await api(`projets/${projet}/operations`, { methode: "POST", corps: { ops, auteur: NOM, message, source: `cli-${NOM}` } });
    afficher({ ...(r.erreurs?.length ? { erreurs: r.erreurs } : {}), version: r.projet.version, diapos: r.projet.diapos.map((d, i) => `${i + 1} · ${d.id} · ${d.modele} · ${String(d.champs.titre ?? d.champs.citation ?? d.champs.legende ?? "").replace(/\n/g, " ")}`) });
  },

  async creer([fichier]) {
    const corps = lireJson(fichier);
    await signaler(`crée « ${corps.titre ?? "un projet"} »`);
    const p = await api("projets", { methode: "POST", corps: { ...corps, auteur: NOM } });
    if (corps.message) await api("evenements", { methode: "POST", corps: { auteur: NOM, texte: corps.message, projet: p.slug } });
    await signaler("à l'écoute", p.slug);
    afficher(resume(p));
  },

  async apercu([projet, quoi = "planche", sortie, echelle]) {
    await signaler(quoi === "planche" ? "regarde le rendu" : `regarde la diapo ${quoi}`, projet);
    const png = await api(`projets/${projet}/apercu?diapo=${quoi}&echelle=${echelle ?? (quoi === "planche" ? 1 : 0.5)}`, { brut: true });
    const f = resolve(sortie ?? join(tmpdir(), `apercu-${projet}-${quoi}.png`));
    writeFileSync(f, png);
    console.log(f);
  },

  async verifier([projet]) {
    await signaler("vérifie le projet", projet);
    const v = await api(`projets/${projet}/verifier`);
    afficher(v.length ? v : "Aucun problème : tout est dans la charte.");
  },

  async message([texte, projet]) {
    const t = texte?.startsWith("@") ? readFileSync(texte.slice(1), "utf8").trim() : texte;
    await api("evenements", { methode: "POST", corps: { auteur: NOM, texte: t, projet: projet ?? null } });
    console.log("Message affiché dans le studio.");
  },

  async demandes() {
    afficher(await api("demandes"));
  },

  async "prompt-image"([projet, diapo, fichier]) {
    await signaler("rédige un prompt d'image", projet, diapo);
    if (!fichier) return afficher(await api(`projets/${projet}/prompt-image?diapo=${encodeURIComponent(diapo)}`));
    await api(`projets/${projet}/prompt-image`, { methode: "POST", corps: { ...lireJson(fichier), diapo, auteur: NOM } });
    console.log("Prompt affiché dans l'onglet Images IA.");
  },

  async reperes([projet, diapo, fichier]) {
    const q = `projets/${projet}/reperes?diapo=${encodeURIComponent(diapo)}`;
    await signaler("annote la photo", projet);
    if (fichier?.endsWith(".json")) return afficher(await api(`projets/${projet}/reperes`, { methode: "POST", corps: { ...lireJson(fichier), diapo, auteur: NOM } }));
    afficher(await api(q));
    const f = resolve(fichier ?? join(tmpdir(), `grille-${projet}-${diapo}.png`));
    writeFileSync(f, await api(`${q}&grille=1`, { brut: true }));
    console.log(f);
  },

  async lecture([projet]) {
    afficher(await api(`projets/${projet}/lecture`));
  },

  async "mots-cles"([projet, fichier]) {
    afficher(await api(`projets/${projet}/mots-cles`, fichier ? { methode: "PUT", corps: { ...lireJson(fichier), auteur: NOM } } : {}));
  },

  async lexique([projet, action]) {
    if (action && action !== "corriger") throw new Error(`Action « ${action} » inconnue (corriger).`);
    afficher(await api(`projets/${projet}/lexique`, action ? { methode: "POST", corps: { auteur: NOM } } : {}));
  },

  async adapter([projet, reseau, quoi]) {
    const chemin = `projets/${projet}/adaptations/${reseau}`;
    if (!quoi) return afficher(await api(chemin));
    await signaler(`adapte le post pour ${reseau}`, projet);
    if (quoi === "exporter") return afficher(await api(`${chemin}/exporter`, { methode: "POST", corps: { auteur: NOM } }));
    afficher(await api(chemin, { methode: "POST", corps: { message: "Adaptation rédigée.", ...lireJson(quoi), action: "enregistrer", auteur: NOM } }));
  },

  async medias([filtre = "medias"]) {
    afficher(await api(`medias?${new URLSearchParams({ filtre })}`));
  },

  async "media-voir"([url, sortie]) {
    const png = await api(`medias/apercu?${new URLSearchParams({ url: adresse(url) })}`, { brut: true });
    const f = resolve(sortie ?? join(tmpdir(), `media-${basename(url)}.png`));
    writeFileSync(f, png);
    console.log(f);
  },

  async "media-importer"([fichier, nom]) {
    await signaler("importe une photo");
    const r = await fetch(`${URL_STUDIO}/api/medias`, { method: "POST", headers: { "x-nom": encodeURIComponent(nom ? `${nom}${extname(fichier)}` : basename(fichier)), "x-auteur": encodeURIComponent(NOM) }, body: readFileSync(resolve(fichier)) });
    const d = await r.json();
    if (!r.ok) throw new Error(d.erreur);
    afficher(d);
  },

  async "media-renommer"([url, nom]) {
    await signaler("renomme une photo");
    afficher(await api("medias/renommer", { methode: "POST", corps: { url: adresse(url), nom, auteur: NOM } }));
  },

  async sauvegardes() {
    afficher(await api("sauvegardes"));
  },

  async sauvegarder([exports]) {
    await signaler("sauvegarde le studio");
    afficher(await api("sauvegardes", { methode: "POST", corps: { exports: exports === "exports", auteur: NOM } }));
  },

  async "sauvegarde-analyser"([nom]) {
    if (!existsSync(resolve(nom))) return afficher(await api("sauvegardes/analyser", { methode: "POST", corps: { archive: nom, auteur: NOM } }));
    const r = await fetch(`${URL_STUDIO}/api/sauvegardes/analyser`, { method: "POST", headers: { "content-type": "application/zip", "x-auteur": encodeURIComponent(NOM) }, body: await openAsBlob(resolve(nom)) });
    const d = await r.json();
    if (!r.ok) throw new Error(d.erreur);
    afficher(d);
  },

  async "sauvegarde-fusionner"([archive, fichier]) {
    await signaler("fusionne une sauvegarde");
    afficher(await api("sauvegardes/importer", { methode: "POST", corps: { ...(fichier ? lireJson(fichier) : {}), archive, mode: "fusionner", auteur: NOM } }));
  },

  async calendrier([debut, fin]) {
    afficher(await api(`calendrier?${new URLSearchParams(Object.entries({ debut, fin }).filter(([, v]) => v))}`));
  },

  async "dates-cles"([debut, fin]) {
    afficher(await api(`dates-cles?${new URLSearchParams(Object.entries({ debut, fin }).filter(([, v]) => v))}`));
  },

  async sujets([jours]) {
    afficher(await api(`sujets${jours ? `?jours=${jours}` : ""}`));
  },

  async mosaiques([id, sortie]) {
    if (!id) return afficher(await api("mosaiques"));
    const f = resolve(sortie ?? join(tmpdir(), `mosaique-${id}.png`));
    writeFileSync(f, await api(`mosaiques/${encodeURIComponent(id)}/apercu`, { brut: true }));
    console.log(f);
  },

  async comparer([id, quoi, sortie]) {
    if (!id) return afficher((await api("comparaisons")).map((c) => ({ ...c, propositions: c.propositions.map(({ id, nom, angle, auteur }) => ({ id, nom, angle, auteur })) })));
    const chemin = `comparaisons/${encodeURIComponent(id)}`;
    if (!quoi) {
      const { DIRECTIONS } = await import("./public/comparateur.js");
      return afficher({ ...(await api(chemin)), directions: DIRECTIONS.map(({ nom, pour }) => ({ nom, pour })) });
    }
    if (quoi.endsWith(".json")) {
      await signaler("prépare des ébauches à comparer");
      return afficher(await api(`${chemin}/proposer`, { methode: "POST", corps: { ...lireJson(quoi), auteur: NOM } }));
    }
    const f = resolve(sortie ?? join(tmpdir(), `ebauche-${quoi}.png`));
    writeFileSync(f, await api(`${chemin}/apercu?proposition=${encodeURIComponent(quoi)}`, { brut: true }));
    console.log(f);
  },

  async video([projet, action = "etat", ...reste]) {
    const f = reste.find((x) => x.endsWith(".json")), options = { type: "reel", style: "calme", ...(f ? lireJson(f) : {}) };
    const chemin = `projets/${projet}/video`;
    if (action === "etat") return afficher(await api(chemin));
    if (action === "annuler") return afficher(await api(chemin, { methode: "DELETE" }));
    if (action === "plan") return afficher((await import("./public/video.js")).planVideo(await api(`projets/${projet}`), options));
    if (action === "apercu") {
      const sortie = resolve(reste.find((x) => x !== f) ?? join(tmpdir(), `video-${projet}.png`));
      writeFileSync(sortie, await api(`${chemin}/apercu?${new URLSearchParams({ options: JSON.stringify(options) })}`, { brut: true }));
      return console.log(sortie);
    }
    if (action !== "creer") throw new Error(`Action « ${action} » inconnue.`);
    await signaler("crée une vidéo du post", projet, null);
    let e = await api(chemin, { methode: "POST", corps: { ...options, auteur: NOM } });
    if (e.plan.avertissements.length) afficher(e.plan.avertissements);
    while (e.enCours) { await pause(1500); e = await api(chemin); }
    if (e.erreur) throw new Error(e.erreur);
    afficher(e);
  },

  async bilan([mois, quoi]) {
    if (!mois) return afficher(await api("bilan"));
    const chemin = `bilan/${mois}`;
    if (!quoi) return afficher(await api(chemin));
    if (quoi === "exporter") return afficher(await api(`${chemin}/exporter`, { methode: "POST", corps: { auteur: NOM } }));
    if (quoi.endsWith(".json")) return afficher((await api(chemin, { methode: "POST", corps: { action: "ecrire", texte: lireJson(quoi).texte, auteur: NOM } })).texte);
    writeFileSync(resolve(quoi), await api(`${chemin}/apercu`, { brut: true }));
    console.log(resolve(quoi));
  },

  async chercher([q = "", tri = "date"]) {
    const l = await api(`projets?${new URLSearchParams({ q, tri })}`);
    afficher(l.map(({ slug, titre, statut, date, format, hashtags }) => ({ projet: slug, titre, statut, date, format, hashtags })));
  },

  // Accès direct à l'API HTTP (corps lu dans un fichier JSON UTF-8, l'auteur est ajouté)
  async api([methode = "GET", chemin, fichier]) {
    const corps = fichier ? { auteur: NOM, ...lireJson(fichier) } : methode === "GET" || methode === "DELETE" ? undefined : { auteur: NOM };
    await signaler(`${methode} ${chemin}`);
    afficher(await api(String(chemin).replace(/^\/?(api\/)?/, ""), { methode, corps }));
  },

  async signaler([activite, projet, diapo]) {
    await signaler(activite, projet ?? null, diapo ?? null);
    console.log("Activité affichée.");
  },
};

if (!commandes[commande]) {
  console.log(readFileSync(fileURLToPath(import.meta.url), "utf8").split("\n").filter((l) => l.startsWith("//")).map((l) => l.slice(3)).join("\n"));
  process.exit(commande ? 1 : 0);
}
if (commande !== "demarrer" && commande !== "veille" && !(await joignable())) {
  console.error(`Le studio ne répond pas sur ${URL_STUDIO}. Lancez d'abord : node instagram/studio/assistant.mjs demarrer`);
  process.exit(1);
}
try {
  await commandes[commande](args);
} catch (e) {
  console.error(`Erreur : ${e.message}`);
  process.exit(1);
}
