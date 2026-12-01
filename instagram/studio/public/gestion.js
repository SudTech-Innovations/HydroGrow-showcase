// Gestion des publications, partagée par le studio (navigateur), le serveur et le serveur MCP :
// recherche et tri (GES-04), calendrier et trous (GES-01), sujets proches (LEG-03),
// séries numérotées (CRE-05) et déclinaison d'un post dans un autre format (CRE-04).
import { nouvelId } from "./modeles.js";

// ---------- Texte ----------

export const normaliser = (s) =>
  String(s ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();

const brut = (s) => String(s ?? "").replace(/\*/g, "").replace(/\s+/g, " ").trim();

// Tout le texte d'un projet (pour la recherche)
export function texteProjet(p) {
  const champs = (p.diapos ?? []).flatMap((d) => Object.values(d.champs ?? {}).filter((v) => typeof v === "string" && !v.startsWith("/")));
  return brut([p.titre, ...champs, p.legende?.texte, ...(p.legende?.hashtags ?? []).map((t) => `#${t}`)].join(" \n "));
}

// Le sujet d'un projet : son titre et les titres de ses diapos, sans la légende ni les formules
export function sujetProjet(p) {
  const cles = ["titre", "question", "mythe", "realite", "citation", "chiffre", "nom"];
  return brut([p.titre, ...(p.diapos ?? []).flatMap((d) => cles.map((k) => d.champs?.[k]).filter((v) => typeof v === "string"))].join(" "));
}

// Résumé d'un projet pour les listes (accueil, recherche, MCP)
export function resumeListe(p, slug = p.slug) {
  return {
    slug,
    titre: p.titre,
    date: p.date ?? "",
    statut: p.statut ?? "brouillon",
    format: p.format ?? "portrait",
    decor: p.decor ?? "",
    diapos: p.diapos?.length ?? 0,
    apercu: p.diapos?.[0] ?? null,
    modifie: p.modifie ?? "",
    hashtags: p.legende?.hashtags ?? [],
    serie: p.serie ?? null,
    numero: p.numero ?? null,
    origine: p.origine ?? null,
    demandes: p.demandes?.length ?? 0,
    sujet: sujetProjet(p),
    texte: texteProjet(p),
  };
}

const VIDES = new Set(
  "avec pour dans sans sous chez entre vers plus moins tres bien tout tous toute toutes cette ceux celle comme mais donc alors ainsi elle elles nous vous leur leurs notre votre quoi quand comment pourquoi est sont etre avoir fait faire peut peuvent hydrogrow post jour jours chaque aussi encore deja".split(" "),
);
export function motsCles(s) {
  return new Set(
    normaliser(s)
      .split(/[^a-z0-9]+/)
      .filter((m) => m.length >= 4 && !VIDES.has(m))
      .map((m) => m.replace(/(s|x)$/, "")),
  );
}
export function similarite(a, b) {
  const A = motsCles(a), B = motsCles(b);
  if (!A.size || !B.size) return { score: 0, communs: [] };
  const communs = [...A].filter((m) => B.has(m));
  return { score: communs.length / (A.size + B.size - communs.length), communs };
}

// Projets au sujet proche (hors déclinaisons et épisodes d'une même série)
export function sujetsProches(p, autres, seuil = 0.34) {
  const s = sujetProjet(p);
  return autres
    .filter((a) => a.slug !== p.slug && a.origine !== p.slug && p.origine !== a.slug && !(p.origine && a.origine === p.origine) && !(p.serie && a.serie === p.serie))
    .map((a) => ({ ...a, ...similarite(s, a.sujet ?? a.titre) }))
    .filter((a) => a.score >= seuil && a.communs.length >= 2)
    .sort((x, y) => y.score - x.score);
}

// ---------- Recherche et tri (GES-04) ----------

export const TRIS = {
  date: "Date prévue (récentes d'abord)",
  "date-asc": "Date prévue (prochaines d'abord)",
  modifie: "Dernière modification",
  titre: "Titre (A → Z)",
  statut: "Statut",
};
const ORDRE_STATUT = { idee: 0, brouillon: 1, pret: 2, publie: 3 };

// critères : { q, statut, format, hashtag, serie, depuis, jusqua, sansDate }
export function filtrerProjets(liste, c = {}) {
  const termes = normaliser(c.q ?? "").split(/\s+/).filter(Boolean);
  const tag = normaliser(c.hashtag ?? "").replace(/^#/, "");
  return liste.filter((p) => {
    if (c.statut && c.statut !== "tous" && p.statut !== c.statut) return false;
    if (c.format && c.format !== "tous" && p.format !== c.format) return false;
    if (c.serie && c.serie !== "toutes" && p.serie !== c.serie) return false;
    // Groupes (GES-06) : un nom de dossier, ou sansGroupe pour les projets à la racine
    if (c.groupe && c.groupe !== "tous" && normaliser(p.groupe ?? "") !== normaliser(c.groupe)) return false;
    if (c.sansGroupe && c.sansGroupe !== "false" && p.groupe) return false;
    if (tag && !(p.hashtags ?? []).some((t) => normaliser(t) === tag)) return false;
    if (c.sansDate && p.date) return false;
    if (c.depuis && (!p.date || p.date < c.depuis)) return false;
    if (c.jusqua && (!p.date || p.date > c.jusqua)) return false;
    if (termes.length) {
      const t = normaliser(`${p.titre} ${p.slug} ${p.texte ?? ""} ${(p.hashtags ?? []).map((h) => `#${h}`).join(" ")}`);
      if (!termes.every((m) => t.includes(m))) return false;
    }
    return true;
  });
}

export function trierProjets(liste, tri = "date") {
  const l = [...liste];
  const parSlug = (a, b) => a.slug.localeCompare(b.slug, "fr", { numeric: true });
  if (tri === "date-asc") return l.sort((a, b) => (a.date || "9999").localeCompare(b.date || "9999") || parSlug(a, b));
  if (tri === "modifie") return l.sort((a, b) => (b.modifie || "").localeCompare(a.modifie || "") || parSlug(a, b));
  if (tri === "titre") return l.sort((a, b) => String(a.titre).localeCompare(String(b.titre), "fr", { sensitivity: "base" }));
  if (tri === "statut") return l.sort((a, b) => (ORDRE_STATUT[a.statut] ?? 9) - (ORDRE_STATUT[b.statut] ?? 9) || (a.date || "9999").localeCompare(b.date || "9999"));
  return l.sort((a, b) => (b.date || "9999").localeCompare(a.date || "9999") || parSlug(a, b));
}

// ---------- Calendrier (GES-01) ----------
// Dates au format AAAA-MM-JJ, calculées en UTC pour ne pas dépendre du fuseau.

const versDate = (s) => new Date(`${s}T00:00:00Z`);
export const iso = (d) => d.toISOString().slice(0, 10);
export const ajouterJours = (s, n) => {
  const d = versDate(s);
  d.setUTCDate(d.getUTCDate() + n);
  return iso(d);
};
export const lundi = (s) => ajouterJours(s, -((versDate(s).getUTCDay() + 6) % 7));
export const aujourdhui = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

// Semaines entre debut et fin, avec les posts prévus et celles sous le rythme visé (les trous)
export function planning(liste, { debut, fin, rythme = 2 } = {}) {
  debut ??= lundi(aujourdhui());
  fin ??= ajouterJours(debut, 27);
  const comptes = liste.filter((p) => p.date && p.statut !== "idee");
  const semaines = [];
  for (let s = lundi(debut); s <= fin; s = ajouterJours(s, 7)) {
    const f = ajouterJours(s, 6);
    const projets = comptes.filter((p) => p.date >= s && p.date <= f).sort((a, b) => a.date.localeCompare(b.date));
    semaines.push({ debut: s, fin: f, n: projets.length, projets: projets.map(({ slug, titre, date, statut, format }) => ({ slug, titre, date, statut, format })) });
  }
  // Jours consécutifs sans publication les plus longs
  const dates = [...new Set(comptes.map((p) => p.date).filter((d) => d >= debut && d <= fin))].sort();
  const bornes = [ajouterJours(debut, -1), ...dates, ajouterJours(fin, 1)];
  const silences = [];
  for (let i = 1; i < bornes.length; i++) {
    const n = (versDate(bornes[i]) - versDate(bornes[i - 1])) / 864e5 - 1;
    if (n >= 7) silences.push({ du: ajouterJours(bornes[i - 1], 1), au: ajouterJours(bornes[i], -1), jours: n });
  }
  return { debut, fin, rythme, semaines, trous: semaines.filter((s) => s.n < rythme).map(({ debut, fin, n }) => ({ debut, fin, n, manque: rythme - n })), silences };
}

// ---------- Séries récurrentes (CRE-05) ----------
// Une série = un modèle de projet. « {n} » dans un texte devient le numéro de l'épisode.

export function remplirNumero(v, n) {
  if (typeof v === "string") return v.replace(/\{n\}/g, String(n));
  if (Array.isArray(v)) return v.map((x) => remplirNumero(x, n));
  if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, remplirNumero(x, n)]));
  return v;
}

