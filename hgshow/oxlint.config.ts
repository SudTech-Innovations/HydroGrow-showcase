import { reglages } from "@sudtech-innovations/lint";

export default reglages({
  react: true,
  // Les couleurs : « npm run check:da », lancé par la construction
  imports: {
    gardes: ["@astrojs/check", "prettier"], // « astro check » ; mise en forme dans l'éditeur
    alias: { "@data/": "data/", "@components/": "src/components/", "@shared/": "src/shared/astro/", "@layouts/": "src/layouts/", "@public/": "public/" },
  },
});
