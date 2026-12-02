// Annotateur de photo (CRE-06) : pastilles numérotées et loupes posées sur la photo d'une diapo.
// Sans DOM : partagé par le studio, l'export, le serveur et le serveur MCP.
//
// Un repère : { id, type: "pastille" | "loupe", x, y, texte, cote, bx, by, taille, grossissement }
//   x, y           point visé, en % de l'image entière (0,0 = coin haut gauche) : il suit le détail
//                  quand la photo est recadrée, zoomée ou déclinée dans un autre format
//   cote           côté de l'étiquette : "" (automatique), "gauche" ou "droite"
//   bx, by         loupe : centre du cercle agrandi, en % du cadre de la photo
//   taille         loupe : diamètre du cercle, en % de la largeur du cadre
//   grossissement  loupe : agrandissement du détail (1,5 à 6 fois)
// La proportion de l'image (photoRatio = largeur / hauteur) permet de placer les repères en CSS,
// sans connaître la taille du cadre. Le studio et le serveur la remplissent.

export const REPERES_MAX = 8;
export const LEGENDES = { liste: "Liste numérotée", etiquettes: "Étiquettes sur la photo", aucune: "Numéros seuls" };

const borne = (v, min, max, defaut) => {
  const n = v === "" || v == null ? NaN : Number(v);
  return Math.round(Math.max(min, Math.min(max, Number.isFinite(n) ? n : defaut)) * 10) / 10;
};
const idRepere = () => Math.random().toString(36).slice(2, 8);

// Remet une liste de repères en forme (valeurs bornées, ids uniques). Sans effet sur une liste déjà propre.
export function nettoyerReperes(liste) {
  const vus = new Set();
  return (Array.isArray(liste) ? liste : [])
    .filter((r) => r && typeof r === "object")
    .slice(0, REPERES_MAX)
    .map((r) => {
      let id = String(r.id ?? "").replace(/[^\w-]/g, "").slice(0, 24);
      if (!id || vus.has(id)) id = idRepere();
      vus.add(id);
      const x = borne(r.x, 0, 100, 50), y = borne(r.y, 0, 100, 50);
      const commun = { id, type: r.type === "loupe" ? "loupe" : "pastille", x, y, texte: String(r.texte ?? "").replace(/\s+/g, " ").slice(0, 120), cote: ["gauche", "droite"].includes(r.cote) ? r.cote : "" };
      if (commun.type === "pastille") return commun;
      return { ...commun, bx: borne(r.bx, 0, 100, x > 50 ? 27 : 73), by: borne(r.by, 0, 100, y > 50 ? 27 : 73), taille: borne(r.taille, 15, 70, 38), grossissement: borne(r.grossissement, 1.5, 6, 2.5) };
    });
}

// Numéro affiché : les pastilles en ont toujours un, une loupe seulement si elle a une légende
export function numeros(liste) {
  let n = 0;
  return liste.map((r) => (r.type === "pastille" || r.texte.trim() ? ++n : null));
}

export const textesReperes = (champs) => (Array.isArray(champs?.reperes) ? champs.reperes.map((r) => String(r?.texte ?? "").trim()).filter(Boolean) : []);

// ---------- Passage image ↔ cadre ----------
// La photo est en « cover », cadrée par posX/posY, puis agrandie de zoom autour du point cadré.

const geometrie = (champs, W, H) => {
  const r = Number(champs.photoRatio) || 1.5;
  const l = Math.max(W, H * r), h = Math.max(H, W / r);
  return { l, h, px: Number(champs.posX ?? 50) / 100, py: Number(champs.posY ?? 50) / 100, z: Math.max(100, Math.min(300, Number(champs.zoom) || 100)) / 100 };
};
// % de l'image → % du cadre (hors de 0-100 = rogné)
export function versCadre(x, y, champs, W, H) {
  const g = geometrie(champs, W, H);
  const axe = (v, C, T, p) => ((p * C + g.z * ((C - T) * p + (T * v) / 100 - p * C)) / C) * 100;
  return { x: axe(x, W, g.l, g.px), y: axe(y, H, g.h, g.py) };
}
// Point du cadre (px) → % de l'image
export function versImage(X, Y, champs, W, H) {
  const g = geometrie(champs, W, H);
  const axe = (V, C, T, p) => (((V - p * C) / g.z + p * C - (C - T) * p) / T) * 100;
  return { x: borne(axe(X, W, g.l, g.px), 0, 100, 50), y: borne(axe(Y, H, g.h, g.py), 0, 100, 50) };
}

// ---------- Rendu ----------

// Calque posé sur la photo. boite = proportions du cadre (sert seulement à choisir le côté des étiquettes)
export function calqueReperes(d, { riche, l = 1.2, h = 1 }) {
  const liste = nettoyerReperes(d.reperes);
  if (!liste.length || !d.image) return "";
  const nums = numeros(liste);
  const etiquettes = d.reperesLegendes === "etiquettes";
  const g = geometrie(d, l, h);
  const image = encodeURI(d.image).replace(/'/g, "%27");
  // Loupes d'abord : une pastille reste visible par-dessus un cercle agrandi
  const rendu = liste.map((r, i) => {
    const p = r.type === "loupe" ? { x: r.bx } : versCadre(r.x, r.y, d, l, h);
    const cote = r.cote || (p.x > 55 ? "gauche" : "droite");
    const etiquette = etiquettes && r.texte.trim() ? `<span class="hg-rep-texte" data-cote="${cote}">${riche(r.texte)}</span>` : "";
    const vise = `--x:${r.x / 100};--y:${r.y / 100}`;
    if (r.type === "pastille") return `<div class="hg-repere" data-repere="${r.id}" data-prise="cible" style="${vise}"><b>${nums[i]}</b>${etiquette}</div>`;
    const s = `${vise};--bx:${r.bx / 100};--by:${r.by / 100};--d:${r.taille / 100};--g:${r.grossissement}`;
    return `<div class="hg-loupe" data-repere="${r.id}" style="${s}"><div class="hg-loupe-trait"></div><div class="hg-loupe-cible" data-prise="cible"></div><div class="hg-loupe-bulle" data-prise="bulle" style="background-image:url('${image}')"></div>${nums[i] ? `<div class="hg-loupe-num"><b>${nums[i]}</b></div>` : ""}${etiquette ? `<div class="hg-loupe-texte">${riche(r.texte)}</div>` : ""}</div>`;
  });
  const ordre = [...rendu.filter((_, i) => liste[i].type === "loupe"), ...rendu.filter((_, i) => liste[i].type !== "loupe")];
  return `<div class="hg-calque" style="--r:${Number(d.photoRatio) || 1.5};--px:${g.px};--py:${g.py};--z:${g.z}">${ordre.join("")}</div>`;
}

// Liste numérotée des légendes, sous la photo ou en bas de la diapo
export function listeReperes(d, { riche }) {
  const liste = nettoyerReperes(d.reperes);
  if (!d.image || (d.reperesLegendes ?? "liste") !== "liste") return "";
  const nums = numeros(liste);
  const lignes = liste.map((r, i) => (r.texte.trim() ? { n: nums[i], t: r.texte } : null)).filter(Boolean);
  if (!lignes.length) return "";
  const deux = lignes.length > 2 && lignes.every((x) => x.t.length <= 26);
  return `<ol class="hg-reperes${deux ? " hg-reperes-deux" : ""}">${lignes.map((x) => `<li><b>${x.n}</b><span>${riche(x.t)}</span></li>`).join("")}</ol>`;
}
