// `npm run check:external` : liens externes des articles (ou `-- --all` pour src/ et data/).
import { fileURLToPath } from "node:url";
import { checkLinks, extractExternalLinks, formatReport } from "./external.mjs";

const root = fileURLToPath(new URL("../../", import.meta.url));
const dirs = process.argv.includes("--all") ? ["src", "data"] : ["src/content/blog"];

const links = extractExternalLinks(root, dirs);
console.log(`${links.length} adresse(s) externe(s) à contrôler dans ${dirs.join(", ")}…`);

const results = await checkLinks(links, {}, (done, total) => {
  if (process.stdout.isTTY) process.stdout.write(`\r${done}/${total}`);
});
if (process.stdout.isTTY) process.stdout.write("\r");

const errors = results.filter((result) => result.level === "error");
const warnings = results.filter((result) => result.level === "warning");
const report = formatReport(results);
if (report) console.log(report);
console.log(
  `\n${results.length - errors.length - warnings.length} valide(s), ${warnings.length} à vérifier, ${errors.length} cassé(s).`,
);
if (errors.length) process.exitCode = 1;
