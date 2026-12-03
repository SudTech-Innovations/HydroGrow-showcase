import { FORMATS, ICONES, MODELES, nouvelId, riche, valeursParDefaut } from "./modeles.js";
import { APPELS, EXEMPLE_PLAN, HASHTAGS, accroche, altAuto, depuisArticle, depuisPlan, diapo, legendeDepuisDiapos, remplacerAccroche, verifier } from "./auto.js";
import { appliquer, assurerIds, difference } from "./operations.js";
import { CONTENUS, TRIS, ajouterJours, aujourdhui, decliner, diaposDuModele, episodeSuivant, filtrerProjets, grilleProfil, lundi, planning, remplirNumero, trierProjets } from "./gestion.js";
import { mesurer, tailleIdeale } from "./mesures.js";
import { apercuInstagram } from "./apercu-ig.js";
import { CONTENU_DECORS, DECORS } from "./decor.js";
import { ongletImages } from "./onglet-images.js";
import { annotateur } from "./annotateur.js";
import { MOTS_CLES_MAX, analyserLecture, analyserMotsCles, dureeLisible, nettoyerMotsCles } from "./analyse.js";
import { correspond, definitionLisible, importerFichiers, pageMedias } from "./page-medias.js";
import { ageSauvegarde, pageSauvegardes, sauvegarder } from "./page-sauvegardes.js";
import { pageStatistiques } from "./page-statistiques.js";
import { vueDates } from "./vue-dates.js";
import { vueMosaique } from "./vue-mosaique.js";
import { listeMosaiques, pieceDe, PIECES, phraseAlignement } from "./mosaique.js";
import { pageBilan } from "./page-bilan.js";
import { pageComparateur } from "./page-comparateur.js";
import { vueSujets } from "./vue-sujets.js";
import { nombre, pourcent, tauxEngagement } from "./stats.js";
import { choisirReseau, fenetreReseaux, nomReseaux, surAdaptation } from "./reseaux.js";
import { REGLES_LEXIQUE, corrigerProjet } from "./lexique.js";
import { fenetreVideo, surVideo } from "./fenetre-video.js";
import { fenetreExport, fenetreTelephone, nomPartage, surPartage } from "./publier.js";
import { $, $$, api, dateCourte, ecrireLocal, envoyer, esc, fermerModale, lireLocal, marque, ouvrirModale, svgIcone, toast, vignette } from "./outils.js";

let projet = null;
let courant = 0;
let debordements = new Set();
let mesuresDiapos = {};
let historique = [], futur = [], dernierInstantane = 0;
let autresProjets = []; // résumés de tous les projets (hashtags récents, sujets proches, déclinaisons)
let blocs = [], groupes = []; // favoris de légende (LEG-02)
let modeles = []; // mes modèles (CRE-03)

$("#modale").addEventListener("click", (e) => { if (e.target.id === "modale") fermerModale(); });


// Photos du projet ouvert qui n'existent plus : mises à la corbeille, ou retirées du dossier à la main
let absentes = [];
async function chargerAbsentes() {
  const slug = projet?.slug;
  const l = slug ? await api(`projets/${slug}/images-absentes`).catch(() => []) : [];
  if (projet?.slug !== slug || l.join() === absentes.join()) return;
  absentes = l;
  rendreVerifications();
}
async function chargerAutres() {
  autresProjets = await api("projets").catch(() => autresProjets);
}
const chargerModeles = async () => (modeles = await api("collections/modeles").catch(() => modeles));
async function chargerFavoris() {
  [blocs, groupes] = await Promise.all([api("collections/blocs"), api("collections/groupes")]).catch(() => [blocs, groupes]);
}

// ---------- Sauvegarde, synchronisation et historique ----------
// Le studio n'envoie que ses changements (opérations) : une IA ou un autre onglet peut
// modifier le même projet en même temps, le serveur fusionne et prévient tout le monde.

const CLIENT = Math.random().toString(36).slice(2, 10); // identifie cet onglet
let base = null; // dernière version connue du serveur
let file = Promise.resolve(); // les échanges avec le serveur passent un par un
const enFile = (fn) => (file = file.then(fn, fn));
const heure = () => new Date().toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });

let minuterieSauvegarde;
function sauverPlusTard() {
  $("#etat").textContent = "Modifications non enregistrées…";
  clearTimeout(minuterieSauvegarde);
  minuterieSauvegarde = setTimeout(sauver, 500);
}
function sauver() {
  clearTimeout(minuterieSauvegarde);
  return enFile(async () => {
    if (!projet || !base) return;
    const envoye = structuredClone(projet);
    const ops = difference(base, envoye);
    if (!ops.length) return ($("#etat").textContent = `Enregistré · ${heure()}`);
    try {
      const r = await api(`projets/${projet.slug}/operations`, { method: "POST", body: JSON.stringify({ ops, auteur: "humain", source: CLIENT }) });
      integrer(r.projet, envoye);
      $("#etat").textContent = `Enregistré · ${heure()}`;
    } catch (e) {
      $("#etat").textContent = `Échec de l'enregistrement : ${e.message}`;
    }
  });
}

// Intègre une version du serveur en gardant les changements locaux pas encore envoyés.
// ref = l'état à partir duquel les changements locaux sont comptés.
function integrer(serveur, ref) {
  const distantes = difference(ref, serveur);
  const locales = difference(ref, projet);
  const idCourant = projet.diapos[courant]?.id;
  base = serveur;
  projet = appliquer(serveur, locales);
  if (!distantes.length) return [];
  // L'annulation ne doit pas défaire le travail des autres : on rejoue leurs changements dans l'historique
  const rejouer = (s) => JSON.stringify(appliquer(JSON.parse(s), distantes));
  historique = historique.map(rejouer);
  futur = futur.map(rejouer);
  const i = projet.diapos.findIndex((d) => d.id === idCourant);
  courant = i >= 0 ? i : Math.max(0, Math.min(courant, projet.diapos.length - 1));
  rafraichir({ inspecteur: true, entete: true, garderFocus: true });
  return distantes;
}

// Toute modification passe par ici : instantané pour l'annulation, sauvegarde, rafraîchissement
function modifier(fn, { inspecteur = false } = {}) {
  const maintenant = Date.now();
  if (maintenant - dernierInstantane > 800) {
    historique.push(JSON.stringify(projet));
    if (historique.length > 100) historique.shift();
    futur = [];
  }
  dernierInstantane = maintenant;
  fn();
  courant = Math.max(0, Math.min(courant, projet.diapos.length - 1));
  sauverPlusTard();
  rafraichir({ inspecteur });
  signalerPlusTard();
}
function annuler() {
  if (!historique.length) return;
  futur.push(JSON.stringify(projet));
  projet = JSON.parse(historique.pop());
  dernierInstantane = 0;
  courant = Math.min(courant, projet.diapos.length - 1);
  sauverPlusTard();
  rafraichir({ inspecteur: true, entete: true });
}
function retablir() {
  if (!futur.length) return;
  historique.push(JSON.stringify(projet));
  projet = JSON.parse(futur.pop());
  dernierInstantane = 0;
  sauverPlusTard();
  rafraichir({ inspecteur: true, entete: true });
}

// ---------- Présence : ce que vous regardez, ce que font les IA ----------

let presences = [];
let ongletActif = "diapo";
let champActif = null;
function signaler() {
  const d = projet?.diapos[courant];
  fetch("/api/presence", {
    method: "POST",
    body: JSON.stringify({ qui: "humain", ia: false, projet: projet?.slug ?? null, diapo: d?.id ?? null, numero: projet ? courant + 1 : null, onglet: projet ? ongletActif : page, champ: champActif }),
  }).catch(() => {});
}
let minuteriePresence;
const signalerPlusTard = () => (clearTimeout(minuteriePresence), (minuteriePresence = setTimeout(signaler, 400)));
setInterval(signaler, 45000);
document.addEventListener("focusin", (e) => {
  const c = e.target.dataset?.champ ?? (e.target.matches?.("[data-alt]") ? "alt" : e.target.id === "legende" ? "legende" : null);
  if (c !== champActif) (champActif = c), signalerPlusTard();
});

const NOMS = { humain: "Vous", fichier: "Fichier modifié", inconnu: "Quelqu'un" };
const nom = (a) => NOMS[a] ?? a;
const activite = [];
function journal(entree) {
  activite.unshift({ ...entree, quand: Date.now() });
  activite.length = Math.min(activite.length, 50);
  if (!$("#onglet-activite").hidden) rendreActivite();
  else {
    const n = $("#nbactivite");
    n.textContent = String((Number(n.textContent) || 0) + 1);
  }
}

const DESCRIPTION_OP = {
  projet: (o) => `${o.champ} du projet`,
  legende: () => "légende",
  hashtags: () => "hashtags",
  champ: (o) => `« ${o.champ} »`,
  champs: (o) => Object.keys(o.valeurs ?? {}).map((k) => `« ${k} »`).join(", "),
  alt: () => "texte alternatif",
  modele: (o) => `modèle → ${MODELES[o.modele]?.nom ?? o.modele}`,
  ajouter: (o) => `ajout d'une diapo ${MODELES[o.modele]?.nom ?? ""}`,
  plan: () => "ajout de diapos depuis un plan",
  supprimer: () => "suppression d'une diapo",
  deplacer: () => "déplacement d'une diapo",
  ordre: () => "nouvel ordre des diapos",
  variantes: (o) => `${(o.valeur ?? []).length} accroche(s) proposée(s)`,
  demander: (o) => `demande à l'IA (${o.type})`,
  traiter: () => "demande traitée",
  prompt: () => "prompt d'image",
  "retirer-prompt": () => "prompt d'image supprimé",
};

function rendreActivite() {
  $("#nbactivite").textContent = "";
  const num = (id) => {
    const i = projet?.diapos.findIndex((d) => d.id === id);
    return i >= 0 ? i + 1 : null;
  };
  $("#onglet-activite").innerHTML = `
    <p class="aide-onglet">Ce que les autres éditeurs (une IA, un autre onglet) changent dans le projet, en direct. Une IA connectée au studio apparaît en haut de l'écran.</p>
    ${presences.filter((p) => p.ia).length ? "" : `<p class="vide">Aucune IA connectée. Voir <code>instagram/studio/IA.md</code>.</p>`}
    ${activite.length ? `<ul class="journal">${activite
      .map((a) => {
        const details = (a.ops ?? []).map((o) => {
          const n = num(o.diapo ?? o.id);
          return `<li${n ? ` data-aller="${n - 1}"` : ""}>${n ? `Diapo ${n} : ` : ""}${esc((DESCRIPTION_OP[o.op] ?? (() => o.op))(o))}</li>`;
        });
        return `<li><div><b>${esc(nom(a.auteur))}</b><time>${new Date(a.quand).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}</time></div><p>${esc(a.texte ?? "")}</p>${details.length ? `<ul>${details.slice(0, 12).join("")}${details.length > 12 ? `<li>… et ${details.length - 12} de plus</li>` : ""}</ul>` : ""}</li>`;
      })
      .join("")}</ul>` : ""}`;
}

function rendrePresences() {
  const ia = presences.filter((p) => p.ia);
  $("#presences").innerHTML = ia
    .map((p) => {
      const ici = projet && p.projet === projet.slug;
      const n = ici && p.diapo ? projet.diapos.findIndex((d) => d.id === p.diapo) + 1 : 0;
      const ou = n ? ` · diapo ${n}` : p.projet && !ici ? ` · sur « ${p.projet} »` : "";
      return `<span class="presence" title="${esc(p.activite || "Connecté au studio")}"><i></i><b>${esc(p.qui)}</b><span>${esc(p.activite ? ` · ${p.activite}` : "")}${esc(ou)}</span></span>`;
    })
    .join("");
  // Repère sur la vignette où travaille une IA
  $$("#liste > li").forEach((li) => {
    const p = ia.find((x) => x.projet === projet?.slug && x.diapo === li.dataset.id);
    li.classList.toggle("ia-ici", !!p);
    if (p) li.dataset.qui = p.qui;
  });
}

// Le fichier d'un projet a pris le nom de son nouveau titre (GES-10) : rien d'autre n'a changé
function suivreNom({ slug, nouveau }) {
  nomPartage(slug, nouveau);
  nomReseaux(slug, nouveau);
  if (!projet) return;
  const suivre = (p) => {
    if (p?.slug === slug) p.slug = nouveau;
    if (p?.origine === slug) p.origine = nouveau;
    return p;
  };
  suivre(projet);
  suivre(base);
  historique = historique.map((s) => JSON.stringify(suivre(JSON.parse(s))));
  futur = futur.map((s) => JSON.stringify(suivre(JSON.parse(s))));
  if (projet.slug === nouveau) history.replaceState(null, "", `/?projet=${nouveau}`);
}

function ecouter() {
  const es = new EventSource("/api/evenements");
  let rafraichirAccueil;
  es.onmessage = (m) => {
    const e = JSON.parse(m.data);
    if (e.type === "presence") return (presences = e.presences), rendrePresences();
    if (e.type === "message") {
      journal({ auteur: e.auteur, texte: e.texte });
      return toast(`${nom(e.auteur)} : ${e.texte}`, e.projet && e.projet !== projet?.slug ? { libelle: "Ouvrir", fn: () => ouvrir(e.projet) } : null, 8000);
    }
    if (e.type === "statistiques" && projet) return chargerStats().then(remplirLiens);
    if (e.type === "collection" && e.nom === "series") api("collections/series").then((l) => ((series = l), remplirLiens()), () => {});
    if (e.type === "collection" && (e.nom === "blocs" || e.nom === "groupes")) chargerFavoris().then(() => projet && !$("#onglet-legende").hidden && rendreLegende());
    if (e.type === "partage") return surPartage(e);
    if (e.type === "video") return surVideo(e, async (slug) => {
      if (projet?.slug !== slug) await ouvrir(slug);
      await fenetreVideo(projet, { sauver });
    });
    if (e.type === "adaptation") return surAdaptation(e, async (slug, reseau) => {
      if (projet?.slug !== slug) await ouvrir(slug);
      await ouvrirReseaux();
      choisirReseau(reseau);
    });
    if (e.type === "import") {
      if (e.auteur !== "humain") toast(`${nom(e.auteur)} : ${e.message}`, null, 8000);
      chargerFavoris();
      chargerModeles();
      api("collections/series").then((l) => (series = l), () => {});
      // Tout a changé : le projet ouvert n'est plus celui du disque, on ne l'enregistre pas
      if (e.mode === "remplacer" && projet) {
        projet = base = null;
        clearTimeout(minuterieSauvegarde);
        fermerModale();
        toast("Les données du studio viennent d'être remplacées par celles d'une sauvegarde", null, 8000);
        return accueil();
      }
    }
    if (e.type === "collection" && e.nom === "modeles" && projet) return chargerModeles().then(() => rechargerModeles?.());
    if (e.type === "groupes" && projet) chargerGroupes();
    if (e.type === "collection" && e.nom === "comparaisons" && e.auteur !== "humain" && /^\d/.test(e.message)) toast(`${nom(e.auteur)} : ${e.message}`, page === "comparateur" && !projet ? null : { libelle: "Comparer", fn: () => accueil("comparateur") }, 8000);
    if (e.type === "collection" && e.nom === "bilans" && e.auteur !== "humain" && e.message?.startsWith("a rédigé")) toast(`${nom(e.auteur)} ${e.message}`, page === "bilan" && !projet ? null : { libelle: "Voir", fn: () => accueil("bilan") }, 8000);
    if (e.type === "collection" && e.nom === "medias") rechargerMediatheque?.(), projet && chargerAbsentes();
    if (e.type === "renomme") {
      suivreNom(e);
      if (projet) return Promise.all([chargerAutres(), chargerStats()]).then(remplirLiens);
    }
    if (e.type === "deplace" && projet && e.slug === projet.slug) {
      projet.groupe = e.groupe;
      if (base) base.groupe = e.groupe;
      remplirGroupeProjet();
      if (e.auteur !== "humain") toast(`${nom(e.auteur)} a ${e.groupe ? `rangé ce projet dans « ${e.groupe} »` : "sorti ce projet de son groupe"}`, null, 4000);
      return;
    }
    if (e.type === "nouveau" && e.auteur !== "humain") {
      journal({ auteur: e.auteur, texte: `a créé le projet « ${e.titre} »` });
      toast(`${nom(e.auteur)} a créé « ${e.titre} »`, { libelle: "Ouvrir", fn: () => ouvrir(e.slug) }, 8000);
    }
    if (e.type === "supprime" && e.slug !== projet?.slug && e.auteur !== "humain") toast(`${nom(e.auteur)} a mis « ${e.titre} » à la corbeille`, { libelle: "Restaurer", fn: () => restaurerCorbeille(e.slug) }, 12000);
    if (!projet) {
      // Accueil : la liste suit les créations et modifications des autres
      clearTimeout(rafraichirAccueil);
      rafraichirAccueil = setTimeout(() => !projet && !$("#accueil").hidden && accueil(), 300);
      return;
    }
    if (e.slug !== projet.slug) {
      if (e.type === "projet" || e.type === "nouveau" || e.type === "supprime") (clearTimeout(rafraichirAccueil), (rafraichirAccueil = setTimeout(() => chargerAutres().then(remplirLiens), 500)));
      return;
    }
    if (e.type === "supprime") {
      projet = null;
      fermerModale();
      toast(`${nom(e.auteur)} ${e.auteur === "humain" ? "avez" : "a"} mis ce projet à la corbeille`, { libelle: "Restaurer", fn: () => restaurerCorbeille(e.slug) }, 12000);
      return accueil();
    }
    if (e.type === "projet" && e.source !== CLIENT) {
      enFile(async () => {
        const serveur = await api(`projets/${e.slug}`).catch(() => null);
        if (!serveur || !projet || serveur.slug !== projet.slug) return;
        const distantes = integrer(serveur, base);
        if (!distantes.length) return;
        const touchees = new Set(distantes.map((o) => o.diapo ?? o.id).filter(Boolean));
        $$("#liste > li").forEach((li) => touchees.has(li.dataset.id) && li.classList.add("ia-modif"));
        journal({ auteur: e.auteur, texte: e.message || "a modifié le projet.", ops: distantes });
        if (e.auteur !== "humain") toast(`${nom(e.auteur)} : ${e.message || "projet modifié"}`, null, 4000);
      });
    }
  };
}

// ---------- Accueil : recherche, grille, calendrier, banque d'idées ----------

const STATUTS = { idee: "Idée", brouillon: "Brouillon", pret: "Prêt", publie: "Publié" };
const ABREV = { portrait: "4:5", carre: "1:1", story: "Story" };
const vue = { mode: lireLocal("vue", "liste"), cal: lireLocal("cal", "mois"), ref: aujourdhui(), q: "", statut: "tous", format: "tous", hashtag: "", serie: "toutes", tri: lireLocal("tri", "date"), groupe: lireLocal("groupe", "tous") };
let listeAccueil = [], series = [], idees = [], reglagesStudio = { rythme: 2 };
let themes = [], datesPerso = []; // thèmes (GES-11) et dates clés ajoutées (GES-12)
let nbCorbeille = 0, nbMedias = 0, nbComparaisons = 0;
let page = "accueil"; // page affichée hors de l'éditeur : voir PAGES
let groupesStudio = []; // groupes de publications (GES-06) : les sous-dossiers de instagram/projets

// ---------- Pages du studio (GES-07) ----------
// Une barre latérale, une page par usage. L'éditeur prend toute la fenêtre ; on en revient à la
// page d'où l'on vient.

