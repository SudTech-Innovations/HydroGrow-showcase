// Prompts d'image pour décorer un post (CRE-07). Sans DOM : utilisé par le studio, le serveur et,
// à travers lui, l'outil MCP images_ia. Les prompts visent Gemini : des phrases en français, avec
// ce qu'il faut éviter écrit dans le texte.
import { FORMATS, MODELES, POSITIONS_DECOR, valeursParDefaut } from "./modeles.js";

// « photo » remplit la photo du modèle ; les autres posent l'image derrière le texte de la diapo
export const POSITIONS = { photo: "Photo de la diapo", ...POSITIONS_DECOR };

export const STYLES = {
  photo: ["Photo", "photographie réaliste, plan serré, faible profondeur de champ, sans effet de banque d'images"],
  illustration: ["Illustration", "illustration vectorielle simple, formes rondes et traits arrondis d'épaisseur régulière"],
  aplat: ["Aplat", "aplats de couleur nets, deux ou trois formes géométriques simples, sans dégradé ni texture"],
  "3d": ["3D", "rendu 3D doux, matières mates, volumes arrondis, ombres légères"],
};

export const AMBIANCES = {
  matin: ["Lumière du matin", "lumière naturelle et douce du matin, ambiance fraîche et calme"],
  interieur: ["Intérieur chaleureux", "intérieur habité, lumière naturelle d'une fenêtre, ambiance chaleureuse"],
  nuit: ["Nuit calme", "pénombre bleutée, une seule source de lumière douce, ambiance calme"],
  studio: ["Studio épuré", "éclairage de studio diffus, décor épuré, sans accessoire inutile"],
  printemps: ["Printemps", "lumière claire et fraîche de printemps, jeunes feuilles vert tendre, ambiance de renouveau"],
  ete: ["Été", "lumière dorée et franche d'un matin d'été, feuillage dense, ambiance généreuse et calme"],
  automne: ["Automne", "lumière basse et douce d'automne, ombres longues, ambiance posée de fin de récolte"],
  hiver: ["Hiver", "lumière froide d'hiver adoucie par un éclairage chaud, ambiance de fin d'année discrète"],
};

export const COULEURS = {
  nuit: ["Nuit marine", "#08172B"],
  profond: ["Bleu profond", "#12305A"],
  vif: ["Bleu vif", "#1F6FEB"],
  vert: ["Vert pousse", "#5BE3A8"],
  brume: ["Brume", "#EAF3EE"],
};

export const EVITER = {
  texte: ["Texte", "aucun texte, aucune lettre, aucun chiffre"],
  logo: ["Logo", "aucun logo ni marque, aucun filigrane"],
  personnes: ["Personnes", "aucune personne, aucun visage, aucune main"],
  ecrans: ["Écrans", "aucun écran, aucune interface"],
};

export const CHOIX_VIDES = { sujet: "", position: "", style: "", ambiance: "", couleurs: [], eviter: ["texte", "logo"], format: "" };

// Formats proposés à Gemini, du plus haut au plus large
export const RATIOS = { "9:16": 9 / 16, "3:4": 3 / 4, "4:5": 4 / 5, "1:1": 1, "4:3": 4 / 3, "16:9": 16 / 9 };
const RATIO_POST = { portrait: "4:5", carre: "1:1", story: "9:16" };

const COULEUR_FOND = { nuit: "nuit", profond: "profond", bleu: "vif", brume: "brume" };
const propre = (s) => String(s ?? "").replace(/\*/g, "").replace(/\s+/g, " ").trim();
const valeurs = (d) => ({ ...valeursParDefaut(d.modele in MODELES ? d.modele : "couverture"), ...d.champs });

// Garde seulement des choix connus (ils peuvent venir d'une IA ou de l'API)
export function nettoyerChoix(c = {}) {
  const un = (v, o) => (Object.hasOwn(o, v ?? "") ? v : "");
  const plusieurs = (l, o) => (Array.isArray(l) ? [...new Set(l)].filter((v) => Object.hasOwn(o, v)) : []);
  return {
    sujet: String(c?.sujet ?? "").trim().slice(0, 300),
    position: un(c?.position, POSITIONS),
    style: un(c?.style, STYLES),
    ambiance: un(c?.ambiance, AMBIANCES),
    couleurs: plusieurs(c?.couleurs, COULEURS),
    eviter: plusieurs(c?.eviter ?? CHOIX_VIDES.eviter, EVITER),
    format: un(c?.format, RATIOS),
  };
}

// Champ photo obligatoire du modèle, celui que « Photo de la diapo » remplit
export function champPhoto(d) {
  if (d?.modele === "fetes" && valeurs(d).visuel !== "photo") return null;
  return MODELES[d?.modele]?.champs.find((c) => c.type === "image" && !c.decor && !c.facultatif) ?? null;
}
export const positionsPossibles = (d) => Object.keys(POSITIONS).filter((p) => p !== "photo" || champPhoto(d));

