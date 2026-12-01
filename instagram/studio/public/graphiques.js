// Graphiques simples pour les diapos (CRE-02) : courbe, barres ou jauge, en SVG.
// Les valeurs s'écrivent « libellé | valeur », une par ligne, avec la virgule française.

const echapper = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

export const nombre = (s) => {
  const v = parseFloat(String(s ?? "").replace(/\s/g, "").replace(",", "."));
  return Number.isFinite(v) ? v : null;
};
const fr = (v) => String(Math.round(v * 100) / 100).replace(".", ",");

// « Lun | 6,1 » → { libelle: "Lun", valeur: 6.1, brut: "6,1" }
export function lireValeurs(s) {
  return String(s ?? "")
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => {
      const [a, ...b] = l.split("|");
      const brut = (b.length ? b.join("|") : a).trim();
      return { libelle: b.length ? a.trim() : "", valeur: nombre(brut), brut };
    })
    .filter((x) => x.valeur != null);
}
const intervalle = (s) => {
  const [a, b] = String(s ?? "").split("|").map(nombre);
  return a != null && b != null ? [Math.min(a, b), Math.max(a, b)] : null;
};

const HAUTEURS = { portrait: 520, carre: 360, story: 760 };

export function graphiqueSvg(d, format = "portrait") {
  const vals = lireValeurs(d.valeurs);
  if (!vals.length) return `<p class="hg-texte">Ajoutez des valeurs : une par ligne, « libellé | valeur ».</p>`;
  const plage = intervalle(d.plage);
  const echelle = intervalle(d.echelle);
  const W = 888;
  const H = HAUTEURS[format] ?? 520;
  const unite = echapper(d.unite ?? "");
  if (d.type === "jauge") return jauge(vals[0], plage, echelle, unite, W, H);

  const barres = d.type === "barres";
  const tous = [...vals.map((v) => v.valeur), ...(plage ?? [])];
  let [min, max] = echelle ?? [Math.min(...tous), Math.max(...tous)];
  if (!echelle) {
    const ecart = max - min || Math.abs(max) || 1;
    if (barres) (min = Math.min(0, min)), (max += ecart * 0.15);
    else (min -= ecart * 0.3), (max += ecart * 0.3);
  }
  const haut = 72, bas = plage ? 120 : 64, padX = barres ? 0 : 44;
  const y = (v) => haut + (1 - (v - min) / (max - min || 1)) * (H - haut - bas);
  const n = vals.length;
  let svg = "";
  if (plage) {
    const y1 = Math.max(haut - 20, y(plage[1])), y2 = Math.min(H - bas, y(plage[0]));
    svg += `<rect x="0" y="${y1}" width="${W}" height="${Math.max(4, y2 - y1)}" rx="16" fill="var(--graph-plage)"/>`;
  }
  svg += `<line x1="0" x2="${W}" y1="${H - bas}" y2="${H - bas}" stroke="var(--cercle)" stroke-width="2"/>`;
  // Légende de la plage sous l'axe, pour ne jamais couvrir les valeurs
  if (plage) svg += `<rect x="0" y="${H - 34}" width="40" height="22" rx="8" fill="var(--graph-plage-fort)"/><text x="54" y="${H - 15}" class="hg-g-plage">Plage idéale : ${fr(plage[0])} à ${fr(plage[1])}${unite ? ` ${unite}` : ""}</text>`;

  if (barres) {
    const pas = W / n, larg = Math.min(140, pas * 0.62);
    vals.forEach((v, i) => {
      const cx = pas * i + pas / 2;
      const y0 = y(Math.max(min, 0)), yv = y(v.valeur);
      const top = Math.min(y0, yv), h = Math.max(4, Math.abs(y0 - yv));
      const dedans = plage && v.valeur >= plage[0] && v.valeur <= plage[1];
      svg += `<rect x="${cx - larg / 2}" y="${top}" width="${larg}" height="${h}" rx="18" fill="${plage && !dedans ? "var(--graph-hors)" : "var(--graph)"}"/>`;
      svg += `<text x="${cx}" y="${top - 18}" text-anchor="middle" class="hg-g-val">${echapper(v.brut)}</text>`;
      svg += `<text x="${cx}" y="${H - bas + 44}" text-anchor="middle" class="hg-g-lib">${echapper(v.libelle)}</text>`;
    });
  } else {
    const x = (i) => (n === 1 ? W / 2 : padX + (i * (W - 2 * padX)) / (n - 1));
    svg += `<polyline points="${vals.map((v, i) => `${x(i)},${y(v.valeur)}`).join(" ")}" fill="none" stroke="var(--graph)" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>`;
    vals.forEach((v, i) => {
      const dernier = i === n - 1;
      svg += `<circle cx="${x(i)}" cy="${y(v.valeur)}" r="${dernier ? 16 : 11}" fill="${dernier ? "var(--graph)" : "var(--fond)"}" stroke="var(--graph)" stroke-width="6"/>`;
      svg += `<text x="${x(i)}" y="${y(v.valeur) - 30}" text-anchor="middle" class="hg-g-val">${echapper(v.brut)}</text>`;
      svg += `<text x="${x(i)}" y="${H - bas + 44}" text-anchor="middle" class="hg-g-lib">${echapper(v.libelle)}</text>`;
    });
  }
  return `<svg class="hg-graphique" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">${svg}</svg>`;
}

