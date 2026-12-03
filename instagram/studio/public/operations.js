// Opérations d'édition d'un projet. Plusieurs éditeurs (le studio dans le navigateur, une IA
// via MCP ou l'API HTTP) envoient des opérations plutôt que le projet entier : le serveur les
// applique sur la dernière version, donc personne n'écrase le travail de l'autre.
//
// Une diapo se désigne par son id (stable) ou par sa position (1 = première).
//
//   { op: "projet", champ: "titre" | "format" | "pied" | "statut" | "date" | "site" | "decor" | "motsCles" | "theme", valeur }   (decor : "", "printemps", "ete", "automne" ou "hiver" ; motsCles : liste, vide = déduits du post, LEG-06 ; theme : id d'un thème, vide = déduit du post, GES-11)
//   { op: "legende", valeur: "texte de la légende" }
//   { op: "hashtags", valeur: ["hydroponie", "HydroGrow"] }
//   { op: "champ", diapo, champ: "titre", valeur: "…" }
//   { op: "champs", diapo, valeurs: { titre: "…", texte: "…" } }
//   { op: "champ", diapo, champ: "reperes", valeur: [{ type, x, y, texte }, …] }   (pastilles et loupes d'une photo, CRE-06 : voir reperes.js)
//   { op: "alt", diapo, valeur: "…" }
//   { op: "modele", diapo, modele: "fiche", champs?: {…} }
//   { op: "ajouter", apres?: diapo | 0, modele, champs?: {…}, alt? }   (apres: 0 = en tête ; absent = à la fin)
//   { op: "plan", apres?: diapo | 0, texte: "plan écrit" }             (voir depuisPlan)
//   { op: "supprimer", diapo }
//   { op: "deplacer", diapo, apres: diapo | 0 }
//   { op: "ordre", ids: [id, id, …] }
//   { op: "variantes", valeur: ["accroche 1", "accroche 2"] }           (accroches proposées, LEG-01)
//   { op: "demander", id?, type: "accroches" | "relecture" | "image" | "autre", consigne?, diapo?, mode?, choix? }   (demande à l'IA ; image : prompt pour une diapo, CRE-07)
//   { op: "prompt", id?, diapo, texte, position?, auteur? }             (prompt d'image proposé, CRE-07 ; même id = remplacé)
//   { op: "retirer-prompt", id }
//   { op: "traiter", id, reponse? }                                    (demande traitée : retirée de la liste)
// Champs de projet en plus : serie, numero (CRE-05), origine (projet décliné, CRE-04), archive (GES-03).
import { MODELES, nouvelId, valeursParDefaut } from "./modeles.js";
import { DECORS } from "./decor.js";
import { altAuto, depuisPlan } from "./auto.js";
import { POSITIONS, nettoyerChoix } from "./images-ia.js";
import { nettoyerReperes } from "./reperes.js";
import { nettoyerMotsCles } from "./analyse.js";

export const CHAMPS_PROJET = ["titre", "format", "pied", "statut", "date", "site", "serie", "numero", "origine", "decor", "archive", "motsCles", "theme"];

const propres = (champs) => (champs && "reperes" in champs ? { ...champs, reperes: nettoyerReperes(champs.reperes) } : champs ?? {});

export function assurerIds(p) {
  const vus = new Set();
  for (const d of p.diapos ?? []) {
    if (!d.id || vus.has(d.id)) d.id = nouvelId();
    vus.add(d.id);
  }
  p.legende ??= { texte: "", hashtags: [] };
  p.legende.hashtags ??= [];
  p.legende.variantes ??= [];
  p.demandes ??= [];
  p.prompts ??= [];
  return p;
}

const egal = (a, b) => JSON.stringify(a) === JSON.stringify(b);

function indexDe(p, ref) {
  if (typeof ref === "number" || /^\d+$/.test(String(ref))) {
    const i = Number(ref) - 1;
    return i >= 0 && i < p.diapos.length ? i : -1;
  }
  return p.diapos.findIndex((d) => d.id === ref);
}

function insererApres(p, apres, nouvelles) {
  let pos = p.diapos.length;
  if (apres === 0 || apres === "0" || apres === "debut") pos = 0;
  else if (apres != null) {
    const i = indexDe(p, apres);
    if (i >= 0) pos = i + 1;
  }
  p.diapos.splice(pos, 0, ...nouvelles);
}

