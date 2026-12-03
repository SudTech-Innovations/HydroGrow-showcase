// Équilibre des sujets (GES-11) : la part de chaque thème dans les publications, et ceux qu'on
// délaisse ou qu'on répète. Sans DOM : partagé par le studio, le serveur et le serveur MCP.
//
// Un thème : { id, nom, mots: [] }. Le thème d'un post est déduit de ses mots, sauf si la personne
// (ou une IA) l'a choisi : champ « theme » du projet.
import { ajouterJours, aujourdhui, enVue, normaliser } from "./gestion.js";
import { pieceDe } from "./mosaique.js";

export const THEMES_DEPART = [
  { id: "nutrition", nom: "Eau et nutrition", mots: ["pH", "EC", "eau", "nutriment", "nutrition", "solution nutritive", "engrais", "conductivité", "oxygène", "racine", "carence", "calcaire"] },
  { id: "climat", nom: "Lumière et climat", mots: ["lumière", "LED", "lampe", "soleil", "éclairage", "photopériode", "climat", "humidité", "température de l'air", "chaleur", "ventilation"] },
  { id: "plantes", nom: "Plantes et récoltes", mots: ["semis", "graine", "germination", "récolte", "variété", "herbe", "aromatique", "basilic", "aneth", "menthe", "persil", "salade", "laitue", "tomate", "concombre", "fraise", "radis", "pois", "micropousse", "maladie"] },
  { id: "technologie", nom: "Capteurs et application", mots: ["capteur", "application", "boîtier", "alerte", "notification", "donnée", "mesure", "automatique", "automatisation", "connecté", "logiciel", "IoT", "intelligence artificielle"] },
  { id: "coulisses", nom: "Projet et coulisses", mots: ["équipe", "coulisses", "lancement", "prototype", "startup", "start-up", "projet", "salon", "partenaire", "atelier", "programme", "version"] },
  { id: "local", nom: "Local et durable", mots: ["local", "circuit court", "gaspillage", "durable", "environnement", "économie d'eau", "agriculture urbaine", "ville", "saison", "transport", "pesticide", "planète"] },
  { id: "culture", nom: "Histoire et curiosités", mots: ["histoire", "anecdote", "saviez-vous", "antarctique", "espace", "station spatiale", "mythe", "idée reçue", "vrai ou faux", "quiz", "origine", "siècle"] },
];

const refus = (m) => Object.assign(new Error(m), { code: 400 });
export function nettoyerTheme(t = {}) {
  const nom = String(t.nom ?? "").replace(/\s+/g, " ").trim().slice(0, 40);
  if (!nom) throw refus("Donnez un nom à ce thème.");
  const vus = new Set();
  const mots = (Array.isArray(t.mots) ? t.mots : String(t.mots ?? "").split(/[,;\n]/))
    .map((m) => String(m).replace(/\s+/g, " ").trim().slice(0, 40))
    .filter((m) => racines(m).trim() && !vus.has(racines(m)) && vus.add(racines(m)))
    .slice(0, 60);
  return { nom, mots };
}

// « Les capteurs » et « capteur » se valent : sans accents ni marque du pluriel, entre deux espaces
const racines = (s) => ` ${normaliser(String(s ?? "").replace(/œ/gi, "oe")).split(/[^a-z0-9]+/).filter(Boolean).map((m) => (m.length > 3 ? m.replace(/[sx]$/, "") : m)).join(" ")} `;
const compter = (texte, mot) => texte.split(mot).length - 1;

// Points de chaque thème pour un texte : le titre pèse plus que les diapos, qui pèsent plus que la légende
function points({ titre, sujet, texte }, themes) {
  const t = racines(titre), s = racines(sujet), x = racines(texte);
  return themes
    .map((th) => ({
      id: th.id,
      points: th.mots.reduce((n, m) => {
        const r = racines(m);
        return n + (t.includes(r) ? 4 : 0) + Math.min(2, compter(s, r)) * 2 + Math.min(3, compter(x, r));
      }, 0),
    }))
    .sort((a, b) => b.points - a.points);
}
const MINIMUM = 2; // un seul mot croisé dans la légende ne fait pas un sujet

// { id, choisi } : id vide = aucun thème reconnu
export function themeDe(p, themes) {
  if (p.theme && themes.some((t) => t.id === p.theme)) return { id: p.theme, choisi: true };
  const [premier] = points(p, themes);
  return { id: premier?.points >= MINIMUM ? premier.id : "", choisi: false };
}

