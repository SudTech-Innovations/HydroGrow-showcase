// Mesures sur le rendu réel des diapos (navigateur) : débordement, contraste du texte posé
// sur une photo, et texte trop petit pour un téléphone (LEG-03). Utilisé par le studio et par
// rendu.html (mesure=1), donc aussi par verifier_projet côté MCP.
// Ajustement automatique (EDI-02) : la plus grande taille du corps, entre 100 % et TAILLE_MIN,
// qui fait tenir le contenu dans le cadre sans descendre sous TEXTE_MIN px.
// Résolution (EDI-04) : agrandissement de la photo de fond (1 = un pixel de l'image par pixel exporté).

export const TAILLE_MIN = 85; // % de la taille normale du corps
export const TEXTE_MIN = 24; // px à 1080 de large (≈ 9 px sur un téléphone)

const images = new Map();
function chargerImage(src) {
  if (!images.has(src))
    images.set(src, new Promise((ok) => {
      const im = new Image();
      im.onload = () => ok(im);
      im.onerror = () => ok(null);
      im.src = src;
    }));
  return images.get(src);
}

const zoomPhoto = (photo) => parseFloat(photo.style.transform.match(/scale\(([\d.]+)\)/)?.[1]) || 1;
const lin = (c) => ((c /= 255) <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const luminance = (r, g, b) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
const rapport = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
const rgb = (s) => (String(s).match(/[\d.]+/g) ?? [0, 0, 0, 1]).map(Number);

// Le voile est un dégradé vertical de nuit marine : son opacité à la hauteur y (0 à 1)
function opaciteVoile(el) {
  if (!el) return () => 0;
  const g = getComputedStyle(el).backgroundImage;
  const arrets = [...g.matchAll(/rgba?\(([^)]+)\)\s*([\d.]+)%/g)].map((m) => {
    const v = m[1].split(",").map(Number);
    return { a: v[3] ?? 1, p: Number(m[2]) / 100 };
  });
  if (!arrets.length) return () => 0;
  return (y) => {
    if (y <= arrets[0].p) return arrets[0].a;
    for (let i = 1; i < arrets.length; i++)
      if (y <= arrets[i].p) {
        const a = arrets[i - 1], b = arrets[i];
        return a.a + ((b.a - a.a) * (y - a.p)) / (b.p - a.p || 1);
      }
    return arrets.at(-1).a;
  };
}

