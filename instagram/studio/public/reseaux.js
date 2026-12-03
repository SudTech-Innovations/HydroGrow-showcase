// Fenêtre « Autres réseaux » (PUB-08) : adapter un post pour LinkedIn ou une newsletter.
// Le contenu s'enregistre à part du projet, au fil de la saisie ; voir adaptation.js.
import { $, $$, api, envoyer, esc, marque, ouvrirModale, toast, vignette } from "./outils.js";
import { RESEAUX, newsletterHtml, textePret, verifierAdaptation, visuels } from "./adaptation.js";

const CLIENT = `reseaux-${Math.random().toString(36).slice(2, 10)}`;
const NIVEAUX = { erreur: "À corriger", attention: "À revoir", conseil: "Conseil" };
const nom = (qui) => (qui === "humain" ? "Vous" : qui ?? "Quelqu'un");

let f = null; // { projet, reseau, etat, racine, options } tant que la fenêtre est ouverte
let attente = {}, minuterie = null, envoi = Promise.resolve();

$("#modale").addEventListener("close", () => { vider(); f = null; });
const ouverte = () => !!f?.racine.isConnected && $("#modale").open;
const chemin = (reseau = f.reseau, slug = f.projet.slug) => `projets/${slug}/adaptations/${reseau}`;

// Envoie ce qui a été tapé ; les requêtes se suivent dans l'ordre
function vider() {
  clearTimeout(minuterie);
  if (!f || !Object.keys(attente).length) return envoi;
  const contenu = attente, vers = chemin(), ici = f;
  attente = {};
  return (envoi = envoi.then(async () => {
    try {
      const r = await envoyer(vers, "POST", { contenu, source: CLIENT });
      if (f === ici && chemin() === vers) {
        f.etat = { ...r, contenu: { ...r.contenu, ...attente } };
        majEtat();
      }
    } catch (e) {
      toast(`Non enregistré : ${e.message}`, null, 6000);
      if (f === ici && chemin() === vers) attente = { ...contenu, ...attente };
    }
  }));
}

async function agir(action, plus = {}) {
  await vider();
  if (!ouverte()) return;
  const vers = chemin();
  try {
    const r = await envoyer(vers, "POST", { action, ...plus, source: CLIENT });
    if (ouverte() && chemin() === vers) (f.etat = r), rendre();
  } catch (e) { toast(e.message, null, 5000); }
}

export async function fenetreReseaux(projet, options = {}) {
  await options.sauver?.();
  const corps = ouvrirModale("Adapter à un autre réseau", `<div class="reseaux"><p class="charge">Lecture du post…</p></div>`);
  corps.onclick = null;
  f = { projet: structuredClone(projet), reseau: f?.reseau ?? "linkedin", etat: null, racine: $(".reseaux", corps), options };
  f.racine.addEventListener("input", surSaisie);
  f.racine.addEventListener("click", surClic);
  await charger();
}

async function charger(reseau = f.reseau) {
  const ici = f;
  f.reseau = reseau;
  const etat = await api(chemin(reseau)).catch((e) => (toast(e.message, null, 5000), null));
  if (!etat || f !== ici || f.reseau !== reseau || !ouverte()) return;
  f.etat = etat;
  rendre();
}

const champ = ([k, c]) => {
  const v = f.etat.contenu[k];
  const compteur = `<em data-compteur="${k}"></em>`;
  const entree = c.options
    ? `<select data-reseau-champ="${k}">${Object.entries(c.options).map(([o, n]) => `<option value="${o}" ${o === v ? "selected" : ""}>${n}</option>`).join("")}</select>`
    : c.zone || k === "texte"
      ? `<textarea data-reseau-champ="${k}" rows="${k === "corps" ? 18 : 14}" spellcheck="true">${esc(v)}</textarea>`
      : `<input data-reseau-champ="${k}" value="${esc(c.liste ? v.map((t) => `#${t}`).join(" ") : v)}" spellcheck="true">`;
  return `<label class="champ"><span>${c.label} ${compteur}</span>${entree}${c.aide ? `<small>${esc(c.aide)}</small>` : ""}</label>`;
};

