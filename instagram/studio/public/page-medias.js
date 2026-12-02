// Page « Médias » du studio (GES-07) : importer, renommer, étiqueter, remplacer, fusionner les
// doublons et supprimer des photos. Le serveur met à jour les projets, modèles et versions qui
// citent la photo : rien ne se casse quand elle change de nom.
import { $, $$, api, envoyer, esc, fermerModale, ouvrirModale, toast } from "./outils.js";
import { nomFichier } from "./medias.js";

export const sansAccents = (s) => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
export const poidsLisible = (o) => (o > 1e6 ? `${(o / 1e6).toFixed(1).replace(".", ",")} Mo` : `${Math.max(1, Math.round(o / 1e3))} Ko`);
export const correspond = (m, q) => sansAccents(q).split(/\s+/).filter(Boolean).every((w) => sansAccents(`${m.url} ${m.etiquettes.join(" ")} ${m.usages.map((u) => u.titre).join(" ")}`).includes(w));
export const definitionLisible = (m) => `${m.vectoriel ? "Image vectorielle" : m.l ? `${m.l} × ${m.h} px` : "Définition inconnue"}${m.poids ? ` · ${poidsLisible(m.poids)}` : ""}`;
const s = (n) => (n > 1 ? "s" : "");

// Envoie des fichiers dans la médiathèque ; projet : celui depuis lequel on importe
export async function importerFichiers(fichiers, { projet = "" } = {}) {
  const urls = [];
  let deja = 0;
  for (const f of fichiers) {
    try {
      const r = await api("medias", { method: "POST", headers: { "x-nom": encodeURIComponent(f.name), "x-auteur": "humain", ...(projet ? { "x-projet": projet } : {}) }, body: f });
      urls.push(r.url);
      if (r.existante) deja++;
    } catch (e) {
      toast(`${f.name} : ${e.message}`, null, 5000);
    }
  }
  if (deja) toast(deja > 1 ? `${deja} photos étaient déjà dans vos médias` : "Cette photo était déjà dans vos médias", null, 4000);
  return urls;
}

const FILTRES = {
  medias: ["Mes médias", (m) => m.source === "medias"],
  site: ["Images du site", (m) => m.source === "site"],
  inutilisees: ["Inutilisées", (m) => m.source === "medias" && !m.usages.length && !m.modeles.length],
  doublons: ["Doublons", (m) => m.doublons.length > 0],
  basses: ["Basse résolution", (m) => m.source === "medias" && m.basse],
};