function jauge(v, plage, echelle, unite, W, H) {
  const R = Math.min(W / 2 - 40, H - 120);
  const cx = W / 2, cy = R + 40;
  // Échelle automatique : de 0 à un nombre rond au-dessus de la valeur et de la plage
  const arrondi = (x) => {
    const pas = 10 ** Math.floor(Math.log10(Math.abs(x) || 1));
    return Math.ceil(x / pas) * pas;
  };
  let [min, max] = echelle ?? [Math.min(0, v.valeur, ...(plage ?? [])), arrondi(Math.max(v.valeur, ...(plage ?? [v.valeur])) * 1.25) || 1];
  const t = (x) => Math.max(0, Math.min(1, (x - min) / (max - min || 1)));
  const point = (k, r = R) => [cx - r * Math.cos(Math.PI * k), cy - r * Math.sin(Math.PI * k)];
  const arc = (a, b, r = R) => {
    const [x1, y1] = point(a, r), [x2, y2] = point(b, r);
    return `M${x1} ${y1} A${r} ${r} 0 ${b - a > 1 ? 1 : 0} 1 ${x2} ${y2}`;
  };
  const [px, py] = point(t(v.valeur));
  let svg = `<path d="${arc(0, 1)}" fill="none" stroke="var(--graph-piste)" stroke-width="52" stroke-linecap="round"/>`;
  if (plage) svg += `<path d="${arc(t(plage[0]), t(plage[1]))}" fill="none" stroke="var(--graph-plage-fort)" stroke-width="52"/>`;
  svg += `<path d="${arc(0, t(v.valeur))}" fill="none" stroke="var(--graph)" stroke-width="14" stroke-linecap="round"/>`;
  svg += `<circle cx="${px}" cy="${py}" r="34" fill="var(--graph)" stroke="var(--fond)" stroke-width="10"/>`;
  svg += `<text x="${cx}" y="${cy - 30}" text-anchor="middle" class="hg-g-grand">${echapper(v.brut)}<tspan class="hg-g-unite" dx="12">${unite}</tspan></text>`;
  if (v.libelle) svg += `<text x="${cx}" y="${cy + 30}" text-anchor="middle" class="hg-g-lib">${echapper(v.libelle)}</text>`;
  svg += `<text x="${cx - R}" y="${cy + 70}" text-anchor="middle" class="hg-g-lib">${fr(min)}</text><text x="${cx + R}" y="${cy + 70}" text-anchor="middle" class="hg-g-lib">${fr(max)}</text>`;
  if (plage) svg += `<text x="${cx}" y="${cy + 80}" text-anchor="middle" class="hg-g-plage">Plage ${fr(plage[0])} à ${fr(plage[1])}${unite ? ` ${unite}` : ""}</text>`;
  const h = cy + 100;
  return `<svg class="hg-graphique" viewBox="0 0 ${W} ${h}" width="${W}" height="${h}">${svg}</svg>`;
}
