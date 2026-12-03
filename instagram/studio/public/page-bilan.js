// Page « Bilan mensuel » (PUB-08) : choisir un mois, écrire quelques mots, puis enregistrer le bilan en
// PDF ou en image. L'aperçu est la page même qui est exportée (bilan.html).
import { TEXTE_MAX, nomMois } from "./bilan.js";
import { $, $$, api, envoyer, esc, toast } from "./outils.js";

// studio = { ia() → présence d'une IA ou undefined, statistiques() }
export function pageBilan(studio) {
  let el = null, mois = "", b = null, saisie = null, minuterie = 0, occupe = "", vu = "";

  const champ = () => $("#bilan-mot", el);
  async function sauver() {
    clearTimeout(minuterie);
    if (!saisie) return;
    const s = saisie;
    saisie = null;
    try {
      await envoyer(`bilan/${s.mois}`, "POST", { action: "ecrire", texte: s.texte });
      if (s.mois === mois) (b.texte = s.texte.trim()), (b.auteurTexte = "humain"), etat("Enregistré"); // l'aperçu suit quand le studio annonce le changement
    } catch (e) { saisie ??= s; toast(e.message, null, 9000); }
  }
  const etat = (t) => { const x = $("#bilan-etat", el); if (x) x.textContent = t; };
  const compter = () => { const x = $("#bilan-signes", el); if (x) x.textContent = `${champ().value.length} / ${TEXTE_MAX}`; };

  // La page du bilan a une largeur fixe (A4) : elle est réduite pour tenir dans la fenêtre
  function ajuster() {
    const cadre = $("#bilan-cadre", el), boite = cadre?.parentElement, corps = cadre?.contentDocument?.body;
    if (!corps || !boite.clientWidth) return;
    const e = Math.min(1, boite.clientWidth / 794), h = Math.ceil(corps.getBoundingClientRect().height) || 600;
    cadre.style.cssText = `height:${h}px;transform:scale(${e})`;
    boite.style.height = `${Math.round(h * e)}px`;
  }
  function apercu() {
    const cadre = $("#bilan-cadre", el);
    if (!cadre) return;
    cadre.title = `Bilan de ${nomMois(mois).toLowerCase()}`;
    cadre.contentWindow.location.replace(`/bilan.html?mois=${mois}`);
    const id = setInterval(() => {
      const d = cadre.contentDocument?.body?.dataset;
      if (!cadre.isConnected) return clearInterval(id);
      if (d?.pret || d?.erreur) clearInterval(id), ajuster();
    }, 120);
    setTimeout(() => clearInterval(id), 20000);
  }

  function rendre() {
    const avis = $("#bilan-avis", el), d = b.demande;
    avis.innerHTML = b.avertissements.map((t) => `<div class="med-avis"><span>${esc(t)}</span></div>`).join("");
    const t = champ();
    if (!saisie && t.value.trim() !== b.texte) t.value = b.texte;
    compter();
    $("#bilan-ia", el).textContent = d ? "Annuler la demande" : "Demander à l'IA";
    etat(d ? "Demande envoyée à l'IA" : b.texte && b.auteurTexte !== "humain" ? "Rédigé par l'IA : relisez avant de partager" : b.texte && !saisie ? "Enregistré" : "");
    $$("[data-exporter]", el).forEach((x) => { x.disabled = !!occupe; x.textContent = occupe === x.dataset.exporter ? "Création…" : x.dataset.exporter === "pdf" ? "Enregistrer en PDF" : "Enregistrer en image"; });
  }

  async function charger() {
    const l = await api("bilan");
    if (!l.some((x) => x.mois === mois)) {
      // Au début d'un mois, c'est le mois terminé qu'on partage
      mois = new Date().getDate() <= 10 && l[1] ? l[1].mois : l[0].mois;
    }
    const voulu = mois, r = await api(`bilan/${mois}`);
    if (voulu !== mois || !el?.isConnected) return;
    b = r;
    $("#bilan-mois", el).innerHTML = l.map((x) => `<option value="${x.mois}"${x.mois === mois ? " selected" : ""}>${x.nom}${x.texte ? " ✓" : ""}</option>`).join("");
    rendre();
    const contenu = JSON.stringify({ ...b, demande: null, avertissements: null });
    if (contenu !== vu) (vu = contenu), apercu();
  }

  function construire(zone) {
    el = zone;
    vu = "";
    el.innerHTML = `<div class="page-tete"><h1>Bilan mensuel</h1><div class="bilan-outils"><button class="btn" data-statistiques>Statistiques</button><select id="bilan-mois" aria-label="Mois du bilan"></select></div></div>
      <p class="aide-plan">Une page à partager avec l'équipe ou des partenaires. Elle se construit avec les relevés déjà enregistrés : Instagram n'est pas interrogé.</p>
      <div id="bilan-avis"></div>
      <div class="bilan-vue">
        <div class="bilan-cote">
          <label class="champ"><span>Mot du mois <em id="bilan-signes"></em></span><textarea id="bilan-mot" rows="8" maxlength="${TEXTE_MAX}" placeholder="Ce qui a marché, ce qu'on retient, la suite. Affiché en haut du bilan."></textarea></label>
          <div class="bilan-ia"><small class="doux" id="bilan-etat" role="status"></small><button class="btn petit" id="bilan-ia">Demander à l'IA</button></div>
          <div class="bilan-sorties"><button class="btn principal" data-exporter="pdf">Enregistrer en PDF</button><button class="btn" data-exporter="image">Enregistrer en image</button></div>
        </div>
        <div class="bilan-page"><iframe id="bilan-cadre" scrolling="no"></iframe></div>
      </div>`;
    new ResizeObserver(ajuster).observe($(".bilan-page", el));
    champ().oninput = () => {
      saisie = { mois, texte: champ().value };
      compter();
      etat("");
      clearTimeout(minuterie);
      minuterie = setTimeout(sauver, 900);
    };
    champ().onblur = sauver;
    $("#bilan-mois", el).onchange = async (e) => { await sauver(); mois = e.target.value; charger().catch((err) => toast(err.message)); };
    el.onclick = async (e) => {
      const x = e.target.closest("button");
      if (!x) return;
      if ("statistiques" in x.dataset) return studio.statistiques();
      try {
        if (x.id === "bilan-ia") {
          await sauver();
          const annuler = !!b.demande;
          b = await envoyer(`bilan/${mois}`, "POST", { action: annuler ? "traiter" : "demander" });
          rendre();
          if (!annuler) toast(studio.ia() ? `Demande envoyée à ${studio.ia().qui}` : "Demande enregistrée : demandez à Claude de « traiter les demandes du studio ».", null, 6000);
        } else if (x.dataset.exporter) {
          await sauver();
          occupe = x.dataset.exporter;
          rendre();
          try {
            const r = await envoyer(`bilan/${mois}/exporter`, "POST", {});
            const a = document.createElement("a");
            a.href = `/exports/${r[occupe]}?v=${Date.now()}`;
            a.download = r[occupe].split("/").pop();
            a.click();
            toast(`Bilan enregistré, aussi dans ${r.dossier}`, null, 7000);
          } finally { occupe = ""; if (el?.isConnected) rendre(); }
        }
      } catch (err) { toast(err.message, null, 9000); }
    };
  }
  return { construire, charger };
}
