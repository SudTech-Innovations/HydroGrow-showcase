// Noms des images de la médiathèque (GES-07) : partagé par le serveur et le navigateur.

const simple = (s) => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

// « Racines du basilic (serre).JPG » → « racines-du-basilic-serre » (sans extension)
export const nomFichier = (s) =>
  simple(s).replace(/\.(png|jpe?g|webp|avif|svg)$/, "").replace(/[^a-z0-9]+/g, "-").slice(0, 80).replace(/^-+|-+$/g, "");

// Nom donné par un appareil ou un générateur, qui ne dit rien de l'image
const AUTOMATIQUES = [
  /^(gemini-generated-image|chatgpt-image|dall-?e|whatsapp-image|capture-d-?ecran|screenshot|telechargement)(-|$)/,
  /^(img|image|images|photo|dsc|dscn|dscf|pxl|mvimg|unnamed|untitled|sans-titre|download|scan|fichier)(-?\d[\d-]*)?$/,
  /^(img|pxl|dsc|mvimg)-?\d/,
  /^[\d-]+$/,
  /^(?=.*\d)[0-9a-f-]{16,}$/,
];
export const nomAutomatique = (nom) => AUTOMATIQUES.some((r) => r.test(nomFichier(nom)));

// Nom conseillé : d'après le projet qui utilise l'image, sinon ses étiquettes
export function nomConseille({ usages = [], etiquettes = [] }) {
  const titre = usages[0]?.titre?.replace(/\s*\([^)]*\)\s*$/, "");
  const base = titre || etiquettes.filter((t) => t !== "image ia").slice(0, 3).join(" ");
  const n = nomFichier(base);
  return n.length > 60 ? n.slice(0, 60).replace(/-[^-]*$/, "") : n;
}
