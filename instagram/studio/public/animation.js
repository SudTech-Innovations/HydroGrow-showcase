// Mouvements des diapos (PUB-04). Le même code sert à l'aperçu du studio et au MP4 : chaque animation
// est en pause et placée à un instant précis, une image donnée est donc toujours identique.
import { STYLES_VIDEO } from "./video.js";

const DOUX = "cubic-bezier(.2,.7,.2,1)";
const REGLAGES = {
  calme: { duree: 700, pas: 170, dy: 36, ease: DOUX, zoom: 1.07 },
  rythme: { duree: 480, pas: 110, dy: 90, ease: "cubic-bezier(.16,1,.3,1)", zoom: 1.12 },
};
// Ces blocs entrent élément par élément
const SUITES = ".hg-etapes, .hg-check, .hg-duo, .hg-notifs, .hg-sondage, .hg-infos, .hg-faits, .hg-aa, ol.hg-reperes";

// « 1 250,5 » → compte de 0 à sa valeur. Une plage (« 5,5 à 6,5 ») ou une année ne compte pas.
function compteur(el) {
  const n = [...el.childNodes].find((x) => x.nodeType === 3 && x.data.trim()) ?? (el.firstElementChild?.matches("i") ? el.firstElementChild.firstChild : null);
  const m = n?.data?.match(/^([^\d]*)(\d{1,3}(?:[\s  ]\d{3})+|\d+)(?:,(\d+))?([^\d]*)$/);
  if (!m) return null;
  const [texte, avant, entier, dec = "", apres] = m;
  const v = Number(`${entier.replace(/\D/g, "")}.${dec || 0}`);
  if (!v || (!dec && !/\D/.test(entier) && v >= 1900 && v <= 2100)) return null;
  const separe = entier.match(/\D/)?.[0];
  return (k) => {
    if (k >= 1) return (n.data = texte);
    let [a, b] = (v * (1 - (1 - k) ** 3)).toFixed(dec.length).split(".");
    if (separe) a = a.replace(/\B(?=(\d{3})+$)/g, separe);
    n.data = `${avant}${a}${b ? `,${b}` : ""}${apres}`;
  };
}

// Entoure chaque mot pour l'animer seul, sans changer les retours à la ligne
function mots(el) {
  const out = [];
  const parcourir = (n) => {
    if (n.nodeType !== 3) return [...n.childNodes].forEach(parcourir);
    const f = document.createDocumentFragment();
    for (const m of n.data.split(/([ \n]+)/)) {
      if (!m.trim()) { f.append(m); continue; }
      const s = document.createElement("span");
      s.style.display = "inline-block";
      s.textContent = m;
      f.append(s);
      out.push(s);
    }
    n.replaceWith(f);
  };
  parcourir(el);
  return out;
}