export function episodeSuivant(serie, liste) {
  const nums = liste.filter((p) => p.serie === serie.id).map((p) => Number(p.numero) || 0);
  return Math.max((Number(serie.depart) || 1) - 1, ...nums) + 1;
}

export function projetEpisode(serie, n) {
  const p = remplirNumero(structuredClone({ titre: serie.titre, legende: serie.legende ?? { texte: "", hashtags: [] }, diapos: serie.diapos ?? [] }), n);
  return {
    titre: p.titre,
    format: serie.format ?? "portrait",
    pied: serie.pied,
    decor: serie.decor ?? "",
    legende: { texte: p.legende.texte ?? "", hashtags: p.legende.hashtags ?? [] },
    diapos: p.diapos.map((d) => ({ ...d, id: nouvelId() })),
    serie: serie.id,
    numero: n,
  };
}

// Modèle de série tiré d'un projet : le numéro actuel du projet devient « {n} »
export function serieDepuisProjet(p, { nom, titre } = {}) {
  const num = p.numero ? String(p.numero) : null;
  const gabarit = (v) =>
    typeof v === "string" && num ? v.replace(new RegExp(`(n°\\s?|#|numéro\\s)${num}\\b`, "gi"), (m) => m.replace(num, "{n}")) : Array.isArray(v) ? v.map(gabarit) : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, gabarit(x)])) : v;
  return {
    nom: nom || p.titre,
    titre: titre || (num ? gabarit(p.titre) : `${p.titre} n°{n}`),
    format: p.format ?? "portrait",
    pied: p.pied ?? "pagination",
    decor: p.decor ?? "",
    diapos: gabarit(structuredClone(p.diapos ?? [])).map(({ id, ...d }) => d),
    legende: gabarit({ texte: p.legende?.texte ?? "", hashtags: p.legende?.hashtags ?? [] }),
  };
}