export const PERIODES_SUJETS = { 30: "30 derniers jours", 90: "90 derniers jours", 365: "12 derniers mois" };
const ASSEZ = 5; // publications : en dessous, une part ne veut rien dire
const DELAI = 30; // jours sans un thème avant de le signaler
const TROP = 40; // % des publications
const SUITE = 3; // publications d'affilée sur le même thème

// liste : résumés de projets (resumeListe). Compte ce qui est publié sur la période et ce qui est
// prévu ensuite. Une déclinaison compte avec son post d'origine, pas une fois de plus.
export function equilibreSujets(liste, { themes = THEMES_DEPART, jours = 90, idees = [], auj = aujourdhui() } = {}) {
  jours = Math.max(7, Math.min(3650, Number(jours) || 90));
  const depuis = ajouterJours(auj, -jours);
  const parNom = new Map(liste.map((p) => [p.slug, p]));
  // Une mosaïque (CRE-09) compte pour un post : son premier morceau publié
  const compte = (p) => enVue(p) && p.statut !== "idee";
  const doublon = (p) => p.mosaique && liste.some((q) => q.mosaique === p.mosaique && compte(q) && pieceDe(q) > pieceDe(p));
  const visibles = liste.filter((p) => compte(p) && !doublon(p) && !(p.origine && parNom.has(p.origine) && enVue(parNom.get(p.origine))));
  const posts = visibles.map((p) => {
    const jour = p.date || (p.statut === "publie" ? String(p.modifie ?? "").slice(0, 10) : "");
    const { id, choisi } = themeDe(p, themes);
    const etat = p.statut === "publie" && jour ? "publie" : p.statut !== "publie" && jour >= auj ? "prevu" : "reserve";
    return { slug: p.slug, titre: p.titre, statut: p.statut, format: p.format, jour, etat, theme: id, choisi };
  });
  const comptes = posts.filter((p) => p.etat === "prevu" || (p.etat === "publie" && p.jour >= depuis)).sort((a, b) => a.jour.localeCompare(b.jour) || a.slug.localeCompare(b.slug, "fr", { numeric: true }));
  const total = comptes.length;
  const idsIdees = idees.map((i) => themeDe({ titre: i.texte, sujet: i.texte, texte: `${i.texte} ${i.note ?? ""}` }, themes).id);

  const bilan = (th) => {
    const siens = posts.filter((p) => p.theme === th.id);
    const ici = comptes.filter((p) => p.theme === th.id);
    const passes = siens.filter((p) => p.etat === "publie").map((p) => p.jour).sort();
    const dernier = passes.at(-1) ?? "";
    const prochain = siens.filter((p) => p.etat === "prevu").map((p) => p.jour).sort()[0] ?? "";
    const part = total ? Math.round((ici.length / total) * 100) : 0;
    let etat = "ok";
    if (th.id && total >= ASSEZ) {
      if (!prochain && !dernier) etat = "jamais";
      else if (!prochain && dernier < ajouterJours(auj, -DELAI)) etat = "delaisse";
      else if (ici.length >= SUITE && (ici.length / total) * 100 > TROP) etat = "repete";
    }
    return {
      id: th.id, nom: th.nom, n: ici.length, part, publies: ici.filter((p) => p.etat === "publie").length, prevus: ici.filter((p) => p.etat === "prevu").length,
      brouillons: siens.filter((p) => p.etat === "reserve").length, idees: idsIdees.filter((x) => x === th.id).length, dernier, prochain, etat,
      posts: [...ici].reverse().concat(siens.filter((p) => p.etat === "reserve")).map(({ theme, ...p }) => p),
    };
  };
  const lignes = themes.map(bilan).sort((a, b) => b.n - a.n || a.nom.localeCompare(b.nom, "fr"));
  const sansTheme = bilan({ id: "", nom: "Sans thème" });

  // Publications d'affilée sur un même thème, tant que l'une d'elles peut encore changer
  const suites = [];
  for (let i = 0; i < comptes.length; ) {
    let j = i;
    while (j + 1 < comptes.length && comptes[j + 1].theme === comptes[i].theme) j++;
    if (comptes[i].theme && j - i + 1 >= SUITE && comptes[j].etat === "prevu") suites.push({ theme: comptes[i].theme, nom: themes.find((t) => t.id === comptes[i].theme).nom, n: j - i + 1, du: comptes[i].jour, au: comptes[j].jour, projets: comptes.slice(i, j + 1).map((p) => p.slug) });
    i = j + 1;
  }
  return { depuis, jours, total, assez: total >= ASSEZ, themes: lignes, sansTheme, suites };
}
