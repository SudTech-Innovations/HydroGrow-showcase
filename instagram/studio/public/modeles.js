// Modèles de diapositives HydroGrow, d'après la charte graphique v2.
// Chaque modèle décrit ses champs (pour l'éditeur) et produit le HTML d'une diapo
// à la taille réelle. Le même code sert à l'aperçu du studio et à l'export PNG.
import { graphiqueSvg } from "./graphiques.js";
import { decorSvg, sapinSvg } from "./decor.js";
import { LEGENDES, calqueReperes, listeReperes } from "./reperes.js";
import { geometrieMosaique } from "./mosaique.js";

export const FORMATS = {
  portrait: { l: 1080, h: 1350, nom: "Post 4:5 · 1080 × 1350" },
  carre: { l: 1080, h: 1080, nom: "Carré · 1080 × 1080" },
  story: { l: 1080, h: 1920, nom: "Story · 1080 × 1920" },
};

export const FONDS = {
  nuit: "Nuit marine (par défaut)",
  profond: "Bleu profond",
  bleu: "Bleu vif (bannière)",
  brume: "Brume (fond clair)",
};

const CERCLES = {
  "haut-droite": "En haut à droite",
  "haut-gauche": "En haut à gauche",
  centre: "Au centre",
  "bas-droite": "En bas à droite",
  aucun: "Aucun",
};

// Icônes : traits arrondis de 1,8 px sur une grille de 24 px (charte, planche 13)
export const ICONES = {
  pousse: '<path d="M12 21v-9"/><path d="M12 12c0-4 3-7 8-7 0 4.5-3 7-8 7z"/><path d="M12 14c0-3.3-2.5-6-6.5-6 0 3.6 2.5 6 6.5 6z"/>',
  goutte: '<path d="M12 3s6 6.4 6 11a6 6 0 0 1-12 0c0-4.6 6-11 6-11z"/>',
  ph: '<path d="M12 3s6 6.4 6 11a6 6 0 0 1-12 0c0-4.6 6-11 6-11z"/><path d="M9.5 14.5a2.5 2.5 0 0 0 2.5 2.5"/>',
  ec: '<path d="M13 3 5 13.5h6L10 21l9-11h-6z"/>',
  temperature: '<path d="M10 14.5V5a2 2 0 0 1 4 0v9.5a4 4 0 1 1-4 0z"/><path d="M12 11v6"/>',
  niveau: '<path d="M5 4v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V4"/><path d="M5 12c2.3-1.6 4.7-1.6 7 0s4.7 1.6 7 0"/>',
  soleil: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M18.7 5.3l-1.4 1.4M6.7 17.3l-1.4 1.4"/>',
  cube: '<path d="M12 3 20 7.5v9L12 21l-8-4.5v-9z"/><path d="M4 7.5 12 12l8-4.5M12 12v9"/>',
  communaute: '<circle cx="9" cy="8" r="3"/><path d="M3.5 19a5.5 5.5 0 0 1 11 0"/><circle cx="17" cy="9" r="2.5"/><path d="M16 14.2a4.5 4.5 0 0 1 4.5 4.8"/>',
  profil: '<circle cx="12" cy="8" r="4"/><path d="M4.5 20a7.5 7.5 0 0 1 15 0"/>',
  courbe: '<path d="M3 3v18h18"/><path d="m7 15 4-4 3 3 6-6"/>',
  wifi: '<path d="M2.5 9a14 14 0 0 1 19 0"/><path d="M5.5 12.5a9.5 9.5 0 0 1 13 0"/><path d="M8.7 16a5 5 0 0 1 6.6 0"/><path d="M12 19.5h.01"/>',
  cloche: '<path d="M6 16v-5a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 20.5a2 2 0 0 0 4 0"/>',
  horloge: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  valide: '<circle cx="12" cy="12" r="9"/><path d="m8 12.5 2.8 2.8L16 10"/>',
  boitier: '<rect x="6" y="6" width="12" height="12" rx="2.5"/><path d="M9.5 3v3M14.5 3v3M9.5 18v3M14.5 18v3M3 9.5h3M3 14.5h3M18 9.5h3M18 14.5h3"/>',
  idee: '<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"/>',
  ville: '<path d="M3 21h18M5 21V8l5-3v16M10 21V10h9v11"/><path d="M13 13h3M13 16.5h3"/>',
  calendrier: '<rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
  recolte: '<path d="M4 10h16l-1.6 9a2 2 0 0 1-2 1.6H7.6a2 2 0 0 1-2-1.6z"/><path d="M8.5 10 12 4l3.5 6"/>',
};

const icone = (cle, cls = "") =>
  ICONES[cle]
    ? `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${ICONES[cle]}</svg>`
    : "";

// ---------- Texte ----------

const echapper = (s) =>
  String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

// Typographie française : apostrophe courbe, espaces insécables avant : ; ! ? » et après «
export function typo(s) {
  return String(s ?? "")
    .replace(/([\p{L}\d])'(\p{L})/gu, "$1’$2")
    .replace(/ +([:;!?»%])/g, (m, c) => (c === ":" || c === "%" ? " " : " ") + c)
    .replace(/« +/g, "« ")
    .replace(/(\d) (\d{3})\b/g, "$1 $2")
    .replace(/(\d) (°C|°|cm|mm|kg|g|L|mL|ml|h|min|j|€)(?=\W|$)/g, "$1 $2");
}

// *mot* = accent vert pousse (à garder rare), retour à la ligne = saut de ligne
export function riche(s) {
  return typo(echapper(s))
    .replace(/\*([^*]+)\*/g, "<i>$1</i>")
    .replace(/\n/g, "<br>");
}

const lignes = (s) =>
  String(s ?? "")
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);
const paire = (l) => {
  const [a, ...b] = l.split("|");
  return [a.trim(), b.join("|").trim()];
};

// ---------- Éléments communs ----------

