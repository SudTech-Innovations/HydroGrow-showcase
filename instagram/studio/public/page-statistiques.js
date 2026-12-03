// Page « Statistiques » du studio (PUB-06) : connecter le compte Instagram, puis lire ce que
// donnent le compte et chaque publication. Les appels à Instagram sont faits par statistiques.mjs.
import { $, api, dateCourte, envoyer, esc, toast } from "./outils.js";
import { COLONNES, comparer, nombre, pourcent, trierPublications, valeur } from "./stats.js";

const TYPES = { image: "Image", carrousel: "Carrousel", video: "Vidéo", reel: "Reel" };
const quand = (iso) => new Date(iso).toLocaleString("fr-FR", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });
const signe = (n) => (n > 0 ? `+${nombre(n)}` : nombre(n));

// Évolution par rapport à la période d'avant
function evolution(actuel, avant) {
  if (actuel == null || !avant) return "";
  const p = Math.round(((actuel - avant) / avant) * 100);
  return `<small class="${p < 0 ? "stats-baisse" : "stats-hausse"}">${p > 0 ? "+" : ""}${p} % sur les 28 jours d'avant</small>`;
}

// Courbe des abonnés, un point par jour relevé
function courbe(historique) {
  const l = historique.filter((x) => x.abonnes != null).slice(-90);
  if (l.length < 2) return `<p class="doux">La courbe des abonnés apparaîtra après un deuxième jour de relevé : Instagram ne donne que le nombre du moment.</p>`;
  const jours = l.map((x) => Date.parse(x.jour)), n = l.map((x) => x.abonnes);
  const bas = Math.min(...n), haut = Math.max(...n), L = 600, H = 120;
  const x = (t) => ((t - jours[0]) / (jours.at(-1) - jours[0])) * L;
  const y = (v) => (haut === bas ? H / 2 : H - ((v - bas) / (haut - bas)) * H);
  const points = l.map((p, i) => `${x(jours[i]).toFixed(1)},${y(p.abonnes).toFixed(1)}`).join(" ");
  return `<figure class="stats-courbe"><figcaption>Abonnés, du ${dateCourte(l[0].jour, { day: "numeric", month: "long" })} au ${dateCourte(l.at(-1).jour, { day: "numeric", month: "long" })} : de ${nombre(n[0])} à ${nombre(n.at(-1))}</figcaption>
    <svg viewBox="-4 -6 ${L + 8} ${H + 12}" preserveAspectRatio="none" role="img" aria-label="Évolution du nombre d'abonnés"><polyline points="${points}" fill="none" stroke="var(--vert)" stroke-width="2.500" stroke-linejoin="round" vector-effect="non-scaling-stroke"/></svg></figure>`;
}

