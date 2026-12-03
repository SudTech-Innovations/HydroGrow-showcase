// Décors de saison, au trait, en aplats et aux couleurs de la charte :
// - hiver : neige en points, flocons, étoiles et branches de sapin ;
// - printemps (CRE-09) : rameaux en fleurs, jeunes pousses, pétales et gouttes ;
// - été : soleil en points, feuilles de basilic, tomates cerises et gouttes ;
// - automne : feuilles qui tombent, épis, baies et vent.
// Ces formes complètent le point (planche 13) : on les réserve aux posts de saison.

export const DECORS = { "": "Aucun", printemps: "Printemps", ete: "Été", automne: "Automne", hiver: "Hiver" };
export const CONTENU_DECORS = {
  printemps: "rameaux en fleurs, jeunes pousses, pétales et gouttes",
  ete: "soleil en points, feuilles de basilic, tomates cerises et gouttes",
  automne: "feuilles qui tombent, épis, baies et vent",
  hiver: "neige, flocons, étoiles et branches de sapin",
};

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

// ---------- Formes des autres saisons (CRE-09) ----------

const pose = (x, y, angle, contenu, classe = "") => `<g${classe ? ` class="${classe}"` : ""} transform="translate(${n1(x)} ${n1(y)})${angle ? ` rotate(${n1(angle)})` : ""}">${contenu}</g>`;

// Tige courbe de (x0, y0) à (x1, y1) : son tracé, et des points le long avec la direction (degrés)
function tige(x0, y0, x1, y1, courbure, n) {
  const cx = (x0 + x1) / 2 - (y1 - y0) * courbure, cy = (y0 + y1) / 2 + (x1 - x0) * courbure;
  const points = Array.from({ length: n }, (_, k) => {
    const t = (k + 1) / (n + 1), u = 1 - t;
    return { t, x: u * u * x0 + 2 * u * t * cx + t * t * x1, y: u * u * y0 + 2 * u * t * cy + t * t * y1, axe: (Math.atan2(u * (cy - y0) + t * (y1 - cy), u * (cx - x0) + t * (x1 - cx)) * 180) / Math.PI };
  });
  return { d: `M${n1(x0)} ${n1(y0)}Q${n1(cx)} ${n1(cy)} ${n1(x1)} ${n1(y1)}`, points, bout: (Math.atan2(y1 - cy, x1 - cx) * 180) / Math.PI };
}
const trait = (d, classe = "ds-trait") => `<path class="${classe}" d="${d}"/>`;

// Feuille couchée vers la droite, du pétiole (0, 0) à la pointe (l, 0)
const feuille = (l, large = 0.34, classe = "ds-feuille", nervure = true) =>
  `<path class="${classe}" d="M0 0C${n1(l * 0.22)} ${n1(-l * large)} ${n1(l * 0.68)} ${n1(-l * large)} ${l} 0C${n1(l * 0.68)} ${n1(l * large)} ${n1(l * 0.22)} ${n1(l * large)} 0 0Z"/>${nervure ? trait(`M${n1(l * 0.12)} 0H${n1(l * 0.8)}`, "ds-nervure") : ""}`;

// Rameau : une tige et des feuilles alternées, de plus en plus petites
function rameau(x0, y0, x1, y1, { n = 6, taille = 40, courbure = 0.1, large = 0.34, ouverture = 48, classe = "ds-feuille" } = {}) {
  const t = tige(x0, y0, x1, y1, courbure, n);
  return trait(t.d) + t.points.map((p, i) => pose(p.x, p.y, p.axe + (i % 2 ? ouverture : -ouverture), feuille(Math.round(taille * (1 - p.t * 0.4)), large, classe))).join("") + pose(x1, y1, t.bout, feuille(Math.round(taille * 0.62), large, classe));
}

const fleur = (x, y, r, classe = "ds-petale", angle = 0) =>
  pose(x, y, angle, [0, 72, 144, 216, 288].map((a) => `<ellipse class="${classe}" cy="${n1(-r * 0.58)}" rx="${n1(r * 0.36)}" ry="${n1(r * 0.44)}" transform="rotate(${a})"/>`).join("") + point(0, 0, n1(r * 0.2), "hv-signal"));
