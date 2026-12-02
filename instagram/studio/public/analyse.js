// Analyses d'un post, sans DOM (studio, serveur, MCP) :
// - densité de lecture (LEG-05) : temps de lecture de chaque diapo, d'après le texte réellement affiché ;
// - mots-clés (LEG-06) : les termes du sujet sont-ils dans les 2 premières phrases de la légende et sur la couverture ?
import { rendreDiapo } from "./modeles.js";
import { motsCles, normaliser } from "./gestion.js";

// ---------- Texte affiché sur une diapo ----------

const LOGOS = { sombre: "-", clair: "-", bleu: "-" }; // pour que le logotype reste une image, pas un mot
const ENTITES = { nbsp: " ", amp: "&", lt: "<", gt: ">", quot: '"' };
// sansSource : la ligne « Source : … », en tout petit, ne se lit pas au passage
export function texteAffiche(d, format = "portrait", { sansSource = false } = {}) {
  return rendreDiapo(d, { format, pied: "aucun", page: 1, total: 1, logos: LOGOS })
    .replace(sansSource ? /<p class="hg-source">.*?<\/p>/gs : "", "")
    .replace(/<b>\d+<\/b>/g, "") // numéros des repères (CRE-06)
    .replace(/<[^>]*>/g, " ")
    .replace(/&(nbsp|amp|lt|gt|quot);/g, (_, e) => ENTITES[e])
    .replace(/\s+/g, " ")
    .trim();
}

// ---------- Densité de lecture (LEG-05) ----------

export const MOTS_PAR_SECONDE = 3.5; // environ 210 mots par minute, lecture calme sur un téléphone
export const SEUILS_LECTURE = { contenu: { conseil: 7, attention: 10 }, couverture: { conseil: 4, attention: 6 } }; // secondes

