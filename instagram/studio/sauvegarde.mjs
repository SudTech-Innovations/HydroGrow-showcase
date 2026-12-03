// Sauvegarde, restauration et transfert de toutes les données du studio (GES-09).
//
// Une sauvegarde est un fichier ZIP ordinaire, lisible sans le studio :
//   sauvegarde.json   date, contenu, groupes, et empreinte de chaque fichier
//   projets/ medias/ bibliotheque/ historique/ corbeille/ releves/   copies des dossiers de instagram/
//   images-site/      photos du site citées par les projets, pour un poste qui ne les aurait pas
//   exports/          images exportées, en option (le studio sait les refaire)
//
// Import : « fusionner » ajoute ce qui manque et ne change un projet existant que si on le
// demande ; « remplacer » remet le studio dans l'état de l'archive et reste réservé à la personne.
// Dans les deux cas, l'état actuel est d'abord sauvegardé.
import { createHash } from "node:crypto";
import { createReadStream, createWriteStream, existsSync } from "node:fs";
import { mkdir, open, readFile, readdir, rename, rm, stat, unlink, utimes, writeFile } from "node:fs/promises";
import { dirname, extname, join } from "node:path";
import { pipeline } from "node:stream/promises";
import { crc32, inflateRawSync } from "node:zlib";
import { NOM_RELEVE } from "./statistiques.mjs";
import { entreeZip, finZip } from "./transfert.mjs";

const MARQUE = "studio-instagram-hydrogrow", FORMAT = 1;
const NOM = /^studio-instagram-(avant-import-)?\d{4}-\d\d-\d\d-\d\dh\d\dm\d\d(-\d+)?\.zip$/;
const RECUE = /^import-[a-z0-9-]+\.zip$/;
const GARDEES = 5, GARDEES_AVANT = 3; // sauvegardes conservées dans le dossier
const RAPPEL_JOURS = 7;
const MAX = 0xffffffff; // limite du format ZIP simple : 4 Go et 65 535 fichiers
const DONNEES = ["projets", "medias", "bibliotheque", "historique", "corbeille", "exports", "releves"];

const sha1 = (b) => createHash("sha1").update(b).digest("hex");
const lireJson = (b) => JSON.parse(b.toString("utf8"));
const jsonTexte = (x) => JSON.stringify(x, null, 2) + "\n";
// Même contenu quel que soit l'ordre des clés
const stable = (x) => JSON.stringify(x, (_, v) => (v && typeof v === "object" && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1))) : v));

async function fichiers(base, sous = "") {
  const out = [];
  for (const e of await readdir(join(base, sous), { withFileTypes: true }).catch(() => [])) {
    const rel = sous ? `${sous}/${e.name}` : e.name;
    if (e.isDirectory()) out.push(...(await fichiers(base, rel)));
    else if (e.isFile()) out.push(rel);
  }
  return out;
}
// Windows refuse parfois un déplacement pendant quelques instants (antivirus, indexation)
export async function deplacer(de, vers) {
  for (let i = 0; ; i++) {
    try { return await rename(de, vers); }
    catch (e) {
      if (i >= 8 || !["EPERM", "EBUSY", "EACCES"].includes(e.code)) throw e;
      await new Promise((r) => setTimeout(r, 60 * (i + 1)));
    }
  }
}

// ---------- Lecture d'une archive, fichier par fichier ----------

async function ouvrirZip(chemin) {
  const abime = (detail) => Object.assign(new Error(`Archive illisible ou incomplète (${detail}).`), { code: 422 });
  const f = await open(chemin, "r").catch(() => { throw Object.assign(new Error("Archive introuvable."), { code: 404 }); });
  const lire = async (position, taille) => {
    const b = Buffer.alloc(taille);
    const { bytesRead } = await f.read(b, 0, taille, position);
    if (bytesRead !== taille) throw abime("la fin du fichier manque");
    return b;
  };
  try {
    const { size } = await f.stat();
    if (size < 22) throw abime("ce n'est pas un fichier ZIP");
    const queue = await lire(Math.max(0, size - 65557), Math.min(size, 65557));
    const i = queue.lastIndexOf(Buffer.from("PK\x05\x06", "latin1"));
    if (i < 0 || i + 22 > queue.length) throw abime("ce n'est pas un fichier ZIP, ou il est coupé");
    const nombre = queue.readUInt16LE(i + 10), taille = queue.readUInt32LE(i + 12), debut = queue.readUInt32LE(i + 16);
    if (debut + taille > size) throw abime("index hors du fichier");
    const index = await lire(debut, taille);
    const entrees = new Map();
    for (let n = 0, o = 0; n < nombre; n++) {
      if (o + 46 > index.length || index.readUInt32LE(o) !== 0x02014b50) throw abime("index abîmé");
      const ln = index.readUInt16LE(o + 28), suite = ln + index.readUInt16LE(o + 30) + index.readUInt16LE(o + 32);
      const nom = index.toString("utf8", o + 46, o + 46 + ln);
      if (!nom.endsWith("/")) entrees.set(nom, { methode: index.readUInt16LE(o + 10), crc: index.readUInt32LE(o + 16), compressee: index.readUInt32LE(o + 20), taille: index.readUInt32LE(o + 24), position: index.readUInt32LE(o + 42) });
      o += 46 + suite;
    }
    return {
      entrees,
      fermer: () => f.close(),
      async lire(nom) {
        const e = entrees.get(nom);
        if (!e) throw abime(`« ${nom} » manque`);
        if (![0, 8].includes(e.methode) || e.position + 30 + e.compressee > size) throw abime(`« ${nom} » ne peut pas être lu`);
        const t = await lire(e.position, 30);
        const brut = await lire(e.position + 30 + t.readUInt16LE(26) + t.readUInt16LE(28), e.compressee);
        let d = brut;
        // Compressée : l'archive a été refaite à la main
        if (e.methode === 8) try { d = inflateRawSync(brut, { maxOutputLength: Math.max(1, e.taille) }); } catch { throw abime(`« ${nom} » est abîmé`); }
        if (d.length !== e.taille || crc32(d) !== e.crc) throw abime(`« ${nom} » est abîmé`);
        return d;
      },
    };
  } catch (e) {
    await f.close();
    throw e;
  }
}

