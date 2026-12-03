// Sortie du post : export PNG ou JPG, archive ZIP (PUB-02) et envoi vers le téléphone (PUB-03).
import { $, $$, api, envoyer, esc, fermerModale, ouvrirModale, toast } from "./outils.js";
import { qrSvg } from "./qr.js";

const heure = (iso) => new Date(iso).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });

// ---------- Export ----------

export async function fenetreExport(projet, { graves = 0, sauver = async () => {} } = {}) {
  const slug = projet.slug;
  const n = projet.diapos.length;
  const corps = ouvrirModale("Export des images", `<p class="charge" id="export-charge">Rendu de ${n} image${n > 1 ? "s" : ""} avec Chrome…</p>`, { large: false });
  const charge = $("#export-charge", corps);
  await sauver();
  try {
    const r = await api(`exporter/${slug}`, { method: "POST" });
    if (!charge.isConnected) return; // la fenêtre a servi à autre chose entre-temps
    const t = Date.now();
    corps.innerHTML = `
      ${graves ? `<ul class="verifs"><li class="erreur"><b>Attention</b>${graves} point${graves > 1 ? "s" : ""} à corriger avant de publier (onglet Vérifier).</li></ul>` : ""}
      <div class="export-barre"><div class="puces"><button class="puce" data-format-export="png">PNG</button><button class="puce" data-format-export="jpg">JPG</button></div><span class="doux" id="export-aide"></span></div>
      <div class="exports" id="export-images"></div>
      <div class="ligne-actions"><a class="btn principal" id="export-zip">Tout télécharger (ZIP)</a><button class="btn" data-vers-telephone>Envoyer vers le téléphone</button><button class="btn" data-action="copier">Copier la légende</button><button class="btn" data-action="video">Vidéo…</button></div>
      <p class="aide-plan">Les PNG et la légende sont aussi enregistrés dans :</p><p class="chemin">${esc(r.dossier)}</p>
      ${projet.statut === "brouillon" || projet.statut === "idee" ? `<div class="pied-modale"><button class="btn" data-action="marquer-pret">Marquer comme prêt</button></div>` : ""}`;
    const afficher = async (format) => {
      $$("[data-format-export]", corps).forEach((b) => b.setAttribute("aria-pressed", b.dataset.formatExport === format));
      const aide = $("#export-aide", corps);
      let fichiers = r.fichiers;
      if (format === "jpg") {
        aide.textContent = "Conversion…";
        try { fichiers = (await api(`exporter/${slug}/jpg`, { method: "POST" })).fichiers; }
        catch (e) { toast(e.message); return afficher("png"); }
        if (!aide.isConnected || $('[data-format-export="jpg"]', corps).getAttribute("aria-pressed") !== "true") return;
      }
      aide.textContent = format === "jpg" ? "Plus léger, qualité 95." : "Qualité maximale.";
      $("#export-images", corps).innerHTML = fichiers.map((f) => `<a href="/exports/${f}?t=${t}" download="${f.replace("/", "-")}" title="Télécharger cette image"><img src="/exports/${f}?t=${t}" alt=""></a>`).join("");
      const z = $("#export-zip", corps);
      z.href = `/api/exporter/${slug}/zip?format=${format}`;
      z.download = `${slug}-${format}.zip`;
    };
    corps.onclick = (e) => {
      const f = e.target.closest("[data-format-export]")?.dataset.formatExport;
      if (f) return afficher(f);
      if (e.target.closest("[data-vers-telephone]")) return fenetreTelephone(slug);
    };
    afficher("png");
  } catch (e) {
    if (charge.isConnected) corps.innerHTML = `<ul class="verifs"><li class="erreur"><b>Échec</b>${esc(e.message)}</li></ul>`;
  }
}

// ---------- Téléphone ----------

let affiche = null; // { slug, corps } tant que la fenêtre du QR code est ouverte

