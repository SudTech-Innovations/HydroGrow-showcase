// Export en ligne de commande, sans ouvrir le studio :
//   node instagram/studio/exporter.mjs 4-mon-post        → un projet
//   node instagram/studio/exporter.mjs --tous            → tous les projets
//   node instagram/studio/exporter.mjs --prets           → ceux au statut « prêt »
// Options : --jpg (ajoute les JPG à côté des PNG), --zip (ajoute une archive avec la légende)
import { demarrer, ecrireArchive, exporter, exporterJpg, listeProjets, nomActuel } from "./serveur.mjs";

const args = process.argv.slice(2);
if (!args.length) {
  console.log("Usage : node instagram/studio/exporter.mjs <projet…> | --tous | --prets  [--jpg] [--zip]");
  process.exit(1);
}

let slugs = args.filter((a) => !a.startsWith("--")).map(nomActuel);
if (args.includes("--tous") || args.includes("--prets")) {
  // Les projets rangés dans un groupe (sous-dossier) sont compris
  for (const p of await listeProjets()) if (!p.archive && (args.includes("--tous") || p.statut === "pret")) slugs.push(p.slug);
}

const port = 4500 + Math.floor(Math.random() * 400);
const serveur = await demarrer(port);
let echecs = 0;
for (const slug of slugs) {
  try {
    console.log(`→ ${slug}`);
    await exporter(slug, { port, log: (f) => console.log(`  ${f}`) });
    if (args.includes("--jpg")) console.log(`  ${(await exporterJpg(slug, { port })).length} JPG`);
    if (args.includes("--zip")) console.log(`  ${await ecrireArchive(slug, args.includes("--jpg") ? "jpg" : "png")}`);
  } catch (e) {
    echecs++;
    console.error(`  échec : ${e.message}`);
  }
}
serveur.close();
process.exit(echecs ? 1 : 0);
