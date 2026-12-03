// Mosaïque de profil (CRE-09) : un grand visuel découpé en trois publications qui se rejoignent
// sur la grille. Sans DOM ni import : partagé par les modèles, le studio, le serveur et le MCP.
//
// La grille du profil rogne chaque couverture en 3:4. Le visuel se raccorde donc sur la partie
// visible (1012,5 px pour un post de 1080 × 1350), et chaque post montre en plus, de chaque côté,
// les 34 px de ses voisins : rien ne manque quand on l'ouvre seul.

export const PIECES = { 1: "Gauche", 2: "Centre", 3: "Droite" };
// Réglages du visuel, identiques sur les trois publications
export const CHAMPS_MOSAIQUE = ["image", "posX", "posY", "zoom", "voile", "fond", "cercles"];

export const numeroPiece = (v) => Math.max(1, Math.min(3, Math.round(Number(v) || 1)));
// f = { l, h } d'un post ; largeur = le visuel entier, decalage = sa position dans cette publication
export function geometrieMosaique(f, partie) {
  const visible = Math.min(f.l, (f.h * 3) / 4);
  return { visible, largeur: 2 * visible + f.l, decalage: -(numeroPiece(partie) - 1) * visible };
}

// Place d'un projet (résumé de resumeListe) dans sa mosaïque : 1 à 3, ou 0 si sa couverture n'en est plus un morceau
export const pieceDe = (p) => (p.mosaique && p.apercu?.modele === "mosaique" ? numeroPiece(p.apercu.champs?.partie) : 0);

const nomPiece = (n) => PIECES[n].toLowerCase();

// État d'une mosaïque. liste = résumés des projets, cases = grilleProfil(liste).cases (du plus récent au plus ancien)
export function etatMosaique(id, liste, cases) {
  const siens = liste.filter((p) => p.mosaique === id && !(p.archive && p.statut !== "publie"));
  const pieces = siens
    .map((p) => ({ partie: pieceDe(p), slug: p.slug, titre: p.titre, statut: p.statut, date: p.date ?? "", format: p.format ?? "portrait", rang: cases.findIndex((c) => c.slug === p.slug) }))
    .sort((a, b) => a.partie - b.partie);
  const problemes = [];
  const bon = pieces.filter((p) => p.partie);
  const manque = [1, 2, 3].filter((n) => !bon.some((p) => p.partie === n));
  for (const p of pieces.filter((x) => !x.partie)) problemes.push(`La première diapo de « ${p.titre} » n'est plus un morceau de la mosaïque.`);
  if (manque.length) problemes.push(`Il manque ${manque.map((n) => `la partie ${nomPiece(n)}`).join(" et ")}.`);
  if (bon.length > new Set(bon.map((p) => p.partie)).size) problemes.push("Deux publications ont la même place : changez la partie affichée de l'une d'elles.");

  const visuel = (p) => JSON.stringify([p.format ?? "portrait", ...CHAMPS_MOSAIQUE.map((c) => p.apercu.champs?.[c] ?? "")]);
  const raccord = new Set(siens.filter(pieceDe).map(visuel)).size <= 1;
  if (!raccord) problemes.push("Les morceaux ne se raccordent plus : la photo, le cadrage, le fond ou le format diffère d'une publication à l'autre.");

  const complete = !manque.length && bon.length === 3;
  const sansDate = bon.filter((p) => p.rang < 0);
  let ordre = null, alignee = null, apres = null;
  if (sansDate.length) problemes.push(`Sans date prévue : ${sansDate.map((p) => nomPiece(p.partie)).join(", ")}.`);
  else if (complete) {
    const [g, c, d] = bon.map((p) => p.rang);
    ordre = g < c && c < d;
    if (!ordre) problemes.push("Ordre à revoir : publiez la partie droite en premier, puis le centre, puis la gauche.");
    else {
      const dedans = cases.slice(g, d + 1).filter((x) => x.mosaique !== id);
      ordre = !dedans.length;
      if (!ordre) problemes.push(`${dedans.map((x) => `« ${x.titre} »`).join(", ")} ${dedans.length > 1 ? "s'intercalent" : "s'intercale"} entre les morceaux : déplacez ${dedans.length > 1 ? "leurs dates" : "sa date"}.`);
      else {
        // Chaque nouveau post décale la grille d'une case : la ligne se reforme tous les trois posts
        apres = g;
        alignee = g % 3 === 0;
      }
    }
  }
  return {
    id,
    titre: (pieces[0]?.titre ?? "").replace(/\s*\((gauche|centre|droite)\)\s*$/i, ""),
    pieces: pieces.map(({ rang, ...p }) => ({ ...p, nom: PIECES[p.partie] ?? "" })),
    complete, raccord, ordre, alignee, apres,
    ...(alignee === false ? { encore: 3 - (apres % 3) } : {}),
    problemes,
  };
}

