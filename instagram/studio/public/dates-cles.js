// Dates clés du calendrier (GES-12) : saisons, journées mondiales, salons, et dates ajoutées par la
// personne. Sans DOM : partagé par le studio, le serveur et le serveur MCP.
import { ajouterJours, aujourdhui } from "./gestion.js";

export const TYPES_DATES = { saison: "Saison", journee: "Journée mondiale", salon: "Salon", autre: "Autre date" };

// « idees » : des sujets de post, à noter tels quels dans la banque d'idées
const SAISONS = [
  { id: "printemps", nom: "Printemps", k: 0, pourquoi: "Le premier jour du printemps : tout le monde pense à ses semis.", idees: ["Que semer en hydroponie au printemps ?", "Semis : en terre ou hors sol, qu'est-ce qui change ?"] },
  { id: "ete", nom: "Été", k: 1, pourquoi: "Le premier jour de l'été : la chaleur devient le sujet des cultures.", idees: ["Garder une eau fraîche quand il fait chaud", "Les cultures qui aiment l'été"] },
  { id: "automne", nom: "Automne", k: 2, pourquoi: "Le premier jour de l'automne : les jardins ralentissent, la culture en intérieur prend le relais.", idees: ["Continuer à récolter quand le jardin s'arrête", "La lumière baisse : ce que les plantes ressentent"] },
  { id: "hiver", nom: "Hiver", k: 3, pourquoi: "Le premier jour de l'hiver et le jour le plus court de l'année.", idees: ["Le jour le plus court de l'année, vu par une salade", "Cultiver frais en plein hiver"] },
];

const JOURNEES = [
  { id: "femmes-science", nom: "Journée des femmes et des filles de science", jour: "02-11", pourquoi: "L'occasion de montrer les personnes et les métiers derrière la technique.", idees: ["Portrait d'une scientifique du végétal"] },
  { id: "legumineuses", nom: "Journée mondiale des légumineuses", jour: "02-10", pourquoi: "Pois, haricots, lentilles : des plantes à raconter.", idees: ["Les pousses de pois, de la graine à l'assiette"] },
  { id: "eau", nom: "Journée mondiale de l'eau", jour: "03-22", pourquoi: "L'eau est au cœur de l'hydroponie : la date la plus proche de notre sujet.", idees: ["Où va l'eau dans une culture hydroponique ?", "Économie d'eau en hydroponie : les chiffres et leurs limites"] },
  { id: "terre", nom: "Jour de la Terre", jour: "04-22", pourquoi: "Un moment où l'on parle d'environnement bien au-delà des spécialistes.", idees: ["Cultiver près de chez soi, ce que cela change vraiment"] },
  { id: "sante-vegetaux", nom: "Journée de la santé des végétaux", jour: "05-12", pourquoi: "Reconnaître une plante en difficulté est un sujet que les cultivateurs enregistrent.", idees: ["Reconnaître une carence à la couleur des feuilles", "Les signes d'une racine en bonne santé"] },
  { id: "lumiere", nom: "Journée internationale de la lumière", jour: "05-16", pourquoi: "Pour parler d'éclairage horticole.", idees: ["Les couleurs de lumière qui comptent pour une plante"] },
  { id: "abeilles", nom: "Journée mondiale des abeilles", jour: "05-20", pourquoi: "Une journée très suivie, et un vrai sujet en intérieur : qui pollinise ?", idees: ["Polliniser sans abeilles : comment fait-on en intérieur ?"] },
  { id: "biodiversite", nom: "Journée de la biodiversité", jour: "05-22", pourquoi: "Pour sortir des variétés que tout le monde connaît.", idees: ["Des variétés oubliées à essayer hors sol"] },
  { id: "environnement", nom: "Journée mondiale de l'environnement", jour: "06-05", pourquoi: "Une grande journée, où un chiffre honnête se remarque.", idees: ["Hydroponie et environnement : les avantages et les limites"] },
  { id: "securite-aliments", nom: "Journée de la sécurité sanitaire des aliments", jour: "06-07", pourquoi: "Un sujet de professionnels : hygiène, traçabilité, relevés.", idees: ["Tenir un bac propre : les gestes à garder"] },
  { id: "desertification", nom: "Journée contre la désertification et la sécheresse", jour: "06-17", pourquoi: "Cultiver avec peu d'eau, ou sans terre fertile.", idees: ["Cultiver là où la terre manque"] },
  { id: "gastronomie", nom: "Journée de la gastronomie durable", jour: "06-18", pourquoi: "Pour s'adresser aux restaurateurs.", idees: ["Des herbes coupées le jour même en cuisine"] },
  { id: "gaspillage", nom: "Journée contre le gaspillage alimentaire", jour: "09-29", pourquoi: "Récolter la quantité utile, au bon moment : un argument simple à montrer.", idees: ["Récolter seulement ce dont on a besoin"] },
  { id: "alimentation", nom: "Journée mondiale de l'alimentation", jour: "10-16", pourquoi: "La grande journée de l'alimentation, suivie par les médias et les écoles.", idees: ["Que peut-on nourrir avec un bac ?", "D'où vient la salade de votre assiette ?"] },
  { id: "sols", nom: "Journée mondiale des sols", jour: "12-05", pourquoi: "Parler de culture sans terre le jour des sols : à faire avec respect.", idees: ["Hors sol ne veut pas dire contre le sol"] },
];

