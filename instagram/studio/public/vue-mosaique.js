// Mosaïque de profil (CRE-09) : fenêtre de création, et état d'une mosaïque existante.
import { FONDS, FORMATS, MODELES } from "./modeles.js";
import { grilleProfil, resumeListe } from "./gestion.js";
import { PIECES, etatMosaique, geometrieMosaique, phraseAlignement, projetsMosaique } from "./mosaique.js";
import { $, $$, api, dateCourte, envoyer, esc, fermerModale, ouvrirModale, toast, vignette } from "./outils.js";

const F = FORMATS.portrait;
const L = 220; // largeur maximale d'une case, en px
const jour = (d) => dateCourte(d, { weekday: "short", day: "numeric", month: "long" });

// Une couverture telle que la grille du profil la montre : rognée en 3:4
export function caseProfil(p, l = L) {
  const f = FORMATS[p.format] ?? F;
  const h = (l * 4) / 3, larg = Math.max(l, Math.ceil((h * f.l) / f.h));
  return `<div class="case-image"><div style="width:${(larg / l) * 100}%;margin-left:${((l - larg) / 2 / l) * 100}%">${vignette({ ...p, pied: p.pied ?? "aucun" }, 0, larg)}</div></div>`;
}

const dimensions = (src) => new Promise((ok) => {
  const im = new Image();
  im.onload = () => ok({ l: im.naturalWidth, h: im.naturalHeight });
  im.onerror = () => ok(null);
  im.src = src;
});