export function cerclesSvg(position, f) {
  if (!position || position === "aucun") return "";
  const { l, h } = f;
  const [x, y] = {
    "haut-droite": [l - 70, 190],
    "haut-gauche": [70, 190],
    centre: [l / 2, Math.round(h * 0.27)],
    "bas-droite": [l - 70, h - 330],
  }[position] ?? [l - 70, 190];
  const rayons = [110, 200, 300, 410, 530];
  return `<svg class="hg-deco" viewBox="0 0 ${l} ${h}">${rayons
    .map((r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="var(--cercle)" stroke-width="2"/>`)
    .join("")}<circle cx="${x}" cy="${y}" r="26" fill="var(--point)"/></svg>`;
}

const LOGO_FOND = { nuit: "sombre", profond: "sombre", bleu: "bleu", brume: "clair", photo: "sombre" };
const logo = (ctx, fond, cls = "hg-logo") => {
  const src = ctx.logos?.[LOGO_FOND[fond] ?? "sombre"];
  return src ? `<img class="${cls}" src="${src}" alt="">` : `<b class="${cls}">hydrogrow</b>`;
};

function pied(ctx, fond, avecLogo = true) {
  const mode = ctx.pied ?? "pagination";
  if (mode === "aucun") return "";
  let droite = "";
  if (mode === "pagination" && ctx.total > 1)
    droite = `${ctx.page} / ${ctx.total}${ctx.page < ctx.total ? " &nbsp;→" : ""}`;
  else if (mode !== "logo") droite = echapper(ctx.site ?? "hydrogrow.fr");
  // Logo déjà en haut de la diapo : on ne le répète pas en bas
  if (!avecLogo && !droite) return "";
  return `<footer class="hg-pied">${avecLogo ? logo(ctx, fond) : "<span></span>"}<span>${droite}</span></footer>`;
}

// Dans les lignes en capitales, pH, mS/cm ou °C gardent leur casse (LEG-07)
const capitales = (s) => riche(s).replace(/(?<![\p{L}\p{N}&])(pH|[mµ]S\/cm|mL|kWh|IoT)(?![\p{L}\p{N}])/gu, '<span class="hg-casse">$1</span>');
const sur = (s) => (s ? `<p class="hg-sur">${capitales(s)}</p>` : "");
const texte = (s, cls = "hg-texte") => (s ? `<p class="${cls}">${riche(s)}</p>` : "");
// Le grand titre réduit sa taille quand il est long, pour rester lisible
const grandTitre = (t) => {
  const n = String(t ?? "").replace(/\*/g, "").length;
  return `<h1 class="${n > 50 ? "hg-tres-long" : n > 30 ? "hg-long" : ""}">${riche(t)}</h1>`;
};
const pastille = (s) => (s ? `<p class="hg-pastille">${riche(s)}</p>` : "");

function cadre(d, ctx, { fond, deco = "", corps, placement = "bas", entete = "", classe = "" }) {
  return `<div class="hg ${classe}" data-fond="${fond}" data-format="${ctx.format}" style="width:${ctx.f.l}px;height:${ctx.f.h}px">