// Jeune pousse : une tige et ses deux cotylédons, plantée en (x, y)
const pousse = (x, y, h) => pose(x, y, 0, trait(`M0 0C${n1(h * 0.06)} ${n1(-h * 0.3)} ${n1(-h * 0.06)} ${n1(-h * 0.5)} 0 ${n1(-h * 0.62)}`) + pose(0, -h * 0.6, -28, feuille(Math.round(h * 0.52), 0.36)) + pose(0, -h * 0.6, -152, feuille(Math.round(h * 0.52), 0.36)));
const goutte = (x, y, r, classe = "ds-goutte") => `<path class="${classe}" transform="translate(${n1(x)} ${n1(y)})" d="M0 ${n1(-r * 1.5)}C${n1(r * 0.5)} ${n1(-r * 0.75)} ${r} ${n1(-r * 0.3)} ${r} ${n1(r * 0.15)}A${r} ${r} 0 1 1 ${-r} ${n1(r * 0.15)}C${-r} ${n1(-r * 0.3)} ${n1(-r * 0.5)} ${n1(-r * 0.75)} 0 ${n1(-r * 1.5)}Z"/>`;

// Soleil dans un coin : le disque, et des rayons faits de points (le point de la charte).
// limite(x, y) écarte les points qui sortiraient des marges.
function soleil(x, y, r, limite) {
  let s = point(x, y, r, "ds-soleil");
  for (let rang = 0; rang < 5; rang++)
    for (let a = 0; a < 360; a += 15) {
      const d = r + 26 + rang * 24, rad = (a * Math.PI) / 180;
      const px = x + Math.cos(rad) * d, py = y + Math.sin(rad) * d;
      if (px > -5 && py > -5 && limite(px, py) && (rang < 3 || a % 30 === 0)) s += point(px, py, n1(6.5 - rang), rang % 2 ? "hv-clair" : "hv-trame");
    }
  return s;
}
// Tomates cerises sur leur grappe, accrochée en (x, y)
const tomate = (x, y, r) => point(x, y, r, "ds-fruit") + pose(x, y - r, 0, [-70, -20, 20, 70].map((a) => `<path class="ds-trait" d="M0 0L0 ${n1(r * 0.55)}" transform="rotate(${a})"/>`).join(""));
const grappe = (x, y, r, cote = 1) => trait(`M${n1(x)} ${n1(y)}q${n1(cote * r * 0.6)} ${n1(r * 1.6)} 0 ${n1(r * 3.4)}m${n1(cote * r * 0.28)} ${n1(-r * 1.9)}l${n1(cote * r * 1.2)} ${n1(r * 0.6)}`) + tomate(x + cote * r * 1.45, y + r * 3.05, r * 0.86) + tomate(x, y + r * 4.3, r);

// Feuille de chêne : des lobes arrondis de chaque côté, du pétiole (0, 0) à la pointe (l, 0)
function chene(l, classe = "ds-feuille") {
  const lobes = [[0.16, 0.14], [0.3, 0.27], [0.4, 0.15], [0.54, 0.3], [0.64, 0.16], [0.78, 0.22], [0.86, 0.1]];
  const cote = (c) => lobes.map(([x, y]) => [x * l, y * l * c]);
  const pts = [[0, 0], ...cote(-1), [l, 0], ...cote(1).reverse()];
  // Courbe lisse fermée passant par tous les points (Catmull-Rom)
  let d = `M${pts[0].map(n1)}`;
  for (let i = 0; i < pts.length; i++) {
    const [a, b, c, e] = [-1, 0, 1, 2].map((k) => pts[(i + k + pts.length) % pts.length]);
    d += `C${n1(b[0] + (c[0] - a[0]) / 6)} ${n1(b[1] + (c[1] - a[1]) / 6)} ${n1(c[0] - (e[0] - b[0]) / 6)} ${n1(c[1] - (e[1] - b[1]) / 6)} ${n1(c[0])} ${n1(c[1])}`;
  }
  return `<path class="${classe}" d="${d}Z"/>${trait(`M${n1(-l * 0.2)} ${n1(l * 0.05)}Q0 0 ${n1(l * 0.86)} 0`, "ds-nervure")}`;
}
// Épi : une tige, des grains serrés vers la pointe et leurs barbes
function epi(x0, y0, x1, y1, { n = 9, grain = 19, courbure = 0.08 } = {}) {
  const t = tige(x0, y0, x1, y1, courbure, n * 2);
  return trait(t.d) + t.points.slice(n).map((p, i) => [-1, 1].map((c) => pose(p.x, p.y, p.axe + c * 30, feuille(grain, 0.3, i % 2 ? "ds-grain" : "ds-grain hv-clair", false) + trait(`M${grain} 0l${n1(grain * 0.8)} ${n1(-c * 5)}`, "ds-nervure"))).join("")).join("") + pose(x1, y1, t.bout, feuille(grain, 0.3, "ds-grain", false));
}
// Baies au bout de courtes tiges, en bouquet depuis (x, y)
const baies = (x, y, r, angle) => pose(x, y, angle, [-38, 0, 38].map((a, i) => `<g transform="rotate(${a})">${trait(`M0 0L0 ${-r * (i === 1 ? 4.4 : 3.6)}`)}${point(0, -r * (i === 1 ? 4.8 : 4), r, i === 1 ? "hv-signal" : "ds-fruit")}</g>`).join(""));
const vent = (x, y, l, cote = 1) => trait(`M${n1(x)} ${n1(y)}h${n1(cote * l)}a13 13 0 1 ${cote > 0 ? 0 : 1} ${-cote * 13} -13M${n1(x + cote * l * 0.2)} ${n1(y + 15)}h${n1(cote * l * 0.5)}`, "ds-vent");

