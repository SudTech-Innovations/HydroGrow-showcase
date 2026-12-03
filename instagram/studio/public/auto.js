// Génération automatique et semi-automatique, légende et vérifications de charte.
import { MODELES, nouvelId, valeursParDefaut } from "./modeles.js";
import { grilleProfil, resumeListe, sujetsProches } from "./gestion.js";
import { PIECES, etatMosaique, numeroPiece, phraseAlignement } from "./mosaique.js";
import { analyserLecture, analyserMotsCles, dureeLisible } from "./analyse.js";
import { analyserLexique, resumerCorrections } from "./lexique.js";
import { nettoyerReperes, numeros, textesReperes } from "./reperes.js";

export const diapo = (modele, champs = {}, alt = "") => ({ id: nouvelId(), modele, champs: { ...valeursParDefaut(modele), ...champs }, alt });

// ---------- Hashtags ----------

export const HASHTAGS = {
  Marque: ["HydroGrow", "hydrogrowfr"],
  Hydroponie: ["hydroponie", "hydroponique", "cultureshorssol", "horssol", "aquaponie"],
  "Ville et local": ["agricultureurbaine", "circuitcourt", "mangerlocal", "potagerurbain", "fermeurbaine"],
  Tech: ["agtech", "IoT", "capteurs", "agriculturedeprecision", "smartfarming"],
  Projet: ["startup", "innovation", "Ydays", "coulisses"],
  Cultures: ["basilic", "salade", "fraises", "aromatiques", "microgreens"],
};

const PAR_TAG = {
  capteurs: ["capteurs", "IoT"], "tableau de bord": ["agtech"], guide: ["hydroponique"], ph: ["hydroponique"],
  ec: ["hydroponique"], eau: ["cultureshorssol"], automatisation: ["agtech", "IoT"], ia: ["agtech", "innovation"],
  maladies: ["cultureshorssol"], pompe: ["hydroponique"], température: ["capteurs"],
};

export function hashtagsPour(tags = []) {
  const s = new Set(["hydroponie"]);
  for (const t of tags) for (const h of PAR_TAG[t.toLowerCase()] ?? []) s.add(h);
  s.add("HydroGrow");
  return [...s].slice(0, 5);
}

export const APPELS = [
  "👉 hydrogrow.fr (lien en bio)",
  "📌 Enregistrez ce post pour plus tard.",
  "💬 Et vous, comment faites-vous ?",
  "🔁 Partagez-le à quelqu'un qui cultive.",
  "🌱 Suivez-nous pour voir le projet pousser.",
  "Article complet sur hydrogrow.fr (lien en bio)",
];

// ---------- Texte ----------