${deco}<div class="hg-cadre">${entete}<div class="hg-corps hg-${placement}">${corps}</div>${pied(ctx, fond, !entete)}</div></div>`;
}

// Champs réutilisés
const C = {
  fond: { id: "fond", label: "Fond", type: "choix", options: FONDS, defaut: "nuit" },
  cercles: (defaut = "haut-droite") => ({ id: "cercles", label: "Cercles concentriques", type: "choix", options: CERCLES, defaut }),
  sur: (defaut = "") => ({ id: "sur", label: "Sur-titre", type: "texte", defaut, aide: "Petite ligne en capitales au-dessus du titre." }),
  titre: (defaut) => ({ id: "titre", label: "Titre", type: "zone", defaut, aide: "*mot* pour l'accent vert. Entrée pour aller à la ligne." }),
  texte: (defaut = "") => ({ id: "texte", label: "Texte", type: "zone", defaut }),
  pastille: (defaut = "") => ({ id: "pastille", label: "Pastille", type: "texte", defaut, aide: "Bouton vert : appel à l'action ou slogan." }),
  image: (defaut = "/images/video/video-thum.webp") => ({ id: "image", label: "Photo", type: "image", defaut }),
  posX: { id: "posX", label: "Cadrage horizontal", type: "curseur", defaut: 50 },
  posY: { id: "posY", label: "Cadrage vertical", type: "curseur", defaut: 50 },
  zoom: { id: "zoom", label: "Zoom", type: "curseur", min: 100, max: 200, defaut: 100 },
  icone: (defaut = "pousse") => ({ id: "icone", label: "Icône", type: "icone", defaut }),
};

// Photo en « cover » cadrée par posX/posY ; le zoom l'agrandit autour du point cadré
const photo = (d) => {
  const x = d.posX ?? 50, y = d.posY ?? 50, z = Math.max(100, Math.min(300, Number(d.zoom) || 100));
  return `<div class="hg-photo" style="background-image:url('${encodeURI(d.image ?? "")}');background-position:${x}% ${y}%${z > 100 ? `;transform:scale(${z / 100});transform-origin:${x}% ${y}%` : ""}"></div>`;
};

// Photo dans un cadre, avec ses repères (CRE-06). Plein cadre, le calque est posé par rendreDiapo.
const photoAnnotee = (d) => photo(d) + calqueReperes(d, { riche });
const legendes = (d) => listeReperes(d, { riche });

// ---------- Modèles ----------

export const MODELES = {
  "couverture-photo": {
    nom: "Couverture photo",
    groupe: "Couvertures",
    description: "Photo plein cadre, voile sombre, gros titre. Première diapo d'un carrousel.",
    champs: [
      C.image("/images/blog/hydroponie-donnees.webp"),
      C.posX,
      C.posY,
      C.zoom,
      { id: "voile", label: "Voile", type: "choix", options: { leger: "Léger", normal: "Normal", fort: "Fort" }, defaut: "normal" },
      { id: "logoHaut", label: "Logo en haut", type: "case", defaut: false },
      C.sur("Guide hydroponie"),
      C.titre("*5 données*\nà surveiller"),
      C.texte("Pour garder un œil sur les racines et sur le climat autour de la plante."),
      C.pastille(),
    ],
    rendu: (d, ctx) =>
      cadre(d, ctx, {
        fond: "photo",
        classe: `hg-voile-${d.voile ?? "normal"}`,
        deco: `${photo(d)}<div class="hg-voile"></div>`,
        entete: d.logoHaut ? `<header class="hg-entete">${logo(ctx, "photo")}</header>` : "",
        corps: `${sur(d.sur)}${grandTitre(d.titre)}${texte(d.texte)}${pastille(d.pastille)}${legendes(d)}`,
      }),
  },

  couverture: {
    nom: "Couverture signal",
    groupe: "Couvertures",
    description: "Fond uni et cercles concentriques. Annonce, titre fort, bannière.",
    champs: [
      C.fond,
      C.cercles("haut-droite"),
      { id: "alignement", label: "Alignement", type: "choix", options: { gauche: "À gauche, en bas", centre: "Centré" }, defaut: "gauche" },
      { id: "logoHaut", label: "Logo en haut", type: "case", defaut: true },
      C.sur("Les coulisses"),
      C.titre("L'avenir\nest *local.*"),
      C.texte("Cultivez-le avec HydroGrow."),
      C.pastille("Planter. Connecter. Savourer."),
    ],
    rendu: (d, ctx) =>
      cadre(d, ctx, {
        fond: d.fond,
        deco: cerclesSvg(d.cercles, ctx.f),
        placement: d.alignement === "centre" ? "centre" : "bas",
        classe: d.alignement === "centre" ? "hg-centre-texte" : "",
        entete: d.logoHaut ? `<header class="hg-entete">${logo(ctx, d.fond)}</header>` : "",
        corps: `${sur(d.sur)}${grandTitre(d.titre)}${texte(d.texte)}${pastille(d.pastille)}`,
      }),
  },

  fiche: {
    nom: "Fiche",
    groupe: "Contenu",
    description: "Icône, titre, texte et cartes. Une notion par diapo.",
    champs: [
      C.fond,
      C.cercles("haut-droite"),
      C.sur("Donnée 1 sur 5"),
      C.icone("ph"),
      C.titre("Le pH"),
      C.texte("L'acidité de la solution nutritive. Il influence la disponibilité des nutriments."),
      {
        id: "cartes",
        label: "Cartes",
        type: "zone",
        defaut: "La question | Les éléments restent-ils accessibles à la plante ?\nEn cas d'écart, vérifiez | L'étalonnage de la sonde et l'eau ajoutée.",
        aide: "Une carte par ligne : Étiquette | texte",
      },
    ],
    rendu: (d, ctx) =>
      cadre(d, ctx, {
        fond: d.fond,
        deco: cerclesSvg(d.cercles, ctx.f),
        placement: "haut",
        corps: `${sur(d.sur)}${d.icone ? `<div class="hg-tuile">${icone(d.icone)}</div>` : ""}<h2>${riche(d.titre)}</h2>${texte(d.texte)}${lignes(d.cartes)
          .map(paire)
          .map(([a, b]) => `<div class="hg-carte">${a ? `<b>${riche(a)}</b>` : ""}<p>${riche(b || "")}</p></div>`)
          .join("")}`,
      }),
  },

  liste: {
    nom: "Liste en cartes",
    groupe: "Contenu",
    description: "Blocs de lignes « nom · état ». Avancement, comparatif, inventaire.",
    champs: [
      C.fond,
      C.cercles("haut-droite"),
      C.sur("Les coulisses"),
      C.titre("Où en est\n*HydroGrow* ?"),
      C.texte("Né en 2023 d'un logiciel de gestion d'hydroponie, devenu un projet mené en équipe."),
      {
        id: "blocs",
        label: "Blocs",
        type: "zone",
        defaut: "## Testé sur la première version\nTempérature de l'eau | Capteur\nNiveau d'eau | Capteur\n## Au programme\nSondes pH et EC | Dans les packs",
        aide: "« ## Titre » ouvre un bloc, puis une ligne par élément : nom | état",
      },
    ],
    rendu: (d, ctx) => {
      const blocs = [];
      for (const l of lignes(d.blocs)) {
        if (l.startsWith("#")) blocs.push({ t: l.replace(/^#+\s*/, ""), l: [] });
        else (blocs.at(-1) ?? (blocs.push({ t: "", l: [] }), blocs[0])).l.push(paire(l));
      }
      return cadre(d, ctx, {
        fond: d.fond,
        deco: cerclesSvg(d.cercles, ctx.f),
        placement: "haut",
        classe: "hg-serre",
        corps: `${sur(d.sur)}<h2>${riche(d.titre)}</h2>${texte(d.texte)}${blocs
          .map(
            (b) =>
              `<div class="hg-carte">${b.t ? `<b>${riche(b.t)}</b>` : ""}<ul>${b.l
                .map(([n, e]) => `<li><span>${riche(n)}</span><em>${riche(e)}</em></li>`)
                .join("")}</ul></div>`,
          )
          .join("")}`,
      });
    },
  },

  chiffre: {
    nom: "Chiffre clé",
    groupe: "Contenu",
    description: "Un chiffre en très grand, en vert pousse. Stat, repère, mesure.",
    champs: [
      C.fond,
      C.cercles("haut-droite"),
      C.sur("Le bon repère"),
      { id: "chiffre", label: "Chiffre", type: "texte", defaut: "5,5 à 6,5" },
      { id: "unite", label: "Unité", type: "texte", defaut: "pH" },
      C.titre("La plage où la plupart des légumes-feuilles se sentent bien."),
      C.texte("Quelques dixièmes de plus ou de moins suffisent à bloquer certains nutriments."),
      { id: "source", label: "Source", type: "texte", defaut: "", aide: "Facultatif, en petit en bas." },
    ],
    rendu: (d, ctx) =>
      cadre(d, ctx, {
        fond: d.fond,
        deco: cerclesSvg(d.cercles, ctx.f),
        placement: "bas",
        corps: `${sur(d.sur)}<p class="hg-chiffre${String(d.chiffre ?? "").length > 6 ? " hg-long" : ""}">${riche(d.chiffre)}${d.unite ? `<small>${riche(d.unite)}</small>` : ""}</p><h3>${riche(d.titre)}</h3>${texte(d.texte)}${d.source ? `<p class="hg-source">Source : ${riche(d.source)}</p>` : ""}`,
      }),
  },

  etapes: {
    nom: "Étapes",
    groupe: "Contenu",
    description: "Une marche à suivre numérotée. Routine, tutoriel, check-list.",
    champs: [
      C.fond,
      C.cercles("aucun"),
      C.sur("La routine"),
      C.titre("Le relevé\nen *3 gestes*"),
      {
        id: "etapes",
        label: "Étapes",
        type: "zone",
        defaut: "Mesurer | pH, EC et température, toujours à la même heure.\nNoter | Les valeurs, l'eau ajoutée et chaque intervention.\nComparer | Avec la plage fixée pour cette culture.",
        aide: "Une étape par ligne : Titre | détail",
      },
    ],
    rendu: (d, ctx) =>
      cadre(d, ctx, {
        fond: d.fond,
        deco: cerclesSvg(d.cercles, ctx.f),
        placement: "haut",
        corps: `${sur(d.sur)}<h2>${riche(d.titre)}</h2><ol class="hg-etapes">${lignes(d.etapes)
          .map(paire)
          .map(([a, b], i) => `<li><span class="hg-num">${i + 1}</span><div><b>${riche(a)}</b>${b ? `<p>${riche(b)}</p>` : ""}</div></li>`)
          .join("")}</ol>`,
      }),
  },

  duo: {
    nom: "Comparaison",
    groupe: "Contenu",
    description: "Deux colonnes : avant / après, on dit / on évite, manuel / connecté.",
    champs: [
      C.fond,
      C.cercles("aucun"),
      C.sur("Le comparatif"),
      C.titre("Minuteur\nou *capteurs* ?"),
      { id: "gauche", label: "Colonne de gauche", type: "texte", defaut: "Un minuteur" },
      { id: "pointsGauche", label: "Points de gauche", type: "zone", defaut: "Arrose à heure fixe\nIgnore la chaleur\nNe prévient pas", aide: "Un point par ligne" },
      { id: "droite", label: "Colonne de droite (mise en avant)", type: "texte", defaut: "Des capteurs" },
      { id: "pointsDroite", label: "Points de droite", type: "zone", defaut: "S'adapte à la plante\nSuit l'eau et l'air\nVous prévient à temps" },
    ],
    rendu: (d, ctx) => {
      const col = (t, p, cls) =>
        `<div class="hg-col ${cls}"><b>${riche(t)}</b><ul>${lignes(p)
          .map((x) => `<li>${riche(x)}</li>`)
          .join("")}</ul></div>`;
      return cadre(d, ctx, {
        fond: d.fond,
        deco: cerclesSvg(d.cercles, ctx.f),
        placement: "haut",
        corps: `${sur(d.sur)}<h2>${riche(d.titre)}</h2><div class="hg-duo">${col(d.gauche, d.pointsGauche, "")}${col(d.droite, d.pointsDroite, "hg-mise")}</div>`,
      });
    },
  },

  citation: {
    nom: "Citation",
    groupe: "Contenu",
    description: "Une phrase forte, une personne. Témoignage, parole d'équipe.",
    champs: [
      C.fond,
      C.cercles("bas-droite"),
      C.sur("La parole à l'équipe"),
      { id: "citation", label: "Citation", type: "zone", defaut: "Une valeur affichée n'est utile que si l'on peut lui faire *confiance*." },
      { id: "auteur", label: "Auteur", type: "texte", defaut: "Équipe HydroGrow" },
      { id: "role", label: "Rôle", type: "texte", defaut: "Projet Ydays" },
      { id: "portrait", label: "Portrait (facultatif)", type: "image", defaut: "", facultatif: true },
    ],
    rendu: (d, ctx) =>
      cadre(d, ctx, {
        fond: d.fond,
        deco: cerclesSvg(d.cercles, ctx.f),
        placement: "centre",
        corps: `${sur(d.sur)}<p class="hg-guillemet">«</p><blockquote>${riche(d.citation)}</blockquote><div class="hg-auteur">${d.portrait ? `<span class="hg-portrait" style="background-image:url('${encodeURI(d.portrait)}')"></span>` : ""}<div><b>${riche(d.auteur)}</b>${d.role ? `<span>${riche(d.role)}</span>` : ""}</div></div>`,
      }),
  },

  app: {
    nom: "Écran d'app",
    groupe: "Produit",
    description: "Carte de parcelle avec badge d'état et trois mesures, comme dans l'app.",
    champs: [
      C.fond,
      C.cercles("haut-droite"),
      C.sur("Dans l'application"),
      C.titre("Votre jardin\nva *bien* aujourd'hui."),
      C.texte("Les mesures clés de chaque parcelle, d'un coup d'œil."),
      { id: "parcelle", label: "Nom de la carte", type: "texte", defaut: "Parcelle · Basilic" },
      { id: "badge", label: "Badge d'état", type: "choix", options: { optimal: "Optimal", attention: "Attention", alerte: "Alerte", aucun: "Aucun" }, defaut: "optimal" },
      { id: "mesures", label: "Mesures", type: "zone", defaut: "6,0 | pH\n82 % | Eau\n22 °C | Air", aide: "Une mesure par ligne : valeur | libellé (3 idéalement)" },
      { id: "jauge", label: "Jauge (facultatif)", type: "texte", defaut: "Niveau d'eau | 82", aide: "Libellé | pourcentage" },
    ],
    rendu: (d, ctx) => {
      const badges = { optimal: "Optimal", attention: "Attention", alerte: "Alerte" };
      const [jl, jv] = d.jauge ? paire(d.jauge) : ["", ""];
      const pct = Math.max(0, Math.min(100, parseFloat(String(jv).replace(",", ".")) || 0));
      return cadre(d, ctx, {
        fond: d.fond,
        deco: cerclesSvg(d.cercles, ctx.f),
        placement: "haut",
        corps: `${sur(d.sur)}<h2>${riche(d.titre)}</h2>${texte(d.texte)}<div class="hg-carte hg-app"><div class="hg-app-tete"><b>${riche(d.parcelle)}</b>${badges[d.badge] ? `<span class="hg-badge hg-badge-${d.badge}">${badges[d.badge]}</span>` : ""}</div><div class="hg-mesures">${lignes(d.mesures)
          .map(paire)
          .map(([v, l]) => `<div><strong>${riche(v)}</strong><span>${riche(l)}</span></div>`)
          .join("")}</div>${jl ? `<div class="hg-jauge"><div class="hg-jauge-l"><span>${riche(jl)}</span><span>${typo(`${pct} %`)}</span></div><div class="hg-jauge-b"><i style="width:${pct}%"></i></div></div>` : ""}</div>`,
      });
    },
  },

  notifications: {
    nom: "Notifications",
    groupe: "Produit",
    description: "Des notifications calmes de l'app. Montrer l'alerte sans dramatiser.",
    champs: [
      C.fond,
      C.cercles("haut-droite"),
      C.sur("Alertes"),
      C.titre("Prévenu à temps,\n*jamais* affolé."),
      C.texte("HydroGrow vous écrit quand une mesure sort de sa plage. Simplement."),
      {
        id: "notifs",
        label: "Notifications",
        type: "zone",
        defaut: "Réservoir bas : 30 % | Pensez à faire l'appoint avant ce soir. | maintenant\nVotre basilic est prêt | Bonne récolte ! | il y a 2 h",
        aide: "Une par ligne : titre | message | moment",
      },
    ],
    rendu: (d, ctx) =>
      cadre(d, ctx, {
        fond: d.fond,
        deco: cerclesSvg(d.cercles, ctx.f),
        placement: "haut",
        corps: `${sur(d.sur)}<h2>${riche(d.titre)}</h2>${texte(d.texte)}<div class="hg-notifs">${lignes(d.notifs)
          .map((l) => l.split("|").map((x) => x.trim()))
          .map(
            ([t, m, q]) =>
              `<div class="hg-notif"><span class="hg-notif-ic">${ctx.icone ? `<img src="${ctx.icone}" alt="">` : ""}</span><div><small>HydroGrow · ${riche(q || "maintenant")}</small><b>${riche(t)}</b>${m ? `<p>${riche(m)}</p>` : ""}</div></div>`,
          )
          .join("")}</div>`,
      }),
  },

  photo: {
    nom: "Photo",
    groupe: "Photo",
    description: "Une photo seule, une légende courte. Coulisses, culture, récolte.",
    champs: [C.image("/images/blog/hydroponie-ph.webp"), C.posX, C.posY, C.zoom, { id: "legende", label: "Légende", type: "texte", defaut: "Basilic, jour 21." }, { id: "logo", label: "Logo en bas", type: "case", defaut: true }],
    rendu: (d, ctx) =>
      `<div class="hg hg-plein" data-fond="photo" data-format="${ctx.format}" style="width:${ctx.f.l}px;height:${ctx.f.h}px">${photo(d)}<div class="hg-voile-bas"></div><div class="hg-cadre"><div class="hg-corps hg-bas">${d.legende ? `<p class="hg-etiquette">${riche(d.legende)}</p>` : ""}${legendes(d)}</div>${d.logo ? pied(ctx, "photo") : ""}</div></div>`,
  },

  // Un tiers d'un grand visuel (CRE-09) : la photo ou les cercles couvrent trois publications, voir mosaique.js
  mosaique: {
    nom: "Mosaïque de profil",
    groupe: "Photo",
    description: "Un tiers d'un grand visuel qui se rejoint sur la grille du profil. Se crée par trois : bouton Créer, « Mosaïque de profil ».",
    champs: [
      { id: "partie", label: "Partie affichée", type: "choix", options: { 1: "Gauche", 2: "Centre", 3: "Droite" }, defaut: "1", aide: "À publier dans l'ordre : droite, centre, gauche." },
      { ...C.image("/images/blog/hydroponie-balcon.webp"), label: "Photo du grand visuel", facultatif: true },
      C.posX,
      C.posY,
      C.zoom,
      { id: "voile", label: "Voile sur la photo", type: "choix", options: { aucun: "Aucun", leger: "Léger", normal: "Normal", fort: "Fort" }, defaut: "aucun" },
      { ...C.fond, label: "Fond (sans photo)" },
      { id: "cercles", label: "Cercles (sans photo)", type: "choix", options: { centre: "Au centre de la mosaïque", gauche: "À gauche", droite: "À droite", aucun: "Aucun" }, defaut: "centre" },
      C.sur(""),
      C.titre(""),
      C.texte(""),
    ],
    rendu: (d, ctx) => {
      const { largeur, decalage } = geometrieMosaique(ctx.f, d.partie);
      const h = ctx.f.h;
      let deco = "";
      if (d.image) {
        deco = photo(d).replace('style="', `style="left:${decalage}px;width:${largeur}px;`);
        if (d.voile && d.voile !== "aucun") deco += '<div class="hg-voile"></div>';
      } else if (d.cercles !== "aucun") {
        const x = { gauche: ctx.f.l / 2, droite: largeur - ctx.f.l / 2 }[d.cercles] ?? largeur / 2;
        deco = `<svg class="hg-deco" style="left:${decalage}px;width:${largeur}px" viewBox="0 0 ${largeur} ${h}">${[190, 360, 550, 760, 990, 1240, 1510].map((r) => `<circle cx="${x}" cy="${h / 2}" r="${r}" fill="none" stroke="var(--cercle)" stroke-width="3"/>`).join("")}<circle cx="${x}" cy="${h / 2}" r="46" fill="var(--point)"/></svg>`;
      }
      return cadre(d, ctx, {
        fond: d.image ? "photo" : d.fond,
        classe: `hg-voile-${d.voile ?? "aucun"}`,
        deco,
        corps: `${sur(d.sur)}${d.titre ? grandTitre(d.titre) : ""}${texte(d.texte)}`,
      });
    },
  },

  "photo-annotee": {
    nom: "Photo annotée",
    groupe: "Photo",
    description: "Une photo technique avec pastilles numérotées, loupes et légendes. Montage, racines, capteurs.",
    champs: [
      C.fond,
      C.sur("Vu de près"),
      C.titre("Ce qu'il faut\n*regarder*"),
      C.image("/images/blog/hydroponie-ph.webp"),
      C.posX,
      C.posY,
      C.zoom,
      C.texte(""),
    ],
    rendu: (d, ctx) =>
      cadre(d, ctx, {
        fond: d.fond,
        placement: "haut",
        classe: "hg-annotee",
        corps: `${sur(d.sur)}<h2>${riche(d.titre)}</h2><div class="hg-photo-cadre">${photoAnnotee(d)}</div>${legendes(d)}${texte(d.texte)}`,
      }),
  },

  graphique: {
    nom: "Graphique",
    groupe: "Contenu",
    description: "Courbe, barres ou jauge à partir de quelques valeurs (pH, EC, température).",
    champs: [
      C.fond,
      C.cercles("aucun"),
      C.sur("Suivi de la semaine"),
      C.titre("Le pH reste\ndans la *plage*."),
      { id: "type", label: "Type", type: "choix", options: { courbe: "Courbe", barres: "Barres", jauge: "Jauge (première valeur)" }, defaut: "courbe" },
      { id: "valeurs", label: "Valeurs", type: "zone", defaut: "Lun | 6,1\nMar | 6,0\nMer | 5,8\nJeu | 6,2\nVen | 6,0", aide: "Une valeur par ligne : libellé | valeur. La jauge n'utilise que la première." },
      { id: "unite", label: "Unité", type: "texte", defaut: "pH" },
      { id: "plage", label: "Plage idéale", type: "texte", defaut: "5,5 | 6,5", aide: "min | max, dessinée en bande verte. Facultatif." },
      { id: "echelle", label: "Échelle", type: "texte", defaut: "", aide: "min | max de l'axe. Vide = automatique." },
      C.texte(""),
      { id: "source", label: "Source", type: "texte", defaut: "", aide: "D'où viennent les valeurs (ex. relevés de la parcelle test)." },
    ],
    rendu: (d, ctx) =>
      cadre(d, ctx, {
        fond: d.fond,
        deco: cerclesSvg(d.cercles, ctx.f),
        placement: "haut",
        corps: `${sur(d.sur)}<h2>${riche(d.titre)}</h2><div class="hg-graphe">${graphiqueSvg(d, ctx.format)}</div>${texte(d.texte)}${d.source ? `<p class="hg-source">Source : ${riche(d.source)}</p>` : ""}`,
      }),
  },

  checklist: {
    nom: "Check-list",
    groupe: "Contenu",
    description: "Des cases à cocher. Préparatifs, vérifications, à ne pas oublier.",
    champs: [
      C.fond,
      C.cercles("haut-droite"),
      C.sur("Avant de partir"),
      C.titre("La check-list\n*vacances*"),
      { id: "points", label: "Points", type: "zone", defaut: "x Remplir le réservoir\nx Vérifier la pompe\nProgrammer l'éclairage\nPrévenir un voisin", aide: "Un point par ligne. « x » au début = case cochée." },
      C.texte(""),
    ],
    rendu: (d, ctx) =>
      cadre(d, ctx, {
        fond: d.fond,
        deco: cerclesSvg(d.cercles, ctx.f),
        placement: "haut",
        corps: `${sur(d.sur)}<h2>${riche(d.titre)}</h2><ul class="hg-check">${lignes(d.points)
          .map((l) => {
            const ok = /^x\s+/i.test(l);
            return `<li class="${ok ? "hg-ok" : ""}"><span class="hg-case">${ok ? icone("valide") : ""}</span><span>${riche(l.replace(/^x\s+/i, ""))}</span></li>`;
          })
          .join("")}</ul>${texte(d.texte)}`,
      }),
  },

  mythe: {
    nom: "Mythe / réalité",
    groupe: "Engagement",
    description: "Une idée reçue, puis ce qu'il en est vraiment.",
    champs: [
      C.fond,
      C.cercles("haut-droite"),
      C.sur("Idée reçue"),
      { id: "labelMythe", label: "Étiquette du mythe", type: "texte", defaut: "On entend" },
      { id: "mythe", label: "Mythe", type: "zone", defaut: "« L'hydroponie, c'est trop *compliqué*. »" },
      { id: "labelRealite", label: "Étiquette de la réalité", type: "texte", defaut: "En réalité" },
      { id: "realite", label: "Réalité", type: "zone", defaut: "Trois mesures suivies chaque jour suffisent : pH, EC et niveau d'eau." },
      C.texte(""),
      { id: "source", label: "Source", type: "texte", defaut: "" },
    ],
    rendu: (d, ctx) =>
      cadre(d, ctx, {
        fond: d.fond,
        deco: cerclesSvg(d.cercles, ctx.f),
        placement: "haut",
        corps: `${sur(d.sur)}<div class="hg-mythe"><b>${riche(d.labelMythe)}</b><p>${riche(d.mythe)}</p></div><div class="hg-mythe hg-realite"><b>${icone("valide")}${riche(d.labelRealite)}</b><p>${riche(d.realite)}</p></div>${texte(d.texte)}${d.source ? `<p class="hg-source">Source : ${riche(d.source)}</p>` : ""}`,
      }),
  },

  question: {
    nom: "Question-réponse",
    groupe: "Engagement",
    description: "Une question d'abonné en bulle, puis la réponse de l'équipe.",
    champs: [
      C.fond,
      C.cercles("aucun"),
      C.sur("Vos questions"),
      { id: "question", label: "Question", type: "zone", defaut: "Faut-il changer toute l'eau chaque semaine ?" },
      { id: "qui", label: "Posée par", type: "texte", defaut: "", aide: "Facultatif, ex. @prenom (avec son accord)." },
      { id: "reponse", label: "Réponse", type: "zone", defaut: "Pas forcément. On complète le réservoir au fil des jours, et on le renouvelle quand l'EC ne revient plus dans sa plage." },
    ],
    rendu: (d, ctx) =>
      cadre(d, ctx, {
        fond: d.fond,
        deco: cerclesSvg(d.cercles, ctx.f),
        placement: "haut",
        corps: `${sur(d.sur)}<div class="hg-bulle"><p>${riche(d.question)}</p>${d.qui ? `<small>${riche(d.qui)}</small>` : ""}</div><div class="hg-reponse"><span class="hg-reponse-ic">${ctx.icone ? `<img src="${ctx.icone}" alt="">` : ""}</span><p>${riche(d.reponse)}</p></div>`,
      }),
  },

  sondage: {
    nom: "Sondage (story)",
    groupe: "Engagement",
    description: "Une question et la place du sticker Sondage d'Instagram, à poser dans l'app.",
    champs: [
      C.fond,
      C.cercles("bas-droite"),
      C.sur("À vous de jouer"),
      C.titre("Vous cultivez\nplutôt *quoi* ?"),
      { id: "options", label: "Réponses", type: "zone", defaut: "Des aromatiques\nDes salades", aide: "2 à 4 réponses, à recopier dans le sticker. Elles sont rappelées dans legende.md à l'export." },
      { id: "affichage", label: "Affichage", type: "choix", options: { sticker: "Zone vide pour le sticker", boutons: "Réponses dessinées" }, defaut: "sticker" },
      C.texte(""),
    ],
    rendu: (d, ctx) =>
      cadre(d, ctx, {
        fond: d.fond,
        deco: cerclesSvg(d.cercles, ctx.f),
        placement: "centre",
        classe: "hg-centre-texte",
        corps: `${sur(d.sur)}<h2>${riche(d.titre)}</h2>${
          d.affichage === "boutons"
            ? `<div class="hg-sondage">${lignes(d.options).slice(0, 4).map((o) => `<span>${riche(o)}</span>`).join("")}</div>`
            : `<div class="hg-sticker" data-sticker="Sondage : ${echapper(lignes(d.options).slice(0, 4).join(" / "))}"></div>`
        }${texte(d.texte)}`,
      }),
  },

  evenement: {
    nom: "Annonce d'événement",
    groupe: "Annonces",
    description: "Date en grand, lieu et horaires. Atelier, salon, portes ouvertes.",
    champs: [
      C.fond,
      C.cercles("haut-droite"),
      { id: "jour", label: "Jour", type: "texte", defaut: "14" },
      { id: "mois", label: "Mois", type: "texte", defaut: "déc." },
      C.sur("Rendez-vous"),
      C.titre("Atelier *semis*\nen hydroponie"),
      { id: "infos", label: "Infos pratiques", type: "zone", defaut: "Samedi, de 10 h à 12 h\nCampus Ynov, Lyon\nGratuit, sur inscription", aide: "Une info par ligne : date, lieu, prix…" },
      C.pastille("Inscription : lien en bio"),
    ],
    rendu: (d, ctx) =>
      cadre(d, ctx, {
        fond: d.fond,
        deco: cerclesSvg(d.cercles, ctx.f),
        placement: "bas",
        corps: `<div class="hg-date"><strong>${riche(d.jour)}</strong><span>${riche(d.mois)}</span></div>${sur(d.sur)}<h2>${riche(d.titre)}</h2><ul class="hg-infos">${lignes(d.infos)
          .map((l) => `<li>${riche(l)}</li>`)
          .join("")}</ul>${pastille(d.pastille)}`,
      }),
  },

  equipe: {
    nom: "Portrait d'équipe",
    groupe: "Annonces",
    description: "Une photo, un nom, un rôle et quelques mots. Présenter l'équipe.",
    champs: [
      C.fond,
      { ...C.image("/images/video/video-thum.webp"), label: "Portrait" },
      C.posX,
      C.posY,
      C.zoom,
      C.sur("L'équipe"),
      { id: "nom", label: "Nom", type: "texte", defaut: "Prénom Nom" },
      { id: "role", label: "Rôle", type: "texte", defaut: "Capteurs et électronique" },
      { id: "mots", label: "En quelques mots", type: "zone", defaut: "« Ce que j'aime : voir une mesure devenir un *geste utile*. »" },
      { id: "faits", label: "Repères", type: "zone", defaut: "Cultive | Du basilic thaï\nDans le projet depuis | 2024", aide: "Une ligne par repère : étiquette | valeur. Facultatif." },
    ],
    rendu: (d, ctx) =>
      cadre(d, ctx, {
        fond: d.fond,
        placement: "haut",
        classe: "hg-equipe",
        corps: `<div class="hg-portrait-photo">${photoAnnotee(d)}</div>${legendes(d)}${sur(d.sur)}<h2>${riche(d.nom)}</h2>${d.role ? `<p class="hg-role">${riche(d.role)}</p>` : ""}${texte(d.mots)}${lignes(d.faits).length ? `<ul class="hg-faits">${lignes(d.faits)
          .map(paire)
          .map(([a, b]) => `<li><span>${riche(a)}</span><b>${riche(b)}</b></li>`)
          .join("")}</ul>` : ""}`,
      }),
  },

  "avant-apres": {
    nom: "Avant / après",
    groupe: "Photo",
    description: "Deux photos côte à côte : semis et récolte, montage, évolution.",
    champs: [
      C.fond,
      C.sur("En 21 jours"),
      C.titre("Du semis\nà la *récolte*"),
      { id: "imageAvant", label: "Photo « avant »", type: "image", defaut: "/images/blog/hydroponie-ph.webp" },
      { id: "posAvant", label: "Cadrage « avant »", type: "curseur", defaut: 50 },
      { id: "labelAvant", label: "Étiquette « avant »", type: "texte", defaut: "Jour 1" },
      { id: "imageApres", label: "Photo « après »", type: "image", defaut: "/images/video/video-thum.webp" },
      { id: "posApres", label: "Cadrage « après »", type: "curseur", defaut: 50 },
      { id: "labelApres", label: "Étiquette « après »", type: "texte", defaut: "Jour 21" },
      C.texte(""),
    ],
    rendu: (d, ctx) => {
      const pan = (img, pos, label, cls) =>
        `<div class="hg-aa-pan ${cls}"><div class="hg-photo" style="background-image:url('${encodeURI(img ?? "")}');background-position:${pos ?? 50}% 50%"></div>${label ? `<span>${riche(label)}</span>` : ""}</div>`;
      return cadre(d, ctx, {
        fond: d.fond,
        placement: "haut",
        classe: "hg-aa-cadre",
        corps: `${sur(d.sur)}<h2>${riche(d.titre)}</h2><div class="hg-aa">${pan(d.imageAvant, d.posAvant, d.labelAvant, "")}${pan(d.imageApres, d.posApres, d.labelApres, "hg-aa-apres")}</div>${texte(d.texte)}`,
      });
    },
  },

  fetes: {
    nom: "Carte de fêtes",
    groupe: "Fêtes",
    description: "Sapin en points ou photo, flocons et branches. Vœux, astuces d'hiver, idées cadeaux.",
    champs: [
      C.fond,
      C.cercles("haut-droite"),
      { id: "logoHaut", label: "Logo en haut", type: "case", defaut: true },
      C.sur("Édition de décembre"),
      C.titre("L'hiver\nau *frais.*"),
      { id: "visuel", label: "Visuel", type: "choix", options: { sapin: "Sapin en points", photo: "Photo" }, defaut: "sapin" },
      C.image("/images/blog/hydroponie-ph.webp"),
      C.posX,
      C.posY,
      C.zoom,
      C.texte("Nos conseils simples pour cultiver pendant les fêtes."),
      C.pastille("Le blog : hydrogrow.fr"),
      { id: "ornements", label: "Flocons et branches", type: "case", defaut: true },
    ],
    rendu: (d, ctx) =>
      cadre(d, ctx, {
        fond: d.fond,
        deco: cerclesSvg(d.cercles, ctx.f),
        placement: "haut",
        classe: "hg-fetes",
        entete: d.logoHaut ? `<header class="hg-entete">${logo(ctx, d.fond)}</header>` : "",
        corps: `${sur(d.sur)}<h2>${riche(d.titre)}</h2><div class="hg-fete-visuel">${d.visuel === "photo" ? photoAnnotee(d) : sapinSvg()}</div>${d.visuel === "photo" ? legendes(d) : ""}${texte(d.texte)}${pastille(d.pastille)}`,
      }),
  },

  fin: {
    nom: "Fin / appel à l'action",
    groupe: "Couvertures",
    description: "Dernière diapo : message, pastille et lien. Cercles centrés.",
    champs: [
      C.fond,
      C.cercles("centre"),
      C.titre("La valeur vient\ndes *liens*\nentre les mesures."),
      C.texte("Enregistrez ce post pour votre prochain relevé."),
      C.pastille("Le guide complet : hydrogrow.fr"),
    ],
    rendu: (d, ctx) =>
      cadre(d, ctx, {
        fond: d.fond,
        deco: cerclesSvg(d.cercles, ctx.f),
        placement: "fin",
        classe: "hg-centre-texte",
        corps: `<h2>${riche(d.titre)}</h2>${texte(d.texte)}${pastille(d.pastille)}`,
      }),
  },
};