// Les dates de salon changent chaque année : seules les éditions annoncées par les organisateurs
// figurent ici (relevées le 3 décembre 2026). Les suivantes s'ajoutent dans le studio, ou ici.
const SALONS = [
  { id: "sival", nom: "SIVAL", lieu: "Angers", lien: "https://www.sival-angers.com", editions: [["2027-01-12", "2027-01-14"]], pourquoi: "Salon professionnel des productions végétales spécialisées : maraîchage, horticulture, semences.", idees: ["Ce que nous allons voir au SIVAL", "Ce que nous retenons du SIVAL"] },
  { id: "sirha", nom: "Sirha Lyon", lieu: "Lyon", lien: "https://www.sirha-lyon.com", editions: [["2027-01-21", "2027-01-25"]], pourquoi: "Le rendez-vous de la restauration : des chefs qui cherchent des produits frais.", idees: ["Cultiver dans un restaurant : par où commencer ?"] },
  { id: "fruit-logistica", nom: "Fruit Logistica", lieu: "Berlin", lien: "https://www.fruitlogistica.com", editions: [["2027-02-03", "2027-02-05"]], pourquoi: "Le salon international des fruits et légumes frais.", idees: ["Combien de jours entre la récolte et l'assiette ?"] },
  { id: "sia", nom: "Salon de l'Agriculture", lieu: "Paris", lien: "https://www.salon-agriculture.com", editions: [["2027-02-27", "2027-03-07"]], pourquoi: "La semaine où toute la France parle d'agriculture.", idees: ["L'hydroponie expliquée à un agriculteur", "Hors sol : les questions qu'on nous pose le plus"] },
  { id: "greentech", nom: "GreenTech", lieu: "Amsterdam", lien: "https://www.greentech.nl/amsterdam", editions: [["2027-06-15", "2027-06-17"]], pourquoi: "Le salon international des techniques horticoles : serres, capteurs, éclairage.", idees: ["Les techniques de serre à suivre cette année"] },
  { id: "vivatech", nom: "VivaTech", lieu: "Paris", lien: "https://vivatech.com", editions: [["2027-06-16", "2027-06-19"]], pourquoi: "Le salon des start-up et de l'innovation.", idees: ["Une start-up agricole au milieu de la tech"] },
];
export const SALONS_CONNUS = SALONS.flatMap((s) => s.editions.map((e) => e[1])).sort().at(-1);

// ---------- Équinoxes et solstices ----------
// Formules de Jean Meeus (Astronomical Algorithms, ch. 27), justes à quelques minutes près de 2000 à
// 2100. Le jour est celui de Paris.

