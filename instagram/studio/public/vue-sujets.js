// Vue « Sujets » de la page Projets (GES-11) : part de chaque thème, sujets délaissés ou répétés.
import { PERIODES_SUJETS, equilibreSujets } from "./sujets.js";
import { $, $$, api, dateCourte, ecrireLocal, envoyer, esc, lireLocal, ouvrirModale, toast } from "./outils.js";

const jour = (d) => dateCourte(d, { day: "numeric", month: "long" });
const nb = (n, mot) => `${n} ${mot}${n > 1 ? "s" : ""}`;
const ETATS = { jamais: "Jamais abordé", delaisse: "Délaissé", repete: "Très présent" };
const ETATS_POST = { publie: "Publié", prevu: "Prévu", reserve: "Non planifié" };

// donnees() : { projets, themes, idees } ; redessiner() affiche de nouveau la vue
export function vueSujets({ donnees, redessiner }) {
  let periode = lireLocal("sujets-periode", "90");
  if (!PERIODES_SUJETS[periode]) periode = "90";
  const ouverts = new Set(); // thèmes dépliés

  function signaux(b) {
    if (!b.assez) return [`Il faut au moins 5 publications datées pour juger de l'équilibre. Il y en a ${b.total} sur cette période.`];
    const l = [];
    for (const s of b.suites) l.push(`${s.n} publications d'affilée sur « ${s.nom} », du ${jour(s.du)} au ${jour(s.au)}. Glissez un autre sujet entre elles.`);
    for (const t of b.themes) {
      const reserve = [t.brouillons && nb(t.brouillons, "brouillon"), t.idees && nb(t.idees, "idée")].filter(Boolean).join(" et ");
      const suite = reserve ? ` Vous avez déjà ${reserve} sur ce sujet.` : "";
      if (t.etat === "jamais") l.push(`« ${t.nom} » n'a encore jamais été abordé.${suite}`);
      if (t.etat === "delaisse") l.push(`Rien sur « ${t.nom} » depuis le ${jour(t.dernier)}, et rien de prévu.${suite}`);
      if (t.etat === "repete") l.push(`« ${t.nom} » occupe ${t.part} % des publications.`);
    }
    return l.length ? l : ["Les sujets sont équilibrés : aucun n'est délaissé ni répété."];
  }

  function ligne(t, b, max) {
    const { themes } = donnees();
    const choix = (p) => `<select data-classer="${esc(p.slug)}" aria-label="Thème de ${esc(p.titre)}"><option value="">Automatique${p.choisi ? "" : ` (${esc(t.nom)})`}</option>${themes.map((x) => `<option value="${esc(x.id)}"${p.choisi && x.id === t.id ? " selected" : ""}>${esc(x.nom)}</option>`).join("")}</select>`;
    const barre = (n, cls, nom) => (n ? `<i class="${cls}" style="width:${(n / max) * 100}%" title="${nb(n, "publication")} ${nom}${n > 1 ? "s" : ""}"></i>` : "");
    const infos = [t.dernier && `dernier le ${jour(t.dernier)}`, t.prochain && `prochain le ${jour(t.prochain)}`, t.brouillons && `${nb(t.brouillons, "brouillon")} non planifié${t.brouillons > 1 ? "s" : ""}`, t.idees && `${nb(t.idees, "idée")} notée${t.idees > 1 ? "s" : ""}`].filter(Boolean);
    return `<details class="sujet" data-sujet="${esc(t.id)}"${ouverts.has(t.id) ? " open" : ""}><summary>
        <span class="sujet-nom"><b>${esc(t.nom)}</b>${ETATS[t.etat] ? `<span class="sujet-etat etat-${t.etat}">${ETATS[t.etat]}</span>` : ""}</span>
        <span class="sujet-barre">${barre(t.publies, "publies", "publiée")}${barre(t.prevus, "prevus", "prévue")}</span>
        <span class="sujet-part"><b>${t.part} %</b> <small>${t.n} sur ${b.total}</small></span>
        <small class="sujet-infos">${infos.join(" · ") || "Aucun post"}</small></summary>
      ${t.posts.length ? `<ul>${t.posts.map((p) => `<li><button class="btn lien" data-ouvrir="${esc(p.slug)}">${esc(p.titre)}</button><small>${ETATS_POST[p.etat]}${p.jour ? ` · ${jour(p.jour)}` : ""}</small>${choix(p)}</li>`).join("")}</ul>` : `<p class="aide-plan">Aucun post sur ce sujet.</p>`}</details>`;
  }

  function html() {
    const { projets, themes, idees } = donnees();
    const b = equilibreSujets(projets, { themes, idees, jours: periode });
    const lignes = b.sansTheme.posts.length ? [...b.themes, b.sansTheme] : b.themes;
    const max = Math.max(1, ...lignes.map((t) => t.n));
    return `<div class="cal-tete"><label class="rythme sujets-periode">Période <select id="sujets-periode">${Object.entries(PERIODES_SUJETS).map(([k, n]) => `<option value="${k}"${k === String(periode) ? " selected" : ""}>${n} et à venir</option>`).join("")}</select></label>
        <div class="cal-modes"><span class="sujets-legende"><i class="publies"></i>Publié<i class="prevus"></i>Prévu</span><button class="btn" data-themes>Modifier les thèmes</button></div></div>
      <ul class="sujets-signaux">${signaux(b).map((x) => `<li>${esc(x)}</li>`).join("")}</ul>
      <div class="sujets">${lignes.map((t) => ligne(t, b, max)).join("")}</div>
      <p class="aide-plan">Le thème d'un post est déduit de ses mots. S'il est faux, dépliez le thème et choisissez le bon. Les déclinaisons (story, carré) comptent avec leur post d'origine.</p>`;
  }

  async function fenetreThemes() {
    const corps = ouvrirModale("Thèmes des publications", "<div></div>", { large: false }).firstElementChild; // écouteurs sur le contenu : la fenêtre resservira
    const afficher = () => {
      const { themes } = donnees();
      corps.innerHTML = `<p class="aide-plan">Les mots servent à reconnaître le thème d'un post. Séparez-les par des virgules ; les accents et les pluriels n'ont pas d'importance.</p>
        <ul class="themes">${themes.map((t) => `<li data-theme="${esc(t.id)}"><div><input name="nom" maxlength="40" value="${esc(t.nom)}" aria-label="Nom du thème"><button class="btn lien" data-supprimer-theme aria-label="Supprimer ${esc(t.nom)}" title="Supprimer ce thème">✕</button></div><textarea name="mots" rows="3" aria-label="Mots de ${esc(t.nom)}">${esc(t.mots.join(", "))}</textarea></li>`).join("")}</ul>
        <form class="noter-idee theme-nouveau"><input name="nom" maxlength="40" placeholder="Nouveau thème, puis Entrée" aria-label="Nouveau thème"></form>`;
      $("form", corps).onsubmit = async (e) => {
        e.preventDefault();
        const nom = e.target.nom.value.trim();
        if (nom) await agir(() => envoyer("collections/themes", "POST", { nom, mots: [nom] })), $$(".themes textarea", corps).at(-1)?.focus();
      };
    };
    const agir = async (fn, retracer = true) => {
      try {
        await fn();
        donnees().themes.splice(0, Infinity, ...(await api("collections/themes")));
        if (retracer) afficher();
        redessiner();
      } catch (err) {
        toast(err.message);
      }
    };
    corps.onchange = (e) => {
      const li = e.target.closest("[data-theme]");
      if (li) agir(() => envoyer(`collections/themes/${encodeURIComponent(li.dataset.theme)}`, "PUT", { [e.target.name]: e.target.value }), false);
    };
    corps.onclick = (e) => {
      if (!e.target.closest("[data-supprimer-theme]")) return;
      const t = donnees().themes.find((x) => x.id === e.target.closest("[data-theme]").dataset.theme);
      if (donnees().themes.length < 2) return toast("Gardez au moins un thème.");
      if (confirm(`Supprimer le thème « ${t.nom} » ? Ses posts seront classés dans les autres thèmes selon leurs mots.`)) agir(() => api(`collections/themes/${encodeURIComponent(t.id)}`, { method: "DELETE" }));
    };
    afficher();
  }

  // Écouteurs, à poser une fois sur l'accueil
  function brancher(el) {
    el.addEventListener("click", (e) => e.target.closest("[data-themes]") && fenetreThemes());
    el.addEventListener("toggle", (e) => e.target.matches?.("[data-sujet]") && ouverts[e.target.open ? "add" : "delete"](e.target.dataset.sujet), true);
    el.addEventListener("change", async (e) => {
      if (e.target.id === "sujets-periode") {
        periode = e.target.value;
        ecrireLocal("sujets-periode", periode);
        redessiner();
        $("#sujets-periode")?.focus();
      }
      const slug = e.target.dataset.classer;
      if (!slug) return;
      const p = donnees().projets.find((x) => x.slug === slug);
      const avant = p.theme, valeur = e.target.value;
      const nom = donnees().themes.find((t) => t.id === valeur)?.nom;
      p.theme = valeur;
      redessiner();
      try {
        await envoyer(`projets/${slug}/operations`, "POST", { ops: [{ op: "projet", champ: "theme", valeur }], message: nom ? `Thème : ${nom}.` : "Thème déduit du post." });
        toast(nom ? `« ${p.titre} » classé dans « ${nom} »` : `Le thème de « ${p.titre} » est déduit de ses mots`);
      } catch (err) {
        p.theme = avant;
        redessiner();
        toast(err.message);
      }
    });
  }
  return { html, brancher };
}
