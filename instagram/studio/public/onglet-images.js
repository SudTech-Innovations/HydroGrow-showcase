// Onglet « Images IA » (CRE-07) : un prompt à coller dans Gemini pour la diapo affichée, rédigé par
// l'IA connectée ou composé sur place, puis l'image obtenue posée sur la diapo.
import { importerFichiers } from "./page-medias.js";
import { AMBIANCES, CHOIX_VIDES, COULEURS, EVITER, POSITIONS, RATIOS, STYLES, champPhoto, champsDecor, positionConseillee, positionsPossibles, promptBase, ratioConseille, texteDemande } from "./images-ia.js";
import { CHAMPS_DECOR, valeursParDefaut } from "./modeles.js";
import { $, api, envoyer, esc, toast } from "./outils.js";

// studio : { projet(), diapo(), modifier(fn, options), demander(type, consigne, plus), choisirImage(actuelle, fn), ia() }
export function ongletImages(studio) {
  const el = $("#onglet-images");
  const formulaires = new Map(); // choix du mode manuel, par diapo (gardés tant que la page est ouverte)
  let mode = "auto";
  try { mode = localStorage.getItem("studio-images-ia") === "manuel" ? "manuel" : "auto"; } catch {}

  const choix = () => {
    const d = studio.diapo();
    const cle = `${studio.projet().slug}/${d.id}`;
    if (!formulaires.has(cle)) formulaires.set(cle, structuredClone(CHOIX_VIDES));
    return formulaires.get(cle);
  };
  const choixActifs = () => (mode === "manuel" ? choix() : CHOIX_VIDES);
  const demande = () => (studio.projet().demandes ?? []).find((x) => x.type === "image" && x.diapo === studio.diapo().id);
  const prompts = () => (studio.projet().prompts ?? []).filter((x) => x.diapo === studio.diapo().id).reverse();
  const positionVoulue = () => {
    const d = studio.diapo();
    const p = (mode === "manuel" && choix().position) || prompts()[0]?.position || positionConseillee(d);
    return positionsPossibles(d).includes(p) ? p : positionConseillee(d);
  };

  const options = (o, v, vide) => `<option value="">${vide}</option>${Object.entries(o).map(([k, n]) => `<option value="${k}" ${k === v ? "selected" : ""}>${Array.isArray(n) ? n[0] : n}</option>`).join("")}`;
  const liste = (id, label, o, v, vide = "Au choix de l'IA") => `<label class="champ"><span>${label}</span><select id="ia-${id}" data-choix="${id}">${options(o, v, vide)}</select></label>`;
  const encadre = (texte, { titre, action = "", id, classe = "" }) => `<div class="encadre ${classe}"><div class="encadre-tete"><b>${titre}</b>${action}<button class="btn petit" data-copier="${id}">Copier</button></div><pre id="${id}" tabindex="0">${esc(texte)}</pre></div>`;

  function formulaire() {
    const p = studio.projet(), d = studio.diapo(), c = choix();
    const positions = Object.fromEntries(positionsPossibles(d).map((k) => [k, POSITIONS[k]]));
    return `
      <label class="champ"><span>Sujet</span><input id="ia-sujet" data-choix="sujet" maxlength="300" value="${esc(c.sujet)}" placeholder="Ex. : racines blanches d'un basilic dans l'eau"></label>
      <div class="deux">${liste("position", "Position", positions, c.position)}${liste("style", "Style", STYLES, c.style)}</div>
      <div class="deux">${liste("ambiance", "Ambiance et lumière", AMBIANCES, c.ambiance)}${liste("format", "Format", Object.fromEntries(Object.keys(RATIOS).map((r) => [r, r])), c.format, `Auto (${ratioConseille(p, positionVoulue())})`)}</div>
      <div class="champ"><span>Couleurs à privilégier</span><div class="puces">${Object.entries(COULEURS).map(([k, [n, hex]]) => `<button class="puce" data-bascule="couleurs:${k}" aria-pressed="${c.couleurs.includes(k)}"><i class="pastille-couleur" style="background:${hex}"></i>${n}</button>`).join("")}</div></div>
      <div class="champ"><span>À éviter</span><div class="puces">${Object.entries(EVITER).map(([k, [n]]) => `<button class="puce" data-bascule="eviter:${k}" aria-pressed="${c.eviter.includes(k)}">${n}</button>`).join("")}</div></div>
      <small class="aide-onglet">Les champs laissés vides sont complétés par l'IA.</small>
      ${encadre(texteDemande(p, d, c), { titre: "Demande pour Claude Code", id: "ia-demande", classe: "discret" })}`;
  }

  function blocPrompt() {
    const l = prompts(), dem = demande(), ia = studio.ia();
    const attente = dem ? `<p class="attente"><span class="charge"></span><span>Demande envoyée à l'IA. ${ia ? "Elle y répondra à sa prochaine action." : "Aucune IA connectée : dites à Claude de « traiter les demandes du studio »."}</span><button class="btn lien" data-annuler-image="${esc(dem.id)}">Annuler</button></p>` : "";
    const base = encadre(promptBase(studio.projet(), studio.diapo(), choixActifs()), { titre: "Prompt de base", id: "ia-base" });
    if (!l.length) return `${attente}${base}<small class="aide-onglet">Composé tout de suite par le studio, d'après la diapo et la charte. Celui de l'IA le remplacera.</small>`;
    const carte = (x) => encadre(x.texte, { titre: `Prompt de ${esc(x.auteur)}${x.position ? ` <span class="doux">· ${esc(POSITIONS[x.position] ?? "")}</span>` : ""}`, id: `ia-p-${esc(x.id)}`, action: `<button class="btn lien" data-retirer-prompt="${esc(x.id)}" title="Supprimer ce prompt">Supprimer</button>` });
    return `${attente}${carte(l[0])}
      <details class="anciens"><summary>${l.length > 1 ? `Prompt de base et ${l.length - 1} prompt${l.length > 2 ? "s" : ""} précédent${l.length > 2 ? "s" : ""}` : "Prompt de base"}</summary>${base}${l.slice(1).map(carte).join("")}</details>`;
  }

  function blocDecor() {
    const d = studio.diapo(), v = { ...valeursParDefaut(d.modele), ...d.champs };
    const pos = positionVoulue();
    const reglages = v.decorImage
      ? `<div class="champ"><span>Décor posé <em><button class="btn lien" data-retirer-decor>Retirer</button></em></span><div class="choix-image"><span class="mini-photo" style="background-image:url('${encodeURI(v.decorImage)}')"></span><div><code title="${esc(v.decorImage)}">${esc(v.decorImage)}</code></div></div></div>
        ${CHAMPS_DECOR.filter((c) => c.type !== "image" && !(c.id === "decorTaille" && v.decorPosition === "fond")).map((c) =>
          c.type === "choix"
            ? `<label class="champ"><span>${c.label}</span><select data-champ="${c.id}">${Object.entries(c.options).map(([k, n]) => `<option value="${k}" ${k === v[c.id] ? "selected" : ""}>${n}</option>`).join("")}</select>${c.id === "decorFusion" ? "<small>« Fond uni effacé » fait disparaître un fond noir, ou blanc sur une diapo brume.</small>" : ""}</label>`
            : `<label class="champ"><span>${c.label}<em>${v[c.id]}</em></span><input type="range" min="${c.min}" max="${c.max}" data-champ="${c.id}" value="${v[c.id]}"></label>`).join("")}`
      : "";
    return `<h3 class="titre-bloc">Poser l'image obtenue</h3>
      <label class="champ"><span>Où la poser</span><select id="ia-pose">${positionsPossibles(d).map((k) => `<option value="${k}" ${k === pos ? "selected" : ""}>${POSITIONS[k]}</option>`).join("")}</select></label>
      <label class="depot" id="ia-depot">Glissez l'image ici ou <u>parcourez</u> (jpg, png, webp). Elle est aussi rangée dans la médiathèque.<input type="file" accept="image/png,image/jpeg,image/webp,image/avif" hidden></label>
      <button class="btn" data-mediatheque>Choisir dans la médiathèque</button>
      ${reglages}`;
  }

  function rendre() {
    const p = studio.projet(), d = p && studio.diapo();
    if (!d) return (el.innerHTML = "");
    const ouverts = !!$(".anciens", el)?.open;
    el.innerHTML = `
      <p class="aide-onglet">Un prompt à coller dans Gemini pour illustrer la diapo ${p.diapos.indexOf(d) + 1}, puis l'image à poser ici.</p>
      <div class="puces"><button class="puce" data-mode-ia="auto" aria-pressed="${mode === "auto"}">Automatique</button><button class="puce" data-mode-ia="manuel" aria-pressed="${mode === "manuel"}">Je choisis</button></div>
      ${mode === "manuel" ? formulaire() : ""}
      ${demande() ? "" : `<button class="btn principal" data-demander-image>${prompts().length ? "Demander un autre prompt à l'IA" : "Rédiger le prompt avec l'IA"}</button>`}
      <div id="ia-prompts" class="onglet">${blocPrompt()}</div>
      <a class="btn lien" href="https://gemini.google.com/app" target="_blank" rel="noopener noreferrer">Ouvrir Gemini ↗</a>
      <hr class="separateur">
      ${blocDecor()}`;
    if (ouverts && $(".anciens", el)) $(".anciens", el).open = true;
  }

  function poser(url, position) {
    const d = studio.diapo();
    studio.modifier(() => Object.assign(d.champs, champsDecor(d, url, position)), { inspecteur: true });
    toast(position === "photo" ? "Photo de la diapo remplacée" : `Décor posé : ${POSITIONS[position].toLowerCase()}`);
  }

  async function importer(f) {
    if (!f) return;
    const slug = studio.projet().slug, id = studio.diapo().id, position = $("#ia-pose", el).value;
    try {
      const [url] = await importerFichiers([f], { projet: slug });
      if (!url) return;
      const deja = (await api("medias").catch(() => [])).find((m) => m.url === url)?.etiquettes ?? [];
      await envoyer("medias/etiquettes", "PUT", { url, etiquettes: [...deja, "image ia"] }).catch(() => {});
      // La personne a pu changer de diapo pendant l'envoi : l'image reste dans la médiathèque
      if (studio.projet()?.slug !== slug || studio.diapo()?.id !== id) return toast("Image rangée dans la médiathèque.");
      poser(url, position);
    } catch (e) {
      toast(e.message);
    }
  }

  // Les textes suivent la saisie sans redessiner le formulaire
  function majTextes() {
    const c = choix();
    $("#ia-demande", el).textContent = texteDemande(studio.projet(), studio.diapo(), c);
    const b = $("#ia-base", el);
    if (b) b.textContent = promptBase(studio.projet(), studio.diapo(), c);
  }

  el.addEventListener("input", (e) => {
    const t = e.target;
    if (t.dataset.choix) {
      choix()[t.dataset.choix] = t.value;
      return t.dataset.choix === "position" ? (rendre(), $("#ia-position", el).focus()) : majTextes();
    }
    if (!t.dataset.champ) return;
    const d = studio.diapo();
    if (t.type === "range") t.previousElementSibling.querySelector("em").textContent = t.value;
    studio.modifier(() => {
      // Un coin, un bandeau et un fond n'ont pas les mêmes réglages : on reprend ceux de la position
      if (t.dataset.champ === "decorPosition") Object.assign(d.champs, champsDecor(d, d.champs.decorImage, t.value));
      else d.champs[t.dataset.champ] = t.type === "range" ? Number(t.value) : t.value;
    }, { inspecteur: t.type !== "range" });
  });
  el.addEventListener("change", (e) => {
    if (e.target.type !== "file") return;
    importer(e.target.files[0]);
    e.target.value = "";
  });
  const surDepot = (e) => e.target.closest?.("#ia-depot");
  el.addEventListener("dragover", (e) => surDepot(e) && (e.preventDefault(), surDepot(e).classList.add("survol")));
  el.addEventListener("dragleave", (e) => surDepot(e)?.classList.remove("survol"));
  el.addEventListener("drop", (e) => surDepot(e) && (e.preventDefault(), surDepot(e).classList.remove("survol"), importer(e.dataTransfer.files[0])));

  el.addEventListener("click", async (e) => {
    const sur = (s) => e.target.closest(s);
    const copier = sur("[data-copier]")?.dataset.copier;
    if (copier) {
      try {
        await navigator.clipboard.writeText(document.getElementById(copier).textContent);
        toast(copier === "ia-demande" ? "Demande copiée : collez-la dans Claude Code" : "Prompt copié : collez-le dans Gemini");
      } catch {
        getSelection().selectAllChildren(document.getElementById(copier));
        toast("Copie refusée par le navigateur : le texte est sélectionné, faites Ctrl+C.");
      }
      return;
    }
    const m = sur("[data-mode-ia]")?.dataset.modeIa;
    if (m) {
      mode = m;
      try { localStorage.setItem("studio-images-ia", m); } catch {}
      return rendre();
    }
    const b = sur("[data-bascule]")?.dataset.bascule;
    if (b) {
      const [cle, v] = b.split(":");
      const l = choix()[cle];
      l.includes(v) ? l.splice(l.indexOf(v), 1) : l.push(v);
      sur("[data-bascule]").setAttribute("aria-pressed", l.includes(v));
      return majTextes();
    }
    if (sur("[data-demander-image]")) {
      studio.demander("image", "", { diapo: studio.diapo().id, mode, choix: structuredClone(choixActifs()) });
      return rendre();
    }
    const annuler = sur("[data-annuler-image]")?.dataset.annulerImage;
    if (annuler) return studio.modifier(() => (studio.projet().demandes = studio.projet().demandes.filter((x) => x.id !== annuler))), rendre();
    const retirer = sur("[data-retirer-prompt]")?.dataset.retirerPrompt;
    if (retirer) return studio.modifier(() => (studio.projet().prompts = studio.projet().prompts.filter((x) => x.id !== retirer))), rendre();
    if (sur("[data-retirer-decor]")) return studio.modifier(() => (studio.diapo().champs.decorImage = ""), { inspecteur: true });
    if (sur("[data-mediatheque]")) {
      const d = studio.diapo(), position = $("#ia-pose", el).value;
      const actuelle = position === "photo" ? d.champs[champPhoto(d).id] : d.champs.decorImage;
      studio.choisirImage(actuelle ?? "", (url) => poser(url, position));
    }
  });

  return rendre;
}
