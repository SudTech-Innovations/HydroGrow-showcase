// Annotateur de photo (CRE-06) dans l'éditeur : bloc « Repères » de l'onglet Diapo, pose d'un clic
// sur l'aperçu, déplacement à la souris. Tout passe par studio.modifier (annulation, IA en direct).
//
// studio = { diapo(), modifier(fn, options), edition() (texte en cours de saisie), tailleImage(src) }
import { MODELES, nouvelId, valeursParDefaut } from "./modeles.js";
import { LEGENDES, REPERES_MAX, nettoyerReperes, numeros, versCadre, versImage } from "./reperes.js";
import { $, $$, esc, toast } from "./outils.js";

export function annotateur(studio) {
  const zone = $("#apercu");
  const panneau = $("#onglet-diapo");
  let pose = null; // { type, diapo } : le prochain clic sur la photo y pose un repère
  let prise = null; // repère en cours de déplacement
  let avalerClic = false;

  const annotable = (d) => !!d && MODELES[d.modele]?.champs.some((c) => c.id === "reperes") && !(d.modele === "fetes" && d.champs.visuel !== "photo");
  const valeurs = (d) => ({ ...valeursParDefaut(d.modele), ...d.champs });
  const liste = (d) => nettoyerReperes(valeurs(d).reperes);
  const enPose = () => (pose && pose.diapo === studio.diapo()?.id ? pose : null);
  const ecrire = (d, fn, options) => studio.modifier(() => (d.champs.reperes = nettoyerReperes(fn(liste(d)))), options);
  const changer = (d, id, v, options) => ecrire(d, (l) => l.map((r) => (r.id === id ? { ...r, ...v } : r)), options);

  function finirPose() {
    if (!pose) return;
    pose = null;
    zone.classList.remove("pose-repere");
    $$("[data-rep-poser]", panneau).forEach((b) => b.setAttribute("aria-pressed", "false"));
    $("#aide-apercu").textContent = "";
  }

  // ---------- Bloc « Repères » ----------

  function html(d) {
    if (!annotable(d)) return "";
    const v = valeurs(d);
    const l = liste(d);
    const n = numeros(l);
    const p = enPose();
    const bouton = (type, nom) => `<button class="btn" data-rep-poser="${type}" aria-pressed="${p?.type === type}" ${!v.image || l.length >= REPERES_MAX ? "disabled" : ""}>+ ${nom}</button>`;
    const curseur = (r, id, nom, min, max, pas, unite) => `<label class="champ"><span>${nom}<em>${String(r[id]).replace(".", ",")}${unite}</em></span><input type="range" id="rep-${id}-${r.id}" data-rep-champ="${id}" data-unite="${unite}" min="${min}" max="${max}" step="${pas}" value="${r[id]}"></label>`;
    return `<div class="champ reperes"><span>Repères sur la photo <em>${l.length ? `${l.length} / ${REPERES_MAX}` : ""}</em></span>
      <div class="ligne-actions">${bouton("pastille", "Pastille")}${bouton("loupe", "Loupe")}</div>
      ${l.length
        ? `<ul>${l
            .map(
              (r, i) => `<li data-rep="${r.id}"><div class="rep-tete"><b title="${r.type === "loupe" ? "Loupe" : "Pastille"}">${n[i] ?? "⌕"}</b><input id="rep-texte-${r.id}" data-rep-champ="texte" maxlength="120" value="${esc(r.texte)}" placeholder="${r.type === "loupe" ? "Légende (facultative)" : "Ce que montre ce numéro"}" aria-label="Légende du repère ${n[i] ?? "loupe"}"><button class="btn icone" data-rep-monter ${i ? "" : "disabled"} title="Monter (change le numéro)">↑</button><button class="btn icone" data-rep-retirer title="Retirer ce repère">✕</button></div>${
                r.type === "loupe" ? `<div class="rep-reglages">${curseur(r, "grossissement", "Grossissement", 1.5, 6, 0.5, " ×")}${curseur(r, "taille", "Taille", 15, 70, 1, " %")}</div>` : ""
              }${r.type === "pastille" && v.reperesLegendes === "etiquettes" ? `<div class="rep-reglages"><label class="champ"><span>Côté de l'étiquette</span><select data-rep-champ="cote">${[["", "Automatique"], ["gauche", "À gauche"], ["droite", "À droite"]].map(([k, t]) => `<option value="${k}" ${k === r.cote ? "selected" : ""}>${t}</option>`).join("")}</select></label></div>` : ""}</li>`,
            )
            .join("")}</ul>
        <label class="champ"><span>Légendes</span><select data-champ="reperesLegendes">${Object.entries(LEGENDES).map(([k, t]) => `<option value="${k}" ${k === v.reperesLegendes ? "selected" : ""}>${t}</option>`).join("")}</select></label>`
        : ""}
      <small>${l.length ? "Glissez un repère sur l'aperçu pour le déplacer ; pour une loupe, le petit cercle vise le détail et le grand se place où vous voulez." : "Pastille : un numéro et sa légende. Loupe : un détail agrandi dans un cercle. Cliquez un bouton, puis le détail sur l'aperçu."}</small></div>`;
  }

  panneau.addEventListener("input", (e) => {
    const champ = e.target.dataset.repChamp;
    const id = e.target.closest("[data-rep]")?.dataset.rep;
    if (!champ || !id) return;
    const nombre = e.target.type === "range";
    if (nombre) e.target.previousElementSibling.querySelector("em").textContent = e.target.value.replace(".", ",") + e.target.dataset.unite;
    changer(studio.diapo(), id, { [champ]: nombre ? Number(e.target.value) : e.target.value });
    // Une loupe gagne ou perd son numéro avec sa légende : on renumérote sans toucher au champ en cours
    const l = liste(studio.diapo()), n = numeros(l);
    l.forEach((r, i) => { const b = $(`[data-rep="${r.id}"] .rep-tete b`, panneau); if (b) b.textContent = n[i] ?? "⌕"; });
  });
  panneau.addEventListener("change", (e) => {
    // Le côté des étiquettes n'a de sens qu'avec des étiquettes : le bloc change avec ce réglage
    if (e.target.dataset.champ === "reperesLegendes") studio.modifier(() => {}, { inspecteur: true });
  });
  panneau.addEventListener("click", (e) => {
    const d = studio.diapo();
    const type = e.target.closest("[data-rep-poser]")?.dataset.repPoser;
    if (type) {
      const deja = enPose()?.type === type;
      finirPose();
      if (deja) return;
      pose = { type, diapo: d.id };
      zone.classList.add("pose-repere");
      e.target.closest("button").setAttribute("aria-pressed", "true");
      aide();
      return;
    }
    const id = e.target.closest("[data-rep]")?.dataset.rep;
    if (!id) return;
    if (e.target.closest("[data-rep-retirer]")) return ecrire(d, (l) => l.filter((r) => r.id !== id), { inspecteur: true });
    if (e.target.closest("[data-rep-monter]"))
      ecrire(d, (l) => {
        const i = l.findIndex((r) => r.id === id);
        if (i > 0) [l[i - 1], l[i]] = [l[i], l[i - 1]];
        return l;
      }, { inspecteur: true });
  });

  // ---------- Sur l'aperçu ----------

  // Cadre visible de la photo (le parent : la photo elle-même est agrandie par le zoom)
  const cadre = () => $(".hg .hg-photo", zone)?.parentElement.getBoundingClientRect();
  const dans = (b, x, y, marge = 0) => b && x >= b.left - marge && x <= b.right + marge && y >= b.top - marge && y <= b.bottom + marge;
  function repereSous(x, y) {
    const els = $$(".hg-calque [data-prise]", zone).reverse();
    const el = els.find((el) => dans((el.classList.contains("hg-repere") ? el.firstElementChild : el).getBoundingClientRect(), x, y, 4));
    return el && { id: el.closest("[data-repere]").dataset.repere, prise: el.dataset.prise };
  }
  const borner = (v) => Math.round(Math.max(0, Math.min(100, v)) * 10) / 10;

  async function poser(type, x, y, b) {
    const d = studio.diapo();
    finirPose();
    const t = await studio.tailleImage(encodeURI(valeurs(d).image));
    if (studio.diapo() !== d) return;
    if (!t?.l) return toast("La photo n'a pas pu être lue.");
    const ratio = Math.round((t.l / t.h) * 1000) / 1000;
    const v = { ...valeurs(d), photoRatio: ratio };
    const p = versImage(x - b.left, y - b.top, v, b.width, b.height);
    const fx = ((x - b.left) / b.width) * 100, fy = ((y - b.top) / b.height) * 100;
    // Le cercle agrandi part du côté opposé au détail, en haut quand les textes sont en bas
    const r = { id: nouvelId(), type, ...p, texte: "", ...(type === "loupe" ? { bx: fx > 50 ? 27 : 73, by: fy > 50 || /couverture/.test(d.modele) ? 27 : 70 } : {}) };
    studio.modifier(() => {
      d.champs.photoRatio = ratio;
      d.champs.reperes = nettoyerReperes([...liste(d), r]);
    }, { inspecteur: true });
    $(`#rep-texte-${r.id}`)?.focus();
  }

  // En phase de capture : un repère passe avant le recadrage de la photo et l'édition d'un texte
  zone.addEventListener("pointerdown", (e) => {
    if (e.button !== 0 || studio.edition()) return;
    const d = studio.diapo();
    avalerClic = false;
    if (!annotable(d)) return;
    const b = cadre();
    const p = enPose();
    if (p) {
      e.preventDefault();
      e.stopImmediatePropagation();
      avalerClic = true;
      if (!dans(b, e.clientX, e.clientY)) return toast("Cliquez sur la photo, à l'endroit du détail.");
      return poser(p.type, e.clientX, e.clientY, b);
    }
    if (e.target.closest("[data-edit]")) return;
    const r = repereSous(e.clientX, e.clientY);
    if (!r) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    avalerClic = true;
    const actuel = liste(d).find((x) => x.id === r.id);
    const depart = r.prise === "bulle" ? { x: actuel.bx, y: actuel.by } : versCadre(actuel.x, actuel.y, valeurs(d), b.width, b.height);
    prise = { ...r, d, b, x0: e.clientX, y0: e.clientY, depart, v: null };
    zone.setPointerCapture(e.pointerId);
    zone.classList.add("sur-repere");
  }, true);
  zone.addEventListener("pointermove", (e) => {
    if (!prise) {
      const sur = !studio.edition() && annotable(studio.diapo()) && !e.target.closest("[data-edit]") && !!repereSous(e.clientX, e.clientY);
      zone.classList.toggle("sur-repere", sur);
      return;
    }
    e.stopImmediatePropagation();
    const { b, depart, d } = prise;
    if (!prise.v && Math.hypot(e.clientX - prise.x0, e.clientY - prise.y0) < 3) return;
    const x = borner(depart.x + ((e.clientX - prise.x0) / b.width) * 100), y = borner(depart.y + ((e.clientY - prise.y0) / b.height) * 100);
    const p = prise.prise === "bulle" ? { bx: x, by: y } : versImage((x / 100) * b.width, (y / 100) * b.height, valeurs(d), b.width, b.height);
    prise.v = p;
    const el = $(`.hg-calque [data-repere="${prise.id}"]`, zone);
    for (const [k, v] of Object.entries(p)) el?.style.setProperty(`--${k}`, v / 100);
  }, true);
  const lacher = (e) => {
    if (!prise) return;
    e.stopImmediatePropagation();
    const { d, id, v } = prise;
    prise = null;
    zone.classList.remove("sur-repere");
    if (v) changer(d, id, v, { inspecteur: true });
    else $(`#rep-texte-${id}`)?.focus(); // simple clic : sa légende
  };
  zone.addEventListener("pointerup", lacher, true);
  zone.addEventListener("pointercancel", lacher, true);
  zone.addEventListener("click", (e) => {
    if (!avalerClic) return;
    avalerClic = false;
    e.stopImmediatePropagation();
  }, true);
  document.addEventListener("keydown", (e) => e.key === "Escape" && pose && (e.preventDefault(), finirPose()));

  function aide() {
    if (pose && !enPose()) finirPose();
    if (pose) $("#aide-apercu").textContent = `Cliquez le détail à ${pose.type === "loupe" ? "agrandir" : "numéroter"} sur la photo. Échap pour annuler.`;
    return !!pose;
  }
  return { html, aide, enDeplacement: () => !!prise };
}
