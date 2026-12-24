// Plugin Vite : adapte la feuille de style de Phosphor (importée dans src/layouts/Layout.astro).
// - Une icône s'écrit `ph-xxx` seul, là où Phosphor exige aussi la classe `ph`.
// - Au build, seules les icônes nommées dans src/ et data/ sont gardées, et la police est réduite d'autant.
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import subsetFont from "subset-font";
import { reduceCss, usedNames, widenSelectors } from "./subset.mjs";

const STYLESHEET = /@phosphor-icons\/web\/src\/regular\/style\.css$/;
const SOURCES = /\.(astro|jsx?|tsx?|mjs|md|json|css)$/;

export default function phosphorSubset() {
  let root;
  let isBuild;
  return {
    name: "phosphor-subset",
    enforce: "pre",
    configResolved(config) {
      root = config.root;
      isBuild = config.command === "build";
    },
    async load(id) {
      const file = id.split("?")[0];
      if (!STYLESHEET.test(file.replace(/\\/g, "/"))) return;
      const css = readFileSync(file, "utf-8");
      if (!isBuild) return widenSelectors(css);

      const texts = ["src", "data"].flatMap((dir) =>
        readdirSync(path.join(root, dir), { recursive: true })
          .filter((name) => SOURCES.test(name))
          .map((name) => readFileSync(path.join(root, dir, name), "utf-8")),
      );
      const { css: reduced, characters } = reduceCss(css, usedNames(texts));
      const font = await subsetFont(readFileSync(path.join(path.dirname(file), "Phosphor.woff2")), characters, {
        targetFormat: "woff2",
      });
      return widenSelectors(
        reduced.replace(/src:[^;]+;/, `src: url("data:font/woff2;base64,${font.toString("base64")}") format("woff2");`),
      );
    },
  };
}