// studio = { choisirImage(actuelle, fn), ouvrir(slug), groupe(), projets() → résumés, source }
export function vueMosaique(studio) {
  const depart = () => ({ titre: "", image: "/images/blog/hydroponie-balcon.webp", posX: 50, posY: 50, zoom: 100, voile: "", fond: "nuit", cercles: "centre", textes: [{}, {}, {}], date: "", ecart: 0, vue: "profil" });
  let e = depart(); // gardé si la fenêtre est fermée avant la fin

  async function creation() {
    const corps = ouvrirModale("Mosaïque de profil", "<div></div>").firstElementChild;
    const taille = e.image ? await dimensions(e.image) : null;
    if (!corps.isConnected) return;
    const choix = (id, options) => `<select name="${id}">${Object.entries(options).map(([k, n]) => `<option value="${k}"${k === String(e[id]) ? " selected" : ""}>${n}</option>`).join("")}</select>`;
    const champ = (id) => MODELES.mosaique.champs.find((c) => c.id === id);
    const curseur = (id, nom, min, max) => `<label class="champ"><span>${nom}<em>${e[id]}</em></span><input type="range" name="${id}" min="${min}" max="${max}" value="${e[id]}"></label>`;
    corps.innerHTML = `<form class="mos">
      <div class="mos-vue">
        <div class="vues"><button type="button" class="puce" data-mos-vue="profil">Sur le profil</button><button type="button" class="puce" data-mos-vue="post">Posts ouverts</button></div>
        <div id="mos-apercu"></div>
        <p class="aide-onglet" id="mos-aide"></p>
        <div id="mos-infos"></div>
      </div>
      <div class="mos-reglages">
        <label class="champ"><span>Titre</span><input name="titre" maxlength="80" required placeholder="Ex. La serre au petit matin" value="${esc(e.titre)}"><small>Pour retrouver les trois projets. Il n'est pas écrit sur l'image.</small></label>
        <div class="champ"><span>Grand visuel</span><div class="choix-image"><span class="mini-photo" style="background-image:url('${encodeURI(e.image)}')"></span><div><button type="button" class="btn" data-mos-image>Choisir une image</button>${e.image ? `<button type="button" class="btn lien" data-mos-sans>Sans photo : fond et cercles</button>` : ""}</div></div></div>
        ${e.image
          ? `${curseur("posX", "Cadrage horizontal", 0, 100)}${curseur("posY", "Cadrage vertical", 0, 100)}${curseur("zoom", "Zoom", 100, 200)}<label class="champ"><span>Voile</span>${choix("voile", { "": "Automatique (selon les textes)", ...champ("voile").options })}</label>`
          : `<div class="date-deux"><label class="champ"><span>Fond</span>${choix("fond", FONDS)}</label><label class="champ"><span>Cercles</span>${choix("cercles", champ("cercles").options)}</label></div>`}
        <fieldset class="mos-textes"><legend>Textes <em>facultatifs, un par publication</em></legend>${[0, 1, 2].map((i) => `<label class="champ"><span>${PIECES[i + 1]}</span><textarea name="t${i}" rows="2" maxlength="120" placeholder="Titre">${esc(e.textes[i].titre ?? "")}</textarea></label>`).join("")}</fieldset>
        <div class="date-deux"><label class="champ"><span>Première publication</span><input type="date" name="date" value="${esc(e.date)}"></label>
          <label class="champ"><span>Rythme</span>${choix("ecart", { 0: "Les trois le même jour", 1: "Une par jour", 2: "Un jour sur deux" })}</label></div>
        <div class="actions-modale"><button type="button" class="btn" data-action="fermer">Annuler</button><button class="btn principal">Créer les trois projets</button></div>
      </div></form>`;
    const f = $("form", corps);

    const maj = () => {
      const ps = projetsMosaique({ ...e, titre: e.titre || "Mosaïque" }, "apercu").reverse(); // de gauche à droite
      const profil = e.vue === "profil";
      $$("[data-mos-vue]", corps).forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.mosVue === e.vue)));
      const autres = profil ? grilleProfil(studio.projets()).cases.slice(0, 3) : [];
      $("#mos-apercu", corps).innerHTML = `<div class="${profil ? "mos-grille" : "mos-posts"}">${ps.map((p) => `<div class="mos-piece">${profil ? caseProfil(p) : vignette(p, 0, L)}</div>`).join("")}${autres.map((c) => `<div class="mos-autre" title="${esc(c.titre)}">${caseProfil({ format: c.format, decor: c.decor, diapos: [c.apercu] })}</div>`).join("")}</div>`;
      $("#mos-aide", corps).textContent = profil ? `${e.image ? "Glissez la photo pour la cadrer. " : ""}En dessous : les couvertures qui suivront sur votre profil.` : "Ouvert seul, chaque post montre aussi un bord de ses voisins. Rien n'est coupé au raccord.";
      // Ce que donnerait la mosaïque avec les posts déjà datés
      const notes = [];
      if (e.date) {
        const futurs = ps.map((p, i) => ({ ...resumeListe({ ...p, statut: "brouillon" }, `9999999-${3 - i}`) }));
        const liste = [...studio.projets(), ...futurs];
        const etat = etatMosaique("apercu", liste, grilleProfil(liste).cases);
        notes.push(`Ordre de publication : droite ${jour(futurs[2].date)}, centre ${e.ecart ? jour(futurs[1].date) : "juste après"}, gauche ${e.ecart ? jour(futurs[0].date) : "pour finir"}.`, ...etat.problemes, phraseAlignement(etat));
      } else notes.push("À publier dans cet ordre : droite, centre, gauche. Sans autre post entre les trois.");
      if (taille) {
        const x = Math.max(geometrieMosaique(F, 1).largeur / taille.l, F.h / taille.h) * (e.zoom / 100);
        if (x > 1.25) notes.push(`Photo en basse résolution (${taille.l} × ${taille.h} px) : agrandie ${x.toFixed(1).replace(".", ",")} fois, elle sera floue. Une mosaïque demande environ 3100 × 1350 px.`);
      }
      $("#mos-infos", corps).innerHTML = `<ul class="mos-notes">${notes.filter(Boolean).map((n) => `<li>${esc(n)}</li>`).join("")}</ul>`;
    };
    maj();

    f.oninput = (ev) => {
      const t = ev.target;
      if (/^t\d$/.test(t.name)) e.textes[Number(t.name[1])].titre = t.value;
      else if (t.name) e[t.name] = t.type === "range" || t.name === "ecart" ? Number(t.value) : t.value;
      if (t.type === "range") $("em", t.closest("label")).textContent = t.value;
      if (t.name !== "titre") maj();
    };
    f.onclick = (ev) => {
      const v = ev.target.closest("[data-mos-vue]");
      if (v) return (e.vue = v.dataset.mosVue), maj();
      if (ev.target.closest("[data-mos-sans]")) return (e.image = ""), creation();
      if (ev.target.closest("[data-mos-image]")) {
        // La médiathèque prend la place de cette fenêtre : on y revient, image choisie ou non
        studio.choisirImage(e.image, (url) => Object.assign(e, { image: url, posX: 50, posY: 50, zoom: 100 }));
        $("#modale").addEventListener("close", () => setTimeout(creation), { once: true });
      }
    };
    // Glisser la photo pour la cadrer (même calcul que dans l'éditeur : marge = ce qui dépasse du visuel)
    const zone = $("#mos-apercu", corps);
    zone.onpointerdown = (ev) => {
      const photo = $(".mos-piece .hg-photo", zone);
      if (!taille || !photo || ev.button || !ev.target.closest(".mos-piece")) return;
      ev.preventDefault();
      const W = photo.offsetWidth, H = photo.offsetHeight, z = e.zoom / 100;
      const echelle = $(".mos-piece .hg", zone).getBoundingClientRect().width / F.l;
      const k = Math.max(W / taille.l, H / taille.h);
      const marge = { x: (z - 1) * W + z * (taille.l * k - W), y: (z - 1) * H + z * (taille.h * k - H) };
      const d = { x: ev.clientX, y: ev.clientY, px: e.posX, py: e.posY };
      const borne = (v) => Math.round(Math.max(0, Math.min(100, v)));
      zone.setPointerCapture(ev.pointerId);
      zone.onpointermove = (m) => {
        if (marge.x > 0.5) e.posX = borne(d.px - ((m.clientX - d.x) / echelle / marge.x) * 100);
        if (marge.y > 0.5) e.posY = borne(d.py - ((m.clientY - d.y) / echelle / marge.y) * 100);
        for (const c of ["posX", "posY"]) (f[c].value = e[c]), ($("em", f[c].closest("label")).textContent = e[c]);
        for (const el of $$(".mos-piece .hg-photo", zone)) (el.style.backgroundPosition = `${e.posX}% ${e.posY}%`), el.style.transform && (el.style.transformOrigin = `${e.posX}% ${e.posY}%`);
      };
      zone.onpointerup = zone.onpointercancel = () => (zone.onpointermove = zone.onpointerup = zone.onpointercancel = null);
    };
    f.onsubmit = async (ev) => {
      ev.preventDefault();
      const b = $(".principal", f);
      b.disabled = true;
      b.textContent = "Création…";
      try {
        const { vue, ...m } = e;
        const r = await envoyer("mosaiques", "POST", { ...m, groupe: studio.groupe(), source: studio.source });
        e = depart();
        await etat(r.id, "Mosaïque créée");
      } catch (err) {
        toast(err.message, null, 6000);
        b.disabled = false;
        b.textContent = "Créer les trois projets";
      }
    };
  }

  // Les trois morceaux, leur ordre de publication et ce qui empêche le raccord
  async function etat(id, titre = "Mosaïque de profil", slug = null) {
    const corps = ouvrirModale(titre, "<div></div>", { large: false }).firstElementChild;
    let m;
    try {
      m = await api(`mosaiques/${encodeURIComponent(id)}`);
      m.projets = await Promise.all(m.pieces.map((p) => api(`projets/${p.slug}`)));
    } catch (err) {
      return (corps.innerHTML = `<p class="vide">${esc(err.message)}</p>`);
    }
    // Un post publié ne change plus : c'est sur lui que les autres s'accordent
    const publie = m.pieces.find((p) => p.statut === "publie")?.slug;
    const modele = publie ?? slug;
    const rang = { 3: "1re à publier", 2: "2e à publier", 1: "3e à publier" };
    corps.innerHTML = `<div class="mos-etat">
      <div class="mos-grille">${m.projets.map((p, i) => `<button class="mos-piece" data-ouvrir-projet="${esc(p.slug)}" title="Ouvrir « ${esc(p.titre)} »">${caseProfil({ ...p, diapos: p.diapos.slice(0, 1) }, 180)}<span><b>${m.pieces[i].nom || "Hors mosaïque"}</b><small>${m.pieces[i].statut === "publie" ? "Publié" : rang[m.pieces[i].partie] ?? ""}${m.pieces[i].date ? ` · ${dateCourte(m.pieces[i].date, { day: "numeric", month: "short" })}` : ""}</small></span></button>`).join("")}</div>
      <ul class="mos-notes">${[...m.problemes, m.alignement, m.problemes.length ? "" : "Rien d'autre ne doit sortir entre les trois."].filter(Boolean).map((n) => `<li>${esc(n)}</li>`).join("")}</ul>
      <p class="aide-onglet">Changer la photo, le cadrage ou le fond d'un morceau change aussi les autres, sauf ceux déjà publiés. Les textes, la légende et la date restent propres à chaque post.</p>
      ${!m.raccord && modele && m.pieces.some((p) => p.statut !== "publie") ? `<button class="btn" data-mos-accorder>${publie ? "Reprendre le visuel du post publié" : "Accorder les autres sur ce post"}</button>` : ""}</div>`;
    const b = $("[data-mos-accorder]", corps);
    if (b) b.onclick = () => envoyer("mosaiques/accorder", "POST", { projet: modele }).then((r) => (r.attention && toast(r.attention, null, 7000), etat(id, titre, slug)), (err) => toast(err.message));
  }

  return { creation, etat };
}