// ---------- Variantes d'hiver ----------
// Un modèle existant, repris dans le groupe « Fêtes » avec ses propres textes et les ornements.

const ORNEMENTS = { id: "ornements", label: "Flocons et branches", type: "case", defaut: true };

function varianteHiver(base, nom, description, defauts) {
  const m = MODELES[base];
  return {
    nom,
    groupe: "Fêtes",
    description,
    champs: [...m.champs.map((c) => (c.id in defauts ? { ...c, defaut: defauts[c.id] } : c)), ORNEMENTS],
    rendu: m.rendu,
  };
}

Object.assign(MODELES, {
  "fetes-couverture": varianteHiver("couverture-photo", "Couverture d'hiver", "Photo plein cadre, gros titre et ornements. Première diapo d'un carrousel de saison.", {
    image: "/images/blog/hydroponie-balcon.webp",
    voile: "fort",
    sur: "Spécial hiver",
    titre: "Cultiver\nquand il fait *froid*",
    texte: "Quelques repères pour suivre vos plantes jusqu'au printemps.",
  }),
  "fetes-voeux": varianteHiver("couverture", "Vœux", "Message centré. Joyeuses fêtes, bonne année, remerciements.", {
    cercles: "haut-droite",
    alignement: "centre",
    sur: "Meilleurs vœux",
    titre: "Joyeuses\n*fêtes.*",
    texte: "Toute l'équipe HydroGrow vous souhaite une belle fin d'année.",
  }),
  "fetes-astuce": varianteHiver("fiche", "Astuce d'hiver", "Icône, conseil et deux cartes. Un réflexe de saison par diapo.", {
    sur: "Astuce d'hiver",
    icone: "temperature",
    titre: "Surveillez l'eau",
    texte: "Près d'une fenêtre ou au sol, la solution nutritive peut se refroidir la nuit.",
    cartes: "Le bon réflexe | Relever la température de l'eau le matin.\nSi elle baisse | Éloigner le bac de la fenêtre et l'isoler du sol.",
  }),
  "fetes-cadeaux": varianteHiver("etapes", "Idées cadeaux", "Une sélection numérotée. Cadeaux, envies, listes de fin d'année.", {
    sur: "Idées cadeaux",
    titre: "3 cadeaux\nà *cultiver*",
    etapes: "Un kit de semis | Des graines d'aromatiques pour démarrer.\nUn testeur de pH | Pour suivre la solution nutritive.\nUne lampe horticole | Pour les journées courtes.",
  }),
  "fetes-avent": varianteHiver("evenement", "Calendrier de l'Avent", "La date en grand et le geste du jour. Un rendez-vous quotidien en décembre.", {
    jour: "1",
    mois: "déc.",
    sur: "Calendrier de l'Avent",
    titre: "Un geste\n*par jour*",
    infos: "Aujourd'hui : vérifier le niveau d'eau\nCinq minutes suffisent\nRendez-vous demain",
    pastille: "Suivez-nous pour la suite",
  }),
  "fetes-fin": varianteHiver("fin", "Fin / appel à l'action (hiver)", "Dernière diapo de saison : message, pastille et lien, cercles centrés.", {
    titre: "Passez l'hiver\nau *vert.*",
    texte: "Enregistrez ce post pour les mois froids.",
    pastille: "Le blog : hydrogrow.fr",
  }),
});

