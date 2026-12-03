// Bilan mensuel (PUB-08), sans DOM (studio, serveur, MCP). Tout vient des relevés déjà enregistrés et
// des projets du studio : rien n'est demandé à Instagram.
import { ajouterJours, lundi } from "./gestion.js";
import { mediane, tauxEngagement } from "./stats.js";
import { themeDe } from "./sujets.js";

export const TEXTE_MAX = 1200;
const MOIS = /^20\d\d-(0[1-9]|1[0-2])$/;
export const estMois = (m) => MOIS.test(String(m ?? ""));
export const nomMois = (m) => { const t = new Date(`${m}-15T12:00`).toLocaleDateString("fr-FR", { month: "long", year: "numeric" }); return t[0].toUpperCase() + t.slice(1); };
export const moisVoisin = (m, n) => { const d = new Date(Date.UTC(Number(m.slice(0, 4)), Number(m.slice(5)) - 1 + n, 1)); return d.toISOString().slice(0, 7); };
const finDe = (m) => ajouterJours(`${moisVoisin(m, 1)}-01`, -1);
const jourLocal = (iso) => { const d = new Date(iso); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const ecart = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);

// Publications du mois : celles relevées sur Instagram, puis les projets marqués publiés sans relevé
function publicationsDe(mois, stats, projets) {
  const par = new Map(projets.map((p) => [p.slug, p]));
  const l = stats.publications.filter((x) => x.date).map((x) => {
    const p = par.get(x.projet);
    return { id: x.id, jour: jourLocal(x.date), quand: x.date, type: x.type, titre: p?.titre ?? (x.texte.split("\n")[0].slice(0, 90) || "Sans légende"), lien: x.lien ?? "", vignette: x.vignette ?? "", projet: p ? p.slug : null, mesures: x.mesures ?? {}, engagement: tauxEngagement(x.mesures) };
  });
  const lies = new Set(l.map((x) => x.projet).filter(Boolean));
  // Une publication sans projet, sortie le même jour à un jour près, est sans doute ce projet : pas comptée deux fois
  const seules = l.filter((x) => !x.projet);
  for (const p of projets) if (p.statut === "publie" && p.date && !lies.has(p.slug) && !seules.some((x) => Math.abs(ecart(x.jour, p.date)) <= 1)) l.push({ id: p.slug, jour: p.date, quand: p.date, type: p.format === "story" ? "story" : p.diapos > 1 ? "carrousel" : "image", titre: p.titre, lien: "", vignette: "", projet: p.slug, mesures: {}, engagement: null });
  return l.filter((x) => x.jour.startsWith(mois)).sort((a, b) => a.quand.localeCompare(b.quand));
}

// Mesure qui classe les publications : la première que tout ou partie des posts donne
const MESURES = [["portee", "portée"], ["vues", "vues"], ["interactions", "interactions"], ["jaime", "j'aime"]];

// Mois pour lesquels il y a quelque chose à dire, du plus récent au plus ancien
export function moisDisponibles(stats, projets, auj) {
  const jours = [...stats.historique.map((x) => x.jour), ...stats.publications.filter((x) => x.date).map((x) => jourLocal(x.date)), ...projets.filter((p) => p.statut === "publie" && p.date).map((p) => p.date)].filter((j) => j <= auj).sort();
  const out = [];
  for (let m = auj.slice(0, 7), n = 0; m >= (jours[0] ?? auj).slice(0, 7) && n < 60; m = moisVoisin(m, -1), n++) out.push(m);
  return out;
}

