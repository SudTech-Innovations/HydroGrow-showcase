// Aperçu « comme sur Instagram » (PUB-01) : le carrousel à faire défiler dans un cadre de
// téléphone, avec la légende telle qu'elle s'affiche (accroche puis « plus »), ou la story
// avec ses barres de progression et l'interface qui couvre le haut et le bas.
import { FORMATS } from "./modeles.js";
import { $, $$, dateCourte, esc, marque, ouvrirModale, vignette } from "./outils.js";

const COMPTE = "hydrogrow.app";
const L = 360; // largeur d'écran du téléphone, en px CSS

const IC = {
  coeur: '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>',
  bulle: '<path d="M20 12a8 8 0 0 1-11.6 7.1L4 20l1-4.2A8 8 0 1 1 20 12z"/>',
  avion: '<path d="M21 3 10 14M21 3l-7 18-4-7-7-4z"/>',
  signet: '<path d="M6 3h12v18l-6-4.5L6 21z"/>',
};
const ic = (k) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${IC[k]}</svg>`;

// Hashtags et mentions en bleu, comme dans l'app
const enrichir = (t) => esc(t).replace(/(^|\s)([#@][\p{L}\d_.]+)/gu, '$1<span class="ig-lien">$2</span>').replace(/\n/g, "<br>");

export function apercuInstagram(projet) {
  const f = FORMATS[projet.format ?? "portrait"];
  const story = projet.format === "story";
  const n = projet.diapos.length;
  const leg = projet.legende ?? { texte: "", hashtags: [] };
  const complet = `${leg.texte.trim()}${leg.hashtags.length ? `\n\n${leg.hashtags.map((t) => `#${t}`).join(" ")}` : ""}`;
  const court = complet.length > 125 ? complet.slice(0, 125).replace(/\s+\S*$/, "") : complet;
  const avatar = `<span class="ig-avatar"><img src="${marque.icone}" alt=""></span>`;

  const html = story
    ? `<div class="tel"><div class="story">
        ${projet.diapos.map((_, i) => `<div class="story-diapo" data-i="${i}" ${i ? "hidden" : ""}>${vignette(projet, i, L)}</div>`).join("")}
        <div class="story-haut"><div class="story-barres">${projet.diapos.map((_, i) => `<i data-i="${i}"><b></b></i>`).join("")}</div>
          <div class="story-tete">${avatar}<b>${COMPTE}</b><small>2 h</small><span>✕</span></div></div>
        <button class="story-zone g" data-nav="-1" aria-label="Précédente"></button><button class="story-zone d" data-nav="1" aria-label="Suivante"></button>
        <div class="story-bas"><span>Envoyer un message</span>${ic("coeur")}${ic("avion")}</div>
      </div></div>`
    : `<div class="tel"><div class="ig-ecran">
        <div class="ig-haut"><b>Publications</b></div>
        <article class="ig-post">
          <header class="ig-entete">${avatar}<div><b>${COMPTE}</b></div><span>•••</span></header>
          <div class="ig-media" style="height:${Math.round((L * f.h) / f.l)}px">
            <div class="ig-piste">${projet.diapos.map((_, i) => `<div class="ig-diapo">${vignette(projet, i, L)}</div>`).join("")}</div>
            ${n > 1 ? `<span class="ig-compteur">1/${n}</span><button class="ig-fleche g" data-nav="-1" aria-label="Précédente" hidden>‹</button><button class="ig-fleche d" data-nav="1" aria-label="Suivante">›</button>` : ""}
          </div>
          <div class="ig-actions">${ic("coeur")}${ic("bulle")}${ic("avion")}<span class="ig-points">${n > 1 ? projet.diapos.map((_, i) => `<i class="${i ? "" : "actif"}"></i>`).join("") : ""}</span>${ic("signet")}</div>
          <div class="ig-texte"><b>${COMPTE}</b> <span class="ig-court">${enrichir(court)}${complet.length > court.length ? `<button class="ig-plus">… plus</button>` : ""}</span><span class="ig-long" hidden>${enrichir(complet)}</span></div>
          <div class="ig-date">${projet.date ? dateCourte(projet.date, { day: "numeric", month: "long" }) : "Il y a 2 heures"}</div>
        </article>
      </div></div>`;

  const corps = ouvrirModale("Aperçu comme sur Instagram", `<div class="apercu-ig">${html}<p class="aide-plan">${
    story ? "Touchez à gauche ou à droite (ou ← →) pour passer d'une story à l'autre. Le haut et le bas sont couverts par l'interface d'Instagram." : "Faites défiler les diapos (ou ← →). La légende s'arrête vers 125 caractères : « plus » affiche la suite."
  } Aperçu indicatif : l'interface varie selon les téléphones.</p></div>`, { large: "telephone" });

  let i = 0;
  if (story) {
    const aller = (k) => {
      i = Math.max(0, Math.min(n - 1, k));
      $$(".story-diapo", corps).forEach((d) => (d.hidden = Number(d.dataset.i) !== i));
      for (const b of $$(".story-barres i", corps)) {
        b.classList.toggle("vu", Number(b.dataset.i) < i);
        b.classList.toggle("actif", Number(b.dataset.i) === i);
      }
    };
    corps.onclick = (e) => {
      const nav = e.target.closest("[data-nav]");
      if (nav) aller(i + Number(nav.dataset.nav));
    };
    aller(0);
    clavier((d) => aller(i + d));
    return;
  }
  const piste = $(".ig-piste", corps);
  const afficher = () => {
    const c = $(".ig-compteur", corps);
    if (c) c.textContent = `${i + 1}/${n}`;
    $$(".ig-points i", corps).forEach((p, k) => p.classList.toggle("actif", k === i));
    const g = $(".ig-fleche.g", corps), d = $(".ig-fleche.d", corps);
    if (g) (g.hidden = i === 0), (d.hidden = i === n - 1);
  };
  // La position fait foi une fois le défilement terminé (doigt, molette ou flèches)
  let arret;
  piste.addEventListener("scroll", () => {
    clearTimeout(arret);
    arret = setTimeout(() => ((i = Math.round(piste.scrollLeft / L)), afficher()), 90);
  });
  const aller = (k) => {
    i = Math.max(0, Math.min(n - 1, k));
    afficher();
    piste.scrollTo({ left: i * L, behavior: "smooth" });
  };
  corps.onclick = (e) => {
    const nav = e.target.closest("[data-nav]");
    if (nav) return aller(i + Number(nav.dataset.nav));
    if (e.target.closest(".ig-plus")) {
      $(".ig-court", corps).hidden = true;
      $(".ig-long", corps).hidden = false;
    }
  };
  clavier((d) => aller(i + d));
}

// Flèches du clavier tant que la fenêtre est ouverte
function clavier(fn) {
  const m = $("#modale");
  const k = (e) => {
    if (e.key === "ArrowLeft") e.preventDefault(), fn(-1);
    if (e.key === "ArrowRight") e.preventDefault(), fn(1);
  };
  document.addEventListener("keydown", k);
  m.addEventListener("close", () => document.removeEventListener("keydown", k), { once: true });
}