export async function fenetreTelephone(slug, { sauver = async () => {}, existant = false, format } = {}) {
  const corps = ouvrirModale("Envoyer vers le téléphone", `<p class="charge" id="tel-charge">Préparation des ${format ? "fichiers" : "images"}…</p>`, { large: false });
  corps.onclick = corps.onchange = corps.oninput = null;
  const charge = $("#tel-charge", corps);
  await sauver();
  let p;
  try {
    p = existant ? await api(`projets/${slug}/telephone`) : null;
    if (!p?.url) p = await envoyer(`projets/${slug}/telephone`, "POST", { format });
  } catch (e) {
    if (charge.isConnected) corps.innerHTML = `<ul class="verifs"><li class="erreur"><b>Échec</b>${esc(e.message)}</li></ul>`;
    return;
  }
  if (!charge.isConnected) return;
  affiche = { slug, corps };
  const dessiner = (url) => {
    $("#tel-qr", corps).innerHTML = qrSvg(url);
    $("#tel-url", corps).textContent = url;
  };
  corps.innerHTML = `
    <div class="tel-envoi">
      <div id="tel-qr" class="tel-qr"></div>
      <div class="tel-infos">
        <ol><li>Connectez le téléphone au <b>même Wi-Fi</b> que cet ordinateur.</li><li>Ouvrez l'appareil photo et visez le QR code.</li><li>Enregistrez les images, copiez la légende, puis publiez dans Instagram.</li></ol>
        <p id="tel-etat" class="tel-etat">${etatVisites(p.visites)}</p>
        <p class="doux">Lien valable jusqu'à ${heure(p.fin)}, même si vous fermez cette fenêtre.</p>
      </div>
    </div>
    ${p.adresses.length > 1 ? `<label class="champ"><span>Réseau de l'ordinateur</span><select id="tel-adresse">${p.adresses.map((a) => `<option value="${esc(a.url)}">${esc(a.nom)} · ${esc(a.ip)}</option>`).join("")}</select><small>Si la page ne s'ouvre pas sur le téléphone, essayez l'autre réseau.</small></label>` : ""}
    <p class="chemin" id="tel-url"></p>
    <details class="aide-plan"><summary>La page ne s'ouvre pas ?</summary><p>Windows peut demander la première fois d'autoriser Node.js sur le réseau : acceptez pour les réseaux privés. Un Wi-Fi « invité » ou un VPN empêche souvent les appareils de se voir.</p></details>
    <p class="aide-plan">Seules les images et la légende de ce post sont visibles, en lecture seule, par qui possède ce lien sur votre réseau. Le studio, lui, reste inaccessible.</p>
    <div class="pied-modale"><button class="btn" data-arreter-partage>Arrêter le partage</button><button class="btn principal" data-action="fermer">Fermer</button></div>`;
  dessiner(p.url);
  const sel = $("#tel-adresse", corps);
  if (sel) sel.onchange = () => dessiner(sel.value);
  corps.onclick = async (e) => {
    if (!e.target.closest("[data-arreter-partage]")) return;
    await api(`projets/${slug}/telephone`, { method: "DELETE" }).catch(() => {});
    fermerModale();
    toast("Partage arrêté : le lien ne fonctionne plus.");
  };
}
const etatVisites = (n) => (n ? "Page ouverte sur le téléphone." : "En attente du téléphone…");

export const nomPartage = (slug, nouveau) => affiche?.slug === slug && (affiche.slug = nouveau);

// Événements « partage » reçus du serveur
export function surPartage(e) {
  if (e.ouvert && e.auteur !== "humain") return toast(`${e.auteur} a préparé l'envoi de « ${e.titre} » vers le téléphone`, { libelle: "Afficher le QR code", fn: () => fenetreTelephone(e.slug, { existant: true }) }, 15000);
  const etat = affiche?.slug === e.slug ? $("#tel-etat", affiche.corps) : null;
  if (!etat) return;
  if (e.visites) etat.classList.add("ok"), (etat.textContent = etatVisites(e.visites));
  if (e.fini) etat.classList.remove("ok"), (etat.textContent = "Le partage est terminé : ce QR code ne fonctionne plus.");
}