// hg : une diapo rendue. duree : secondes à l'écran ; attente : temps pris par la transition ; accroche :
// première diapo, dont le titre est là dès la première image (c'est elle qu'on voit avant la lecture).
export function animer(hg, { style = "calme", duree = 5, attente = 0, accroche = false } = {}) {
  const r = REGLAGES[style] ?? REGLAGES.calme;
  const anims = [], compteurs = [];
  const jouer = (el, images, o) => {
    const a = el.animate(images, { fill: "both", easing: r.ease, ...o });
    a.pause();
    anims.push(a);
  };
  const entrer = (el, t, { dy = r.dy, dx = 0, echelle = 1, d = r.duree } = {}) => jouer(el, [{ opacity: 0, transform: `translate(${dx}px,${dy}px) scale(${echelle})` }, {}], { delay: t, duration: d });

  // ---------- Fond : lent zoom de la photo, cercles qui s'éloignent du point comme un signal ----------
  const reperes = !!hg.querySelector(".hg-calque");
  for (const p of hg.querySelectorAll(".hg-photo")) {
    if (reperes) continue; // les pastilles doivent rester sur leur point
    const z = Number(p.style.transform.match(/scale\(([\d.]+)\)/)?.[1]) || 1;
    if (!p.style.transformOrigin) p.style.transformOrigin = p.style.backgroundPosition || "50% 50%";
    jouer(p, [{ transform: `scale(${z})` }, { transform: `scale(${z * r.zoom})` }], { duration: duree * 1000, easing: "linear" });
  }
  const cercles = [...hg.querySelectorAll("svg.hg-deco:not(.hg-saison) circle")];
  if (cercles.length) {
    const periode = style === "calme" ? 3600 : 2400;
    const point = cercles.find((c) => c.getAttribute("fill") !== "none");
    cercles.filter((c) => c !== point).forEach((c, i) => jouer(c, [{ strokeOpacity: 0.45 }, { strokeOpacity: 1, strokeWidth: 4, offset: 0.25 }, { strokeOpacity: 0.45, offset: 0.7 }, { strokeOpacity: 0.45 }], { delay: i * (periode / 12), duration: periode, iterations: Infinity, easing: "ease-in-out" }));
    if (point) {
      point.style.transformBox = "fill-box";
      point.style.transformOrigin = "center";
      jouer(point, [{ transform: "scale(1)" }, { transform: "scale(1.22)", offset: 0.12 }, { transform: "scale(1)", offset: 0.4 }, { transform: "scale(1)" }], { duration: periode, iterations: Infinity, easing: "ease-in-out" });
    }
  }

  // ---------- Contenu, de haut en bas ----------
  const corps = hg.querySelector(".hg-corps");
  const blocs = corps ? [...corps.children] : [];
  // Ce que la personne lit d'abord reste en place sur la première diapo
  const titre = accroche ? Math.max(0, blocs.findIndex((b) => b.matches("h1, h2, blockquote, .hg-chiffre, .hg-bulle, .hg-mythe"))) : -1;
  const unites = blocs.slice(titre + 1).flatMap((b) => (b.matches(SUITES) && b.children.length ? [...b.children] : b.querySelector(":scope > ul > li") ? [b, ...b.querySelectorAll(":scope > ul > li")] : [b]));
  // Tout est en place avant la moitié du temps, pour laisser lire
  const debut = attente * 600 + (accroche ? 250 : 60);
  const pas = Math.min(r.pas, Math.max(40, (duree * 500 - debut - r.duree) / Math.max(1, unites.length)));
  let t = debut;
  const details = (u, quand) => {
    for (const c of u.matches(".hg-chiffre") ? [u] : u.querySelectorAll(".hg-mesures strong")) {
      const f = compteur(c);
      if (f) compteurs.push({ f, debut: quand, duree: style === "calme" ? 1300 : 900 });
    }
    for (const j of u.querySelectorAll(".hg-jauge-b i")) (j.style.transformOrigin = "0 50%"), jouer(j, [{ transform: "scaleX(0)" }, { transform: "scaleX(1)" }], { delay: quand + 250, duration: 1100 });
    for (const c of u.querySelectorAll(".hg-case svg")) jouer(c, [{ transform: "scale(0)" }, { transform: "scale(1.15)", offset: 0.7 }, { transform: "scale(1)" }], { delay: quand + 260, duration: 420 });
    const g = u.querySelector("svg.hg-graphique");
    if (g) graphique(g, quand + 200);
  };
  function graphique(g, quand) {
    const d = style === "calme" ? 1500 : 1000;
    const tracer = (el) => (el.setAttribute("pathLength", "1"), (el.style.strokeDasharray = "1 2"), jouer(el, [{ strokeDashoffset: 1, opacity: 0 }, { opacity: 1, offset: 0.02 }, { strokeDashoffset: 0, opacity: 1 }], { delay: quand, duration: d, easing: "ease-in-out" }));
    const ligne = g.querySelector("polyline");
    const barres = [...g.querySelectorAll('rect[rx="18"]')];
    const vals = [...g.querySelectorAll(".hg-g-val")];
    if (ligne) {
      tracer(ligne);
      const pts = [...g.querySelectorAll("circle")];
      pts.forEach((c, i) => {
        const q = quand + (pts.length > 1 ? (i / (pts.length - 1)) * d * 0.9 : 0);
        for (const el of [c, vals[i]]) if (el) jouer(el, [{ opacity: 0 }, { opacity: 1 }], { delay: q, duration: 260 });
      });
    } else if (barres.length) barres.forEach((b, i) => {
      b.style.transformBox = "fill-box";
      b.style.transformOrigin = "50% 100%";
      jouer(b, [{ transform: "scaleY(0)" }, { transform: "scaleY(1)" }], { delay: quand + i * 90, duration: d * 0.6 });
      if (vals[i]) jouer(vals[i], [{ opacity: 0 }, { opacity: 1 }], { delay: quand + i * 90 + d * 0.45, duration: 260 });
    });
    else {
      const arc = g.querySelector('path[stroke="var(--graph)"]');
      if (arc) tracer(arc);
      const bout = g.querySelector("circle");
      if (bout) jouer(bout, [{ opacity: 0, transform: "scale(.4)", transformBox: "fill-box", transformOrigin: "center" }, { opacity: 1, transform: "scale(1)", transformBox: "fill-box", transformOrigin: "center" }], { delay: quand + d * 0.9, duration: 300 });
    }
  }
  for (const b of blocs.slice(0, titre + 1)) if (!accroche || !b.matches(".hg-chiffre")) details(b, debut); // un chiffre d'accroche se lit dès la première image
  for (const u of unites) {
    if (style === "rythme" && u.matches("h1, h2, blockquote")) {
      const l = mots(u), p = Math.min(90, 700 / l.length);
      l.forEach((m, i) => entrer(m, t + i * p, { dy: 60 }));
      t += Math.min(l.length * p, 500);
    } else if (u.matches(".hg-pastille")) entrer(u, t, { dy: r.dy / 2, echelle: 0.86 });
    else if (u.matches(".hg-notif")) entrer(u, t, { dy: -40, echelle: 0.96 });
    else if (u.matches(".hg-col")) entrer(u, t, { dy: 0, dx: u.matches(".hg-mise") ? 60 : -60 });
    else entrer(u, t);
    details(u, t);
    t += pas;
  }
  // Pastilles et loupes sur une photo : une par une, après les textes
  hg.querySelectorAll(".hg-repere, .hg-loupe").forEach((x, i) => jouer(x, x.matches(".hg-loupe") ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 0, transform: "scale(.3)" }, { opacity: 1, transform: "scale(1.15)", offset: 0.7 }, { opacity: 1, transform: "scale(1)" }], { delay: debut + 300 + i * Math.min(350, (duree * 400) / 8), duration: 420 }));

  return {
    placer(secondes) {
      const ms = Math.max(0, secondes * 1000);
      for (const a of anims) a.currentTime = ms;
      for (const c of compteurs) c.f(Math.min(1, Math.max(0, (ms - c.debut) / c.duree)));
    },
  };
}

