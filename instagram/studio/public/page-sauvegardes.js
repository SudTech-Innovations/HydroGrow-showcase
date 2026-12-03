// Page « Sauvegardes » du studio (GES-09) : tout mettre dans une archive, et la réimporter pour
// fusionner ou tout remplacer. Le travail se fait dans sauvegarde.mjs, côté serveur.
import { $, $$, api, envoyer, esc, toast } from "./outils.js";
import { poidsLisible } from "./page-medias.js";

const s = (n) => (n > 1 ? "s" : "");
const nb = (n, mot, pluriel = `${mot}s`) => `${n} ${n > 1 ? pluriel : mot}`;
const quand = (iso) => new Date(iso).toLocaleString("fr-FR", { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" });
export const ageSauvegarde = (j) => (j === null ? "jamais" : j === 0 ? "aujourd'hui" : j === 1 ? "hier" : `il y a ${j} jours`);
const COMPTES = [
  ["projets", "Projets"], ["groupes", "Groupes"], ["photos", "Photos"], ["versions", "Révisions"], ["corbeille", "Dans la corbeille"],
  ["idees", "Idées"], ["series", "Séries"], ["themes", "Thèmes"], ["dates", "Dates clés ajoutées"], ["modeles", "Modèles"], ["bilans", "Textes des bilans mensuels"], ["blocs", "Blocs de légende"], ["hashtags", "Groupes de hashtags"], ["adaptations", "Adaptations (LinkedIn, newsletter)"], ["stats-publications", "Statistiques de publications"], ["stats-compte", "Jours suivis du compte Instagram"], ["releves", "Relevés Instagram"], ["exports", "Images exportées"],
];
const STATUTS = { idee: "Idée", brouillon: "Brouillon", pret: "Prêt", publie: "Publié" };

// Lance le téléchargement d'une sauvegarde du dossier
export function telecharger(nom) {
  const a = document.createElement("a");
  a.href = `/api/sauvegardes/${nom}`;
  a.download = nom;
  document.body.append(a);
  a.click();
  a.remove();
}
export async function sauvegarder({ exports = false } = {}) {
  const r = await envoyer("sauvegardes", "POST", { exports });
  telecharger(r.nom);
  return r;
}

export function pageSauvegardes() {
  let el = null, etat = { sauvegardes: [] }, analyse = null, mode = "fusionner", occupe = "", bilan = null;

  const avecOccupation = async (texte, fn) => {
    if (occupe) return;
    occupe = texte;
    rendre();
    try { await fn(); } catch (e) { toast(e.message, null, 8000); }
    occupe = "";
    rendre();
  };

  // ---------- Archive choisie : résumé, conflits, mode ----------

  const conflits = () => analyse.projets.filter((p) => p.etat === "different" || p.etat === "supprime");
  function ligneConflit(p) {
    const dates = [p.ici?.modifie ?? "", p.archive.modifie ?? ""];
    const conseil = p.etat === "supprime" ? "garder" : p.ici.statut === "publie" ? "garder" : dates[1] > dates[0] ? "archive" : "garder";
    const cote = (x) => `${STATUTS[x.statut] ?? esc(x.statut)} · ${nb(x.diapos, "diapo")}${x.modifie ? ` · modifié le ${quand(x.modifie)}` : ""}`;
    const options = p.etat === "supprime"
      ? [["garder", "Le laisser dans la corbeille", "Vous l'avez supprimé ici"], ["archive", "Le reprendre de la sauvegarde", cote(p.archive)]]
      : [["garder", "Garder celui d'ici", cote(p.ici)], ["archive", "Prendre celui de la sauvegarde", cote(p.archive)], ["deux", "Garder les deux", "Celui de la sauvegarde arrive à côté, avec « (importé) » dans son titre"]];
    return `<fieldset class="sauv-conflit" data-projet="${esc(p.slug)}"><legend>${esc(p.ici?.titre || p.archive.titre || p.slug)}</legend>
      ${options.map(([v, nom, aide]) => `<label class="sauv-choix"><input type="radio" name="choix-${esc(p.slug)}" value="${v}"${v === conseil ? " checked" : ""}><span><b>${nom}</b><small>${aide}</small></span></label>`).join("")}</fieldset>`;
  }
  function htmlAnalyse() {
    const a = analyse, c = conflits();
    const nouveaux = a.projets.filter((p) => p.etat === "nouveau").length, identiques = a.projets.filter((p) => p.etat === "identique").length;
    const illisibles = a.projets.filter((p) => p.etat === "illisible");
    const b = Object.values(a.bibliotheque), ajouts = b.reduce((n, x) => n + x.nouveaux, 0), differents = b.flatMap((x) => x.differents);
    return `<section class="sauv-import"><h2>Sauvegarde du ${quand(a.cree)}</h2>
      <p class="doux">Archive complète et lisible, ${poidsLisible(a.taille)}${a.par && a.par !== "humain" ? `, créée par ${esc(a.par)}` : ""}.</p>
      <table class="sauv-contenu"><thead><tr><th></th><th>Sauvegarde</th><th>Ici</th></tr></thead><tbody>${COMPTES.filter(([k]) => a.contenu?.[k] || a.ici[k]).map(([k, n]) => `<tr><th>${n}</th><td>${a.contenu?.[k] ?? 0}</td><td>${a.ici[k] ?? 0}</td></tr>`).join("")}</tbody></table>
      <div class="sauv-modes" role="radiogroup" aria-label="Que faire de cette sauvegarde">
        <label class="sauv-choix"><input type="radio" name="mode" value="fusionner"${mode === "fusionner" ? " checked" : ""}><span><b>Fusionner</b><small>Ajoute ce qui manque ici. Rien n'est supprimé.</small></span></label>
        <label class="sauv-choix"><input type="radio" name="mode" value="remplacer"${mode === "remplacer" ? " checked" : ""}><span><b>Tout remplacer</b><small>Le studio revient exactement à l'état de la sauvegarde.</small></span></label>
      </div>
      <div data-pour="fusionner"${mode === "fusionner" ? "" : " hidden"}>
        <ul class="sauv-resume">
          <li>${nouveaux ? `${nb(nouveaux, "projet ajouté", "projets ajoutés")}` : "Aucun nouveau projet"}${identiques ? `, ${nb(identiques, "projet déjà identique", "projets déjà identiques")}` : ""}</li>
          <li>${a.photos.nouvelles ? nb(a.photos.nouvelles, "photo ajoutée", "photos ajoutées") : "Aucune nouvelle photo"}${a.photos.renommees.length ? `, dont ${a.photos.renommees.length} sous un autre nom, car une photo différente le porte déjà ici` : ""}</li>
          ${ajouts ? `<li>${nb(ajouts, "élément ajouté", "éléments ajoutés")} aux idées, séries, modèles et favoris</li>` : ""}
          ${illisibles.length ? `<li class="sauv-attention">${nb(illisibles.length, "projet illisible", "projets illisibles")} dans la sauvegarde : ${illisibles.map((p) => esc(p.slug)).join(", ")}</li>` : ""}
        </ul>
        ${c.length ? `<h3>${c.length > 1 ? `${c.length} projets demandent un choix` : "Un projet demande un choix"}</h3>
          ${c.length > 2 ? `<div class="sauv-tous"><button class="btn petit" data-tous="garder">Tout garder d'ici</button><button class="btn petit" data-tous="archive">Tout prendre de la sauvegarde</button></div>` : ""}${c.map(ligneConflit).join("")}` : ""}
        ${differents.length ? `<label class="sauv-choix"><input type="checkbox" id="sauv-biblio"><span><b>Prendre aussi ${differents.length > 1 ? `les ${differents.length} éléments modifiés` : "l'élément modifié"} de la sauvegarde</b><small>Sans cela, les vôtres restent : ${esc(differents.slice(0, 6).join(", "))}${differents.length > 6 ? "…" : ""}</small></span></label>` : ""}
      </div>
      <div data-pour="remplacer"${mode === "remplacer" ? "" : " hidden"}><p class="sauv-avis">Tout ce qui est ici et pas dans la sauvegarde disparaît du studio, projets publiés compris.${a.avecExports ? "" : " Les images exportées aussi : vous pourrez les exporter de nouveau."}</p></div>
      <p class="doux">L'état actuel est d'abord sauvegardé : vous pourrez revenir en arrière depuis cette page.</p>
      <div class="sauv-actions"><button class="btn ${mode === "remplacer" ? "danger" : "principal"}" data-importer>${mode === "remplacer" ? "Tout remplacer" : "Fusionner"}</button><button class="btn" data-annuler>Annuler</button></div></section>`;
  }
  function htmlBilan() {
    const b = bilan, lignes = [];
    if (b.mode === "fusionner") {
      const p = b.projets, bib = Object.values(b.bibliotheque).reduce((n, x) => n + x.ajoutes + x.remplaces, 0);
      if (p.ajoutes.length) lignes.push(nb(p.ajoutes.length, "projet ajouté", "projets ajoutés"));
      if (p.remplaces.length) lignes.push(`${nb(p.remplaces.length, "projet repris", "projets repris")} de la sauvegarde`);
      if (p.copies.length) lignes.push(`${nb(p.copies.length, "projet importé", "projets importés")} à côté du vôtre`);
      if (p.gardes.length) lignes.push(`${nb(p.gardes.length, "projet gardé", "projets gardés")} comme ici`);
      if (b.photos.ajoutees) lignes.push(nb(b.photos.ajoutees, "photo ajoutée", "photos ajoutées"));
      if (bib) lignes.push(`${nb(bib, "élément repris", "éléments repris")} dans les idées, séries, modèles et favoris`);
      if (b.versions) lignes.push(nb(b.versions, "révision ajoutée", "révisions ajoutées"));
      if (b.releves) lignes.push(nb(b.releves, "relevé Instagram ajouté", "relevés Instagram ajoutés"));
      if (b.corbeille) lignes.push(`${nb(b.corbeille, "élément ajouté", "éléments ajoutés")} à la corbeille`);
      if (!lignes.length) lignes.push("Tout était déjà là : rien n'a changé.");
    } else lignes.push(`Le studio est dans l'état de la sauvegarde : ${nb(b.contenu?.projets ?? 0, "projet")}, ${nb(b.contenu?.photos ?? 0, "photo")}.`);
    return `<section class="sauv-import" role="status"><h2>${b.mode === "fusionner" ? "Fusion terminée" : "Données remplacées"}</h2><ul class="sauv-resume">${lignes.map((l) => `<li>${l}</li>`).join("")}</ul>
      ${b.misDeCote ? `<p class="doux">Des fichiers que le studio ne connaît pas ont été mis de côté dans ${esc(b.misDeCote)}.</p>` : ""}
      <p class="doux">Pour revenir en arrière, restaurez la sauvegarde « avant import » ci-dessous avec « Tout remplacer ».</p>
      <div class="sauv-actions"><button class="btn" data-fermer-bilan>Fermer</button></div></section>`;
  }

  // ---------- Page ----------

  function ligne(x) {
    const c = x.contenu ?? {};
    return `<li class="version"><div class="version-infos"><b>${quand(x.cree)}${x.avantImport ? ` <i class="sauv-type">avant import</i>` : ""}</b>
      <span>${x.erreur ? `<em class="sauv-attention">${esc(x.erreur)}</em>` : `${nb(c.projets ?? 0, "projet")}, ${nb(c.photos ?? 0, "photo")}, ${nb(c.versions ?? 0, "révision")}${x.avecExports ? ", images exportées" : ""}`}</span><small>${poidsLisible(x.taille)}${x.par && x.par !== "humain" ? ` · par ${esc(x.par)}` : ""}</small></div>
      <div class="version-actions">${x.erreur ? "" : `<button class="btn petit" data-restaurer="${esc(x.nom)}">Restaurer…</button><button class="btn petit" data-telecharger="${esc(x.nom)}">Télécharger</button>`}<button class="btn petit danger" data-supprimer="${esc(x.nom)}" data-quand="${quand(x.cree)}">Supprimer</button></div></li>`;
  }
  function rendre() {
    if (!el?.isConnected) return;
    $("#sauv-etat", el).innerHTML = etat.derniere ? `Dernière sauvegarde : <b class="${etat.rappel ? "sauv-attention" : ""}">${ageSauvegarde(etat.jours)}</b>` : `<b class="sauv-attention">Aucune sauvegarde pour l'instant</b>`;
    $$("[data-creer-sauvegarde], #sauv-exports, #sauv-fichier", el).forEach((b) => (b.disabled = !!occupe));
    $("#sauv-zone", el).innerHTML = occupe ? `<p class="charge" role="status">${esc(occupe)}</p>` : bilan ? htmlBilan() : analyse ? htmlAnalyse() : "";
    $("#sauv-depot", el).hidden = !!(occupe || analyse);
    $("#sauv-liste", el).innerHTML = etat.sauvegardes.length ? `<ul class="versions">${etat.sauvegardes.map(ligne).join("")}</ul>` : `<p class="vide">Vos sauvegardes apparaîtront ici.</p>`;
  }
  async function charger() {
    etat = await api("sauvegardes");
    if (!el?.isConnected) return;
    // Des choix en cours ne sont pas effacés par une mise à jour
    if (analyse && !occupe && $(".sauv-import", el)) return;
    rendre();
  }

  const lireFichier = (f) => {
    if (!f) return;
    if (!/\.zip$/i.test(f.name)) return toast("Choisissez une sauvegarde du studio, un fichier .zip.");
    avecOccupation("Lecture et vérification de la sauvegarde…", async () => {
      await oublier();
      analyse = await api("sauvegardes/analyser", { method: "POST", headers: { "content-type": "application/zip", "x-auteur": "humain" }, body: f });
    });
  };
  const oublier = async () => {
    const a = analyse?.archive;
    analyse = bilan = null;
    mode = "fusionner";
    if (a) await envoyer("sauvegardes/annuler", "POST", { archive: a }).catch(() => {});
  };
  async function importer() {
    const choix = Object.fromEntries($$(".sauv-conflit", el).map((f) => [f.dataset.projet, $("input:checked", f).value]));
    const corps = { archive: analyse.archive, mode, ...(mode === "fusionner" ? { choix, bibliotheque: $("#sauv-biblio", el)?.checked ? "archive" : "garder" } : {}) };
    if (mode === "remplacer" && !confirm(`Remplacer toutes les données du studio par celles du ${quand(analyse.cree)} ? L'état actuel sera d'abord sauvegardé.`)) return;
    avecOccupation("Sauvegarde de l'état actuel, puis import…", async () => {
      bilan = await envoyer("sauvegardes/importer", "POST", corps);
      analyse = null;
      etat = await api("sauvegardes");
    });
  }

  function construire(zone) {
    el = zone;
    el.innerHTML = `<div class="page-tete"><h1>Sauvegardes</h1></div>
      <p class="aide-plan">Une sauvegarde contient tout : projets et groupes, photos, idées, séries, modèles, favoris, historique des révisions et corbeille. Gardez-la ailleurs que sur cet ordinateur, ou servez-vous-en pour déplacer le studio sur un autre poste.</p>
      <div class="sauv-creer"><p id="sauv-etat"></p><div><button class="btn principal" data-creer-sauvegarde>Sauvegarder et télécharger</button><label class="bascule"><input type="checkbox" id="sauv-exports"> Avec les images exportées</label></div></div>
      <div id="sauv-zone"></div>
      <label class="depot sauv-depot" id="sauv-depot" tabindex="0"><input type="file" id="sauv-fichier" accept=".zip" hidden><b>Importer une sauvegarde</b><span>Cliquez ou déposez un fichier .zip. Rien ne change avant votre confirmation.</span></label>
      <h2>Dans le dossier instagram/sauvegardes</h2><p class="doux">Les 5 plus récentes sont gardées, ainsi que les 3 dernières faites avant un import.</p>
      <div id="sauv-liste"></div>`;
    $("#sauv-fichier", el).onchange = (e) => {
      lireFichier(e.target.files[0]);
      e.target.value = "";
    };
    $("#sauv-depot", el).onkeydown = (e) => ["Enter", " "].includes(e.key) && (e.preventDefault(), $("#sauv-fichier", el).click());
    el.ondragover = (e) => {
      if (!e.dataTransfer?.types.includes("Files")) return;
      e.preventDefault();
      $("#sauv-depot", el).classList.add("survol");
    };
    el.ondragleave = (e) => !el.contains(e.relatedTarget) && $("#sauv-depot", el).classList.remove("survol");
    el.ondrop = (e) => {
      e.preventDefault();
      $("#sauv-depot", el).classList.remove("survol");
      if (!occupe) lireFichier(e.dataTransfer.files[0]);
    };
    el.onchange = (e) => {
      if (e.target.name !== "mode") return;
      mode = e.target.value;
      $$("[data-pour]", el).forEach((x) => (x.hidden = x.dataset.pour !== mode));
      const b = $("[data-importer]", el);
      b.textContent = mode === "remplacer" ? "Tout remplacer" : "Fusionner";
      b.className = `btn ${mode === "remplacer" ? "danger" : "principal"}`;
    };
    el.onclick = async (e) => {
      const b = e.target.closest("button");
      if (!b || occupe) return;
      const d = b.dataset;
      if ("creerSauvegarde" in d)
        avecOccupation("Sauvegarde en cours…", async () => {
          const r = await sauvegarder({ exports: $("#sauv-exports", el).checked });
          etat = await api("sauvegardes");
          toast(r.ignores.length ? `Sauvegarde créée. ${nb(r.ignores.length, "fichier inconnu laissé", "fichiers inconnus laissés")} de côté : ${r.ignores.slice(0, 3).join(", ")}` : "Sauvegarde créée et téléchargée", null, r.ignores.length ? 9000 : 3000);
        });
      else if (d.telecharger) telecharger(d.telecharger);
      else if (d.restaurer) {
        avecOccupation("Lecture et vérification de la sauvegarde…", async () => {
          await oublier();
          analyse = await envoyer("sauvegardes/analyser", "POST", { archive: d.restaurer });
        }).then(() => $("#sauv-zone", el)?.scrollIntoView({ block: "start", behavior: "smooth" }));
      } else if (d.supprimer) {
        if (!confirm(`Supprimer la sauvegarde du ${d.quand} de cet ordinateur ? Cette action est sans retour.`)) return;
        await api(`sauvegardes/${d.supprimer}`, { method: "DELETE", headers: { "x-auteur": "humain" } }).catch((err) => toast(err.message));
        if (analyse?.archive === d.supprimer) await oublier();
        etat = await api("sauvegardes");
        rendre();
      } else if (d.tous) $$(".sauv-conflit", el).forEach((f) => ($(`input[value="${d.tous}"]`, f).checked = true));
      else if ("importer" in d) importer();
      else if ("annuler" in d || "fermerBilan" in d) {
        await oublier();
        rendre();
      }
    };
    rendre();
  }
  return { construire, charger };
}
