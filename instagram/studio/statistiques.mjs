// Statistiques Instagram (PUB-06) : lit le compte avec l'« API Instagram avec connexion Instagram »
// et range les résultats dans la bibliothèque. Lecture seule : rien n'est publié ni modifié sur
// Instagram.
//
// Le jeton d'accès est un secret : il reste dans instagram/prive/ (hors git, hors sauvegardes) et
// n'est jamais renvoyé par l'API du studio. Les chiffres relevés vont dans
// bibliotheque/stats-*.json : hors git, mais compris dans les sauvegardes.
import { chmod, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { rapprocher } from "./public/stats.js";

const VERSION = "v27.0";
const OFFICIEL = "https://graph.instagram.com";
// Un faux Instagram pour les essais, accepté seulement sur cet ordinateur : le jeton n'ira nulle part ailleurs
const essai = process.env.INSTAGRAM_API ?? "";
const HOTE = /^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(essai) ? essai : OFFICIEL;

const JOUR = 864e5;
const VALIDITE = 60 * JOUR; // durée d'un jeton long
const FRAICHEUR = 12 * 36e5; // au-delà, le studio relève de nouveau les chiffres
const MAX_PUBLICATIONS = 200;
const SUIVIES = 90 * JOUR; // les publications plus récentes sont relevées à chaque fois

const CHAMPS_COMPTE = "user_id,username,name,account_type,followers_count,follows_count,media_count";
const CHAMPS_MEDIA = "id,media_type,media_product_type,caption,timestamp,permalink,like_count,comments_count,thumbnail_url,media_url";
const CHAMPS_MEDIA_SIMPLES = "id,media_type,timestamp,permalink,like_count,comments_count,thumbnail_url,media_url";
const MESURES = {
  FEED: ["reach", "views", "likes", "comments", "saved", "shares", "total_interactions", "follows", "profile_visits"],
  REELS: ["reach", "views", "likes", "comments", "saved", "shares", "total_interactions"],
};
const MESURES_COMPTE = ["reach", "views", "accounts_engaged", "total_interactions", "profile_links_taps"];
// Nom Instagram → nom dans le studio
const NOMS = { reach: "portee", views: "vues", likes: "jaime", comments: "commentaires", saved: "enregistrements", shares: "partages", total_interactions: "interactions", follows: "abonnements", profile_visits: "visitesProfil", accounts_engaged: "comptesEngages", profile_links_taps: "clicsLiens" };

const jourLocal = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

export function creerStatistiques(studio) {
  const { DOSSIERS, refus } = studio;
  const FICHIER = join(DOSSIERS.prive, "instagram.json");

  const lireSecret = () => readFile(FICHIER, "utf8").then(JSON.parse).catch(() => null);
  async function ecrireSecret(s) {
    await mkdir(dirname(FICHIER), { recursive: true });
    await writeFile(FICHIER, JSON.stringify(s, null, 2) + "\n", { mode: 0o600 });
    await chmod(FICHIER, 0o600).catch(() => {});
  }
  // Un relevé en cours ne doit pas faire revenir un compte déconnecté ou remplacé entre-temps
  async function majSecret(s, valeurs) {
    const actuel = await lireSecret();
    if (actuel?.connecte !== s.connecte) return { ...s, ...valeurs };
    const neuf = { ...actuel, ...valeurs };
    await ecrireSecret(neuf);
    return neuf;
  }

  // ---------- Appels à Instagram ----------

  async function appeler(chemin, jeton, params = {}, { sansVersion = false } = {}) {
    const url = new URL(`${HOTE}${sansVersion ? "" : `/${VERSION}`}/${chemin}`);
    for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
    url.searchParams.set("access_token", jeton);
    let r, d;
    try {
      r = await fetch(url, { signal: AbortSignal.timeout(20000) });
      d = await r.json();
    } catch {
      // Le message d'origine peut citer l'adresse, donc le jeton : on ne le reprend pas
      throw Object.assign(new Error("Instagram n'a pas répondu. Vérifiez la connexion à Internet."), { code: 502, reseau: true });
    }
    if (r.ok && !d.error) return d;
    const e = d.error ?? {};
    const message = String(e.message ?? `erreur ${r.status}`).split(jeton).join("…").slice(0, 300);
    const jetonRefuse = e.code === 190;
    const limite = r.status === 429 || [4, 17, 32, 613].includes(e.code);
    throw Object.assign(new Error(jetonRefuse ? "Instagram refuse le jeton : il a expiré ou a été retiré. Générez-en un nouveau et reconnectez le compte." : limite ? "Instagram demande de patienter : trop de demandes. Réessayez dans une heure." : `Instagram a refusé la demande : ${message}`), { code: jetonRefuse ? 401 : limite ? 429 : 502, jetonRefuse, limite });
  }
  // Erreur qui concerne tout le relevé, et pas seulement la mesure demandée
  const bloquante = (e) => e.jetonRefuse || e.limite || e.reseau;

  async function lireProfil(jeton) {
    let d = await appeler("me", jeton, { fields: CHAMPS_COMPTE });
    if (Array.isArray(d.data)) d = d.data[0] ?? {};
    const id = String(d.user_id ?? d.id ?? "");
    if (!id || !d.username) throw refus("Instagram n'a pas renvoyé le compte. Le jeton doit venir de « API setup with Instagram business login ».", 502);
    return { id, nom: d.username, titre: d.name ?? "", type: d.account_type ?? "", abonnes: d.followers_count ?? null, suivis: d.follows_count ?? null, publications: d.media_count ?? null };
  }

  async function listerMedias(jeton, compte) {
    const out = [];
    let champs = CHAMPS_MEDIA, apres = null;
    while (out.length < MAX_PUBLICATIONS) {
      let d;
      try {
        d = await appeler(`${compte}/media`, jeton, { fields: champs, limit: 50, ...(apres ? { after: apres } : {}) });
      } catch (e) {
        if (bloquante(e) || champs === CHAMPS_MEDIA_SIMPLES) throw e;
        champs = CHAMPS_MEDIA_SIMPLES; // un champ n'est pas proposé à ce compte
        continue;
      }
      for (const x of d.data ?? []) {
        // Selon le compte, la liste ne donne que les identifiants : le détail se lit alors un par un
        if (x.timestamp) out.push(x);
        else out.push(await appeler(x.id, jeton, { fields: champs }).catch(async (e) => {
          if (bloquante(e) || champs === CHAMPS_MEDIA_SIMPLES) throw e;
          champs = CHAMPS_MEDIA_SIMPLES;
          return appeler(x.id, jeton, { fields: champs });
        }));
      }
      apres = d.paging?.next ? d.paging.cursors?.after : null;
      if (!apres) break;
    }
    return out.slice(0, MAX_PUBLICATIONS);
  }

  const valeurs = (d) => {
    const out = {};
    for (const x of d.data ?? []) {
      const v = x.total_value?.value ?? x.values?.[0]?.value;
      if (typeof v === "number" && NOMS[x.name]) out[NOMS[x.name]] = v;
    }
    return out;
  };
  // Instagram refuse toute la demande quand une seule mesure ne convient pas : on les reprend alors une à une
  async function mesurer(chemin, jeton, mesures, params, refusees) {
    const voulues = mesures.filter((m) => !refusees.has(m));
    if (!voulues.length) return {};
    try {
      return valeurs(await appeler(chemin, jeton, { ...params, metric: voulues.join(",") }));
    } catch (e) {
      if (bloquante(e)) throw e;
    }
    const out = {}, echecs = [];
    for (const m of voulues) {
      try { Object.assign(out, valeurs(await appeler(chemin, jeton, { ...params, metric: m }))); }
      catch (e) {
        if (bloquante(e)) throw e;
        echecs.push(m);
      }
    }
    // Si tout échoue, c'est la publication qui ne donne rien, pas les mesures
    if (echecs.length < voulues.length) for (const m of echecs) refusees.add(m);
    return out;
  }

  async function periode(jeton, compte, depuis, jusqua, refusees) {
    return mesurer(`${compte}/insights`, jeton, MESURES_COMPTE, { period: "day", metric_type: "total_value", since: Math.floor(depuis / 1000), until: Math.floor(jusqua / 1000) }, refusees);
  }

  // ---------- Jeton ----------

  // Un jeton long se prolonge de 60 jours, au plus tôt 24 heures après sa création
  async function prolonger(s) {
    if (Date.now() - Date.parse(s.renouvele) < JOUR) return s;
    try {
      const d = await appeler("refresh_access_token", s.jeton, { grant_type: "ig_refresh_token" }, { sansVersion: true });
      if (!d.access_token) return s;
      return await majSecret(s, { jeton: d.access_token, renouvele: new Date().toISOString(), expire: new Date(Date.now() + (d.expires_in ? d.expires_in * 1000 : VALIDITE)).toISOString(), estimee: false });
    } catch (e) {
      if (e.jetonRefuse) throw e;
      return s; // nouvel essai au prochain relevé
    }
  }

  async function connecter(brut, meta) {
    if (meta.auteur !== "humain") throw refus("Seule la personne connecte le compte Instagram, dans la page Statistiques du studio.", 403);
    const jeton = String(brut ?? "").trim();
    if (!/^[A-Za-z0-9_\-.|]{20,1000}$/.test(jeton)) throw refus("Ce texte ne ressemble pas à un jeton d'accès : copiez-le en entier depuis le tableau de bord Meta.");
    const profil = await lireProfil(jeton);
    await enCours?.catch(() => {});
    const maintenant = new Date().toISOString();
    await ecrireSecret({ jeton, compte: { id: profil.id, nom: profil.nom }, connecte: maintenant, renouvele: maintenant, expire: new Date(Date.now() + VALIDITE).toISOString(), estimee: true });
    studio.diffuser({ type: "statistiques", auteur: "humain", message: "" });
    actualiser(meta).catch(() => {});
    return lire();
  }
  async function deconnecter(meta) {
    if (meta.auteur !== "humain") throw refus("Seule la personne déconnecte le compte Instagram.", 403);
    await rm(FICHIER, { force: true });
    studio.diffuser({ type: "statistiques", auteur: "humain", message: "" });
    return lire();
  }

  // ---------- Relevé ----------

  let enCours = null;
  function actualiser(meta = {}) {
    enCours ??= relever(meta).finally(() => {
      enCours = null;
      studio.diffuser({ type: "statistiques", auteur: meta.auteur ?? "studio", message: "" });
    });
    return enCours.then(lire); // lu une fois le relevé terminé
  }

  async function relever(meta) {
    let s = await lireSecret();
    if (!s) throw refus("Aucun compte Instagram connecté. La personne le connecte dans la page Statistiques du studio.", 409);
    studio.diffuser({ type: "statistiques", auteur: meta.auteur ?? "studio", message: "" });
    try {
      s = await prolonger(s);
      const { jeton } = s;
      const profil = await lireProfil(jeton);
      const medias = await listerMedias(jeton, profil.id);
      const connues = new Map((await studio.lireCollection("stats-publications")).map((x) => [x.id, x]));
      const refusees = { FEED: new Set(), REELS: new Set(), compte: new Set() };

      const publications = [];
      let incomplet = null;
      for (const m of medias) {
        const ancien = connues.get(String(m.id));
        const reel = m.media_product_type === "REELS" || /\/reel\//.test(m.permalink ?? "");
        const quand = Date.parse(m.timestamp) || 0;
        let mesures = ancien?.mesures ?? {};
        let releve = ancien?.releve ?? null;
        if (!incomplet && (!releve || Date.now() - quand < SUIVIES)) {
          try {
            const type = reel ? "REELS" : "FEED";
            mesures = { ...mesures, ...(await mesurer(`${m.id}/insights`, jeton, MESURES[type], {}, refusees[type])) };
            releve = new Date().toISOString();
          } catch (e) {
            if (e.jetonRefuse) throw e;
            incomplet = e.message; // on garde ce qui est déjà relevé
          }
        }
        if (typeof m.like_count === "number") mesures = { ...mesures, jaime: m.like_count };
        if (typeof m.comments_count === "number") mesures = { ...mesures, commentaires: m.comments_count };
        publications.push({
          id: String(m.id), compte: profil.id, date: m.timestamp ?? "", type: reel ? "reel" : m.media_type === "CAROUSEL_ALBUM" ? "carrousel" : m.media_type === "VIDEO" ? "video" : "image",
          texte: m.caption ?? ancien?.texte ?? "", lien: /^https:\/\//.test(m.permalink ?? "") ? m.permalink : "",
          vignette: m.thumbnail_url ?? (m.media_type === "VIDEO" ? "" : m.media_url ?? ""), mesures, releve,
        });
      }

      const maintenant = Date.now();
      const compte = { id: `${profil.id}--${jourLocal()}`, compte: profil.id, jour: jourLocal(), releve: new Date().toISOString(), abonnes: profil.abonnes, suivis: profil.suivis, publications: profil.publications, periodes: {} };
      if (!incomplet) {
        try {
          for (const [cle, depuis, jusqua] of [["j7", 7, 0], ["j28", 28, 0], ["avant28", 56, 28]])
            compte.periodes[cle] = await periode(jeton, profil.id, maintenant - depuis * JOUR, maintenant - jusqua * JOUR, refusees.compte);
        } catch (e) {
          if (e.jetonRefuse) throw e;
          incomplet = e.message;
        }
      }

      // Le rapprochement avec les projets est refait à chaque relevé, sauf s'il a été choisi à la main
      const projets = await studio.textesProjets();
      // Seules les écritures attendent une sauvegarde en cours : les appels à Instagram, eux, ne la retardent pas
      await studio.ecriture(() => studio.modifierCollection("stats-publications", (liste) => {
        const par = new Map(liste.map((x) => [x.id, x]));
        for (const p of publications) {
          const a = par.get(p.id);
          par.set(p.id, { ...p, ...(a?.choisi ? { projet: a.projet, choisi: true } : {}) });
        }
        const toutes = [...par.values()];
        rapprocher(toutes, projets);
        return toutes.sort((a, b) => b.date.localeCompare(a.date));
      }, meta));
      await studio.ecriture(() => studio.modifierCollection("stats-compte", (liste) => {
        const a = liste.find((x) => x.id === compte.id);
        return [...liste.filter((x) => x.id !== compte.id), { ...compte, periodes: { ...a?.periodes, ...compte.periodes } }].sort((x, y) => x.jour.localeCompare(y.jour));
      }, meta));
      await majSecret(s, { compte: { id: profil.id, nom: profil.nom, titre: profil.titre, type: profil.type }, dernier: new Date().toISOString(), erreur: incomplet ? `Relevé incomplet. ${incomplet}` : "", jetonRefuse: false });
    } catch (e) {
      await majSecret(s, { erreur: e.message, jetonRefuse: !!e.jetonRefuse, essai: new Date().toISOString() });
      throw e;
    }
  }

  // Relevé automatique quand les chiffres ont vieilli : au lancement, puis tant que le studio tourne
  async function actualiserSiBesoin() {
    const s = await lireSecret();
    if (!s || s.jetonRefuse) return false;
    const dernier = Math.max(Date.parse(s.dernier ?? 0) || 0, Date.parse(s.essai ?? 0) || 0);
    if (Date.now() - dernier < FRAICHEUR) return false;
    await actualiser({ auteur: "studio" });
    return true;
  }

  // ---------- Lecture et rapprochement ----------

  async function lire() {
    const s = await lireSecret();
    const toutes = await studio.lireCollection("stats-publications");
    const historique = await studio.lireCollection("stats-compte");
    // Sans compte connecté, on montre les derniers chiffres relevés
    const id = s?.compte?.id ?? historique.at(-1)?.compte ?? toutes[0]?.compte ?? null;
    const projets = new Map((await studio.listeProjets()).map((p) => [p.slug, p]));
    return {
      connecte: !!s,
      enCours: !!enCours,
      ...(s ? { compte: s.compte, dernier: s.dernier ?? null, erreur: s.erreur ?? "", jetonRefuse: !!s.jetonRefuse, expire: s.expire, expirationEstimee: !!s.estimee, joursRestants: Math.max(0, Math.floor((Date.parse(s.expire) - Date.now()) / JOUR)) } : {}),
      historique: historique.filter((x) => x.compte === id),
      publications: toutes.filter((x) => x.compte === id).map((x) => {
        const p = x.projet && projets.get(x.projet);
        return { ...x, projet: p ? x.projet : null, ...(p ? { titreProjet: p.titre } : {}) };
      }),
    };
  }

  // La personne ou l'IA dit quel projet du studio correspond à une publication (« » = aucun,
  // null = rapprochement automatique). Le projet n'est pas modifié, publié ou non.
  async function lier(id, projet, meta) {
    if (projet && !studio.existe(projet)) throw refus(`Projet « ${projet} » introuvable.`, 404);
    const projets = await studio.textesProjets();
    let trouve = false;
    await studio.ecriture(() => studio.modifierCollection("stats-publications", (liste) => {
      const x = liste.find((p) => p.id === String(id));
      if (!x) return;
      trouve = true;
      if (projet === null) delete x.choisi, delete x.projet;
      else Object.assign(x, { projet: String(projet), choisi: true });
      rapprocher(liste, projets);
    }, meta));
    if (!trouve) throw refus(`Publication « ${id} » introuvable.`, 404);
    studio.diffuser({ type: "statistiques", auteur: meta.auteur ?? "inconnu", message: "" });
    return lire();
  }

  return { connecter, deconnecter, actualiser, actualiserSiBesoin, lire, lier };
}