// Les diapos dont le texte est calé en bas laissent le haut libre ; les autres sont plus remplies
const TEXTE_EN_BAS = new Set(["couverture", "chiffre", "citation", "fin"]);
export const positionConseillee = (d) => (champPhoto(d) ? "photo" : TEXTE_EN_BAS.has(d?.modele) ? "haut" : "fond");

export function ratioConseille(p, position) {
  if (position === "fond" || position === "photo") return RATIO_POST[p.format ?? "portrait"];
  return position === "haut" || position === "bas" ? "16:9" : "1:1";
}

// Réglages de la diapo quand on y pose une image à cette position
export function champsDecor(d, url, position) {
  if (position === "photo") {
    const c = champPhoto(d);
    if (!c) throw new Error("Cette diapo n'a pas de photo : choisissez une autre position.");
    return { [c.id]: url };
  }
  if (!POSITIONS_DECOR[position]) throw new Error(`Position « ${position} » inconnue.`);
  const coin = position.includes("-");
  return { decorImage: url, decorPosition: position, decorTaille: coin ? 45 : 40, decorOpacite: position === "fond" ? 35 : 100, decorFusion: position === "fond" ? "net" : coin ? "detoure" : "fondu" };
}

const contenuDiapo = (d) => {
  const v = valeurs(d);
  return Object.fromEntries((MODELES[d.modele]?.champs ?? []).filter((c) => ["texte", "zone"].includes(c.type) && propre(v[c.id])).map((c) => [c.id, propre(v[c.id])]));
};
const titreDiapo = (d) => {
  const c = contenuDiapo(d);
  return c.titre ?? c.citation ?? c.nom ?? c.legende ?? Object.values(c)[0] ?? "";
};

// Ce que la mise en page impose à l'image, quelle que soit son idée
export function contraintes(p, d, choix = {}) {
  const c = nettoyerChoix(choix);
  const position = c.position || positionConseillee(d);
  const fond = valeurs(d).fond ?? "nuit";
  const clair = fond === "brume";
  const [nomFond, hexFond] = COULEURS[COULEUR_FOND[fond] ?? "nuit"];
  const uni = clair ? "blanc pur (#FFFFFF)" : "noir pur (#000000)";
  const out = [];
  if (position === "photo") out.push("image plein cadre, un seul sujet net", d.modele === "couverture-photo" || d.modele === "fetes-couverture" ? "sujet dans la moitié haute, moitié basse simple et sombre : le titre s'y pose" : "sujet centré, avec de la marge autour pour le recadrage");
  else if (position === "fond") out.push(`image de fond plein cadre, peu contrastée, dans les tons ${clair ? "clairs" : "sombres"} de la diapo : ${nomFond.toLowerCase()} (${hexFond})`, "détails discrets placés vers les bords, centre calme : du texte sera posé par-dessus");
  else if (position === "haut" || position === "bas") out.push(`bandeau horizontal pour le ${position} du visuel, sujet centré dans la largeur`, `arrière-plan uni de couleur ${nomFond.toLowerCase()} (${hexFond}) qui se prolonge jusqu'au bord ${position === "haut" ? "inférieur" : "supérieur"}, sans cadre ni bordure`);
  else out.push(`un seul élément isolé, entier, pour décorer le coin ${POSITIONS[position].toLowerCase().replace(/^coin /, "")} du visuel`, `fond entièrement ${uni} et uniforme, sans ombre portée au sol : il sera effacé`);
  return { position, ratio: c.format || ratioConseille(p, position), consignes: out };
}

// Prompt composé sans IA, à partir du post, des choix et de la charte
export function promptBase(p, d, choix = {}) {
  const c = nettoyerChoix(choix);
  const { position, ratio, consignes } = contraintes(p, d, c);
  const coin = position.includes("-");
  const style = STYLES[c.style || (position === "photo" ? "photo" : coin ? "3d" : "illustration")][1];
  const ambiance = AMBIANCES[c.ambiance || (p.decor && Object.hasOwn(AMBIANCES, p.decor) ? p.decor : coin ? "studio" : "matin")][1];
  const couleurs = (c.couleurs.length ? c.couleurs : ["nuit", "profond", "brume"]).map((k) => `${COULEURS[k][0].toLowerCase()} (${COULEURS[k][1]})`);
  const post = propre(p.titre), titre = titreDiapo(d);
  const sujet = c.sujet || `une scène simple et concrète de culture hydroponique d'intérieur (plantes, racines, eau, semis) qui évoque « ${titre || post} »${titre && post && titre !== post ? `, dans une publication sur « ${post} »` : ""}`;
  const maj = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  return [
    `Crée une image au format ${ratio}, en haute définition.`,
    `Sujet : ${sujet.replace(/[.\s]+$/, "")}.`,
    `Style : ${style}.`,
    `Lumière et ambiance : ${ambiance}.`,
    `Couleurs : ${couleurs.join(", ")}${c.couleurs.length ? " en priorité" : ", avec une petite touche de vert pousse (#5BE3A8)"}. Pas d'autres couleurs vives.`,
    `Composition : ${consignes.join(" ; ")}.`,
    ...(c.eviter.length ? [`${maj(c.eviter.map((k) => EVITER[k][1]).join(", "))}.`] : []),
  ].join("\n");
}

