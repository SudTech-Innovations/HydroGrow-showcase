// Lexique technique (LEG-07), sans DOM (studio, serveur, MCP) : les unités et les termes du métier
// toujours écrits de la même façon : pH, EC en mS/cm, températures en °C, virgule décimale…
// - corriger(texte) : le texte corrigé et la liste des corrections, sans danger à appliquer ;
// - alertes(texte) : valeurs douteuses, que seule une personne peut trancher ;
// - analyserLexique(projet), corrigerProjet(projet) : toutes les diapos et la légende.
import { MODELES } from "./modeles.js";
import { nettoyerReperes } from "./reperes.js";

// Ce qui est attendu, affiché dans l'aide et donné aux IA
export const REGLES_LEXIQUE = [
  ["pH", "p minuscule, H majuscule, sans unité, entre 0 et 14"],
  ["EC", "en capitales, en mS/cm (1 000 µS/cm = 1 mS/cm)"],
  ["Températures", "« 22 °C », jamais « 22° » ni « 22 degrés »"],
  ["Nombres", "virgule décimale (5,5) et intervalles avec « à » (5,5 à 6,5)"],
  ["Unités", "une espace avant : 60 %, 20 L, 250 mL, 30 W, 4 kWh, 100 ppm, m²"],
  ["Lumière", "LED (invariable), µmol/m²/s, photopériode"],
  ["Termes", "HydroGrow, CO₂, NPK, IoT, Wi-Fi, culture hors-sol, micropousses, oxygène dissous"],
];

const D = "(?<![\\p{L}\\p{N}_])", F = "(?![\\p{L}\\p{N}_])"; // début et fin de mot, accents compris
const E = "[ \\u00a0\\u202f]*";
const N = "(?:\\d{1,3}(?:[ \\u00a0\\u202f]\\d{3})+|\\d+)(?:[.,]\\d+)?";
const re = (s, f = "gu") => new RegExp(s, f);

const UNITES = { l: "L", ml: "mL", cl: "cL", cm: "cm", mm: "mm", m: "m", kg: "kg", g: "g", mg: "mg", w: "W", kw: "kW", kwh: "kWh", ppm: "ppm", lux: "lux", "%": "%", m2: "m²", "m²": "m²", m3: "m³", "m³": "m³" };
// Pas de « M », « G » ni « K » seuls : ce sont des millions, des gigas ou des milliers
const ECRITES = "%|[mM][lL]|[cC][lL]|[lL]|[cC][mM]|mm|MM|[kK][gG]|mg|[kK][wW][hH]|[kK][wW]|ppm|PPM|Ppm|[lL]ux|LUX|m[2²3³]|m|g|[wW]";
const FIN_UNITE = "(?![\\p{L}\\p{N}_'’²³])";
const UNITES_INTERVALLE = `(?:°${E}C|mS/cm|ppm|jours?|semaines?|min|h|${ECRITES})`;

const nombre = (s) => Number(String(s).replace(/[ \u00a0\u202f]/g, "").replace(",", "."));
const ecrire = (v) => String(Math.round(v * 1000) / 1000).replace(".", ",");
const ANGLE = /(angle|inclin|rotation|pivot|orient|tourn|pente|latitude|longitude)[^.\n]{0,30}$/i;

