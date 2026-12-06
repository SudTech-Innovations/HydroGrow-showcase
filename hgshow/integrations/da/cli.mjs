// `npm run check:da` : contrôle de la charte graphique dans les sources, sans construire le site.
import { fileURLToPath } from "node:url";
import { checkSources, formatErrors } from "./check.mjs";

const { errors, checked } = checkSources(fileURLToPath(new URL("../../", import.meta.url)));

if (errors.length) {
  console.error(formatErrors(errors));
  process.exitCode = 1;
} else {
  console.log(`Charte graphique respectée (${checked} fichiers lus).`);
}
