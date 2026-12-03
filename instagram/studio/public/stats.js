// Calculs sur les statistiques Instagram (PUB-06), communs au serveur et au navigateur.

// Texte réduit à ses lettres et chiffres : Instagram et le studio ne diffèrent alors plus par les
// espaces insécables, les apostrophes ou les emojis
export const empreinteTexte = (t) => String(t ?? "").normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "");

const DEBUT = 60; // caractères comparés
const MINIMUM = 25; // en dessous, une légende est trop courte pour désigner un projet

// Associe chaque publication à un projet dont la légende commence de la même façon. S'il y en a
// plusieurs (déclinaisons), le projet publié puis la date la plus proche départagent. Un lien
// choisi à la main (« choisi ») n'est jamais changé. Modifie les publications reçues.
export function rapprocher(publications, projets) {
  const l = projets.map((p) => ({ ...p, cle: empreinteTexte(p.legende) })).filter((p) => p.cle.length >= MINIMUM);
  for (const x of publications) {
    if (x.choisi) continue;
    const cle = empreinteTexte(x.texte);
    const n = Math.min(DEBUT, cle.length);
    const memes = n < MINIMUM ? [] : l.filter((p) => cle.slice(0, n) === p.cle.slice(0, n));
    const jour = Date.parse(x.date) || 0;
    const ecart = (p) => (p.date ? Math.abs(Date.parse(p.date) - jour) : Infinity);
    memes.sort((a, b) => Number(b.statut === "publie") - Number(a.statut === "publie") || ecart(a) - ecart(b) || a.slug.localeCompare(b.slug, "fr", { numeric: true }));
    if (memes.length) x.projet = memes[0].slug;
    else delete x.projet;
  }
  return publications;
}

// Part des comptes touchés qui ont réagi, en pourcentage
export function tauxEngagement(m = {}) {
  const i = m.interactions ?? (m.jaime ?? 0) + (m.commentaires ?? 0) + (m.enregistrements ?? 0) + (m.partages ?? 0);
  return m.portee > 0 ? (i / m.portee) * 100 : null;
}

export const COLONNES = [
  ["portee", "Portée", "Comptes différents qui ont vu la publication"],
  ["vues", "Vues", "Nombre d'affichages"],
  ["jaime", "J'aime"],
  ["commentaires", "Commentaires"],
  ["enregistrements", "Enregistrements"],
  ["partages", "Partages"],
  ["engagement", "Engagement", "Réactions rapportées à la portée"],
];
export const valeur = (x, cle) => (cle === "engagement" ? tauxEngagement(x.mesures) : x.mesures?.[cle] ?? null);

export function trierPublications(l, cle = "date") {
  return [...l].sort((a, b) => (cle === "date" ? 0 : (valeur(b, cle) ?? -1) - (valeur(a, cle) ?? -1)) || b.date.localeCompare(a.date));
}

export const nombre = (n) => (n == null ? "—" : Math.round(n).toLocaleString("fr-FR"));
export const pourcent = (n) => (n == null ? "—" : `${n.toLocaleString("fr-FR", { maximumFractionDigits: 1 })} %`);

// Relevé le plus récent datant d'au moins `jours` avant le dernier, sinon le plus ancien
export function comparer(historique, jours = 28) {
  const dernier = historique.at(-1);
  if (!dernier) return null;
  const limite = Date.parse(dernier.jour) - jours * 864e5;
  const avant = [...historique].reverse().find((x) => Date.parse(x.jour) <= limite) ?? historique[0];
  if (avant === dernier || avant.abonnes == null || dernier.abonnes == null) return null;
  return { gain: dernier.abonnes - avant.abonnes, depuis: avant.jour };
}

// ---------- Impact : ce qui change d'un relevé à l'autre, et ce que les publications ont en commun ----------

const GAINS = ["vues", "interactions", "jaime", "commentaires", "enregistrements", "partages"];

// Ce qui s'est passé entre deux relevés : { abonnes?, publiees, vues?, jaime?… }. Une mesure absente du
// relevé d'avant n'est pas comptée : ce serait prendre son apparition pour une hausse.
export function comparerReleves(avant, apres) {
  const par = new Map(avant.publications.map((x) => [x.id, x.mesures]));
  const out = { publiees: 0 };
  if (avant.abonnes != null && apres.abonnes != null) out.abonnes = apres.abonnes - avant.abonnes;
  for (const x of apres.publications) {
    const neuve = !par.has(x.id) && Date.parse(x.date) > Date.parse(avant.releve);
    if (neuve) out.publiees++;
    const m = neuve ? {} : par.get(x.id);
    if (!m) continue;
    for (const k of GAINS) if (x.mesures[k] != null && (neuve || m[k] != null)) out[k] = (out[k] ?? 0) + x.mesures[k] - (m[k] ?? 0);
  }
  return out;
}