function rendre() {
  const { reseau, etat, racine } = f;
  racine.innerHTML = `
    <div class="puces" role="tablist">${Object.entries(RESEAUX).map(([k, r]) => `<button class="puce" role="tab" data-reseau="${k}" aria-selected="${k === reseau}" aria-pressed="${k === reseau}">${r.nom}</button>`).join("")}</div>
    <div class="reseaux-grille">
      <div class="reseaux-saisie">
        <div id="reseau-etat"></div>
        ${Object.entries(RESEAUX[reseau].champs).map(champ).join("")}
        <div id="reseau-ia"></div>
      </div>
      <div class="reseaux-apercu"><div id="reseau-apercu"></div><div id="reseau-verifs"></div></div>
    </div>
    <div id="reseau-export"></div>
    <div class="pied-modale">${reseau === "linkedin"
      ? `<button class="btn" data-reseau-action="exporter">Créer le PDF des diapos</button><button class="btn principal" data-reseau-action="copier">Copier le texte</button>`
      : `<button class="btn" data-reseau-action="copier-html">Copier le HTML</button><button class="btn principal" data-reseau-action="exporter">Créer l'e-mail (ZIP)</button>`}</div>`;
  majEtat();
  majIA();
  majApercu();
}

function majEtat() {
  const { etat } = f;
  const el = $("#reseau-etat", f.racine);
  if (!el) return;
  const liens = [
    etat.enregistree ? `<button class="btn lien" data-reseau-action="repartir" title="Efface cette adaptation et reprend la proposition tirée du post">Repartir du post</button>` : "",
    etat.precedent ? `<button class="btn lien" data-reseau-action="retablir">Revenir au texte ${etat.precedent.auteur === "humain" ? "que vous aviez écrit" : `de ${esc(etat.precedent.auteur)}`}</button>` : "",
  ].join(" ");
  el.innerHTML = `<p class="aide-plan">${etat.enregistree ? `Enregistré, dernière écriture : ${esc(nom(etat.auteur).toLowerCase() === "vous" ? "vous" : etat.auteur)}.` : "Proposition tirée du post. Elle s'enregistre dès que vous la modifiez."} Le post Instagram ne change pas. ${liens}</p>
    ${etat.postChange ? `<ul class="verifs"><li class="attention"><b>Le post a changé</b>Cette adaptation date d'avant.<span class="ligne-actions"><button class="btn petit" data-reseau-action="vu">Elle convient encore</button></span></li></ul>` : ""}`;
  for (const [k, c] of Object.entries(RESEAUX[f.reseau].champs)) {
    const compteur = $(`[data-compteur="${k}"]`, f.racine);
    if (!compteur || c.options) continue;
    const n = c.liste ? etat.contenu[k].length : k === "texte" ? textePret(f.reseau, etat.contenu).length : etat.contenu[k].length;
    compteur.innerHTML = c.liste ? `${n}` : c.conseil ? `<span class="${n > c.conseil ? "trop" : ""}">${n} / ${c.conseil.toLocaleString("fr-FR")}</span>` : k === "corps" ? `${(etat.contenu[k].match(/[\p{L}\p{N}]+/gu) ?? []).length} mots` : "";
  }
  majVerifs();
}

function majVerifs() {
  const el = $("#reseau-verifs", f.racine);
  const l = verifierAdaptation(f.reseau, f.etat.contenu, f.projet);
  const ordre = Object.keys(NIVEAUX);
  const v = f.etat.visuels;
  const notes = f.reseau === "newsletter" && f.etat.contenu.visuel !== "couverture" ? [] : [
    ...v.changements.map((c) => `diapo ${c.diapo} : « ${c.avant} » → « ${c.apres} »`),
    ...v.retirees.map((n) => `diapo ${n} retirée (sticker Sondage)`),
    ...(f.reseau === "linkedin" && f.projet.format === "story" ? ["format story repris en 4:5"] : []),
  ];
  el.innerHTML = `${l.length
    ? `<ul class="verifs">${l.sort((a, b) => ordre.indexOf(a.niveau) - ordre.indexOf(b.niveau)).map((x) => `<li class="${x.niveau}"><b>${NIVEAUX[x.niveau]}</b>${esc(x.texte)}${x.lexique ? `<button class="btn petit" data-reseau-action="corriger">Corriger</button>` : ""}</li>`).join("")}</ul>`
    : `<p class="aide-plan">Rien à corriger.</p>`}
    ${notes.length ? `<p class="aide-plan">Sur les images seulement : ${esc(notes.join(" ; "))}.</p>` : ""}
    ${f.reseau === "newsletter" ? `<p class="aide-plan">Avant l'envoi : téléversez l'image dans votre outil d'e-mailing et gardez le lien de désinscription qu'il ajoute.</p>` : ""}`;
}

