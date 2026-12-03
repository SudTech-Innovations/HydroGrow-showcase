// Adaptation d'un post à d'autres réseaux (PUB-08), sans DOM (studio, serveur, MCP).
// - LinkedIn : le texte du post, ses hashtags et les diapos en un seul PDF (« document » à faire défiler) ;
// - newsletter : objet, pré-en-tête, corps en sections, bouton, et la couverture en carré.
// Une adaptation est rangée à part du projet (bibliotheque/adaptations.json) : un post publié,
// en lecture seule pour l'IA, peut donc être adapté sans être modifié.
import { MODELES, typo } from "./modeles.js";
import { MOTS_ALARME, accroche, fautes } from "./auto.js";
import { corriger, resumerCorrections } from "./lexique.js";
import { textesReperes } from "./reperes.js";

export const SITE = "https://hydrogrow.fr";
export const RESEAUX = {
  linkedin: {
    nom: "LinkedIn",
    champs: {
      titre: { label: "Titre du document", max: 100, conseil: 58, aide: "Demandé par LinkedIn quand on ajoute le PDF." },
      texte: { label: "Texte du post", max: 6000, conseil: 3000, aide: "Les 210 premiers caractères s'affichent avant « plus ». Pas de gras ni d'italique sur LinkedIn." },
      hashtags: { label: "Hashtags", liste: true, aide: "3 à 5 suffisent, séparés par des espaces." },
    },
  },
  newsletter: {
    nom: "Newsletter",
    champs: {
      objet: { label: "Objet", max: 150, conseil: 50, aide: "Ce qui donne envie d'ouvrir. Au-delà de 50 caractères, un téléphone le coupe." },
      preheader: { label: "Pré-en-tête", max: 200, conseil: 100, aide: "La ligne affichée après l'objet dans la boîte de réception." },
      corps: { label: "Corps", max: 20000, zone: true, aide: "## Intertitre · - puce · 1. étape · > citation · **gras** · [texte](https://…) · une ligne vide entre les paragraphes." },
      bouton: { label: "Bouton", max: 60, aide: "Vide : pas de bouton." },
      lien: { label: "Adresse du bouton", max: 400 },
      visuel: { label: "Image en tête", options: { couverture: "La couverture, en carré", aucun: "Aucune image" } },
    },
  },
};
export const estReseau = (r) => Object.hasOwn(RESEAUX, r ?? "");

const plat = (s) => String(s ?? "").replace(/\*/g, "").replace(/\s+/g, " ").trim();
const lignes = (s) => String(s ?? "").split("\n").map((l) => l.trim()).filter(Boolean);
const couper = (s, max) => (s.length > max ? `${s.slice(0, max - 1).replace(/\s+\S*$/, "").replace(/[\s,;:]+$/, "")}…` : s);
const EMOJI = /(?:\p{Emoji_Presentation}|\p{Extended_Pictographic}️)[\p{Emoji_Modifier}️‍]*/gu;
export const sansEmoji = (s) => String(s ?? "").replace(EMOJI, "").replace(/[ \t]+$/gm, "").replace(/^[ \t]+/gm, "").replace(/ {2,}/g, " ").trim();

// ---------- Formules propres à Instagram ----------

const garderCasse = (avant, apres) => (/^\p{Lu}/u.test(avant) ? apres.charAt(0).toUpperCase() + apres.slice(1) : apres);
const FORMULES = {
  commun: [
    [/hydrogrow\.fr\s*[(·,-]?\s*(?:le )?lien (?:est )?(?:en|dans la|dans notre) bio\)?/gi, "hydrogrow.fr"],
    [/\s*\((?:le )?lien (?:est )?(?:en|dans la|dans notre) bio\)/gi, ""],
    [/(?:le )?lien (?:est )?(?:en|dans la|dans notre) bio/gi, "hydrogrow.fr"],
  ],
  linkedin: [[/dans (?:le|ce) carrousel/gi, "dans le document"], [/\b(?:swipez|glissez|balayez|faites glisser)(?= (?:pour|vers)|\s*[→.!]|$)/gi, "faites défiler"]],
  newsletter: [
    [/dans (?:le|ce) carrousel/gi, "ci-dessous"],
    [/\b(?:enregistrez|sauvegardez|gardez) (?:ce post|ce carrousel|cette publication)/gi, "gardez cet e-mail"],
    [/\ben commentaires?\b/gi, "en répondant à cet e-mail"],
    [/\bpartagez-le\b/gi, "transférez-le"],
  ],
};
export function adapterFormules(texte, reseau) {
  let t = String(texte ?? "");
  for (const [re, r] of [...FORMULES.commun, ...(FORMULES[reseau] ?? [])]) t = t.replace(re, (m) => (r.startsWith("hydrogrow") ? r : garderCasse(m.trim(), r)));
  return t;
}
const RESTES = /(?<!\p{L})(en bio|swipe\p{L}*|en story|stor(?:y|ies)|stickers?|reels?|instagram)(?!\p{L})/iu;