// studio : { ouvrir(slug), choisirImage(actuelle, fn) }
export function pageMedias(studio) {
  const etat = { liste: [], q: "", filtre: "medias", etiquette: "", choisie: null };
  let el = null;
  const media = (url = etat.choisie) => etat.liste.find((m) => m.url === url);
  const visibles = () => etat.liste.filter((m) => FILTRES[etat.filtre][1](m) && correspond(m, etat.q) && (!etat.etiquette || m.etiquettes.includes(etat.etiquette)));
  const lieux = (m) => [...m.usages.map((u) => `${u.titre}`), ...m.modeles.map((x) => `${x.type} « ${x.nom} »`)];

  function rendreFiltres() {
    $("#med-filtres", el).innerHTML = Object.entries(FILTRES)
      .map(([k, [nom, f]]) => [k, nom, etat.liste.filter(f).length])
      .filter(([k, , n]) => n || k === "medias" || k === etat.filtre)
      .map(([k, nom, n]) => `<button class="puce groupe" data-med-filtre="${k}" aria-pressed="${etat.filtre === k}">${nom}<span class="nb">${n}</span></button>`)
      .join("");
    const tags = [...new Set(etat.liste.filter(FILTRES[etat.filtre][1]).flatMap((m) => m.etiquettes))].sort((a, b) => a.localeCompare(b, "fr"));
    if (etat.etiquette && !tags.includes(etat.etiquette)) etat.etiquette = "";
    $("#med-etiquettes", el).innerHTML = tags.map((t) => `<button class="puce" data-med-etiquette="${esc(t)}" aria-pressed="${etat.etiquette === t}">#${esc(t)}</button>`).join("");
  }
  function rendreAvis() {
    const a = etat.liste.filter((m) => m.nomConseille);
    $("#med-avis", el).innerHTML = a.length > 1 && etat.filtre === "medias" ? `<div class="med-avis"><span>${a.length} photos ont gardé le nom donné par l'appareil ou l'IA. Le studio peut les nommer d'après leur projet.</span><button class="btn petit" data-med-tout>Voir les noms proposés</button></div>` : "";
  }
  function rendreGrille() {
    const v = visibles();
    $("#med-grille", el).innerHTML = v.length
      ? `<div class="grille-medias">${v
          .map((m) => `<button class="carte-media choix-media" data-med="${esc(m.url)}" aria-pressed="${m.url === etat.choisie}" title="${esc(m.nom)}">
            <span class="vignette-media"><img src="${encodeURI(m.url)}" alt="" loading="lazy" decoding="async"></span>
            <span class="badges-media">${m.doublons.length ? `<span class="badge-media alerte">Doublon</span>` : ""}${m.basse ? `<span class="badge-media alerte" title="Moins de 1080 px de côté">${m.l} × ${m.h}</span>` : ""}</span>
            <span class="nom-media">${esc(m.nom)}</span>
            <span class="tags-media">${lieux(m).length ? esc(lieux(m).length > 1 ? `${lieux(m).length} utilisations` : lieux(m)[0]) : "Inutilisée"}</span>
          </button>`)
          .join("")}</div>`
      : `<p class="vide">${etat.liste.some(FILTRES[etat.filtre][1]) ? "Aucune image ne correspond." : etat.filtre === "medias" ? "Aucune photo importée. Glissez-en une ici, ou cliquez sur « Importer »." : "Rien à signaler ici."}</p>`;
  }
  function rendreDetail() {
    const d = $("#med-detail", el);
    const m = media();
    if (!m) return (d.innerHTML = `<p class="vide petit">Choisissez une image pour la renommer, l'étiqueter, la remplacer ou voir où elle sert.</p>`);
    const ext = m.nom.match(/\.[^.]+$/)?.[0] ?? "";
    const mien = m.source === "medias";
    d.innerHTML = `
      <div class="med-photo"><img src="${encodeURI(m.url)}" alt=""></div>
      ${mien
        ? `<form id="med-nom"><label for="med-nom-champ">Nom de la photo</label><div class="med-ligne"><input id="med-nom-champ" value="${esc(m.nom.slice(0, m.nom.length - ext.length))}" maxlength="80" spellcheck="false" autocomplete="off"><span class="doux">${esc(ext)}</span></div>
          <small class="doux" id="med-nom-aide"></small>
          ${m.nomConseille ? `<button type="button" class="puce" data-med-conseil="${esc(m.nomConseille)}" title="Utiliser ce nom">Proposé : ${esc(m.nomConseille)}</button>` : ""}
          <button class="btn principal" disabled>Renommer</button></form>`
        : `<b class="med-nom-site">${esc(m.nom)}</b><p class="doux">Image du site : hydrogrow.fr l'utilise aussi, elle ne se renomme pas et ne se supprime pas ici.</p>`}
      <p class="doux">${definitionLisible(m)}</p>
      ${m.basse ? `<p class="alerte-media">Moins de 1080 px de côté : floue en plein cadre, correcte en vignette ou en portrait.</p>` : ""}
      ${m.doublons.length ? `<div class="med-doublon"><span>Copie identique : ${m.doublons.map((u) => esc(u.split("/").pop())).join(", ")}</span><button class="btn petit" data-med-fusionner>Garder celle-ci et fusionner</button></div>` : ""}
      <div class="med-usages"><h3>Utilisée dans</h3>${lieux(m).length ? `${m.usages.map((u) => `<button class="puce" data-ouvrir-projet="${esc(u.projet)}" title="Ouvrir le projet">${esc(u.titre)} · diapo${s(u.diapos.length)} ${u.diapos.join(", ")}</button>`).join("")}${m.modeles.map((x) => `<span class="doux">${x.type === "série" ? "Série" : "Modèle"} « ${esc(x.nom)} »</span>`).join("")}` : `<span class="doux">Aucun projet pour l'instant.</span>`}</div>
      <form id="med-tags"><label for="med-tags-champ">Étiquettes</label><div class="med-ligne"><input id="med-tags-champ" value="${esc(m.etiquettes.join(", "))}" placeholder="basilic, récolte, serre"><button class="btn petit" disabled>Enregistrer</button></div></form>
      <div class="med-actions">${lieux(m).length ? `<button class="btn" data-med-remplacer title="Mettre une autre image à la place, dans tous les projets">Remplacer partout…</button>` : ""}${mien ? `<button class="btn lien med-suppr" data-med-supprimer>Supprimer</button>` : ""}</div>`;
    majNom();
  }
  function majNom() {
    const c = $("#med-nom-champ", el), m = media();
    if (!c || !m) return;
    const actuel = m.nom.replace(/\.[^.]+$/, ""), voulu = nomFichier(c.value);
    $("#med-nom button:not([type])", el).disabled = !voulu || voulu === actuel;
    $("#med-nom-aide", el).textContent = voulu && voulu !== c.value ? `Sera enregistrée sous « ${voulu} »` : "";
  }
  function rendre() {
    if (!el?.isConnected) return;
    rendreFiltres();
    rendreAvis();
    rendreGrille();
    rendreDetail();
  }

  async function charger() {
    const liste = await api("medias");
    if (!el?.isConnected) return;
    etat.liste = liste;
    if (!media()) etat.choisie = null;
    // Une saisie en cours dans la fiche n'est pas effacée par une mise à jour
    const saisie = ["med-nom-champ", "med-tags-champ"].map((id) => document.getElementById(id)).filter((c) => c && c.value !== c.defaultValue).map((c) => [c.id, c.value]);
    const focus = document.activeElement?.id, pour = $("#med-detail", el).dataset.pour;
    rendre();
    $("#med-detail", el).dataset.pour = etat.choisie ?? "";
    if (pour !== (etat.choisie ?? "")) return;
    for (const [id, v] of saisie) {
      const c = document.getElementById(id);
      if (c) (c.value = v), c.dispatchEvent(new Event("input", { bubbles: true }));
    }
    if (focus?.startsWith("med-")) document.getElementById(focus)?.focus();
  }
  function choisir(url) {
    etat.choisie = url;
    $$("[data-med]", el).forEach((b) => b.setAttribute("aria-pressed", b.dataset.med === url));
    rendreDetail();
    $("#med-detail", el).dataset.pour = url ?? "";
    if (innerWidth <= 1100) $("#med-detail", el).scrollIntoView({ block: "nearest", behavior: "smooth" });
  }
  const bilan = (r) => {
    const n = r.projets.length, k = r.modeles.length;
    return n || k ? ` : ${[n && `${n} projet${s(n)}`, k && `${k} modèle${s(k)}`].filter(Boolean).join(" et ")} mis à jour` : "";
  };
  // Une action longue ne part pas deux fois
  let occupe = false;
  async function agir(fn) {
    if (occupe) return;
    occupe = true;
    try {
      await fn();
    } catch (e) {
      toast(e.message, null, 6000);
    } finally {
      occupe = false;
    }
  }

  const importer = (fichiers) =>
    agir(async () => {
      const urls = await importerFichiers(fichiers);
      if (!urls.length) return;
      Object.assign(etat, { filtre: "medias", etiquette: "", q: "", choisie: urls.at(-1) });
      $("#med-q", el).value = "";
      await charger();
      const c = $("#med-nom-champ", el);
      if (urls.length === 1 && c) c.focus(), c.select();
      else toast(`${urls.length} photos importées`);
    });

  const renommer = (nom) =>
    agir(async () => {
      const m = media();
      const r = await envoyer("medias/renommer", "POST", { url: m.url, nom });
      etat.choisie = r.url;
      $("#med-nom-champ", el).value = $("#med-nom-champ", el).defaultValue;
      await charger();
      toast(`Photo renommée${bilan(r)}`, { libelle: "Annuler", fn: () => agir(async () => ((etat.choisie = (await envoyer("medias/renommer", "POST", { url: r.url, nom: m.nom })).url), await charger())) }, 6000);
    });

  function toutRenommer() {
    const a = etat.liste.filter((m) => m.nomConseille);
    const corps = ouvrirModale("Nommer les photos d'après leur projet", `
      <p class="aide-plan">Décochez ou corrigez ce qui ne convient pas. Les projets suivent automatiquement.</p>
      <form><ul class="versions">${a.map((m, i) => `<li class="version"><input type="checkbox" name="ok${i}" checked aria-label="Renommer ${esc(m.nom)}"><span class="med-mini" style="background-image:url('${encodeURI(m.url).replace(/'/g, "%27")}')"></span><div class="version-infos"><input name="nom${i}" value="${esc(m.nomConseille)}" maxlength="80" aria-label="Nouveau nom de ${esc(m.nom)}"><small>${esc(m.nom)}</small></div></li>`).join("")}</ul>
      <div class="actions-modale"><button type="button" class="btn" data-action="fermer">Annuler</button><button class="btn principal">Renommer</button></div></form>`);
    corps.onclick = null;
    const f = $("form", corps);
    f.onsubmit = (e) => {
      e.preventDefault();
      agir(async () => {
        $(".principal", f).disabled = true;
        let n = 0;
        const echecs = [];
        for (const [i, m] of a.entries()) {
          if (!f[`ok${i}`].checked) continue;
          try {
            const r = await envoyer("medias/renommer", "POST", { url: m.url, nom: f[`nom${i}`].value });
            if (etat.choisie === m.url) etat.choisie = r.url;
            n++;
          } catch (err) {
            echecs.push(err.message);
          }
        }
        fermerModale();
        await charger();
        toast(echecs.length ? `${n} photo${s(n)} renommée${s(n)}. ${echecs.join(" ")}` : `${n} photo${s(n)} renommée${s(n)}`, null, echecs.length ? 8000 : 3000);
      });
    };
  }

  function confirmer({ titre, html, libelle, danger = false, fn }) {
    const corps = ouvrirModale(titre, `${html}<div class="actions-modale"><button class="btn" data-action="fermer">Annuler</button><button class="btn ${danger ? "danger" : "principal"}" data-oui>${libelle}</button></div>`, { large: false });
    corps.onclick = (e) => {
      if (!e.target.closest("[data-oui]")) return;
      corps.onclick = null;
      fermerModale();
      agir(fn);
    };
  }
  const listeLieux = (m) => `<ul class="med-lieux">${m.usages.map((u) => `<li>${esc(u.titre)}${u.statut === "publie" ? ` <span class="doux">(déjà publié)</span>` : ""}</li>`).join("")}${m.modeles.map((x) => `<li>${x.type === "série" ? "Série" : "Modèle"} « ${esc(x.nom)} »</li>`).join("")}</ul>`;

  function remplacer() {
    const m = media();
    studio.choisirImage(m.url, (par) => {
      if (par === m.url) return toast("C'est déjà cette image.");
      confirmer({
        titre: "Remplacer partout ?",
        html: `<div class="med-echange"><img src="${encodeURI(m.url)}" alt="Image actuelle"><span>→</span><img src="${encodeURI(par)}" alt="Nouvelle image"></div><p>La nouvelle image prend la place de l'ancienne dans :</p>${listeLieux(m)}<p class="aide-plan">Le cadrage est gardé : vérifiez-le ensuite. L'ancienne image reste dans vos médias.</p>`,
        libelle: "Remplacer",
        fn: async () => {
          const r = await envoyer("medias/remplacer", "POST", { url: m.url, par });
          if (media(par)) etat.choisie = par;
          await charger();
          toast(`Image remplacée${bilan(r)}`, null, 5000);
        },
      });
    });
  }
  const restaurer = (id) => envoyer("medias/restaurer", "POST", { id }).then((r) => toast(`« ${r.nom} » restaurée`), (e) => toast(e.message));
  function supprimer() {
    const m = media();
    const faire = async () => {
      const r = await envoyer("medias/supprimer", "POST", { url: m.url, forcer: true });
      etat.choisie = null;
      await charger();
      toast(`« ${m.nom} » est dans la corbeille`, { libelle: "Annuler", fn: () => restaurer(r.id) }, 8000);
    };
    if (!lieux(m).length) return agir(faire);
    confirmer({ titre: "Supprimer une photo utilisée ?", html: `<p>Elle manquera dans :</p>${listeLieux(m)}<p class="aide-plan">Elle reste 30 jours dans la corbeille. La restaurer la remet à sa place. Pour éviter un trou, choisissez plutôt « Remplacer partout ».</p>`, libelle: "Supprimer quand même", danger: true, fn: faire });
  }
  const fusionner = () =>
    agir(async () => {
      const r = await envoyer("medias/fusionner", "POST", { url: media().url });
      await charger();
      toast(`Doublon${s(r.fusionnees.length)} fusionné${s(r.fusionnees.length)}${bilan(r)}`, null, 5000);
    });

  function construire(racine) {
    el = racine;
    el.innerHTML = `
      <div class="page-tete"><h1>Médias</h1><label class="btn principal med-importer" tabindex="0" role="button">Importer<input type="file" accept="image/png,image/jpeg,image/webp,image/avif" multiple hidden></label></div>
      <div class="med-corps"><div>
        <div class="recherche"><input id="med-q" type="search" placeholder="Rechercher un nom, une étiquette, un projet…" aria-label="Rechercher une image" value="${esc(etat.q)}"></div>
        <div class="groupes-barre" id="med-filtres"></div>
        <div class="groupes-barre" id="med-etiquettes"></div>
        <div id="med-avis"></div>
        <div id="med-grille"><p class="charge">Chargement…</p></div>
      </div><aside id="med-detail" class="med-detail" aria-label="Fiche de l'image"></aside></div>`;
    const entree = $(".med-importer input", el);
    entree.onchange = () => (importer([...entree.files]), (entree.value = ""));
    $(".med-importer", el).onkeydown = (e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), entree.click());
    el.onclick = (e) => {
      const b = e.target.closest("button");
      if (!b) return;
      if (b.dataset.med) return choisir(b.dataset.med);
      if (b.dataset.medFiltre) return (etat.filtre = b.dataset.medFiltre), rendreFiltres(), rendreAvis(), rendreGrille();
      if (b.dataset.medEtiquette) return (etat.etiquette = etat.etiquette === b.dataset.medEtiquette ? "" : b.dataset.medEtiquette), rendreFiltres(), rendreGrille();
      if (b.dataset.medConseil) return renommer(b.dataset.medConseil);
      if ("medTout" in b.dataset) return toutRenommer();
      if ("medFusionner" in b.dataset) return fusionner();
      if ("medRemplacer" in b.dataset) return remplacer();
      if ("medSupprimer" in b.dataset) return supprimer();
    };
    el.oninput = (e) => {
      if (e.target.id === "med-q") (etat.q = e.target.value), rendreGrille();
      if (e.target.id === "med-nom-champ") majNom();
      if (e.target.id === "med-tags-champ") $("#med-tags button", el).disabled = e.target.value === e.target.defaultValue;
    };
    el.onsubmit = (e) => {
      e.preventDefault();
      if (e.target.id === "med-nom") return renommer($("#med-nom-champ", el).value);
      if (e.target.id === "med-tags")
        agir(async () => {
          const c = $("#med-tags-champ", el);
          await envoyer("medias/etiquettes", "PUT", { url: etat.choisie, etiquettes: c.value.split(",") });
          c.defaultValue = c.value;
          await charger();
          toast("Étiquettes enregistrées");
        });
    };
    // Déposer des fichiers n'importe où sur la page
    const fichiers = (e) => e.dataTransfer?.types.includes("Files");
    el.ondragover = (e) => fichiers(e) && (e.preventDefault(), el.classList.add("depose"));
    el.ondragleave = (e) => !el.contains(e.relatedTarget) && el.classList.remove("depose");
    el.ondrop = (e) => fichiers(e) && (e.preventDefault(), el.classList.remove("depose"), importer([...e.dataTransfer.files]));
  }
  return { construire, charger, montrer: (url) => (etat.choisie = url), restaurer };
}
