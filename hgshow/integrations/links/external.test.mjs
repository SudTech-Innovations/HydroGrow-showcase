// `npm test` : extraction des liens externes et contrôle, sur un petit serveur local.
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import path from "node:path";
import { test } from "node:test";
import { checkLinks, checkUrl, extractExternalLinks } from "./external.mjs";

test("extraction : liens externes dédoublonnés, avec fichier et ligne", (t) => {
  const root = mkdtempSync(path.join(tmpdir(), "externes-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  mkdirSync(path.join(root, "src/content/blog"), { recursive: true });
  writeFileSync(
    path.join(root, "src/content/blog/a.md"),
    [
      "Voir [source](https://example.com/page). Aussi https://example.com/page,",
      "[nous](https://hydrogrow.fr/blog/) et [doi](https://doi.org/10.1/abc).",
    ].join("\n"),
  );
  const links = extractExternalLinks(root);
  assert.deepEqual(links.map((link) => link.url).sort(), ["https://doi.org/10.1/abc", "https://example.com/page"]);
  const page = links.find((link) => link.url === "https://example.com/page");
  assert.deepEqual(page.locations, [
    { file: "src/content/blog/a.md", line: 1 },
    { file: "src/content/blog/a.md", line: 1 },
  ]);
});

test("contrôle : 200, 404, redirection permanente, HEAD refusé", async (t) => {
  const server = createServer((req, res) => {
    if (req.url === "/ok") res.writeHead(200).end("ok");
    else if (req.url === "/moved") res.writeHead(301, { location: "/ok" }).end();
    else if (req.url === "/no-head") res.writeHead(req.method === "HEAD" ? 405 : 200).end();
    else res.writeHead(404).end();
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  t.after(() => server.close());
  const base = `http://127.0.0.1:${server.address().port}`;

  assert.equal((await checkUrl(`${base}/ok`)).level, "ok");
  assert.equal((await checkUrl(`${base}/no-head`)).level, "ok");
  assert.equal((await checkUrl(`${base}/absent`)).level, "error");
  const moved = await checkUrl(`${base}/moved`);
  assert.equal(moved.level, "warning");
  assert.match(moved.message, /\/ok/);

  const results = await checkLinks([
    { url: `${base}/ok`, locations: [] },
    { url: `${base}/absent`, locations: [] },
  ]);
  assert.deepEqual(
    results.map((result) => result.level),
    ["ok", "error"],
  );
});
