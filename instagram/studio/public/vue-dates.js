// Dates clés dans le calendrier du studio (GES-12) : étiquettes des jours, prochaines dates, fiche et formulaire.
import { SALONS_CONNUS, TYPES_DATES, datesCles, datesMasquees } from "./dates-cles.js";
import { ajouterJours, aujourdhui } from "./gestion.js";
import { $, api, dateCourte, envoyer, esc, fermerModale, ouvrirModale, toast } from "./outils.js";

const long = (d, annee = false) => dateCourte(d, { day: "numeric", month: "long", ...(annee ? { year: "numeric" } : {}) });
const quand = (d, annee = false) => (d.debut === d.fin ? `le ${long(d.debut, annee)}` : `du ${long(d.debut)} au ${long(d.fin, annee)}`);
const cle = (d) => `${d.id}|${d.debut}`;
const attente = (n) => (n < 0 ? "en cours" : n === 0 ? "aujourd'hui" : n === 1 ? "demain" : `dans ${n} jours`);

// donnees() : { perso, masquees, idees, projets } à jour ; creerPost({ titre, date })
export function vueDates({ donnees, creerPost }) {
  const entre = (debut, fin) => datesCles({ debut, fin, perso: donnees().perso, masquees: donnees().masquees });
  const postsDe = (d) => donnees().projets.filter((p) => p.date && !p.archive && p.statut !== "idee" && p.date >= d.debut && p.date <= d.fin).length;

  // Étiquettes par jour : le nom le premier jour et chaque lundi, un simple trait ensuite
  function etiquettes(debut, fin) {
    const l = entre(debut, fin);
    return (jour, lundi) =>
      l
        .filter((d) => jour >= d.debut && jour <= d.fin)
        .map((d) => {
          const suite = jour !== d.debut && !lundi;
          return `<button class="date-cle type-${d.type}${suite ? " suite" : ""}" data-date-cle="${esc(cle(d))}" title="${esc(d.nom)} · ${esc(quand(d))}"${suite ? ' tabindex="-1" aria-hidden="true"' : ""}><span>${suite ? "" : esc(d.nom)}</span></button>`;
        })
        .join("");
  }

  function prochaines(finAffichee) {
    const auj = aujourdhui();
    const l = entre(auj, ajouterJours(auj, 75)).slice(0, 6);
    const masquees = datesMasquees(donnees().masquees);
    return `<section class="bloc-accueil dates-prochaines"><div class="bloc-tete"><h2>Prochaines dates clés</h2><button class="btn" data-date-nouvelle>Ajouter une date</button></div>
      ${l.length ? `<ul>${l.map((d) => {
        const n = postsDe(d);
        return `<li><button data-date-cle="${esc(cle(d))}"><i class="point type-${d.type}"></i><span><b>${esc(d.nom)}</b><small>${esc(quand(d))}${d.lieu ? ` · ${esc(d.lieu)}` : ""} · ${attente(Math.round((Date.parse(d.debut) - Date.parse(auj)) / 864e5))}</small></span><small>${n ? `${n} post${n > 1 ? "s" : ""} ${d.debut === d.fin ? "ce jour-là" : "sur ces jours"}` : "Aucun post prévu"}</small></button></li>`;
      }).join("")}</ul>` : `<p class="vide petit">Aucune date clé dans les 75 prochains jours.</p>`}
      ${finAffichee > SALONS_CONNUS ? `<p class="aide-plan">Les salons ne sont connus que jusqu'en ${dateCourte(SALONS_CONNUS, { month: "long", year: "numeric" })}. Ajoutez les suivants quand leurs dates sont annoncées.</p>` : ""}
      ${masquees.length ? `<p class="aide-plan">Masquées : ${masquees.map((d) => `<button class="btn lien" data-date-remettre="${d.id}" title="Afficher de nouveau">${esc(d.nom)} ↺</button>`).join("")}</p>` : ""}</section>`;
  }

  const regler = (ids) => envoyer("reglages", "PUT", { datesMasquees: ids });
  const remettre = (id) => regler(donnees().masquees.filter((x) => x !== id)).catch((e) => toast(e.message));

  function ouvrir(ref) {
    const [id, debut] = ref.split("|");
    const d = entre(debut, debut).find((x) => x.id === id && x.debut === debut);
    if (!d) return;
    const notee = (t) => donnees().idees.some((i) => i.texte === t);
    const sujets = d.idees?.length ? d.idees : [d.nom];
    const passe = d.fin < aujourdhui();
    const corps = ouvrirModale(d.nom, `<div class="date-fiche">
      <p class="projet-meta"><span class="etiquette-date type-${d.type}">${TYPES_DATES[d.type]}</span><span>${esc(quand(d, true))}${d.lieu ? ` · ${esc(d.lieu)}` : ""}</span>${d.lien ? `<a href="${esc(d.lien)}" target="_blank" rel="noopener">Site officiel</a>` : ""}</p>
      ${d.pourquoi ? `<p>${esc(d.pourquoi)}</p>` : ""}
      <h3>Idées de post</h3>
      <ul class="date-idees">${sujets.map((t, i) => `<li><span>${esc(t)}</span><span><button class="btn petit" data-noter="${i}"${notee(t) ? " disabled" : ""}>${notee(t) ? "Déjà notée" : "Noter l'idée"}</button><button class="btn petit" data-creer-post="${i}">Créer le post</button></span></li>`).join("")}</ul>
      <p class="aide-plan">${passe ? "Cette date est passée : le post sera créé sans date." : `L'idée et le post gardent la date du ${long(d.debut < aujourdhui() ? aujourdhui() : d.debut)}, que vous pourrez changer.`}</p>
      <div class="pied-modale">${d.perso ? `<button class="btn" data-modifier>Modifier</button><button class="btn" data-supprimer>Supprimer</button>` : `<button class="btn" data-masquer>Ne plus afficher cette date</button>`}</div></div>`, { large: false }).firstElementChild;
    const date = passe ? "" : d.debut < aujourdhui() ? aujourdhui() : d.debut;
    corps.onclick = async (e) => {
      const b = e.target.closest("button");
      if (!b) return;
      try {
        if (b.dataset.noter) {
          b.disabled = true;
          await envoyer("collections/idees", "POST", { texte: sujets[b.dataset.noter], pour: d.nom, date }).catch((err) => ((b.disabled = false), Promise.reject(err)));
          b.textContent = "Notée";
        } else if (b.dataset.creerPost) {
          b.disabled = true;
          await creerPost({ titre: sujets[b.dataset.creerPost], date }).catch((err) => ((b.disabled = false), Promise.reject(err)));
        } else if ("masquer" in b.dataset) {
          await regler([...donnees().masquees, d.id]);
          fermerModale();
          toast(`« ${d.nom} » n'est plus affichée`, { libelle: "Annuler", fn: () => remettre(d.id) }, 6000);
        } else if ("modifier" in b.dataset) formulaire(donnees().perso.find((x) => x.id === d.id));
        else if ("supprimer" in b.dataset) {
          const ancienne = donnees().perso.find((x) => x.id === d.id);
          await api(`collections/dates/${encodeURIComponent(d.id)}`, { method: "DELETE" });
          fermerModale();
          toast("Date supprimée", { libelle: "Annuler", fn: () => envoyer("collections/dates", "POST", ancienne).catch((err) => toast(err.message)) }, 6000);
        }
      } catch (err) {
        toast(err.message);
      }
    };
  }

  function formulaire(d = null) {
    const v = d ?? { nom: "", type: "salon", debut: "", fin: "", lieu: "", lien: "", idees: [], chaqueAnnee: false };
    const corps = ouvrirModale(d ? "Modifier la date" : "Ajouter une date clé", `<form class="date-form">
      <label class="champ"><span>Nom</span><input name="nom" required maxlength="80" value="${esc(v.nom)}" placeholder="Ex. Marché de Noël, anniversaire du projet"></label>
      <label class="champ"><span>Type</span><select name="type">${Object.entries(TYPES_DATES).map(([k, n]) => `<option value="${k}"${k === v.type ? " selected" : ""}>${n}</option>`).join("")}</select></label>
      <div class="date-deux"><label class="champ"><span>Du</span><input type="date" name="debut" required value="${esc(v.debut)}"></label><label class="champ"><span>Au <em>facultatif</em></span><input type="date" name="fin" value="${v.fin === v.debut ? "" : esc(v.fin)}"></label></div>
      <label class="date-case"><input type="checkbox" name="chaqueAnnee"${v.chaqueAnnee ? " checked" : ""}> Revient chaque année à la même date</label>
      <div class="date-deux"><label class="champ"><span>Lieu <em>facultatif</em></span><input name="lieu" maxlength="60" value="${esc(v.lieu)}"></label><label class="champ"><span>Site <em>facultatif</em></span><input type="url" name="lien" maxlength="300" value="${esc(v.lien)}" placeholder="https://"></label></div>
      <label class="champ"><span>Idées de post <em>une par ligne</em></span><textarea name="idees" rows="3">${esc(v.idees.join("\n"))}</textarea></label>
      <div class="pied-modale"><button class="btn principal">${d ? "Enregistrer" : "Ajouter"}</button></div></form>`, { large: false });
    $("form", corps).onsubmit = async (e) => {
      e.preventDefault();
      const f = new FormData(e.target);
      const valeurs = { ...Object.fromEntries(f), idees: f.get("idees").split("\n"), chaqueAnnee: f.has("chaqueAnnee") };
      try {
        await (d ? envoyer(`collections/dates/${encodeURIComponent(d.id)}`, "PUT", valeurs) : envoyer("collections/dates", "POST", valeurs));
        fermerModale();
        toast(d ? "Date enregistrée" : "Date ajoutée au calendrier");
      } catch (err) {
        toast(err.message);
      }
    };
  }

  // Clic dans l'accueil ; vrai s'il concernait une date clé
  function clic(e) {
    const c = e.target.closest("[data-date-cle]"), r = e.target.closest("[data-date-remettre]");
    if (c) ouvrir(c.dataset.dateCle);
    else if (r) remettre(r.dataset.dateRemettre);
    else if (e.target.closest("[data-date-nouvelle]")) formulaire();
    else return false;
    return true;
  }
  return { etiquettes, prochaines, clic };
}
