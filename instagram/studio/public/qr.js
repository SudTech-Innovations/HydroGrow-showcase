// QR code sans dépendance (PUB-03) : mode octets, correction M, versions 1 à 10 (213 octets),
// largement assez pour l'adresse de partage. qrMatrice(texte) → tableau de lignes de booléens.

// Par version (1 à 10), niveau M : octets de correction par bloc, nombre de blocs
const CORRECTION = [10, 16, 26, 18, 24, 16, 18, 22, 22, 26];
const BLOCS = [1, 1, 1, 2, 2, 4, 4, 4, 5, 5];
const ALIGNEMENTS = [[], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50]];

// Modules disponibles pour les données et la correction
function modulesBruts(v) {
  let n = (16 * v + 128) * v + 64;
  if (v >= 2) {
    const a = Math.floor(v / 7) + 2;
    n -= (25 * a - 10) * a - 55;
    if (v >= 7) n -= 36;
  }
  return n;
}
const octetsDonnees = (v) => Math.floor(modulesBruts(v) / 8) - CORRECTION[v - 1] * BLOCS[v - 1];

// Reed-Solomon sur GF(256), polynôme 0x11d
function mul(x, y) {
  let z = 0;
  for (let i = 7; i >= 0; i--) z = ((z << 1) ^ ((z >>> 7) * 0x11d)) ^ (((y >>> i) & 1) * x);
  return z;
}
function diviseur(degre) {
  const r = new Array(degre).fill(0);
  r[degre - 1] = 1;
  let racine = 1;
  for (let i = 0; i < degre; i++) {
    for (let j = 0; j < degre; j++) r[j] = mul(r[j], racine) ^ (r[j + 1] ?? 0);
    racine = mul(racine, 2);
  }
  return r;
}
function reste(donnees, div) {
  const r = div.map(() => 0);
  for (const b of donnees) {
    const f = b ^ r.shift();
    r.push(0);
    div.forEach((c, i) => (r[i] ^= mul(c, f)));
  }
  return r;
}

function motsDeCode(octets, v) {
  const bits = [];
  const ajouter = (val, n) => { for (let i = n - 1; i >= 0; i--) bits.push((val >>> i) & 1); };
  const capacite = octetsDonnees(v) * 8;
  ajouter(4, 4);
  ajouter(octets.length, v < 10 ? 8 : 16);
  for (const b of octets) ajouter(b, 8);
  ajouter(0, Math.min(4, capacite - bits.length));
  ajouter(0, (8 - (bits.length % 8)) % 8);
  for (let p = 0xec; bits.length < capacite; p ^= 0xec ^ 0x11) ajouter(p, 8);
  const donnees = [];
  for (let i = 0; i < bits.length; i += 8) donnees.push(bits.slice(i, i + 8).reduce((s, b) => (s << 1) | b, 0));

  // Découpe en blocs, correction de chaque bloc, puis entrelacement
  const nb = BLOCS[v - 1], ecc = CORRECTION[v - 1], total = Math.floor(modulesBruts(v) / 8);
  const courts = nb - (total % nb), longueur = Math.floor(total / nb);
  const div = diviseur(ecc);
  const blocs = [];
  for (let i = 0, k = 0; i < nb; i++) {
    const n = longueur - ecc + (i < courts ? 0 : 1);
    const d = donnees.slice(k, (k += n));
    blocs.push({ d, e: reste(d, div) });
  }
  const out = [];
  for (let i = 0; i <= longueur - ecc; i++) for (const b of blocs) if (i < b.d.length) out.push(b.d[i]);
  for (let i = 0; i < ecc; i++) for (const b of blocs) out.push(b.e[i]);
  return out;
}