// Taille du texte (EDI-02) : commune à tous les modèles, réduit le corps de la diapo d'un bloc
// (titres, textes, cartes) pour corriger un débordement, sans descendre sous 85 % (charte).
export const CHAMP_TAILLE = { id: "taille", label: "Taille du texte", type: "curseur", min: 85, max: 100, defaut: 100, aide: "Réduit tout le texte de la diapo (85 % au plus bas). « Ajuster » trouve la bonne valeur quand le contenu déborde." };
for (const m of Object.values(MODELES)) if (!m.champs.some((c) => c.id === "taille")) m.champs.push(CHAMP_TAILLE);

// Repères sur la photo (CRE-06) : tous les modèles dont la photo se cadre (posX)
const DEMO_REPERES = [
  { id: "demo1", type: "loupe", x: 50, y: 48, texte: "Le niveau se lit à hauteur d'œil", cote: "", bx: 79, by: 34, taille: 36, grossissement: 2.5 },
  { id: "demo2", type: "pastille", x: 43, y: 79, texte: "Un support stable", cote: "" },
];
for (const [k, m] of Object.entries(MODELES))
  if (k !== "mosaique" && m.champs.some((c) => c.id === "posX"))
    m.champs.push(
      { id: "reperes", label: "Repères", type: "reperes", defaut: k === "photo-annotee" ? DEMO_REPERES : [], reperes: true, aide: "Liste de { type: pastille | loupe, x, y (% de l'image), texte } ; loupe : bx, by (% du cadre), taille, grossissement. 8 au plus." },
      { id: "reperesLegendes", label: "Légendes", type: "choix", options: LEGENDES, defaut: "liste", reperes: true },
      { id: "photoRatio", label: "Proportion de la photo", type: "nombre", defaut: k === "photo-annotee" ? 1.792 : "", reperes: true, interne: true },
    );