export const MESURES_IMPACT = [
  ["portee", "Portée"], ["vues", "Vues"], ["engagement", "Engagement"], ["interactions", "Interactions"], ["enregistrements", "Enregistrements"], ["partages", "Partages"],
  ["commentaires", "Commentaires"], ["jaime", "J'aime"], ["abonnements", "Abonnements obtenus"], ["visitesProfil", "Visites du profil"],
];
const MURE = 48 * 36e5; // avant, Instagram n'a pas fini de compter
const FIABLE = 3; // publications par groupe : en dessous, l'écart ne dit presque rien

const JOURS = ["Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi", "Dimanche"];
const FORMATS_POST = { image: "Image", carrousel: "Carrousel", video: "Vidéo", reel: "Reel" };
const tranche = (n, l) => l.find(([max]) => n < max)[1];
const corps = (x) => x.texte.replace(/#[\p{L}\p{N}_]+/gu, "").trim();
// Chaque critère donne le groupe d'une publication, plusieurs (hashtags), ou rien. « ordre » : ordre naturel des groupes.
const CRITERES = [
  ["type", "Format", (x) => FORMATS_POST[x.type]],
  ["diapos", "Nombre de diapos", (x) => (x.diapos ? tranche(x.diapos, [[2, "1 image"], [5, "2 à 4"], [8, "5 à 7"], [Infinity, "8 et plus"]]) : null), ["1 image", "2 à 4", "5 à 7", "8 et plus"]],
  ["couverture", "Modèle de couverture", (x, noms) => (x.couverture ? noms[x.couverture] ?? x.couverture : null)],
  ["groupe", "Groupe de projets", (x) => (x.projet ? x.groupe || "Sans groupe" : null)],
  ["jour", "Jour de publication", (x) => JOURS[(new Date(x.date).getDay() + 6) % 7], JOURS],
  ["moment", "Heure de publication", (x) => tranche(new Date(x.date).getHours(), [[11, "Avant 11 h"], [14, "11 h à 14 h"], [18, "14 h à 18 h"], [21, "18 h à 21 h"], [24, "Après 21 h"]]), ["Avant 11 h", "11 h à 14 h", "14 h à 18 h", "18 h à 21 h", "Après 21 h"]],
  ["legende", "Longueur de la légende", (x) => tranche(corps(x).length, [[300, "Moins de 300 signes"], [700, "300 à 700"], [Infinity, "Plus de 700"]]), ["Moins de 300 signes", "300 à 700", "Plus de 700"]],
  ["accroche", "Première phrase", (x) => (/\?/.test(x.texte.split("\n")[0]) ? "Avec une question" : "Sans question")],
  ["hashtags", "Hashtags", (x) => [...new Set((x.texte.match(/#[\p{L}\p{N}_]+/gu) ?? []).map((h) => h.toLowerCase()))]],
];

export const mediane = (l) => {
  const t = [...l].sort((a, b) => a - b), m = t.length >> 1;
  return !t.length ? null : t.length % 2 ? t[m] : (t[m - 1] + t[m]) / 2;
};

// Mesures pour lesquelles au moins deux publications peuvent être comparées
export const comparables = (publications, maintenant = Date.now()) => publications.filter((x) => x.type !== "story" && x.date && maintenant - Date.parse(x.date) >= MURE);
export const mesuresDisponibles = (publications, maintenant) => MESURES_IMPACT.filter(([k]) => comparables(publications, maintenant).filter((x) => valeur(x, k) != null).length >= 2);

// Compare les publications selon ce qu'elles ont en commun. La médiane évite qu'un seul succès fausse un
// groupe. Les publications de moins de 48 heures et les stories sont écartées.
export function analyserImpact(publications, mesure, { maintenant = Date.now(), noms = {} } = {}) {
  const mures = comparables(publications, maintenant);
  const l = mures.map((x) => ({ x, v: valeur(x, mesure) })).filter((y) => y.v != null);
  const repere = mediane(l.map((y) => y.v));
  const criteres = [];
  for (const [cle, nom, groupeDe, ordre] of CRITERES) {
    const par = new Map();
    for (const y of l) for (const g of [groupeDe(y.x, noms)].flat()) if (g) par.set(g, [...(par.get(g) ?? []), y.v]);
    let groupes = [...par].map(([g, vs]) => ({ nom: g, n: vs.length, mediane: mediane(vs), ecart: repere ? Math.round(((mediane(vs) - repere) / repere) * 100) : null, fiable: vs.length >= FIABLE }));
    // Un hashtag mis partout, ou une seule fois, ne se compare à rien
    if (cle === "hashtags") groupes = groupes.filter((g) => g.n > 1 && g.n < l.length);
    if (groupes.length < (cle === "hashtags" ? 1 : 2)) continue;
    groupes.sort(ordre ? (a, b) => ordre.indexOf(a.nom) - ordre.indexOf(b.nom) : (a, b) => b.mediane - a.mediane || b.n - a.n);
    criteres.push({ cle, nom, groupes: groupes.slice(0, 10) });
  }
  return { mesure, publications: l.length, ecartees: publications.length - l.length, mediane: repere, criteres };
}
