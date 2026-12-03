// Sortie des images du studio : archive ZIP (PUB-02) et envoi vers le téléphone (PUB-03).
//
// Le studio lui-même reste fermé au réseau (127.0.0.1). Pour le téléphone, un second serveur,
// en lecture seule, s'ouvre sur le réseau local le temps d'un envoi : il ne sert que les images
// et la légende du projet partagé, derrière une adresse au jeton aléatoire, et se ferme tout seul.
import { randomBytes } from "node:crypto";
import { createSocket } from "node:dgram";
import { createServer } from "node:http";
import { networkInterfaces } from "node:os";
import { crc32 } from "node:zlib";

// ---------- ZIP ----------
// Sans compression : les PNG et les JPG le sont déjà. fichiers : [{ nom, donnees: Buffer | texte }]

// Un fichier dans l'archive : ce qui précède ses données, et sa ligne dans l'index final
export function entreeZip(nomFichier, d, position, date = new Date()) {
  const heure = (date.getHours() << 11) | (date.getMinutes() << 5) | (date.getSeconds() >> 1);
  const jour = ((Math.max(1980, date.getFullYear()) - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate();
  const nom = Buffer.from(nomFichier, "utf8");
  // Champs communs à l'en-tête du fichier et à l'index (0x0800 : noms en UTF-8)
  const c = Buffer.alloc(26);
  c.writeUInt16LE(20, 0);
  c.writeUInt16LE(0x0800, 2);
  c.writeUInt16LE(heure, 6);
  c.writeUInt16LE(jour, 8);
  c.writeUInt32LE(crc32(d), 10);
  c.writeUInt32LE(d.length, 14);
  c.writeUInt32LE(d.length, 18);
  c.writeUInt16LE(nom.length, 22);
  const fin = Buffer.alloc(14);
  fin.writeUInt32LE(position, 10);
  return { tete: Buffer.concat([Buffer.from("PK\x03\x04", "latin1"), c, nom]), index: Buffer.concat([Buffer.from("PK\x01\x02\x14\x00", "latin1"), c, fin, nom]) };
}
export function finZip(nombre, tailleIndex, position) {
  const fin = Buffer.alloc(22);
  fin.write("PK\x05\x06", 0, "latin1");
  fin.writeUInt16LE(nombre, 8);
  fin.writeUInt16LE(nombre, 10);
  fin.writeUInt32LE(tailleIndex, 12);
  fin.writeUInt32LE(position, 16);
  return fin;
}

export function zip(fichiers, date = new Date()) {
  const corps = [], index = [];
  let position = 0;
  for (const f of fichiers) {
    const d = Buffer.isBuffer(f.donnees) ? f.donnees : Buffer.from(String(f.donnees), "utf8");
    const e = entreeZip(f.nom, d, position, date);
    corps.push(e.tete, d);
    index.push(e.index);
    position += e.tete.length + d.length;
  }
  const idx = Buffer.concat(index);
  return Buffer.concat([...corps, idx, finZip(fichiers.length, idx.length, position)]);
}

// ---------- Adresse de l'ordinateur sur le réseau local ----------

const VIRTUELLE = /vethernet|virtual|vmware|vbox|hyper-v|wsl|docker|tailscale|zerotier|vpn|tun|tap|loopback|bluetooth/i;

// Adresse utilisée pour sortir de l'ordinateur (un socket UDP « connecté » n'envoie rien)
const adresseDeSortie = () =>
  new Promise((ok) => {
    const s = createSocket("udp4");
    const finir = (a) => { try { s.close(); } catch {} ok(a); };
    s.once("error", () => finir(null));
    try { s.connect(53, "192.0.2.1", () => finir(s.address().address)); } catch { finir(null); }
  });

export async function adressesLocales() {
  const sortie = await adresseDeSortie();
  const out = [];
  for (const [nom, l] of Object.entries(networkInterfaces()))
    for (const a of l ?? []) if (a.family === "IPv4" && !a.internal && !a.address.startsWith("169.254.")) out.push({ ip: a.address, nom, score: (a.address === sortie ? 2 : 0) + (VIRTUELLE.test(nom) ? 0 : 1) });
  return out.sort((a, b) => b.score - a.score).map(({ ip, nom }) => ({ ip, nom }));
}

// ---------- Partage ----------

const DUREE = 30 * 60_000;
const PORT_TELEPHONE = Number(process.env.PORT_TELEPHONE ?? 4480);
const partages = new Map(); // jeton → { slug, fin, visites, contenu, minuterie }
let serveur = null; // { http, port }
let ouverture = null;

async function ouvrirServeur() {
  if (serveur) return serveur;
  return (ouverture ??= (async () => {
    try {
      const http = createServer((req, res) => servir(req, res).catch(() => { if (!res.headersSent) res.writeHead(500); res.end(); }));
      const ecouter = (port) => new Promise((ok, ko) => { http.once("error", ko); http.listen(port, "0.0.0.0", () => (http.off("error", ko), ok())); });
      try { await ecouter(PORT_TELEPHONE); } catch { await ecouter(0); } // port pris : n'importe quel autre
      return (serveur = { http, port: http.address().port });
    } finally {
      ouverture = null;
    }
  })());
}
function fermerSiVide() {
  if (partages.size || !serveur) return;
  serveur.http.close();
  serveur.http.closeAllConnections();
  serveur = null;
}

async function decrire(jeton, p) {
  const adresses = (await adressesLocales()).map((a) => ({ ...a, url: `http://${a.ip}:${serveur.port}/${jeton}/` }));
  return { projet: p.slug, fin: new Date(p.fin).toISOString(), visites: p.visites, url: adresses[0]?.url ?? null, adresses };
}
const trouver = (slug) => [...partages].find(([, p]) => p.slug === slug);

// contenu : { titre, images: async () => [{ nom, type, donnees }], zip: async () => Buffer, legende, alts, sondages }
export async function partager(slug, contenu, { surVisite = () => {}, surFin = () => {} } = {}) {
  if (!(await adressesLocales()).length) throw Object.assign(new Error("Cet ordinateur n'est connecté à aucun réseau local. Connectez-le au même Wi-Fi que le téléphone."), { code: 409 });
  arreterPartage(slug, { silencieux: true }); // un nouvel envoi remplace le précédent : l'ancienne adresse ne marche plus
  await ouvrirServeur();
  const jeton = randomBytes(16).toString("base64url");
  const p = { slug, contenu, fin: Date.now() + DUREE, visites: 0, surVisite, surFin };
  p.minuterie = setTimeout(() => arreterPartage(slug), DUREE);
  p.minuterie.unref();
  partages.set(jeton, p);
  return decrire(jeton, p);
}
export function renommerPartage(slug, nouveau) {
  const t = trouver(slug);
  if (!t) return;
  const p = t[1];
  clearTimeout(p.minuterie);
  p.slug = nouveau;
  p.minuterie = setTimeout(() => arreterPartage(nouveau), Math.max(0, p.fin - Date.now()));
  p.minuterie.unref();
}
export async function partageDe(slug) {
  const t = trouver(slug);
  return t ? decrire(...t) : null;
}
export function arreterPartage(slug, { silencieux = false } = {}) {
  const t = trouver(slug);
  if (!t) return false;
  clearTimeout(t[1].minuterie);
  partages.delete(t[0]);
  if (!silencieux) (t[1].surFin(), fermerSiVide());
  return true;
}

// En-tête « Range » d'un lecteur vidéo → ce qu'il faut envoyer
export function plageVideo(range, taille) {
  const m = String(range ?? "").match(/^bytes=(\d*)-(\d*)$/);
  if (!m || (!m[1] && !m[2])) return { code: 200, debut: 0, fin: taille - 1, entetes: { "accept-ranges": "bytes", "content-length": taille } };
  const debut = m[1] ? Number(m[1]) : Math.max(0, taille - Number(m[2]));
  const fin = m[1] && m[2] ? Math.min(Number(m[2]), taille - 1) : taille - 1;
  if (debut > fin) return { code: 416, entetes: { "content-range": `bytes */${taille}` } };
  return { code: 206, debut, fin, entetes: { "accept-ranges": "bytes", "content-range": `bytes ${debut}-${fin}/${taille}`, "content-length": fin - debut + 1 } };
}

// ---------- Ce que voit le téléphone ----------

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

async function servir(req, res) {
  const entetes = { "cache-control": "no-store", "referrer-policy": "no-referrer", "x-content-type-options": "nosniff", "x-robots-tag": "noindex" };
  const refuser = (code, t) => (res.writeHead(code, { ...entetes, "content-type": "text/plain; charset=utf-8" }), res.end(t));
  if (req.method !== "GET" && req.method !== "HEAD") return refuser(405, "Lecture seule.");
  const [, jeton = "", fichier = ""] = req.url.split("?")[0].split("/");
  const p = partages.get(jeton);
  if (!p || p.fin < Date.now()) return refuser(404, "Ce lien n'existe pas ou a expiré. Relancez l'envoi depuis le studio.");
  const envoyer = (type, donnees, nom) => {
    res.writeHead(200, { ...entetes, "content-type": type, "content-length": Buffer.byteLength(donnees), ...(nom ? { "content-disposition": `attachment; filename="${nom}"` } : {}) });
    res.end(req.method === "HEAD" ? undefined : donnees);
  };
  if (!fichier) {
    const nonce = randomBytes(12).toString("base64");
    entetes["content-security-policy"] = `default-src 'none'; img-src 'self'; media-src 'self'; style-src 'nonce-${nonce}'; script-src 'nonce-${nonce}'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'`;
    const html = page(p, (await p.contenu.images()).map((i) => i.nom), nonce);
    if (req.method === "GET") p.surVisite(++p.visites);
    return envoyer("text/html; charset=utf-8", html);
  }
  if (fichier === "images.zip") return envoyer("application/zip", await p.contenu.zip(), `${p.slug}.zip`);
  const i = (await p.contenu.images()).find((x) => x.nom === fichier);
  if (!i) return refuser(404, "Introuvable.");
  if (i.type === "video/mp4" && req.headers.range) {
    const { code, debut, fin, entetes: h } = plageVideo(req.headers.range, i.donnees.length);
    res.writeHead(code, { ...entetes, "content-type": i.type, ...h });
    return res.end(req.method === "HEAD" || code === 416 ? undefined : i.donnees.subarray(debut, fin + 1));
  }
  // ?enregistrer : téléchargement direct (Android) ; sinon l'image s'affiche
  return envoyer(i.type, i.donnees, req.url.endsWith("?enregistrer") ? `${p.slug}-${i.nom}` : null);
}

function page(p, images, nonce) {
  const c = p.contenu;
  const bloc = (titre, t, id) => `<section><div class="tete"><h2>${titre}</h2><button data-copier="${id}">Copier</button></div><pre id="${id}">${esc(t)}</pre></section>`;
  return `<!doctype html>
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="theme-color" content="#08172b"><title>${esc(c.titre)}</title>
<style nonce="${nonce}">
*{box-sizing:border-box}body{margin:0;background:#08172b;color:#eaf3ee;font:400 16px/1.5 system-ui,-apple-system,sans-serif;padding:20px 16px 48px;max-width:560px;margin:auto}
h1{font-size:24px;line-height:1.2;margin:0 0 4px}h2{font-size:17px;margin:0}p{margin:0;color:#a9b8c6}
section{margin-top:28px}.tete{display:flex;justify-content:space-between;align-items:center;gap:12px;margin-bottom:10px}
button,.btn{font-family:inherit;font-weight:600;font-size:16px;line-height:1;border:0;border-radius:14px;padding:14px 18px;background:#5be3a8;color:#08172b;text-decoration:none;display:inline-block}
.btn.doux{background:#12305a;color:#eaf3ee}
pre{white-space:pre-wrap;overflow-wrap:anywhere;font:inherit;background:#0c1e37;border-radius:16px;padding:14px;margin:0;-webkit-user-select:text;user-select:text}
figure{margin:0 0 18px}img,video{width:100%;display:block;border-radius:12px;-webkit-touch-callout:default}figcaption{display:flex;justify-content:space-between;align-items:center;margin-top:8px;color:#a9b8c6}
figcaption .btn{padding:11px 14px;font-size:15px}.aide{background:#0c1e37;border-radius:16px;padding:12px 14px;margin:12px 0 16px}
</style></head><body>
<h1>${esc(c.titre)}</h1><p>${c.video ? (images.some((n) => n === "reel.mp4") ? "Le Reel et son image de couverture." : `${images.length} fichier${images.length > 1 ? "s, dans l'ordre du carrousel" : ""}.`) : `${images.length} image${images.length > 1 ? "s, dans l'ordre du carrousel" : ""}.`} Lien valable jusqu'à ${new Date(p.fin).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}.</p>
<section><div class="tete"><h2>${c.video ? "Vidéos et images" : "Images"}</h2></div>
<p class="aide"><b>iPhone :</b> appuyez longuement sur chaque image, puis « Enregistrer dans Photos ».${c.video ? " Pour une vidéo, touchez « Enregistrer », ouvrez le fichier téléchargé, puis Partager et « Enregistrer la vidéo »." : ""}<br><b>Android :</b> touchez « Enregistrer » sous chaque ${c.video ? "fichier" : "image"}.</p>
${images.map((n, i) => `<figure>${n.endsWith(".mp4") ? `<video src="${esc(n)}" controls playsinline muted preload="metadata"></video>` : `<img src="${esc(n)}" alt="Image ${i + 1}">`}<figcaption><span>${i + 1} / ${images.length}</span><a class="btn doux" href="${esc(n)}?enregistrer" download>Enregistrer</a></figcaption></figure>`).join("")}
<a class="btn doux" href="images.zip" download>Tout télécharger (ZIP)</a></section>
${c.legende ? bloc("Légende", c.legende, "legende") : ""}
${c.sondages ? bloc("Stickers Sondage à ajouter", c.sondages, "sondages") : ""}
${c.alts.map((a, i) => (a ? bloc(`Texte alternatif, image ${i + 1}`, a, `alt${i}`) : "")).join("")}
<script nonce="${nonce}">
// La page est en http : navigator.clipboard n'y est pas disponible, d'où la copie par sélection
document.addEventListener("click", function (e) {
  var b = e.target.closest("[data-copier]");
  if (!b) return;
  var pre = document.getElementById(b.dataset.copier), t = document.createElement("textarea"), ok = false;
  t.value = pre.textContent; t.readOnly = true; t.setAttribute("aria-hidden", "true");
  document.body.appendChild(t); t.focus({ preventScroll: true }); t.setSelectionRange(0, t.value.length);
  try { ok = document.execCommand("copy"); } catch (x) {}
  t.remove();
  if (!ok) getSelection().selectAllChildren(pre);
  b.textContent = ok ? "Copié" : "Texte sélectionné";
  setTimeout(function () { b.textContent = "Copier"; }, 2000);
});
</script></body></html>`;
}
