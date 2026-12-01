// Décors de saison : neige en points, flocons, étoiles et branches de sapin au trait, en aplats
// et aux couleurs de la charte. Ces formes saisonnières complètent le point (planche 13) : on les
// réserve aux fêtes.

export const DECORS = { "": "Aucun", hiver: "Hiver" };

// Suite pseudo-aléatoire stable : le même décor à chaque rendu, différent d'une diapo à l'autre
function hasard(graine) {
  let s = (graine * 9301 + 49297) % 233280;
  return () => (s = (s * 9301 + 49297) % 233280) / 233280;
}

const n1 = (v) => Math.round(v * 10) / 10;
const point = (x, y, r, classe) => `<circle class="${classe}" cx="${Math.round(x)}" cy="${Math.round(y)}" r="${r}"/>`;

// Flocon au trait : six branches portant chacune deux paires de barbes
function flocon(x, y, r, classe = "hv-flocon") {
  const barbe = (d, t) => `M0 ${n1(-d)}l${n1(-t * 0.87)} ${n1(-t * 0.5)}M0 ${n1(-d)}l${n1(t * 0.87)} ${n1(-t * 0.5)}`;
  const bras = `M0 0V${-r}${barbe(r * 0.45, r * 0.32)}${barbe(r * 0.72, r * 0.22)}`;
  return `<g class="${classe}" transform="translate(${n1(x)} ${n1(y)})">${[0, 60, 120, 180, 240, 300].map((a) => `<path d="${bras}" transform="rotate(${a})"/>`).join("")}</g>`;
}

// Étoile à quatre pointes
const etoile = (x, y, r, classe = "hv-etoile") => {
  const c = n1(r * 0.18);
  return `<path class="${classe}" transform="translate(${n1(x)} ${n1(y)})" d="M0 ${-r}Q${c} ${-c} ${r} 0Q${c} ${c} 0 ${r}Q${-c} ${c} ${-r} 0Q${-c} ${-c} 0 ${-r}Z"/>`;
};

// Branche de sapin de (x0, y0) à la pointe (x1, y1) : une tige courbe et des aiguilles
// tournées vers la pointe, de plus en plus courtes.
function branche(x0, y0, x1, y1, aiguille = 44, courbure = 0.08) {
  const cx = (x0 + x1) / 2 - (y1 - y0) * courbure, cy = (y0 + y1) / 2 + (x1 - x0) * courbure;
  const pas = Math.max(5, Math.round(Math.hypot(x1 - x0, y1 - y0) / 17));
  let d = `M${n1(x0)} ${n1(y0)}Q${n1(cx)} ${n1(cy)} ${n1(x1)} ${n1(y1)}`;
  for (let i = 1; i < pas; i++) {
    const t = i / pas, u = 1 - t;
    const x = u * u * x0 + 2 * u * t * cx + t * t * x1, y = u * u * y0 + 2 * u * t * cy + t * t * y1;
    const axe = Math.atan2(u * (cy - y0) + t * (y1 - cy), u * (cx - x0) + t * (x1 - cx));
    const long = aiguille * (1 - t * 0.55);
    for (const cote of [-1, 1]) d += `M${n1(x)} ${n1(y)}l${n1(Math.cos(axe + cote * 0.72) * long)} ${n1(Math.sin(axe + cote * 0.72) * long)}`;
  }
  return `<path class="hv-branche" d="${d}"/>`;
}

// Décor d'une diapo : il reste dans les marges, donc jamais sur le texte ni sur le logo
export function decorSvg(decor, f, { haut = 96, bas = 72, page = 1 } = {}) {
  if (decor !== "hiver") return "";
  const { l, h } = f;
  const alea = hasard(page);
  const entre = (a, b) => a + alea() * (b - a);
  let s = "";
  const neige = (n, x0, x1, y0, y1) => {
    const poses = [];
    for (let essai = 0; poses.length < n && essai < n * 8; essai++) {
      const x = entre(x0, x1), y = entre(y0, y1);
      if (poses.some(([a, b]) => Math.hypot(a - x, b - y) < 40)) continue;
      poses.push([x, y]);
      const t = alea();
      s += point(x, y, t > 0.8 ? 6 : t > 0.45 ? 4 : 3, t > 0.55 ? "hv-clair" : "hv-trame");
    }
  };
  const hautLibre = haut - 40, basLibre = bas - 20;
  // Branches : deux grandes dans des coins opposés, deux petites sur les côtés
  s += branche(l + 14, -6, l - 250, hautLibre - 14, 34, -0.04);
  s += branche(l + 14, -10, l - 42, haut + 170, 44);
  s += branche(-14, h + 10, 44, h - 290, 48);
  s += branche(-10, h + 8, 280, h - basLibre + 22, 30, -0.05);
  s += branche(-12, h * 0.46, 56, h * 0.46 - 56, 30);
  s += branche(l + 12, h * 0.66, l - 56, h * 0.66 + 40, 30);
  // Flocons et étoiles, dans les marges
  s += flocon(48, h * 0.62, 34) + flocon(l - 48, h * 0.46, 28) + flocon(46, h * 0.24, 22, "hv-flocon hv-doux");
  s += flocon(l - 50, h - 190, 32) + flocon(l * 0.5, hautLibre / 2 + 8, 18, "hv-flocon hv-doux");
  s += etoile(48, h * 0.33, 15) + etoile(l - 44, h * 0.57, 13) + etoile(l * 0.64, h - basLibre / 2, 12, "hv-etoile hv-clair") + etoile(l - 46, h * 0.3, 10, "hv-etoile hv-clair");
  neige(5, l * 0.3, l * 0.62, 14, hautLibre);
  neige(6, 18, 76, h * 0.14, h * 0.74);
  neige(6, l - 76, l - 18, h * 0.22, h * 0.84);
  neige(5, l * 0.34, l * 0.9, h - basLibre, h - 14);
  // D'une diapo à l'autre, le décor se retourne
  return `<svg class="hg-deco hg-hiver" viewBox="0 0 ${l} ${h}" aria-hidden="true"><g${page % 2 === 0 ? ` transform="matrix(-1 0 0 1 ${l} 0)"` : ""}>${s}</g></svg>`;
}

// Grand sapin en points, illustration de la carte de fêtes : gros points clairs pour dessiner,
// petits points bleus pour la trame, et le signal au sommet.
export function sapinSvg() {
  const x = 240, y = 86, pas = 62;
  let s = [40, 72].map((r) => `<circle class="hv-onde" cx="${x}" cy="${y}" r="${r}"/>`).join("") + point(x, y, 18, "hv-signal");
  for (let rang = 1; rang < 7; rang++)
    for (let k = 0; k <= rang; k++) {
      const bord = k === 0 || k === rang || rang === 6;
      s += point(x + (k - rang / 2) * pas, y + rang * pas, bord ? 15 : 8, bord ? "hv-clair" : "hv-trame");
    }
  s += point(x, y + 7 * pas, 15, "hv-trame") + point(x, y + 8 * pas, 15, "hv-trame");
  s += flocon(56, 150, 30) + flocon(430, 300, 24, "hv-flocon hv-doux") + etoile(405, 110, 18) + etoile(60, 360, 12, "hv-etoile hv-clair");
  return `<svg class="hg-sapin" viewBox="0 0 480 600" aria-hidden="true">${s}</svg>`;
}
