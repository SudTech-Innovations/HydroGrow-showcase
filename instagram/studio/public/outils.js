// Petits outils partagés par les écrans du studio (navigateur).
import { FORMATS, ICONES, rendreDiapo } from "./modeles.js";
import { chargerMarque } from "./marque.js";

export const $ = (s, el = document) => el.querySelector(s);
export const $$ = (s, el = document) => [...el.querySelectorAll(s)];
export const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
export const svgIcone = (cle) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${ICONES[cle] ?? ""}</svg>`;

export const marque = await chargerMarque();

// Préférences d'affichage, gardées par le navigateur
export const lireLocal = (k, d) => { try { return localStorage.getItem(`studio-${k}`) ?? d; } catch { return d; } };
export const ecrireLocal = (k, v) => { try { localStorage.setItem(`studio-${k}`, v); } catch {} };

export function toast(texte, action = null, duree = 2400) {
  const t = $("#toast");
  t.innerHTML = `<span>${esc(texte)}</span>${action ? `<button class="btn">${esc(action.libelle)}</button>` : ""}`;
  if (action) $("button", t).onclick = () => ((t.hidden = true), action.fn());
  t.hidden = false;
  clearTimeout(toast.t);
  toast.t = setTimeout(() => (t.hidden = true), duree);
}

export async function api(chemin, options = {}) {
  const r = await fetch(`/api/${chemin}`, { cache: "no-store", ...options });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.erreur ?? `Erreur ${r.status}`);
  return data;
}
export const envoyer = (chemin, methode, corps) => api(chemin, { method: methode, headers: { "content-type": "application/json" }, body: JSON.stringify({ auteur: "humain", ...corps }) });

export const ctxDiapo = (p, i) => ({ ...marque, format: p.format ?? "portrait", pied: p.pied ?? "pagination", site: p.site ?? "hydrogrow.fr", decor: p.decor ?? "", page: i + 1, total: p.diapos.length });

// Vignette : la diapo à taille réelle, réduite par transform. `largeur` est un maximum : dans une
// colonne plus étroite, la diapo entière rétrécit (échelle calculée dans studio.css)
export function vignette(p, i, largeur) {
  const f = FORMATS[p.format ?? "portrait"];
  return `<div class="vignette" style="width:${largeur}px;aspect-ratio:${f.l}/${f.h};--l:${f.l}px"><div class="echelle">${rendreDiapo(p.diapos[i], ctxDiapo(p, i))}</div></div>`;
}

export function ouvrirModale(titre, html, { large = true } = {}) {
  const m = $("#modale");
  $("#modale-titre").textContent = titre;
  $("#modale-corps").innerHTML = html;
  m.style.width = large === "telephone" ? "fit-content" : large ? "" : "min(560px, calc(100vw - 48px))";
  m.classList.toggle("modale-telephone", large === "telephone");
  if (!m.open) m.showModal();
  return $("#modale-corps");
}
export const fermerModale = () => $("#modale").close();

export function slugifier(s) {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").replace(/^(.{0,50})(-.*)?$/, "$1") || "post";
}

export const dateCourte = (iso, opts = { day: "numeric", month: "short", year: "numeric" }) => (iso ? new Date(`${iso}T12:00`).toLocaleDateString("fr-FR", opts) : "");
