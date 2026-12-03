// Fenêtre « Vidéo » (PUB-04) : régler, regarder, puis créer le MP4. L'aperçu joue film.html dans un
// cadre, avec le code qui sert au rendu : ce qu'on voit est ce qu'on obtient.
import { $, $$, api, ecrireLocal, envoyer, esc, lireLocal, ouvrirModale, toast } from "./outils.js";
import { fenetreTelephone } from "./publier.js";
import { DUREE_DIAPO, STYLES_VIDEO, TYPES_VIDEO, planVideo } from "./video.js";

const s1 = (n) => n.toLocaleString("fr-FR", { maximumFractionDigits: 1 });
const temps = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
const titreDiapo = (d) => String(d.champs?.titre || d.champs?.nom || d.champs?.citation || d.champs?.question || d.champs?.mythe || d.champs?.legende || "").replace(/\*/g, "").replace(/\s+/g, " ").slice(0, 60) || d.modele;

let ouverte = null; // { slug, corps, jeton, avancer, relire, commencer } tant que la fenêtre est là
const visible = () => ouverte && ouverte.corps.isConnected && $("#modale").open && $(".vid", ouverte.corps);

export async function fenetreVideo(projet, { sauver = async () => {} } = {}) {
  const slug = projet.slug;
  const choix = { type: lireLocal("video-type", "reel"), style: lireLocal("video-style", "calme"), durees: {}, diapos: null };
  if (!TYPES_VIDEO[choix.type]) choix.type = "reel";
  if (!STYLES_VIDEO[choix.style]) choix.style = "calme";
  const corps = ouvrirModale("Vidéo", `<p class="charge" id="vid-charge">Préparation…</p>`);
  corps.onclick = corps.onchange = null;
  await sauver();
  const [p, depart] = await Promise.all([api(`projets/${slug}`), api(`projets/${slug}/video`)]).catch((e) => [null, e]);
  if (!$("#vid-charge", corps)) return; // la fenêtre a servi à autre chose entre-temps
  if (!p) return (corps.innerHTML = `<ul class="verifs"><li class="erreur"><b>Échec</b>${esc(depart.message)}</li></ul>`);
  if (!p.diapos.length) return (corps.innerHTML = `<p class="vide">Ajoutez d'abord une diapo.</p>`);
  let etat = depart, plan, video = 0, position = 0, joue = true, film = null, avant = 0, chargement = 0;

  corps.innerHTML = `<div class="vid">
    <div class="vid-vue"><div class="vid-cadre" id="vid-cadre"></div>
      <div class="vid-lecture"><button class="btn icone" id="vid-jouer" aria-label="Pause">❚❚</button><input type="range" id="vid-position" min="0" max="1000" value="0" aria-label="Position"><span id="vid-temps"></span></div></div>
    <div class="vid-reglages">
      <div class="champ"><span>Ce que vous voulez</span><div class="puces">${Object.entries(TYPES_VIDEO).map(([k, t]) => `<button class="puce" data-vtype="${k}">${t.nom}</button>`).join("")}</div><small id="vid-aide-type"></small></div>
      <div class="champ"><span>Animation</span><div class="puces">${Object.entries(STYLES_VIDEO).map(([k, t]) => `<button class="puce" data-vstyle="${k}">${t.nom}</button>`).join("")}</div><small id="vid-aide-style"></small></div>
      <div class="champ"><span>Diapos et durées</span><ul class="vid-diapos" id="vid-diapos"></ul></div>
      <div id="vid-avis"></div>
      <div id="vid-sortie"></div>
    </div></div>`;

  const options = () => ({ type: choix.type, style: choix.style, durees: choix.durees, ...(choix.diapos ? { diapos: choix.diapos } : {}) });

  // ---------- Aperçu ----------
  async function charger() {
    const moi = ++chargement;
    film = null;
    const cadre = $("#vid-cadre", corps);
    cadre.style.aspectRatio = `${plan.l}/${plan.h}`;
    cadre.innerHTML = `<iframe title="Aperçu de la vidéo" tabindex="-1" style="width:${plan.l}px;height:${plan.h}px" src="film.html?projet=${encodeURIComponent(slug)}&options=${encodeURIComponent(JSON.stringify(options()))}"></iframe>`;
    const f = $("iframe", cadre);
    const regler = () => (f.style.transform = `scale(${cadre.clientWidth / plan.l})`);
    regler();
    new ResizeObserver(regler).observe(cadre);
    while (f.isConnected && moi === chargement) {
      const d = f.contentDocument?.body?.dataset;
      if (d?.erreur) return (cadre.innerHTML = `<p class="vide">${esc(d.erreur)}</p>`);
      if (d?.pret) {
        film = f.contentWindow.film;
        if (film.deborde.length) avis(film.deborde);
        return placer();
      }
      await new Promise((r) => setTimeout(r, 80));
    }
  }
  function placer() {
    const v = plan.videos[video];
    position = Math.max(0, Math.min(v.duree, position));
    const i = film?.placer(video, position);
    $("#vid-position", corps).value = Math.round((position / v.duree) * 1000);
    $("#vid-temps", corps).textContent = `${temps(position)} / ${temps(v.duree)}`;
    const n = i == null ? null : v.segments[i].n;
    $$("#vid-diapos li", corps).forEach((li) => li.classList.toggle("actif", Number(li.dataset.n) === n));
  }
  function boucle(t) {
    if (!corps.isConnected || !$(".vid", corps) || ouverte?.jeton !== jeton || !$("#modale").open) return;
    if (joue && film) {
      position += Math.min(0.1, (t - avant) / 1000);
      if (position >= plan.videos[video].duree) (position = 0), plan.videos.length > 1 && (video = (video + 1) % plan.videos.length);
      placer();
    }
    avant = t;
    requestAnimationFrame(boucle);
  }
  const lecture = (oui) => {
    joue = oui;
    const b = $("#vid-jouer", corps);
    b.textContent = oui ? "❚❚" : "▶";
    b.setAttribute("aria-label", oui ? "Pause" : "Lire");
  };

  // ---------- Réglages ----------
  function avis(deborde = []) {
    const l = [...plan.avertissements, ...(deborde.length ? [`Le texte dépasse du cadre sur ${deborde.length > 1 ? "les diapos" : "la diapo"} ${deborde.join(", ")} : raccourcissez-le.`] : [])];
    $("#vid-avis", corps).innerHTML = l.length ? `<ul class="verifs">${l.map((x) => `<li class="attention">${esc(x)}</li>`).join("")}</ul>` : "";
  }
  function rendreReglages({ liste = true } = {}) {
    plan = planVideo(p, options());
    video = Math.min(video, plan.videos.length - 1);
    for (const [nom, v, l] of [["vtype", choix.type, TYPES_VIDEO], ["vstyle", choix.style, STYLES_VIDEO]]) {
      $$(`[data-${nom}]`, corps).forEach((b) => b.setAttribute("aria-pressed", b.dataset[nom] === v));
      $(nom === "vtype" ? "#vid-aide-type" : "#vid-aide-style", corps).textContent = l[v].aide;
    }
    const tout = planVideo(p, { ...options(), diapos: undefined }).videos.flatMap((v) => v.segments);
    if (liste) $("#vid-diapos", corps).innerHTML = tout.map((x) => {
      const pris = !choix.diapos || choix.diapos.includes(x.n);
      return `<li data-n="${x.n}"${pris ? "" : ' class="hors"'}><input type="checkbox" data-prendre="${x.n}"${pris ? " checked" : ""} aria-label="Garder la diapo ${x.n}"><button data-aller="${x.n}"${pris ? "" : " disabled"}><b>${x.n}</b> ${esc(titreDiapo(p.diapos[x.n - 1]))}</button>
        <label><input type="number" data-duree="${x.n}" min="${DUREE_DIAPO.min}" max="${DUREE_DIAPO.max}" step="0.5" value="${x.duree}" title="Conseillé : ${s1(x.auto)} s"${pris ? "" : " disabled"} aria-label="Durée de la diapo ${x.n}"> s</label></li>`;
    }).join("");
    avis();
    rendreSortie();
  }
  const changer = (o) => { rendreReglages(o); charger(); };

  // ---------- Création et fichiers ----------
  function rendreSortie() {
    const zone = $("#vid-sortie", corps), c = etat.enCours;
    if (c) {
      zone.innerHTML = `<div class="vid-cours"><p><b>Création en cours</b> <span id="vid-pct"></span></p><progress id="vid-barre" max="${c.total}" value="${c.fait}"></progress><p class="doux">Vous pouvez fermer cette fenêtre et continuer à travailler.</p><button class="btn petit" data-annuler-video>Annuler</button></div>`;
      return avancer(c.fait, c.total);
    }
    const vs = etat.videos.filter((v) => !!v.diapo === (choix.type === "diapos"));
    const t = (v) => encodeURIComponent(v.rendu);
    const lien = (v) => `<li><a class="vid-fichier" href="/exports/${v.fichier}?t=${t(v)}" download="${esc(slug)}-${v.nom}.mp4"><b>${v.diapo ? `Diapo ${v.diapo}` : "Reel"}</b> ${s1(v.duree)} s · ${s1(v.poids / 1e6)} Mo · ${STYLES_VIDEO[v.style]?.nom ?? ""}</a></li>`;
    zone.innerHTML = `${etat.erreur ? `<ul class="verifs"><li class="erreur"><b>Échec</b>${esc(etat.erreur)}</li></ul>` : ""}
      ${vs.length ? `<div class="champ"><span>Déjà créé</span>${vs.some((v) => v.perimee) ? `<ul class="verifs"><li class="attention">Le post a changé depuis : recréez la vidéo.</li></ul>` : ""}<ul class="vid-fichiers">${vs.map(lien).join("")}${vs[0].couverture ? `<li><a class="vid-fichier" href="/exports/${vs[0].couverture}?t=${t(vs[0])}" download="${esc(slug)}-couverture.jpg"><b>Image de couverture</b> à choisir en publiant</a></li>` : ""}</ul>
        <div class="ligne-actions"><button class="btn petit" data-video-telephone>Envoyer vers le téléphone</button>${choix.type === "diapos" ? `<a class="btn petit" href="/api/exporter/${slug}/zip?format=animees" download="${esc(slug)}-animees.zip">Carrousel complet (ZIP)</a>` : ""}</div></div>` : ""}
      <div class="pied-modale vid-pied"><span class="doux">${choix.type === "reel" ? `${s1(plan.duree)} s` : `${plan.videos.length} vidéo${plan.videos.length > 1 ? "s" : ""}, ${s1(plan.duree)} s en tout`} · sans son : ajoutez la musique dans Instagram</span><button class="btn principal" data-creer-video>${vs.length ? "Recréer" : "Créer"} ${choix.type === "reel" ? "le Reel" : plan.videos.length > 1 ? "les vidéos" : "la vidéo"}</button></div>`;
  }
  function avancer(fait, total) {
    const b = $("#vid-barre", corps);
    if (!b) return false;
    b.max = total;
    b.value = fait;
    $("#vid-pct", corps).textContent = `${Math.floor((fait / total) * 100)} %`;
    return true;
  }
  const relire = async () => {
    etat = await api(`projets/${slug}/video`).catch(() => etat);
    if (visible() && ouverte.jeton === jeton) rendreSortie();
  };

  corps.onclick = async (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    const d = b.dataset;
    if (d.vtype) (choix.type = d.vtype), (choix.durees = {}), (video = position = 0), ecrireLocal("video-type", d.vtype), changer();
    else if (d.vstyle) (choix.style = d.vstyle), (choix.durees = {}), ecrireLocal("video-style", d.vstyle), changer();
    else if (b.id === "vid-jouer") lecture(!joue);
    else if (d.aller) {
      const n = Number(d.aller);
      video = plan.videos.findIndex((v) => v.segments.some((x) => x.n === n));
      position = plan.videos[video].segments.find((x) => x.n === n).debut;
      placer();
    } else if ("videoTelephone" in d) fenetreTelephone(slug, { format: choix.type === "reel" ? "reel" : "animees" });
    else if ("annulerVideo" in d) (b.disabled = true), api(`projets/${slug}/video`, { method: "DELETE" }).catch(() => {});
    else if ("creerVideo" in d) {
      b.disabled = true;
      lecture(false);
      try {
        etat = await envoyer(`projets/${slug}/video`, "POST", options());
        rendreSortie();
      } catch (err) {
        toast(err.message, null, 8000);
        b.disabled = false;
      }
    }
  };
  corps.onchange = (e) => {
    const t = e.target, d = t.dataset;
    if (d.prendre) {
      const l = $$("[data-prendre]", corps).filter((x) => x.checked).map((x) => Number(x.dataset.prendre));
      if (!l.length) return (t.checked = true), toast("Gardez au moins une diapo.");
      choix.diapos = l.length === p.diapos.length ? null : l;
      position = 0;
      changer();
    } else if (d.duree) {
      const v = Math.max(DUREE_DIAPO.min, Math.min(DUREE_DIAPO.max, Number(String(t.value).replace(",", ".")) || 0));
      if (t.value.trim() === "") delete choix.durees[d.duree];
      else choix.durees[d.duree] = v;
      changer();
    }
  };
  corps.oninput = (e) => {
    if (e.target.id !== "vid-position") return;
    lecture(false);
    position = (e.target.value / 1000) * plan.videos[video].duree;
    placer();
  };

  const jeton = {};
  ouverte = { jeton, corps, get slug() { return projet.slug; }, avancer, relire, commencer: (total) => { etat = { ...etat, enCours: { fait: 0, total } }; rendreSortie(); } };
  changer();
  requestAnimationFrame((t) => ((avant = t), boucle(t)));
}

// Événements « video » reçus du serveur. voir : ouvre le projet puis cette fenêtre
export function surVideo(e, voir) {
  const ici = visible() && ouverte.slug === e.slug;
  if (!e.fini) {
    if (ici && !ouverte.avancer(e.fait, e.total)) ouverte.commencer(e.total);
    return;
  }
  if (ici) return void ouverte.relire();
  if (e.erreur) toast(`La vidéo n'a pas pu être créée : ${e.erreur}`, null, 9000);
  else if (!e.annulee) toast(`La vidéo de « ${e.titre} » est prête`, { libelle: "Voir", fn: () => voir(e.slug) }, 12000);
}