const imageDe = async (el) => {
  const src = el?.style.backgroundImage.match(/url\(["']?(.*?)["']?\)/)?.[1];
  const im = src && (await chargerImage(src));
  return im?.naturalWidth ? im : null;
};

// Dessine l'image de décor (CRE-07) comme le navigateur : cover ou contain, bords fondus (mêmes
// dégradés que diapo.css), opacité et effacement du fond uni
function dessinerDecor(g, el, im, r) {
  const l = Math.round(el.offsetWidth * r), h = Math.round(el.offsetHeight * r);
  if (!l || !h) return;
  const cs = getComputedStyle(el);
  const cv = document.createElement("canvas");
  cv.width = l;
  cv.height = h;
  const d = cv.getContext("2d");
  const s = Math[cs.backgroundSize === "contain" ? "min" : "max"](l / im.naturalWidth, h / im.naturalHeight);
  const il = im.naturalWidth * s, ih = im.naturalHeight * s;
  d.drawImage(im, (l - il) / 2, (h - ih) / 2, il, ih);
  if (el.dataset.fusion === "fondu") {
    const p = el.dataset.position;
    const bandeau = p === "haut" || p === "bas";
    if (!bandeau) d.setTransform(l / Math.SQRT2, 0, 0, h / Math.SQRT2, l / 2, h / 2); // ellipse jusqu'aux coins
    const m = bandeau ? d.createLinearGradient(0, p === "haut" ? 0 : h, 0, p === "haut" ? h : 0) : d.createRadialGradient(0, 0, 0, 0, 0, 1);
    m.addColorStop(bandeau ? 0.5 : 0.45, "#000");
    m.addColorStop(bandeau ? 1 : 0.72, "transparent");
    d.globalCompositeOperation = "destination-in";
    d.fillStyle = m;
    bandeau ? d.fillRect(0, 0, l, h) : d.fillRect(-1, -1, 2, 2);
  }
  g.save();
  g.globalAlpha = Number(cs.opacity);
  g.globalCompositeOperation = cs.mixBlendMode === "normal" ? "source-over" : cs.mixBlendMode;
  g.drawImage(cv, el.offsetLeft * r, el.offsetTop * r);
  g.restore();
}

// Plus faible contraste entre le texte et l'image en dessous : { photo } (photo voilée, avec son
// décor éventuel) ou { decor } (image de décor sur un fond uni, si elle gêne), null sans image
async function contraste(hg) {
  const photo = hg.querySelector(":scope > .hg-photo");
  const elDecor = hg.querySelector(":scope > .hg-decor-image");
  if (!photo && !elDecor) return null;
  const [im, imDecor] = await Promise.all([imageDe(photo), imageDe(elDecor)]);
  if (!im && !imDecor) return null;
  const W = parseFloat(hg.style.width), H = parseFloat(hg.style.height);
  const boite = hg.getBoundingClientRect();
  const k = boite.width / W || 1;
  const r = 0.25;
  const cv = document.createElement("canvas");
  cv.width = Math.round(W * r);
  cv.height = Math.round(H * r);
  const g = cv.getContext("2d", { willReadFrequently: true });
  const uni = rgb(getComputedStyle(hg).backgroundColor);
  g.fillStyle = `rgb(${uni.slice(0, 3).join(",")})`;
  g.fillRect(0, 0, cv.width, cv.height);
  if (im) dessinerPhoto();
  if (imDecor) dessinerDecor(g, elDecor, imDecor, r);
  function dessinerPhoto() {
    // Même calcul que background-size: cover et background-position, puis le zoom (scale autour du point cadré)
    const [px, py] = photo.style.backgroundPosition.split(" ").map((v) => (v ? parseFloat(v) / 100 : 0.5));
    const z = zoomPhoto(photo);
    // Une mosaïque (CRE-09) ne montre qu'une partie d'une photo plus large que la diapo
    const L = photo.offsetWidth || W, x0 = photo.offsetLeft;
    const s = Math.max(L / im.naturalWidth, H / im.naturalHeight);
    const sw = im.naturalWidth * s, sh = im.naturalHeight * s;
    const ox = px * L, oy = py * H;
    g.drawImage(im, (x0 + ox + z * ((L - sw) * px - ox)) * r, (oy + z * ((H - sh) * py - oy)) * r, sw * z * r, sh * z * r);
    const voile = opaciteVoile(hg.querySelector(":scope > .hg-voile, :scope > .hg-voile-bas"));
    for (let y = 0; y < cv.height; y++) {
      g.fillStyle = `rgba(8,23,43,${voile(y / cv.height)})`;
      g.fillRect(0, y, cv.width, 1);
    }
  }
  let pixels;
  try { pixels = g.getImageData(0, 0, cv.width, cv.height).data; } catch { return null; }
  let pire = Infinity;
  for (const el of hg.querySelectorAll(`.hg-corps h1, .hg-corps h2, .hg-corps .hg-sur, .hg-corps .hg-texte${imDecor ? ", .hg-corps .hg-chiffre, .hg-corps blockquote, .hg-logo, .hg-pied > span" : ""}`)) {
    const b = el.getBoundingClientRect();
    if (!b.width) continue;
    const x0 = Math.max(0, Math.floor(((b.left - boite.left) / k) * r)), x1 = Math.min(cv.width, Math.ceil(((b.right - boite.left) / k) * r));
    const y0 = Math.max(0, Math.floor(((b.top - boite.top) / k) * r)), y1 = Math.min(cv.height, Math.ceil(((b.bottom - boite.top) / k) * r));
    const lums = [];
    for (let y = y0; y < y1; y++) {
      for (let x = x0; x < x1; x++) {
        const o = (y * cv.width + x) * 4;
        lums.push(luminance(...[0, 1, 2].map((c) => pixels[o + c])));
      }
    }
    if (!lums.length) continue;
    lums.sort((a, b) => a - b);
    const texte = luminance(...rgb(getComputedStyle(el).color));
    // Le fond le plus défavorable au texte (le plus clair pour un texte clair), sans les pixels isolés
    const fond = texte > 0.5 ? lums[Math.floor(lums.length * 0.92)] : lums[Math.floor(lums.length * 0.08)];
    const t = rapport(texte, fond);
    // Sur un fond uni, seule la part due au décor compte : les couleurs de la charte sont déjà choisies
    if (!im && t > rapport(texte, luminance(...uni)) * 0.9) continue;
    pire = Math.min(pire, t);
  }
  return pire === Infinity ? null : { [im ? "photo" : "decor"]: Math.round(pire * 10) / 10 };
}

// Plus petite taille de texte visible (px à 1080 de large) et nombre de caractères en petit (≤ 32 px)
// racine : la diapo entière (.hg-cadre) ou seulement le corps. Tient compte de l'ajustement (zoom).
function petits(hg, cadre = hg.querySelector(".hg-cadre")) {
  if (!cadre) return null;
  let taille = Infinity, car = 0;
  const w = document.createTreeWalker(cadre, NodeFilter.SHOW_TEXT);
  for (let n = w.nextNode(); n; n = w.nextNode()) {
    const t = n.textContent.trim();
    if (!t || !n.parentElement) continue;
    const cs = getComputedStyle(n.parentElement);
    if (cs.display === "none" || cs.visibility === "hidden" || n.parentElement.closest(".hg-pied")) continue;
    const fs = parseFloat(cs.fontSize) * (n.parentElement.currentCSSZoom ?? 1);
    taille = Math.min(taille, fs);
    if (fs <= 32) car += t.length;
  }
  return taille === Infinity ? null : { taille, car };
}

const deborde = (c) => c.scrollHeight > c.clientHeight + 2 || c.scrollWidth > c.clientWidth + 2;

// Plus grande taille du corps (en %, de 100 à TAILLE_MIN) où rien ne déborde : 100 si le texte
// tient déjà en taille normale, 0 si même à TAILLE_MIN il ne tient pas (ou deviendrait trop petit)
export function tailleIdeale(hg) {
  const c = hg.querySelector(".hg-corps");
  if (!c) return null;
  const avant = c.style.zoom;
  let trouve = 0;
  for (let t = 100; t >= TAILLE_MIN; t--) {
    c.style.zoom = String(t / 100);
    if (deborde(c)) continue;
    if ((petits(hg, c)?.taille ?? Infinity) >= TEXTE_MIN - 0.01) trouve = t;
    break;
  }
  c.style.zoom = avant;
  return trouve;
}

// Agrandissement de la photo de fond : > 1 = l'image est étirée (floue au-delà de 1,25 environ)
async function resolution(hg) {
  const photo = hg.querySelector(":scope > .hg-photo") ?? hg.querySelector(".hg-photo");
  const src = photo?.style.backgroundImage.match(/url\(["']?(.*?)["']?\)/)?.[1];
  if (!src || /\.svg$/i.test(src)) return null;
  const im = await chargerImage(src);
  if (!im?.naturalWidth) return null;
  // Taille de la photo en pixels exportés (offsetWidth ignore la réduction d'écran et le zoom)
  const W = photo.offsetWidth, H = photo.offsetHeight;
  if (!W || !H) return null;
  const e = Math.max(W / im.naturalWidth, H / im.naturalHeight) * zoomPhoto(photo);
  return { src, l: im.naturalWidth, h: im.naturalHeight, facteur: Math.round(e * 100) / 100 };
}

// Repères d'une photo (CRE-06) : ids hors du cadre, cachés par un texte, ou trop agrandis (flous)
async function reperes(hg) {
  const calque = hg.querySelector(".hg-calque");
  if (!calque) return null;
  const c = calque.getBoundingClientRect();
  if (!c.width) return null;
  const k = c.width / calque.offsetWidth;
  const im = await imageDe(hg.querySelector(".hg-photo"));
  const textes = [...hg.querySelectorAll(".hg-corps > :not(.hg-photo-cadre, .hg-portrait-photo, .hg-fete-visuel), .hg-pied > *, .hg-entete > *")].map((e) => e.getBoundingClientRect()).filter((b) => b.width && b.height);
  const out = { hors: [], masques: [], flous: [] };
  for (const el of calque.querySelectorAll("[data-repere]")) {
    const id = el.dataset.repere;
    const vise = (el.querySelector('[data-prise="cible"]') ?? el.querySelector("b") ?? el).getBoundingClientRect();
    const bulle = el.querySelector('[data-prise="bulle"]');
    const zones = [vise, bulle?.getBoundingClientRect()].filter(Boolean);
    const centre = (b) => [(b.left + b.right) / 2, (b.top + b.bottom) / 2];
    // Le point visé doit être visible, et le cercle agrandi presque entier (un dixième de marge)
    const dehors = zones.some((b, i) => {
      const [x, y] = centre(b);
      const m = i ? b.width * 0.4 : 0;
      return x - m < c.left || x + m > c.right || y - m < c.top || y + m > c.bottom;
    });
    if (dehors) out.hors.push(id);
    else if (zones.some((b, i) => { const [x, y] = centre(b), m = i ? b.width * 0.3 : 12 * k; return textes.some((t) => x + m > t.left && x - m < t.right && y + m > t.top && y - m < t.bottom); })) out.masques.push(id);
    const large = bulle && parseFloat(getComputedStyle(bulle).backgroundSize);
    if (im && large && !/\.svg$/i.test(im.src) && large / im.naturalWidth > 4) out.flous.push(id);
  }
  return out.hors.length || out.masques.length || out.flous.length ? out : null;
}

// racines : les éléments .hg dans l'ordre des diapos
export async function mesurer(racines) {
  const out = { deborde: [], contraste: {}, contrasteDecor: {}, petits: {}, ajustements: {}, resolution: {}, reperes: {} };
  await Promise.all(
    [...racines].map(async (hg, i) => {
      const c = hg.querySelector(".hg-corps");
      if (c && deborde(c)) {
        out.deborde.push(i);
        out.ajustements[i] = tailleIdeale(hg);
      }
      const res = await resolution(hg).catch(() => null);
      if (res) out.resolution[i] = res;
      const r = await contraste(hg).catch(() => null);
      if (r?.photo != null) out.contraste[i] = r.photo;
      if (r?.decor != null) out.contrasteDecor[i] = r.decor;
      const rep = await reperes(hg).catch(() => null);
      if (rep) out.reperes[i] = rep;
      const p = petits(hg);
      if (p) out.petits[i] = p;
    }),
  );
  out.deborde.sort((a, b) => a - b);
  return out;
}