export const compterMots = (t) => (String(t ?? "").match(/[\p{L}\p{N}]+(?:['’.,-][\p{L}\p{N}]+)*/gu) ?? []).length;
export const dureeLisible = (s) => (s < 60 ? `${Math.round(s)} s` : `${Math.floor(Math.round(s) / 60)} min${Math.round(s) % 60 ? ` ${Math.round(s) % 60} s` : ""}`);

export function analyserLecture(p) {
  const n = p.diapos?.length ?? 0;
  let debut = 0;
  const diapos = (p.diapos ?? []).map((d, i) => {
    const mots = compterMots(texteAffiche(d, p.format, { sansSource: true }));
    const secondes = Math.max(1, Math.round((mots / MOTS_PAR_SECONDE) * 10) / 10);
    // La couverture doit accrocher d'un coup d'œil ; en story ou en image seule, pas de couverture à part
    const couverture = i === 0 && n > 1 && p.format !== "story";
    const seuils = SEUILS_LECTURE[couverture ? "couverture" : "contenu"];
    const niveau = secondes > seuils.attention ? "attention" : secondes > seuils.conseil ? "conseil" : "ok";
    const r = { n: i + 1, id: d.id, modele: d.modele, mots, secondes, debut: Math.round(debut * 10) / 10, niveau, ...(couverture ? { couverture } : {}), ...(niveau === "ok" ? {} : { motsEnTrop: mots - Math.floor(seuils.conseil * MOTS_PAR_SECONDE) }) };
    debut += secondes;
    return r;
  });
  return { total: Math.round(debut), mots: diapos.reduce((s, d) => s + d.mots, 0), moyenne: n ? Math.round((debut / n) * 10) / 10 : 0, risque: diapos.find((d) => d.niveau === "attention")?.n ?? null, seuils: SEUILS_LECTURE, diapos };
}

// ---------- Mots-clés (LEG-06) ----------

export const MOTS_CLES_MAX = 5;
export const nettoyerMotsCles = (l) => {
  const vus = new Set();
  return (Array.isArray(l) ? l : String(l ?? "").split(","))
    .map((m) => String(m ?? "").replace(/^#/, "").replace(/\s+/g, " ").trim().slice(0, 40))
    .filter((m) => /[\p{L}\p{N}]/u.test(m) && !vus.has(normaliser(m)) && vus.add(normaliser(m)))
    .slice(0, MOTS_CLES_MAX);
};

const decouper = (t) => String(t ?? "").replace(/\*/g, "").match(/[\p{L}\p{N}₂]+/gu) ?? [];
const racine = (m) => { const n = normaliser(m); return n.length > 3 ? n.replace(/[sx]$/, "") : n; };
// Même mot au pluriel près, ou même famille (hydroponie, hydroponique)
function memeMot(a, b) {
  if (a === b) return true;
  let k = 0;
  while (k < a.length && a[k] === b[k]) k++;
  return k >= 6 && k >= Math.max(a.length, b.length) * 0.7;
}
// Un mot-clé de plusieurs mots est présent si tous ses mots importants le sont
const LIAISONS = new Set(["de", "du", "des", "la", "le", "les", "l", "d", "en", "et", "a", "au", "aux", "un", "une", "pour", "sur", "dans", "sans", "hors"]);
export function contient(texte, cle) {
  const mots = decouper(texte).map(racine);
  const tous = decouper(cle).map(racine);
  const utiles = tous.filter((m) => !LIAISONS.has(m));
  const voulus = utiles.length ? utiles : tous;
  return voulus.length > 0 && voulus.every((v) => mots.some((m) => memeMot(m, v)));
}

// Les n premières phrases d'un texte (un retour à la ligne termine aussi une phrase)
export function premieresPhrases(texte, n = 2) {
  return (String(texte ?? "").match(/[^\n.!?…]+(?:[.!?…]+(?!\s|$)[^\n.!?…]+)*[.!?…]*/g) ?? [])
    .map((s) => s.trim())
    .filter((s) => /\p{L}/u.test(s))
    .slice(0, n)
    .join(" ");
}

// Termes que l'on cherche vraiment sur ces sujets : ils passent devant les mots courants
const LEXIQUE = "hydroponie hydroponique aquaponie potager jardin balcon interieur culture plante legume fruit basilic menthe aneth persil coriandre ciboulette thym laitue salade tomate fraise epinard aromatique micropousse graine semis bouture germination racine feuille recolte engrais nutriment solution reservoir eau ph ec oxygene temperature humidite lumiere led lampe eclairage photoperiode pompe capteur sonde algue maladie parasite carence substrat automatisation arrosage ferme agriculture serre".split(" ").map(racine);
const COURANTS = new Set(
  `alors apres assez aucun autre autres avant avent avez avoir bien bonne bonnes bon beaucoup cadeau carre copie story calme cela ces cet cette chose choses ceci chaque chacun cinq coup combien commence commencer commentaire commentaires conseil conseils creer croire croit debut decembre defi demain dernier derniere deux devient dire dit dites donne donner donnees effet encore enregistrez ensemble ensuite entier equipe erreur etape etapes etes etre exemple facile faux faut histoire repas vieille vieux vieilles faudra fetes final fin fois geste gestes grand grande guide heure heures hier hiver hui idee idees ici jamais joyeuses juste jour jours jusqu lancement lien liens ligne lire lundi mais marche matin meilleur meme merci mettre mieux mois moins moment montre noel note noter notre nouveau nouvelle partagez parce partie passe pendant petit petite peut plupart plusieurs plutot point points possible post premier premiere premieres premiers prendre presentation prochain projet propre puis quel quelle quelles quelque quelques quels question quiz quoi rapport rendez reponse reponses repere reste rester resume reussir savoir selon semaine semaines serait seul seule seulement simple simples simplement soir sont sous souvent suffit suivez suivre surtout surveiller temps toujours tour tout toute toutes trois trop trouver utile vient voici voila voir vont vos votre vous vrai vraiment vraie`.split(/\s+/).map(racine),
);

// Mots-clés déduits du post : mots du titre, de la couverture et des titres, pondérés
export function motsClesAuto(p, max = 3) {
  const brut = (v) => (typeof v === "string" && !v.startsWith("/") ? v : "");
  const scores = new Map(); // racine → { mot, score, sources }
  const compter = (texte, poids, plafond) => {
    const ici = new Map();
    for (const mot of decouper(texte)) {
      const r = racine(mot);
      const connu = LEXIQUE.some((x) => memeMot(x, r));
      if (/^\d/.test(r) || COURANTS.has(r) || (!connu && !motsCles(mot).size)) continue;
      const cle = [...scores.keys()].find((k) => memeMot(k, r)) ?? r;
      if (!scores.has(cle)) scores.set(cle, { mot, score: 0, connu });
      const vu = ici.get(cle) ?? 0;
      if (vu >= plafond) continue;
      ici.set(cle, vu + 1);
      scores.get(cle).score += poids * (connu ? 2 : 1);
    }
  };
  compter(String(p.titre ?? "").replace(/\s*\([^)]*\)\s*$/, ""), 3, 1); // sans « (story) » ni « (copie) »
  (p.diapos ?? []).forEach((d, i) => {
    const c = d.champs ?? {};
    compter([c.titre, c.question, c.mythe, c.citation].map(brut).join(" "), i ? 1 : 3, 1);
    compter([c.texte, c.sur, c.reponse, c.realite].map(brut).join(" "), i ? 0.5 : 1, 1);
  });
  compter(p.legende?.texte, 0.5, 4);
  return [...scores.values()]
    .filter((x) => x.score >= 3)
    .sort((a, b) => b.score - a.score)
    .slice(0, max)
    .map(({ mot }) => (/^[A-ZÀ-Ý]?[a-zà-ÿœ]+$/.test(mot) && !/^pH$/.test(mot) ? mot.toLowerCase() : mot));
}

// { auto, phrases, motsCles: [{ mot, legende, couverture }], legendeVide, sansObjet }
export function analyserMotsCles(p) {
  const choisis = nettoyerMotsCles(p.motsCles);
  const auto = !choisis.length;
  const phrases = premieresPhrases(p.legende?.texte);
  const couverture = p.diapos?.[0] ? texteAffiche(p.diapos[0], p.format) : "";
  return {
    auto,
    ...(p.format === "story" ? { sansObjet: "Une story n'a pas de légende indexée : les mots-clés n'y sont pas vérifiés." } : {}),
    phrases,
    couverture,
    legendeVide: !String(p.legende?.texte ?? "").trim(),
    motsCles: (auto ? motsClesAuto(p) : choisis).map((mot) => ({ mot, legende: contient(phrases, mot), couverture: contient(couverture, mot) })),
  };
}