// Texte à coller dans Claude Code : les choix faits, ceux laissés à l'IA, et où ranger la réponse
export function texteDemande(p, d, choix = {}) {
  const c = nettoyerChoix(choix);
  const n = p.diapos.findIndex((x) => x.id === d.id) + 1;
  const libre = "à toi de choisir";
  return [
    `Rédige un prompt d'image pour Gemini, pour la diapo ${n} du projet « ${p.slug} » du Studio Instagram HydroGrow (id de la diapo : ${d.id}).`,
    "",
    `- Sujet : ${c.sujet || `${libre}, d'après le post`}`,
    `- Position dans la diapo : ${c.position ? POSITIONS[c.position] : libre}`,
    `- Style : ${c.style ? STYLES[c.style][0] : libre}`,
    `- Ambiance et lumière : ${c.ambiance ? AMBIANCES[c.ambiance][0] : libre}`,
    `- Couleurs à privilégier : ${c.couleurs.length ? c.couleurs.map((k) => `${COULEURS[k][0]} ${COULEURS[k][1]}`).join(", ") : `${libre}, dans la charte`}`,
    `- À éviter : ${c.eviter.length ? c.eviter.map((k) => EVITER[k][0].toLowerCase()).join(", ") : "rien de particulier"}`,
    `- Format : ${c.format || `${libre}, selon la position`}`,
    "",
    `Lis le post et les contraintes avec l'outil images_ia (action contexte), puis enregistre le prompt avec images_ia (action proposer) : il s'affichera dans l'onglet « Images IA ». Sans les outils MCP : node instagram/studio/assistant.mjs prompt-image ${p.slug} ${d.id}`,
  ].join("\n");
}

// Tout ce qu'une IA doit savoir pour rédiger le prompt d'une diapo
export function contextePrompt(p, d, choix) {
  const demande = [...(p.demandes ?? [])].reverse().find((x) => x.type === "image" && x.diapo === d.id);
  const c = nettoyerChoix(choix ?? demande?.choix);
  const k = contraintes(p, d, c);
  return {
    projet: p.slug, titre: p.titre, format: p.format ?? "portrait", decorDeSaison: p.decor ?? "",
    diapo: { n: p.diapos.indexOf(d) + 1, id: d.id, modele: d.modele, fond: valeurs(d).fond ?? null, contenu: contenuDiapo(d) },
    legende: p.legende?.texte ?? "",
    autresDiapos: p.diapos.filter((x) => x !== d).map(titreDiapo).filter(Boolean),
    ...(demande ? { demande: { id: demande.id, mode: demande.mode ?? "auto", consigne: demande.consigne ?? "" } } : {}),
    choix: { ...c, position: c.position || `libre (conseillée : ${k.position})`, style: c.style ? STYLES[c.style][0] : "libre", ambiance: c.ambiance ? AMBIANCES[c.ambiance][0] : "libre", couleurs: c.couleurs.map((x) => COULEURS[x].join(" ")), eviter: c.eviter.map((x) => EVITER[x][1]), format: k.ratio },
    positionsPossibles: Object.fromEntries(positionsPossibles(d).map((x) => [x, { ...contraintes(p, d, { ...c, position: x }), position: POSITIONS[x] }])),
    charte: { couleurs: Object.fromEntries(Object.values(COULEURS)), regles: ["Vert pousse rare : une petite touche au plus.", "Photos : plans serrés, lumière naturelle, peu de personnes, rien qui fasse banque d'images.", "Ton calme : ni effet spectaculaire, ni scène alarmante.", "Aucun texte ni logo dans l'image : le studio les ajoute."] },
    promptDeBase: promptBase(p, d, c),
    promptsDejaProposes: (p.prompts ?? []).filter((x) => x.diapo === d.id).map(({ id, texte, position }) => ({ id, position, texte })),
    consigne: "Rédigez en français, pour Gemini, un prompt autonome de 60 à 150 mots, en phrases. Choisissez une scène précise et concrète liée au contenu de la diapo, respectez les choix de la personne et reprenez les contraintes de la position retenue (format, zone calme, fond uni), les couleurs avec leur code et ce qu'il faut éviter. Ne citez pas le nom HydroGrow : le générateur l'écrirait dans l'image.",
  };
}
