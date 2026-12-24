// Intégration Astro : avertit pendant `npm run dev`, fait échouer `npm run build`.
import path from "node:path";
import { fileURLToPath } from "node:url";
import { checkDist, checkSources, distOnlyErrors, formatErrors } from "./check.mjs";

const WATCHED = /^(src\/|data\/|public\/|vercel\.json$)/;

export default function internalLinks() {
  let root;
  return {
    name: "liens-internes",
    hooks: {
      "astro:config:done": ({ config }) => {
        root = fileURLToPath(config.root);
      },

      "astro:server:setup": ({ server, logger }) => {
        let timer;
        let previous = "";
        // N'interrompt jamais le serveur : un problème du contrôle est seulement signalé
        const run = () => {
          try {
            const { errors } = checkSources(root);
            const report = errors.length ? formatErrors(errors) : "";
            if (report === previous) return;
            if (report) logger.warn(report);
            else logger.info("Tous les liens internes sont de nouveau valides.");
            previous = report;
          } catch (error) {
            logger.warn(`Contrôle des liens impossible : ${error.message}`);
          }
        };
        const schedule = (delay) => {
          clearTimeout(timer);
          timer = setTimeout(run, delay);
        };
        server.watcher.add(["data", "public", "vercel.json"].map((name) => path.join(root, name)));
        server.watcher.on("all", (_event, file) => {
          if (WATCHED.test(path.relative(root, file).split(path.sep).join("/"))) schedule(300);
        });
        // Premier contrôle après les messages de démarrage
        schedule(1500);
        server.httpServer?.once("close", () => clearTimeout(timer));
      },

      "astro:build:done": ({ dir, logger }) => {
        const sources = checkSources(root);
        const dist = checkDist(root, fileURLToPath(dir));
        const errors = [...sources.errors, ...distOnlyErrors(dist.errors, sources.errors)];
        if (errors.length) {
          logger.error(formatErrors(errors));
          throw new Error(`${errors.length} lien(s) interne(s) à corriger (détail ci-dessus).`);
        }
        logger.info(
          `Liens internes valides (${sources.checked} dans les sources, ${dist.checked} dans le site construit).`,
        );
      },
    },
  };
}