// ---------- Décor d'une diapo ----------
// Il reste dans les marges, donc jamais sur le texte ni sur le logo. Chaque saison reçoit la
// taille de la diapo, ses marges et de quoi semer des points ; les zones sont les mêmes partout :
// deux grands motifs dans des coins opposés, de petits sur les côtés.

const SAISONS = {
  hiver({ l, h, haut, hautLibre, basLibre, semer }) {
    let s = "";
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
    return s + semer(5, l * 0.3, l * 0.62, 14, hautLibre) + semer(6, 18, 76, h * 0.14, h * 0.74) + semer(6, l - 76, l - 18, h * 0.22, h * 0.84) + semer(5, l * 0.34, l * 0.9, h - basLibre, h - 14);
  },

  printemps({ l, h, haut, hautLibre, basLibre, semer }) {
    let s = "";
    // Rameaux en fleurs, en haut à droite
    s += rameau(l + 14, 4, l - 270, hautLibre - 24, { n: 7, taille: 27, courbure: -0.05 });
    s += rameau(l + 6, -10, l - 44, haut + 190, { n: 6, taille: 36 });
    s += fleur(l - 52, 34, 25) + fleur(l - 168, 24, 17, "ds-petale hv-doux", 20) + fleur(l - 34, haut + 60, 24, "ds-petale", 30) + fleur(l - 58, haut + 150, 17, "ds-petale hv-doux");
    // Semis en bas à gauche
    s += pousse(38, h + 2, 106) + pousse(98, h + 2, Math.min(56, basLibre + 4)) + pousse(150, h + 2, Math.min(48, basLibre)) + pousse(200, h + 2, Math.min(40, basLibre));
    // Côtés
    s += rameau(-12, h * 0.5, 52, h * 0.5 - 84, { n: 3, taille: 30 }) + rameau(l + 12, h * 0.68, l - 46, h * 0.68 + 78, { n: 3, taille: 28, courbure: -0.1 });
    s += fleur(48, h * 0.66, 27) + fleur(l - 48, h * 0.52, 23, "ds-petale", 12) + fleur(44, h * 0.27, 18, "ds-petale hv-doux") + fleur(l - 48, h - 150, 28, "ds-petale", 40);
    s += goutte(50, h * 0.36, 11) + goutte(l - 40, h * 0.6, 10) + goutte(28, h * 0.74, 8, "ds-goutte hv-doux") + goutte(l - 62, h * 0.38, 9, "ds-goutte hv-doux");
    return s + semer(5, l * 0.28, l * 0.6, 14, hautLibre) + semer(5, 18, 76, h * 0.16, h * 0.78) + semer(5, l - 76, l - 18, h * 0.34, h * 0.82) + semer(5, l * 0.34, l * 0.9, h - basLibre, h - 14);
  },

  ete({ l, h, haut, hautLibre, basLibre, semer }) {
    let s = "";
    // Soleil en haut à droite ; ses rayons s'arrêtent aux marges
    s += soleil(l - 22, 22, Math.min(46, hautLibre * 0.62 + 10), (x, y) => x < l + 5 && (y < hautLibre || x > l - 78));
    // Basilic en bas à gauche, larges feuilles rondes
    s += rameau(-14, h + 8, 42, h - 270, { n: 5, taille: 58, large: 0.46, ouverture: 42, courbure: 0.06 });
    s += rameau(-10, h + 6, 280, h - basLibre + 24, { n: 6, taille: 34, large: 0.44, ouverture: 34, courbure: -0.04 });
    // Côtés : tomates cerises et feuilles
    s += grappe(34, h * 0.4, 15) + grappe(l - 66, h * 0.6, 15);
    s += rameau(l + 12, h * 0.47, l - 50, h * 0.47 - 60, { n: 2, taille: 38, large: 0.46 }) + rameau(-12, h * 0.3, 44, h * 0.3 - 52, { n: 2, taille: 32, large: 0.46 });
    s += goutte(46, h * 0.6, 12) + goutte(l - 44, h * 0.8, 13) + goutte(l - 30, h * 0.36, 9, "ds-goutte hv-doux") + goutte(26, h * 0.66, 8, "ds-goutte hv-doux") + goutte(l * 0.7, h - basLibre / 2 + 4, 9);
    return s + semer(5, l * 0.26, l * 0.68, 14, hautLibre) + semer(4, 18, 76, h * 0.14, h * 0.72) + semer(5, l - 76, l - 18, haut + 170, h * 0.88) + semer(5, l * 0.36, l * 0.9, h - basLibre, h - 14);
  },

  automne({ l, h, haut, hautLibre, basLibre, semer }) {
    let s = "";
    // Feuilles de chêne en haut à droite
    s += pose(l - 6, 6, 152, chene(110)) + pose(l - 30, haut + 4, 106, chene(116)) + pose(l - 150, 18, 168, chene(Math.min(96, hautLibre * 1.5), "ds-feuille ds-vide"));
    // Épis en bas à gauche
    s += epi(6, h + 10, 46, h - 290) + epi(48, h + 12, 62, h - 150, { n: 6, grain: 16, courbure: -0.1 }) + epi(-12, h - 8, 290, h - basLibre + 22, { n: 8, grain: 16, courbure: -0.04 });
    // Côtés : feuilles qui tombent, baies, vent
    s += pose(22, h * 0.36, 48, chene(74)) + pose(l - 24, h * 0.57, 130, chene(72, "ds-feuille ds-vide")) + pose(66, h * 0.6, 118, feuille(58, 0.3)) + pose(l - 66, h * 0.81, 40, feuille(60, 0.3));
    s += baies(-4, h * 0.51, 9, 74) + baies(l + 4, h * 0.45, 9, -74);
    s += vent(14, h * 0.25, 50) + vent(l - 14, h * 0.7, 50, -1);
    return s + semer(5, l * 0.26, l * 0.6, 14, hautLibre) + semer(4, 18, 76, h * 0.16, h * 0.7) + semer(5, l - 76, l - 18, h * 0.3, h * 0.9) + semer(5, l * 0.36, l * 0.9, h - basLibre, h - 14);
  },
};