// Monte une vidéo du plan dans scene. rendus : { numéro de diapo: html }
export function monter(scene, video, rendus, { style = "calme" } = {}) {
  const { transition } = STYLES_VIDEO[style];
  scene.innerHTML = video.segments.map((s) => `<div class="plan">${rendus[s.n]}</div>`).join("");
  const plans = [...scene.children].map((el, i) => {
    const s = video.segments[i];
    return { el, s, anime: animer(el.querySelector(".hg"), { style, duree: s.duree + (i < video.segments.length - 1 ? transition : 0), attente: i ? transition : 0, accroche: i === 0 }) };
  });
  const adoucir = (x) => (x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2);
  return {
    duree: video.duree,
    placer(t) {
      t = Math.min(t, video.duree - 1e-6);
      const i = Math.max(0, plans.findIndex((p) => t < p.s.fin));
      const k = i && t - plans[i].s.debut < transition ? (t - plans[i].s.debut) / transition : 1;
      plans.forEach(({ el, s, anime }, j) => {
        const visible = j === i || (j === i - 1 && k < 1);
        el.style.display = visible ? "" : "none";
        if (!visible) return;
        anime.placer(t - s.debut);
        const e = adoucir(k);
        if (style === "rythme") el.style.transform = k < 1 ? `translateX(${j === i ? 100 * (1 - e) : -100 * e}%)` : "";
        else el.style.opacity = j === i ? e : 1;
      });
      return i;
    },
  };
}
