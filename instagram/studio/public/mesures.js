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

// Plus faible contraste entre le texte et la photo voilée en dessous (null si pas de photo)
async function contraste(hg) {
  const photo = hg.querySelector(":scope > .hg-photo");
  if (!photo) return null;
  const src = photo.style.backgroundImage.match(/url\(["']?(.*?)["']?\)/)?.[1];
  const im = src && (await chargerImage(src));
  if (!im?.naturalWidth) return null;
  const W = parseFloat(hg.style.width), H = parseFloat(hg.style.height);
  const boite = hg.getBoundingClientRect();
  const k = boite.width / W || 1;
  const r = 0.25;
  const cv = document.createElement("canvas");
  cv.width = Math.round(W * r);
  cv.height = Math.round(H * r);
  const g = cv.getContext("2d", { willReadFrequently: true });
  // Même calcul que background-size: cover et background-position, puis le zoom (scale autour du point cadré)
  const [px, py] = photo.style.backgroundPosition.split(" ").map((v) => (v ? parseFloat(v) / 100 : 0.5));
  const z = zoomPhoto(photo);
  const s = Math.max(W / im.naturalWidth, H / im.naturalHeight);
  const sw = im.naturalWidth * s, sh = im.naturalHeight * s;
  const ox = px * W, oy = py * H;
  g.drawImage(im, (ox + z * ((W - sw) * px - ox)) * r, (oy + z * ((H - sh) * py - oy)) * r, sw * z * r, sh * z * r);
  let pixels;
  try { pixels = g.getImageData(0, 0, cv.width, cv.height).data; } catch { return null; }
  const voile = opaciteVoile(hg.querySelector(":scope > .hg-voile, :scope > .hg-voile-bas"));
  const nuit = [8, 23, 43];
  let pire = Infinity;
  for (const el of hg.querySelectorAll(".hg-corps h1, .hg-corps h2, .hg-corps .hg-sur, .hg-corps .hg-texte")) {
    const b = el.getBoundingClientRect();
    if (!b.width) continue;
    const x0 = Math.max(0, Math.floor(((b.left - boite.left) / k) * r)), x1 = Math.min(cv.width, Math.ceil(((b.right - boite.left) / k) * r));
    const y0 = Math.max(0, Math.floor(((b.top - boite.top) / k) * r)), y1 = Math.min(cv.height, Math.ceil(((b.bottom - boite.top) / k) * r));
    const lums = [];
    for (let y = y0; y < y1; y++) {
      const a = voile(y / cv.height);
      for (let x = x0; x < x1; x++) {
        const o = (y * cv.width + x) * 4;
        lums.push(luminance(...[0, 1, 2].map((c) => pixels[o + c] * (1 - a) + nuit[c] * a)));
      }
    }
    if (!lums.length) continue;
    lums.sort((a, b) => a - b);
    const texte = luminance(...rgb(getComputedStyle(el).color));
    // Le fond le plus défavorable au texte (le plus clair pour un texte clair), sans les pixels isolés
    const fond = texte > 0.5 ? lums[Math.floor(lums.length * 0.92)] : lums[Math.floor(lums.length * 0.08)];
    pire = Math.min(pire, rapport(texte, fond));
  }
  return pire === Infinity ? null : Math.round(pire * 10) / 10;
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

// racines : les éléments .hg dans l'ordre des diapos
export async function mesurer(racines) {
  const out = { deborde: [], contraste: {}, petits: {}, ajustements: {}, resolution: {} };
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
      if (r != null) out.contraste[i] = r;
      const p = petits(hg);
      if (p) out.petits[i] = p;
    }),
  );
  out.deborde.sort((a, b) => a - b);
  return out;
}