// Image de décor (CRE-07) : sur toutes les diapos, posée derrière le texte. Réglée dans l'onglet « Images IA ».
export const POSITIONS_DECOR = {
  fond: "Fond",
  haut: "Haut",
  bas: "Bas",
  "haut-droite": "Coin haut droit",
  "haut-gauche": "Coin haut gauche",
  "bas-droite": "Coin bas droit",
  "bas-gauche": "Coin bas gauche",
};
export const FUSIONS = { net: "Image telle quelle", fondu: "Bords fondus", detoure: "Fond uni effacé" };
export const CHAMPS_DECOR = [
  { id: "decorImage", label: "Image de décor", type: "image", defaut: "", facultatif: true, aide: "Image posée derrière le texte." },
  { id: "decorPosition", label: "Position", type: "choix", options: POSITIONS_DECOR, defaut: "fond" },
  { id: "decorTaille", label: "Taille", type: "curseur", min: 15, max: 100, defaut: 40, aide: "Part de la hauteur (haut, bas) ou de la largeur (coins). Sans effet en fond." },
  { id: "decorOpacite", label: "Opacité", type: "curseur", min: 10, max: 100, defaut: 100 },
  { id: "decorFusion", label: "Intégration", type: "choix", options: FUSIONS, defaut: "net", aide: "detoure efface un fond noir (diapo sombre) ou blanc (diapo brume) ; fondu estompe les bords." },
].map((c) => ({ ...c, decor: true }));
for (const m of Object.values(MODELES)) m.champs.push(...CHAMPS_DECOR);