const trait = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const PAGES = {
  accueil: { nom: "Accueil", icone: trait('<path d="M4 11l8-7 8 7v8a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 19z"/><path d="M10 20.5v-6h4v6"/>'), construire: construireTableau, rendre: () => (rendreTableau(), rendreRappel()) },
  projets: { nom: "Projets", icone: trait('<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>'), nb: () => listeAccueil.filter((p) => !p.archive).length, construire: construireProjets, rendre: () => (rendreGroupes(), rendreFiltres(), rendreResultats()) },
  idees: { nom: "Idées", icone: trait('<path d="M9 18h6M10 21h4"/><path d="M8.6 15.5a6.5 6.5 0 1 1 6.8 0V18H8.6z"/>'), nb: () => idees.length, construire: (el) => (el.innerHTML = `<div id="idees" class="page-idees"></div>`), rendre: rendreIdees },
  medias: { nom: "Médias", icone: trait('<rect x="3" y="4.5" width="18" height="15" rx="2.5"/><circle cx="8.5" cy="10" r="1.6"/><path d="M4 17l5-4.500 3.500 3 3-2.500 4.500 4"/>'), nb: () => nbMedias, construire: (el) => medias.construire(el), rendre: () => medias.charger() },
  modeles: { nom: "Modèles", icone: trait('<rect x="3.5" y="3.5" width="17" height="6" rx="1.5"/><rect x="3.5" y="13" width="7" height="7.5" rx="1.5"/><rect x="14" y="13" width="6.5" height="7.5" rx="1.5"/>'), nb: () => modeles.length, construire: construireModeles, rendre: rendreModeles },
  // Dans la barre latérale seulement s'il y a une comparaison en cours (CRE-10)
  comparateur: { nom: "Comparateur", icone: trait('<rect x="3" y="5" width="7.500" height="14" rx="1.500"/><rect x="13.500" y="5" width="7.500" height="14" rx="1.500"/>'), nb: () => nbComparaisons, cachee: () => !nbComparaisons && page !== "comparateur", construire: (el) => comparateur.construire(el), rendre: () => comparateur.charger() },
  statistiques: { nom: "Statistiques", icone: trait('<path d="M4 4v16h16"/><path d="M8 16v-4M12.500 16V8M17 16v-6"/>'), construire: (el) => statistiques.construire(el), rendre: () => statistiques.charger() },
  // S'ouvre depuis Statistiques (PUB-08)
  bilan: { nom: "Bilan mensuel", icone: trait('<rect x="5" y="3.500" width="14" height="17" rx="2"/><path d="M9 8h6M9 16.500v-3M12 16.500V12M15 16.500v-2"/>'), cachee: () => page !== "bilan", construire: (el) => bilan.construire(el), rendre: () => bilan.charger() },
  sauvegardes: { nom: "Sauvegardes", icone: trait('<rect x="3.5" y="4" width="17" height="5" rx="1.5"/><path d="M5 9v9a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V9M12 11.500v5.500M9.500 14.500L12 17l2.500-2.500"/>'), bas: true, construire: (el) => sauvegardes.construire(el), rendre: () => sauvegardes.charger() },
  corbeille: { nom: "Corbeille", icone: trait('<path d="M4 7h16M9 7V4.5h6V7M6 7l1 13h10l1-13M10 11v5M14 11v5"/>'), nb: () => nbCorbeille, bas: true, construire: construireCorbeille, rendre: rendreCorbeille },
};
const CREATIONS = [
  ["article", "idee", "Depuis un article", "Un article du blog devient un carrousel et sa légende."],
  ["comparateur", "", "Comparateur", "Plusieurs versions d'un même sujet, à comparer avant de créer."],
  ["plan", "courbe", "Depuis un plan écrit", "Écrivez le fond, le studio met en page."],
  ["carrousel", "cube", "Carrousel vierge", "Couverture, une fiche et une fin, à remplir."],
  ["unique", "soleil", "Post unique", "Une seule image : annonce, photo, chiffre clé."],
  ["mosaique", "ville", "Mosaïque de profil", "Un grand visuel découpé en trois publications."],
  ["story", "wifi", "Story", "1080 × 1920, avec les zones sûres d'Instagram."],
  ["serie", "calendrier", "Épisode de série", "Le numéro suivant d'un rendez-vous régulier."],
  ["modele", "valide", "Depuis mes modèles", "Repartir d'une diapo ou d'un carrousel enregistré."],
];
const sauvegardes = pageSauvegardes();
const statistiques = pageStatistiques({ ouvrir: (slug) => ouvrir(slug), bilan: () => accueil("bilan") });
const bilan = pageBilan({ ia: () => presences.find((p) => p.ia), statistiques: () => accueil("statistiques") });
const dates = vueDates({ donnees: () => ({ perso: datesPerso, masquees: reglagesStudio.datesMasquees ?? [], idees, projets: listeAccueil }), creerPost: ({ titre, date }) => creer({ titre, date, diapos: [diapo("couverture", { titre }), diapo("fiche", { titre: "Premier point" }), diapo("fin")] }) });
const sujets = vueSujets({ donnees: () => ({ projets: listeAccueil, themes, idees }), redessiner: () => rendreResultats() });
const mosaiques = vueMosaique({ choisirImage: (actuelle, fn) => choisirImage(actuelle, fn), projets: () => listeAccueil, groupe: () => groupeCourant(), source: CLIENT });
const comparateur = pageComparateur({ ia: () => presences.find((p) => p.ia), ouvrir: (slug) => ouvrir(slug), groupe: () => groupeCourant(), source: CLIENT, redessiner: (n) => { if (n !== nbComparaisons) (nbComparaisons = n), rendreNav(); } });
const medias = pageMedias({ choisirImage: (actuelle, fn) => choisirImage(actuelle, fn) });

function rendreNav() {
  const nav = $("#nav");
  const bouton = ([k, p]) => `<button data-page="${k}" title="${p.nom}"${k === page ? ' aria-current="page"' : ""}>${p.icone}<span>${p.nom}</span>${p.nb?.() ? `<span class="nb">${p.nb()}</span>` : ""}</button>`;
  if (!$("#nav-pages", nav))
    nav.innerHTML = `<button class="marque" data-page="accueil" title="Accueil du studio"><img src="/images/logo-icon.svg" alt=""><span>Studio <b>Instagram</b></span></button>
      <div class="nav-creer"><button class="btn principal plein" id="creer" aria-haspopup="menu" aria-expanded="false" aria-label="Créer"><i>+</i><span>Créer</span></button>
        <div id="menu-creer" role="menu" hidden>${CREATIONS.map(([k, ic, nom, aide]) => `<button role="menuitem" data-creer="${k}"><span class="ic">${k === "comparateur" ? PAGES.comparateur.icone : svgIcone(ic)}</span><span><b>${nom}</b><small>${aide}</small></span></button>`).join("")}</div></div>
      <div id="nav-pages"></div><div id="nav-bas"></div>`;
  const focus = document.activeElement?.closest?.("#nav-pages, #nav-bas") ? document.activeElement.dataset.page : null;
  $("#nav-pages", nav).innerHTML = Object.entries(PAGES).filter(([, p]) => !p.bas && !p.cachee?.()).map(bouton).join("");
  $("#nav-bas", nav).innerHTML = Object.entries(PAGES).filter(([, p]) => p.bas).map(bouton).join("");
  if (focus) $(`[data-page="${focus}"]:not(.marque)`, nav)?.focus();
}
function menuCreer(ouvert, { focus = false } = {}) {
  const m = $("#menu-creer");
  if (!m || m.hidden === !ouvert) return;
  m.hidden = !ouvert;
  $("#creer").setAttribute("aria-expanded", String(ouvert));
  if (ouvert) $("button", m).focus();
  else if (focus) $("#creer").focus();
}

async function accueil(cible) {
  if (projet) await sauver();
  projet = null;
  base = null;
  if (PAGES[cible]) page = cible;
  history.replaceState(null, "", page === "accueil" ? "/" : `/?page=${page}`);
  document.title = `${page === "accueil" ? "" : `${PAGES[page].nom} · `}Studio Instagram · HydroGrow`;
  $("#editeur").hidden = true;
  $(".barre-projet").hidden = true;
  $('[data-action="exporter"]').hidden = $('[data-action="telephone"]').hidden = true;
  $("#etat").textContent = "";
  document.body.classList.add("hors-editeur");
  $("#nav").hidden = false;
  const el = $("#accueil");
  el.hidden = false;
  // Une page neuve à chaque changement : ses écouteurs partent avec elle
  if ($("#page", el)?.dataset.page !== page) {
    el.classList.remove("mode-profil");
    el.innerHTML = `<div id="page" data-page="${page}"><p class="charge">Chargement…</p></div>`;
    el.scrollTop = 0;
  }
  rendreNav();
  signalerPlusTard();
  rendrePresences();
  const voulue = page;
  let g, c, cm, im, cp;
  [listeAccueil, series, idees, reglagesStudio, themes, datesPerso, g, c, cm, im, cp] = await Promise.all([
    api("projets"), api("collections/series"), api("collections/idees"), api("reglages"), api("collections/themes"), api("collections/dates"), api("groupes").catch(() => ({ groupes: [] })),
    api("corbeille").catch(() => []), api("medias/corbeille").catch(() => []), api("images").catch(() => ({ medias: [] })), api("comparaisons").catch(() => []), chargerModeles(),
  ]);
  nbComparaisons = cp.length;
  supprimes = { projets: c, medias: cm };
  nbCorbeille = c.length + cm.length;
  nbMedias = im.medias.length;
  groupesStudio = g.groupes;
  autresProjets = listeAccueil;
  if (projet || page !== voulue) return; // la personne est déjà ailleurs
  const zone = $("#page", el);
  if (!zone.dataset.pret) {
    zone.innerHTML = "";
    PAGES[page].construire(zone);
    zone.dataset.pret = "1";
  }
  rendreNav();
  await PAGES[page].rendre();
}

$("#nav").addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  if (b.id === "creer") return menuCreer($("#menu-creer").hidden);
  menuCreer(false);
  if (b.dataset.creer) return lancerCreation(b.dataset.creer);
  if (b.dataset.page) accueil(b.dataset.page);
});
document.addEventListener("click", (e) => !e.target.closest(".nav-creer, [data-ouvrir-creer]") && menuCreer(false));
$("#nav").addEventListener("keydown", (e) => {
  if ($("#menu-creer").hidden) return;
  const l = $$("#menu-creer button");
  if (e.key === "Escape") menuCreer(false, { focus: true });
  if (e.key === "ArrowDown" || e.key === "ArrowUp") {
    e.preventDefault();
    l[(l.indexOf(document.activeElement) + (e.key === "ArrowDown" ? 1 : l.length - 1)) % l.length].focus();
  }
});

// ---------- Accueil : ce qui sort bientôt, ce qui reste à finir ----------

const champIdee = `<input id="idee-nouvelle" placeholder="Une idée de post, puis Entrée" maxlength="200" aria-label="Nouvelle idée">`;
function construireTableau(el) {
  el.innerHTML = `<div id="rappel-sauvegarde"></div><div id="tableau"></div>
    <section class="bloc-accueil"><h2>Noter une idée</h2><div class="noter-idee">${champIdee}</div><div id="idees-lien"></div></section>`;
}
const quandPost = (d) => {
  const n = Math.round((Date.parse(d) - Date.parse(aujourdhui())) / 864e5);
  return n === 0 ? "aujourd'hui" : n === 1 ? "demain" : n < 7 ? dateCourte(d, { weekday: "long" }) : `le ${dateCourte(d, { day: "numeric", month: "long" })}`;
};
const pastilleStatut = (p) => `<span class="statut statut-${p.statut}">${STATUTS[p.statut] ?? p.statut}</span>`;

function rendreTableau() {
  const el = $("#tableau");
  if (!el) return;
  const auj = aujourdhui();
  const actifs = listeAccueil.filter((p) => !p.archive);
  const parDate = (a, b) => (a.date || "9999").localeCompare(b.date || "9999") || a.titre.localeCompare(b.titre, "fr", { numeric: true });
  const aVenir = actifs.filter((p) => p.statut !== "publie" && p.date >= auj).sort(parDate);
  const retard = actifs.filter((p) => p.statut !== "publie" && p.date && p.date < auj).sort(parDate);
  const suivant = aVenir[0];
  const memeJour = suivant ? aVenir.filter((p) => p.date === suivant.date).length - 1 : 0;
  const afinir = actifs.filter((p) => ["brouillon", "idee"].includes(p.statut) && !retard.includes(p) && p !== suivant).sort(parDate);
  const carteLigne = (p, note) => `<button class="ligne-post" data-ouvrir="${p.slug}"><span class="ligne-mini">${miniature(p, 52)}</span><span class="ligne-texte"><b>${esc(p.titre)}</b><span>${pastilleStatut(p)}<span>${note}</span></span></span></button>`;
  el.innerHTML = `
    <h1>${suivant ? `Prochaine publication : <i>${quandPost(suivant.date)}</i>` : "Rien de prévu pour l'instant"}</h1>
    ${suivant
      ? `<div class="prochain">
          <button class="prochain-mini" data-ouvrir="${suivant.slug}" aria-label="Ouvrir ${esc(suivant.titre)}">${miniature(suivant, 150)}</button>
          <div><h2>${esc(suivant.titre)}</h2>
            <p class="projet-meta">${pastilleStatut(suivant)}<span>${dateCourte(suivant.date, { weekday: "long", day: "numeric", month: "long" })}</span><span>${ABREV[suivant.format] ?? ""} · ${suivant.diapos} diapo${suivant.diapos > 1 ? "s" : ""}</span>${memeJour ? `<span>et ${memeJour} autre${memeJour > 1 ? "s" : ""} le même jour</span>` : ""}</p>
            <div class="prochain-actions">${suivant.statut === "pret" ? `<button class="btn principal" data-telephone="${suivant.slug}">Envoyer au téléphone</button><button class="btn" data-ouvrir="${suivant.slug}">Ouvrir</button>${suivant.date === auj ? `<button class="btn" data-publie="${suivant.slug}">Marquer comme publié</button>` : ""}` : `<button class="btn principal" data-ouvrir="${suivant.slug}">Terminer ce post</button>`}</div></div></div>`
      : `<p class="vide">Aucun post à venir n'a de date. <button class="btn" data-aller-vue="calendrier">Ouvrir le calendrier</button> <button class="btn" data-ouvrir-creer>Créer un post</button></p>`}
    ${retard.length ? `<section class="bloc-accueil"><h2>Date passée, pas encore publié</h2><div class="lignes-posts">${retard.map((p) => `<div class="ligne-retard">${carteLigne(p, dateCourte(p.date, { day: "numeric", month: "long" }))}<button class="btn petit" data-publie="${p.slug}">Marquer comme publié</button></div>`).join("")}</div></section>` : ""}
    <section class="bloc-accueil"><div class="bloc-tete"><h2>Les 7 prochains jours</h2><button class="btn lien" data-aller-vue="calendrier">Calendrier</button></div>
      <div class="semaine">${[0, 1, 2, 3, 4, 5, 6]
        .map((k) => {
          const d = ajouterJours(auj, k);
          const posts = actifs.filter((p) => p.date === d).sort(parDate);
          return `<div class="jour${k ? "" : " auj"}" data-date="${d}"><span class="jour-num">${k ? dateCourte(d, { weekday: "short", day: "numeric" }) : "Aujourd'hui"}</span>${posts.map((p) => `<button class="puce-cal statut-${p.statut}" draggable="true" data-ouvrir="${p.slug}" data-glisser="${p.slug}" title="${esc(p.titre)} · ${STATUTS[p.statut] ?? ""}"><span><i>${ABREV[p.format] ?? ""}</i>${esc(p.titre)}</span></button>`).join("") || `<span class="libre">Libre</span>`}</div>`;
        })
        .join("")}</div></section>
    ${afinir.length ? `<section class="bloc-accueil"><div class="bloc-tete"><h2>À terminer</h2>${afinir.length > 6 ? `<button class="btn lien" data-aller-vue="brouillons">Voir les brouillons</button>` : ""}</div><div class="lignes-posts">${afinir.slice(0, 6).map((p) => carteLigne(p, p.date ? dateCourte(p.date, { weekday: "short", day: "numeric", month: "short" }) : "Sans date")).join("")}</div></section>` : ""}`;
  $("#idees-lien").innerHTML = idees.length ? `<button class="btn lien" data-aller-vue="idees">Voir ${idees.length > 1 ? `vos ${idees.length} idées` : "votre idée"}</button>` : "";
}

// Rappel après 7 jours sans sauvegarde (GES-09)
async function rendreRappel() {
  const e = await api("sauvegardes").catch(() => null);
  const el = $("#rappel-sauvegarde");
  if (!el || !e) return;
  el.innerHTML = e.rappel ? `<div class="med-avis"><span>${e.derniere ? `Dernière sauvegarde du studio : ${ageSauvegarde(e.jours)}.` : "Le studio n'a pas encore été sauvegardé."} L'historique et la corbeille ne sont que sur cet ordinateur.</span><button class="btn petit">Sauvegarder maintenant</button></div>` : "";
  const b = $("button", el);
  if (b) b.onclick = async () => {
    b.disabled = true;
    b.textContent = "Sauvegarde en cours…";
    await sauvegarder().then(() => toast("Sauvegarde créée et téléchargée"), (err) => toast(err.message, null, 6000));
    rendreRappel();
  };
}

function allerVue(v) {
  if (v === "idees") return accueil("idees");
  vue.mode = v === "calendrier" ? "calendrier" : "liste";
  ecrireLocal("vue", vue.mode);
  if (v === "brouillons") (vue.statut = "brouillon"), (vue.groupe = "tous");
  accueil("projets");
}

async function marquerPublie(slug) {
  const p = listeAccueil.find((x) => x.slug === slug);
  if (!p) return;
  const avant = p.statut;
  const poser = (valeur) => envoyer(`projets/${slug}/operations`, "POST", { ops: [{ op: "projet", champ: "statut", valeur }], source: CLIENT, message: `Statut : ${STATUTS[valeur]}.` });
  try {
    await poser("publie");
    p.statut = "publie";
    rendreTableau();
    toast(`« ${p.titre} » marqué comme publié`, { libelle: "Annuler", fn: () => poser(avant).catch((e) => toast(e.message)) }, 6000);
  } catch (e) {
    toast(e.message);
  }
}

// ---------- Projets : recherche, grille, calendrier, profil ----------

let filtresOuverts = false;
const nbFiltres = () => [vue.format !== "tous", !!vue.hashtag, vue.serie !== "toutes", vue.statut !== "tous"].filter(Boolean).length;
function construireProjets(el) {
  el.innerHTML = `
    <div class="page-tete"><h1>Projets <span id="nb-projets" class="compte"></span></h1>
      <div class="vues"><button class="puce" data-vue="liste">Grille</button><button class="puce" data-vue="calendrier">Calendrier</button><button class="puce" data-vue="profil" title="Les couvertures côte à côte, comme sur le profil Instagram">Profil</button><button class="puce" data-vue="sujets" title="La part de chaque thème dans vos publications">Sujets</button></div></div>
    <div class="recherche">
      <input id="recherche" type="search" placeholder="Rechercher un titre, un texte, un #hashtag…" value="${esc(vue.q)}" aria-label="Rechercher">
      <button class="btn" id="bouton-filtres" aria-controls="panneau-filtres"></button>
    </div>
    <div id="panneau-filtres" class="panneau-filtres" hidden>
      <div class="filtres statuts">${["tous", ...Object.keys(STATUTS)].map((s) => `<button class="puce" data-filtre="${s}">${s === "tous" ? "Tous les statuts" : STATUTS[s]}</button>`).join("")}<span id="rangement" class="rangement"></span></div>
      <div class="recherche">
        <select id="f-format" aria-label="Format"><option value="tous">Tous formats</option>${Object.entries(FORMATS).map(([k, f]) => `<option value="${k}">${f.nom.split(" · ")[0]}</option>`).join("")}</select>
        <select id="f-hashtag" aria-label="Hashtag"></select>
        <select id="f-serie" aria-label="Série"></select>
        <select id="f-tri" aria-label="Tri">${Object.entries(TRIS).map(([k, n]) => `<option value="${k}">${n}</option>`).join("")}</select>
        <button class="btn lien" id="effacer-filtres">Effacer les filtres</button>
      </div>
    </div>
    <div id="groupes-barre" class="groupes-barre"></div>
    <div id="resultats"></div>`;
  $("#f-format").value = vue.format;
  $("#f-tri").value = vue.tri;
  filtresOuverts = nbFiltres() > 0;
}
function rendreBoutonFiltres() {
  const n = nbFiltres();
  $("#panneau-filtres").hidden = !filtresOuverts;
  $("#bouton-filtres").setAttribute("aria-expanded", String(filtresOuverts));
  $("#bouton-filtres").innerHTML = `Filtres et tri${n ? ` <span class="nb">${n}</span>` : ""}`;
  $("#effacer-filtres").hidden = !n;
}

// ---------- Groupes de publications (GES-06) ----------
// Chaque groupe est un dossier de instagram/projets ; on y range un projet en glissant sa
// carte sur le groupe, ou depuis le menu « Groupe » de l'éditeur.

const DOSSIER = '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>';
const icDossier = `<svg class="ic-dossier" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round">${DOSSIER}</svg>`;

function rendreGroupes() {
  const el = $("#groupes-barre");
  if (!el) return;
  if (vue.groupe !== "tous" && vue.groupe !== "" && !groupesStudio.some((g) => g.nom === vue.groupe)) vue.groupe = "tous";
  if (vue.groupe === "" && !groupesStudio.length) vue.groupe = "tous";
  const actifs = listeAccueil.filter((p) => !p.archive);
  const n = (nom) => actifs.filter((p) => (p.groupe ?? "") === nom).length;
  const puce = (val, libelle, nb) =>
    `<button class="puce groupe" data-groupe="${esc(val)}" data-groupe-cible="${esc(val)}" aria-pressed="${vue.groupe === val}" title="Glissez une carte ici pour ${val ? `la ranger dans « ${esc(val)} »` : "la sortir de son groupe"}">${libelle}<span class="nb">${nb}</span></button>`;
  const choisi = vue.groupe && vue.groupe !== "tous";
  el.innerHTML = `
    <button class="puce groupe" data-groupe="tous" aria-pressed="${vue.groupe === "tous"}">Tous les projets<span class="nb">${actifs.length}</span></button>
    ${groupesStudio.map((g) => puce(g.nom, `${icDossier}${esc(g.nom)}`, n(g.nom))).join("")}
    ${groupesStudio.length ? puce("", "Sans groupe", n("")) : ""}
    <button class="puce groupe ajout" data-groupe-nouveau title="Crée un dossier dans instagram/projets">+ Groupe</button>
    ${choisi ? `<span class="groupe-outils"><button class="btn lien" data-groupe-renommer>Renommer</button><button class="btn lien" data-groupe-supprimer>Supprimer le groupe</button></span>` : ""}
    ${groupesStudio.length && vue.mode !== "calendrier" ? `<span class="groupe-aide">Glissez une carte sur un groupe pour l'y ranger.</span>` : ""}`;
}

function choisirGroupe(nom) {
  vue.groupe = nom;
  ecrireLocal("groupe", nom);
  rendreGroupes();
  rendreResultats();
}