// Applique des opérations sur une copie du projet. Les opérations qui visent une diapo
// supprimée entre-temps sont ignorées et listées dans `ignorees`.
export function appliquer(projet, ops, { erreurs = [] } = {}) {
  const p = assurerIds(structuredClone(projet));
  for (const o of ops ?? []) {
    const i = o.diapo != null ? indexDe(p, o.diapo) : -1;
    const d = p.diapos[i];
    const manque = () => erreurs.push(`${o.op} : diapo « ${o.diapo} » introuvable`);
    switch (o.op) {
      case "projet":
        if (o.champ === "decor" && !Object.hasOwn(DECORS, o.valeur ?? "")) erreurs.push(`decor : « ${o.valeur} » inconnu (vide, ${Object.keys(DECORS).filter(Boolean).join(", ")})`);
        else if (CHAMPS_PROJET.includes(o.champ)) p[o.champ] = o.champ === "motsCles" ? nettoyerMotsCles(o.valeur ?? []) : o.valeur;
        else erreurs.push(`projet : champ « ${o.champ} » inconnu`);
        break;
      case "legende":
        p.legende.texte = String(o.valeur ?? "");
        break;
      case "hashtags":
        p.legende.hashtags = (o.valeur ?? []).map((t) => String(t).replace(/^#/, "").trim()).filter(Boolean);
        break;
      case "champ":
        if (!d) manque();
        else d.champs[o.champ] = o.champ === "reperes" ? nettoyerReperes(o.valeur) : o.valeur;
        break;
      case "champs":
        if (!d) manque();
        else Object.assign(d.champs, propres(o.valeurs));
        break;
      case "alt":
        if (!d) manque();
        else d.alt = String(o.valeur ?? "");
        break;
      case "modele":
        if (!d) manque();
        else if (!MODELES[o.modele]) erreurs.push(`modèle « ${o.modele} » inconnu`);
        else {
          // On garde les champs communs à l'ancien et au nouveau modèle
          const ids = new Set(MODELES[o.modele].champs.map((c) => c.id));
          const garde = Object.fromEntries(Object.entries(d.champs).filter(([k, v]) => ids.has(k) && v !== "" && v != null));
          d.modele = o.modele;
          d.champs = { ...valeursParDefaut(o.modele), ...garde, ...propres(o.champs) };
        }
        break;
      case "ajouter": {
        if (!MODELES[o.modele]) {
          erreurs.push(`modèle « ${o.modele} » inconnu`);
          break;
        }
        const nd = { id: o.id ?? nouvelId(), modele: o.modele, champs: { ...valeursParDefaut(o.modele), ...propres(o.champs) }, alt: o.alt ?? "" };
        if (!nd.alt) nd.alt = altAuto(nd);
        insererApres(p, o.apres, [nd]);
        break;
      }
      case "plan": {
        const nouvelles = depuisPlan(String(o.texte ?? ""));
        for (const n of nouvelles) n.alt ||= altAuto(n);
        insererApres(p, o.apres, nouvelles);
        break;
      }
      case "supprimer":
        if (d) {
          p.diapos.splice(i, 1);
          p.demandes = p.demandes.filter((x) => x.type !== "image" || x.diapo !== d.id);
        }
        break;
      case "deplacer":
        if (!d) manque();
        else {
          p.diapos.splice(i, 1);
          insererApres(p, o.apres, [d]);
        }
        break;
      case "ordre": {
        // Ordre voulu pour les diapos connues ; celles ajoutées ailleurs restent après leur voisine
        const voulu = (o.ids ?? []).filter((id) => p.diapos.some((x) => x.id === id));
        const res = p.diapos.filter((x) => voulu.includes(x.id)).sort((a, b) => voulu.indexOf(a.id) - voulu.indexOf(b.id));
        p.diapos.forEach((x, k) => {
          if (voulu.includes(x.id)) return;
          const avant = p.diapos.slice(0, k).reverse().find((y) => voulu.includes(y.id) || res.includes(y));
          res.splice(avant ? res.indexOf(avant) + 1 : 0, 0, x);
        });
        p.diapos = res;
        break;
      }
      case "variantes":
        p.legende.variantes = (Array.isArray(o.valeur) ? o.valeur : [o.valeur]).map((v) => String(v ?? "").trim()).filter(Boolean).slice(0, 10);
        break;
      case "demander":
        if (o.type === "image" && !d) manque();
        else if (!p.demandes.some((x) => x.id === o.id))
          p.demandes.push({
            id: o.id ?? nouvelId(), type: o.type ?? "autre", consigne: String(o.consigne ?? "").slice(0, 500), quand: o.quand ?? new Date().toISOString(),
            ...(o.type === "image" ? { diapo: d.id, mode: o.mode === "manuel" ? "manuel" : "auto", choix: nettoyerChoix(o.choix) } : {}),
          });
        break;
      case "traiter":
        p.demandes = p.demandes.filter((x) => x.id !== o.id);
        break;
      case "prompt": {
        const t = String(o.texte ?? "").trim().slice(0, 4000);
        if (!d) manque();
        else if (!t) erreurs.push("prompt : texte vide");
        else {
          const x = { id: o.id ?? nouvelId(), diapo: d.id, texte: t, position: Object.hasOwn(POSITIONS, o.position ?? "") ? o.position : "", auteur: String(o.auteur ?? "IA").slice(0, 60), quand: o.quand ?? new Date().toISOString() };
          const k = p.prompts.findIndex((y) => y.id === x.id);
          k >= 0 ? (p.prompts[k] = x) : p.prompts.push(x);
          p.prompts = p.prompts.slice(-40);
        }
        break;
      }
      case "retirer-prompt":
        p.prompts = p.prompts.filter((x) => x.id !== o.id);
        break;
      default:
        erreurs.push(`opération « ${o.op} » inconnue`);
    }
  }
  return p;
}

// Opérations qui transforment a en b (sert au studio pour n'envoyer que ses changements)
export function difference(a, b) {
  const ops = [];
  for (const c of CHAMPS_PROJET) if (!egal(a[c] ?? null, b[c] ?? null)) ops.push({ op: "projet", champ: c, valeur: b[c] });
  if ((a.legende?.texte ?? "") !== (b.legende?.texte ?? "")) ops.push({ op: "legende", valeur: b.legende?.texte ?? "" });
  if (!egal(a.legende?.hashtags ?? [], b.legende?.hashtags ?? [])) ops.push({ op: "hashtags", valeur: b.legende?.hashtags ?? [] });
  if (!egal(a.legende?.variantes ?? [], b.legende?.variantes ?? [])) ops.push({ op: "variantes", valeur: b.legende?.variantes ?? [] });
  const demandesA = new Set((a.demandes ?? []).map((x) => x.id)), demandesB = new Set((b.demandes ?? []).map((x) => x.id));
  for (const x of a.demandes ?? []) if (!demandesB.has(x.id)) ops.push({ op: "traiter", id: x.id });
  const promptsA = new Map((a.prompts ?? []).map((x) => [x.id, x])), promptsB = new Set((b.prompts ?? []).map((x) => x.id));
  for (const x of a.prompts ?? []) if (!promptsB.has(x.id)) ops.push({ op: "retirer-prompt", id: x.id });

  const avant = new Map(a.diapos.map((d) => [d.id, d]));
  const apres = new Set(b.diapos.map((d) => d.id));
  for (const d of a.diapos) if (!apres.has(d.id)) ops.push({ op: "supprimer", diapo: d.id });
  b.diapos.forEach((d, k) => {
    const v = avant.get(d.id);
    if (!v) {
      ops.push({ op: "ajouter", id: d.id, apres: k ? b.diapos[k - 1].id : 0, modele: d.modele, champs: d.champs, alt: d.alt ?? "" });
      return;
    }
    if (v.modele !== d.modele) ops.push({ op: "modele", diapo: d.id, modele: d.modele, champs: d.champs });
    else
      for (const c of new Set([...Object.keys(v.champs), ...Object.keys(d.champs)]))
        if (!egal(v.champs[c], d.champs[c])) ops.push({ op: "champ", diapo: d.id, champ: c, valeur: d.champs[c] });
    if ((v.alt ?? "") !== (d.alt ?? "")) ops.push({ op: "alt", diapo: d.id, valeur: d.alt ?? "" });
  });
  const communsA = a.diapos.map((d) => d.id).filter((id) => apres.has(id));
  const communsB = b.diapos.map((d) => d.id).filter((id) => avant.has(id));
  if (!egal(communsA, communsB)) ops.push({ op: "ordre", ids: b.diapos.map((d) => d.id) });
  // Après les diapos : une demande ou un prompt peut viser une diapo tout juste ajoutée
  for (const x of b.demandes ?? []) if (!demandesA.has(x.id)) ops.push({ op: "demander", ...x });
  for (const x of b.prompts ?? []) if (apres.has(x.diapo) && !egal(promptsA.get(x.id), x)) ops.push({ op: "prompt", ...x });
  return ops;
}
