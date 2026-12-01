// Mesures sur le rendu réel des diapos (navigateur) : débordement, contraste du texte posé
// sur une photo, et texte trop petit pour un téléphone (LEG-03). Utilisé par le studio et par
// rendu.html (mesure=1), donc aussi par verifier_projet côté MCP.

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
  // Même calcul que background-size: cover / zoom et background-position
  const [px, py] = photo.style.backgroundPosition.split(" ").map((v) => parseFloat(v) / 100);
  const zoom = photo.style.backgroundSize.match(/^([\d.]+)%/)?.[1];
  let sw, sh;
  if (zoom) (sw = (W * zoom) / 100), (sh = (sw * im.naturalHeight) / im.naturalWidth);
  else {
    const s = Math.max(W / im.naturalWidth, H / im.naturalHeight);
    (sw = im.naturalWidth * s), (sh = im.naturalHeight * s);
  }
  g.drawImage(im, (W - sw) * (px || 0.5) * r, (H - sh) * (py || 0.5) * r, sw * r, sh * r);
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
function petits(hg) {
  const cadre = hg.querySelector(".hg-cadre");
  if (!cadre) return null;
  let taille = Infinity, car = 0;
  const w = document.createTreeWalker(cadre, NodeFilter.SHOW_TEXT);
  for (let n = w.nextNode(); n; n = w.nextNode()) {
    const t = n.textContent.trim();
    if (!t || !n.parentElement) continue;
    const cs = getComputedStyle(n.parentElement);
    if (cs.display === "none" || cs.visibility === "hidden" || n.parentElement.closest(".hg-pied")) continue;
    const fs = parseFloat(cs.fontSize);
    taille = Math.min(taille, fs);
    if (fs <= 32) car += t.length;
  }
  return taille === Infinity ? null : { taille, car };
}

// racines : les éléments .hg dans l'ordre des diapos
export async function mesurer(racines) {
  const out = { deborde: [], contraste: {}, petits: {} };
  await Promise.all(
    [...racines].map(async (hg, i) => {
      const c = hg.querySelector(".hg-corps");
      if (c && (c.scrollHeight > c.clientHeight + 2 || c.scrollWidth > c.clientWidth + 2)) out.deborde.push(i);
      const r = await contraste(hg).catch(() => null);
      if (r != null) out.contraste[i] = r;
      const p = petits(hg);
      if (p) out.petits[i] = p;
    }),
  );
  out.deborde.sort((a, b) => a - b);
  return out;
}