// stats : statistiques.pourBilan() ; projets : liste résumée ; note : { texte, auteur, demande? }
export function calculerBilan({ mois, stats, projets, themes = [], rythme = 2, note = null, auj }) {
  const debut = `${mois}-01`, fin = finDe(mois), enCours = fin >= auj;
  const toutes = publicationsDe(mois, stats, projets);
  const posts = toutes.filter((x) => x.type !== "story"), stories = toutes.filter((x) => x.type === "story");

  // ---------- Abonnés : du dernier relevé d'avant le mois au dernier du mois (ou juste après) ----------
  const points = stats.historique.filter((x) => x.abonnes != null).map(({ jour, abonnes }) => ({ jour, abonnes }));
  const avant = points.findLast((x) => x.jour < debut), dans = points.filter((x) => x.jour >= debut && x.jour <= fin);
  const apres = points.find((x) => x.jour > fin && ecart(fin, x.jour) <= 7);
  const depart = avant ?? dans[0] ?? null;
  const arrivee = dans.length && (!apres || ecart(dans.at(-1).jour, fin) <= ecart(fin, apres.jour)) ? dans.at(-1) : apres ?? dans.at(-1) ?? null;
  const abonnes = arrivee && { nombre: arrivee.abonnes, jour: arrivee.jour, ...(depart && depart.jour < arrivee.jour ? { gain: arrivee.abonnes - depart.abonnes, depuis: depart.jour } : {}), points: [...(avant ? [avant] : []), ...dans, ...(arrivee === apres ? [apres] : [])] };

  // ---------- Compte : les totaux sur 28 jours du relevé le plus proche de la fin du mois ----------
  const releve = arrivee && stats.historique.find((x) => x.jour === arrivee.jour);
  const j28 = releve?.periodes?.j28 ?? {}, a28 = releve?.periodes?.avant28 ?? {};
  const compte = ["portee", "vues", "interactions", "comptesEngages"].filter((k) => j28[k] != null).length
    ? { jour: releve.jour, ...Object.fromEntries(["portee", "vues", "interactions", "comptesEngages"].filter((k) => j28[k] != null).map((k) => [k, { nombre: j28[k], ...(a28[k] ? { evolution: Math.round(((j28[k] - a28[k]) / a28[k]) * 100) } : {}) }])) }
    : null;
  const parJour = new Map();
  for (const r of stats.relevesComplets) for (const x of r.porteeParJour) if (x.jour >= debut && x.jour <= fin) parJour.set(x.jour, x.portee); // le relevé le plus récent fait foi
  const porteeParJour = [...parJour].sort().map(([jour, portee]) => ({ jour, portee, publie: posts.filter((x) => x.jour === jour).length }));

  // ---------- Publications ----------
  const [mesure, nomMesure] = MESURES.find(([k]) => posts.some((x) => x.mesures[k] != null)) ?? ["", ""];
  const classees = mesure ? posts.filter((x) => x.mesures[mesure] != null).sort((a, b) => b.mesures[mesure] - a.mesures[mesure] || (b.engagement ?? 0) - (a.engagement ?? 0)) : [];
  const somme = (k) => (posts.some((x) => x.mesures[k] != null) ? posts.reduce((n, x) => n + (x.mesures[k] ?? 0), 0) : null);
  const typique = (l) => mediane(l.map((x) => x.mesures[mesure]).filter((v) => v != null));
  const precedentes = mesure ? publicationsDe(moisVoisin(mois, -1), stats, projets).filter((x) => x.type !== "story" && x.mesures[mesure] != null) : [];

  // ---------- Rythme : une semaine appartient au mois qui contient son jeudi ----------
  const tousPosts = [-1, 0, 1].flatMap((n) => publicationsDe(moisVoisin(mois, n), stats, projets)).filter((x) => x.type !== "story");
  const semaines = [];
  for (let s = lundi(debut); s <= fin; s = ajouterJours(s, 7)) {
    if (!ajouterJours(s, 3).startsWith(mois) || s > auj) continue;
    const f = ajouterJours(s, 6), n = tousPosts.filter((x) => x.jour >= s && x.jour <= f).length;
    semaines.push({ debut: s, fin: f, n, tenue: n >= rythme, enCours: f >= auj });
  }
  const jugees = semaines.filter((s) => !s.enCours || s.tenue);
  const jours = [...new Set(posts.map((x) => x.jour))];
  const bornes = [debut, ...jours, enCours ? auj : fin];
  const pause = bornes.slice(1).reduce((m, j, i) => Math.max(m, ecart(bornes[i], j) - (i && i < jours.length ? 1 : 0)), 0); // jours d'affilée sans post

  // ---------- Sujets abordés et suite ----------
  const par = new Map(projets.map((p) => [p.slug, p])), sujets = new Map();
  for (const x of posts) {
    const t = par.get(x.projet) && themeDe(par.get(x.projet), themes).id;
    if (t) sujets.set(t, (sujets.get(t) ?? 0) + 1);
  }
  const suivant = moisVoisin(mois, 1);
  const prevus = projets.filter((p) => p.date?.startsWith(enCours ? mois : suivant) && p.date >= auj && ["brouillon", "pret"].includes(p.statut) && !p.archive && p.format !== "story");
  const dernier = stats.releves[0]?.releve ?? stats.historique.at(-1)?.releve ?? null;

  const avertissements = [];
  if (!stats.historique.length && !stats.publications.length) avertissements.push("Aucun relevé Instagram : le bilan ne montre que les projets marqués comme publiés. Connectez le compte dans la page Statistiques.");
  else {
    if (dernier && jourLocal(dernier) < (enCours ? auj : fin)) avertissements.push(`Dernier relevé le ${new Date(dernier).toLocaleDateString("fr-FR", { day: "numeric", month: "long" })}${enCours ? "" : ", avant la fin du mois"} : cliquez sur « Actualiser » dans Statistiques pour des chiffres complets.`);
    if (abonnes && abonnes.gain == null) avertissements.push("Un seul jour de relevé : l'évolution des abonnés apparaîtra au prochain.");
    else if (abonnes && ecart(abonnes.depuis, debut) > 10) avertissements.push("Aucun relevé juste avant le début du mois : l'évolution des abonnés couvre une période plus longue.");
    if (dernier && posts.some((x) => Object.keys(x.mesures).length && Date.parse(dernier) - Date.parse(x.quand) < 48 * 36e5)) avertissements.push("Des publications ont été relevées moins de 48 heures après leur sortie : leurs chiffres vont encore monter.");
  }

  return {
    mois, nom: nomMois(mois), debut, fin, enCours, jusquAu: enCours ? auj : fin, compteInstagram: stats.compte?.nom ?? "", dernierReleve: dernier,
    texte: note?.texte ?? "", ...(note?.auteur ? { auteurTexte: note.auteur } : {}), ...(note?.demande ? { demande: note.demande } : {}),
    abonnes, compte, porteeParJour,
    publications: { nombre: posts.length, stories: stories.length, mesure, nomMesure, totaux: Object.fromEntries(["vues", "jaime", "commentaires", "enregistrements", "partages"].map((k) => [k, somme(k)]).filter(([, v]) => v != null)), typique: typique(posts), typiqueAvant: precedentes.length ? typique(precedentes) : null, meilleures: classees.slice(0, 3), liste: posts },
    rythme: { objectif: rythme, semaines, tenues: jugees.filter((s) => s.tenue).length, jugees: jugees.length, plusLonguePause: posts.length ? pause : null },
    sujets: [...sujets].map(([id, n]) => ({ id, nom: themes.find((t) => t.id === id)?.nom ?? id, n })).sort((a, b) => b.n - a.n),
    suite: { mois: enCours ? mois : suivant, prevus: prevus.length, prets: prevus.filter((p) => p.statut === "pret").length },
    avertissements,
  };
}
