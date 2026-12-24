// `npm test` : le contrôle de la charte, essayé sur des extraits.
import assert from "node:assert/strict";
import { test } from "node:test";
import { checkText } from "./check.mjs";

const rules = (file, text) => checkText(file, text).map(({ line, rule }) => `${line}:${rule}`);

test("les jetons et la palette passent", () => {
  const css = [
    "--color-night: #08172b;",
    ".a { color: var(--color-growth); background: #12305A; border-color: #5be3a8; }",
    ".b { box-shadow: 0 10px 30px rgba(0, 0, 0, 0.5); background: rgb(8 23 43 / 0.8); }",
    ".c { border-radius: 14px; } .d { border-radius: 9999px; } .e { border-radius: 50%; } .f { border-radius: 4px; }",
    ".g { mask-image: linear-gradient(to left, black, transparent); }",
  ].join("\n");
  assert.deepEqual(rules("src/x.css", css), []);
  assert.deepEqual(
    rules(
      "src/x.astro",
      '<div class="bg-night text-mist rounded-[20px] rounded-card border-pixel/50 hover:text-primary" />',
    ),
    [],
  );
});

test("les couleurs hors palette sont signalées", () => {
  assert.deepEqual(
    rules(
      "src/x.css",
      ".a { color: #6aa8ff; }\n.b { color: rgba(255, 255, 255, 0.1); }\n.c { color: hsl(10 50% 50%); }",
    ),
    ["1:couleur", "2:couleur", "3:couleur"],
  );
  assert.deepEqual(rules("src/x.jsx", '<p className="text-white md:bg-blue-500/20" />'), ["1:couleur", "1:couleur"]);
  assert.deepEqual(
    rules("src/x.md", '---\n    accent: "#6aa8ff"\n---\n\n[lien](#abc) et la couleur #fff dans le texte'),
    ["2:couleur"],
  );
});

test("les dégradés sont signalés", () => {
  assert.deepEqual(
    rules(
      "src/x.css",
      ".a { background: linear-gradient(red, blue); }\n.b { background: radial-gradient(#5be3a8, transparent); }",
    ),
    ["1:degrade", "2:degrade"],
  );
  assert.deepEqual(rules("src/x.astro", '<div class="bg-gradient-to-r from-night" />'), ["1:degrade"]);
});

test("les rayons hors échelle sont signalés", () => {
  assert.deepEqual(
    rules(
      "src/x.css",
      ".a { border-radius: 24px; }\n.b { border-radius: 1rem; }\n.c { border-radius: 0 0 36px 36px; }",
    ),
    ["1:rayon", "2:rayon", "3:rayon"],
  );
  assert.deepEqual(rules("src/x.astro", '<div class="rounded-[18px] lg:rounded-2xl" />'), ["1:rayon", "1:rayon"]);
});

test("« da-ok: » justifie un écart, sur la ligne ou la ligne au-dessus", () => {
  const css = [
    ".a { border-radius: 44px; /* da-ok: maquette de téléphone */ }",
    "/* da-ok: trame de points, motif de la marque */",
    ".b { background-image: radial-gradient(#eaf3ee 1px, transparent 1px); }",
    ".c { border-radius: 24px; }",
  ].join("\n");
  assert.deepEqual(rules("src/x.css", css), ["4:rayon"]);
});