// ---------- Déclinaison (CRE-04) ----------
// contenu : "tout" | "couverture" (première diapo) | "couverture-fin" (première et dernière)

export const NOMS_FORMATS = { portrait: "post 4:5", carre: "carré", story: "story" };
export const CONTENUS = { tout: "Toutes les diapos", couverture: "La couverture seule", "couverture-fin": "La couverture et la diapo de fin" };

export function decliner(p, { format = "story", contenu = "tout" } = {}) {
  let diapos = p.diapos ?? [];
  if (contenu === "couverture") diapos = diapos.slice(0, 1);
  else if (contenu === "couverture-fin" && diapos.length > 1) diapos = [diapos[0], diapos.at(-1)];
  diapos = structuredClone(diapos).map((d) => ({ ...d, id: nouvelId() }));
  // En story, une couverture alignée en bas est souvent masquée par l'interface : on la centre
  if (format === "story")
    for (const d of diapos) if (d.modele === "couverture") Object.assign(d.champs, { alignement: "centre", cercles: d.champs.cercles === "aucun" ? "aucun" : "centre" });
  return {
    titre: `${p.titre} (${NOMS_FORMATS[format] ?? format})`,
    format,
    pied: diapos.length > 1 ? (format === "story" ? "logo" : p.pied ?? "pagination") : format === "story" ? "logo" : "site",
    date: p.date ?? "",
    legende: structuredClone({ texte: p.legende?.texte ?? "", hashtags: p.legende?.hashtags ?? [] }),
    diapos,
    origine: p.slug,
    decor: p.decor ?? "",
    serie: p.serie ?? null,
    numero: p.numero ?? null,
  };
}