export function pageStatistiques({ ouvrir }) {
  let el = null, etat = null, tri = "date", occupe = false;

  function htmlConnexion() {
    return `<section class="stats-connexion"><h2>Connecter votre compte Instagram</h2>
      <p class="doux">Le studio lit vos chiffres. Il ne publie rien et ne modifie rien sur Instagram.</p>
      <ol>
        <li>Dans l'application Instagram, passez le compte en <b>professionnel</b> (entreprise ou créateur).</li>
        <li>Sur <a href="https://developers.facebook.com/apps/" target="_blank" rel="noreferrer">developers.facebook.com</a>, créez une application de type <b>Business</b> et ajoutez-lui Instagram.</li>
        <li>Ouvrez « API setup with Instagram business login », ajoutez votre compte avec les autorisations <code>instagram_business_basic</code> et <code>instagram_business_manage_insights</code>.</li>
        <li>Cliquez sur <b>Generate token</b> à côté du compte, copiez le jeton et collez-le ici.</li>
      </ol>
      <form class="stats-jeton" id="stats-connecter"><input type="password" id="stats-jeton" autocomplete="off" spellcheck="false" placeholder="Jeton d'accès" aria-label="Jeton d'accès Instagram"><button class="btn principal">Connecter</button></form>
      <p class="doux">Le jeton reste sur cet ordinateur, dans <code>instagram/prive</code> : ni dans git, ni dans les sauvegardes. C'est une clé d'accès à votre compte : ne la collez nulle part ailleurs, pas même dans une conversation avec une IA.</p></section>`;
  }

  function htmlEntete() {
    if (!etat.connecte) return "";
    const attention = etat.jetonRefuse
      ? `<div class="med-avis"><span>${esc(etat.erreur)}</span><button class="btn petit" data-deconnecter="sans-question">Reconnecter</button></div>`
      : [etat.erreur ? `<div class="med-avis"><span>${esc(etat.erreur)}</span></div>` : "",
          !etat.expirationEstimee && etat.joursRestants < 10 ? `<div class="med-avis"><span>Le jeton expire dans ${etat.joursRestants} jour${etat.joursRestants > 1 ? "s" : ""} et n'a pas pu être prolongé.</span></div>` : ""].join("");
    return `<div class="sauv-creer"><p><b>@${esc(etat.compte.nom)}</b><br><span class="doux">${etat.enCours ? "Relevé en cours…" : etat.dernier ? `Relevé le ${quand(etat.dernier)}` : "Pas encore relevé"}</span></p>
      <div><button class="btn principal" data-actualiser${etat.enCours || occupe || etat.jetonRefuse ? " disabled" : ""}>Actualiser</button><button class="btn" data-deconnecter>Déconnecter</button></div></div>${attention}`;
  }

  function htmlCompte() {
    const d = etat.historique.at(-1);
    if (!d) return "";
    const j7 = d.periodes?.j7 ?? {}, j28 = d.periodes?.j28 ?? {}, avant = d.periodes?.avant28 ?? {};
    const gain = comparer(etat.historique);
    const carte = (titre, v, note = "", aide = "") => `<div class="stats-carte" title="${esc(aide)}"><span>${titre}</span><b>${nombre(v)}</b>${note}</div>`;
    const periode = (titre, cle, aide) => carte(titre, j28[cle], `${j7[cle] != null ? `<small>dont ${nombre(j7[cle])} sur 7 jours</small>` : ""}${evolution(j28[cle], avant[cle])}`, aide);
    return `<div class="stats-cartes">
      ${carte("Abonnés", d.abonnes, gain ? `<small class="${gain.gain < 0 ? "stats-baisse" : "stats-hausse"}">${signe(gain.gain)} depuis le ${dateCourte(gain.depuis, { day: "numeric", month: "long" })}</small>` : "")}
      ${periode("Portée, 28 jours", "portee", "Comptes différents touchés")}
      ${periode("Vues, 28 jours", "vues", "Nombre d'affichages")}
      ${periode("Interactions, 28 jours", "interactions", "J'aime, commentaires, enregistrements, partages…")}
      ${periode("Comptes engagés, 28 jours", "comptesEngages", "Comptes qui ont réagi")}
    </div>${courbe(etat.historique)}`;
  }

  function htmlPublications(projets) {
    if (!etat.publications.length) return `<p class="vide">${etat.enCours ? "Lecture des publications…" : "Aucune publication relevée."}</p>`;
    const options = (x) => `<option value="auto"${x.choisi ? "" : " selected"}>Automatique${!x.choisi && x.titreProjet ? ` : ${esc(x.titreProjet)}` : " : aucun trouvé"}</option><option value=""${x.choisi && !x.projet ? " selected" : ""}>Aucun projet</option>${projets.map((p) => `<option value="${esc(p.slug)}"${x.choisi && x.projet === p.slug ? " selected" : ""}>${esc(p.titre)}</option>`).join("")}`;
    const ligne = (x) => `<tr>
      <th scope="row"><div class="stats-post">${x.vignette ? `<img src="${esc(x.vignette)}" alt="" loading="lazy" referrerpolicy="no-referrer">` : `<span class="stats-sans"></span>`}<div>
        <b>${esc(x.texte.split("\n")[0].slice(0, 90) || "Sans légende")}</b>
        <span>${x.date ? dateCourte(x.date.slice(0, 10)) : ""} · ${TYPES[x.type] ?? x.type}${x.lien ? ` · <a href="${esc(x.lien)}" target="_blank" rel="noreferrer">Voir sur Instagram</a>` : ""}</span>
        <div class="stats-lien"><select data-lier="${esc(x.id)}" aria-label="Projet du studio pour cette publication">${options(x)}</select>${x.projet ? `<button class="btn petit" data-ouvrir-stats="${esc(x.projet)}">Ouvrir</button>` : ""}</div></div></div></th>
      ${COLONNES.map(([k, titre]) => `<td data-titre="${titre}">${k === "engagement" ? pourcent(valeur(x, k)) : nombre(valeur(x, k))}</td>`).join("")}</tr>`;
    return `<table class="stats-table"><thead><tr><th scope="col">Publication</th>${COLONNES.map(([k, titre, aide]) => `<th scope="col" aria-sort="${tri === k ? "descending" : "none"}"><button data-tri="${k}" title="${aide}">${titre}</button></th>`).join("")}</tr></thead>
      <tbody>${trierPublications(etat.publications, tri).map(ligne).join("")}</tbody></table>`;
  }

  let projets = [];
  function rendre() {
    if (!el?.isConnected || !etat) return;
    const contenu = $("#stats-zone", el);
    // Le jeton en cours de saisie n'est pas effacé par une mise à jour
    if (!etat.connecte && $("#stats-jeton", contenu)?.value) return;
    const chiffres = etat.historique.length || etat.publications.length;
    contenu.innerHTML = `${etat.connecte ? htmlEntete() : htmlConnexion()}
      ${!etat.connecte && chiffres ? `<p class="doux">Derniers chiffres relevés avant la déconnexion :</p>` : ""}
      ${etat.connecte || chiffres ? `${htmlCompte()}
        <div class="bloc-tete stats-tete"><h2>Publications</h2>${etat.publications.length ? `<label class="mini">Trier par<select id="stats-tri">${[["date", "Date"], ...COLONNES].map(([k, t]) => `<option value="${k}"${tri === k ? " selected" : ""}>${t}</option>`).join("")}</select></label>` : ""}</div>
        ${htmlPublications(projets)}
        <p class="doux">Instagram peut mettre jusqu'à 48 heures à compter. Un tiret signale un chiffre qu'il ne donne pas, par exemple sous 100 abonnés. Les stories ne sont pas relevées.</p>` : ""}`;
  }

  async function charger() {
    const [s, p] = await Promise.all([api("statistiques"), api("projets")]);
    etat = s;
    projets = p.sort((a, b) => a.titre.localeCompare(b.titre, "fr", { numeric: true }));
    // Une liste déroulante ouverte ne se referme pas sous les doigts
    if (el?.isConnected && document.activeElement?.matches?.("[data-lier]")) return;
    rendre();
  }

  const agir = async (fn) => {
    occupe = true;
    try { etat = await fn(); }
    catch (e) {
      toast(e.message, null, 9000);
      etat = await api("statistiques").catch(() => etat);
    }
    occupe = false;
    rendre();
  };

  function construire(zone) {
    el = zone;
    el.innerHTML = `<div class="page-tete"><h1>Statistiques</h1></div><div id="stats-zone"><p class="charge">Chargement…</p></div>`;
    el.onsubmit = async (e) => {
      e.preventDefault();
      const champ = $("#stats-jeton", el), jeton = champ.value.trim(), bouton = e.target.querySelector("button");
      if (!jeton) return champ.focus();
      bouton.disabled = true;
      bouton.textContent = "Vérification…";
      try {
        etat = await envoyer("statistiques/connexion", "POST", { jeton });
        champ.value = "";
        toast("Compte connecté. Premier relevé en cours…");
        rendre();
      } catch (err) {
        toast(err.message, null, 9000);
        bouton.disabled = false;
        bouton.textContent = "Connecter";
      }
    };
    el.onchange = (e) => {
      if (e.target.id === "stats-tri") (tri = e.target.value), rendre();
      const d = e.target.dataset;
      if (d.lier) {
        e.target.blur();
        agir(() => envoyer("statistiques/lien", "PUT", { publication: d.lier, projet: e.target.value === "auto" ? null : e.target.value }));
      }
    };
    el.onclick = (e) => {
      const b = e.target.closest("button");
      if (!b) return;
      const d = b.dataset;
      if ("actualiser" in d) {
        b.disabled = true;
        b.textContent = "Relevé en cours…";
        agir(() => envoyer("statistiques/actualiser", "POST", {}));
      } else if ("deconnecter" in d) {
        if (d.deconnecter !== "sans-question" && !confirm("Déconnecter le compte Instagram ? Le jeton est effacé de cet ordinateur. Les chiffres déjà relevés restent.")) return;
        agir(() => envoyer("statistiques/connexion", "DELETE", {}));
      } else if (d.tri) (tri = d.tri), rendre();
      else if (d.ouvrirStats) ouvrir(d.ouvrirStats);
    };
  }
  return { construire, charger };
}