function decorImage(d) {
  if (!d.decorImage) return "";
  const position = d.decorPosition in POSITIONS_DECOR ? d.decorPosition : "fond";
  const borne = (v, min, max, defaut) => Math.max(min, Math.min(max, Number(v) || defaut));
  const taille = borne(d.decorTaille, 15, 100, 40);
  const [v, h] = position.split("-");
  const boite = position === "fond" ? "inset:0" : h ? `${v === "haut" ? "top" : "bottom"}:0;${h === "droite" ? "right" : "left"}:0;width:${taille}%;aspect-ratio:1` : `left:0;right:0;${v === "haut" ? "top" : "bottom"}:0;height:${taille}%`;
  const fusion = d.decorFusion in FUSIONS ? d.decorFusion : "net";
  return `<div class="hg-decor-image" data-position="${position}" data-fusion="${fusion}" style="background-image:url('${encodeURI(d.decorImage).replace(/'/g, "%27")}');${boite};opacity:${borne(d.decorOpacite, 10, 100, 100) / 100}"></div>`;
}

export function valeursParDefaut(modele) {
  return Object.fromEntries(MODELES[modele].champs.map((c) => [c.id, Array.isArray(c.defaut) ? structuredClone(c.defaut) : c.defaut]));
}

// Marges hautes et basses de chaque format (mêmes valeurs que diapo.css), pour le décor
const MARGES = { portrait: { haut: 96, bas: 72 }, carre: { haut: 80, bas: 64 }, story: { haut: 230, bas: 250 } };

