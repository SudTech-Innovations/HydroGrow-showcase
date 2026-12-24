// Contrôle de la charte graphique HydroGrow v2.0 (« hydrogrow DA/ » à la racine du dépôt).
// Lit les sources de src/ et signale, avec le fichier et la ligne :
//   - couleur : une couleur hors palette (hexadécimal, rgb()/hsl(), couleur Tailwind par défaut) ;
//   - degrade : un dégradé (« aplats, aucun dégradé décoratif », planche 13) ;
//   - rayon   : un rayon hors échelle (14 px boutons, 20 px cartes, 28 px grands blocs).
// Un écart voulu se justifie par un commentaire « da-ok: raison » sur la ligne ou la ligne au-dessus.

import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";

/** Palette de la planche 11 : principales puis secondaires. */
export const PALETTE = {
  "08172b": "Nuit marine",
  "12305a": "Bleu profond",
  "5be3a8": "Vert pousse",
  eaf3ee: "Brume",
  "2d5083": "Bleu pixel",
  "1f6feb": "Bleu vif",
  "3dbe8a": "Vert feuille",
  f2b94b: "Ambre",
  ff7a6b: "Alerte",
};

/** Rayons de la planche 13, plus les cas qui ne sont pas des « formes » : pastille, cercle, petits filets. */
const RADII = new Set([14, 20, 28]);
const radiusOk = (px) => RADII.has(px) || px <= 8 || px >= 999;

const SCANNED = /\.(astro|css|jsx|tsx|ts|js|mjs|md|mdx)$/;
const CODE = /\.(astro|css|jsx|tsx|ts|js|mjs)$/;
const IGNORED = /\.test\.mjs$|\.d\.ts$/;

const TW_COLORS =
  /(?<![\w-])(?:[a-z]+:)*(?:bg|text|border(?:-[trblxy])?|ring|ring-offset|fill|stroke|from|via|to|outline|decoration|shadow|divide|placeholder|accent|caret)-(?:red|orange|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose|slate|zinc|neutral|stone|white|black)(?:-\d{2,3})?(?:\/\d+)?(?![\w-])/g;
const TW_GRADIENT = /(?<![\w-])bg-(?:gradient-to|linear-to|radial|conic)(?:-[a-z]+)?(?![\w-])/g;
const TW_RADIUS_NAMED = /(?<![\w-])(?:[a-z]+:)*rounded(?:-[tblrse]{1,2})?-(?:sm|md|lg|xl|2xl|3xl)(?![\w-])/g;
const TW_RADIUS_ARBITRARY = /(?<![\w-])(?:[a-z]+:)*rounded(?:-[tblrse]{1,2})?-\[([0-9.]+)(px|rem)\]/g;

const toPx = (value, unit) => (unit === "rem" ? Number(value) * 16 : Number(value));

const listFiles = (dir) =>
  existsSync(dir)
    ? readdirSync(dir, { recursive: true, withFileTypes: true })
        .filter((entry) => entry.isFile())
        .map((entry) => path.join(entry.parentPath, entry.name))
    : [];

function rgbToHex(parts) {
  return parts
    .slice(0, 3)
    .map((n) => Math.round(Number(n)).toString(16).padStart(2, "0"))
    .join("");
}