export function decorSvg(decor, f, { haut = 96, bas = 72, page = 1 } = {}) {
  if (!Object.hasOwn(SAISONS, decor ?? "")) return "";
  const { l, h } = f;
  const alea = hasard(page);
  const entre = (a, b) => a + alea() * (b - a);
  // Points de neige, de pollen ou de poussière, jamais collés les uns aux autres
  const semer = (n, x0, x1, y0, y1) => {
    const poses = [];
    let s = "";
    for (let essai = 0; poses.length < n && essai < n * 8; essai++) {
      const x = entre(x0, x1), y = entre(y0, y1);
      if (poses.some(([a, b]) => Math.hypot(a - x, b - y) < 40)) continue;
      poses.push([x, y]);
      const t = alea();
      s += point(x, y, t > 0.8 ? 6 : t > 0.45 ? 4 : 3, t > 0.55 ? "hv-clair" : "hv-trame");
    }
    return s;
  };
  const s = SAISONS[decor]({ l, h, haut, hautLibre: haut - 40, basLibre: bas - 20, semer });
  // D'une diapo à l'autre, le décor se retourne
  return `<svg class="hg-deco hg-saison hg-${decor}" viewBox="0 0 ${l} ${h}" aria-hidden="true"><g${page % 2 === 0 ? ` transform="matrix(-1 0 0 1 ${l} 0)"` : ""}>${s}</g></svg>`;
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
