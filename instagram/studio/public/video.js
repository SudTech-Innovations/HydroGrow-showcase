// Vidéo et Reels (PUB-04), sans DOM (studio, serveur, MCP) : quelles vidéos tirer d'un projet, et
// combien de temps dure chaque diapo. Les mouvements sont dans animation.js, le rendu dans video.mjs.
import { analyserLecture, texteAffiche } from "./analyse.js";
import { decliner } from "./gestion.js";
import { FORMATS } from "./modeles.js";

export const TYPES_VIDEO = {
  reel: { nom: "Un Reel", aide: "Une seule vidéo verticale (9:16) qui enchaîne les diapos. Convient aussi à une story ou à TikTok." },
  diapos: { nom: "Des diapos animées", aide: "Une vidéo par diapo, au format du post, à placer dans un carrousel." },
};
// transition : passage d'une diapo à l'autre ; fixe : temps ajouté à la lecture ; min : durée la plus courte (secondes)
export const STYLES_VIDEO = {
  calme: { nom: "Calme", aide: "Les textes apparaissent en douceur, les diapos se fondent l'une dans l'autre.", transition: 0.6, fixe: 1.6, lecture: 0.9, min: 3.5 },
  rythme: { nom: "Rythmé", aide: "Titres mot à mot, entrées plus marquées, les diapos glissent.", transition: 0.45, fixe: 1.1, lecture: 0.75, min: 2.5 },
};
export const IMAGES_SECONDE = 30;
export const DUREE_DIAPO = { min: 1, max: 30 };
const AUTO_MAX = 12;
// Limites d'Instagram, en secondes
const REEL_MIN = 3, STORY_MAX = 60, REEL_MAX = 180;

// Le post vu en vertical, sans flèche ni numéro de page ; les diapos gardent leur identifiant
export function projetVideo(p, type = "reel") {
  if (type !== "reel") return p;
  const r = decliner(p, { format: "story" });
  r.diapos.forEach((d, i) => {
    d.id = p.diapos[i].id;
    if (d.modele === "sondage") d.champs.affichage = "boutons"; // pas de sticker dans un Reel
  });
  return { ...p, format: "story", pied: p.pied === "aucun" ? "aucun" : "site", diapos: r.diapos };
}

const refuser = (t) => { throw Object.assign(new Error(t), { code: 400 }); };
const arrondi = (n) => Math.round(n * 10) / 10;

// options : { type, style, durees: { numéro: secondes }, diapos: [numéros] }
export function planVideo(p, { type = "reel", style = "calme", durees = {}, diapos } = {}) {
  if (!TYPES_VIDEO[type]) refuser(`Type « ${type} » inconnu (${Object.keys(TYPES_VIDEO).join(", ")}).`);
  if (!STYLES_VIDEO[style]) refuser(`Style « ${style} » inconnu (${Object.keys(STYLES_VIDEO).join(", ")}).`);
  if (!p.diapos?.length) refuser("Le projet n'a aucune diapo.");
  const total = p.diapos.length;
  const choix = [...new Set((diapos?.length ? diapos : p.diapos.map((_, i) => i + 1)).map(Number))].sort((a, b) => a - b);
  for (const n of choix) if (!(Number.isInteger(n) && n >= 1 && n <= total)) refuser(`Diapo ${n} introuvable (le projet en a ${total}).`);
  for (const [n, s] of Object.entries(durees ?? {})) if (!(Number(s) >= DUREE_DIAPO.min && Number(s) <= DUREE_DIAPO.max)) refuser(`Durée de la diapo ${n} : de ${DUREE_DIAPO.min} à ${DUREE_DIAPO.max} secondes.`);

  const s = STYLES_VIDEO[style], lecture = analyserLecture(p).diapos;
  const mini = type === "diapos" ? Math.max(REEL_MIN, s.min) : s.min;
  const prevues = choix.map((n) => {
    const auto = Math.round(Math.max(mini, Math.min(AUTO_MAX, lecture[n - 1].secondes * s.lecture + s.fixe)) * 2) / 2;
    const voulue = durees?.[n] == null ? null : arrondi(Number(durees[n]));
    return { n, id: p.diapos[n - 1].id, modele: p.diapos[n - 1].modele, auto, duree: voulue ?? auto, lecture: lecture[n - 1].secondes };
  });
  let t = 0;
  const videos = type === "reel"
    ? [{ nom: "reel", segments: prevues.map((x) => ({ ...x, debut: (t = arrondi(t)), fin: (t = arrondi(t + x.duree)) })) }]
    : prevues.map((x) => ({ nom: `video-${x.n}`, segments: [{ ...x, debut: 0, fin: x.duree }] }));
  for (const v of videos) v.duree = v.segments.at(-1).fin;

  const f = FORMATS[type === "reel" ? "story" : p.format ?? "portrait"];
  const avertissements = [];
  const duree = arrondi(videos.reduce((a, v) => a + v.duree, 0));
  if (type === "reel") {
    if (duree > REEL_MAX) avertissements.push(`${Math.round(duree)} secondes : un Reel publié depuis l'application dure ${REEL_MAX / 60} minutes au plus. Retirez des diapos.`);
    else if (duree > STORY_MAX) avertissements.push(`${Math.round(duree)} secondes : en story, Instagram coupe au-delà de ${STORY_MAX} secondes. Un Reel court est aussi plus souvent vu jusqu'au bout.`);
    if (duree < REEL_MIN) avertissements.push(`Un Reel dure au moins ${REEL_MIN} secondes.`);
  } else for (const v of videos) if (v.duree < REEL_MIN) avertissements.push(`Diapo ${v.segments[0].n} : une vidéo de carrousel dure au moins ${REEL_MIN} secondes.`);
  for (const x of prevues) if (x.duree < x.lecture * 0.7) avertissements.push(`Diapo ${x.n} : ${String(x.duree).replace(".", ",")} s pour un texte qui se lit en ${String(x.lecture).replace(".", ",")} s.`);
  if (type === "reel")
    for (const n of choix) if (/\b(gliss|swip|fa(ites|is) défiler)/i.test(texteAffiche(p.diapos[n - 1], p.format))) avertissements.push(`Diapo ${n} : le texte invite à faire glisser, ce qui n'a pas de sens dans un Reel.`);
  return { type, style, l: f.l, h: f.h, ips: IMAGES_SECONDE, transition: s.transition, duree, videos, avertissements };
}
