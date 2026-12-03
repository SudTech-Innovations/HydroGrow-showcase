// Comparateur avant création (CRE-10) : plusieurs ébauches d'un même sujet, rangées à part
// (bibliotheque/comparaisons.json). Seules les ébauches retenues deviennent des projets.
// Sans DOM : partagé par le studio, le serveur et le serveur MCP.
import { FORMATS, MODELES, valeursParDefaut } from "./modeles.js";
import { fondCouverture } from "./gestion.js";

export const NOMBRE_MAX = 8; // propositions par comparaison
export const DIAPOS_MAX = 20;

const refus = (m) => Object.assign(new Error(m), { code: 400 });
const s = (v, max) => String(v ?? "").trim().slice(0, max);

export function nettoyerDemande({ sujet, consigne, format, nombre } = {}) {
  const propre = s(sujet, 200).replace(/\s+/g, " ");
  if (!propre) throw refus("Écrivez le sujet du post.");
  return { sujet: propre, consigne: s(consigne, 600), format: FORMATS[format] ? format : "portrait", nombre: Math.max(2, Math.min(NOMBRE_MAX, Math.round(Number(nombre)) || 4)) };
}

// ---------- Directions visuelles ----------
// Des points de départ bien différents. L'IA s'en inspire ou en invente d'autres ; sans IA, le
// studio en fait des ébauches dont les textes restent à écrire.

const PHOTOS = ["/images/blog/hydroponie-donnees.webp", "/images/blog/hydroponie-balcon.webp", "/images/blog/hydroponie-ph.webp"];
const fiche = (n, fond = "nuit") => ({ modele: "fiche", champs: { fond, sur: `Point ${n}`, icone: ["idee", "goutte", "courbe"][n - 1] ?? "idee", titre: "À compléter", texte: "L'idée à retenir, en une phrase.", cartes: "" } });
const fin = (fond = "nuit") => ({ modele: "fin", champs: { fond, titre: "À *retenir*", texte: "Enregistrez ce post pour plus tard.", pastille: "hydrogrow.fr" } });
const etapes = (fond, titre = "En *trois* temps") => ({ modele: "etapes", champs: { fond, sur: "", titre, etapes: "Première étape | À compléter.\nDeuxième étape | À compléter.\nTroisième étape | À compléter." } });

export const DIRECTIONS = [
  { id: "photo", nom: "Photo plein cadre", pour: "Un sujet concret : une plante, un geste, un lieu.", diapos: (t) => [{ modele: "couverture-photo", champs: { image: PHOTOS[0], sur: "", titre: t, texte: "", pastille: "", voile: "normal" } }, fiche(1), fiche(2), fin()] },
  { id: "signal", nom: "Titre fort sur fond marine", pour: "Une annonce, une idée simple, un message de marque.", diapos: (t) => [{ modele: "couverture", champs: { fond: "nuit", cercles: "haut-droite", alignement: "gauche", logoHaut: true, sur: "", titre: t, texte: "", pastille: "" } }, etapes("profond"), fin()] },
  { id: "question", nom: "Question d'abonné", pour: "Une question qui revient souvent, ou qu'on n'ose pas poser.", diapos: (t) => [{ modele: "question", champs: { fond: "profond", sur: "Vos questions", question: t, qui: "", reponse: "La réponse courte, à compléter." } }, fiche(1, "profond"), fin("profond")] },
  { id: "clair", nom: "Fond clair, pas à pas", pour: "Un tutoriel, une routine, une méthode.", diapos: (t) => [{ modele: "couverture", champs: { fond: "brume", cercles: "bas-droite", alignement: "gauche", logoHaut: true, sur: "Pas à pas", titre: t, texte: "", pastille: "" } }, etapes("brume"), fin("brume")] },
  { id: "mythe", nom: "Idée reçue", pour: "Corriger une croyance, avec une source.", diapos: (t) => [{ modele: "mythe", champs: { fond: "nuit", sur: "Idée reçue", labelMythe: "On entend", mythe: t, labelRealite: "En réalité", realite: "Ce qu'il en est, à compléter.", texte: "", source: "" } }, fiche(1), fin()] },
  { id: "comparaison", nom: "Face à face", pour: "Deux méthodes, deux choix, avant et après.", diapos: (t) => [{ modele: "couverture", champs: { fond: "bleu", cercles: "centre", alignement: "centre", logoHaut: false, sur: "Le comparatif", titre: t, texte: "", pastille: "" } }, { modele: "duo", champs: { fond: "nuit", sur: "", titre: "Lequel *choisir* ?", gauche: "Le premier", pointsGauche: "À compléter\nÀ compléter", droite: "Le second", pointsDroite: "À compléter\nÀ compléter" } }, fin("bleu")] },
  { id: "checklist", nom: "Check-list à garder", pour: "Des vérifications, des préparatifs : le post qu'on enregistre.", diapos: (t) => [{ modele: "checklist", champs: { fond: "profond", sur: "À garder", titre: t, points: "x Premier point\nDeuxième point\nTroisième point\nQuatrième point", texte: "" } }, fiche(1, "profond"), fin("profond")] },
  { id: "photo-annotee", nom: "Photo expliquée", pour: "Montrer un montage, une racine, un détail technique.", diapos: (t) => [{ modele: "photo-annotee", champs: { fond: "brume", sur: "Vu de près", titre: t, image: PHOTOS[2], texte: "", reperes: [], photoRatio: "" } }, fiche(1, "brume"), fin("brume")] },
];