// [expression, remplacement (chaîne ou fonction), raison]
const REGLES = [
  [re(`${D}(?:ph|PH|Ph|p\\.[hH]\\.)${F}`), "pH", "pH s'écrit avec un p minuscule et un H majuscule"],
  [re(`${D}(?:ec|Ec|eC|E\\.C\\.)${F}`), "EC", "EC s'écrit en capitales"],
  // Le point décimal, sauf numéros de version, dates et heures
  [re("(?<![\\p{L}\\d.,/])(\\d{1,3})\\.(\\d{1,2})(?![\\d./])"), (m, a, b, o, t) => (/(?:version|v\.?|n°|firmware|usb|bluetooth|python|node)\s*$/i.test(t.slice(0, o)) ? m : `${a},${b}`), "virgule décimale en français"],
  [re(`${D}[mM]${E}[sS]${E}(?:/${E}[cC][mM]|[.·]?${E}[cC][mM](?:-1|⁻¹))${F}`), "mS/cm", "l'unité de l'EC s'écrit mS/cm"],
  [re(`(?<![\\p{L}_])[µμu][sS]${E}(?:/${E}[cC][mM]|[.·]?${E}[cC][mM](?:-1|⁻¹))${F}`), "µS/cm", "l'unité s'écrit µS/cm"],
  // Un texte qui emploie aussi mS/cm explique sans doute la conversion : on n'y touche pas
  [re(`(?:(${N})(${E}(?:à|et|-|–|—)${E}))?(${N})${E}µS/cm`), (m, a, lien, b, o, t) => (t.includes("mS/cm") ? m : `${a ? `${ecrire(nombre(a) / 1000)}${lien}` : ""}${ecrire(nombre(b) / 1000)} mS/cm`), "EC toujours en mS/cm (1 000 µS/cm = 1 mS/cm)"],
  [re(`(${N})${E}(?:[°º]${E}[cC]?|[dD]egrés?${E}(?:[cC]elsius|C)?)${F}(?!${E}(?:F${F}|[fF]ahrenheit|\\d))`), (m, n, o, t) => (!/c/i.test(m.replace(/degr/i, "")) && (ANGLE.test(t.slice(0, o)) || /^\s*(de (?:latitude|longitude)|nord|sud|est|ouest)/i.test(t.slice(o + m.length))) ? m : `${n} °C`), "les températures s'écrivent en °C"],
  [re(`(?<![\\p{L}\\p{N}_])(${N})C${F}`), "$1 °C", "les températures s'écrivent en °C"],
  [re(`${D}[µμu]mol(?:es)?${E}[/.·]?${E}m(?:2|²|-2|⁻²)${E}[/.·]?${E}s(?:-1|⁻¹)?${F}`, "giu"), "µmol/m²/s", "l'unité de lumière s'écrit µmol/m²/s"],
  [re(`(?<![\\d,.-])(${N})${E}(?:°${E}C)?${E}[-–—]${E}(${N})(?=${E}${UNITES_INTERVALLE}${FIN_UNITE})`), "$1 à $2", "un intervalle s'écrit avec « à »"],
  [re(`(?<=(?:pH|EC)(?:${E}:)?(?: de| entre)?${E})(${N})${E}[-–—]${E}(${N})(?![\\d-])`), "$1 à $2", "un intervalle s'écrit avec « à »"],
  [re(`(?<![\\p{L}_])(${N})${E}(${ECRITES})${FIN_UNITE}`), (m, n, u) => `${n} ${UNITES[u.toLowerCase()] ?? u}`, "une espace, puis l'unité avec la bonne casse"],
  [re(`${D}m2${F}`), "m²", "mètre carré s'écrit m²"],
  [re(`${D}[cC][oO]2${F}`), "CO₂", "CO₂ avec un 2 en indice"],
  [re(`${D}(?:leds|Leds|LEDs|LEDS|led|Led)${F}`), "LED", "LED s'écrit en capitales, sans s"],
  [re(`${D}N${E}-${E}P${E}-${E}K${F}`), "NPK", "NPK s'écrit sans tirets"],
  [re(`${D}(?:iot|IOT|Iot)${F}`), "IoT", "IoT : I et T majuscules"],
  [re(`${D}(?:wi-?fi|Wi-?fi|WiFi|WI-?FI)${F}`), "Wi-Fi", "Wi-Fi avec un tiret"],
  [re(`${D}(?:hydrogrow|Hydrogrow|hydroGrow|HYDROGROW|Hydro[ -][Gg]row)${F}`), "HydroGrow", "le nom de la marque s'écrit HydroGrow"],
  [re(`(?<=${D}(?:[Cc]ultures?|[Ss]ystèmes?|[Pp]otagers?|[Jj]ardins?|[Ff]ermes?|[Ss]erres?) )hors sol${F}`), "hors-sol", "« hors-sol » prend un tiret après un nom"],
  [re(`${D}([mM])icro[ -]pousse(s?)${F}`), "$1icropousse$2", "micropousse s'écrit en un mot"],
  [re(`${D}([pP])hoto-période(s?)${F}`), "$1hotopériode$2", "photopériode s'écrit en un mot"],
  [re(`${D}([éÉ])lectro-conductivité${F}`), "$1lectroconductivité", "électroconductivité s'écrit en un mot"],
  [re(`(?<=${D}[oO]xygène )dissout${F}`), "dissous", "on dit « oxygène dissous »"],
];