export const phraseAlignement = (e) =>
  e.alignee == null ? "" : e.alignee ? (e.apres ? `Les ${e.apres} posts datés après elle la laissent sur une seule ligne.` : "Elle occupe la première ligne du profil une fois publiée.") : `Avec ${e.apres} post${e.apres > 1 ? "s" : ""} daté${e.apres > 1 ? "s" : ""} après elle, elle est à cheval sur deux lignes : prévoyez ${e.encore} post${e.encore > 1 ? "s" : ""} de plus pour la reformer.`;

export const listeMosaiques = (liste, cases) => [...new Set(liste.map((p) => p.mosaique).filter(Boolean))].map((id) => etatMosaique(id, liste, cases)).filter((e) => e.pieces.length);

const borne = (v, min, max, defaut) => (v === "" || v == null || !Number.isFinite(Number(v)) ? defaut : Math.max(min, Math.min(max, Number(v))));
const plusJours = (s, n) => new Date(Date.parse(`${s}T00:00:00Z`) + n * 864e5).toISOString().slice(0, 10);

// Les trois projets d'une mosaïque, dans l'ordre de publication (droite, centre, gauche).
// m = { titre, image, posX, posY, zoom, voile, fond, cercles, textes: [{ sur, titre, texte }] de gauche à droite,
//       legendes: [texte], hashtags, date, ecart (jours entre deux publications), decor }
export function projetsMosaique(m, id) {
  const titre = String(m.titre ?? "").replace(/\s+/g, " ").trim().slice(0, 80);
  const s = (v, max) => String(v ?? "").trim().slice(0, max);
  const textes = [0, 1, 2].map((i) => ({ sur: s(m.textes?.[i]?.sur, 60), titre: s(m.textes?.[i]?.titre, 120), texte: s(m.textes?.[i]?.texte, 300) }));
  const ecrit = textes.some((t) => t.sur || t.titre || t.texte);
  const commun = {
    image: s(m.image, 300),
    posX: borne(m.posX, 0, 100, 50),
    posY: borne(m.posY, 0, 100, 50),
    zoom: borne(m.zoom, 100, 200, 100),
    voile: m.voile || (ecrit ? "normal" : "aucun"),
    fond: m.fond || "nuit",
    cercles: m.cercles || "centre",
  };
  const ecart = Math.round(borne(m.ecart, 0, 14, 0));
  return [3, 2, 1].map((partie) => {
    const t = textes[partie - 1];
    const phrase = t.titre.replace(/\*/g, "").replace(/\s+/g, " ").trim();
    return {
      titre: `${titre} (${nomPiece(partie)})`,
      format: "portrait",
      pied: "aucun",
      decor: m.decor ?? "",
      date: m.date ? plusJours(m.date, (3 - partie) * ecart) : "",
      mosaique: id,
      legende: { texte: s(m.legendes?.[partie - 1], 2200) || [phrase || titre, t.texte, "👉 hydrogrow.fr (lien en bio)"].filter(Boolean).join("\n\n"), hashtags: m.hashtags?.length ? [...m.hashtags] : ["hydroponie", "HydroGrow"] },
      diapos: [{ modele: "mosaique", champs: { partie: String(partie), ...commun, ...t } }],
    };
  });
}