/** Contrôle d'un fichier déjà lu. `file` sert au rapport et à choisir les règles. */
export function checkText(file, text) {
  const errors = [];
  const code = CODE.test(file);
  const lines = text.split(/\r?\n/);
  const seen = new Set();
  const report = (index, rule, message) => {
    // Un même écart répété sur la ligne (border-radius: 0 0 36px 36px) n'est signalé qu'une fois
    const key = `${index}|${message}`;
    if (seen.has(key)) return;
    seen.add(key);
    errors.push({ file, line: index + 1, rule, message });
  };

  lines.forEach((line, i) => {
    if (/da-ok:/.test(line) || /da-ok:/.test(lines[i - 1] ?? "")) return;
    // Définition d'un jeton (--color-night: #08172b) : c'est la source de vérité, pas un usage
    if (/^\s*--[\w-]+\s*:/.test(line)) return;

    // Couleurs hexadécimales. Dans le Markdown, seules les valeurs de champ sont lues (accent: "#6aa8ff")
    const hexPattern = code
      ? /(?<![\w&/#-])#([0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3})(?![\w-])/gi
      : /(?<=:\s*["']?)#([0-9a-f]{6}|[0-9a-f]{3})(?=["']?\s*$)/gi;
    for (const m of line.matchAll(hexPattern)) {
      let hex = m[1].toLowerCase();
      if (hex.length === 3) hex = [...hex].map((c) => c + c).join("");
      if (!PALETTE[hex.slice(0, 6)])
        report(
          i,
          "couleur",
          `« ${m[0]} » n'est pas dans la palette : utiliser un jeton (var(--color-…) ou classe Tailwind du thème).`,
        );
    }
    if (!code) return;

    // rgb()/hsl() : une couleur de la palette ou le noir (ombres, voiles) seulement
    for (const m of line.matchAll(/\b(rgba?|hsla?)\(([^)]*)\)/g)) {
      if (m[1].startsWith("hsl")) {
        report(i, "couleur", `« ${m[0]} » : couleur libre, utiliser un jeton de la palette.`);
        continue;
      }
      const parts = m[2].split(/[\s,/]+/).filter(Boolean);
      if (parts.length < 3 || parts.slice(0, 3).some((p) => !/^\d+(\.\d+)?$/.test(p))) continue;
      const hex = rgbToHex(parts);
      if (hex !== "000000" && !PALETTE[hex])
        report(
          i,
          "couleur",
          `« ${m[0]} » n'est pas dans la palette : préférer color-mix(in srgb, var(--color-…) N%, transparent).`,
        );
    }
    for (const m of line.matchAll(TW_COLORS)) {
      report(
        i,
        "couleur",
        `« ${m[0]} » : couleur Tailwind par défaut, utiliser celles du thème (night, deep, growth/primary, mist, pixel, vivid, leaf, amber, alert, gray-*).`,
      );
    }

    // Dégradés. Un masque de fondu (mask-image) n'est pas une couleur : il reste permis
    if (/gradient\(/.test(line) && !/mask/.test(line)) {
      report(
        i,
        "degrade",
        "Dégradé : la charte demande des aplats. Justifier par « da-ok: » s'il dessine un motif de la marque (trame de points).",
      );
    }
    for (const m of line.matchAll(TW_GRADIENT)) report(i, "degrade", `« ${m[0]} » : la charte demande des aplats.`);

    // Rayons
    const radius = line.match(/border-(?:[a-z-]+-)?radius\s*:\s*([^;}"]+)/);
    if (radius) {
      for (const m of radius[1].matchAll(/([0-9.]+)(px|rem)/g)) {
        const px = toPx(m[1], m[2]);
        if (!radiusOk(px))
          report(i, "rayon", `Rayon de ${px} px : l'échelle est 14 (boutons), 20 (cartes) ou 28 px (grands blocs).`);
      }
    }
    for (const m of line.matchAll(TW_RADIUS_ARBITRARY)) {
      const px = toPx(m[1], m[2]);
      if (!radiusOk(px))
        report(
          i,
          "rayon",
          `« ${m[0]} » : l'échelle est 14, 20 ou 28 px (rounded-button, rounded-card, rounded-block).`,
        );
    }
    for (const m of line.matchAll(TW_RADIUS_NAMED)) {
      report(
        i,
        "rayon",
        `« ${m[0]} » : rayon Tailwind par défaut, utiliser rounded-button (14), rounded-card (20) ou rounded-block (28).`,
      );
    }
  });
  return errors;
}

/** Contrôle de tout src/ sous `root` (dossier hgshow). */
export function checkSources(root) {
  const files = listFiles(path.join(root, "src")).filter((f) => SCANNED.test(f) && !IGNORED.test(f));
  const errors = files.flatMap((f) =>
    checkText(path.relative(root, f).split(path.sep).join("/"), readFileSync(f, "utf-8")),
  );
  return { errors, checked: files.length };
}

export function formatErrors(errors) {
  const count = `${errors.length} écart${errors.length > 1 ? "s" : ""} à la charte graphique`;
  const lines = errors.map(({ file, line, rule, message }) => `  ${file}:${line} [${rule}]\n      ${message}`);
  return `${count}\n${lines.join("\n")}`;
}