const MOYENS = [
  [2451623.80984, 365242.37404, 0.05169, -0.00411, -0.00057],
  [2451716.56767, 365241.62603, 0.00325, 0.00888, -0.0003],
  [2451810.21715, 365242.01767, -0.11575, 0.00337, 0.00078],
  [2451900.05952, 365242.74049, -0.06223, -0.00823, 0.00032],
];
const TERMES = [
  [485, 324.96, 1934.136], [203, 337.23, 32964.467], [199, 342.08, 20.186], [182, 27.85, 445267.112], [156, 73.14, 45036.886], [136, 171.52, 22518.443],
  [77, 222.54, 65928.934], [74, 296.72, 3034.906], [70, 243.58, 9037.513], [58, 119.81, 33718.147], [52, 297.17, 150.678], [50, 21.02, 2281.226],
  [45, 247.54, 29929.562], [44, 325.15, 31555.956], [29, 60.93, 4443.417], [18, 155.12, 67555.328], [17, 288.79, 4562.452], [16, 198.04, 62894.029],
  [14, 199.76, 31436.921], [12, 95.39, 14577.848], [12, 287.11, 31931.756], [12, 320.81, 34777.259], [9, 227.73, 1222.114], [8, 15.45, 16859.074],
];
const jourParis = new Intl.DateTimeFormat("fr-CA", { timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit" });
// Instant (UTC) du début d'une saison. k : 0 printemps, 1 été, 2 automne, 3 hiver
export function debutSaison(annee, k) {
  const cos = (d) => Math.cos((d * Math.PI) / 180);
  const y = (annee - 2000) / 1000;
  const jde0 = MOYENS[k].reduce((s, c, i) => s + c * y ** i, 0);
  const t = (jde0 - 2451545) / 36525;
  const w = 35999.373 * t - 2.47;
  const s = TERMES.reduce((x, [a, b, c]) => x + a * cos(b + c * t), 0);
  const jde = jde0 + (0.00001 * s) / (1 + 0.0334 * cos(w) + 0.0007 * cos(2 * w));
  return new Date((jde - 2440587.5) * 864e5 - 70e3); // 70 s : écart entre temps terrestre et temps universel
}

// ---------- Dates ajoutées ----------
// { id, nom, type, debut, fin, lieu, lien, pourquoi, idees: [], chaqueAnnee }

const refus = (m) => Object.assign(new Error(m), { code: 400 });
export const estJour = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s ?? "") && !Number.isNaN(Date.parse(s)) && new Date(`${s}T00:00:00Z`).toISOString().startsWith(s);
const ligne = (s, n) => String(s ?? "").replace(/\s+/g, " ").trim().slice(0, n);
export function nettoyerDateCle(d = {}) {
  const nom = ligne(d.nom, 80);
  if (!nom) throw refus("Donnez un nom à cette date.");
  if (!estJour(d.debut)) throw refus("debut : une date AAAA-MM-JJ.");
  const fin = d.fin || d.debut;
  if (!estJour(fin)) throw refus("fin : une date AAAA-MM-JJ.");
  if (fin < d.debut) throw refus("La fin est avant le début.");
  if (ajouterJours(d.debut, 60) < fin) throw refus("Une date clé dure 60 jours au plus.");
  if (d.type && !Object.hasOwn(TYPES_DATES, d.type)) throw refus(`type : ${Object.keys(TYPES_DATES).join(", ")}.`);
  const lien = ligne(d.lien, 300);
  if (lien && !/^https?:\/\//i.test(lien)) throw refus("lien : une adresse qui commence par https://.");
  return { nom, type: d.type || "autre", debut: d.debut, fin, lieu: ligne(d.lieu, 60), lien, pourquoi: ligne(d.pourquoi, 300), idees: (Array.isArray(d.idees) ? d.idees : []).map((x) => ligne(x, 200)).filter(Boolean).slice(0, 10), chaqueAnnee: !!d.chaqueAnnee };
}

// ---------- Ce qui tombe entre deux jours ----------

// perso : dates ajoutées ; masquees : ids des dates du studio que la personne ne veut plus voir
export function datesCles({ debut, fin, perso = [], masquees = [] } = {}) {
  debut ||= aujourdhui();
  fin ||= ajouterJours(debut, 90);
  const out = [];
  const poser = ({ jour, k, editions, chaqueAnnee, cree, ...d }, type, du, au = du) => du <= fin && au >= debut && out.push({ lieu: "", lien: "", ...d, type, debut: du, fin: au });
  // L'année d'avant compte aussi : un événement peut passer le 31 décembre
  for (let a = Number(debut.slice(0, 4)) - 1; a <= Number(fin.slice(0, 4)); a++) {
    for (const s of SAISONS) poser(s, "saison", jourParis.format(debutSaison(a, s.k)));
    for (const j of JOURNEES) poser(j, "journee", `${a}-${j.jour}`);
    for (const d of perso.filter((x) => x.chaqueAnnee && a >= Number(x.debut.slice(0, 4)))) {
      // Un 29 février devient le 28 les autres années
      const du = [`${a}${d.debut.slice(4)}`, `${a}-02-28`].find(estJour);
      poser({ ...d, perso: true }, d.type, du, ajouterJours(du, (Date.parse(d.fin) - Date.parse(d.debut)) / 864e5));
    }
  }
  for (const s of SALONS) for (const [du, au] of s.editions) poser(s, "salon", du, au);
  for (const d of perso.filter((x) => !x.chaqueAnnee)) poser({ ...d, perso: true }, d.type, d.debut, d.fin);
  const cachees = new Set(masquees);
  return out.filter((d) => !cachees.has(d.id)).sort((a, b) => a.debut.localeCompare(b.debut) || a.nom.localeCompare(b.nom, "fr"));
}

// Dates du studio masquées, pour pouvoir les remettre
export const datesMasquees = (ids = []) => [...SAISONS, ...JOURNEES, ...SALONS].filter((d) => ids.includes(d.id)).map(({ id, nom }) => ({ id, nom }));