// Rend une diapo. ctx = { format, logos, icone, pied, site, page, total, decor }
export function rendreDiapo(diapo, ctx) {
  const m = MODELES[diapo.modele] ?? MODELES.couverture;
  const f = FORMATS[ctx.format] ?? FORMATS.portrait;
  const d = { ...valeursParDefaut(diapo.modele in MODELES ? diapo.modele : "couverture"), ...diapo.champs };
  let html = m.rendu(d, { ...ctx, f });
  const taille = Math.max(CHAMP_TAILLE.min, Math.min(100, Number(d.taille) || 100));
  if (taille < 100) html = html.replace(/<div class="hg-corps[^"]*"/, (x) => `${x} style="zoom:${taille / 100}"`);
  // Le décor de saison se glisse entre le fond et le contenu
  // Les modèles du groupe « Fêtes » portent leurs ornements même sans décor sur le projet (et jamais en double)
  const saison = ctx.decor || (m.groupe === "Fêtes" && d.ornements ? "hiver" : "");
  const decor = decorSvg(saison, f, { ...(MARGES[ctx.format] ?? MARGES.portrait), page: ctx.page });
  // Photo plein cadre : ses repères passent au-dessus du voile, sous les textes
  const calque = html.includes('data-fond="photo"') ? calqueReperes(d, { riche, l: f.l, h: f.h }) : "";
  const avant = decorImage(d) + decor + calque;
  return avant ? html.replace('<div class="hg-cadre">', () => `${avant}<div class="hg-cadre">`) : html;
}

// Variantes du logotype d'après la charte (planche 08) :
// sombre = hydro brume + grow vert ; clair = texte nuit marine ; bleu = texte brume.
export function variantesLogo(svg) {
  const i = svg.indexOf("<g transform");
  const symbole = svg.slice(0, i);
  const texteLogo = svg.slice(i);
  const teinte = (c) => symbole + texteLogo.replace(/fill="#(EAF3EE|5BE3A8)"/g, `fill="${c}"`);
  const url = (s) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(s)}`;
  return { sombre: url(svg), clair: url(teinte("#08172B")), bleu: url(teinte("#EAF3EE")) };
}

// Identifiant stable d'une diapo : il permet à plusieurs éditeurs (vous, une IA) de modifier
// le même projet en même temps sans se marcher dessus, même si l'ordre change.
export const nouvelId = () => Math.random().toString(36).slice(2, 10);
