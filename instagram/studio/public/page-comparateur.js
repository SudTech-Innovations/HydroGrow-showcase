// Page « Comparateur » (CRE-10) : demander plusieurs ébauches d'un même sujet, les comparer, puis
// ne créer que celles qu'on retient.
import { FORMATS, MODELES } from "./modeles.js";
import { NOMBRE_MAX, projetDe } from "./comparateur.js";
import { $, $$, api, ecrireLocal, envoyer, esc, lireLocal, ouvrirModale, toast, vignette } from "./outils.js";

const nb = (n, mot) => `${n} ${mot}${n > 1 ? "s" : ""}`;

// studio = { ia() → présence d'une IA ou undefined, ouvrir(slug), groupe(), redessiner(), source }
export function pageComparateur(studio) {
  let liste = [];
  const retenues = new Map(); // comparaison → Set des propositions cochées
  const places = new Map(); // proposition → diapo affichée
  let ensemble = lireLocal("comparateur-ensemble", "0") === "1";
  const choisies = (id) => retenues.get(id) ?? (retenues.set(id, new Set()), retenues.get(id));
  const place = (p) => Math.min(places.get(p.id) ?? 0, p.diapos.length - 1);

  function construire(el) {
    el.innerHTML = `<div class="page-tete"><h1>Comparateur</h1></div>
      <p class="aide-plan">Voyez un même sujet sous plusieurs formes avant de choisir. Aucun projet n'est créé tant que vous n'avez rien retenu.</p>
      <form class="cmp-form">
        <label class="champ cmp-sujet"><span>Sujet</span><input name="sujet" maxlength="200" required placeholder="Ex. Pourquoi le pH monte tout seul"></label>
        <label class="champ"><span>Format</span><select name="format">${Object.entries(FORMATS).map(([k, f]) => `<option value="${k}">${f.nom.split(" · ")[0]}</option>`).join("")}</select></label>
        <label class="champ"><span>Propositions</span><input type="number" name="nombre" min="2" max="${NOMBRE_MAX}" value="4"></label>
        <label class="champ cmp-consigne"><span>Précisions pour l'IA <em>facultatif</em></span><input name="consigne" maxlength="600" placeholder="Ex. pour des débutants, ton léger, au moins une version avec photo"></label>
        <div class="cmp-envoi"><button class="btn principal" value="ia">Demander à l'IA</button><button class="btn" value="studio" title="Huit mises en page du studio, avec votre sujet. Les textes restent à écrire.">Mises en page sans IA</button></div>
      </form>
      <div id="comparaisons"></div>`;
    $("form", el).onsubmit = async (e) => {
      e.preventDefault();
      const f = e.target, ia = e.submitter?.value !== "studio";
      const boutons = $$("button", f);
      boutons.forEach((b) => (b.disabled = true));
      try {
        await envoyer("comparaisons", "POST", { sujet: f.sujet.value, consigne: f.consigne.value, format: f.format.value, nombre: Number(f.nombre.value), ia });
        f.sujet.value = f.consigne.value = "";
        await charger();
        if (ia) toast(studio.ia() ? `Demande envoyée à ${studio.ia().qui}` : "Demande enregistrée : demandez à Claude de « traiter les demandes du studio ».", null, 6000);
      } catch (err) {
        toast(err.message);
      }
      boutons.forEach((b) => (b.disabled = false));
    };
    $("#comparaisons", el).onclick = clic;
    $("#comparaisons", el).onchange = (e) => {
      const c = comparaisonDe(e.target);
      if (e.target.dataset.retenir) {
        choisies(c.id)[e.target.checked ? "add" : "delete"](e.target.dataset.retenir);
        rendre();
        $(`[data-retenir="${e.target.dataset.retenir}"]`)?.focus();
      }
      if (e.target.matches("[data-ensemble]")) ecrireLocal("comparateur-ensemble", (ensemble = e.target.checked) ? "1" : "0");
    };
  }

  const comparaisonDe = (el) => liste.find((c) => c.id === el.closest("[data-comparaison]")?.dataset.comparaison);

  function carte(c, p) {
    const i = place(p), n = p.diapos.length, oui = choisies(c.id).has(p.id);
    return `<article class="cmp-carte${oui ? " retenue" : ""}" data-proposition="${esc(p.id)}">
      <button class="cmp-image" data-grand title="Voir en grand" aria-label="Voir « ${esc(p.nom)} » en grand">${vignette(projetDe(c, p), i, 300)}</button>
      <div class="cmp-nav"><button class="btn icone" data-pas="-1" aria-label="Diapo précédente"${i ? "" : " disabled"}>‹</button><span>${i + 1} / ${n}</span><button class="btn icone" data-pas="1" aria-label="Diapo suivante"${i < n - 1 ? "" : " disabled"}>›</button></div>
      <div class="cmp-infos"><b>${esc(p.nom)}</b>${p.angle ? `<p>${esc(p.angle)}</p>` : ""}<small>${esc(p.auteur === "humain" ? "Vous" : p.auteur)}</small></div>
      <div class="cmp-pied"><label><input type="checkbox" data-retenir="${esc(p.id)}"${oui ? " checked" : ""}> Retenir</label><button class="btn lien" data-ecarter title="Retirer cette proposition">Écarter</button></div></article>`;
  }

  function bloc(c) {
    const k = choisies(c.id);
    for (const id of k) if (!c.propositions.some((p) => p.id === id)) k.delete(id);
    const recues = c.propositions.length, manque = Math.max(1, c.nombre - recues);
    const ia = studio.ia();
    const studioSeul = c.propositions.some((p) => k.has(p.id) && p.auteur === "Studio");
    return `<section class="cmp" data-comparaison="${esc(c.id)}">
      <div class="cmp-tete"><div><h2>${esc(c.sujet)}</h2><small>${esc(FORMATS[c.format].nom.split(" · ")[0])}${c.consigne ? ` · ${esc(c.consigne)}` : ""}</small></div><button class="btn lien" data-abandonner>Abandonner</button></div>
      ${c.demande ? `<p class="attente"><span class="charge"></span><span>${recues ? `${nb(recues, "proposition")} sur ${c.nombre}. ` : ""}${ia ? `${esc(ia.qui)} ${manque > 1 ? `préparera ${recues ? "les suivantes" : "les ébauches"}` : "préparera la suivante"} à sa prochaine action.` : "Aucune IA connectée : demandez à Claude de « traiter les demandes du studio »."}</span><button class="btn lien" data-arreter>Ne plus attendre</button></p>` : ""}
      ${recues ? `${recues > 1 ? `<label class="bascule"><input type="checkbox" data-ensemble${ensemble ? " checked" : ""}> Faire défiler toutes les propositions ensemble</label>` : ""}<div class="cmp-cartes">${c.propositions.map((p) => carte(c, p)).join("")}</div>` : c.demande ? "" : `<p class="vide petit">Aucune proposition.</p>`}
      <div class="cmp-actions">
        ${recues ? `<button class="btn principal" data-creer="1"${k.size ? "" : " disabled"}>${k.size > 1 ? `Créer les ${k.size} projets retenus` : "Créer le projet retenu"}</button><label class="bascule"><input type="checkbox" data-finition checked> Les faire mettre au propre par l'IA</label>` : ""}
        ${!c.demande && recues < NOMBRE_MAX ? `<button class="btn" data-autres="ia">Demander 2 autres à l'IA</button><button class="btn" data-autres="studio">${recues ? "Autres mises en page" : "Mises en page sans IA"}</button>` : ""}
      </div>
      ${recues ? `<p class="aide-onglet">${k.size ? `${recues - k.size ? `À la création, ${recues - k.size > 1 ? `les ${recues - k.size} autres propositions disparaissent` : "l'autre proposition disparaît"} sans laisser de fichier. ` : ""}${studioSeul ? "Les mises en page du studio ont des textes « À compléter »." : ""}` : "Cochez « Retenir » sur celles qui vous plaisent."}</p>` : ""}
    </section>`;
  }

  function rendre() {
    const el = $("#comparaisons");
    if (!el) return;
    const finition = new Map($$("[data-finition]", el).map((x) => [x.closest("[data-comparaison]").dataset.comparaison, x.checked]));
    el.innerHTML = [...liste].reverse().map(bloc).join("");
    for (const x of $$("[data-finition]", el)) x.checked = finition.get(x.closest("[data-comparaison]").dataset.comparaison) ?? true;
  }

  async function charger() {
    liste = await api("comparaisons");
    rendre();
    studio.redessiner(liste.length);
  }

  function avancer(c, p, pas) {
    for (const x of ensemble ? c.propositions : [p]) places.set(x.id, Math.max(0, Math.min(x.diapos.length - 1, place(x) + pas)));
  }

  async function clic(e) {
    const c = comparaisonDe(e.target);
    if (!c) return;
    const p = c.propositions.find((x) => x.id === e.target.closest("[data-proposition]")?.dataset.proposition);
    const quoi = (s) => e.target.closest(`[data-${s}]`);
    const chemin = `comparaisons/${encodeURIComponent(c.id)}`;
    try {
      if (p && quoi("pas")) {
        const pas = quoi("pas").dataset.pas;
        avancer(c, p, Number(pas));
        rendre();
        return $(`[data-proposition="${p.id}"] [data-pas="${pas}"]`)?.focus();
      }
      if (p && quoi("grand")) return grand(c, p);
      if (p && quoi("ecarter")) await envoyer(`${chemin}/ecarter`, "POST", { proposition: p.id });
      else if (quoi("arreter")) await envoyer(`${chemin}/traiter`, "POST", {});
      else if (quoi("abandonner")) {
        if (c.propositions.length && !confirm(`Abandonner la comparaison « ${c.sujet} » ? Ses propositions seront effacées.`)) return;
        await api(chemin, { method: "DELETE", headers: { "x-auteur": "humain" } });
      } else if (quoi("autres")) await envoyer(`${chemin}/autres`, "POST", { nombre: 2, ia: quoi("autres").dataset.autres === "ia" });
      else if (quoi("creer")) {
        const b = quoi("creer");
        b.disabled = true;
        const finition = $("[data-finition]", b.parentElement).checked;
        const r = await envoyer(`${chemin}/retenir`, "POST", { propositions: [...choisies(c.id)], finition, groupe: studio.groupe(), source: studio.source });
        retenues.delete(c.id);
        if (r.crees.length === 1) {
          if (finition && !studio.ia()) toast("Projet créé. Pour la mise au propre, demandez à Claude de « traiter les demandes du studio ».", null, 7000);
          return studio.ouvrir(r.crees[0].projet);
        }
        toast(`${r.crees.length} projets créés`, { libelle: "Ouvrir le premier", fn: () => studio.ouvrir(r.crees[0].projet) }, 8000);
      } else return;
    } catch (err) {
      toast(err.message, null, 5000);
    }
    await charger();
  }

  // Une proposition en grand, et les voisines d'un clic
  function grand(c, depart) {
    let p = depart, i = place(p);
    const corps = ouvrirModale(c.sujet, "<div></div>").firstElementChild;
    corps.tabIndex = -1;
    const f = FORMATS[c.format];
    const larg = Math.round(Math.min(520, (Math.min(innerHeight, 1100) - 250) * (f.l / f.h)));
    const afficher = () => {
      const projet = projetDe(c, p);
      const k = c.propositions.indexOf(p);
      corps.innerHTML = `<div class="cmp-grand">
        <div class="cmp-scene"><button class="btn icone" data-g="-1" aria-label="Diapo précédente"${i ? "" : " disabled"}>‹</button>${vignette(projet, i, larg)}<button class="btn icone" data-g="1" aria-label="Diapo suivante"${i < p.diapos.length - 1 ? "" : " disabled"}>›</button></div>
        <div class="cmp-cote"><div class="vues">${c.propositions.map((x, j) => `<button class="puce" data-p="${j}" aria-pressed="${j === k}">${esc(x.nom)}</button>`).join("")}</div>
          ${p.angle ? `<p>${esc(p.angle)}</p>` : ""}
          <div class="cmp-bande">${p.diapos.map((d, j) => `<button data-i="${j}" aria-current="${j === i}" title="${esc(MODELES[d.modele].nom)}">${vignette(projet, j, 84)}</button>`).join("")}</div>
          ${p.legende?.texte ? `<details><summary>Légende proposée</summary><p class="cmp-legende">${esc(p.legende.texte)}</p></details>` : ""}
          <label class="bascule"><input type="checkbox" data-r${choisies(c.id).has(p.id) ? " checked" : ""}> Retenir cette proposition</label></div></div>`;
    };
    const aller = (n) => ((i = Math.max(0, Math.min(p.diapos.length - 1, n))), places.set(p.id, i), afficher(), corps.focus());
    corps.onclick = (e) => {
      const lire = (a) => e.target.closest(`[data-${a}]`)?.dataset[a];
      if (lire("g")) aller(i + Number(lire("g")));
      else if (lire("i")) aller(Number(lire("i")));
      else if (lire("p")) (p = c.propositions[Number(lire("p"))]), aller(place(p));
    };
    corps.onchange = (e) => e.target.matches("[data-r]") && (choisies(c.id)[e.target.checked ? "add" : "delete"](p.id), rendre());
    corps.onkeydown = (e) => (e.key === "ArrowLeft" ? aller(i - 1) : e.key === "ArrowRight" && aller(i + 1));
    $("#modale").addEventListener("close", rendre, { once: true });
    afficher();
    corps.focus();
  }

  return { construire, charger };
}
