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