function majIA() {
  const el = $("#reseau-ia", f.racine);
  const d = f.etat.demande, la = f.options.ia?.();
  el.innerHTML = d
    ? `<p class="attente"><span class="charge"></span><span>Demande envoyée à l'IA${d.consigne ? ` : « ${esc(d.consigne)} »` : ""}. ${la ? "Elle y répondra à sa prochaine action." : "Aucune IA connectée : demandez à Claude de « traiter les demandes du studio »."}</span><button class="btn lien" data-reseau-action="traiter">Annuler</button></p>`
    : `<div class="demande"><input id="reseau-consigne" placeholder="Consigne facultative : public visé, angle, longueur…"><button class="btn" data-reseau-action="demander">Demander à l'IA de rédiger</button></div>`;
}

// La couverture en carré, rendue une fois par ouverture, puis intégrée à l'aperçu de l'e-mail
async function imageNewsletter() {
  f.image ??= fetch(`/api/projets/${f.projet.slug}/apercu?diapo=1&echelle=0.5&reseau=newsletter`)
    .then((r) => (r.ok ? r.blob() : Promise.reject()))
    .then((b) => new Promise((ok) => { const l = new FileReader(); l.onload = () => ok(l.result); l.readAsDataURL(b); }))
    .catch(() => "");
  return f.image;
}