// ---------- Sauvegardes du studio ----------
// studio : ce que serveur.mjs prête (dossiers, lecture, écriture, verrous)

export function creerSauvegardes(studio) {
  const { DOSSIERS, refus } = studio;
  const ici = (...l) => join(DOSSIERS.sauvegardes, ...l);

  // Seuls les fichiers que le studio connaît entrent dans une archive ou en sortent
  const image = (n) => studio.IMAGES.has(extname(n).toLowerCase());
  const segment = (n) => !!n && !n.startsWith(".") && !/[<>:"\\|?*\u0000-\u001f]/.test(n) && !/[. ]$/.test(n) && !studio.RESERVES.test(n.split(".")[0]);
  const nomJson = (n) => (n?.endsWith(".json") ? n.slice(0, -5) : "");
  function admis(chemin) {
    const [racine, ...l] = chemin.split("/");
    if (!l.length || !l.every(segment) || chemin.length > 400) return false;
    const n = l.at(-1);
    if (racine === "projets") return l.length <= 2 && studio.SLUG.test(nomJson(n));
    if (racine === "medias" || racine === "images-site") return image(n);
    if (racine === "bibliotheque") return l.length === 1 && /^[a-z0-9-]+$/.test(nomJson(n));
    if (racine === "historique") return l.length === 2 && studio.SLUG.test(l[0]) && studio.ID_VERSION.test(nomJson(n));
    if (racine === "corbeille") return (l.length === 1 && studio.SLUG.test(nomJson(n))) || (l.length === 3 && l[0] === "medias" && (n === "infos.json" || image(n)));
    if (racine === "releves") return (l.length === 1 && NOM_RELEVE.test(n)) || (l.length === 2 && l[0] === "vignettes" && /^\d+\.jpg$/.test(n));
    if (racine === "exports") return (l.length === 1 && n.endsWith(".md")) || (l.length === 2 && studio.SLUG.test(l[0]) && /\.(png|jpe?g|md)$/i.test(n));
    return false;
  }

  // Toutes les adresses d'images changent d'un coup : deux photos peuvent échanger leurs noms
  const suivre = (objet, adresses) => (adresses.size ? JSON.parse(JSON.stringify(objet).replace(/"(\/(?:medias|images)\/[^"\\]+)"/g, (t, u) => (adresses.has(u) ? JSON.stringify(adresses.get(u)) : t))) : objet);

  const compter = (noms, groupes = []) => {
    const n = (f) => noms.filter(f).length;
    return {
      projets: n((x) => x.startsWith("projets/")), groupes: groupes.length, photos: n((x) => x.startsWith("medias/")), versions: n((x) => x.startsWith("historique/")),
      corbeille: n((x) => /^corbeille\/[^/]+\.json$/.test(x)) + n((x) => /^corbeille\/medias\/[^/]+\/infos\.json$/.test(x)), releves: n((x) => /^releves\/[^/]+\.json$/.test(x)), exports: n((x) => /^exports\/.+\.(png|jpe?g)$/i.test(x)),
    };
  };
  const compterBibliotheque = (l) => Object.fromEntries(Object.keys(studio.COLLECTIONS).map((k) => [k === "groupes" ? "hashtags" : k, Array.isArray(l[k]) ? l[k].length : 0]));
  const groupesIci = async () => (await readdir(DOSSIERS.projets, { withFileTypes: true })).filter((e) => e.isDirectory() && segment(e.name)).map((e) => e.name);

  // ---------- Créer ----------

  async function nomLibre(prefixe = "") {
    const d = new Date(), p = (n) => String(n).padStart(2, "0");
    const base = `studio-instagram-${prefixe}${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}-${p(d.getHours())}h${p(d.getMinutes())}m${p(d.getSeconds())}`;
    let nom = `${base}.zip`;
    for (let i = 2; existsSync(ici(nom)); i++) nom = `${base}-${i}.zip`;
    return nom;
  }

  // Écrit l'archive au fil de l'eau : une seule photo en mémoire à la fois. À appeler sous exclusif().
  async function ecrireArchive({ exports = false, avantImport = false }, meta) {
    const nom = await nomLibre(avantImport ? "avant-import-" : ""), temporaire = ici(`.${nom}`);
    const liste = {}, ignores = [], citees = new Set(), bibliotheque = {}, index = [];
    const sortie = await open(temporaire, "w");
    let position = 0;
    const ajouter = async (chemin, d) => {
      const e = entreeZip(chemin, d, position);
      if (position + e.tete.length + d.length > MAX || index.length >= 65534) throw refus("Trop de données pour une seule archive (4 Go au plus).", 413);
      await sortie.writeFile(e.tete);
      await sortie.writeFile(d);
      index.push(e.index);
      position += e.tete.length + d.length;
    };
    const copier = async (chemin, source) => {
      const [d, st] = await Promise.all([readFile(source), stat(source)]);
      await ajouter(chemin, d);
      liste[chemin] = { taille: d.length, sha1: sha1(d), date: Math.round(st.mtimeMs) };
      if (!chemin.endsWith(".json")) return;
      for (const [, u] of d.toString("utf8").matchAll(/"\/images\/([^"\\]+)"/g)) citees.add(u);
      if (chemin.startsWith("bibliotheque/")) try { bibliotheque[chemin.slice(13, -5)] = lireJson(d); } catch {}
    };
    try {
      for (const racine of DONNEES) {
        if (racine === "exports" && !exports) continue;
        for (const rel of await fichiers(DOSSIERS[racine])) {
          const chemin = `${racine}/${rel}`;
          if (admis(chemin)) await copier(chemin, join(DOSSIERS[racine], rel));
          else if (!/(^|\/)(\.|thumbs\.db$|desktop\.ini$)/i.test(rel) && !(racine === "exports" && /\.(zip|mp4)$|\/videos\.json$|_bilans/.test(rel))) ignores.push(chemin); // les ZIP, les vidéos et les bilans se refont d'un clic
        }
      }
      for (const u of citees) {
        const source = admis(`images-site/${u}`) && [DOSSIERS.images, DOSSIERS.imagesPubliques].map((d) => join(d, u)).find((x) => existsSync(x));
        if (source) await copier(`images-site/${u}`, source);
      }
      const groupes = await groupesIci();
      const contenu = { ...compter(Object.keys(liste), groupes), ...compterBibliotheque(bibliotheque) };
      const manifeste = { type: MARQUE, format: FORMAT, cree: new Date().toISOString(), par: meta.auteur ?? "inconnu", avantImport, avecExports: exports, contenu, groupes, ignores, fichiers: liste };
      await ajouter("sauvegarde.json", Buffer.from(jsonTexte(manifeste)));
      const idx = Buffer.concat(index);
      await sortie.writeFile(idx);
      await sortie.writeFile(finZip(index.length, idx.length, position));
      await sortie.sync();
      await sortie.close();
      await deplacer(temporaire, ici(nom));
      return { nom, taille: (await stat(ici(nom))).size, cree: manifeste.cree, contenu, ignores };
    } catch (e) {
      await sortie.close().catch(() => {});
      await unlink(temporaire).catch(() => {});
      throw e;
    }
  }

  const noms = async () => (await readdir(DOSSIERS.sauvegardes)).filter((n) => NOM.test(n));
  const dateNom = (n) => n.match(/\d{4}-\d\d-\d\d-\d\dh\d\dm\d\d(-\d+)?/)[0];
  async function elaguer(garder = []) {
    const tous = (await noms()).sort((a, b) => dateNom(b).localeCompare(dateNom(a), "fr", { numeric: true }));
    for (const avant of [true, false]) {
      const l = tous.filter((n) => n.includes("avant-import") === avant);
      for (const n of l.slice(avant ? GARDEES_AVANT : GARDEES)) if (!garder.includes(n)) await unlink(ici(n)).catch(() => {});
    }
  }

  async function creer({ exports = false } = {}, meta = {}) {
    const r = await studio.exclusif(() => ecrireArchive({ exports }, meta));
    await elaguer([r.nom]);
    studio.diffuser({ type: "sauvegarde", auteur: meta.auteur ?? "inconnu", message: "Sauvegarde créée" });
    return { ...r, dossier: DOSSIERS.sauvegardes };
  }

  // ---------- Lister, télécharger, supprimer ----------

  const chemin = (nom) => {
    const n = String(nom ?? "");
    if (!NOM.test(n) && !RECUE.test(n)) throw refus("Nom de sauvegarde invalide.");
    const c = ici(RECUE.test(n) ? `.${n}` : n);
    if (!existsSync(c)) throw refus(RECUE.test(n) ? "Cette archive n'est plus là : choisissez-la de nouveau." : `Sauvegarde « ${n} » introuvable.`, 404);
    return c;
  };

  async function lireManifeste(zip) {
    const autre = () => refus("Ce fichier ZIP n'est pas une sauvegarde du studio.", 422);
    if (!zip.entrees.has("sauvegarde.json")) throw autre();
    const brut = await zip.lire("sauvegarde.json");
    let m;
    try { m = lireJson(brut); } catch { throw autre(); }
    if (m?.type !== MARQUE || !m.fichiers || typeof m.fichiers !== "object") throw autre();
    if (!(m.format <= FORMAT)) throw refus("Cette sauvegarde vient d'une version plus récente du studio : mettez d'abord le studio à jour.", 422);
    m.groupes = (Array.isArray(m.groupes) ? m.groupes : []).filter((g) => typeof g === "string" && !g.includes("/") && segment(g));
    return m;
  }

  async function lister() {
    const liste = [];
    for (const nom of await noms()) {
      const st = await stat(ici(nom)).catch(() => null);
      if (!st) continue;
      const base = { nom, avantImport: nom.includes("avant-import"), taille: st.size };
      let zip;
      try {
        zip = await ouvrirZip(ici(nom));
        const m = await lireManifeste(zip);
        liste.push({ ...base, cree: m.cree, par: m.par, avecExports: !!m.avecExports, contenu: m.contenu });
      } catch (e) {
        liste.push({ ...base, cree: st.mtime.toISOString(), erreur: e.message });
      } finally {
        await zip?.fermer();
      }
    }
    liste.sort((a, b) => b.cree.localeCompare(a.cree));
    const derniere = liste.find((x) => !x.avantImport && !x.erreur)?.cree ?? null;
    const jours = derniere ? Math.floor((Date.now() - Date.parse(derniere)) / 864e5) : null;
    return { dossier: DOSSIERS.sauvegardes, derniere, jours, rappel: studio.indexer().size > 0 && (jours === null || jours >= RAPPEL_JOURS), sauvegardes: liste };
  }

  async function telecharger(nom) {
    const c = chemin(nom);
    return { flux: createReadStream(c), taille: (await stat(c)).size };
  }

  async function supprimer(nom, meta = {}) {
    if (meta.auteur !== "humain") throw refus("Seule la personne supprime une sauvegarde, dans le studio.", 403);
    await unlink(chemin(nom));
    studio.diffuser({ type: "sauvegarde", auteur: "humain", message: "" });
    return { ok: true };
  }

  // Une archive envoyée au studio attend ici que l'import soit confirmé ou annulé
  async function recevoir(flux) {
    const nom = `import-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}.zip`;
    let taille = 0;
    try {
      await pipeline(flux, async function* (morceaux) {
        for await (const m of morceaux) {
          taille += m.length;
          if (taille > MAX) throw refus("Archive trop lourde (4 Go au plus).", 413);
          yield m;
        }
      }, createWriteStream(ici(`.${nom}`)));
    } catch (e) {
      await unlink(ici(`.${nom}`)).catch(() => {});
      throw e;
    }
    return nom;
  }
  async function oublier(nom) {
    if (RECUE.test(String(nom))) await unlink(ici(`.${nom}`)).catch(() => {});
    return { ok: true };
  }
  // Archives jamais importées, au démarrage. Un travail interrompu (.travail-…) peut contenir des données : il reste.
  async function menage() {
    for (const n of await readdir(DOSSIERS.sauvegardes)) {
      if (!/^\..+\.zip$/.test(n)) continue;
      const st = await stat(ici(n)).catch(() => null);
      if (st && Date.now() - st.mtimeMs > 864e5) await unlink(ici(n)).catch(() => {});
    }
  }

  // ---------- Comparer une archive et le studio ----------

  async function verifierArchive(zip, manifeste) {
    for (const [nom, f] of Object.entries(manifeste.fichiers)) {
      if (!admis(nom)) throw refus(`Archive refusée : « ${nom.slice(0, 120)} » n'est pas un fichier du studio.`, 422);
      if (sha1(await zip.lire(nom)) !== f.sha1) throw refus(`Archive abîmée : « ${nom} » n'est plus celui qui a été sauvegardé.`, 422);
    }
  }

  // Où va chaque photo de l'archive. Une photo déjà là, même sous un autre nom, n'est pas copiée ;
  // une photo différente qui porte le même nom en reçoit un nouveau.
  async function planPhotos(manifeste) {
    const adresses = new Map(), copies = [], renommees = [];
    const locales = await studio.parPoids(), reserves = new Set(await studio.nomsCorbeille());
    const prises = new Set([...locales.values()].flat().map((u) => u.toLowerCase()));
    let identiques = 0;
    const placer = async (source, origine, voulue) => {
      const f = manifeste.fichiers[source];
      const memes = [];
      for (const u of locales.get(f.taille) ?? []) if ((await studio.empreinte(studio.cheminBrut(u)).catch(() => "")) === f.sha1) memes.push(u);
      let url = memes.includes(voulue) ? voulue : memes[0];
      if (url) identiques++;
      else {
        url = voulue;
        const ext = extname(voulue), base = voulue.slice(0, -ext.length);
        const pris = () => prises.has(url.toLowerCase()) || (url !== voulue && reserves.has(url.split("/").pop().slice(0, -ext.length).toLowerCase()));
        for (let i = 2; pris(); i++) url = `${base}-${i}${ext}`;
        prises.add(url.toLowerCase());
        copies.push({ source, url });
        if (url !== voulue) renommees.push({ de: voulue, vers: url });
      }
      if (url !== origine) adresses.set(origine, url);
    };
    const tous = Object.keys(manifeste.fichiers);
    for (const s of tous.filter((n) => n.startsWith("medias/"))) await placer(s, `/${s}`, `/${s}`);
    // Photos du site : seulement si ce poste ne les a pas. Elles rejoignent alors la médiathèque.
    for (const s of tous.filter((n) => n.startsWith("images-site/"))) {
      const u = `/images/${s.slice(12)}`;
      if (!studio.imageExiste(u)) await placer(s, u, `/medias/${u.split("/").pop()}`);
    }
    return { adresses, copies, renommees, identiques };
  }

  const comparable = (p) => stable({ ...p, slug: undefined, version: undefined, modifie: undefined, groupe: undefined, anciensNoms: undefined });
  const resume = (p, groupe) => ({ titre: p.titre ?? "", statut: p.statut ?? "brouillon", date: p.date ?? "", modifie: p.modifie ?? null, diapos: p.diapos?.length ?? 0, groupe });

  // Sous quel nom un projet de l'archive existe ici : il a pu être renommé depuis, d'un côté ou de l'autre (GES-10)
  function nomIci(slug, manifeste, anciens = []) {
    const libre = (s) => !Object.keys(manifeste.fichiers).some((n) => n.startsWith("projets/") && n.endsWith(`/${s}.json`));
    const connu = (s) => studio.groupeDe(s) !== undefined;
    if (connu(slug)) return slug;
    return [studio.nomActuel(slug), ...anciens.filter((a) => typeof a === "string" && studio.SLUG.test(a))].find((s) => s !== slug && connu(s) && libre(s)) ?? slug;
  }

  // etat : nouveau | identique | different | supprime (dans la corbeille d'ici) | illisible
  async function planProjets(zip, manifeste, adresses) {
    const out = [], corbeille = new Set(studio.slugsCorbeille());
    for (const n of Object.keys(manifeste.fichiers).filter((x) => x.startsWith("projets/"))) {
      const l = n.split("/"), slug = l.at(-1).slice(0, -5), groupe = l.length === 3 ? l[1] : "";
      const brut = await zip.lire(n);
      let p;
      try { p = suivre(lireJson(brut), adresses); } catch {}
      if (!p || typeof p !== "object" || !Array.isArray(p.diapos)) {
        out.push({ slug, etat: "illisible", archive: { titre: slug, groupe } });
        continue;
      }
      const cible = nomIci(slug, manifeste, Array.isArray(p.anciensNoms) ? p.anciensNoms : []);
      const local = studio.groupeDe(cible);
      const actuel = local === undefined ? null : await readFile(studio.fichierProjet(cible, local), "utf8").then(JSON.parse).catch(() => ({}));
      const etat = actuel ? (comparable(actuel) === comparable(p) ? "identique" : "different") : corbeille.has(slug) ? "supprime" : "nouveau";
      out.push({ slug, cible, etat, archive: resume(p, groupe), ...(actuel ? { ici: resume(actuel, local) } : {}), projet: p, actuel });
    }
    return out.sort((a, b) => a.slug.localeCompare(b.slug, "fr", { numeric: true }));
  }

  async function planBibliotheque(zip, manifeste, adresses, projets) {
    const noms = new Map(projets.map((p) => [p.slug, p.cible ?? p.slug]));
    const out = {};
    for (const nom of Object.keys(studio.COLLECTIONS)) {
      if (!manifeste.fichiers[`bibliotheque/${nom}.json`]) continue;
      const brut = await zip.lire(`bibliotheque/${nom}.json`);
      let l;
      try { l = suivre(lireJson(brut), adresses); } catch { continue; }
      const locaux = new Map((await studio.lireCollection(nom)).map((x) => [x.id, x]));
      l = (Array.isArray(l) ? l : []).filter((x) => x?.id);
      if (nom === "adaptations" || nom === "stats-publications")
        l = l.map((x) => {
          const projet = noms.get(x.projet) ?? x.projet;
          return projet === x.projet ? x : { ...x, projet, ...(nom === "adaptations" ? { id: `${projet}--${x.reseau}` } : {}) };
        });
      out[nom] = { nouveaux: l.filter((x) => !locaux.has(x.id)), differents: l.filter((x) => locaux.has(x.id) && stable(x) !== stable(locaux.get(x.id))) };
    }
    return out;
  }

  async function etatIci() {
    const l = [];
    for (const racine of DONNEES) l.push(...(await fichiers(DOSSIERS[racine])).map((r) => `${racine}/${r}`).filter(admis));
    const b = {};
    for (const n of Object.keys(studio.COLLECTIONS)) b[n] = await studio.lireCollection(n);
    return { ...compter(l, await groupesIci()), ...compterBibliotheque(b) };
  }

  async function analyser(nom, meta = {}) {
    const c = chemin(nom);
    let zip;
    try {
      zip = await ouvrirZip(c);
      const m = await lireManifeste(zip);
      await verifierArchive(zip, m);
      const photos = await planPhotos(m);
      const projets = await planProjets(zip, m, photos.adresses);
      const biblio = await planBibliotheque(zip, m, photos.adresses, projets);
      return {
        archive: nom, cree: m.cree, par: m.par, taille: (await stat(c)).size, avecExports: !!m.avecExports,
        contenu: m.contenu, ici: await etatIci(),
        projets: projets.map(({ projet, actuel, cible, ...p }) => ({ ...p, ...(cible && cible !== p.slug ? { nomIci: cible } : {}), ...(p.etat === "different" && studio.protege(actuel, meta) ? { lectureSeule: true } : {}) })),
        photos: { nouvelles: photos.copies.length, identiques: photos.identiques, renommees: photos.renommees },
        bibliotheque: Object.fromEntries(Object.entries(biblio).map(([k, v]) => [k, { nouveaux: v.nouveaux.length, differents: v.differents.map((x) => x.nom ?? x.texte ?? x.id) }])),
      };
    } catch (e) {
      await zip?.fermer();
      zip = null;
      await oublier(nom);
      throw e;
    } finally {
      await zip?.fermer();
    }
  }

  // ---------- Importer ----------

  const CHOIX = ["garder", "archive", "deux"];
  const poser = async (cible, d, date) => {
    await mkdir(dirname(cible), { recursive: true });
    await writeFile(cible, d);
    if (date > 0) await utimes(cible, new Date(date), new Date(date)).catch(() => {});
  };

  // fusionner : choix = { <projet>: garder | archive | deux } ; bibliotheque = garder | archive (éléments différents des deux côtés)
  async function importer({ archive, mode = "fusionner", choix = {}, bibliotheque = "garder" } = {}, meta = {}) {
    if (!["fusionner", "remplacer"].includes(mode)) throw refus("mode : fusionner ou remplacer.");
    if (mode === "remplacer" && meta.auteur !== "humain") throw refus("Tout remplacer est réservé à la personne, dans la page Sauvegardes du studio. Une IA peut fusionner l'archive.", 403);
    if (!["garder", "archive"].includes(bibliotheque)) throw refus("bibliotheque : garder ou archive.");
    if (!choix || typeof choix !== "object" || Array.isArray(choix)) throw refus("choix : un objet { projet: garder | archive | deux }.");
    for (const [slug, v] of Object.entries(choix)) if (!CHOIX.includes(v)) throw refus(`Choix « ${v} » inconnu pour « ${slug} » (${CHOIX.join(", ")}).`);
    const c = chemin(archive);
    const r = await studio.exclusif(async () => {
      const zip = await ouvrirZip(c);
      try {
        const m = await lireManifeste(zip);
        await verifierArchive(zip, m);
        const bilan = mode === "remplacer" ? await remplacer(zip, m, meta) : await fusionner(zip, m, { choix, bibliotheque }, meta);
        // Avant de rouvrir les écritures : une page ouverte ne doit pas enregistrer son ancien contenu par-dessus
        studio.diffuser({ type: "import", mode, auteur: meta.auteur ?? "inconnu", message: mode === "remplacer" ? "Les données du studio ont été remplacées par celles d'une sauvegarde" : "Une sauvegarde a été fusionnée avec vos données" });
        await new Promise((f) => setTimeout(f, mode === "remplacer" ? 300 : 0));
        return bilan;
      } finally {
        await zip.fermer();
      }
    });
    await oublier(archive);
    await elaguer([archive, r.securite]);
    return r;
  }

  async function fusionner(zip, m, { choix, bibliotheque }, meta) {
    const photos = await planPhotos(m), { adresses } = photos;
    const projets = await planProjets(zip, m, adresses);
    const inconnus = Object.keys(choix).filter((s) => !projets.some((p) => p.slug === s));
    if (inconnus.length) throw refus(`Projet absent de l'archive : ${inconnus.join(", ")}.`, 404);
    const decision = (p) => (p.etat === "nouveau" ? "archive" : ["different", "supprime"].includes(p.etat) ? choix[p.slug] ?? "garder" : "garder");
    studio.refuserSiPublie(projets.filter((p) => p.etat === "different" && decision(p) === "archive").map((p) => p.actuel), meta);
    const biblio = await planBibliotheque(zip, m, adresses, projets);
    const securite = (await ecrireArchive({ avantImport: true }, meta)).nom;
    const bilan = {
      mode: "fusionner", securite,
      projets: { ajoutes: [], remplaces: [], copies: [], gardes: [], identiques: 0, illisibles: projets.filter((p) => p.etat === "illisible").map((p) => p.slug) },
      photos: { ajoutees: photos.copies.length, identiques: photos.identiques, renommees: photos.renommees },
      bibliotheque: {}, versions: 0, corbeille: 0, exports: 0, releves: 0,
    };
    const tous = Object.keys(m.fichiers);
    const date = (n) => m.fichiers[n].date;
    const lireObjet = async (n) => {
      const brut = await zip.lire(n);
      try { return suivre(lireJson(brut), adresses); } catch { return null; }
    };

    for (const { source, url } of photos.copies) {
      await poser(studio.cheminBrut(url), await zip.lire(source), date(source));
      studio.oublierRenommage(url);
    }
    if (m.fichiers["bibliotheque/medias.json"]) {
      const etiq = await studio.lireEtiquettes();
      for (const [u, l] of Object.entries(lireJson(await zip.lire("bibliotheque/medias.json")))) {
        const url = adresses.get(u) ?? u;
        if (Array.isArray(l)) etiq[url] = [...new Set([...(etiq[url] ?? []), ...l])].slice(0, 20);
      }
      await studio.ecrireEtiquettes(etiq);
    }
    for (const [nom, v] of Object.entries(biblio)) {
      const remplaces = bibliotheque === "archive" ? new Map(v.differents.map((x) => [x.id, x])) : new Map();
      bilan.bibliotheque[nom] = { ajoutes: v.nouveaux.length, remplaces: remplaces.size, gardes: v.differents.length - remplaces.size };
      if (v.nouveaux.length || remplaces.size) await studio.modifierCollection(nom, (l) => [...l.map((x) => remplaces.get(x.id) ?? x), ...v.nouveaux], meta);
    }
    if (m.fichiers["bibliotheque/reglages.json"]) {
      const locaux = await readFile(studio.REGLAGES, "utf8").then(JSON.parse).catch(() => ({}));
      await writeFile(studio.REGLAGES, jsonTexte({ ...((await lireObjet("bibliotheque/reglages.json")) ?? {}), ...locaux }));
    }

    const existants = new Set((await groupesIci()).map((g) => g.toLowerCase()));
    for (const g of m.groupes) if (!existants.has(g.toLowerCase())) await mkdir(join(DOSSIERS.projets, g), { recursive: true });

    const noms = new Map(); // projet de l'archive → nom sous lequel il est ici
    for (const p of projets) {
      const d = decision(p);
      if (p.etat === "illisible") continue;
      if (p.etat === "identique" || d === "garder") {
        if (p.etat === "identique") bilan.projets.identiques++;
        else bilan.projets.gardes.push(p.cible);
        noms.set(p.slug, p.cible);
        continue;
      }
      let slug = p.cible;
      const ecrit = { ...p.projet };
      if (p.actuel) ecrit.anciensNoms = [...new Set([...(p.actuel.anciensNoms ?? []), ...(ecrit.anciensNoms ?? []), p.slug])].filter((x) => x !== slug).slice(0, 20);
      if (!ecrit.anciensNoms?.length) delete ecrit.anciensNoms;
      if (d === "deux") {
        const pris = [...studio.indexer().keys(), ...studio.slugsCorbeille(), ...projets.map((x) => x.slug)];
        slug = `${Math.max(0, ...pris.map((s) => parseInt(s) || 0)) + 1}-${p.slug.replace(/^\d+-/, "").slice(0, 60)}`;
        ecrit.titre = `${ecrit.titre ?? p.slug} (importé)`;
        delete ecrit.anciensNoms; // ils restent au projet d'ici
      }
      if (d === "archive" && p.actuel) {
        ecrit.version = Math.max(p.actuel.version ?? 1, ecrit.version ?? 1) + 1;
        await studio.ecrire(slug, ecrit, { ...meta, message: "Projet repris d'une sauvegarde", jalon: true, avant: p.actuel });
        bilan.projets.remplaces.push(slug);
      } else {
        // Des images exportées d'un ancien projet du même nom ne doivent pas passer pour les siennes
        await studio.ecrire(slug, ecrit, { ...meta, message: "Projet importé d'une sauvegarde", groupe: p.archive.groupe, discret: !existsSync(join(DOSSIERS.exports, slug)) });
        bilan.projets[d === "deux" ? "copies" : "ajoutes"].push(slug);
        // Il sort de la corbeille d'ici ; la sauvegarde de sécurité garde l'état dans lequel il y était
        if (p.etat === "supprime" && d === "archive") await unlink(join(DOSSIERS.corbeille, `${slug}.json`)).catch(() => {});
      }
      noms.set(p.slug, slug);
    }

    for (const n of tous.filter((x) => /^corbeille\/[^/]+\.json$/.test(x))) {
      const slug = n.slice(10, -5), cible = join(DOSSIERS.corbeille, `${slug}.json`);
      if (studio.groupeDe(studio.nomActuel(slug)) !== undefined || existsSync(cible)) continue;
      const v = await lireObjet(n);
      if (!v?.projet) continue;
      await poser(cible, jsonTexte(v), date(n));
      noms.set(slug, slug);
      bilan.corbeille++;
    }
    const supprimeesIci = new Set(await readdir(join(DOSSIERS.corbeille, "medias")).catch(() => []));
    for (const n of tous.filter((x) => x.startsWith("corbeille/medias/"))) {
      if (supprimeesIci.has(n.split("/")[2])) continue;
      await poser(join(DOSSIERS.corbeille, n.slice(10)), await zip.lire(n), date(n));
      if (n.endsWith("/infos.json")) bilan.corbeille++;
    }
    // Les versions qui manquent rejoignent l'historique : même un projet gardé retrouve celles de l'archive
    for (const n of tous.filter((x) => x.startsWith("historique/"))) {
      const [, origine, f] = n.split("/"), slug = noms.get(origine);
      const p = projets.find((x) => x.slug === origine);
      if (!slug || (p && slug === p.cible && studio.protege(p.actuel, meta))) continue;
      const cible = join(DOSSIERS.historique, slug, f);
      if (existsSync(cible)) continue;
      const v = await lireObjet(n);
      if (!v?.projet) continue;
      await poser(cible, JSON.stringify(v), date(n));
      bilan.versions++;
    }
    // Un relevé ne change jamais : il suffit d'ajouter ceux qui manquent
    for (const n of tous.filter((x) => x.startsWith("releves/"))) {
      const cible = join(DOSSIERS.releves, n.slice(8));
      if (existsSync(cible)) continue;
      await poser(cible, await zip.lire(n), date(n));
      if (n.endsWith(".json")) bilan.releves++;
    }
    const reprisIci = [...bilan.projets.ajoutes, ...bilan.projets.remplaces];
    const repris = new Map([...noms].filter(([, ici]) => reprisIci.includes(ici))); // nom dans l'archive → nom ici
    for (const [slug, ici] of repris) if (tous.some((n) => n.startsWith(`exports/${slug}/`))) await rm(join(DOSSIERS.exports, ici), { recursive: true, force: true });
    for (const n of tous.filter((x) => x.startsWith("exports/"))) {
      const l = n.split("/"), cible = l.length === 3 ? join(DOSSIERS.exports, repris.get(l[1]) ?? l[1], l[2]) : join(DOSSIERS.exports, l[1]);
      if (!(l.length === 3 ? repris.has(l[1]) : !existsSync(cible))) continue;
      await poser(cible, await zip.lire(n), date(n));
      if (!n.endsWith(".md")) bilan.exports++;
    }
    studio.indexer();
    return bilan;
  }

  // Tout est d'abord préparé à côté, puis échangé : une erreur en route remet l'état d'avant
  async function remplacer(zip, m, meta) {
    const tous = Object.keys(m.fichiers);
    const sauve = await ecrireArchive({ avantImport: true, exports: true }, meta);
    const travail = ici(`.travail-${Date.now().toString(36)}`), neuf = join(travail, "neuf"), ancien = join(travail, "ancien");
    const defaire = [];
    try {
      // Photos du site absentes de ce poste : elles rejoignent la médiathèque
      const adresses = new Map(), prises = new Set(tous.map((n) => n.toLowerCase()));
      for (const n of tous.filter((x) => x.startsWith("images-site/"))) {
        const u = `/images/${n.slice(12)}`;
        if (studio.imageExiste(u)) continue;
        const f = n.split("/").pop(), ext = extname(f);
        let cible = `medias/${f}`;
        for (let i = 2; prises.has(cible.toLowerCase()); i++) cible = `medias/${f.slice(0, -ext.length)}-${i}${ext}`;
        prises.add(cible.toLowerCase());
        adresses.set(u, `/${cible}`);
        await poser(join(neuf, cible), await zip.lire(n), m.fichiers[n].date);
      }
      for (const n of tous.filter((x) => !x.startsWith("images-site/"))) {
        let d = await zip.lire(n);
        if (adresses.size && n.endsWith(".json")) try { d = Buffer.from(jsonTexte(suivre(lireJson(d), adresses))); } catch {}
        await poser(join(neuf, n), d, m.fichiers[n].date);
      }
      for (const g of m.groupes) await mkdir(join(neuf, "projets", g), { recursive: true });
      // Les dossiers eux-mêmes restent en place (le studio surveille celui des projets) : seul leur contenu est échangé
      const echanger = async (de, vers) => {
        await deplacer(de, vers);
        defaire.push([vers, de]);
      };
      for (const racine of DONNEES) {
        await mkdir(join(ancien, racine), { recursive: true });
        for (const n of await readdir(DOSSIERS[racine])) await echanger(join(DOSSIERS[racine], n), join(ancien, racine, n));
        for (const n of await readdir(join(neuf, racine)).catch(() => [])) await echanger(join(neuf, racine, n), join(DOSSIERS[racine], n));
      }
    } catch (e) {
      let remis = true;
      for (const [de, vers] of defaire.reverse()) await deplacer(de, vers).catch(() => (remis = false));
      if (remis) await rm(travail, { recursive: true, force: true }).catch(() => {});
      throw new Error(remis ? `L'import a échoué, vos données n'ont pas changé : ${e.message}` : `L'import a échoué en route (${e.message}). Vos données d'avant sont dans ${ici(sauve.nom)}.`);
    }
    await studio.oublierTout();
    // Les fichiers que le studio ne connaît pas ne sont pas dans la sauvegarde de sécurité : on les met de côté
    const bilan = { mode: "remplacer", securite: sauve.nom, contenu: m.contenu };
    try {
      for (const n of sauve.ignores) {
        bilan.misDeCote = ici(sauve.nom.replace(/\.zip$/, "-autres-fichiers"));
        await mkdir(dirname(join(bilan.misDeCote, n)), { recursive: true });
        await deplacer(join(ancien, n), join(bilan.misDeCote, n));
      }
      await rm(travail, { recursive: true, force: true });
    } catch {
      bilan.misDeCote = ancien;
    }
    return bilan;
  }

  return { creer, lister, telecharger, supprimer, recevoir, oublier, menage, analyser, importer };
}