// ---------- Proposition automatique ----------

const estCouverture = (d) => /couverture|^fetes$|^fetes-voeux$/.test(d?.modele ?? "");
const estFin = (d) => ["fin", "fetes-fin"].includes(d?.modele);
const puces = (z, signe = () => "-") =>
  lignes(z).map((l, i) => {
    const [a, ...b] = l.split("|").map((x) => plat(x));
    const suite = b.filter(Boolean).join(" : ");
    return `${signe(i)} ${a && suite ? `**${a}** : ${suite}` : a || suite}`;
  }).join("\n");

// Une diapo devient une section : intertitre puis contenu
function section(d, dejaDit) {
  const c = d.champs ?? {};
  const t = plat(c.titre ?? c.question ?? ""), titre = t === dejaDit ? "" : t;
  const texte = plat(c.texte), source = plat(c.source) ? `Source : ${plat(c.source).replace(/^source\s*:\s*/i, "")}` : "";
  const corps = {
    fiche: () => [texte, puces(c.cartes)],
    "fetes-astuce": () => [texte, puces(c.cartes)],
    // « ## Groupe » dans la liste : une ligne en gras
    liste: () => [texte, lignes(c.blocs).map((l) => (/^#+\s/.test(l) ? `\n**${plat(l.replace(/^#+\s*/, ""))}**\n` : puces(l))).join("\n").replace(/\n{3,}/g, "\n\n")],
    etapes: () => [puces(c.etapes, (i) => `${i + 1}.`)],
    "fetes-cadeaux": () => [puces(c.etapes, (i) => `${i + 1}.`)],
    chiffre: () => [`**${plat(`${c.chiffre ?? ""} ${c.unite ?? ""}`)}**`, texte, source],
    duo: () => [["gauche", "Gauche"], ["droite", "Droite"]].map(([k, K]) => (plat(c[k]) ? `**${plat(c[k])}**\n${puces(c[`points${K}`])}` : "")),
    citation: () => [`> ${plat(c.citation)}${plat(c.auteur) ? ` (${[plat(c.auteur), plat(c.role)].filter(Boolean).join(", ")})` : ""}`],
    mythe: () => [`**${plat(c.labelMythe) || "Mythe"}** : ${plat(c.mythe)}`, `**${plat(c.labelRealite) || "Réalité"}** : ${plat(c.realite)}`, texte, source],
    question: () => [plat(c.reponse)],
    checklist: () => [puces(String(c.points ?? "").replace(/^\s*x\s+/gim, "")), texte],
    evenement: () => [`**${plat(`${c.jour ?? ""} ${c.mois ?? ""}`)}**`, puces(c.infos)],
    "fetes-avent": () => [puces(c.infos)],
    equipe: () => [`**${plat(c.nom)}**${plat(c.role) ? `, ${plat(c.role)}` : ""}`, plat(c.mots), puces(c.faits)],
    app: () => [texte, puces(String(c.mesures ?? "").replace(/^(.*?)\|(.*)$/gm, "$2 | $1"))],
    photo: () => [plat(c.legende)],
    "photo-annotee": () => [texte, textesReperes(c).map((t) => `- ${plat(t)}`).join("\n")],
    graphique: () => [texte, source],
    "avant-apres": () => [texte],
    sondage: () => [texte],
  }[d.modele];
  const contenu = (corps ? corps() : [texte]).map((x) => x.trim()).filter((x) => x && x !== ">" && x !== "****");
  if (d.modele === "sondage" && !texte) return "";
  return contenu.length || titre ? [titre ? `## ${titre.replace(/[.]$/, "")}` : "", ...contenu].filter(Boolean).join("\n\n") : "";
}

const APPEL = /^(enregistrez|gardez|partagez|transférez|suivez|dites|racontez|et vous|une question|pour en savoir)/i;
// Contenu proposé d'après le post, sans IA
export function proposer(p, reseau) {
  const diapos = p.diapos ?? [], debut = diapos[0]?.champs ?? {}, fin = diapos.length > 1 && estFin(diapos.at(-1)) ? diapos.at(-1) : null;
  const legende = sansEmoji(adapterFormules(p.legende?.texte, reseau)).replace(/\n{3,}/g, "\n\n");
  const milieu = diapos.filter((d, i) => !(i === 0 && (estCouverture(d) || diapos.length > 1)) && d !== fin);
  const titre = plat(debut.titre || debut.question || debut.citation || debut.mythe || "") || p.titre || "";
  if (reseau === "linkedin") {
    // L'adresse nue en fin de légende devient une phrase
    let texte = legende.replace(/^(?:(.*\S)[ \t]+)?hydrogrow\.fr$/gim, (m, avant) => (avant ? `${avant} ${SITE}` : `Pour en savoir plus : ${SITE}`));
    const points = milieu.map((d) => plat(d.champs.titre ?? d.champs.question)).filter(Boolean).slice(0, 6);
    if (points.length > 2 && !/^\s*[-•·]/m.test(texte)) {
      const parts = texte.split(/\n\s*\n/);
      // Avant les appels à l'action de la fin, sinon avant le dernier paragraphe
      const appel = parts.findIndex((x, i) => i && APPEL.test(x));
      parts.splice(appel > 0 ? appel : Math.max(1, parts.length - 1), 0, `Dans le document :\n${points.map((t) => `• ${t.replace(/[.]$/, "")}`).join("\n")}`);
      texte = parts.join("\n\n");
    }
    if (!texte.includes("hydrogrow.fr")) texte = [texte, `Pour en savoir plus : ${SITE}`].filter(Boolean).join("\n\n");
    return { titre: couper(titre, 58), texte, hashtags: (p.legende?.hashtags ?? []).slice(0, 4) };
  }
  const paragraphes = legende.split(/\n\s*\n/).filter((x) => !/^\W*(?:.{0,40}\s)?hydrogrow\.fr\W*$/i.test(x.trim()));
  const sections = milieu.map((d) => adapterFormules(section(d, titre), reseau)).filter(Boolean);
  const pastille = plat(adapterFormules(fin?.champs.pastille ?? debut.pastille, reseau));
  return {
    objet: couper(titre, 60),
    preheader: couper(plat(adapterFormules(debut.texte, reseau)) || (paragraphes[0] ?? "").replace(/\n/g, " "), 100),
    // Sans diapos de contenu (story, image seule), la légende entière fait le corps
    corps: (sections.length ? ["Bonjour,", ...paragraphes.slice(0, 2).filter((x, i) => x !== titre && !(i && APPEL.test(x))), ...sections, fin ? plat(adapterFormules(fin.champs.texte, reseau)) : ""] : ["Bonjour,", ...paragraphes]).filter(Boolean).join("\n\n"),
    bouton: !/hydrogrow\.fr|^(lire|voir|découvr|essayer|suivre)/i.test(pastille) || /^\W*hydrogrow\.fr\W*$/i.test(pastille) ? "Découvrir hydrogrow.fr" : couper(pastille, 50),
    lien: SITE,
    visuel: "couverture",
  };
}
// Change quand le contenu du post change (pas son statut ni sa date)
export function empreinteSource(p, reseau) {
  const s = JSON.stringify(proposer(p, reseau));
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0;
  return h.toString(36);
}

// Garde seulement les champs connus du réseau
export function nettoyerContenu(reseau, v = {}) {
  const out = {};
  for (const [k, c] of Object.entries(RESEAUX[reseau].champs)) {
    if (!(k in v)) continue;
    if (c.liste) out[k] = [...new Set((Array.isArray(v[k]) ? v[k] : String(v[k] ?? "").split(/[\s,]+/)).map((t) => String(t).replace(/^#+/, "").replace(/\s+/g, "").trim()).filter(Boolean))].slice(0, 30);
    else if (c.options) { if (Object.hasOwn(c.options, v[k])) out[k] = v[k]; }
    else out[k] = String(v[k] ?? "").replace(/\r\n/g, "\n").slice(0, c.max);
  }
  return out;
}

export const textePret = (reseau, c) => (reseau === "linkedin" ? [c.texte.trim(), c.hashtags.map((t) => `#${t}`).join(" ")].filter(Boolean).join("\n\n") : newsletterTexte(c));

// ---------- Diapos adaptées ----------
// { projet (à rendre), changements: [{ diapo, avant, apres }], retirees: [n], restes: [{ diapo, mot }] }

export function visuels(p, reseau) {
  const changements = [], retirees = [], restes = [];
  const stickers = (d) => d.modele === "sondage" && d.champs?.affichage !== "boutons";
  let diapos = structuredClone(p.diapos ?? []).map((d, i) => ({ ...d, n: i + 1 }));
  if (reseau === "newsletter") diapos = diapos.slice(0, 1);
  else if (diapos.some((d) => !stickers(d))) diapos = diapos.filter((d) => !stickers(d) || (retirees.push(d.n), false));
  for (const d of diapos)
    for (const c of MODELES[d.modele]?.champs ?? []) {
      const v = d.champs[c.id];
      if (!["texte", "zone"].includes(c.type) || typeof v !== "string") continue;
      const apres = adapterFormules(v, reseau);
      if (apres !== v) changements.push({ diapo: d.n, avant: plat(v), apres: plat(apres) });
      d.champs[c.id] = apres;
      const reste = apres.match(RESTES)?.[1];
      if (reste) restes.push({ diapo: d.n, mot: reste });
    }
  const format = reseau === "newsletter" ? "carre" : p.format === "story" ? "portrait" : p.format ?? "portrait";
  return { projet: { ...p, format, diapos, pied: reseau === "newsletter" ? "site" : p.pied }, changements, retirees, restes };
}

// ---------- Vérifications ----------

export function verifierAdaptation(reseau, c, p) {
  const out = [];
  const add = (niveau, texte) => out.push({ niveau, texte });
  const tout = reseau === "linkedin" ? `${c.titre}\n${c.texte}` : `${c.objet}\n${c.preheader}\n${c.corps}\n${c.bouton}`;
  if (reseau === "linkedin") {
    const total = textePret(reseau, c).length;
    if (!c.texte.trim()) add("erreur", "Le texte du post est vide.");
    if (total > 3000) add("erreur", `Texte trop long : ${total} caractères sur 3 000, hashtags compris.`);
    const a = accroche(c.texte);
    if (a.length > 210) add("conseil", `L'accroche (premier paragraphe) fait ${a.length} caractères : environ 210 s'affichent avant « plus ».`);
    if (c.texte.trim() && c.texte.length < 300) add("conseil", "Texte court pour LinkedIn : ajoutez le contexte ou ce que vous en avez retenu, pour un public professionnel.");
    if (!c.titre.trim()) add("attention", "Titre du document vide : LinkedIn le demande pour publier le PDF.");
    else if (c.titre.length > 58) add("conseil", `Titre du document long (${c.titre.length} caractères) : restez sous 58.`);
    if (c.hashtags.length > 5) add("conseil", `${c.hashtags.length} hashtags : 3 à 5 suffisent sur LinkedIn.`);
    if (/\*\*|^#{1,3}\s/m.test(c.texte)) add("attention", "LinkedIn n'affiche ni gras ni titres : retirez les ** et les ##.");
    if ((c.texte.match(EMOJI) ?? []).length > 3) add("conseil", "Beaucoup d'émojis : deux ou trois au plus, pour un ton professionnel.");
  } else {
    if (!c.objet.trim()) add("erreur", "L'objet est vide.");
    else if (c.objet.length > 50) add("conseil", `Objet long (${c.objet.length} caractères) : un téléphone en affiche environ 50.`);
    if (!c.preheader.trim()) add("attention", "Pré-en-tête vide : la messagerie affichera le début du corps.");
    else if (c.preheader.length > 100) add("conseil", `Pré-en-tête long (${c.preheader.length} caractères) : restez sous 100.`);
    if (!c.corps.trim()) add("erreur", "Le corps est vide.");
    const mots = (c.corps.match(/[\p{L}\p{N}]+/gu) ?? []).length;
    if (mots > 450) add("conseil", `${mots} mots : une newsletter se lit mieux sous 450, gardez le détail pour le site.`);
    if (c.bouton.trim() && !lienSur(c.lien)) add("erreur", "L'adresse du bouton doit commencer par https://.");
    if (/\p{Lu}{5,}/u.test(c.objet) || /!/.test(c.objet)) add("attention", "Objet en capitales ou avec un point d'exclamation : souvent pris pour de la publicité.");
    if (c.visuel === "couverture" && !p.diapos?.[0]?.alt) add("conseil", "La couverture n'a pas de texte alternatif : beaucoup de messageries bloquent les images.");
  }
  const reste = tout.match(RESTES)?.[1];
  if (reste) add("attention", `« ${reste} » parle d'Instagram : reformulez pour ce réseau.`);
  if (/!{2,}/.test(tout)) add("attention", "Ponctuation appuyée (« !! ») : le ton HydroGrow reste calme.");
  if (MOTS_ALARME.test(tout)) add("attention", `Mot à éviter (« ${tout.match(MOTS_ALARME)[0]} ») : expert, calme, rassurant.`);
  const lex = corriger(tout).corrections;
  if (lex.length) out.push({ niveau: "conseil", texte: `Lexique technique : ${resumerCorrections(lex)}.`, lexique: true });
  const ortho = fautes(tout.replace(/\*\*/g, "").replace(/^(?:[-•]|\d+\.|>|##)\s/gm, ""));
  if (ortho.length) add("conseil", `Orthographe ou typographie : ${ortho.slice(0, 3).join(" ; ")}.`);
  const v = visuels(p, reseau);
  for (const r of reseau === "newsletter" && c.visuel !== "couverture" ? [] : v.restes) add("attention", `Diapo ${r.diapo} : « ${r.mot} » parle d'Instagram. Modifiez-la dans le post ou dans une déclinaison.`);
  return out;
}
export function corrigerAdaptation(reseau, c) {
  const out = {};
  for (const [k, v] of Object.entries(c)) if (typeof v === "string" && k !== "lien" && k !== "visuel") out[k] = corriger(v).texte;
  return nettoyerContenu(reseau, { ...c, ...out });
}

// ---------- Newsletter : texte et HTML ----------

const echapper = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const lienSur = (u) => /^(https?:\/\/|mailto:)[^\s"<>]+$/i.test(String(u ?? "").trim());

// Le corps en blocs : { type: titre | puces | etapes | citation | texte, lignes }
function blocsCorps(corps) {
  const out = [];
  let dernier = null;
  for (const brute of String(corps ?? "").split("\n")) {
    const l = brute.trim();
    if (!l) { dernier = null; continue; }
    const [type, texte] = /^#{1,3}\s+/.test(l) ? ["titre", l.replace(/^#+\s+/, "")] : /^[-•]\s+/.test(l) ? ["puces", l.slice(1).trim()] : /^\d+[.)]\s+/.test(l) ? ["etapes", l.replace(/^\d+[.)]\s+/, "")] : /^>\s*/.test(l) ? ["citation", l.replace(/^>\s*/, "")] : ["texte", l];
    if (dernier?.type === type && type !== "titre") dernier.lignes.push(texte);
    else out.push((dernier = { type, lignes: [texte] }));
  }
  return out;
}
const VERT = "#0f7a54"; // vert lisible sur fond clair (5,3:1), dans la teinte du vert pousse
const enLigne = (s) =>
  typo(echapper(s))
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (m, t, u) => (lienSur(u.replace(/&amp;/g, "&")) ? `<a href="${u}" style="color:${VERT};text-decoration:underline">${t}</a>` : t))
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/(^|\s)(hydrogrow\.fr)(?=$|[\s.,;:!?)])/g, `$1<a href="${SITE}" style="color:${VERT};text-decoration:underline">$2</a>`);

export function newsletterTexte(c) {
  const propre = (s) => s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, "$1 ($2)").replace(/\*\*/g, "");
  const corps = blocsCorps(c.corps).map((b) => b.lignes.map((l, i) => ({ titre: `${propre(l)}
${"-".repeat(propre(l).length)}`, puces: `- ${propre(l)}`, etapes: `${i + 1}. ${propre(l)}`, citation: `« ${propre(l).replace(/^«\s*|\s*»$/g, "")} »` })[b.type] ?? propre(l)).join("\n")).join("\n\n");
  return [corps, c.bouton.trim() && lienSur(c.lien) ? `${c.bouton.trim().replace(/\s*:?\s*hydrogrow\.fr$/i, "") || "Le site"} : ${c.lien.trim()}` : "", `HydroGrow · ${SITE}`].filter(Boolean).join("\n\n");
}

// HTML pour messageries : tableaux et styles en ligne, 600 px, lisible sans les images.
export function newsletterHtml(c, { image = "", alt = "" } = {}) {
  const police = "font-family:Inter,Segoe UI,Helvetica,Arial,sans-serif";
  const p = `margin:0 0 18px;${police};font-size:16px;line-height:1.6;color:#08172b`;
  const liste = (tag, b) => `<${tag} style="margin:0 0 18px;padding:0 0 0 22px;${police};font-size:16px;line-height:1.6;color:#08172b">${b.lignes.map((l) => `<li style="margin:0 0 8px">${enLigne(l)}</li>`).join("")}</${tag}>`;
  const corps = blocsCorps(c.corps).map((b) => {
    if (b.type === "titre") return `<h2 style="margin:30px 0 10px;${police};font-size:21px;line-height:1.3;font-weight:600;color:#12305a">${enLigne(b.lignes[0])}</h2>`;
    if (b.type === "puces") return liste("ul", b);
    if (b.type === "etapes") return liste("ol", b);
    if (b.type === "citation") return `<blockquote style="margin:0 0 18px;padding:4px 0 4px 18px;border-left:4px solid #5be3a8;${police};font-size:18px;line-height:1.5;color:#12305a">${b.lignes.map(enLigne).join("<br>")}</blockquote>`;
    return `<p style="${p}">${b.lignes.map(enLigne).join("<br>")}</p>`;
  }).join("\n");
  const table = 'role="presentation" cellpadding="0" cellspacing="0" border="0"';
  return `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light">
<title>${echapper(typo(c.objet))}</title>
</head>
<body style="margin:0;padding:0;background:#eaf3ee">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${echapper(typo(c.preheader))}${"&#847;&zwnj;&nbsp;".repeat(40)}</div>
<table ${table} width="100%" style="background:#eaf3ee"><tr><td align="center" style="padding:24px 12px">
<table ${table} width="600" style="width:100%;max-width:600px;background:#ffffff;border-radius:20px;overflow:hidden">
<tr><td style="background:#08172b;padding:22px 32px;${police};font-size:22px;font-weight:600;color:#eaf3ee">hydro<span style="color:#5be3a8">grow</span></td></tr>
${c.visuel === "couverture" && image ? `<tr><td><img src="${echapper(image)}" width="600" alt="${echapper(alt)}" style="display:block;width:100%;height:auto;border:0;${police};font-size:15px;color:#12305a"></td></tr>\n` : ""}<tr><td style="padding:32px 32px 14px">
${corps}
</td></tr>
${c.bouton.trim() && lienSur(c.lien) ? `<tr><td style="padding:0 32px 36px"><table ${table}><tr><td style="background:#5be3a8;border-radius:99px"><a href="${echapper(c.lien.trim())}" style="display:inline-block;padding:14px 28px;${police};font-size:16px;font-weight:600;color:#08172b;text-decoration:none">${echapper(typo(c.bouton.trim()))}</a></td></tr></table></td></tr>\n` : ""}<tr><td style="background:#12305a;padding:20px 32px;${police};font-size:13px;line-height:1.5;color:#eaf3ee">HydroGrow · <a href="${SITE}" style="color:#5be3a8;text-decoration:none">hydrogrow.fr</a></td></tr>
</table>
</td></tr></table>
</body>
</html>
`;
}
