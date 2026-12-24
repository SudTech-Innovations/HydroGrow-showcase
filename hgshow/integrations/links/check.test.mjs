// `npm test` : le contrôle des liens, essayé sur un petit site fabriqué pour l'occasion.
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { checkDist, checkSources } from "./check.mjs";

function project(t, files) {
  const root = mkdtempSync(path.join(tmpdir(), "liens-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  for (const [name, content] of Object.entries(files)) {
    mkdirSync(path.dirname(path.join(root, name)), { recursive: true });
    writeFileSync(path.join(root, name), content);
  }
  return root;
}

const post = (body, extra = "") =>
  `---\ntitle: Article\ntags: [santé des plantes]\ndraft: false\n${extra}---\n\n${body}\n`;

const summary = (errors) => errors.map(({ file, line, href }) => `${file}:${line} ${href}`);

test("sources : les liens valides passent", (t) => {
  const root = project(t, {
    "src/content/blog/cible.md": post("## Mesurer l'eau\n\n[ici](#mesurer-leau)"),
    "src/content/blog/source.md": post(
      [
        "[a](/blog/cible/) [b](/blog/cible) [c](https://hydrogrow.fr/blog/cible/#mesurer-leau)",
        "[d](/tags/sante-des-plantes/) [e](/blog/) [f](https://example.com/absent) [g](mailto:a@b.fr)",
        "![h](/images/logo.svg) [i](../cible/)",
        "```\n[exemple](/page-absente/)\n```",
      ].join("\n\n"),
    ),
    "public/images/logo.svg": "<svg/>",
    "src/pages/legal.astro":
      '<a href="/legal/">ici</a>\n// href="/en-commentaire/"\n<a href={`/blog/${slug}/`}>calculé</a>',
    "data/menu.json": '{ "link": "/legal/", "text": "/ mois" }',
  });
  assert.deepEqual(summary(checkSources(root).errors), []);
});

test("sources : le champ id d'un bloc de page est une ancre", (t) => {
  const page = "---\ntitle: Tarifs\ncontent_blocks:\n  - _name: global/x\n    steps:\n      - id: materiel\n---\n";
  const root = project(t, {
    "src/content/pages/pricing.md": page,
    "src/content/blog/a.md": post("[a](/pricing/#materiel)\n\n[b](/pricing/#absent)"),
  });
  assert.deepEqual(summary(checkSources(root).errors), ["src/content/blog/a.md:9 /pricing/#absent"]);
});

test("sources : chaque lien cassé est signalé avec son fichier et sa ligne", (t) => {
  const root = project(t, {
    "src/content/blog/cible.md": post("## Titre"),
    "src/content/blog/brouillon.md": post("texte").replace("draft: false", "draft: true"),
    "src/content/blog/source.md": post(
      "[a](/blog/ancien-nom/)\n[b](/blog/cible/#absente)\n[c](https://www.hydrogrow.fr/rien/)\n[d](/blog/brouillon/)\n![e](/images/absente.webp)",
    ),
    "src/components/menu.astro": '<a href="/Blog/">casse</a>',
    "data/menu.json": '{\n  "links": [{ "link": "/vieux/" }]\n}',
    "vercel.json": '{ "redirects": [{ "source": "/vieux/", "destination": "/blog/cible/" }] }',
  });
  const { errors } = checkSources(root);
  assert.deepEqual(summary(errors), [
    "data/menu.json:2 /vieux/",
    "src/components/menu.astro:1 /Blog/",
    "src/content/blog/source.md:7 /blog/ancien-nom/",
    "src/content/blog/source.md:8 /blog/cible/#absente",
    "src/content/blog/source.md:9 https://www.hydrogrow.fr/rien/",
    "src/content/blog/source.md:10 /blog/brouillon/",
    "src/content/blog/source.md:11 /images/absente.webp",
  ]);
  assert.match(errors[0].message, /redirigée, utiliser « \/blog\/cible\/ »/);
});

test("redirections : adresse encodée, destination absente", (t) => {
  const root = project(t, {
    "data/menu.json": '{ "link": "/tags/données" }',
    "vercel.json": '{ "redirects": [{ "source": "/tags/donn%C3%A9es", "destination": "/tags/donnees/" }] }',
  });
  const { errors } = checkSources(root);
  assert.deepEqual(summary(errors), ["data/menu.json:1 /tags/données", "vercel.json:1 /tags/donnees/"]);
});

test("site construit : liens, images et ancres", (t) => {
  const root = project(t, {
    "dist/index.html":
      '<h2 id="ici">x</h2><a href="#ici">a</a><a href="/page">b</a><a href="#ailleurs">c</a>' +
      '<img src="/a.png" srcset="/a.png 1x, /b.png 2x"><a href="https://hydrogrow.fr/rien/?x=1&amp;y=2">d</a>',
    "dist/page/index.html": '<a href="../">retour</a><a href="/#ici">e</a>',
    "dist/a.png": "",
  });
  assert.deepEqual(
    checkDist(root)
      .errors.map((error) => error.href)
      .sort(),
    ["#ailleurs", "/b.png", "https://hydrogrow.fr/rien/?x=1&y=2"],
  );
});