// Création ou renommage ; avec `ranger`, le projet indiqué est rangé dans le nouveau groupe
function fenetreGroupe({ ancien = null, ranger = null, ensuite = null } = {}) {
  const corps = ouvrirModale(ancien ? "Renommer le groupe" : "Nouveau groupe", `
    <form class="form-groupe">
      <label>Nom du groupe<input name="nom" value="${esc(ancien ?? "")}" maxlength="60" required placeholder="Ex. Série d'hiver, Coulisses…"></label>
      <p class="aide-plan">Le groupe est un vrai dossier de <code>instagram/projets</code>. ${ancien ? "Le dossier est renommé sur le disque, avec les projets qu'il contient." : "Les fichiers des projets que vous y rangez y sont déplacés."}</p>
      <div class="actions-modale"><button type="button" class="btn" data-fermer>Annuler</button><button class="btn principal">${ancien ? "Renommer" : ranger ? "Créer et ranger" : "Créer"}</button></div>
    </form>`, { large: false });
  const f = $("form", corps);
  f.nom.focus();
  f.nom.select();
  $("[data-fermer]", corps).onclick = fermerModale;
  f.onsubmit = async (e) => {
    e.preventDefault();
    try {
      const r = ancien
        ? await envoyer(`groupes/${encodeURIComponent(ancien)}`, "PUT", { nom: f.nom.value })
        : ranger
          ? await envoyer("deplacer", "POST", { projets: [ranger], groupe: f.nom.value })
          : await envoyer("groupes", "POST", { nom: f.nom.value });
      const nom = r.nom ?? r.groupe;
      fermerModale();
      if (ensuite) return ensuite(nom);
      vue.groupe = nom;
      ecrireLocal("groupe", nom);
      toast(ancien ? `Groupe renommé en « ${nom} »` : `Groupe « ${nom} » créé`);
      accueil();
    } catch (err) {
      toast(err.message);
    }
  };
}

async function supprimerGroupe(nom) {
  const nb = listeAccueil.filter((p) => p.groupe === nom).length;
  const corps = ouvrirModale(`Supprimer « ${nom} » ?`, `
    <p>${nb ? `${nb > 1 ? `Ses ${nb} projets reviennent` : "Son projet revient"} dans « Sans groupe ». ` : ""}Le dossier est supprimé ; aucun projet n'est effacé.</p>
    <div class="actions-modale"><button class="btn" data-fermer>Annuler</button><button class="btn principal" data-confirmer>Supprimer le groupe</button></div>`, { large: false });
  $("[data-fermer]", corps).onclick = fermerModale;
  $("[data-confirmer]", corps).onclick = async () => {
    try {
      await api(`groupes/${encodeURIComponent(nom)}`, { method: "DELETE", headers: { "x-auteur": "humain" } });
      fermerModale();
      vue.groupe = "tous";
      ecrireLocal("groupe", "tous");
      toast(`Groupe « ${nom} » supprimé`);
      accueil();
    } catch (err) {
      toast(err.message);
    }
  };
}

// Glisser-déposer d'une carte sur un groupe ("" = sans groupe)
async function rangerProjet(slug, groupe) {
  const p = listeAccueil.find((x) => x.slug === slug);
  if (!p || (p.groupe ?? "") === groupe) return;
  const avant = p.groupe ?? "";
  p.groupe = groupe;
  rendreGroupes();
  rendreResultats();
  try {
    await envoyer("deplacer", "POST", { projets: [slug], groupe });
    toast(groupe ? `« ${p.titre} » rangé dans « ${groupe} »` : `« ${p.titre} » sorti de son groupe`, { libelle: "Annuler", fn: () => envoyer("deplacer", "POST", { projets: [slug], groupe: avant }) }, 6000);
  } catch (err) {
    p.groupe = avant;
    rendreGroupes();
    rendreResultats();
    toast(err.message);
  }
}

// Menu « Groupe » de l'éditeur
function remplirGroupeProjet() {
  const sel = $("#groupe");
  if (!sel || !projet) return;
  const g = projet.groupe ?? "";
  const noms = groupesStudio.map((x) => x.nom);
  if (g && !noms.includes(g)) noms.push(g);
  sel.innerHTML = `<option value="">Sans groupe</option>${noms.map((n) => `<option value="${esc(n)}">${esc(n)}</option>`).join("")}<option value="__nouveau">Nouveau groupe…</option>`;
  sel.value = g;
}
async function chargerGroupes() {
  groupesStudio = (await api("groupes").catch(() => ({ groupes: groupesStudio }))).groupes;
  remplirGroupeProjet();
}
$("#groupe").addEventListener("change", async (e) => {
  const slug = projet.slug;
  const voulu = e.target.value;
  const ranger = (nom) => {
    projet.groupe = nom;
    if (base) base.groupe = nom;
    chargerGroupes();
    toast(nom ? `Projet rangé dans « ${nom} »` : "Projet sorti de son groupe");
  };
  if (voulu === "__nouveau") {
    remplirGroupeProjet(); // remet la valeur actuelle en attendant
    return fenetreGroupe({ ranger: slug, ensuite: ranger });
  }
  try {
    const r = await envoyer("deplacer", "POST", { projets: [slug], groupe: voulu });
    ranger(r.groupe);
  } catch (err) {
    remplirGroupeProjet();
    toast(err.message);
  }
});

function rendreFiltres() {
  const tags = [...new Set(listeAccueil.flatMap((p) => p.hashtags ?? []))].sort((a, b) => a.localeCompare(b, "fr", { sensitivity: "base" }));
  $("#f-hashtag").innerHTML = `<option value="">Tous hashtags</option>${tags.map((t) => `<option value="${esc(t)}">#${esc(t)}</option>`).join("")}`;
  $("#f-hashtag").value = tags.includes(vue.hashtag) ? vue.hashtag : "";
  $("#f-serie").innerHTML = `<option value="toutes">Toutes séries</option>${series.map((s) => `<option value="${esc(s.id)}">${esc(s.nom)}</option>`).join("")}`;
  $("#f-serie").value = series.some((s) => s.id === vue.serie) ? vue.serie : "toutes";
  $("#f-serie").hidden = !series.length;
  const archives = listeAccueil.filter((p) => p.archive).length;
  if (!archives && vue.statut === "archives") vue.statut = "tous";
  $("#rangement").innerHTML = `${archives ? `<button class="puce" data-filtre="archives">Archivés (${archives})</button>` : ""}`;
}

