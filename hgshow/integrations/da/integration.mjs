// Intégration Astro : avertit pendant `npm run dev`, fait échouer `npm run build` (voir README.md).
import path from "node:path";
import { fileURLToPath } from "node:url";
import { checkSources, formatErrors } from "./check.mjs";

export default function charte() {
  let root;
  return {
    name: "charte-graphique",
    hooks: {
      "astro:config:done": ({ config }) => {
        root = fileURLToPath(config.root);
      },

      "astro:server:setup": ({ server, logger }) => {
        let timer;
        let previous = "";
        // N'interrompt jamais le serveur : un écart est seulement signalé
        const run = () => {
          try {
            const { errors } = checkSources(root);
            const report = errors.length ? formatErrors(errors) : "";
            if (report === previous) return;
            if (report) logger.warn(report);
            else logger.info("La charte graphique est de nouveau respectée.");
            previous = report;
          } catch (error) {
            logger.warn(`Contrôle de la charte impossible : ${error.message}`);
          }
        };
        server.watcher.on("all", (_event, file) => {
          if (!path.relative(root, file).split(path.sep).join("/").startsWith("src/")) return;
          clearTimeout(timer);
          timer = setTimeout(run, 300);
        });
        timer = setTimeout(run, 1500);
        server.httpServer?.once("close", () => clearTimeout(timer));
      },

      "astro:build:start": ({ logger }) => {
        const { errors, checked } = checkSources(root);
        if (errors.length) {
          logger.error(formatErrors(errors));
          throw new Error(`${errors.length} écart(s) à la charte graphique (détail ci-dessus).`);
        }
        logger.info(`Charte graphique respectée (${checked} fichiers lus).`);
      },
    },
  };
}