// Adresses, mentions et hashtags ne se corrigent pas
const INTOUCHABLE = /(https?:\/\/\S+|[\w.+-]+@[\w.-]+|(?:[\w-]+\.)+(?:fr|com|org|net|io|eu)(?:\/\S*)?|[@#][\p{L}\p{N}_]+|(?<![\p{L}\p{N}])\/[\w-]+\/\S*)/giu;
const sansInsecables = (s) => s.replace(/[\u00a0\u202f]/g, " ");

// « EC 1,8 » : l'unité manque. Liaisons courtes seulement, pour ne pas prendre « EC : 3 mesures »
const VALEUR = (nom) => `${D}${nom}${E}(?:(?:est de|autour de|environ|cible|de|à|entre|:|=)${E}){0,2}(${N})(?:${E}(?:à|et|-)${E}(${N})(?![\d.,]*\d|${E}(?:°|(?:${ECRITES})${FIN_UNITE})))?`; // « pH 6 et 22 °C » : 22 n'est pas un pH
const EC_SANS_UNITE = re(`(${VALEUR("EC")})(?=$|\\n|\\s*[.;)|!?](?!\\d)|,(?!\\d)|\\s+(?:et(?!${E}\\d)|en|pour|au|pendant|puis)${F})`);

function surMorceaux(texte, fn) {
  return String(texte ?? "").split(INTOUCHABLE).map((m, i) => (i % 2 ? m : fn(m))).join("");
}

// { texte, corrections: [{ avant, apres, raison }] }
export function corriger(texte) {
  const corrections = [];
  const sortie = surMorceaux(texte, (morceau) => {
    let t = morceau;
    const passer = (expression, remplacement, raison) => {
      t = t.replace(expression, (...a) => {
        const m = a[0];
        const r = typeof remplacement === "function" ? remplacement(...a) : remplacement.replace(/\$(\d)/g, (_, k) => a[Number(k)] ?? "");
        if (sansInsecables(r) === sansInsecables(m)) return m;
        corrections.push({ avant: sansInsecables(m).trim(), apres: r, raison });
        return r;
      });
    };
    for (const r of REGLES) passer(...r);
    passer(EC_SANS_UNITE, (m, g, a, b) => (Math.max(nombre(a), nombre(b ?? a)) <= 10 ? `${m} mS/cm` : m), "l'EC s'écrit avec son unité, mS/cm");
    return t;
  });
  return { texte: sortie, corrections };
}

// Un champ qui ne contient que l'unité (chiffre clé, graphique)
export function corrigerUnite(texte) {
  const t = String(texte ?? ""), seul = t.trim();
  const apres = /^(?:[°º]\s*c?|degrés?(?:\s+celsius|\s+c)?)$/i.test(seul) ? "°C" : UNITES[seul.toLowerCase()] && seul !== "M" ? UNITES[seul.toLowerCase()] : null;
  if (apres === null) return corriger(t);
  return apres === seul ? { texte: t, corrections: [] } : { texte: apres, corrections: [{ avant: seul, apres, raison: "l'unité s'écrit toujours de la même façon" }] };
}

// Ce qu'on ne corrige pas tout seul
export function alertes(texte) {
  const t = corriger(texte).texte;
  const out = [];
  for (const [, a, b] of t.matchAll(re(`${VALEUR("pH")}(?!${E}(?:%|jours?|fois|mesures?|relevés?))`)))
    for (const v of [a, b]) if (v && nombre(v) > 14) out.push(`pH ${v} : une valeur de pH va de 0 à 14.`);
  for (const [, a, b] of t.matchAll(re(`(?:(${N})${E}(?:à|et)${E})?(${N})${E}mS/cm`)))
    for (const v of [a, b]) if (v && nombre(v) > 10) out.push(`${v} mS/cm : valeur très élevée pour une solution nutritive. Était-ce ${v} µS/cm, soit ${ecrire(nombre(v) / 1000)} mS/cm ?`);
  if (re(`${VALEUR("EC")}${E}ppm`).test(t)) out.push("EC donnée en ppm : la conversion dépend de l'appareil (500 ou 700). Indiquez la valeur en mS/cm.");
  if (re(`\\d${E}(?:°${E}F|(?:degrés? )?[fF]ahrenheit)${F}`).test(t)) out.push("Température en Fahrenheit : donnez-la en °C.");
  return [...new Set(out)];
}

// ---------- Projet entier ----------

// Tous les textes d'un projet : { diapo (numéro, absent pour la légende), id, champ, label, texte, unite }
function textes(p) {
  const out = [];
  (p.diapos ?? []).forEach((d, i) => {
    const ici = { diapo: i + 1, id: d.id };
    for (const c of MODELES[d.modele]?.champs ?? []) {
      const v = d.champs?.[c.id];
      if (["texte", "zone"].includes(c.type) && typeof v === "string" && v.trim()) out.push({ ...ici, champ: c.id, label: c.label, texte: v, unite: c.id === "unite" });
    }
    if (d.champs?.image) for (const r of nettoyerReperes(d.champs.reperes)) if (r.texte) out.push({ ...ici, champ: "reperes", repere: r.id, label: "Repère", texte: r.texte });
    if (d.alt) out.push({ ...ici, champ: "alt", label: "Texte alternatif", texte: d.alt });
  });
  if (p.legende?.texte) out.push({ champ: "legende", label: "Légende", texte: p.legende.texte });
  return out;
}

// { corrections: [{ diapo?, champ, label, avant, apres, raison }], alertes: [{ diapo?, texte }] }
export function analyserLexique(p) {
  const corrections = [], douteux = [];
  for (const { texte, unite, id, repere, ...ou } of textes(p)) {
    for (const c of (unite ? corrigerUnite : corriger)(texte).corrections) corrections.push({ ...ou, ...c });
    if (ou.champ !== "alt") for (const t of alertes(texte)) douteux.push({ ...(ou.diapo ? { diapo: ou.diapo } : {}), texte: t });
  }
  return { corrections, alertes: douteux };
}

// Opérations (voir operations.js) qui appliquent les corrections. diapos : numéros ou ids ; "legende"
// pour la légende ; tout par défaut.
export function corrigerProjet(p, { diapos } = {}) {
  const vise = (x) => !diapos?.length || diapos.some((v) => (x.diapo ? String(v) === String(x.diapo) || v === x.id : v === "legende"));
  const ops = [], corrections = [], reperes = new Map();
  for (const x of textes(p)) {
    if (!vise(x)) continue;
    const r = (x.unite ? corrigerUnite : corriger)(x.texte);
    if (!r.corrections.length) continue;
    corrections.push(...r.corrections.map((c) => ({ ...(x.diapo ? { diapo: x.diapo } : {}), champ: x.champ, ...c })));
    if (x.champ === "legende") ops.push({ op: "legende", valeur: r.texte });
    else if (x.champ === "alt") ops.push({ op: "alt", diapo: x.id, valeur: r.texte });
    else if (x.champ === "reperes") {
      if (!reperes.has(x.id)) reperes.set(x.id, nettoyerReperes(p.diapos.find((d) => d.id === x.id).champs.reperes));
      reperes.get(x.id).find((y) => y.id === x.repere).texte = r.texte;
    } else ops.push({ op: "champ", diapo: x.id, champ: x.champ, valeur: r.texte });
  }
  for (const [id, valeur] of reperes) ops.push({ op: "champ", diapo: id, champ: "reperes", valeur });
  return { ops, corrections };
}

// « 22° » → « 22 °C », sans répéter deux fois la même correction
export const resumerCorrections = (l, max = 4) => {
  const uniques = [...new Set(l.map((c) => `« ${c.avant} » → « ${c.apres} »`))];
  return uniques.slice(0, max).join(" ; ") + (uniques.length > max ? ` ; et ${uniques.length - max} autre${uniques.length > max + 1 ? "s" : ""}` : "");
};