const nettoyer = (s) =>
  String(s ?? "")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/[*_`]/g, "")
    .replace(/\s+/g, " ")
    .trim();

const premierePhrase = (s, max = 150) => {
  const t = nettoyer(s);
  const p = t.match(/^.*?[.!?](?=\s|$)/)?.[0] ?? t;
  return p.length > max ? `${p.slice(0, max).replace(/\s+\S*$/, "")}…` : p;
};

const raccourcir = (s, max) => (s.length > max ? `${s.slice(0, max).replace(/\s+\S*$/, "")}…` : s);
const majuscule = (s) => s.charAt(0).toUpperCase() + s.slice(1);

// Coupe un titre en deux lignes équilibrées et met en vert le premier groupe porteur
function titreCouverture(titre) {
  let t = titre.includes(" : ") ? titre.split(" : ").slice(1).join(" : ") : titre;
  t = majuscule(t.trim().replace(/[.]$/, ""));
  const mots = t.split(" ");
  if (mots.length <= 2) return t;
  let coupe = 1, meilleur = Infinity;
  for (let i = 1; i < mots.length; i++) {
    const ecart = Math.abs(mots.slice(0, i).join(" ").length - mots.slice(i).join(" ").length);
    if (ecart < meilleur) (meilleur = ecart), (coupe = i);
  }
  const a = mots.slice(0, coupe), b = mots.slice(coupe);
  const n = Math.min(2, a.length);
  return `*${a.slice(0, n).join(" ")}*${a.length > n ? ` ${a.slice(n).join(" ")}` : ""}\n${b.join(" ")}`;
}

const SUR_PAR_TAG = { guide: "Guide hydroponie", capteurs: "Capteurs", ia: "Intelligence artificielle", eau: "Eau", automatisation: "Automatisation" };

// ---------- Depuis un article du blog ----------

export function depuisArticle(a, { max = 6 } = {}) {
  const sections = [];
  let courante = null;
  for (const ligne of a.corps.split(/\r?\n/)) {
    const h = ligne.match(/^##\s+(.*)/);
    if (h) sections.push((courante = { titre: nettoyer(h[1]), paras: [], puces: [] }));
    else if (courante) {
      const puce = ligne.match(/^\s*(?:[-*]|\d+\.)\s+(.*)/);
      if (puce) courante.puces.push(nettoyer(puce[1]).replace(/\s*[;,]$/, "."));
      else if (ligne.trim() && !ligne.startsWith("|") && !ligne.startsWith("#")) courante.paras.push(ligne);
    }
  }
  const utiles = sections.filter((s) => !/hydrogrow/i.test(s.titre)).slice(0, max);
  const sur = SUR_PAR_TAG[a.tags.find((t) => SUR_PAR_TAG[t])] ?? "Guide hydroponie";
  const icones = ["idee", "goutte", "courbe", "horloge", "valide", "cloche", "boitier"];

  const diapos = [
    diapo("couverture-photo", { image: a.image, sur, titre: titreCouverture(a.titre), texte: raccourcir(nettoyer(a.description), 120) }, a.imageAlt ? `${a.imageAlt}, avec le titre « ${a.titre} ».` : ""),
    ...utiles.map((s, i) => {
      const cartes = s.puces
        .slice(0, 2)
        .map((p) => {
          const [k, ...v] = p.split(/\s:\s/);
          return v.length ? `${raccourcir(k, 40)} | ${raccourcir(v.join(" : "), 110)}` : ` | ${raccourcir(p, 120)}`;
        })
        .join("\n");
      return diapo(
        "fiche",
        { sur: `Point ${i + 1} sur ${utiles.length}`, icone: icones[i % icones.length], titre: s.titre, texte: premierePhrase(s.paras.join(" "), cartes ? 130 : 220), cartes },
        `${s.titre}.`,
      );
    }),
    diapo("fin", { titre: "Le guide complet\nest sur *hydrogrow.fr*", texte: "Enregistrez ce post pour le retrouver.", pastille: "Lien en bio" }, "Rendez-vous sur hydrogrow.fr pour lire le guide complet."),
  ];

  return {
    titre: a.titre,
    diapos,
    legende: {
      texte: `${a.titre} 💧\n\n${nettoyer(a.description)}\n\n📌 Enregistrez ce post pour plus tard.\n💬 Une question ? Posez-la en commentaire.\n\nArticle complet sur hydrogrow.fr (lien en bio)`,
      hashtags: hashtagsPour(a.tags),
    },
  };
}

// ---------- Depuis un plan écrit ----------
// Blocs séparés par une ligne « --- ». Voir l'aide dans le studio.

export const EXEMPLE_PLAN = `# *3 gestes* pour un relevé fiable
> Routine
Ce qu'on fait chaque matin, à la même heure.
@ /images/blog/hydroponie-ph.webp
---
## Mesurer
> Geste 1 sur 3
icone: ph
Le pH et l'EC d'abord, puis la température de l'eau.
- Quand | Toujours à la même heure.
- Pourquoi | Pour comparer ce qui est comparable.
---
= 5,5 à 6,5 | pH
La plage de la plupart des légumes-feuilles.
---
## En *résumé*
1. Mesurer | pH, EC, température.
2. Noter | Les valeurs et l'eau ajoutée.
3. Comparer | Avec la plage de la culture.
---
" Une valeur affichée n'est utile que si l'on peut lui faire *confiance*.
— Équipe HydroGrow
---
! Gardez une *trace*,
! pas seulement un chiffre.
Enregistrez ce post pour votre prochain relevé.
[hydrogrow.fr]`;

export function depuisPlan(plan) {
  const blocs = plan.split(/^\s*---\s*$/m).map((b) => b.split(/\r?\n/).map((l) => l.trimEnd()).filter((l) => l.trim()));
  const diapos = [];
  for (const [i, l] of blocs.entries()) {
    if (!l.length) continue;
    const pris = new Set();
    const prendre = (re) => {
      const k = l.findIndex((x, j) => !pris.has(j) && re.test(x));
      if (k < 0) return null;
      pris.add(k);
      return l[k];
    };
    const tous = (re) => l.map((x, j) => (!pris.has(j) && re.test(x) ? (pris.add(j), x) : null)).filter((x) => x !== null);
    const reste = () => l.filter((_, j) => !pris.has(j)).join("\n");

    const image = prendre(/^@\s*/)?.replace(/^@\s*/, "");
    const sur = prendre(/^>\s*/)?.replace(/^>\s*/, "") ?? "";
    const icone = prendre(/^icone:\s*/i)?.replace(/^icone:\s*/i, "");
    const pastille = prendre(/^\[.*\]$/)?.slice(1, -1) ?? "";
    const h1 = prendre(/^#\s+/)?.replace(/^#\s+/, "");
    const h2 = prendre(/^##\s+/)?.replace(/^##\s+/, "");
    const chiffre = prendre(/^=\s*/)?.replace(/^=\s*/, "");
    const etapes = tous(/^\d+[.)]\s+/).map((x) => x.replace(/^\d+[.)]\s+/, ""));
    const puces = tous(/^[-*]\s+/).map((x) => x.replace(/^[-*]\s+/, ""));
    const citation = tous(/^"\s*/).map((x) => x.replace(/^"\s*/, "")).join("\n");
    const auteur = prendre(/^[—–-]{1,2}\s+/)?.replace(/^[—–-]{1,2}\s+/, "");
    const fin = tous(/^!\s*/).map((x) => x.replace(/^!\s*/, "")).join("\n");
    const texte = reste();

    if (fin) diapos.push(diapo("fin", { titre: fin, texte, pastille }));
    else if (citation) diapos.push(diapo("citation", { sur, citation, auteur: auteur ?? "Équipe HydroGrow", role: "" }));
    else if (chiffre) {
      const [c, u] = chiffre.split("|").map((x) => x.trim());
      const [t, ...tx] = texte.split("\n");
      diapos.push(diapo("chiffre", { sur, chiffre: c, unite: u ?? "", titre: t ?? "", texte: tx.join(" "), source: "" }));
    } else if (etapes.length) diapos.push(diapo("etapes", { sur, titre: h2 ?? h1 ?? texte, etapes: etapes.join("\n") }));
    else if (h1 || (i === 0 && !h2)) {
      const titre = h1 ?? texte.split("\n")[0];
      const tx = h1 ? texte : texte.split("\n").slice(1).join(" ");
      diapos.push(image ? diapo("couverture-photo", { image, sur, titre, texte: tx, pastille }) : diapo("couverture", { sur, titre, texte: tx, pastille }));
    } else if (image && !h2) diapos.push(diapo("photo", { image, legende: texte }));
    else diapos.push(diapo("fiche", { sur, icone: icone ?? "", titre: h2 ?? "", texte, cartes: puces.map((p) => (p.includes("|") ? p : ` | ${p}`)).join("\n") }));
  }
  return diapos;
}

// ---------- Légende automatique ----------

export function legendeDepuisDiapos(diapos) {
  const brut = (s) => String(s ?? "").replace(/\*/g, "").replace(/\n/g, " ").trim();
  const c = diapos[0]?.champs ?? {};
  const titre = brut(c.titre || c.citation || "");
  const points = diapos
    .slice(1, -1)
    .map((d) => brut(d.champs.titre))
    .filter(Boolean)
    .slice(0, 6);
  return [
    `${titre} 🌱`,
    brut(c.texte),
    points.length > 1 ? `Au programme :\n${points.map((p) => `· ${p}`).join("\n")}` : "",
    diapos.length > 1 ? "📌 Enregistrez ce post pour plus tard." : "",
    "👉 hydrogrow.fr (lien en bio)",
  ]
    .filter(Boolean)
    .join("\n\n");
}

export function altAuto(d) {
  const brut = (s) => String(s ?? "").replace(/\*/g, "").replace(/\n/g, " ").trim();
  const c = d.champs;
  const titre = brut(c.titre || c.citation || c.question || c.mythe || c.legende);
  const fond = { mosaique: `${c.image ? "Photo" : "Cercles concentriques"} en trois publications, partie ${PIECES[numeroPiece(c.partie)].toLowerCase()}`, "couverture-photo": "Photo de culture hydroponique", photo: "Photo", "photo-annotee": "Photo annotée", "fetes-couverture": "Photo de saison", fetes: c.visuel === "photo" ? "Photo dans une carte" : "Sapin dessiné en points", "avant-apres": `Deux photos avant / après (${brut(c.labelAvant)} et ${brut(c.labelApres)})`, equipe: `Portrait de ${brut(c.nom)}, ${brut(c.role)}`, graphique: `Graphique (${c.type ?? "courbe"}) des valeurs ${brut(c.unite)}`, app: "Carte de l'application HydroGrow", notifications: "Notifications de l'application HydroGrow", chiffre: `Chiffre clé ${brut(c.chiffre)} ${brut(c.unite)}` }[d.modele];
  // Légendes des pastilles et des loupes (CRE-06)
  const reperes = c.image && !(d.modele === "fetes" && c.visuel !== "photo") ? textesReperes(c).map((t) => brut(t).replace(/[.]$/, "")) : [];
  const detail = reperes.length ? ` Détails repérés : ${reperes.join(" ; ")}.` : "";
  return (fond ? `${fond}${titre ? `, avec le texte « ${titre} »` : ""}.` : titre ? `${titre}.` : "") + detail;
}

// ---------- Accroche (LEG-01) ----------
// L'accroche = le premier paragraphe de la légende (ce qui s'affiche avant « plus »).

export const accroche = (texte) => String(texte ?? "").split(/\n\s*\n/)[0].trim();
export function remplacerAccroche(texte, nouvelle) {
  const t = String(texte ?? "");
  if (!t.trim()) return String(nouvelle).trim();
  const parts = t.split(/(\n\s*\n)/);
  parts[0] = String(nouvelle).trim();
  return parts.join("");
}

// ---------- Orthographe et typographie locales (LEG-03) ----------
// Pas de dictionnaire complet : les fautes fréquentes, les doublons et l'espacement.
// Le correcteur du navigateur souligne le reste, et l'IA connectée peut relire (demande « relecture »).

const FAUTES = [
  [/\bmalgré qu[e']/i, "« malgré que » → « bien que »"],
  [/\bau jour d['’]aujourd['’]hui/i, "« au jour d'aujourd'hui » → « aujourd'hui »"],
  [/\bpallier à\b/i, "« pallier à » → « pallier » (sans « à »)"],
  [/\b(se|me|te|vous|nous) rappel\S* de\b/i, "« se rappeler de » → « se rappeler quelque chose »"],
  [/\bquelques? soi(en)?t\b/i, "« quelque soit » → « quel que soit »"],
  [/\bsensée?s? (être|faire|avoir)\b/i, "« sensé » → « censé » (qui doit)"],
  [/\bvoir même\b/i, "« voir même » → « voire »"],
  [/\ben terme de\b/i, "« en terme de » → « en termes de »"],
  [/\bparmis\b/i, "« parmis » → « parmi »"],
  [/\bapparament\b/i, "« apparament » → « apparemment »"],
  [/\bacceuil/i, "« acceuil » → « accueil »"],
  [/\b(re)?ceuill/i, "« ceuillir » → « cueillir »"],
  [/\bconnection\b/i, "« connection » → « connexion »"],
  [/\blanguage\b/i, "« language » → « langage »"],
  [/\boccurence/i, "« occurence » → « occurrence »"],
  [/\bprofessionel/i, "« professionel » → « professionnel »"],
  [/\bpersonel\b/i, "« personel » → « personnel »"],
  [/\baddresse/i, "« addresse » → « adresse »"],
  [/\baggrandi/i, "« aggrandir » → « agrandir »"],
  [/\binteressant/i, "« interessant » → « intéressant »"],
  [/\bdévelopement|\bdévellop/i, "« dévelopement » → « développement »"],
  [/\bsucceptible/i, "« succeptible » → « susceptible »"],
  [/\bhydroponnie/i, "« hydroponnie » → « hydroponie »"],
];
const ABREGES = /(?:^|[^\p{L}])(?:etc|ex|env|cf|vs|janv|févr|avr|juil|sept|oct|nov|déc|min|max|réf|tél|art|av|apr|p|\d+)$/iu;
const DOUBLES_PERMIS = new Set(["nous", "vous"]);

export function fautes(texte) {
  const t = String(texte ?? "").replace(/\*/g, "");
  const out = [];
  for (const [re, msg] of FAUTES) if (re.test(t)) out.push(msg);
  for (const l of t.split("\n")) {
    if (/\S {2,}\S/.test(l)) out.push("double espace");
    if (/\s[,.](?!\.)(\s|$)/.test(l)) out.push("espace avant une virgule ou un point");
    if (/\p{L},(?=\p{L})/u.test(l)) out.push("espace manquante après une virgule");
    for (const m of l.matchAll(/(\S+?)[.!?…]+\s+(\p{Ll})/gu)) {
      if (!ABREGES.test(m[1])) {
        out.push(`majuscule après un point (« ${m[2]}… »)`);
        break;
      }
    }
    const d = l.match(/(?<!\p{L})(\p{L}{2,})\s+\1(?!\p{L})/iu);
    if (d && !DOUBLES_PERMIS.has(d[1].toLowerCase())) out.push(`mot répété (« ${d[1]} ${d[1]} »)`);
  }
  return [...new Set(out)];
}

// ---------- Vérifications ----------
// Renvoie [{ niveau: "erreur" | "attention" | "conseil", texte, diapo? }]
// contexte = { autres: projets résumés (gestion.resumeListe), mesures: { contraste: { i: ratio }, petits: { i: { taille, car } }, reperes: { i: { hors, masques, flous } } } }

export const MOTS_ALARME = /\b(attention|urgent|catastrophe|danger|mourir|incroyable|révolution\w*|miracle|meilleur au monde|jamais vu)\b/i;
const EN_CAPITALES = new Set(["sur", "labelMythe", "labelRealite", "mois"]); // text-transform: uppercase dans diapo.css
const SIGLES = new Set(["EC", "PH", "IOT", "CO2", "CO₂", "LED", "IA", "UV", "PPM", "DIY", "NFT", "DWC", "HG"]);

const MARQUE = new Set(["hydrogrow", "hydrogrowfr", "hydroponie"]);
const CHAMPS_TEXTE = new Set(["texte", "zone"]);
const virgule = (x) => String(x.toFixed(1)).replace(".", ",");

export function verifier(projet, debordements = new Set(), contexte = {}) {
  const { autres = [], mesures = {}, absentes = [] } = contexte;
  const out = [];
  const add = (niveau, texte, diapo) => out.push({ niveau, texte, diapo });
  const n = projet.diapos.length;

  if (!n) add("erreur", "Le projet n'a aucune diapo.");
  if (n > 20) add("erreur", `Instagram accepte 20 images au plus par carrousel (${n} ici).`);
  const lecture = analyserLecture(projet);
  // Lexique technique (LEG-07) : une ligne par diapo, avec un bouton « Corriger » dans le studio
  const lexique = analyserLexique(projet);
  const signalerLexique = (k) => {
    const l = lexique.corrections.filter((c) => c.diapo === k);
    if (l.length) out.push({ niveau: "conseil", texte: `${k ? "Lexique technique" : "Légende, lexique technique"} : ${resumerCorrections(l)}.`, diapo: k, lexique: true });
    for (const a of lexique.alertes.filter((x) => x.diapo === k)) add("attention", `${k ? "" : "Légende : "}${a.texte}`, k);
  };
  if (projet.format === "story" && n > 1) add("conseil", "En story, chaque image est publiée séparément : pensez la pagination en conséquence.");

  projet.diapos.forEach((d, i) => {
    const c = d.champs ?? {};
    const k = i + 1;
    if (debordements.has(i)) {
      // Ajustement automatique (EDI-02) : taille du corps qui ferait tenir le contenu
      const t = mesures.ajustements?.[i];
      add("erreur", t ? `Le contenu dépasse du cadre : « Ajuster » réduit le texte à ${t} % pour qu'il tienne.` : t === 0 ? "Le contenu dépasse du cadre, même avec le texte réduit au minimum de la charte : raccourcissez le texte ou retirez une carte." : "Le contenu dépasse du cadre : raccourcissez le texte ou retirez une carte.", k);
      if (t) out.at(-1).ajuster = t;
    }
    const perdues = (MODELES[d.modele]?.champs ?? []).filter((x) => x.type === "image" && absentes.includes(c[x.id])).map((x) => `« ${c[x.id].split("/").pop()} »`);
    if (perdues.length) add("erreur", `Photo introuvable : ${perdues.join(", ")}. Choisissez-en une autre, ou restaurez-la depuis la corbeille.`, k);
    const titre = String(c.titre ?? c.citation ?? "");
    const brut = titre.replace(/\*/g, "");
    if (brut.length > 70) add("attention", `Titre long (${brut.length} caractères) : visez moins de 50 pour une lecture en un coup d'œil.`, k);
    const accents = (titre.match(/\*[^*]+\*/g) ?? []).join("").replace(/\*/g, "");
    if (accents.length > 24) add("attention", "Beaucoup de vert dans le titre : la charte garde le vert pousse rare (environ 7 %).", k);
    const tout = [...Object.values(c).filter((v) => typeof v === "string"), ...textesReperes(c)].join(" ");
    if (/!{2,}/.test(tout)) add("attention", "Ponctuation appuyée (« !! ») : le ton HydroGrow reste calme.", k);
    if (MOTS_ALARME.test(tout)) add("attention", `Mot à éviter (« ${tout.match(MOTS_ALARME)[0]} ») : expert, calme, rassurant, jamais de grandes promesses.`, k);
    // Les champs que la charte affiche de toute façon en capitales (sur-titre, étiquettes, mois) ne comptent pas
    const casse = Object.entries(c).filter(([id, v]) => typeof v === "string" && !EN_CAPITALES.has(id)).map(([, v]) => v).join(" ");
    const capitales = (casse.match(/\b[A-ZÀ-Ý]{4,}\b/g) ?? []).filter((m) => !SIGLES.has(m));
    if (capitales.length) add("attention", `Mot en capitales (« ${capitales[0]} ») : on ne crie pas.`, k);
    // Densité de lecture (LEG-05)
    const l = lecture.diapos[i];
    if (l.niveau !== "ok") add(l.niveau, `${l.couverture ? "Couverture longue à lire" : "Diapo dense"} : environ ${dureeLisible(l.secondes)} de lecture (${l.mots} mots). ${l.niveau === "attention" ? "Le lecteur risque de décrocher : r" : "R"}etirez ${l.motsEnTrop > 1 ? `${l.motsEnTrop} mots` : "un mot"} pour passer sous ${lecture.seuils[l.couverture ? "couverture" : "contenu"].conseil} s${l.couverture || n >= 20 ? "" : ", ou répartissez sur deux diapos"}.`, k);
    else if ((c.texte ?? "").length > 260) add("conseil", "Texte un peu long pour une diapo : gardez le détail pour la légende.", k);
    const champsModele = MODELES[d.modele]?.champs ?? [];
    if (!(d.modele === "fetes" && c.visuel !== "photo") && champsModele.some((f) => f.type === "image" && !f.facultatif && !c[f.id])) add("erreur", "Aucune photo choisie.", k);
    if (!d.alt) add("conseil", "Texte alternatif manquant (accessibilité).", k);
    // Repères sur la photo (CRE-06)
    const reperes = c.image && !(d.modele === "fetes" && c.visuel !== "photo") && champsModele.some((f) => f.id === "reperes") ? nettoyerReperes(c.reperes) : [];
    if (reperes.length) {
      const nums = numeros(reperes);
      const nom = (id) => { const j = reperes.findIndex((r) => r.id === id); return nums[j] ? `${nums[j]}` : "loupe"; };
      const liste = (ids) => (ids.length > 1 ? `Repères ${ids.map(nom).join(", ")}` : `Repère ${nom(ids[0])}`);
      const muets = reperes.filter((r) => r.type === "pastille" && !r.texte.trim()).map((r) => r.id);
      if (muets.length && c.reperesLegendes !== "aucune") add("attention", `${liste(muets)} sans légende : écrivez ce que montre chaque numéro.`, k);
      if (reperes.length > 5) add("conseil", `${reperes.length} repères sur la photo : 3 à 5 se lisent mieux, sinon faites deux diapos.`, k);
      const m = mesures.reperes?.[i] ?? {};
      if (m.hors?.length) add("attention", `${liste(m.hors)} hors du cadre : déplacez-le${m.hors.length > 1 ? "s" : ""} ou recadrez la photo.`, k);
      if (m.masques?.length) add("attention", `${liste(m.masques)} sous un texte de la diapo : déplacez-le${m.masques.length > 1 ? "s" : ""} ou recadrez la photo.`, k);
      if (m.flous?.length) add("conseil", `${liste(m.flous)} : détail trop agrandi pour cette photo, il sera flou. Baissez le grossissement ou prenez une image plus grande.`, k);
    }
    // Chiffre sans source (LEG-04)
    if (d.modele === "chiffre" && String(c.chiffre ?? "").trim() && !String(c.source ?? "").trim())
      add("attention", `Chiffre sans source : indiquez d'où vient « ${String(c.chiffre).replace(/\*/g, "")} » (relevés, étude, fiche technique).`, k);
    if (d.modele === "graphique" && !String(c.source ?? "").trim()) add("conseil", "Graphique sans source : précisez d'où viennent les valeurs.", k);
    if (d.modele === "mythe" && /\d/.test(String(c.realite ?? "")) && !String(c.source ?? "").trim()) add("conseil", "La réalité cite un chiffre : ajoutez une source.", k);
    if (d.modele === "sondage") {
      const nb = String(c.options ?? "").split("\n").filter((x) => x.trim()).length;
      if (nb < 2 || nb > 4) add("attention", `Un sondage Instagram propose 2 à 4 réponses (${nb} ici).`, k);
      if (projet.format !== "story" && c.affichage !== "boutons") add("conseil", "Le sticker Sondage n'existe qu'en story : passez en format story, ou choisissez « Réponses dessinées ».", k);
    }
    // Orthographe locale (LEG-03)
    const ortho = champsModele.filter((f) => CHAMPS_TEXTE.has(f.type) && !["valeurs", "plage", "echelle", "unite"].includes(f.id)).flatMap((f) => fautes(c[f.id])).concat(reperes.flatMap((r) => fautes(r.texte)));
    if (ortho.length) add("conseil", `Orthographe ou typographie : ${[...new Set(ortho)].slice(0, 3).join(" ; ")}.`, k);
    signalerLexique(k);
    // Contraste sur photo et texte trop petit pour un téléphone (mesurés sur le rendu, LEG-03)
    const ratio = mesures.contraste?.[i];
    if (ratio != null && ratio < 3) add("attention", `Texte peu lisible sur la photo (contraste ${virgule(ratio)}:1) : voile plus fort, autre cadrage ou autre photo.`, k);
    else if (ratio != null && ratio < 4.5) add("conseil", `Contraste juste sur la photo (${virgule(ratio)}:1, 4,5 conseillé) : essayez le voile « Fort » ou un autre cadrage.`, k);
    const surDecor = mesures.contrasteDecor?.[i];
    if (surDecor < 4.5) add(surDecor < 3 ? "attention" : "conseil", `${surDecor < 3 ? "Texte ou logo peu lisible" : "Contraste juste"} sur l'image de décor (${virgule(surDecor)}:1, 4,5 conseillé) : baissez son opacité ou sa taille, ou changez sa position (onglet Images IA).`, k);
    // Photo agrandie au-delà de sa définition (EDI-04)
    const res = mesures.resolution?.[i];
    if (res?.facteur > 1.25) add("attention", `Photo en basse résolution (${res.l} × ${res.h} px) : agrandie ${virgule(res.facteur)} fois, elle sera floue. Choisissez une image plus grande ou dézoomez.`, k);
    else if (res?.facteur > 1.1) add("conseil", `Photo un peu juste (${res.l} × ${res.h} px, agrandie ${virgule(res.facteur)} fois) : une image plus grande serait plus nette.`, k);
    const petit = mesures.petits?.[i];
    if (petit?.taille && petit.taille < 24) add("attention", `Texte trop petit sur mobile : ${Math.round(petit.taille)} px, soit environ ${Math.round(petit.taille * 0.36)} px sur un téléphone.`, k);
    if (petit?.car > 320) add("conseil", `Beaucoup de petit texte (${petit.car} caractères) : sur un téléphone, gardez le détail pour la légende.`, k);
  });

  if (n > 1 && !["fin", "fetes-fin"].includes(projet.diapos[n - 1]?.modele)) add("conseil", "Terminez le carrousel par une diapo « Fin » avec un appel à l'action.");

  const leg = projet.legende ?? {};
  const tags = leg.hashtags ?? [];
  const texte = leg.texte ?? "";
  const total = texte.length + tags.reduce((s, t) => s + t.length + 2, 0);
  if (!texte.trim()) add("attention", "Légende vide.");
  if (total > 2200) add("erreur", `Légende trop longue : ${total} caractères sur 2 200.`);
  if (tags.length > 30) add("erreur", `Trop de hashtags : ${tags.length} sur 30 autorisés.`);
  else if (tags.length > 5) add("conseil", `${tags.length} hashtags : Instagram recommande désormais 3 à 5 hashtags ciblés.`);
  if (texte && !/hydrogrow\.fr/i.test(texte)) add("conseil", "La légende ne renvoie pas vers hydrogrow.fr.");
  if (/#\w/.test(texte)) add("conseil", "Des hashtags sont écrits dans le texte : placez-les dans la liste dédiée.");
  if (/!{2,}/.test(texte)) add("attention", "Légende : ponctuation appuyée (« !! »), le ton HydroGrow reste calme.");
  if (MOTS_ALARME.test(texte)) add("attention", `Légende : mot à éviter (« ${texte.match(MOTS_ALARME)[0]} »).`);
  const orthoLeg = fautes(texte);
  if (orthoLeg.length) add("conseil", `Légende, orthographe ou typographie : ${orthoLeg.slice(0, 3).join(" ; ")}.`);
  signalerLexique(undefined);
  const acc = accroche(texte);
  if (acc.length > 125) add("conseil", `L'accroche (premier paragraphe) fait ${acc.length} caractères : seuls 125 s'affichent avant « plus ».`);

  // Mots-clés du sujet dans les 2 premières phrases et sur la couverture (LEG-06)
  const mc = analyserMotsCles(projet);
  if (!mc.sansObjet && n && mc.motsCles.length) {
    const absents = (ou) => mc.motsCles.filter((m) => !m[ou]).map((m) => `« ${m.mot} »`);
    const signaler = (liste, ou) => {
      if (!liste.length) return;
      // Des mots déduits automatiquement ne donnent qu'un conseil
      const niveau = !mc.auto && liste.length === mc.motsCles.length ? "attention" : "conseil";
      add(niveau, `Mot${liste.length > 1 ? "s" : ""}-clé${liste.length > 1 ? "s" : ""} ${liste.join(", ")} absent${liste.length > 1 ? "s" : ""} ${ou} : Instagram s'en sert pour classer le post${mc.auto ? " (mots déduits du sujet, à ajuster dans l'onglet Légende)" : ""}.`);
    };
    if (!mc.legendeVide) signaler(absents("legende"), "des 2 premières phrases de la légende");
    signaler(absents("couverture"), "de la couverture");
  }

  // Hashtags répétés d'un post à l'autre (LEG-02)
  const recents = autres
    .filter((a) => a.slug !== projet.slug && a.origine !== projet.slug && projet.origine !== a.slug && !(projet.mosaique && a.mosaique === projet.mosaique) && (a.hashtags ?? []).length)
    .sort((a, b) => (b.date || b.modifie || "").localeCompare(a.date || a.modifie || ""))
    .slice(0, 5);
  const cle = (l) => [...l].map((t) => t.toLowerCase()).sort().join(" ");
  const identique = tags.length > 1 && recents.find((a) => cle(a.hashtags) === cle(tags));
  if (identique) add("attention", `Mêmes hashtags que « ${identique.titre} » : variez-les d'un post à l'autre.`);
  else if (recents.length >= 3) {
    const uses = tags
      .filter((t) => !MARQUE.has(t.toLowerCase()))
      .map((t) => [t, recents.filter((a) => a.hashtags.some((h) => h.toLowerCase() === t.toLowerCase())).length])
      .filter(([, nb]) => nb >= 3);
    if (uses.length) add("conseil", `Hashtag${uses.length > 1 ? "s" : ""} déjà très utilisé${uses.length > 1 ? "s" : ""} : ${uses.map(([t, nb]) => `#${t} (${nb} des ${recents.length} derniers posts)`).join(", ")}.`);
  }
  // Mosaïque de profil (CRE-09)
  if (projet.mosaique && autres.length) {
    const l = [...autres.filter((a) => a.slug !== projet.slug), resumeListe(projet)];
    const e = etatMosaique(projet.mosaique, l, grilleProfil(l).cases);
    for (const t of e.problemes) add("attention", `Mosaïque : ${t}`);
    if (e.alignee === false) add("conseil", `Mosaïque : ${phraseAlignement(e)}`);
  }
  // Sujet trop proche d'un autre post (LEG-03)
  const proche = sujetsProches(projet, autres)[0];
  if (proche) add("conseil", `Sujet proche de « ${proche.titre} »${proche.date ? ` (${proche.date})` : ""} : mots en commun ${proche.communs.slice(0, 4).join(", ")}. Changez d'angle ou espacez les publications.`);
  return out;
}