async function majApercu() {
  const el = $("#reseau-apercu", f.racine), ici = f, c = f.etat.contenu;
  if (f.reseau === "linkedin") {
    const t = textePret("linkedin", c), coupe = t.length > 210 && (t.slice(0, 211).search(/\s+\S*$/) > 0 ? t.slice(0, 211).search(/\s+\S*$/) : 210);
    if (!$(".li", el)) {
      const v = visuels(f.projet, "linkedin").projet;
      el.innerHTML = `<div class="li"><div class="li-tete"><img src="${marque.icone}" alt=""><div><b>HydroGrow</b><span>Aperçu LinkedIn</span></div></div><p class="li-texte"></p><div class="li-doc"><div class="li-titre"></div><div class="li-pages">${v.diapos.map((_, i) => vignette(v, i, 190)).join("")}</div></div></div>`;
      for (const x of $$(".hg-corps", el)) if (x.scrollHeight > x.clientHeight + 2) x.closest(".vignette").classList.add("deborde-apercu");
    }
    // Les hashtags se distinguent, et ce qui passe sous « plus » est estompé
    const habiller = (s) => esc(s).replace(/(^|\s)(#[\p{L}\p{N}_]+|https?:\/\/\S+)/gu, '$1<i>$2</i>');
    $(".li-texte", el).innerHTML = coupe ? `${habiller(t.slice(0, coupe))}<u> … plus</u><span>${habiller(t.slice(coupe))}</span>` : habiller(t);
    $(".li-titre", el).textContent = `${c.titre || "Titre du document"} · ${f.etat.visuels.diapos} page${f.etat.visuels.diapos > 1 ? "s" : ""}`;
    return;
  }
  if (!$("iframe", el)) el.innerHTML = `<div class="nl"><p class="nl-boite"><b></b><span></span></p><iframe sandbox title="Aperçu de la newsletter"></iframe></div>`;
  $(".nl-boite b", el).textContent = c.objet || "(sans objet)";
  $(".nl-boite span", el).textContent = c.preheader;
  const poser = (image) => { const x = $("iframe", el); if (x) x.srcdoc = newsletterHtml(f.etat.contenu, { image, alt: f.projet.diapos[0]?.alt }); };
  if (c.visuel !== "couverture") return poser("");
  if (!f.imagePrete) poser("");
  const image = await imageNewsletter();
  if (f !== ici || f.reseau !== "newsletter" || !ouverte()) return;
  f.imagePrete = true;
  poser(image);
}

let minuterieApercu;
function surSaisie(e) {
  const k = e.target.dataset.reseauChamp;
  if (!k) return;
  const c = RESEAUX[f.reseau].champs[k];
  const v = c.liste ? e.target.value.split(/[\s,]+/).map((t) => t.replace(/^#+/, "")).filter(Boolean) : e.target.value;
  attente[k] = v;
  f.etat.contenu[k] = v;
  majEtat();
  clearTimeout(minuterieApercu);
  minuterieApercu = setTimeout(() => ouverte() && majApercu(), f.reseau === "linkedin" ? 0 : 300);
  clearTimeout(minuterie);
  minuterie = setTimeout(vider, 600);
}

async function surClic(e) {
  const vers = e.target.closest("[data-reseau]")?.dataset.reseau;
  if (vers && vers !== f.reseau) return await vider(), ouverte() && charger(vers);
  const bouton = e.target.closest("[data-reseau-action]");
  const action = bouton?.dataset.reseauAction;
  if (!action) return;
  if (action === "copier") {
    await navigator.clipboard.writeText(textePret(f.reseau, f.etat.contenu));
    return toast("Texte copié : collez-le dans LinkedIn, puis ajoutez le PDF comme document.", null, 4000);
  }
  if (action === "copier-html") {
    await navigator.clipboard.writeText(newsletterHtml(f.etat.contenu, { image: f.etat.contenu.visuel === "couverture" ? "newsletter.jpg" : "", alt: f.projet.diapos[0]?.alt }));
    return toast("HTML copié. L'image est dans le ZIP : téléversez-la, puis remplacez « newsletter.jpg » par son adresse.", null, 6000);
  }
  if (action === "exporter") return exporter(bouton);
  if (action === "demander") return agir("demander", { consigne: $("#reseau-consigne", f.racine).value.trim() });
  if (action === "repartir") return agir("repartir").then(() => toast("Contenu repris du post", { libelle: "Annuler", fn: () => ouverte() && agir("retablir") }, 6000));
  return agir(action);
}

async function exporter(bouton) {
  await vider();
  if (!ouverte()) return;
  const ici = f, reseau = f.reseau, zone = $("#reseau-export", f.racine);
  bouton.disabled = true;
  zone.innerHTML = `<p class="charge">${reseau === "linkedin" ? "Création du PDF" : "Création de l'e-mail"} avec Chrome…</p>`;
  try {
    const r = await envoyer(`${chemin()}/exporter`, "POST", {});
    if (f !== ici || f.reseau !== reseau || !zone.isConnected) return;
    const fichier = r.fichiers.find((x) => /\.(pdf|zip)$/.test(x));
    zone.innerHTML = `${r.attention ? `<ul class="verifs"><li class="attention"><b>À revoir</b>${esc(r.attention)}</li></ul>` : ""}
      <div class="ligne-actions"><a class="btn principal" href="/exports/${fichier}?t=${Date.now()}" download="${fichier.replace("/", "-")}">Télécharger ${reseau === "linkedin" ? "le PDF" : "le ZIP"}</a></div>
      <p class="aide-plan">Aussi enregistré dans :</p><p class="chemin">${esc(r.dossier)}</p>`;
    zone.scrollIntoView({ block: "nearest" });
  } catch (e) {
    if (zone.isConnected) zone.innerHTML = `<ul class="verifs"><li class="erreur"><b>Échec</b>${esc(e.message)}</li></ul>`;
  } finally { bouton.disabled = false; }
}

export const nomReseaux = (slug, nouveau) => f?.projet.slug === slug && (f.projet.slug = nouveau);

// Événement « adaptation » : une IA ou un autre onglet vient d'écrire
export async function surAdaptation(e, ouvrir) {
  if (e.source === CLIENT) return;
  const ici = ouverte() && f.projet.slug === e.slug;
  if (e.auteur !== "humain" && !["demander", "traiter"].includes(e.action)) toast(`${e.auteur} : ${e.message || "adaptation modifiée"}`, ici ? null : { libelle: "Voir", fn: () => ouvrir(e.slug, e.reseau) }, 8000);
  if (!ici || f.reseau !== e.reseau) return;
  await vider(); // ce que la personne tape en ce moment passe après, et reste
  if (!ouverte() || f.reseau !== e.reseau) return;
  const actif = document.activeElement?.dataset?.reseauChamp, debut = document.activeElement?.selectionStart;
  await charger();
  const el = actif && $(`[data-reseau-champ="${actif}"]`, f?.racine);
  if (el) { el.focus(); try { el.setSelectionRange(debut, debut); } catch {} }
}
export const choisirReseau = (reseau) => f && ouverte() && f.reseau !== reseau && charger(reseau);