const MASQUES = [
  (x, y) => (x + y) % 2 === 0,
  (x, y) => y % 2 === 0,
  (x) => x % 3 === 0,
  (x, y) => (x + y) % 3 === 0,
  (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0,
  (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0,
  (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0,
  (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0,
];

export function qrMatrice(texte) {
  const octets = [...new TextEncoder().encode(texte)];
  let v = 1;
  while (v <= 10 && 4 + (v < 10 ? 8 : 16) + octets.length * 8 > octetsDonnees(v) * 8) v++;
  if (v > 10) throw new Error("Texte trop long pour un QR code.");
  const n = 17 + 4 * v;
  const m = Array.from({ length: n }, () => new Array(n).fill(false));
  const fixe = Array.from({ length: n }, () => new Array(n).fill(false));
  const poser = (x, y, noir) => {
    if (x < 0 || y < 0 || x >= n || y >= n) return;
    m[y][x] = !!noir;
    fixe[y][x] = true;
  };

  // Motifs fixes : synchronisation, trois repères, alignements
  for (let i = 0; i < n; i++) poser(6, i, i % 2 === 0), poser(i, 6, i % 2 === 0);
  for (const [cx, cy] of [[3, 3], [n - 4, 3], [3, n - 4]])
    for (let dy = -4; dy <= 4; dy++)
      for (let dx = -4; dx <= 4; dx++) {
        const d = Math.max(Math.abs(dx), Math.abs(dy));
        poser(cx + dx, cy + dy, d !== 2 && d !== 4);
      }
  const al = ALIGNEMENTS[v - 1], dernier = al.length - 1;
  al.forEach((cy, j) => al.forEach((cx, i) => {
    if ((i === 0 && j === 0) || (i === 0 && j === dernier) || (i === dernier && j === 0)) return;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) poser(cx + dx, cy + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
  }));

  // Niveau de correction (M = 0) et masque
  const format = (masque) => {
    let r = masque;
    for (let i = 0; i < 10; i++) r = (r << 1) ^ ((r >>> 9) * 0x537);
    const b = ((masque << 10) | r) ^ 0x5412;
    const bit = (i) => (b >>> i) & 1;
    for (let i = 0; i <= 5; i++) poser(8, i, bit(i));
    poser(8, 7, bit(6)), poser(8, 8, bit(7)), poser(7, 8, bit(8));
    for (let i = 9; i < 15; i++) poser(14 - i, 8, bit(i));
    for (let i = 0; i < 8; i++) poser(n - 1 - i, 8, bit(i));
    for (let i = 8; i < 15; i++) poser(8, n - 15 + i, bit(i));
    poser(8, n - 8, true);
  };
  format(0); // réserve la place avant de poser les données
  if (v >= 7) {
    let r = v;
    for (let i = 0; i < 12; i++) r = (r << 1) ^ ((r >>> 11) * 0x1f25);
    const b = (v << 12) | r;
    for (let i = 0; i < 18; i++) {
      const a = n - 11 + (i % 3), c = Math.floor(i / 3);
      poser(a, c, (b >>> i) & 1), poser(c, a, (b >>> i) & 1);
    }
  }

  // Données en zigzag, par colonnes de deux
  const code = motsDeCode(octets, v);
  let k = 0;
  for (let droite = n - 1; droite >= 1; droite -= 2) {
    if (droite === 6) droite = 5;
    for (let vert = 0; vert < n; vert++)
      for (let j = 0; j < 2; j++) {
        const x = droite - j, y = ((droite + 1) & 2) === 0 ? n - 1 - vert : vert;
        if (!fixe[y][x] && k < code.length * 8) (m[y][x] = !!((code[k >>> 3] >>> (7 - (k & 7))) & 1)), k++;
      }
  }

  // Masque qui donne le dessin le plus facile à lire
  const appliquer = (f) => { for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (!fixe[y][x] && f(x, y)) m[y][x] = !m[y][x]; };
  let mieux = 0, min = Infinity;
  MASQUES.forEach((f, i) => {
    appliquer(f), format(i);
    const p = penalite(m);
    if (p < min) (min = p), (mieux = i);
    appliquer(f);
  });
  appliquer(MASQUES[mieux]), format(mieux);
  return m;
}

function penalite(m) {
  const n = m.length;
  let p = 0, noirs = 0;
  const lignes = [...m, ...m.map((_, x) => m.map((l) => l[x]))];
  for (const l of lignes) {
    const s = l.map((b) => (b ? "1" : "0")).join("");
    for (const r of s.match(/0+|1+/g)) if (r.length >= 5) p += r.length - 2;
    for (let i = 0; i + 11 <= n; i++) {
      const t = s.slice(i, i + 11);
      if (t === "10111010000" || t === "00001011101") p += 40;
    }
  }
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      if (m[y][x]) noirs++;
      if (x && y && m[y][x] === m[y - 1][x] && m[y][x] === m[y][x - 1] && m[y][x] === m[y - 1][x - 1]) p += 3;
    }
  return p + Math.floor(Math.abs((noirs * 20) / (n * n) - 10)) * 10;
}

// Dessin en SVG, avec la marge blanche de 4 modules dont les téléphones ont besoin
export function qrSvg(texte) {
  const m = qrMatrice(texte);
  const t = m.length + 8;
  const d = m.map((l, y) => l.map((b, x) => (b ? `M${x + 4} ${y + 4}h1v1h-1z` : "")).join("")).join("");
  return `<svg viewBox="0 0 ${t} ${t}" shape-rendering="crispEdges" role="img" aria-label="QR code"><path fill="#fff" d="M0 0h${t}v${t}H0z"/><path fill="#08172b" d="${d}"/></svg>`;
}