function rendreResultats() {
  const r = $("#resultats");
  if (!r) return;
  const archives = vue.statut === "archives";
  const criteres = { ...vue, groupe: vue.groupe || "tous", sansGroupe: vue.groupe === "", ...(archives ? { statut: "tous", archive: "1" } : vue.mode === "calendrier" ? { archive: "vue" } : {}) };
  const visibles = trierProjets(filtrerProjets(listeAccueil, criteres), vue.tri);
  const total = filtrerProjets(listeAccueil, { archive: criteres.archive }).length;
  const profil = vue.mode === "profil" || vue.mode === "sujets";
  $("#nb-projets").textContent = profil ? "" : visibles.length === total ? `(${total})` : `(${visibles.length} sur ${total})`;
  $("#accueil").classList.toggle("mode-profil", profil); // le profil et les sujets montrent tous les posts : filtres masqués
  $$("[data-vue]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.vue === vue.mode));
  $$("[data-filtre]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.filtre === vue.statut));
  $("#f-tri").disabled = vue.mode === "calendrier";
  rendreBoutonFiltres();
  r.innerHTML = vue.mode === "sujets" ? sujets.html() : profil ? profilHtml() : vue.mode === "calendrier" ? calendrierHtml(visibles) : grilleHtml(visibles);
}

const miniature = (p, larg) => (p.apercu ? vignette({ format: p.format, decor: p.decor, pied: "aucun", diapos: [p.apercu] }, 0, larg) : "");

function grilleHtml(visibles) {
  if (!visibles.length) return `<p class="vide">Aucun projet${listeAccueil.length ? " ne correspond à ces critères" : ""}.</p>`;
  const nomSerie = (id) => series.find((s) => s.id === id)?.nom ?? id;
  return `<div class="projets">${visibles
    .map((p) => `<article class="projet" draggable="true" data-ouvrir="${p.slug}" data-glisser="${p.slug}"><button class="menu-projet" data-menu="${p.slug}" title="Dupliquer, archiver, supprimer…" aria-label="Actions sur ${esc(p.titre)}" aria-haspopup="menu">⋯</button>${miniature(p, 200)}<div class="projet-info"><b>${esc(p.titre)}</b><div class="projet-meta"><span class="statut statut-${p.statut}">${STATUTS[p.statut] ?? p.statut}</span><span>${ABREV[p.format] ?? ""} · ${p.diapos} diapo${p.diapos > 1 ? "s" : ""}</span>${p.date ? `<span>${dateCourte(p.date)}</span>` : ""}${p.groupe && vue.groupe === "tous" ? `<span class="etiquette-groupe">${icDossier}${esc(p.groupe)}</span>` : ""}</div>${p.serie || p.origine || p.demandes ? `<div class="projet-meta">${p.serie ? `<span class="etiquette-serie">${esc(nomSerie(p.serie))}${p.numero ? ` · n°${p.numero}` : ""}</span>` : ""}${p.origine ? `<span>Déclinaison</span>` : ""}${p.demandes ? `<span class="etiquette-ia">Demande à l'IA</span>` : ""}</div>` : ""}</div></article>`)
    .join("")}</div>`;
}

// ---------- Dupliquer, archiver, supprimer (GES-03) ----------

function fermerMenu() {
  $(".menu-carte")?.remove();
}
function ouvrirMenu(bouton) {
  const slug = bouton.dataset.menu;
  const deja = $(".menu-carte")?.dataset.pour === slug;
  fermerMenu();
  if (deja) return;
  const p = listeAccueil.find((x) => x.slug === slug);
  if (!p) return;
  bouton.insertAdjacentHTML("afterend", `<div class="menu-carte" role="menu" data-pour="${esc(slug)}">
    <button role="menuitem" data-carte="dupliquer">Dupliquer</button>
    <button role="menuitem" data-carte="telephone">Envoyer vers le téléphone</button>
    <button role="menuitem" data-carte="archiver">${p.archive ? "Sortir des archives" : "Archiver"}</button>
    <button role="menuitem" data-carte="supprimer" class="danger">Supprimer</button></div>`);
  $(".menu-carte button").focus();
}
document.addEventListener("click", (e) => !e.target.closest(".menu-carte, [data-menu]") && fermerMenu());
document.addEventListener("keydown", (e) => {
  const m = $(".menu-carte");
  if (!m) return;
  if (e.key === "Escape") {
    const b = m.previousElementSibling;
    fermerMenu();
    b?.focus();
  }
  if (e.key === "ArrowDown" || e.key === "ArrowUp") {
    e.preventDefault();
    const l = $$("button", m);
    l[(l.indexOf(document.activeElement) + (e.key === "ArrowDown" ? 1 : l.length - 1)) % l.length].focus();
  }
});

async function actionCarte(slug, action) {
  const p = listeAccueil.find((x) => x.slug === slug);
  fermerMenu();
  if (!p) return;
  try {
    if (action === "telephone") return fenetreTelephone(slug);
    if (action === "dupliquer") {
      const c = await envoyer(`projets/${slug}/dupliquer`, "POST", { source: CLIENT });
      toast(`« ${c.titre} » créé`, { libelle: "Ouvrir", fn: () => ouvrir(c.slug) }, 6000);
    }
    if (action === "archiver") await archiver(p, !p.archive);
    if (action === "supprimer") {
      await api(`projets/${slug}`, { method: "DELETE", headers: { "x-auteur": "humain" } });
      toast(`« ${p.titre} » est dans la corbeille`, { libelle: "Annuler", fn: () => restaurerCorbeille(slug) }, 8000);
    }
  } catch (err) {
    toast(err.message);
  }
}
async function archiver(p, archive) {
  await envoyer(`projets/${p.slug}/archiver`, "POST", { archive });
  toast(archive ? `« ${p.titre} » archivé` : `« ${p.titre} » sorti des archives`, { libelle: "Annuler", fn: () => envoyer(`projets/${p.slug}/archiver`, "POST", { archive: !archive }).catch((err) => toast(err.message)) }, 6000);
}
const restaurerCorbeille = (slug) =>
  envoyer(`corbeille/${slug}/restaurer`, "POST", {}).then(
    (r) => toast(`« ${r.titre} » restauré`, { libelle: "Ouvrir", fn: () => ouvrir(slug) }, 5000),
    (err) => toast(err.message),
  );

// Page « Corbeille » : projets et photos supprimés
let supprimes = { projets: [], medias: [] };
function construireCorbeille(el) {
  el.innerHTML = `<div class="page-tete"><h1>Corbeille</h1><button class="btn danger" data-vider>Vider la corbeille</button></div>
    <p class="aide-plan">Ce que vous supprimez reste ici 30 jours, puis est effacé. Un projet revient avec son historique, une photo reprend sa place dans les projets. Les images déjà exportées ne sont pas touchées.</p>
    <div id="corbeille"></div>`;
  el.onclick = async (e) => {
    const lire = (k) => e.target.closest(`[data-${k}]`);
    const res = lire("restaurer-projet"), eff = lire("effacer"), rm = lire("restaurer-media"), em = lire("effacer-media");
    try {
      if (res) await restaurerCorbeille(res.dataset.restaurerProjet);
      else if (rm) await medias.restaurer(rm.dataset.restaurerMedia);
      else if (eff && confirm(`Effacer définitivement « ${eff.dataset.titre} » et son historique ? Cette action est sans retour.`)) await api(`corbeille/${eff.dataset.effacer}`, { method: "DELETE" });
      else if (em && confirm(`Effacer définitivement la photo « ${em.dataset.titre} » ? Cette action est sans retour.`)) await api(`medias/corbeille/${em.dataset.effacerMedia}`, { method: "DELETE" });
      else if (lire("vider") && confirm("Effacer définitivement tous les projets et toutes les photos de la corbeille ? Cette action est sans retour.")) await api("corbeille", { method: "DELETE" });
      else return;
      if (!projet) await accueil();
    } catch (err) {
      toast(err.message);
    }
  };
}
function rendreCorbeille() {
  const el = $("#corbeille");
  if (!el) return;
  const { projets: l, medias: ph } = supprimes;
  $("[data-vider]").hidden = !l.length && !ph.length;
  const quand = (x) => `Supprimé${x.url ? "e" : ""} le ${new Date(x.supprime).toLocaleDateString("fr-FR", { day: "numeric", month: "long" })}${x.par && x.par !== "humain" ? ` par ${esc(nom(x.par))}` : ""} · encore ${x.joursRestants} jour${x.joursRestants > 1 ? "s" : ""}`;
  el.innerHTML = `${l.length ? `<h2>Projets <span class="compte">${l.length}</span></h2><ul class="versions">${l
    .map((p) => `<li class="version"><div class="version-mini">${miniature(p, 64)}</div>
      <div class="version-infos"><b>${esc(p.titre)}</b><span>${ABREV[p.format] ?? ""} · ${p.diapos} diapo${p.diapos > 1 ? "s" : ""}${p.groupe ? ` · ${esc(p.groupe)}` : ""}</span><small>${quand(p)}</small></div>
      <div class="version-actions"><button class="btn petit" data-restaurer-projet="${esc(p.slug)}">Restaurer</button><button class="btn petit danger" data-effacer="${esc(p.slug)}" data-titre="${esc(p.titre)}">Effacer</button></div></li>`)
    .join("")}</ul>` : ""}${ph.length ? `<h2>Photos <span class="compte">${ph.length}</span></h2><ul class="versions">${ph
    .map((x) => `<li class="version"><span class="med-mini" style="background-image:url('${x.apercu}')"></span>
      <div class="version-infos"><b>${esc(x.nom)}</b><small>${quand(x)}</small></div>
      <div class="version-actions"><button class="btn petit" data-restaurer-media="${esc(x.id)}">Restaurer</button><button class="btn petit danger" data-effacer-media="${esc(x.id)}" data-titre="${esc(x.nom)}">Effacer</button></div></li>`)
    .join("")}</ul>` : ""}${l.length || ph.length ? "" : `<p class="vide">La corbeille est vide.</p>`}`;
}

// ---------- Grille du profil (GES-02) ----------

function profilHtml() {
  const g = grilleProfil(listeAccueil);
  const publies = g.cases.filter((c) => c.statut === "publie").length;
  const memes = new Set(g.voisins.flatMap((v) => [v.a, v.b]));
  const titre = (slug) => g.cases.find((c) => c.slug === slug)?.titre ?? slug;
  const L = 186, H = Math.round((L * 4) / 3); // cases au format 3:4, la photo remplit la case ; L est un maximum
  const couverture = (p) => {
    const f = FORMATS[p.format] ?? FORMATS.portrait;
    const larg = Math.max(L, Math.ceil((H * f.l) / f.h));
    return `<div class="case-image"><div style="width:${(larg / L) * 100}%;margin-left:${((L - larg) / 2 / L) * 100}%">${miniature(p, larg)}</div></div>`;
  };
  const bougeable = (c) => c.statut !== "publie";
  if (!g.cases.length) return `<p class="vide">Aucun post publié ou daté pour l'instant. Donnez une date à vos posts pour voir la grille du profil.</p>`;
  return `<div class="profil">
    <div class="profil-tel">
      <div class="profil-tete"><span class="ig-avatar"><img src="${marque.icone}" alt=""></span><div><b>hydrogrow.app</b><span>${publies} publié${publies > 1 ? "s" : ""}${g.cases.length > publies ? ` · ${g.cases.length - publies} à venir` : ""}</span></div></div>
      <div class="profil-grille">${g.cases
        .map((c) => `<div class="case-profil${bougeable(c) ? " a-venir" : ""}${memes.has(c.slug) ? " meme-fond" : ""}" data-ouvrir="${c.slug}" ${bougeable(c) ? `draggable="true" data-glisser="${c.slug}" data-echange="${c.slug}"` : ""} title="${esc(c.titre)}${bougeable(c) ? " · glissez sur un autre post à venir pour échanger leurs dates" : ""}">${couverture(c)}${bougeable(c) ? `<span class="case-date">${dateCourte(c.jour, { day: "numeric", month: "short" })} · ${STATUTS[c.statut] ?? c.statut}</span>` : ""}</div>`)
        .join("")}</div>
    </div>
    <div class="profil-notes">
      <h3>Alternance des fonds</h3>
      ${g.voisins.length ? `<p class="aide-onglet">Ces couvertures voisines ont le même fond. Changez le fond de l'une, ou échangez deux dates en glissant un post à venir sur un autre.</p><ul class="verifs">${g.voisins.slice(0, 8).map((v) => `<li class="conseil"><b>${esc(v.nomFond)} · ${v.sens}</b>${esc(titre(v.a))}<br>${esc(titre(v.b))}</li>`).join("")}</ul>${g.voisins.length > 8 ? `<p class="aide-onglet">… et ${g.voisins.length - 8} autre${g.voisins.length > 9 ? "s" : ""}.</p>` : ""}` : `<p class="aide-onglet">Les fonds alternent bien : aucune couverture à venir n'a le même fond que sa voisine.</p>`}
      <h3>Mosaïques</h3>
      ${listeMosaiques(listeAccueil, g.cases).map((m) => `<div class="mos-ligne"><button class="btn lien" data-mosaique="${esc(m.id)}">${esc(m.titre)}</button><small>${esc(m.problemes[0] ?? phraseAlignement(m))}</small></div>`).join("")}
      <button class="btn" data-mosaique="">Créer une mosaïque</button>
      <p class="aide-onglet">La grille montre le profil une fois tous les posts datés publiés. Les stories et les idées n'y figurent pas. Instagram rogne les couvertures en 3:4.</p>
      ${g.sansDate.length ? `<h3>Sans date <span class="compte">(${g.sansDate.length})</span></h3><div class="puces">${g.sansDate.map((p) => `<button class="puce" data-ouvrir="${p.slug}">${esc(p.titre)}</button>`).join("")}</div>` : ""}
    </div>
  </div>`;
}

// Glisser un post à venir sur un autre : ils échangent leurs dates
async function echangerDates(a, b) {
  const pa = listeAccueil.find((x) => x.slug === a), pb = listeAccueil.find((x) => x.slug === b);
  if (!pa || !pb || a === b) return;
  if (pa.date === pb.date) return toast("Ces deux posts sont prévus le même jour.");
  const poser = (p, date) => envoyer(`projets/${p.slug}/operations`, "POST", { ops: [{ op: "projet", champ: "date", valeur: date }], source: CLIENT, message: `Publication prévue le ${date}.` });
  const echanger = async () => {
    const da = pa.date, db = pb.date;
    await poser(pa, db);
    await poser(pb, da);
    pa.date = db;
    pb.date = da;
    rendreResultats();
  };
  try {
    await echanger();
    toast(`Dates échangées : « ${pa.titre} » le ${dateCourte(pa.date, { day: "numeric", month: "long" })}`, { libelle: "Annuler", fn: () => echangerDates(b, a) }, 6000);
  } catch (err) {
    toast(err.message);
    accueil();
  }
}

// ---------- Calendrier éditorial (GES-01) ----------

function bornesCalendrier() {
  if (vue.cal === "semaine") {
    const debut = lundi(vue.ref);
    return { debut, fin: ajouterJours(debut, 6), titre: `Semaine du ${dateCourte(debut, { day: "numeric", month: "long" })} au ${dateCourte(ajouterJours(debut, 6), { day: "numeric", month: "long", year: "numeric" })}` };
  }
  const [y, m] = vue.ref.split("-").map(Number);
  const premier = `${y}-${String(m).padStart(2, "0")}-01`;
  const suivant = m === 12 ? `${y + 1}-01-01` : `${y}-${String(m + 1).padStart(2, "0")}-01`;
  const titre = dateCourte(premier, { month: "long", year: "numeric" });
  return { debut: lundi(premier), fin: ajouterJours(lundi(ajouterJours(suivant, -1)), 6), mois: premier.slice(0, 7), titre: titre.charAt(0).toUpperCase() + titre.slice(1) };
}

function calendrierHtml(visibles) {
  const b = bornesCalendrier();
  const rythme = reglagesStudio.rythme ?? 2;
  const plan = planning(listeAccueil, { debut: b.debut, fin: b.fin, rythme });
  const auj = aujourdhui();
  const parJour = new Map();
  for (const p of visibles.filter((x) => x.date)) parJour.set(p.date, [...(parJour.get(p.date) ?? []), p]);
  const sansDate = visibles.filter((p) => !p.date);
  const grand = vue.cal === "semaine";
  const puce = (p) =>
    `<div class="puce-cal statut-${p.statut}" draggable="true" data-ouvrir="${p.slug}" data-glisser="${p.slug}" title="${esc(p.titre)} · ${STATUTS[p.statut] ?? ""}">${grand ? miniature(p, 96) : ""}<span><i>${ABREV[p.format] ?? ""}</i>${esc(p.titre)}</span></div>`;
  const silences = plan.silences.filter((x) => x.au >= auj);
  const avecDates = lireLocal("dates-cles", "1") === "1";
  const etiquettes = avecDates ? dates.etiquettes(b.debut, b.fin) : () => "";
  return `
    <div class="cal-tete">
      <div class="cal-nav"><button class="btn icone" data-cal-nav="-1" title="Précédent">‹</button><button class="btn" data-cal-nav="0">Aujourd'hui</button><button class="btn icone" data-cal-nav="1" title="Suivant">›</button><h3>${esc(b.titre)}</h3></div>
      <div class="cal-modes"><button class="puce" data-cal="mois" aria-pressed="${vue.cal === "mois"}">Mois</button><button class="puce" data-cal="semaine" aria-pressed="${vue.cal === "semaine"}">Semaine</button><button class="puce" data-dates-cles aria-pressed="${avecDates}" title="Saisons, salons et journées mondiales">Dates clés</button>
        <label class="rythme">Objectif <input id="rythme" type="number" min="0" max="14" value="${rythme}"> post${rythme > 1 ? "s" : ""} par semaine</label></div>
    </div>
    ${silences.length ? `<p class="cal-alerte">${silences.map((x) => `Rien de prévu du ${dateCourte(x.du, { day: "numeric", month: "long" })} au ${dateCourte(x.au, { day: "numeric", month: "long" })} (${x.jours} jours).`).join(" ")}</p>` : ""}
    <div class="cal cal-${vue.cal}">
      <div class="cal-ligne cal-noms">${["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"].map((j) => `<span>${j}</span>`).join("")}<span>Semaine</span></div>
      ${plan.semaines
        .map((sm) => {
          const trou = sm.n < rythme && sm.fin >= auj;
          return `<div class="cal-ligne${trou ? " trou" : ""}">${[0, 1, 2, 3, 4, 5, 6]
            .map((k) => {
              const d = ajouterJours(sm.debut, k);
              const cls = [b.mois && !d.startsWith(b.mois) ? "hors" : "", d === auj ? "auj" : "", d < auj ? "passe" : ""].filter(Boolean).join(" ");
              return `<div class="jour ${cls}" data-date="${d}"><span class="jour-num">${Number(d.slice(8))}${d.endsWith("-01") || (grand && k === 0) ? ` ${dateCourte(d, { month: "short" })}` : ""}</span>${etiquettes(d, k === 0)}${(parJour.get(d) ?? []).map(puce).join("")}</div>`;
            })
            .join("")}<div class="cal-bilan"><span><b>${sm.n}</b> / ${rythme}</span>${trou ? `<small>Il manque ${sm.n === 0 && rythme > 1 ? `${rythme} posts` : `${rythme - sm.n} post${rythme - sm.n > 1 ? "s" : ""}`}</small>` : ""}</div></div>`;
        })
        .join("")}
    </div>
    <div class="sans-date" data-date="">
      <h3>Sans date <span class="compte">(${sansDate.length})</span></h3>
      <p>Glissez un projet sur un jour pour le planifier, ou ici pour retirer sa date.</p>
      <div class="puces">${sansDate.map(puce).join("")}</div>
    </div>
    ${avecDates ? dates.prochaines(b.fin) : ""}`;
}

async function replanifier(slug, date) {
  const p = listeAccueil.find((x) => x.slug === slug);
  if (!p || p.date === date) return;
  const avant = p.date;
  p.date = date;
  rendreResultats();
  rendreTableau();
  try {
    await envoyer(`projets/${slug}/operations`, "POST", { ops: [{ op: "projet", champ: "date", valeur: date }], source: CLIENT, message: date ? `Publication prévue le ${date}.` : "Date de publication retirée." });
    toast(date ? `« ${p.titre} » prévu le ${dateCourte(date, { weekday: "long", day: "numeric", month: "long" })}` : `« ${p.titre} » n'a plus de date`);
  } catch (e) {
    p.date = avant;
    rendreResultats();
    rendreTableau();
    toast(e.message);
  }
}

// ---------- Banque d'idées (GES-05) ----------

function rendreIdees() {
  const el = $("#idees");
  if (!el) return;
  if (document.activeElement?.matches?.("[data-idee-texte]")) return; // ne pas couper une correction en cours
  const focus = document.activeElement?.id === "idee-nouvelle" ? $("#idee-nouvelle").value : null;
  el.innerHTML = `
    <div class="page-tete"><h1>Idées <span class="compte">${idees.length ? `(${idees.length})` : ""}</span></h1></div>
    <p class="aide-plan">Notez un sujet en une ligne. Vous le transformerez en brouillon quand vous aurez le temps.</p>
    <div class="noter-idee">${champIdee}</div>
    ${idees.length ? `<ul class="liste-idees">${[...idees]
      .reverse()
      .map((i) => `<li data-idee="${esc(i.id)}"><p contenteditable="plaintext-only" spellcheck="true" data-idee-texte>${esc(i.texte)}</p>${i.note ? `<small class="note">${esc(i.note)}</small>` : ""}${i.date ? `<small class="note">Pour le ${dateCourte(i.date, { day: "numeric", month: "long", year: "numeric" })}${i.pour ? ` · ${esc(i.pour)}` : ""}</small>` : ""}<div class="idee-pied"><small>${dateCourte(String(i.cree ?? "").slice(0, 10), { day: "numeric", month: "short" })}${i.par && i.par !== "humain" ? ` · ${esc(i.par)}` : ""}</small><span><button class="btn lien" data-transformer="carrousel" title="Créer un carrousel à partir de cette idée">Carrousel</button><button class="btn lien" data-transformer="plan" title="Écrire le plan de ce post">Plan</button><button class="btn lien" data-transformer="story" title="Créer une story">Story</button><button class="btn lien" data-supprimer-idee title="Supprimer l'idée">✕</button></span></div></li>`)
      .join("")}</ul>` : `<p class="vide petit">Aucune idée notée pour l'instant.</p>`}`;
  if (focus != null) {
    $("#idee-nouvelle").value = focus;
    $("#idee-nouvelle").focus();
  }
}

async function transformerIdee(id, mode) {
  const idee = idees.find((x) => x.id === id);
  if (!idee) return;
  if (mode === "plan")
    return editerPlan(null, {
      texte: `# ${idee.texte}\n${idee.note ? `${idee.note}\n` : ""}---\n## Premier point\nCe qu'il faut retenir, en une phrase.\n---\n! À retenir\n[hydrogrow.fr]`,
      titre: idee.texte,
      date: idee.date >= aujourdhui() ? idee.date : "",
      apres: () => api(`collections/idees/${encodeURIComponent(id)}`, { method: "DELETE" }),
    });
  try {
    const p = await envoyer("transformer-idee", "POST", { id, mode: mode === "story" ? "vierge" : "carrousel", format: mode === "story" ? "story" : undefined, source: CLIENT });
    await ouvrir(p.slug);
  } catch (e) {
    toast(e.message);
  }
}

// ---------- Séries (CRE-05) ----------

async function fenetreSeries() {
  const corps = ouvrirModale("Épisode de série", `<p class="charge">Chargement…</p>`, { large: false });
  const afficher = async () => {
    const [ss, liste] = await Promise.all([api("collections/series"), api("projets")]);
    corps.innerHTML = `${ss.length ? `<p class="aide-plan">Chaque épisode reprend le modèle de la série ; « {n} » y devient son numéro.</p><ul class="liste-series">${ss
      .map((sr) => {
        const n = episodeSuivant(sr, liste);
        const nb = liste.filter((p) => p.serie === sr.id).length;
        return `<li><div><b>${esc(sr.nom)}</b><small>${nb} épisode${nb > 1 ? "s" : ""} · prochain : « ${esc(remplirNumero(sr.titre, n))} »</small></div><button class="btn principal" data-episode="${esc(sr.id)}">Créer le n°${n}</button><button class="btn lien" data-supprimer-serie="${esc(sr.id)}" title="Supprimer la série (les épisodes restent)">✕</button></li>`;
      })
      .join("")}</ul>` : `<p class="vide">Aucune série pour l'instant.</p>`}
      <p class="aide-plan">Pour créer une série, ouvrez un post réussi et cliquez sur « Série… » au-dessus de l'aperçu : il devient le modèle et l'épisode n°1.</p>`;
  };
  corps.onclick = async (e) => {
    const ep = e.target.closest("[data-episode]")?.dataset.episode;
    const sup = e.target.closest("[data-supprimer-serie]")?.dataset.supprimerSerie;
    try {
      if (ep) {
        corps.onclick = null;
        const p = await envoyer("episode", "POST", { serie: ep, source: CLIENT });
        fermerModale();
        await ouvrir(p.slug);
      }
      if (sup && confirm("Supprimer cette série ? Les épisodes déjà créés restent.")) {
        await api(`collections/series/${encodeURIComponent(sup)}`, { method: "DELETE" });
        await afficher();
      }
    } catch (err) {
      toast(err.message);
    }
  };
  await afficher();
}

// ---------- Événements de l'accueil ----------

$("#accueil").addEventListener("click", async (e) => {
  const menu = e.target.closest("[data-menu]");
  if (menu) return ouvrirMenu(menu);
  const carte = e.target.closest(".menu-carte");
  if (carte) return e.target.dataset.carte && actionCarte(carte.dataset.pour, e.target.dataset.carte);
  if (e.target.closest("[data-ouvrir-creer]")) return menuCreer(true);
  if (dates.clic(e)) return;
  const mos = e.target.closest("[data-mosaique]");
  if (mos) return mos.dataset.mosaique ? mosaiques.etat(mos.dataset.mosaique) : mosaiques.creation();
  if (e.target.closest("[data-dates-cles]")) return ecrireLocal("dates-cles", lireLocal("dates-cles", "1") === "1" ? "0" : "1"), rendreResultats();
  const av = e.target.closest("[data-aller-vue]");
  if (av) return allerVue(av.dataset.allerVue);
  const tel = e.target.closest("[data-telephone]");
  if (tel) return fenetreTelephone(tel.dataset.telephone);
  const pub = e.target.closest("[data-publie]");
  if (pub) return marquerPublie(pub.dataset.publie);
  if (e.target.closest("#bouton-filtres")) return (filtresOuverts = !filtresOuverts), rendreBoutonFiltres();
  if (e.target.closest("#effacer-filtres")) {
    Object.assign(vue, { format: "tous", hashtag: "", serie: "toutes", statut: "tous" });
    $("#f-format").value = "tous";
    rendreFiltres();
    return rendreResultats();
  }
  const gr = e.target.closest("[data-groupe]");
  if (gr) return choisirGroupe(gr.dataset.groupe);
  if (e.target.closest("[data-groupe-nouveau]")) return fenetreGroupe();
  if (e.target.closest("[data-groupe-renommer]")) return fenetreGroupe({ ancien: vue.groupe });
  if (e.target.closest("[data-groupe-supprimer]")) return supprimerGroupe(vue.groupe);
  const f = e.target.closest("[data-filtre]");
  if (f) return (vue.statut = f.dataset.filtre), rendreResultats();
  const v = e.target.closest("[data-vue]");
  if (v) return (vue.mode = v.dataset.vue), ecrireLocal("vue", vue.mode), rendreResultats();
  const cm = e.target.closest("[data-cal]");
  if (cm) return (vue.cal = cm.dataset.cal), ecrireLocal("cal", vue.cal), rendreResultats();
  const nav = e.target.closest("[data-cal-nav]");
  if (nav) {
    const d = Number(nav.dataset.calNav);
    if (!d) vue.ref = aujourdhui();
    else if (vue.cal === "semaine") vue.ref = ajouterJours(vue.ref, 7 * d);
    else {
      const [y, m] = vue.ref.split("-").map(Number);
      const k = y * 12 + (m - 1) + d;
      vue.ref = `${Math.floor(k / 12)}-${String((k % 12) + 1).padStart(2, "0")}-01`;
    }
    return rendreResultats();
  }
  const idee = e.target.closest("[data-idee]")?.dataset.idee;
  const tr = e.target.closest("[data-transformer]")?.dataset.transformer;
  if (idee && tr) return transformerIdee(idee, tr);
  if (idee && e.target.closest("[data-supprimer-idee]")) {
    const ancienne = idees.find((x) => x.id === idee);
    await api(`collections/idees/${encodeURIComponent(idee)}`, { method: "DELETE" });
    return toast("Idée supprimée", { libelle: "Annuler", fn: () => envoyer("collections/idees", "POST", ancienne) }, 6000);
  }
  if (e.target.closest("[data-idee-texte]")) return;
  const o = e.target.closest("[data-ouvrir]");
  if (o) return ouvrir(o.dataset.ouvrir);
});

function lancerCreation(type) {
  if (type === "article") return choisirArticle();
  if (type === "plan") return editerPlan(null);
  if (type === "serie") return fenetreSeries();
  if (type === "modele") return accueil("modeles");
  if (type === "comparateur") return accueil("comparateur").then(() => $(".cmp-form input")?.focus());
  if (type === "mosaique") return mosaiques.creation();
  if (type === "carrousel")
    return creer({ titre: "Nouveau carrousel", diapos: [diapo("couverture-photo"), diapo("fiche"), diapo("fin")] });
  if (type === "unique") return creer({ titre: "Nouveau post", pied: "site", diapos: [diapo("couverture", { sur: "", logoHaut: false })] });
  if (type === "story")
    return creer({ titre: "Nouvelle story", format: "story", pied: "logo", diapos: [diapo("couverture", { alignement: "centre", cercles: "centre", logoHaut: false })] });
}

sujets.brancher($("#accueil"));
$("#accueil").addEventListener("input", (e) => {
  if (e.target.id === "recherche") (vue.q = e.target.value), rendreResultats();
});
$("#accueil").addEventListener("change", async (e) => {
  const t = e.target;
  if (t.id === "f-format") vue.format = t.value;
  if (t.id === "f-hashtag") vue.hashtag = t.value;
  if (t.id === "f-serie") vue.serie = t.value;
  if (t.id === "f-tri") (vue.tri = t.value), ecrireLocal("tri", t.value);
  if (t.id === "rythme") reglagesStudio = await envoyer("reglages", "PUT", { rythme: Number(t.value) }).catch(() => reglagesStudio);
  if (["f-format", "f-hashtag", "f-serie", "f-tri", "rythme"].includes(t.id)) rendreResultats();
});
$("#accueil").addEventListener("keydown", async (e) => {
  if (e.target.id === "idee-nouvelle" && e.key === "Enter") {
    const texte = e.target.value.trim();
    if (!texte) return;
    e.target.value = "";
    idees.push({ id: "_", texte, cree: new Date().toISOString() });
    rendreIdees();
    await envoyer("collections/idees", "POST", { texte }).then(() => page === "accueil" && toast("Idée notée", { libelle: "Voir", fn: () => accueil("idees") }, 4000), (err) => toast(err.message));
  }
  if (e.target.matches("[data-idee-texte]") && e.key === "Enter") (e.preventDefault(), e.target.blur());
});
$("#accueil").addEventListener("focusout", (e) => {
  if (!e.target.matches("[data-idee-texte]")) return;
  const id = e.target.closest("[data-idee]").dataset.idee;
  const texte = e.target.textContent.replace(/\s+/g, " ").trim();
  const i = idees.find((x) => x.id === id);
  if (!i || !texte || texte === i.texte) return (e.target.textContent = i?.texte ?? "");
  i.texte = texte;
  envoyer(`collections/idees/${encodeURIComponent(id)}`, "PUT", { texte }).catch((err) => toast(err.message));
});
// Glisser un projet sur un jour du calendrier pour le replanifier
$("#accueil").addEventListener("dragstart", (e) => {
  const g = e.target.closest?.("[data-glisser]");
  if (!g) return;
  e.dataTransfer.setData("text/x-projet", g.dataset.glisser);
  e.dataTransfer.effectAllowed = "move";
  g.classList.add("glisse");
});
$("#accueil").addEventListener("dragover", (e) => {
  const j = e.target.closest("[data-date], [data-groupe-cible], [data-echange]");
  if (!j || !e.dataTransfer.types.includes("text/x-projet")) return;
  e.preventDefault();
  $$(".survol", $("#accueil")).forEach((x) => x !== j && x.classList.remove("survol"));
  j.classList.add("survol");
});
$("#accueil").addEventListener("dragleave", (e) => e.target.closest?.("[data-date], [data-groupe-cible], [data-echange]")?.classList.remove("survol"));
$("#accueil").addEventListener("drop", (e) => {
  const j = e.target.closest("[data-date], [data-groupe-cible], [data-echange]");
  const slug = e.dataTransfer.getData("text/x-projet");
  if (!j || !slug) return;
  e.preventDefault();
  j.classList.remove("survol");
  if ("groupeCible" in j.dataset) return rangerProjet(slug, j.dataset.groupeCible);
  if (j.dataset.echange) return echangerDates(slug, j.dataset.echange);
  replanifier(slug, j.dataset.date);
});
$("#accueil").addEventListener("dragend", () => $$(".glisse, .survol", $("#accueil")).forEach((x) => x.classList.remove("glisse", "survol")));

async function creer(base) {
  // Le serveur choisit le nom du fichier : il connaît aussi ceux de la corbeille
  const { titre, format = "portrait", pied = "pagination", legende, diapos, date } = base;
  const p = await envoyer("projets", "POST", { titre, format, pied, legende, diapos, date, groupe: groupeCourant(), source: CLIENT });
  fermerModale();
  await ouvrir(p.slug);
}
// Un nouveau projet va dans le groupe affiché sur la page « Projets »
const groupeCourant = () => (projet ? projet.groupe ?? "" : page !== "projets" || vue.groupe === "tous" ? "" : vue.groupe);

// ---------- Mes modèles (CRE-03) ----------

let rechargerModeles = null;
const tailleModele = (m) => (m.type === "diapo" ? "Une diapo" : `Carrousel · ${m.diapos.length} diapo${m.diapos.length > 1 ? "s" : ""}`);
const carteMien = (m, larg, format = m.format, decor = m.decor) => vignette({ format, decor, pied: "aucun", diapos: m.diapos }, 0, larg);

// Page « Modèles » : créer un projet depuis un modèle, renommer, supprimer
function rendreModeles() {
  const el = $("#mes-modeles");
  if (!el) return;
  el.innerHTML = modeles.length ? `<p class="aide-plan">Cliquez un modèle pour en faire un nouveau projet. Pour l'ajouter à un projet existant, ouvrez ce projet puis « + Ajouter une diapo ».</p>
    <div class="grille-modeles">${modeles
      .map((m) => `<div class="mien"><button class="carte-modele" data-utiliser-modele="${esc(m.id)}">${carteMien(m, 152)}<b>${esc(m.nom)}</b><span>${tailleModele(m)} · ${ABREV[m.format] ?? ""}</span></button><div class="mien-actions"><button class="btn lien" data-renommer-modele="${esc(m.id)}">Renommer</button><button class="btn lien" data-supprimer-modele="${esc(m.id)}">Supprimer</button></div></div>`)
      .join("")}</div>` : `<p class="vide">Aucun modèle pour l'instant. Ouvrez un post réussi et cliquez sur « Modèle… », au-dessus de l'aperçu, pour garder une diapo ou tout le carrousel.</p>`;
}
function construireModeles(corps) {
  corps.innerHTML = `<div class="page-tete"><h1>Modèles</h1></div><div id="mes-modeles"></div>`;
  corps.onclick = async (e) => {
    const lire = (attr) => modeles.find((m) => m.id === e.target.closest(`[data-${attr}-modele]`)?.dataset[`${attr}Modele`]);
    const utiliser = lire("utiliser"), renommer = lire("renommer"), supprimer = lire("supprimer");
    try {
      if (utiliser && !corps.dataset.occupe) {
        corps.dataset.occupe = "1"; // un double clic ne crée pas deux projets
        const p = await envoyer("projet-modele", "POST", { modele: utiliser.id, groupe: groupeCourant(), source: CLIENT }).finally(() => delete corps.dataset.occupe);
        await ouvrir(p.slug);
      }
      if (renommer) {
        const n = prompt("Nouveau nom du modèle :", renommer.nom)?.trim();
        if (n) await envoyer(`collections/modeles/${encodeURIComponent(renommer.id)}`, "PUT", { nom: n });
      }
      if (supprimer) {
        await api(`collections/modeles/${encodeURIComponent(supprimer.id)}`, { method: "DELETE", headers: { "x-auteur": "humain" } });
        toast(`Modèle « ${supprimer.nom} » supprimé`, { libelle: "Annuler", fn: () => envoyer("collections/modeles", "POST", supprimer).catch((err) => toast(err.message)) }, 6000);
      }
    } catch (err) {
      toast(err.message);
    }
  };
}

// Éditeur : enregistrer la diapo affichée ou tout le carrousel
async function fenetreEnregistrerModele() {
  await Promise.all([sauver(), chargerModeles()]);
  const d = projet.diapos[courant];
  if (!d) return;
  const titreDiapo = String(d.champs.titre ?? "").replace(/[*\s]+/g, " ").trim().slice(0, 50) || MODELES[d.modele]?.nom;
  const corps = ouvrirModale("Enregistrer comme modèle", `
    <form class="form-groupe">
      <div class="choix-modele">
        <label><input type="radio" name="type" value="diapo" checked>${vignette(projet, courant, 110)}<b>Cette diapo</b></label>
        <label><input type="radio" name="type" value="carrousel">${vignette(projet, 0, 110)}<b>Tout le post</b><small>${projet.diapos.length} diapo${projet.diapos.length > 1 ? "s" : ""} et la légende</small></label>
      </div>
      <label>Nom du modèle<input name="nom" maxlength="60" required></label>
      <p class="aide-plan" id="modele-aide"></p>
      <div class="actions-modale"><button type="button" class="btn" data-action="fermer">Annuler</button><button class="btn principal">Enregistrer</button></div>
    </form>`, { large: false });
  corps.onclick = null;
  const f = $("form", corps);
  let touche = false;
  const maj = () => {
    const type = f.type.value;
    if (!touche) f.nom.value = type === "diapo" ? titreDiapo : projet.titre;
    const existe = modeles.some((m) => m.type === type && m.nom.localeCompare(f.nom.value.trim(), "fr", { sensitivity: "base" }) === 0);
    $("#modele-aide", corps).textContent = existe ? "Un modèle porte déjà ce nom : il sera remplacé." : "Textes, photos et réglages sont gardés tels quels. Modifier ce post ensuite ne change pas le modèle.";
    $(".principal", f).textContent = existe ? "Remplacer" : "Enregistrer";
  };
  f.oninput = (e) => {
    if (e.target.name === "nom") touche = true;
    maj();
  };
  maj();
  f.nom.focus();
  f.nom.select();
  f.onsubmit = async (e) => {
    e.preventDefault();
    try {
      const m = await envoyer("collections/modeles", "POST", { depuis: projet.slug, nom: f.nom.value, ...(f.type.value === "diapo" ? { diapo: d.id } : {}) });
      fermerModale();
      toast(`Modèle « ${m.nom} » ${m.remplace ? "remplacé" : "enregistré"}`);
    } catch (err) {
      toast(err.message);
    }
  };
}

// Éditeur : ajouter les diapos d'un modèle après la diapo affichée
function insererModele(m) {
  const nouvelles = diaposDuModele(m);
  modifier(() => {
    projet.diapos.splice(courant + 1, 0, ...nouvelles);
    courant += 1;
  }, { inspecteur: true });
  toast(nouvelles.length > 1 ? `${nouvelles.length} diapos ajoutées` : "Diapo ajoutée");
}

async function choisirArticle() {
  const corps = ouvrirModale("Créer depuis un article du blog", `<p class="charge">Lecture des articles…</p>`);
  const articles = await api("blog");
  corps.innerHTML = `<p class="aide-plan">Le studio reprend la photo, le titre et les grandes parties de l'article (une fiche par partie, six au plus), puis rédige une légende avec des hashtags adaptés. Tout reste modifiable ensuite.</p>
  <div class="articles">${articles
    .map((a, i) => `<button class="article" data-article="${i}"><span class="mini-photo" style="background-image:url('${encodeURI(a.image)}')"></span><span><b>${esc(a.titre)}</b><span>${esc(a.tags.join(" · "))}</span></span></button>`)
    .join("")}</div>`;
  corps.onclick = (e) => {
    const b = e.target.closest("[data-article]");
    if (!b) return;
    corps.onclick = null;
    const g = depuisArticle(articles[b.dataset.article]);
    creer({ titre: g.titre, diapos: g.diapos, legende: g.legende });
  };
}

// ---------- Plan écrit ----------

function editerPlan(cible, { texte = EXEMPLE_PLAN, titre = "", date = "", apres = null } = {}) {
  const corps = ouvrirModale(cible ? "Ajouter des diapos depuis un plan" : "Créer depuis un plan écrit", `
    <div class="plan">
      <div class="champ"><span>Votre plan <em>un bloc par diapo, séparés par ---</em></span><textarea id="plan-texte" spellcheck="true">${esc(texte)}</textarea></div>
      <div class="aide-plan">
        <p>Écrivez le fond, le studio choisit le modèle de chaque diapo selon ces repères :</p>
        <dl>
          <dt><code># Titre</code></dt><dd>Couverture (avec photo si une ligne <code>@ /images/…</code> est présente)</dd>
          <dt><code>## Titre</code></dt><dd>Fiche, avec <code>- Étiquette | texte</code> pour les cartes et <code>icone: ph</code></dd>
          <dt><code>&gt; Texte</code></dt><dd>Sur-titre en capitales</dd>
          <dt><code>= 82 | %</code></dt><dd>Chiffre clé ; la ligne suivante devient le titre</dd>
          <dt><code>1. Titre | détail</code></dt><dd>Étapes numérotées</dd>
          <dt><code>" Citation</code></dt><dd>Citation, puis <code>— Auteur</code></dd>
          <dt><code>! Titre</code></dt><dd>Diapo de fin</dd>
          <dt><code>[Texte]</code></dt><dd>Pastille verte</dd>
          <dt><code>*mot*</code></dt><dd>Accent vert pousse (à garder rare)</dd>
        </dl>
        <p>Icônes : ${Object.keys(ICONES).join(", ")}.</p>
      </div>
    </div>
    <div class="champ"><span>Aperçu <em id="plan-nb"></em></span><div class="apercu-plan" id="plan-apercu"></div></div>
    <div class="pied-modale">${cible ? "" : `<input id="plan-titre" placeholder="Titre du projet" style="max-width:320px" value="${esc(titre)}">`}<button class="btn principal" id="plan-ok">${cible ? "Ajouter ces diapos" : "Créer le projet"}</button></div>`);
  const zone = $("#plan-texte", corps);
  const maj = () => {
    const diapos = depuisPlan(zone.value);
    const p = { format: cible?.format ?? "portrait", decor: cible?.decor, pied: cible?.pied ?? "pagination", diapos };
    $("#plan-apercu", corps).innerHTML = diapos.map((_, i) => vignette(p, i, 150)).join("");
    $("#plan-nb", corps).textContent = `${diapos.length} diapo${diapos.length > 1 ? "s" : ""} : ${diapos.map((d) => MODELES[d.modele].nom).join(", ")}`;
    return diapos;
  };
  zone.oninput = () => (clearTimeout(maj.t), (maj.t = setTimeout(maj, 250)));
  maj();
  $("#plan-ok", corps).onclick = () => {
    const diapos = maj();
    if (!diapos.length) return toast("Le plan est vide.");
    if (cible) {
      for (const d of diapos) d.alt ||= altAuto(d);
      modifier(() => projet.diapos.splice(courant + 1, 0, ...diapos), { inspecteur: true });
      courant += 1;
      fermerModale();
      rafraichir({ inspecteur: true });
    } else {
      const titre = $("#plan-titre", corps).value.trim() || String(diapos[0].champs.titre ?? "Nouveau post").replace(/[*\n]/g, " ").replace(/\s+/g, " ").trim();
      creer({ titre, diapos, date }).then(() => apres?.());
    }
  };
}

// ---------- Éditeur ----------

async function ouvrir(slug) {
  if (projet) await sauver();
  projet = assurerIds(await api(`projets/${slug}`));
  base = structuredClone(projet);
  mesuresDiapos = {};
  chargerAutres().then(() => projet && (rendreVerifications(), remplirLiens()));
  chargerStats().then(remplirLiens);
  chargerGroupes();
  courant = 0;
  historique = [];
  futur = [];
  history.replaceState(null, "", `/?projet=${projet.slug}`);
  absentes = [];
  chargerAbsentes();
  document.body.classList.remove("hors-editeur");
  $("#nav").hidden = $("#accueil").hidden = true;
  $("#editeur").hidden = false;
  $(".barre-projet").hidden = false;
  $('[data-action="exporter"]').hidden = $('[data-action="telephone"]').hidden = false;
  $("#etat").textContent = "Enregistré";
  rafraichir({ inspecteur: true, entete: true });
  if (!$("#onglet-legende").hidden) rendreLegende();
  if (!$("#onglet-activite").hidden) rendreActivite();
}

function remplirEntete() {
  $("#format").innerHTML = Object.entries(FORMATS).map(([k, f]) => `<option value="${k}">${f.nom}</option>`).join("");
  $("#titre").value = projet.titre ?? "";
  $("#format").value = projet.format ?? "portrait";
  $("#pied").value = projet.pied ?? "pagination";
  $("#decor").innerHTML = Object.entries(DECORS).map(([k, n]) => `<option value="${k}"${CONTENU_DECORS[k] ? ` title="${CONTENU_DECORS[k]}"` : ""}>${n}</option>`).join("");
  $("#decor").value = projet.decor ?? "";
  $("#statut").value = projet.statut ?? "brouillon";
  $("#date").value = projet.date ?? "";
  document.title = `${projet.titre} · Studio Instagram`;
  remplirGroupeProjet();
  remplirLiens();
}

// Série et projet d'origine, au-dessus de l'aperçu
// Résultats Instagram du projet ouvert (PUB-06), s'il correspond à une publication relevée
let publicationsIg = [];
const chargerStats = () => api("statistiques").then((s) => (publicationsIg = s.publications), () => {});
function puceStats() {
  return publicationsIg
    .filter((x) => x.projet === projet.slug)
    .map((x) => {
      const m = x.mesures ?? {};
      const chiffres = [m.portee != null && `portée ${nombre(m.portee)}`, m.jaime != null && `${nombre(m.jaime)} j'aime`, m.enregistrements != null && `${nombre(m.enregistrements)} enregistr.`, tauxEngagement(m) != null && `engagement ${pourcent(tauxEngagement(m))}`].filter(Boolean);
      return `<button class="puce" data-action="statistiques" title="Voir la page Statistiques">Instagram${x.date ? `, ${dateCourte(x.date.slice(0, 10), { day: "numeric", month: "short" })}` : ""} : ${chiffres.join(" · ") || "pas encore de chiffres"}</button>`;
    });
}
function remplirLiens() {
  if (!projet) return;
  const origine = projet.origine && autresProjets.find((a) => a.slug === projet.origine);
  const declinaisons = autresProjets.filter((a) => a.origine === projet.slug);
  $("#liens-projet").innerHTML = [
    ...puceStats(),
    projet.mosaique ? `<button class="puce" data-action="mosaique" title="Voir les trois morceaux et leur ordre de publication">Mosaïque${pieceDe({ mosaique: projet.mosaique, apercu: projet.diapos[0] }) ? ` · ${PIECES[pieceDe({ mosaique: projet.mosaique, apercu: projet.diapos[0] })].toLowerCase()}` : ""}</button>` : "",
    ...(projet.demandes ?? []).filter((d) => d.type === "finition").map((d) => `<button class="puce" data-annuler-demande="${esc(d.id)}" title="${esc(d.consigne)} Cliquez pour annuler.">Mise au propre demandée à l'IA ✕</button>`),
    projet.archive ? `<button class="puce" data-action="desarchiver" title="Ce projet est archivé : cliquez pour le remettre à l'accueil">Archivé · sortir des archives</button>` : "",
    projet.serie ? `<button class="puce" data-action="serie" title="Série">${esc(series.find((x) => x.id === projet.serie)?.nom ?? "Série")}${projet.numero ? ` · n°${projet.numero}` : ""}</button>` : "",
    projet.origine ? `<button class="puce" data-ouvrir-projet="${esc(projet.origine)}" title="Ouvrir le post d'origine">Déclinaison de « ${esc(origine?.titre ?? projet.origine)} »</button>` : "",
    ...declinaisons.map((a) => `<button class="puce" data-ouvrir-projet="${esc(a.slug)}" title="Ouvrir la déclinaison">${esc(ABREV[a.format] ?? a.format)} : ${esc(a.titre)}</button>`),
  ].join("");
}
for (const id of ["titre", "format", "pied", "decor", "statut", "date"]) {
  $(`#${id}`).addEventListener(id === "titre" ? "input" : "change", (e) => modifier(() => (projet[id] = e.target.value)));
}

// Mémorise le champ en cours de saisie pour le retrouver après une mise à jour venue d'ailleurs
function memoriserFocus() {
  const el = document.activeElement;
  if (!el || !el.closest?.(".inspecteur, .barre")) return null;
  const sel = el.dataset.champ ? `[data-champ="${el.dataset.champ}"]` : el.matches("[data-alt]") ? "[data-alt]" : el.id ? `#${el.id}` : null;
  return sel && { sel, debut: el.selectionStart, fin: el.selectionEnd, defil: $(".inspecteur").scrollTop };
}
function restaurerFocus(f) {
  if (!f) return;
  const el = $(f.sel);
  $(".inspecteur").scrollTop = f.defil;
  if (!el) return;
  el.focus({ preventScroll: true });
  try { if (f.debut != null) el.setSelectionRange(Math.min(f.debut, el.value.length), Math.min(f.fin, el.value.length)); } catch {}
}

function rafraichir({ inspecteur = false, entete = false, garderFocus = false } = {}) {
  if (!projet) return;
  const focus = garderFocus ? memoriserFocus() : null;
  if (entete) remplirEntete();
  // Liste des diapos
  const liste = $("#liste");
  const lecture = analyserLecture(projet);
  liste.innerHTML = projet.diapos
    .map((d, i) => `<li draggable="true" data-i="${i}" data-id="${d.id}" class="${i === courant ? "actif" : ""}"><span class="num">${i + 1}</span>${vignette(projet, i, 176)}<span class="duree ${lecture.diapos[i].niveau}" title="Temps de lecture estimé : ${lecture.diapos[i].mots} mots">${dureeLisible(lecture.diapos[i].secondes)}</span><div class="actions"><button data-act="haut" title="Monter">↑</button><button data-act="bas" title="Descendre">↓</button><button data-act="dupliquer" title="Dupliquer (Ctrl+D)">⧉</button><button data-act="supprimer" title="Supprimer">✕</button></div></li>`)
    .join("");
  $("#nb").textContent = `${projet.diapos.length} / 20`;
  // Débordements mesurés sur les vignettes (rendu à taille réelle)
  debordements = new Set();
  $$("#liste > li").forEach((li, i) => {
    const c = $(".hg-corps", li);
    if (c && (c.scrollHeight > c.clientHeight + 2 || c.scrollWidth > c.clientWidth + 2)) {
      debordements.add(i);
      li.insertAdjacentHTML("beforeend", `<span class="alerte-vignette">Déborde</span>`);
    }
  });
  rendreApercu();
  if (inspecteur) rendreInspecteur();
  if (inspecteur && !$("#onglet-images").hidden) rendreImages();
  rendreVerifications();
  planifierMesures();
  if (!$("#onglet-legende").hidden) (garderFocus ? rendreLegende() : majApercuLegende());
  rendrePresences();
  restaurerFocus(focus);
  signalerPlusTard();
}

// Contraste sur photo et texte trop petit : mesurés sur les vignettes, un peu après la saisie
let minuterieMesures;
function planifierMesures() {
  clearTimeout(minuterieMesures);
  minuterieMesures = setTimeout(async () => {
    if (!projet) return;
    const slug = projet.slug;
    const m = await mesurer($$("#liste .hg")).catch(() => null);
    if (!m || projet?.slug !== slug) return;
    mesuresDiapos = m;
    rendreVerifications();
  }, 700);
}

function rendreApercu() {
  if (editionApercu || annotation.enDeplacement()) return; // un texte est en cours de saisie (ou un repère en déplacement) sur l'aperçu : on ne le remplace pas
  const zone = $("#apercu");
  const f = FORMATS[projet.format ?? "portrait"];
  const r = zone.getBoundingClientRect();
  const s = Math.min((r.width - 48) / f.l, (r.height - 32) / f.h, 1);
  const larg = Math.max(120, Math.floor(f.l * s));
  zone.innerHTML = projet.diapos.length ? vignette(projet, courant, larg) : `<p class="vide">Ajoutez une diapo pour commencer.</p>`;
  preparerApercu(larg / f.l);
  $("#position").textContent = projet.diapos.length ? `${courant + 1} / ${projet.diapos.length}` : "";
  if ($("#zones").checked && projet.diapos.length) {
    const v = $(".vignette", zone);
    const k = larg / f.l;
    const zones =
      projet.format === "story"
        ? `<div style="top:0;height:${200 * k}px">Barre de la story</div><div style="bottom:0;height:${230 * k}px">Réponse et partage</div>`
        : ["left", "right"].map((c) => `<div class="cote" style="${c}:0;${c === "left" ? "right" : "left"}:auto;width:${((f.l - f.h * 0.75) / 2) * k}px" title="Rogné dans la grille du profil (3:4)"></div>`).join("");
    v.insertAdjacentHTML("beforeend", `<div class="zones">${zones}</div>`);
  }
}
$("#zones").onchange = () => projet && rendreApercu();
new ResizeObserver(() => projet && rendreApercu()).observe($("#apercu"));

// Actions sur la liste
$("#liste").addEventListener("click", (e) => {
  const li = e.target.closest("li");
  if (!li) return;
  const i = Number(li.dataset.i);
  const act = e.target.closest("[data-act]")?.dataset.act;
  if (!act) {
    courant = i;
    return rafraichir({ inspecteur: true });
  }
  e.stopPropagation();
  modifier(
    () => {
      const d = projet.diapos;
      if (act === "haut" && i > 0) [d[i - 1], d[i]] = [d[i], d[i - 1]], (courant = i - 1);
      if (act === "bas" && i < d.length - 1) [d[i + 1], d[i]] = [d[i], d[i + 1]], (courant = i + 1);
      if (act === "dupliquer") d.splice(i + 1, 0, { ...structuredClone(d[i]), id: nouvelId() }), (courant = i + 1);
      if (act === "supprimer") {
        if (d.length === 1) return toast("Un projet garde au moins une diapo.");
        d.splice(i, 1);
        if (courant >= i && courant > 0) courant--;
        toast("Diapo supprimée (Ctrl+Z pour annuler)");
      }
    },
    { inspecteur: true },
  );
});

// Glisser-déposer pour réordonner
let glisse = null;
$("#liste").addEventListener("dragstart", (e) => {
  glisse = Number(e.target.closest("li")?.dataset.i);
  e.target.closest("li")?.classList.add("glisse");
  e.dataTransfer.effectAllowed = "move";
});
$("#liste").addEventListener("dragover", (e) => {
  e.preventDefault();
  $$("#liste > li").forEach((l) => l.classList.remove("cible"));
  e.target.closest("li")?.classList.add("cible");
});
$("#liste").addEventListener("drop", (e) => {
  e.preventDefault();
  const cible = Number(e.target.closest("li")?.dataset.i);
  if (glisse == null || Number.isNaN(cible) || cible === glisse) return rafraichir();
  modifier(
    () => {
      const [d] = projet.diapos.splice(glisse, 1);
      projet.diapos.splice(cible, 0, d);
      courant = cible;
    },
    { inspecteur: true },
  );
});
$("#liste").addEventListener("dragend", () => ((glisse = null), $$("#liste > li").forEach((l) => l.classList.remove("glisse", "cible"))));

// ---------- Édition directe sur l'aperçu (EDI-01) et recadrage à la souris (EDI-03) ----------
// Un clic sur un texte de la grande diapo le rend modifiable sur place (on y voit la syntaxe
// *accent* et les retours à la ligne) ; glisser la photo la recadre, la molette zoome. Tout passe
// par modifier(), donc par les mêmes opérations que l'inspecteur (annulation, IA en direct).

let editionApercu = null; // { el, cible, id }
let ciblesApercu = []; // { champ, type, ligne?, partie? } pour chaque texte modifiable de la diapo
let echelleApercu = 1;
const paireBrute = (l) => {
  const [a, ...b] = l.split("|");
  return [a, b.join("|")];
};

// Valeur source (avant mise en forme) d'un texte de la diapo
function valeurCible(d, c) {
  const v = String(d.champs[c.champ] ?? valeursParDefaut(d.modele)[c.champ] ?? "");
  if (c.ligne == null) return v;
  const l = v.split("\n")[c.ligne] ?? "";
  return c.partie == null ? l.trim() : paireBrute(l)[c.partie].trim();
}

// Repère les éléments de la diapo qui affichent un champ texte (ou une ligne d'une liste)
function preparerApercu(echelle) {
  echelleApercu = echelle;
  ciblesApercu = [];
  const zone = $("#apercu");
  const hg = $(".hg", zone);
  const d = projet.diapos[courant];
  if (!hg || !d) return majAideApercu(d, null);
  $(".echelle", zone).style.setProperty("--k", String(1 / echelle));
  const m = MODELES[d.modele];
  const vals = { ...valeursParDefaut(d.modele), ...d.champs };
  const tmp = document.createElement("div");
  const cle = (s) => ((tmp.innerHTML = riche(s)), tmp.innerHTML);
  const candidats = new Map();
  const ajouter = (html, c) => html && !candidats.has(html) && candidats.set(html, c);
  for (const c of m?.champs ?? []) {
    if (c.type !== "texte" && c.type !== "zone") continue;
    const v = String(vals[c.id] ?? "");
    if (!v.trim()) continue;
    ajouter(cle(v), { champ: c.id, type: c.type });
    if (c.type === "zone")
      v.split("\n").forEach((l, k) => {
        if (!l.trim()) return;
        ajouter(cle(l.trim()), { champ: c.id, type: c.type, ligne: k });
        if (l.includes("|")) paireBrute(l).forEach((x, n) => x.trim() && ajouter(cle(x.trim()), { champ: c.id, type: c.type, ligne: k, partie: n }));
      });
  }
  for (const el of $$(".hg-cadre *", hg)) {
    if (el.closest(".hg-pied, [data-edit], svg")) continue;
    const c = candidats.get(el.innerHTML.trim());
    if (!c) continue;
    el.dataset.edit = String(ciblesApercu.push(c) - 1);
    el.title = "Cliquer pour modifier";
  }
  majAideApercu(d, hg);
}

function majAideApercu(d, hg) {
  const aide = $("#aide-apercu");
  if (!aide || annotation.aide()) return;
  const morceaux = [];
  if (ciblesApercu.length) morceaux.push("Cliquez un texte pour le modifier sur place");
  if (hg && cadrages(d, hg).length) morceaux.push(MODELES[d.modele]?.champs.some((c) => c.id === "zoom") ? "glissez la photo pour la recadrer, molette pour zoomer" : "glissez la photo pour la recadrer");
  aide.textContent = morceaux.length ? `${morceaux.join(" · ")}.` : "";
}

function editerSurApercu(el) {
  const d = projet.diapos[courant];
  const cible = ciblesApercu[Number(el.dataset.edit)];
  if (!d || !cible) return;
  editionApercu = { el, cible, id: d.id };
  el.classList.add("en-edition");
  el.removeAttribute("title");
  el.textContent = valeurCible(d, cible);
  el.contentEditable = "plaintext-only";
  el.spellcheck = true;
  el.focus();
  getSelection().selectAllChildren(el);
  champActif = cible.champ;
  signalerPlusTard();
}

function finirEditionApercu(garder = true) {
  const e = editionApercu;
  if (!e) return;
  editionApercu = null;
  champActif = null;
  const d = projet?.diapos.find((x) => x.id === e.id);
  if (!garder || !d) return projet && rendreApercu();
  const { champ, type, ligne, partie } = e.cible;
  let saisi = e.el.innerText.replace(/\r/g, "").replace(/\n+$/, "");
  const avant = String(d.champs[champ] ?? valeursParDefaut(d.modele)[champ] ?? "");
  let apres;
  if (ligne == null) apres = type === "texte" ? saisi.replace(/\s*\n\s*/g, " ") : saisi;
  else {
    // Une ligne d'une liste : on remplace seulement elle (et seulement sa moitié pour « gauche | droite »)
    saisi = saisi.replace(/\s*\n\s*/g, " ").trim();
    const ls = avant.split("\n");
    const l = ls[ligne] ?? "";
    if (partie == null) ls[ligne] = saisi;
    else {
      const [a, b] = paireBrute(l);
      ls[ligne] = partie === 0 ? `${saisi}${a.endsWith(" ") ? " " : ""}|${b}` : `${a}|${b.startsWith(" ") ? " " : ""}${saisi}`;
    }
    apres = ls.join("\n");
  }
  if (apres === avant) return rendreApercu();
  modifier(() => (d.champs[champ] = apres), { inspecteur: true });
}

$("#apercu").addEventListener("keydown", (e) => {
  if (!editionApercu) return;
  e.stopPropagation();
  if (e.key === "Escape") return e.preventDefault(), finirEditionApercu(false);
  const uneLigne = editionApercu.cible.type === "texte" || editionApercu.cible.ligne != null;
  if (e.key === "Enter" && (uneLigne || e.ctrlKey || e.metaKey)) return e.preventDefault(), finirEditionApercu(true);
});
$("#apercu").addEventListener("focusout", (e) => editionApercu?.el === e.target && finirEditionApercu(true));

// Photos recadrables de la diapo : champs de position (et de zoom) qui les pilotent
function cadrages(d, hg) {
  const ids = new Set((MODELES[d?.modele]?.champs ?? []).map((c) => c.id));
  const photos = $$(".hg-photo", hg);
  if (ids.has("posAvant")) return [{ el: photos[0], x: "posAvant" }, { el: photos[1], x: "posApres" }].filter((c) => c.el);
  if (ids.has("posX") && photos[0]) return [{ el: photos[0], x: "posX", y: "posY", zoom: ids.has("zoom") ? "zoom" : null }];
  return [];
}
function cadrageSous(x, y) {
  const hg = $("#apercu .hg");
  const d = projet?.diapos[courant];
  if (!hg || !d) return null;
  const v = hg.getBoundingClientRect();
  if (x < v.left || x > v.right || y < v.top || y > v.bottom) return null; // la photo d'une mosaïque dépasse de la diapo
  return cadrages(d, hg).find((c) => {
    const r = c.el.getBoundingClientRect();
    return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
  }) ?? null;
}

const imagesChargees = new Map();
function tailleImage(src) {
  if (!imagesChargees.has(src))
    imagesChargees.set(src, new Promise((ok) => {
      const im = new Image();
      im.onload = () => ok({ l: im.naturalWidth, h: im.naturalHeight });
      im.onerror = () => ok(null);
      im.src = src;
    }));
  return imagesChargees.get(src);
}

// Pastilles et loupes sur la photo (CRE-06) : avant les écouteurs du recadrage, pour passer devant eux
const annotation = annotateur({ diapo: () => projet?.diapos[courant], modifier, edition: () => !!editionApercu, tailleImage });

let recadrage = null;
$("#apercu").addEventListener("pointerdown", async (e) => {
  if (e.button !== 0 || editionApercu || e.target.closest("[data-edit]")) return;
  const c = cadrageSous(e.clientX, e.clientY);
  if (!c) return;
  e.preventDefault();
  const d = projet.diapos[courant];
  const vals = { ...valeursParDefaut(d.modele), ...d.champs };
  const src = c.el.style.backgroundImage.match(/url\(["']?(.*?)["']?\)/)?.[1];
  const etat = { c, d, x0: e.clientX, y0: e.clientY, px: Number(vals[c.x] ?? 50), py: c.y ? Number(vals[c.y] ?? 50) : 50, bouge: false };
  recadrage = etat;
  $("#apercu").setPointerCapture(e.pointerId);
  $("#apercu").classList.add("recadre");
  const t = src && (await tailleImage(src));
  if (recadrage !== etat || !t) return;
  // Course du cadrage en pixels de la diapo : la photo est en « cover » (marge = ce qui dépasse),
  // puis agrandie de z autour du point cadré, ce qui ajoute (z - 1) × la taille du cadre
  const W = c.el.offsetWidth, H = c.el.offsetHeight;
  const z = (c.zoom ? Number(vals[c.zoom] ?? 100) : 100) / 100;
  const k = Math.max(W / t.l, H / t.h);
  etat.marge = { x: (z - 1) * W + z * (t.l * k - W), y: (z - 1) * H + z * (t.h * k - H) };
});
$("#apercu").addEventListener("pointermove", (e) => {
  const r = recadrage;
  if (!r) {
    // Curseur : main sur une photo recadrable
    if (projet && !editionApercu) $("#apercu").classList.toggle("sur-photo", !e.target.closest("[data-edit]") && !!cadrageSous(e.clientX, e.clientY));
    return;
  }
  if (!r.marge) return;
  const dx = (e.clientX - r.x0) / echelleApercu, dy = (e.clientY - r.y0) / echelleApercu;
  if (Math.abs(dx) + Math.abs(dy) > 3) r.bouge = true;
  const borne = (v) => Math.round(Math.max(0, Math.min(100, v)) * 10) / 10;
  // Glisser vers la droite montre la partie gauche de la photo : la position diminue
  r.nx = r.marge.x > 0.5 ? borne(r.px - (dx / r.marge.x) * 100) : r.px;
  r.ny = r.c.y && r.marge.y > 0.5 ? borne(r.py - (dy / r.marge.y) * 100) : r.py;
  r.c.el.style.backgroundPosition = `${r.nx}% ${r.c.y ? r.ny : 50}%`;
  if (r.c.el.style.transform) r.c.el.style.transformOrigin = r.c.el.style.backgroundPosition;
  // Les repères suivent le détail qu'ils montrent
  const calque = $("#apercu .hg-calque");
  calque?.style.setProperty("--px", r.nx / 100);
  if (r.c.y) calque?.style.setProperty("--py", r.ny / 100);
});
function finirRecadrage() {
  const r = recadrage;
  if (!r) return;
  recadrage = null;
  $("#apercu").classList.remove("recadre");
  if (!r.bouge || r.nx == null) return;
  modifier(() => {
    r.d.champs[r.c.x] = r.nx;
    if (r.c.y) r.d.champs[r.c.y] = r.ny;
  }, { inspecteur: true });
}
$("#apercu").addEventListener("pointerup", finirRecadrage);
$("#apercu").addEventListener("pointercancel", finirRecadrage);
$("#apercu").addEventListener("click", (e) => {
  const el = e.target.closest("[data-edit]");
  if (el && !editionApercu) editerSurApercu(el);
});
$("#apercu").addEventListener("wheel", (e) => {
  const c = !editionApercu && cadrageSous(e.clientX, e.clientY);
  if (!c?.zoom) return;
  e.preventDefault();
  const d = projet.diapos[courant];
  const z = Number(d.champs[c.zoom] ?? 100);
  const nz = Math.max(100, Math.min(200, z + (e.deltaY < 0 ? 5 : -5)));
  if (nz !== z) modifier(() => (d.champs[c.zoom] = nz), { inspecteur: true });
}, { passive: false });

// Ajustement automatique du texte (EDI-02) : mesuré sur la vignette de la diapo, à taille réelle
function ajusterDiapo(i = courant, { silencieux = false } = {}) {
  const hg = $$("#liste .hg")[i];
  const d = projet.diapos[i];
  if (!hg || !d) return false;
  const t = tailleIdeale(hg);
  const actuelle = Number(d.champs.taille ?? 100);
  if (!t) {
    if (!silencieux) toast("Même réduit à 85 %, le texte ne tient pas : raccourcissez-le ou retirez une carte.", null, 5000);
    return false;
  }
  if (t === actuelle) {
    if (!silencieux) toast(t === 100 ? "Le texte tient déjà en taille normale." : `Le texte est déjà à la bonne taille (${t} %).`);
    return false;
  }
  modifier(() => (d.champs.taille = t), { inspecteur: true });
  if (!silencieux) toast(t < actuelle ? `Texte réduit à ${t} % : tout tient dans le cadre.` : `Texte agrandi à ${t} % : il tient toujours dans le cadre.`);
  return true;
}
function ajusterTout() {
  const n = [...debordements].filter((i) => ajusterDiapo(i, { silencieux: true })).length;
  toast(n ? `${n} diapo${n > 1 ? "s" : ""} ajustée${n > 1 ? "s" : ""}.` : "Aucune diapo n'a pu être ajustée : raccourcissez le texte.", null, 4000);
}

// ---------- Inspecteur : diapo ----------

function rendreInspecteur() {
  const el = $("#onglet-diapo");
  const d = projet.diapos[courant];
  if (!d) return (el.innerHTML = "");
  const m = MODELES[d.modele];
  const champs = m.champs
    .filter((c) => !c.decor && !c.reperes) // réglés à part : onglet Images IA, bloc « Repères »
    .map((c) => {
      const v = d.champs[c.id] ?? c.defaut ?? "";
      const aide = c.aide ? `<small>${esc(c.aide)}</small>` : "";
      switch (c.type) {
        case "texte":
          return `<label class="champ"><span>${c.label}</span><input data-champ="${c.id}" value="${esc(v)}">${aide}</label>`;
        case "zone":
          return `<label class="champ"><span>${c.label}</span><textarea data-champ="${c.id}" rows="${Math.min(8, Math.max(2, String(v).split("\n").length + 1))}">${esc(v)}</textarea>${aide}</label>`;
        case "choix":
          return `<label class="champ"><span>${c.label}</span><select data-champ="${c.id}">${Object.entries(c.options)
            .map(([k, n]) => `<option value="${k}" ${k === v ? "selected" : ""}>${n}</option>`)
            .join("")}</select></label>`;
        case "case":
          return `<label class="champ champ-case"><input type="checkbox" data-champ="${c.id}" ${v ? "checked" : ""}>${c.label}</label>`;
        case "curseur":
          if (c.id === "taille")
            return `<label class="champ"><span>${c.label}<em><b data-val>${v}</b> % <button class="btn lien" data-action="ajuster-diapo" title="Trouve la plus grande taille où tout le texte tient dans le cadre">Ajuster</button></em></span><input type="range" min="${c.min}" max="${c.max}" data-champ="${c.id}" value="${v}">${aide}</label>`;
          return `<label class="champ"><span>${c.label}<em>${v}</em></span><input type="range" min="${c.min ?? 0}" max="${c.max ?? 100}" data-champ="${c.id}" value="${v}"></label>`;
        case "image":
          return `<div class="champ"><span>${c.label}</span><div class="choix-image"><span class="mini-photo" style="background-image:url('${encodeURI(v)}')"></span><div><button class="btn" data-image="${c.id}">Choisir une image</button>${c.facultatif && v ? `<button class="btn lien" data-sans-image="${c.id}">Retirer</button>` : ""}${v ? `<code title="${esc(v)}">${esc(v)}</code>` : ""}</div></div></div>`;
        case "icone":
          return `<div class="champ"><span>${c.label}</span><div class="icones">${["", ...Object.keys(ICONES)]
            .map((k) => `<button data-icone="${k}" data-pour="${c.id}" title="${k || "Aucune"}" aria-pressed="${k === v}">${k ? svgIcone(k) : '<span class="aucune">aucune</span>'}</button>`)
            .join("")}</div></div>`;
      }
    })
    .join("");
  el.innerHTML = `
    <div class="modele-actuel"><div><b>${m.nom}</b><span>${m.description}</span></div><button class="btn" data-action="changer-modele">Changer</button></div>
    ${champs}
    ${annotation.html(d)}
    <div class="champ"><span>Image de décor <em>${d.champs.decorImage ? "posée" : "aucune"} <button class="btn lien" data-onglet="images">${d.champs.decorImage ? "Régler" : "Ajouter"}</button></em></span></div>
    <hr class="separateur">
    <label class="champ"><span>Texte alternatif <em><button class="btn lien" data-action="alt-auto">Proposer</button></em></span><textarea data-alt rows="2" placeholder="Décrivez l'image pour les personnes qui ne la voient pas.">${esc(d.alt ?? "")}</textarea></label>`;
}

$("#onglet-diapo").addEventListener("input", (e) => {
  const t = e.target;
  const d = projet.diapos[courant];
  if (t.matches("[data-alt]")) return modifier(() => (d.alt = t.value));
  const id = t.dataset.champ;
  if (!id) return;
  const v = t.type === "checkbox" ? t.checked : t.type === "range" ? Number(t.value) : t.value;
  if (t.type === "range") {
    const em = t.previousElementSibling.querySelector("em");
    (em.querySelector("[data-val]") ?? em).textContent = v;
  }
  modifier(() => (d.champs[id] = v));
});
$("#onglet-diapo").addEventListener("click", (e) => {
  const d = projet.diapos[courant];
  const ic = e.target.closest("[data-icone]");
  if (ic) {
    modifier(() => (d.champs[ic.dataset.pour] = ic.dataset.icone));
    $$("[data-icone]", e.currentTarget).forEach((b) => b.setAttribute("aria-pressed", b === ic));
    return;
  }
  const sans = e.target.closest("[data-sans-image]");
  if (sans) return modifier(() => (d.champs[sans.dataset.sansImage] = ""), { inspecteur: true });
  const im = e.target.closest("[data-image]");
  if (im) return choisirImage(d.champs[im.dataset.image], (url) => modifier(() => (d.champs[im.dataset.image] = url), { inspecteur: true }));
  if (e.target.closest('[data-action="alt-auto"]')) {
    modifier(() => (d.alt = altAuto(d)), { inspecteur: true });
  }
});

// Galerie des modèles : ajout d'une diapo ou changement de modèle
function galerieModeles(titre, actuel, choisir, choisirMien = null) {
  const p = { format: projet.format, decor: projet.decor, pied: "aucun", diapos: [] };
  const groupes = {};
  for (const [k, m] of Object.entries(MODELES)) (groupes[m.groupe] ??= []).push(k);
  const corps = ouvrirModale(
    titre,
    `<div class="grille-modeles">${choisirMien && modeles.length ? `<h3>Mes modèles</h3>${modeles.map((m) => `<button class="carte-modele" data-mien="${esc(m.id)}">${carteMien(m, 152, projet.format, projet.decor)}<b>${esc(m.nom)}</b><span>${tailleModele(m)}</span></button>`).join("")}` : ""}${Object.entries(groupes)
      .map(
        ([g, ks]) =>
          `<h3>${g}</h3>${ks
            .map((k) => {
              p.diapos = [{ modele: k, champs: valeursParDefaut(k) }];
              return `<button class="carte-modele" data-modele="${k}" aria-pressed="${k === actuel}">${vignette(p, 0, 152)}<b>${MODELES[k].nom}</b><span>${MODELES[k].description}</span></button>`;
            })
            .join("")}`,
      )
      .join("")}</div>`,
  );
  corps.onclick = (e) => {
    const b = e.target.closest("[data-modele], [data-mien]");
    if (!b) return;
    corps.onclick = null;
    fermerModale();
    if (b.dataset.mien) return choisirMien(modeles.find((m) => m.id === b.dataset.mien));
    choisir(b.dataset.modele);
  };
}

function ajouterDiapo() {
  galerieModeles("Ajouter une diapo", null, (k) => {
    modifier(
      () => {
        const d = diapo(k);
        d.alt = altAuto(d);
        projet.diapos.splice(courant + 1, 0, d);
        courant += 1;
      },
      { inspecteur: true },
    );
  }, insererModele);
}

function changerModele() {
  const d = projet.diapos[courant];
  galerieModeles("Changer de modèle", d.modele, (k) => {
    // On garde les valeurs des champs communs (titre, texte, fond…)
    modifier(
      () => {
        const ids = new Set(MODELES[k].champs.map((c) => c.id));
        const garde = Object.fromEntries(Object.entries(d.champs).filter(([id, v]) => ids.has(id) && v !== "" && v != null));
        if (garde.titre == null && d.champs.citation) garde.titre = d.champs.citation;
        projet.diapos[courant] = { ...d, modele: k, champs: { ...valeursParDefaut(k), ...garde } };
      },
      { inspecteur: true },
    );
  });
}

// ---------- Choix d'une image (EDI-04) ----------
// Vos médias et les images du site, avec leurs étiquettes, leur définition et les projets qui les
// utilisent. Pour les renommer, remplacer ou supprimer : page « Médias » (page-medias.js).

const FILTRES_MEDIAS = { "": "Toutes", medias: "Mes médias", site: "Site", inutilisees: "Jamais utilisées", utilisees: "Déjà utilisées", basses: "Basse résolution" };
let rechargerMediatheque = null;

async function choisirImage(actuelle, choisir) {
  const corps = ouvrirModale("Choisir une image", `<p class="charge">Chargement…</p>`);
  const etat = { liste: [], q: "", filtre: lireLocal("media-filtre", ""), etiquette: "", detail: actuelle || null };
  corps.innerHTML = `
    <div class="media-outils">
      <input id="media-q" type="search" placeholder="Rechercher un nom, une étiquette, un projet…" aria-label="Rechercher une image">
      <div class="puces" id="media-filtres"></div>
    </div>
    <div class="puces media-etiquettes" id="media-etiquettes"></div>
    <div id="media-detail"></div>
    <label class="depot" id="depot">Glissez vos photos ici ou <u>parcourez</u> (jpg, png, webp). Elles sont rangées dans <code>instagram/medias</code>.<input type="file" accept="image/png,image/jpeg,image/webp,image/avif" multiple hidden></label>
    <div id="media-grille"></div>
    <p class="aide-plan">Charte : plans serrés, lumière naturelle, peu de personnes, jamais de photo de banque d'images. Au moins 1080 px de côté pour une photo plein cadre.</p>`;

  const visibles = () => {
    return etat.liste.filter(
      (m) =>
        correspond(m, etat.q) &&
        (!etat.etiquette || m.etiquettes.includes(etat.etiquette)) &&
        ({ medias: m.source === "medias", site: m.source === "site", utilisees: m.usages.length > 0, inutilisees: !m.usages.length, basses: m.basse }[etat.filtre] ?? true),
    );
  };
  const carte = (m) => {
    const ici = projet && m.usages.some((u) => u.projet === projet.slug);
    return `<div class="carte-media${m.url === actuelle ? " actuelle" : ""}" data-url="${esc(m.url)}" title="${esc(m.nom)}">
      <button class="vignette-media" data-media="${esc(m.url)}" style="background-image:url('${encodeURI(m.url)}')" aria-label="Choisir ${esc(m.nom)}"></button>
      <div class="badges-media">${m.basse ? `<span class="badge-media alerte" title="Moins de ${1080} px de côté">${m.l} × ${m.h}</span>` : ""}${m.usages.length ? `<span class="badge-media${ici ? " ici" : ""}" title="${esc(m.usages.map((u) => u.titre).join(", "))}">${ici ? "Ce projet" : `Utilisée${m.usages.length > 1 ? ` ×${m.usages.length}` : ""}`}</span>` : ""}</div>
      <button class="info-media" data-info="${esc(m.url)}" title="Détails et étiquettes">i</button>
      ${m.etiquettes.length ? `<span class="tags-media">${m.etiquettes.map(esc).join(" · ")}</span>` : ""}
    </div>`;
  };
  const rendreGrille = () => {
    $("#media-filtres", corps).innerHTML = Object.entries(FILTRES_MEDIAS)
      .map(([k, n]) => `<button class="puce" data-filtre-media="${k}" aria-pressed="${etat.filtre === k}">${n}${k === "basses" ? ` (${etat.liste.filter((m) => m.basse).length})` : ""}</button>`)
      .join("");
    const tags = [...new Set(etat.liste.flatMap((m) => m.etiquettes))].sort((a, b) => a.localeCompare(b, "fr"));
    $("#media-etiquettes", corps).innerHTML = tags.length ? tags.map((t) => `<button class="puce" data-etiquette="${esc(t)}" aria-pressed="${etat.etiquette === t}">#${esc(t)}</button>`).join("") : "";
    const v = visibles();
    const parSource = (src, titre) => {
      const l = v.filter((m) => m.source === src);
      return l.length ? `<h3>${titre} <span class="compte">${l.length}</span></h3><div class="grille-medias">${l.map(carte).join("")}</div>` : "";
    };
    $("#media-grille", corps).innerHTML = v.length ? parSource("medias", "Vos médias") + parSource("site", "Images du site") : `<p class="vide petit">Aucune image ne correspond.</p>`;
  };
  const rendreDetail = () => {
    const m = etat.liste.find((x) => x.url === etat.detail);
    const el = $("#media-detail", corps);
    if (!m) return (el.innerHTML = "");
    el.innerHTML = `<div class="detail-media">
      <div class="detail-photo" style="background-image:url('${encodeURI(m.url)}')"></div>
      <div class="detail-infos">
        <b>${esc(m.nom)}</b>
        <span class="doux">${definitionLisible(m)} · ${m.source === "medias" ? "vos médias" : "site"}</span>
        ${m.basse ? `<p class="alerte-media">Moins de 1080 px de côté : en plein cadre, la photo sera agrandie, donc floue. Elle convient pour une vignette ou un portrait.</p>` : ""}
        <label class="champ"><span>Étiquettes</span><input id="media-tags" value="${esc(m.etiquettes.join(", "))}" placeholder="basilic, récolte, serre…"><small>Séparées par des virgules. Elles servent à retrouver la photo.</small></label>
        <div class="usages-media">${m.usages.length ? `<span class="doux">Utilisée dans :</span>${m.usages.map((u) => `<button class="puce" data-ouvrir-projet="${esc(u.projet)}" title="Ouvrir le projet">${esc(u.titre)} · diapo${u.diapos.length > 1 ? "s" : ""} ${u.diapos.join(", ")}</button>`).join("")}` : `<span class="doux">Jamais utilisée.</span>`}</div>
        <div class="actions-modale"><button class="btn" data-fermer-detail>Fermer</button><button class="btn" data-enregistrer-tags>Enregistrer les étiquettes</button><button class="btn principal" data-utiliser="${esc(m.url)}">Utiliser cette image</button></div>
      </div>
    </div>`;
  };
  const charger = async () => {
    etat.liste = await api("medias");
    if (!$("#media-grille", corps)?.isConnected) return;
    rendreGrille();
    rendreDetail();
  };
  rechargerMediatheque = () => $("#media-grille", corps)?.isConnected && charger();

  const envoyerFichiers = async (fichiers) => {
    const derniere = (await importerFichiers(fichiers, { projet: projet?.slug })).at(-1);
    if (derniere) (actuelle = derniere), (etat.detail = derniere), (etat.filtre = ""), (etat.q = ""), ($("#media-q", corps).value = "");
    await charger();
  };
  const depot = $("#depot", corps);
  $("input", depot).onchange = (e) => envoyerFichiers([...e.target.files]);
  depot.ondragover = (e) => (e.preventDefault(), depot.classList.add("survol"));
  depot.ondragleave = () => depot.classList.remove("survol");
  depot.ondrop = (e) => (e.preventDefault(), depot.classList.remove("survol"), envoyerFichiers([...e.dataTransfer.files]));
  $("#media-q", corps).oninput = (e) => ((etat.q = e.target.value), rendreGrille());

  const enregistrerTags = async () => {
    const url = etat.detail;
    const valeur = $("#media-tags", corps)?.value ?? "";
    try {
      const r = await envoyer("medias/etiquettes", "PUT", { url, etiquettes: valeur.split(",") });
      const m = etat.liste.find((x) => x.url === url);
      if (m) m.etiquettes = r.etiquettes;
      rendreGrille();
      rendreDetail();
      toast("Étiquettes enregistrées");
    } catch (e) {
      toast(e.message);
    }
  };
  corps.onclick = (e) => {
    const f = e.target.closest("[data-filtre-media]");
    if (f) return (etat.filtre = f.dataset.filtreMedia), ecrireLocal("media-filtre", etat.filtre), rendreGrille();
    const t = e.target.closest("[data-etiquette]");
    if (t) return (etat.etiquette = etat.etiquette === t.dataset.etiquette ? "" : t.dataset.etiquette), rendreGrille();
    const info = e.target.closest("[data-info]");
    if (info) return (etat.detail = info.dataset.info), rendreDetail(), $("#media-detail", corps).scrollIntoView({ block: "nearest", behavior: "smooth" });
    if (e.target.closest("[data-fermer-detail]")) return (etat.detail = null), rendreDetail();
    if (e.target.closest("[data-enregistrer-tags]")) return enregistrerTags();
    const url = e.target.closest("[data-utiliser]")?.dataset.utiliser ?? e.target.closest("[data-media]")?.dataset.media;
    if (!url) return;
    if (!e.target.closest("[data-utiliser]") && etat.liste.find((m) => m.url === url)?.basse && !confirm("Cette image fait moins de 1080 px de côté : elle risque d'être floue en plein cadre. L'utiliser quand même ?")) return;
    corps.onclick = null;
    rechargerMediatheque = null;
    fermerModale();
    choisir(url);
  };
  corps.onkeydown = (e) => e.key === "Enter" && e.target.id === "media-tags" && (e.preventDefault(), enregistrerTags());
  await charger();
}

// ---------- Historique des versions (EDI-05) ----------
// Le serveur garde l'état du projet toutes les 10 minutes d'édition (2 jours), puis un par jour
// (90 jours), dans instagram/historique. On peut revoir une version et y revenir, même après avoir
// fermé la page ; une restauration est elle-même une version, donc réversible.

const jourVersion = (iso) => {
  const j = iso.slice(0, 10), auj = new Date();
  const local = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const jl = local(new Date(iso));
  if (jl === local(auj)) return "Aujourd'hui";
  if (jl === local(new Date(auj - 864e5))) return "Hier";
  return new Date(iso).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" }) || j;
};
const heureCourte = (iso) => new Date(iso).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });

async function fenetreVersions() {
  await sauver();
  const slug = projet.slug;
  const corps = ouvrirModale("Historique des versions", `<p class="charge">Chargement…</p>`);
  const liste = await api(`projets/${slug}/versions`).catch((e) => (toast(e.message), []));
  if (projet?.slug !== slug) return;
  if (!liste.length) return (corps.innerHTML = `<p class="vide">Pas encore de version enregistrée : elles se créent au fil des modifications.</p>`);
  const jours = new Map();
  for (const v of liste) {
    const j = jourVersion(v.quand ?? v.debut);
    if (!jours.has(j)) jours.set(j, []);
    jours.get(j).push(v);
  }
  const ligne = (v, k) => {
    const debut = heureCourte(v.debut), fin = heureCourte(v.quand ?? v.debut);
    const qui = [...new Set(v.auteurs.map(nom))].join(", ");
    return `<li class="version${k === 0 ? " actuelle" : ""}" data-version="${esc(v.id)}">
      <div class="version-mini">${v.apercu ? vignette({ format: v.format, decor: v.decor, pied: "aucun", diapos: [v.apercu] }, 0, 64) : ""}</div>
      <div class="version-infos"><b>${debut === fin ? fin : `${debut} – ${fin}`}${k === 0 ? ` <span class="badge-media ici">Version actuelle</span>` : ""}${v.restauration ? ` <span class="badge-media">Restauration</span>` : ""}</b>
        <span>${esc(v.titre ?? "")} · ${v.diapos} diapo${v.diapos > 1 ? "s" : ""}${qui ? ` · ${esc(qui)}` : ""}</span>
        ${v.messages.length ? `<small>${esc(v.messages.slice(-2).join(" · "))}</small>` : ""}</div>
      <div class="version-actions"><button class="btn petit" data-voir-version="${esc(v.id)}">Voir</button>${k === 0 ? "" : `<button class="btn petit" data-restaurer="${esc(v.id)}">Restaurer</button>`}</div>
    </li>`;
  };
  let k = 0;
  corps.innerHTML = `<p class="aide-plan">L'état du projet est gardé toutes les 10 minutes d'édition pendant 2 jours, puis une fois par jour pendant 90 jours (dossier <code>instagram/historique</code>). Restaurer une version est réversible : l'état actuel reste dans l'historique.</p>
    <div id="version-detail"></div>
    ${[...jours].map(([j, vs]) => `<h3>${esc(j.charAt(0).toUpperCase() + j.slice(1))}</h3><ul class="versions">${vs.map((v) => ligne(v, k++)).join("")}</ul>`).join("")}`;

  corps.onclick = async (e) => {
    const voir = e.target.closest("[data-voir-version]")?.dataset.voirVersion;
    if (voir) {
      const v = await api(`projets/${slug}/versions/${encodeURIComponent(voir)}`).catch((err) => toast(err.message));
      if (!v) return;
      const p = { ...v.projet, diapos: v.projet.diapos ?? [] };
      const info = liste.find((x) => x.id === voir);
      $("#version-detail", corps).innerHTML = `<div class="detail-version"><div class="detail-version-tete"><b>${esc(jourVersion(v.quand ?? info.debut))}, ${heureCourte(v.quand ?? info.debut)} · ${esc(p.titre ?? "")}</b><div class="actions-modale"><button class="btn" data-fermer-version>Fermer</button>${voir === liste[0].id ? "" : `<button class="btn principal" data-restaurer="${esc(voir)}">Restaurer cette version</button>`}</div></div>
        <div class="apercu-plan">${p.diapos.map((_, i) => vignette(p, i, 150)).join("")}</div>
        ${p.legende?.texte ? `<details><summary>Légende</summary><p class="legende-version">${esc(p.legende.texte)}</p></details>` : ""}</div>`;
      return $("#version-detail", corps).scrollIntoView({ block: "nearest", behavior: "smooth" });
    }
    if (e.target.closest("[data-fermer-version]")) return ($("#version-detail", corps).innerHTML = "");
    const id = e.target.closest("[data-restaurer]")?.dataset.restaurer;
    if (!id) return;
    const actuelle = liste[0].id;
    fermerModale();
    await restaurer(slug, id, actuelle);
  };
}

async function restaurer(slug, id, retour = null) {
  await sauver();
  return enFile(async () => {
    try {
      const r = await api(`projets/${slug}/restaurer`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ version: id, auteur: "humain", source: CLIENT }) });
      if (projet?.slug !== slug) return;
      if (!r.ops) return toast("Le projet est déjà dans cet état.");
      const distantes = integrer(r.projet, base);
      courant = Math.min(courant, projet.diapos.length - 1);
      rafraichir({ inspecteur: true, entete: true });
      journal({ auteur: "humain", texte: "a restauré une version précédente.", ops: distantes });
      toast("Version restaurée", retour ? { libelle: "Annuler", fn: () => restaurer(slug, retour) } : null, 8000);
    } catch (e) {
      toast(e.message);
    }
  });
}