// Ébauche du studio, sans IA. n = combien ont déjà été faites (pour ne pas refaire les mêmes)
export function ebauche(direction, { sujet, format }) {
  let diapos = direction.diapos(sujet);
  // En story, chaque diapo est publiée seule : on garde l'essentiel, centré
  if (format === "story") {
    diapos = [diapos[0], diapos.at(-1)];
    for (const d of diapos) if (d.modele === "couverture") Object.assign(d.champs, { alignement: "centre", cercles: "centre" });
  }
  return { nom: direction.nom, angle: direction.pour, direction: direction.id, diapos };
}

// Vérifie une proposition reçue (diapos déjà mises en forme). Lève une erreur claire pour l'IA.
export function nettoyerProposition(p = {}, diapos, { format = "portrait" } = {}) {
  if (!diapos.length) throw refus("Une proposition a besoin d'au moins une diapo (« diapos » ou « plan »).");
  if (diapos.length > DIAPOS_MAX) throw refus(`${DIAPOS_MAX} diapos au plus par proposition.`);
  const nom = s(p.nom, 60) || MODELES[diapos[0].modele].nom;
  return {
    nom,
    angle: s(p.angle, 240),
    titre: s(p.titre, 90),
    ...(p.direction ? { direction: s(p.direction, 30) } : {}),
    pied: ["pagination", "site", "logo", "aucun"].includes(p.pied) ? p.pied : format === "story" ? "logo" : diapos.length > 1 ? "pagination" : "site",
    decor: s(p.decor, 20),
    diapos,
    ...(p.legende ? { legende: { texte: s(p.legende.texte, 2200), hashtags: (p.legende.hashtags ?? []).map((t) => s(t, 60).replace(/^#/, "")).filter(Boolean).slice(0, 30) } } : {}),
  };
}

// Deux ébauches qui ouvrent sur le même modèle et le même fond se ressemblent trop pour être comparées
const signature = (p) => {
  const d = p.diapos[0];
  return `${d.modele}|${fondCouverture(d)}|${d.champs?.image ?? valeursParDefaut(d.modele).image ?? ""}`;
};
export const semblables = (p, autres) => autres.filter((x) => x.id !== p.id && signature(x) === signature(p)).map((x) => x.nom);

// Projet affichable (vignette, rendu) à partir d'une proposition
export const projetDe = (c, p) => ({ titre: p.titre || c.sujet, format: c.format, pied: p.pied, decor: p.decor, diapos: p.diapos, legende: p.legende });

export const CONSIGNE_FINITION = "Ébauche retenue dans le comparateur : mettez-la au propre (textes complets et justes, mise en page, légende, textes alternatifs), puis vérifiez-la avec apercu et verifier_projet.";