// ---------- Légende ----------

// Nombre d'utilisations de chaque hashtag dans les 5 derniers autres posts
function usagesHashtags() {
  const recents = autresProjets
    .filter((a) => a.slug !== projet.slug && a.origine !== projet.slug && projet.origine !== a.slug && (a.hashtags ?? []).length)
    .sort((a, b) => (b.date || b.modifie || "").localeCompare(a.date || a.modifie || ""))
    .slice(0, 5);
  const n = new Map();
  for (const a of recents) for (const t of a.hashtags) n.set(t.toLowerCase(), (n.get(t.toLowerCase()) ?? 0) + 1);
  return { n, total: recents.length };
}

function rendreLegende() {
  const l = projet.legende;
  const tous = new Set(Object.values(HASHTAGS).flat());
  const perso = l.hashtags.filter((t) => !tous.has(t));
  const acc = accroche(l.texte);
  const demande = projet.demandes?.find((d) => d.type === "accroches");
  const iaLa = presences.some((p) => p.ia);
  const usages = usagesHashtags();
  const tag = (t, presse, croix = false) => {
    const u = usages.n.get(t.toLowerCase());
    return `<button class="puce" data-tag="${esc(t)}" aria-pressed="${presse}">#${esc(t)}${u ? `<sup title="Utilisé dans ${u} des ${usages.total} derniers posts">${u}</sup>` : ""}${croix ? " ✕" : ""}</button>`;
  };
  $("#onglet-legende").innerHTML = `
    <div class="ligne-actions"><button class="btn" data-action="legende-auto">Rédiger depuis les diapos</button><button class="btn principal" data-action="copier">Copier la légende</button></div>
    <label class="champ"><span>Légende <em class="compteurs" id="compteurs"></em></span><textarea id="legende" rows="12" spellcheck="true">${esc(l.texte)}</textarea>
    <small>Les 125 premiers caractères s'affichent avant « plus » : l'accroche doit tenir dedans.</small></label>
    <div class="champ" id="mots-cles"></div>
    <div class="champ accroches"><span>Accroches <em class="${acc.length > 125 ? "trop" : ""}">actuelle : ${acc.length} / 125</em></span>
      ${l.variantes?.length ? `<ul class="variantes">${l.variantes
        .map((v, i) => `<li class="${v === acc ? "choisie" : ""}"><p>${esc(v)}</p><div><small class="${v.length > 125 ? "trop" : ""}">${v.length} caractères</small>${v === acc ? `<span class="ok">Utilisée</span>` : `<button class="btn lien" data-variante="${i}">Utiliser</button>`}</div></li>`)
        .join("")}</ul><button class="btn lien" data-action="effacer-variantes">Effacer ces propositions</button>` : ""}
      ${demande
        ? `<p class="attente"><span class="charge"></span><span>Demande envoyée à l'IA${demande.consigne ? ` : « ${esc(demande.consigne)} »` : ""}. ${iaLa ? "Elle y répondra à sa prochaine action." : "Aucune IA connectée : demandez à Claude de « traiter les demandes du studio »."}</span><button class="btn lien" data-annuler-demande="${esc(demande.id)}">Annuler</button></p>`
        : `<div class="demande"><input id="consigne-accroches" placeholder="Consigne facultative : ton, angle, chiffre à mettre en avant…"><button class="btn" data-action="demander-accroches">Demander des accroches à l'IA</button></div>`}
      <small>L'IA connectée au studio rédige plusieurs débuts de légende ; vous comparez et choisissez. « Utiliser » remplace le premier paragraphe.</small>
    </div>
    <div class="champ"><span>Appels à l'action</span><div class="puces">${APPELS.map((a, i) => `<button class="puce" data-appel="${i}">${esc(a)}</button>`).join("")}</div></div>
    <div class="champ"><span>Mes blocs <em><button class="btn lien" data-action="enregistrer-bloc">+ Enregistrer la sélection</button></em></span>
      ${blocs.length ? `<div class="puces">${blocs.map((b) => `<span class="puce-fav"><button class="puce" data-bloc="${esc(b.id)}" title="${esc(b.texte)}">${esc(b.nom)}</button><button class="suppr" data-suppr-fav="blocs:${esc(b.id)}" title="Supprimer ce bloc">✕</button></span>`).join("")}</div>` : ""}
      <small>Sélectionnez un passage de la légende (signature, appel à l'action, mention…) puis « Enregistrer la sélection ». Un clic sur un bloc l'insère au curseur.</small>
    </div>
    <div class="champ"><span>Hashtags <em id="nbtags"></em></span>
      <div class="groupe-tags"><h4>Mes groupes <button class="btn lien" data-action="enregistrer-groupe">+ Enregistrer ces hashtags</button></h4>
        ${groupes.length ? `<div class="puces">${groupes.map((g) => `<span class="puce-fav"><button class="puce" data-groupe="${esc(g.id)}" title="${esc(g.hashtags.map((t) => `#${t}`).join(" "))}">${esc(g.nom)}</button><button class="suppr" data-suppr-fav="groupes:${esc(g.id)}" title="Supprimer ce groupe">✕</button></span>`).join("")}</div>` : `<small>Aucun groupe : choisissez des hashtags puis « Enregistrer ces hashtags ».</small>`}
      </div>
      ${Object.entries(HASHTAGS)
        .map(([g, ts]) => `<div class="groupe-tags"><h4>${g}</h4><div class="puces">${ts.map((t) => tag(t, l.hashtags.includes(t))).join("")}</div></div>`)
        .join("")}
      ${perso.length ? `<div class="groupe-tags"><h4>Ajoutés</h4><div class="puces">${perso.map((t) => tag(t, true, true)).join("")}</div></div>` : ""}
      <input id="tag-perso" placeholder="Ajouter un hashtag puis Entrée">
      ${usages.total ? `<small>Le petit chiffre indique dans combien des ${usages.total} derniers posts le hashtag a servi : variez-les.</small>` : ""}
    </div>
    <div class="champ"><span>Aperçu <em><button class="btn lien" data-action="apercu-ig">Voir comme sur Instagram</button></em></span><div class="ig" id="ig"></div></div>`;
  majApercuLegende();
}

// Mots-clés du sujet (LEG-06) : présents au début de la légende et sur la couverture ?
function majMotsCles() {
  const el = $("#mots-cles");
  if (!el) return;
  const a = analyserMotsCles(projet);
  const saisie = $("#mot-cle")?.value ?? "", focus = document.activeElement?.id === "mot-cle";
  const ou = (ok, nom) => `<i class="${ok ? "ok" : "non"}" title="${ok ? "Présent" : "Absent"}">${ok ? "✓" : "✕"} ${nom}</i>`;
  el.innerHTML = `<span>Mots-clés pour la recherche <em>${a.auto ? "proposés d'après le post" : `<button class="btn lien" data-mots-auto title="Revenir aux mots déduits du titre et des diapos">Revenir aux automatiques</button>`}</em></span>
    ${a.sansObjet ? `<small>${esc(a.sansObjet)}</small>` : `${a.motsCles.length ? `<ul class="mots-cles">${a.motsCles.map((m, i) => `<li><b>${esc(m.mot)}</b>${ou(m.legende, "légende")}${ou(m.couverture, "couverture")}<button data-mot-retirer="${i}" title="Retirer ce mot-clé" aria-label="Retirer ${esc(m.mot)}">✕</button></li>`).join("")}</ul>` : `<small>Aucun mot-clé trouvé dans ce post.</small>`}
    ${a.motsCles.length < MOTS_CLES_MAX ? `<input id="mot-cle" placeholder="Ajouter un mot-clé puis Entrée, ex. engrais hydroponique" value="${esc(saisie)}" maxlength="40">` : ""}
    <small>À placer dans les 2 premières phrases de la légende et sur la couverture.${a.phrases ? ` Début pris en compte : « ${esc(a.phrases.length > 160 ? `${a.phrases.slice(0, 160)}…` : a.phrases)} »` : ""}</small>`}`;
  if (focus) $("#mot-cle")?.focus();
}
function changerMotsCles(fn) {
  const l = analyserMotsCles(projet).motsCles.map((m) => m.mot);
  modifier(() => (projet.motsCles = nettoyerMotsCles(fn(l))));
  majMotsCles();
}

function insererDansLegende(texte) {
  const zone = $("#legende");
  const pos = zone.selectionStart ?? zone.value.length;
  modifier(() => (projet.legende.texte = `${zone.value.slice(0, pos)}${pos && zone.value[pos - 1] !== "\n" ? "\n" : ""}${texte}\n${zone.value.slice(pos)}`));
  rendreLegende();
}

function majApercuLegende() {
  const l = projet.legende;
  const total = l.texte.length + l.hashtags.reduce((s, t) => s + t.length + 2, 0);
  const c = $("#compteurs");
  if (!c) return;
  c.innerHTML = `<span class="${total > 2200 ? "trop" : ""}">${total} / 2 200</span>`;
  $("#nbtags").innerHTML = `<span class="${l.hashtags.length > 5 ? "trop" : ""}">${l.hashtags.length} choisis · 3 à 5 conseillés</span>`;
  majMotsCles();
  const accroche = l.texte.slice(0, 125);
  $("#ig").innerHTML = `<div class="ig-tete"><img src="${marque.icone}" alt="">hydrogrow.fr</div><div><b>hydrogrow.fr</b> ${esc(accroche).replace(/\n/g, "<br>")}${l.texte.length > 125 ? `<span class="plus">… plus</span>` : ""}</div>`;
}

$("#onglet-legende").addEventListener("input", (e) => {
  if (e.target.id === "legende") modifier(() => (projet.legende.texte = e.target.value));
});
$("#onglet-legende").addEventListener("keydown", (e) => {
  if (e.target.id === "mot-cle" && e.key === "Enter" && e.target.value.trim()) {
    const mot = e.target.value;
    e.target.value = "";
    changerMotsCles((l) => [...l, mot]);
    return $("#mot-cle")?.focus();
  }
  if (e.target.id !== "tag-perso" || e.key !== "Enter") return;
  const t = e.target.value.replace(/^#/, "").replace(/\s+/g, "").trim();
  if (t && !projet.legende.hashtags.includes(t)) modifier(() => projet.legende.hashtags.push(t));
  rendreLegende();
  $("#tag-perso").focus();
});
$("#onglet-legende").addEventListener("click", async (e) => {
  if (e.target.closest("[data-mots-auto]")) return changerMotsCles(() => []);
  const retirer = e.target.closest("[data-mot-retirer]")?.dataset.motRetirer;
  if (retirer != null) return changerMotsCles((l) => l.filter((_, i) => i !== Number(retirer)));
  const tag = e.target.closest("[data-tag]")?.dataset.tag;
  if (tag) {
    modifier(() => {
      const h = projet.legende.hashtags;
      h.includes(tag) ? h.splice(h.indexOf(tag), 1) : h.push(tag);
    });
    return rendreLegende();
  }
  const appel = e.target.closest("[data-appel]")?.dataset.appel;
  if (appel != null) return insererDansLegende(APPELS[appel]);
  const bloc = e.target.closest("[data-bloc]")?.dataset.bloc;
  if (bloc) return insererDansLegende(blocs.find((b) => b.id === bloc)?.texte ?? "");
  const groupe = groupes.find((g) => g.id === e.target.closest("[data-groupe]")?.dataset.groupe);
  if (groupe) {
    modifier(() => (projet.legende.hashtags = [...groupe.hashtags]));
    toast(`Hashtags du groupe « ${groupe.nom} » appliqués`);
    return rendreLegende();
  }
  const fav = e.target.closest("[data-suppr-fav]")?.dataset.supprFav;
  if (fav) {
    const [nom, id] = fav.split(":");
    if (confirm("Supprimer ce favori ?")) await api(`collections/${nom}/${encodeURIComponent(id)}`, { method: "DELETE" }).catch((err) => toast(err.message));
    return;
  }
  const v = e.target.closest("[data-variante]")?.dataset.variante;
  if (v != null) {
    modifier(() => (projet.legende.texte = remplacerAccroche(projet.legende.texte, projet.legende.variantes[v])));
    return rendreLegende();
  }
  const annuler = e.target.closest("[data-annuler-demande]")?.dataset.annulerDemande;
  if (annuler) {
    modifier(() => (projet.demandes = projet.demandes.filter((d) => d.id !== annuler)));
    return rendreLegende();
  }
});

function demanderIA(type, consigne = "", plus = {}) {
  if (projet.statut === "publie") return toast("Ce projet est publié : l'IA ne peut plus le modifier. Changez d'abord son statut, ou dupliquez-le.", null, 6000);
  modifier(() => projet.demandes.push({ id: nouvelId(), type, consigne, quand: new Date().toISOString(), ...plus }));
  const ia = presences.find((p) => p.ia);
  toast(ia ? `Demande envoyée à ${ia.qui}` : "Demande enregistrée : demandez à Claude de « traiter les demandes du studio ».", null, 5000);
}

const rendreImages = ongletImages({
  projet: () => projet,
  diapo: () => projet?.diapos[courant],
  modifier,
  demander: demanderIA,
  choisirImage: (actuelle, fn) => choisirImage(actuelle, fn),
  ia: () => presences.find((p) => p.ia),
});

async function copierLegende() {
  const l = projet.legende;
  const texte = `${l.texte.trim()}${l.hashtags.length ? `\n\n${l.hashtags.map((t) => `#${t}`).join(" ")}` : ""}`;
  await navigator.clipboard.writeText(texte);
  toast("Légende copiée");
}

// ---------- Vérifications ----------

// Densité de lecture (LEG-05) : une barre par diapo, avec les deux seuils
function lectureHtml() {
  const a = analyserLecture(projet);
  if (!a.diapos.length) return "";
  const max = Math.max(a.seuils.contenu.attention * 1.2, ...a.diapos.map((d) => d.secondes));
  return `<section class="lecture"><h3>Temps de lecture <em>${dureeLisible(a.total)} au total</em></h3>
    <ol>${a.diapos
      .map((d) => {
        const s = a.seuils[d.couverture ? "couverture" : "contenu"];
        return `<li><button data-diapo="${d.n - 1}" class="${d.niveau}" aria-current="${d.n - 1 === courant}" title="${d.mots} mots. Conseil : ${s.conseil} s au plus, alerte à ${s.attention} s."><span>${d.n}</span><span class="jauge"><i style="width:${(d.secondes / max) * 100}%"></i><u style="left:${(s.conseil / max) * 100}%"></u><u style="left:${(s.attention / max) * 100}%"></u></span><span>${dureeLisible(d.secondes)}</span></button></li>`;
      })
      .join("")}</ol>
    <p>${a.risque ? `Le lecteur risque de décrocher dès la diapo ${a.risque}.` : "Aucune diapo trop dense."} Estimation à 3,5 mots par seconde.</p></section>`;
}

// Lexique technique (LEG-07) : corrige une diapo, la légende, ou tout
function corrigerTermes(cible) {
  const { ops, corrections: l } = corrigerProjet(projet, cible == null ? {} : { diapos: [cible] });
  if (!l.length) return;
  modifier(() => { const p = appliquer(projet, ops); projet.diapos = p.diapos; projet.legende = p.legende; }, { inspecteur: true });
  if (!$("#onglet-legende").hidden) rendreLegende();
  toast(l.length > 1 ? `${l.length} corrections faites` : `« ${l[0].avant} » → « ${l[0].apres} »`, { libelle: "Annuler", fn: annuler }, 5000);
}

function rendreVerifications() {
  const lexiqueOuvert = $("#onglet-verifier details.lexique")?.open;
  const liste = verifier(projet, debordements, { autres: autresProjets, mesures: mesuresDiapos, absentes });
  const relecture = projet.demandes?.find((d) => d.type === "relecture");
  const graves = liste.filter((v) => v.niveau !== "conseil").length;
  const nb = $("#nbverif");
  nb.textContent = liste.length ? String(liste.length) : "✓";
  nb.className = `pastille-nb ${graves ? "" : "ok"}`;
  const noms = { erreur: "À corriger", attention: "À revoir", conseil: "Conseil" };
  const tete = relecture
    ? `<p class="attente"><span class="charge"></span><span>Relecture demandée à l'IA${presences.some((p) => p.ia) ? "" : " (aucune IA connectée pour l'instant)"}.</span><button class="btn lien" data-annuler-demande="${esc(relecture.id)}">Annuler</button></p>`
    : `<div class="ligne-actions"><button class="btn" data-action="demander-relecture" title="L'IA connectée relit l'orthographe et le ton de toutes les diapos et de la légende">Demander une relecture à l'IA</button></div>`;
  $("#onglet-verifier").innerHTML = tete + lectureHtml() + (liste.length
    ? `<ul class="verifs">${liste
        .sort((a, b) => ["erreur", "attention", "conseil"].indexOf(a.niveau) - ["erreur", "attention", "conseil"].indexOf(b.niveau))
        .map((v) => `<li class="${v.niveau}" ${v.diapo ? `data-diapo="${v.diapo - 1}"` : ""}><b>${noms[v.niveau]}${v.diapo ? ` · diapo ${v.diapo}` : ""}</b>${esc(v.texte)}${v.ajuster ? `<button class="btn petit" data-ajuster="${v.diapo - 1}">Ajuster à ${v.ajuster} %</button>` : ""}${v.lexique ? `<button class="btn petit" data-lexique="${v.diapo ?? "legende"}">Corriger</button>` : ""}</li>`)
        .join("")}</ul>${liste.filter((v) => v.lexique).length > 1 ? `<div class="ligne-actions"><button class="btn" data-action="lexique-tout">Corriger tout le lexique technique</button></div>` : ""}${liste.filter((v) => v.ajuster).length > 1 ? `<div class="ligne-actions"><button class="btn" data-action="ajuster-tout">Ajuster toutes les diapos qui débordent</button></div>` : ""}`
    : `<div class="tout-va-bien"><strong>Tout est dans la charte.</strong>Le post est prêt à être exporté.</div>`)
    + `<details class="lexique"${lexiqueOuvert ? " open" : ""}><summary>Lexique technique</summary><dl>${REGLES_LEXIQUE.map(([t, r]) => `<dt>${esc(t)}</dt><dd>${esc(r)}</dd>`).join("")}</dl></details>`;
}
$("#onglet-verifier").addEventListener("click", (e) => {
  const annuler = e.target.closest("[data-annuler-demande]")?.dataset.annulerDemande;
  if (annuler) return modifier(() => (projet.demandes = projet.demandes.filter((d) => d.id !== annuler)));
  const lex = e.target.closest("[data-lexique]")?.dataset.lexique;
  if (lex) return corrigerTermes(lex);
  const aj = e.target.closest("[data-ajuster]");
  if (aj) return ajusterDiapo(Number(aj.dataset.ajuster));
  const li = e.target.closest("[data-diapo]");
  if (!li) return;
  courant = Number(li.dataset.diapo);
  rafraichir({ inspecteur: true });
});

// ---------- Déclinaison (CRE-04) ----------

const ouvrirReseaux = () => fenetreReseaux(projet, { sauver, ia: () => presences.find((p) => p.ia) });

function fenetreDecliner() {
  const formats = Object.keys(FORMATS).filter((f) => f !== (projet.format ?? "portrait"));
  let format = formats.includes("story") ? "story" : formats[0];
  let contenu = projet.diapos.length > 1 ? "tout" : "couverture";
  const corps = ouvrirModale("Décliner ce post", `
    <div class="champ"><span>Nouveau format</span><div class="puces">${formats.map((f) => `<button class="puce" data-decl-format="${f}">${FORMATS[f].nom}</button>`).join("")}</div></div>
    <div class="champ"><span>Contenu</span><div class="puces">${Object.entries(CONTENUS).map(([k, n]) => `<button class="puce" data-decl-contenu="${k}">${n}</button>`).join("")}</div></div>
    <div class="champ"><span>Aperçu <em id="decl-nb"></em></span><div class="apercu-plan" id="decl-apercu"></div></div>
    <p class="aide-plan">Un nouveau projet est créé, lié à celui-ci : même légende, même date. Le format change la place disponible : vérifiez les débordements avant d'exporter.</p>
    <div class="pied-modale"><button class="btn principal" id="decl-ok">Créer la déclinaison</button></div>`);
  const maj = () => {
    $$("[data-decl-format]", corps).forEach((b) => b.setAttribute("aria-pressed", b.dataset.declFormat === format));
    $$("[data-decl-contenu]", corps).forEach((b) => b.setAttribute("aria-pressed", b.dataset.declContenu === contenu));
    const d = decliner(projet, { format, contenu });
    const zone = $("#decl-apercu", corps);
    zone.innerHTML = d.diapos.map((_, i) => vignette(d, i, format === "story" ? 120 : 150)).join("");
    let n = 0;
    for (const c of $$(".hg-corps", zone))
      if (c.scrollHeight > c.clientHeight + 2) (n++, c.closest(".vignette").classList.add("deborde-apercu"));
    $("#decl-nb", corps).textContent = `${d.diapos.length} diapo${d.diapos.length > 1 ? "s" : ""}${n ? ` · ${n} à raccourcir` : ""}`;
  };
  corps.onclick = async (e) => {
    const f = e.target.closest("[data-decl-format]")?.dataset.declFormat;
    const c = e.target.closest("[data-decl-contenu]")?.dataset.declContenu;
    if (f) (format = f), maj();
    if (c) (contenu = c), maj();
    if (e.target.id === "decl-ok") {
      e.target.disabled = true;
      try {
        await sauver();
        const p = await envoyer(`projets/${projet.slug}/decliner`, "POST", { format, contenu, source: CLIENT });
        fermerModale();
        await ouvrir(p.slug);
        toast(`Déclinaison créée : ${FORMATS[format].nom.split(" · ")[0]}`);
      } catch (err) {
        e.target.disabled = false;
        toast(err.message);
      }
    }
  };
  maj();
}

// ---------- Série depuis l'éditeur (CRE-05) ----------

async function fenetreSerie() {
  series = await api("collections/series").catch(() => series);
  const sr = projet.serie && series.find((x) => x.id === projet.serie);
  if (sr) {
    const n = episodeSuivant(sr, await api("projets"));
    const corps = ouvrirModale(`Série « ${sr.nom} »`, `
      <p>Ce post est l'épisode <b>n°${projet.numero ?? "?"}</b>. Les épisodes reprennent le modèle de la série, avec « {n} » remplacé par leur numéro.</p>
      <p class="chemin">Titre des épisodes : ${esc(sr.titre)}</p>
      <div class="pied-modale"><button class="btn lien" data-serie="detacher">Détacher de la série</button><button class="btn" data-serie="modele" title="Les prochains épisodes partiront de ce post">Utiliser ce post comme modèle</button><button class="btn principal" data-serie="suivant">Créer l'épisode n°${n}</button></div>`, { large: false });
    corps.onclick = async (e) => {
      const a = e.target.closest("[data-serie]")?.dataset.serie;
      try {
        if (a === "suivant") {
          await sauver();
          const p = await envoyer("episode", "POST", { serie: sr.id, source: CLIENT });
          fermerModale();
          await ouvrir(p.slug);
        }
        if (a === "detacher") {
          modifier(() => ((projet.serie = null), (projet.numero = null)));
          fermerModale();
          remplirLiens();
        }
        if (a === "modele") {
          const { serieDepuisProjet } = await import("./gestion.js");
          const m = serieDepuisProjet(projet, { nom: sr.nom, titre: sr.titre });
          await envoyer(`collections/series/${encodeURIComponent(sr.id)}`, "PUT", { diapos: m.diapos, legende: m.legende, format: m.format, pied: m.pied, decor: m.decor });
          fermerModale();
          toast("Modèle de la série mis à jour");
        }
      } catch (err) {
        toast(err.message);
      }
    };
    return;
  }
  const corps = ouvrirModale("Créer une série à partir de ce post", `
    <p class="aide-plan">Ce post devient le modèle et l'épisode n°1 d'une série récurrente (« Le chiffre de la semaine », « Coulisses »…). Dans les textes, écrivez <code>{n}</code> là où le numéro doit apparaître ; « n°1 » est reconnu tout seul.</p>
    <label class="champ"><span>Nom de la série</span><input id="serie-nom" value="${esc(projet.titre)}"></label>
    <label class="champ"><span>Titre des épisodes</span><input id="serie-titre" value="${esc(`${projet.titre.replace(/\s*n°\s?\d+$/i, "")} n°{n}`)}"><small>Exemple : « Le chiffre de la semaine n°{n} ».</small></label>
    <label class="champ"><span>Numéro de ce post</span><input id="serie-depart" type="number" min="1" value="1" style="max-width:120px"></label>
    <div class="pied-modale"><button class="btn principal" id="serie-ok">Créer la série</button></div>`, { large: false });
  $("#serie-ok", corps).onclick = async () => {
    try {
      await sauver();
      const depart = Number($("#serie-depart", corps).value) || 1;
      modifier(() => (projet.numero = depart));
      await sauver();
      const s = await envoyer("collections/series", "POST", { depuis: projet.slug, nom: $("#serie-nom", corps).value.trim(), titre: $("#serie-titre", corps).value.trim(), depart });
      series = await api("collections/series");
      fermerModale();
      toast(`Série « ${s.nom} » créée : ce post est l'épisode n°${depart}`);
    } catch (err) {
      toast(err.message);
    }
  };
}

// ---------- Actions globales ----------

document.addEventListener("click", (e) => {
  const autre = e.target.closest("[data-ouvrir-projet]")?.dataset.ouvrirProjet;
  if (autre) return fermerModale(), ouvrir(autre);
  const demande = e.target.closest("#liens-projet [data-annuler-demande]")?.dataset.annulerDemande;
  if (demande) return modifier(() => (projet.demandes = projet.demandes.filter((d) => d.id !== demande))), remplirLiens();
  const a = e.target.closest("[data-action]")?.dataset.action;
  const o = e.target.closest("[data-onglet]")?.dataset.onglet;
  if (o) {
    $$(".onglets [data-onglet]").forEach((b) => b.setAttribute("aria-selected", b.dataset.onglet === o));
    for (const n of ["diapo", "legende", "images", "verifier", "activite"]) $(`#onglet-${n}`).hidden = n !== o;
    if (o === "legende") rendreLegende();
    if (o === "images") rendreImages();
    if (o === "activite") rendreActivite();
    ongletActif = o;
    signalerPlusTard();
    return;
  }
  if (!a) return;
  const actions = {
    accueil: () => accueil(),
    fermer: fermerModale,
    exporter: () => fenetreExport(projet, { sauver, graves: verifier(projet, debordements, { autres: autresProjets, mesures: mesuresDiapos, absentes }).filter((v) => v.niveau === "erreur").length }),
    telephone: () => fenetreTelephone(projet.slug, { sauver }),
    "enregistrer-modele": fenetreEnregistrerModele,
    desarchiver: () => {
      modifier(() => (projet.archive = false));
      remplirLiens();
    },
    ajouter: ajouterDiapo,
    plan: () => editerPlan(projet),
    "changer-modele": changerModele,
    "ajuster-diapo": () => ajusterDiapo(),
    "ajuster-tout": ajusterTout,
    versions: fenetreVersions,
    statistiques: () => accueil("statistiques"),
    precedente: () => courant > 0 && (courant--, rafraichir({ inspecteur: true })),
    suivante: () => courant < projet.diapos.length - 1 && (courant++, rafraichir({ inspecteur: true })),
    annuler,
    retablir,
    copier: copierLegende,
    "apercu-ig": () => apercuInstagram(projet),
    decliner: fenetreDecliner,
    reseaux: ouvrirReseaux,
    video: () => fenetreVideo(projet, { sauver }),
    "lexique-tout": () => corrigerTermes(),
    serie: fenetreSerie,
    mosaique: () => sauver().then(() => mosaiques.etat(projet.mosaique, undefined, projet.slug)),
    "demander-accroches": () => {
      demanderIA("accroches", $("#consigne-accroches")?.value.trim() ?? "");
      rendreLegende();
    },
    "demander-relecture": () => demanderIA("relecture", "Orthographe, typographie et ton de toutes les diapos, des textes alternatifs et de la légende."),
    "effacer-variantes": () => {
      modifier(() => (projet.legende.variantes = []));
      rendreLegende();
    },
    "enregistrer-bloc": async () => {
      const z = $("#legende");
      const texte = z.value.slice(z.selectionStart, z.selectionEnd).trim();
      if (!texte) return toast("Sélectionnez d'abord un passage de la légende.");
      const nom = prompt("Nom du bloc :", texte.replace(/\s+/g, " ").slice(0, 32));
      if (nom) await envoyer("collections/blocs", "POST", { nom: nom.trim(), texte }).then(() => toast("Bloc enregistré"), (err) => toast(err.message));
    },
    "enregistrer-groupe": async () => {
      const tags = projet.legende.hashtags;
      if (!tags.length) return toast("Choisissez d'abord des hashtags.");
      const nom = prompt("Nom du groupe de hashtags :", tags.slice(0, 3).map((t) => `#${t}`).join(" "));
      if (nom) await envoyer("collections/groupes", "POST", { nom: nom.trim(), hashtags: [...tags] }).then(() => toast("Groupe enregistré"), (err) => toast(err.message));
    },
    "legende-auto": () => {
      modifier(() => (projet.legende.texte = legendeDepuisDiapos(projet.diapos)));
      rendreLegende();
    },
    "marquer-pret": () => {
      modifier(() => (projet.statut = "pret"), { entete: true });
      remplirEntete();
      fermerModale();
      toast("Projet marqué comme prêt");
    },
  };
  actions[a]?.();
});

document.addEventListener("keydown", (e) => {
  if (!projet || $("#modale").open) return;
  const saisie = e.target.matches("input, textarea, select") || e.target.isContentEditable;
  const ctrl = e.ctrlKey || e.metaKey;
  if (ctrl && e.key.toLowerCase() === "s") return e.preventDefault(), sauver();
  if (ctrl && e.key.toLowerCase() === "z" && !saisie) return e.preventDefault(), (e.shiftKey ? retablir : annuler)();
  if (ctrl && e.key.toLowerCase() === "y" && !saisie) return e.preventDefault(), retablir();
  if (ctrl && e.key.toLowerCase() === "d" && !saisie) {
    e.preventDefault();
    return modifier(() => (projet.diapos.splice(courant + 1, 0, { ...structuredClone(projet.diapos[courant]), id: nouvelId() }), courant++), { inspecteur: true });
  }
  if (saisie) return;
  if (e.key === "ArrowLeft" && courant > 0) courant--, rafraichir({ inspecteur: true });
  if (e.key === "ArrowRight" && courant < projet.diapos.length - 1) courant++, rafraichir({ inspecteur: true });
});
// En quittant la page, on envoie les derniers changements sans attendre la réponse
window.addEventListener("pagehide", () => {
  if (!projet || !base) return;
  const ops = difference(base, projet);
  if (ops.length) navigator.sendBeacon(`/api/projets/${projet.slug}/operations`, new Blob([JSON.stringify({ ops, auteur: "humain", source: CLIENT })], { type: "application/json" }));
});
ecouter();

// Démarrage : polices chargées avant de mesurer les débordements
await document.fonts.ready;
chargerFavoris();
chargerModeles();
api("collections/series").then((l) => (series = l), () => {});
const depart = new URLSearchParams(location.search).get("projet");
const pageDepart = new URLSearchParams(location.search).get("page");
if (PAGES[pageDepart]) page = pageDepart;
depart ? ouvrir(depart).catch(() => accueil()) : accueil();

$("#onglet-activite").addEventListener("click", (e) => {
  const li = e.target.closest("[data-aller]");
  if (!li || !projet) return;
  courant = Number(li.dataset.aller);
  rafraichir({ inspecteur: true });
});
