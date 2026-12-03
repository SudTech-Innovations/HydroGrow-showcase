// Statistiques Instagram (PUB-06) : lit le compte et range les résultats dans la bibliothèque.
// Lecture seule : rien n'est publié ni modifié sur Instagram.
//
// Deux sortes de jeton, reconnues à leur début :
//   « EAA… » connexion unifiée (la seule proposée aux nouvelles applications Meta), graph.facebook.com
//   sinon    connexion Instagram (applications plus anciennes), graph.instagram.com
//
// Instagram n'est appelé que si la personne clique sur « Connecter » (vérification du jeton) ou sur
// « Actualiser » (relevé). Rien ne part au lancement, à l'ouverture de la page ni à la demande d'une IA.
//
// Le jeton d'accès est un secret : il reste dans instagram/prive/ (hors git, hors sauvegardes) et
// n'est jamais renvoyé par l'API du studio. Les chiffres relevés vont dans
// bibliotheque/stats-*.json (dernier état) et releves/AAAA-MM-JJ_HHhMMmSS.json (un fichier complet par
// relevé, jamais réécrit) : hors git, mais compris dans les sauvegardes.
import { existsSync } from "node:fs";
import { chmod, mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { comparerReleves, rapprocher } from "./public/stats.js";

const VERSION = "v27.0";
const OFFICIELS = { instagram: "https://graph.instagram.com", unifie: "https://graph.facebook.com" };
// Un faux Instagram pour les essais, accepté seulement sur cet ordinateur : le jeton n'ira nulle part ailleurs
const essai = process.env.INSTAGRAM_API ?? "";
const ESSAI = /^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(essai) ? essai : "";
const modeDe = (jeton) => (jeton.startsWith("EAA") ? "unifie" : "instagram");

const JOUR = 864e5;
const VALIDITE = 60 * JOUR; // durée d'un jeton long
const MAX_PUBLICATIONS = 200;
// Publications relevées à chaque fois, puis une fois par semaine, puis plus du tout (dernier relevé gardé)
const RECENTES = 30 * JOUR, SUIVIES = 90 * JOUR, SEMAINE = 7 * JOUR;

// Ménager le compte : peu de demandes, l'une après l'autre, et un arrêt bien avant les limites d'Instagram
const MAX_APPELS = 200; // par relevé
const USAGE_MAX = 75; // % de la limite annoncée par Instagram
const PAUSE = ESSAI ? 0 : 250; // ms entre deux demandes
const DELAI = 15 * 6e4; // entre deux relevés : Instagram ne compte pas plus vite
const ATTENTE_LIMITE = 60; // minutes, quand Instagram demande de patienter
const MAX_VIGNETTES = 60; // par relevé

export const NOM_RELEVE = /^\d{4}-\d\d-\d\d_\d\dh\d\dm\d\d(-\d+)?\.json$/;

const CHAMPS_COMPTE = "user_id,username,name,account_type,followers_count,follows_count,media_count";
const CHAMPS_COMPTE_UNIFIE = "username,name,followers_count,follows_count,media_count";
const CHAMPS_MEDIA_SIMPLES = "id,media_type,timestamp,permalink,like_count,comments_count,thumbnail_url,media_url";
const CHAMPS_MEDIA = `${CHAMPS_MEDIA_SIMPLES},media_product_type,caption,children{id}`;
const MESURES = {
  FEED: ["reach", "views", "likes", "comments", "saved", "shares", "total_interactions", "reposts", "follows", "profile_visits", "profile_activity"],
  REELS: ["reach", "views", "likes", "comments", "saved", "shares", "total_interactions", "reposts", "ig_reels_avg_watch_time", "ig_reels_video_view_total_time", "reels_skip_rate"],
  STORY: ["reach", "views", "replies", "shares", "total_interactions", "reposts", "follows", "profile_visits", "profile_activity", "navigation", "link_clicks"],
};
const MESURES_COMPTE = ["reach", "views", "accounts_engaged", "total_interactions", "likes", "comments", "saves", "shares", "replies", "reposts", "profile_links_taps"];
// Nom Instagram → nom dans le studio
const NOMS = {
  reach: "portee", views: "vues", likes: "jaime", comments: "commentaires", saved: "enregistrements", saves: "enregistrements", shares: "partages", total_interactions: "interactions", reposts: "republications",
  follows: "abonnements", profile_visits: "visitesProfil", profile_activity: "actionsProfil", accounts_engaged: "comptesEngages", profile_links_taps: "clicsLiens", replies: "reponses", navigation: "navigation", link_clicks: "clicsLien",
  ig_reels_avg_watch_time: "dureeMoyenneMs", ig_reels_video_view_total_time: "dureeTotaleMs", reels_skip_rate: "tauxPassage",
};
// Mesures dont le détail est demandé seulement quand leur total n'est pas nul
const DETAILS = { actionsProfil: ["profile_activity", "action_type"], navigation: ["navigation", "story_navigation_action_type"] };
const PERIODES = { j7: [7, 0], j28: [28, 0], avant28: [56, 28] };
const SEUIL_PUBLIC = 100; // abonnés en dessous desquels Instagram ne décrit pas le public

const pause = (ms) => new Promise((f) => setTimeout(f, ms));
const jourLocal = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

const nomReleve = (d) => `${jourLocal(d)}_${[[d.getHours(), "h"], [d.getMinutes(), "m"], [d.getSeconds(), ""]].map(([n, u]) => String(n).padStart(2, "0") + u).join("")}`;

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

  // Demandes du relevé en cours, et part de la limite déjà utilisée d'après Instagram
  let suivi = { appels: 0, usage: 0, attente: 0 };
  function lireUsage(entetes) {
    for (const nom of ["x-app-usage", "x-business-use-case-usage"]) {
      let v;
      try { v = JSON.parse(entetes.get(nom) ?? "null"); } catch { continue; }
      for (const x of nom === "x-app-usage" ? [v ?? {}] : Object.values(v ?? {}).flat()) {
        suivi.usage = Math.max(suivi.usage, ...[x.call_count, x.total_time, x.total_cputime].map((n) => Number(n) || 0));
        suivi.attente = Math.max(suivi.attente, Number(x.estimated_time_to_regain_access) || 0);
      }
    }
  }

  async function appeler(chemin, jeton, params = {}, { sansVersion = false } = {}) {
    if (suivi.appels >= MAX_APPELS) throw Object.assign(new Error(`Le studio s'est arrêté à ${MAX_APPELS} demandes pour ménager le compte. Le prochain relevé continuera.`), { code: 429, arret: true });
    if (suivi.usage >= USAGE_MAX) throw Object.assign(new Error("Le studio s'est arrêté avant la limite de demandes d'Instagram. Réessayez dans une heure."), { code: 429, arret: true, limite: true });
    if (suivi.appels++) await pause(PAUSE);
    const url = new URL(`${ESSAI || OFFICIELS[modeDe(jeton)]}${sansVersion ? "" : `/${VERSION}`}/${chemin}`);
    for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
    url.searchParams.set("access_token", jeton);
    let r, d;
    try {
      r = await fetch(url, { signal: AbortSignal.timeout(20000) });
      lireUsage(r.headers);
      d = await r.json();
    } catch {
      // Le message d'origine peut citer l'adresse, donc le jeton : on ne le reprend pas
      throw Object.assign(new Error("Instagram n'a pas répondu. Vérifiez la connexion à Internet."), { code: 502, reseau: true });
    }
    if (r.ok && !d.error) return d;
    const e = d.error ?? {};
    const message = String(e.message ?? `erreur ${r.status}`).split(jeton).join("…").slice(0, 300);
    const jetonRefuse = e.code === 190;
    const limite = r.status === 429 || [4, 17, 32, 613].includes(e.code) || (e.code >= 80000 && e.code < 80100);
    // Le code 10 sert aussi aux stories vues par moins de 5 personnes : là, ce n'est pas un problème d'autorisation
    const sansDroit = (e.code === 3 || e.code === 10 || (e.code >= 200 && e.code < 300)) && !/viewers/i.test(message);
    throw Object.assign(new Error(jetonRefuse ? "Instagram refuse le jeton : il a expiré ou a été retiré. Générez-en un nouveau et reconnectez le compte." : limite ? "Instagram demande de patienter : trop de demandes. Réessayez dans une heure." : `Instagram a refusé la demande : ${message}`), { code: jetonRefuse ? 401 : limite ? 429 : 502, jetonRefuse, limite, sansDroit, instagram: { code: e.code ?? r.status, sousCode: e.error_subcode ?? null, message } });
  }
  // Erreur qui concerne tout le relevé, et pas seulement la mesure demandée
  const bloquante = (e) => e.jetonRefuse || e.limite || e.reseau || e.arret;

  const resumeProfil = (id, d) => ({ id, nom: d.username, titre: d.name ?? "", type: d.account_type ?? "", abonnes: d.followers_count ?? null, suivis: d.follows_count ?? null, publications: d.media_count ?? null });

  // Avec la connexion unifiée, « me » désigne un utilisateur système et non le compte : on demande
  // les comptes Instagram confiés au jeton, et on garde celui déjà suivi s'il y en a plusieurs
  async function lireProfilUnifie(jeton, voulu) {
    try {
      const comptes = (await appeler("me/assigned_instagram_accounts", jeton, { fields: "id,username" })).data ?? [];
      const compte = comptes.find((c) => String(c.id) === voulu) ?? comptes[0];
      if (!compte) throw refus("Ce jeton ne donne accès à aucun compte Instagram : refaites « Generate token » en choisissant le compte.", 502);
      const d = await appeler(String(compte.id), jeton, { fields: CHAMPS_COMPTE_UNIFIE });
      return resumeProfil(String(compte.id), { ...compte, ...d });
    } catch (e) {
      if (!bloquante(e)) e.message += " Vérifiez que la configuration Meta contient instagram_basic et instagram_manage_insights.";
      throw e;
    }
  }

  async function lireProfil(jeton, voulu) {
    if (modeDe(jeton) === "unifie") return lireProfilUnifie(jeton, voulu);
    let d = await appeler("me", jeton, { fields: CHAMPS_COMPTE });
    if (Array.isArray(d.data)) d = d.data[0] ?? {};
    const id = String(d.user_id ?? d.id ?? "");
    if (!id || !d.username) throw refus("Instagram n'a pas renvoyé le compte : générez un nouveau jeton.", 502);
    return resumeProfil(id, d);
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
  // { mesure: { valeur du découpage: nombre } }
  const decoupages = (d) => {
    const out = {};
    for (const x of d.data ?? [])
      for (const b of x.total_value?.breakdowns ?? [])
        for (const l of b.results ?? []) (out[NOMS[x.name] ?? x.name] ??= {})[(l.dimension_values ?? []).join(" / ")] = l.value;
    return out;
  };

  // Ce que le relevé sait des refus d'Instagram
  //   refusees : par type, les mesures à ne plus demander ; detaillees : types déjà repris mesure par mesure
  //   refus : pour le fichier du relevé ; recu : une mesure au moins est arrivée ; sansDroit : inutile d'insister
  const noter = (bilan, quoi, e) => {
    bilan.motif ||= e.message;
    if (!bilan.refus.some((x) => x.quoi === quoi && x.message === e.message)) bilan.refus.push({ quoi, ...(e.instagram ?? {}), message: e.message });
    if (e.sansDroit) bilan.sansDroit = true;
  };

  // Instagram refuse toute la demande quand une seule mesure ne convient pas. On les reprend alors une
  // à une, mais une seule fois par type et par relevé : les suivantes profitent de ce qu'on a appris.
  async function mesurer(chemin, jeton, type, params, bilan) {
    const refusees = (bilan.refusees[type] ??= new Set());
    const demander = async (mesures) => {
      const out = valeurs(await appeler(chemin, jeton, { ...params, metric: mesures.join(",") }));
      if (Object.keys(out).length) bilan.recu = true;
      return out;
    };
    const voulues = (type === "compte" ? MESURES_COMPTE : MESURES[type]).filter((m) => !refusees.has(m));
    if (!voulues.length || bilan.sansDroit) return null;
    try { return await demander(voulues); }
    catch (e) {
      if (bloquante(e)) throw e;
      noter(bilan, type, e);
      // Publication d'avant le compte professionnel, ou story trop peu vue : aucune mesure n'existe
      const aucune = e.instagram?.sousCode === 2108006 || /viewers/i.test(e.message);
      if (e.sansDroit || aucune || bilan.detaillees.has(type)) return null;
    }
    bilan.detaillees.add(type);
    const out = {}, echecs = [];
    for (const m of voulues) {
      try { Object.assign(out, await demander([m])); }
      catch (e) {
        if (bloquante(e)) throw e;
        noter(bilan, `${type} : ${m}`, e);
        if (e.sansDroit) return null;
        echecs.push(m);
      }
    }
    // Si tout échoue, c'est la publication qui ne donne rien, pas les mesures
    if (echecs.length === voulues.length) return null;
    for (const m of echecs) refusees.add(m);
    return out;
  }

  // Complément facultatif : son refus n'arrête pas le relevé
  async function complement(bilan, quoi, fn) {
    if (bilan.sansDroit) return null;
    try { return await fn(); }
    catch (e) {
      if (bloquante(e)) throw e;
      noter(bilan, quoi, e);
      return null;
    }
  }

  const bornes = (maintenant, depuis, jusqua) => ({ since: Math.floor((maintenant - depuis * JOUR) / 1000), until: Math.floor((maintenant - jusqua * JOUR) / 1000) });

  // Totaux par période, puis découpages, portée jour par jour et description du public
  async function releverCompte(jeton, profil, bilan, compte) {
    const maintenant = Date.now(), chemin = `${profil.id}/insights`;
    const total = { period: "day", metric_type: "total_value" };
    for (const [cle, [depuis, jusqua]] of Object.entries(PERIODES)) compte.periodes[cle] = (await mesurer(chemin, jeton, "compte", { ...total, ...bornes(maintenant, depuis, jusqua) }, bilan)) ?? {};
    const j28 = compte.periodes.j28;
    if (!Object.keys(j28).length) return;
    const mois = bornes(maintenant, 28, 0);
    const decouper = (cle, metric, breakdown, params = { ...total, ...mois }) =>
      complement(bilan, `compte : ${metric} par ${breakdown}`, async () => {
        const d = decoupages(await appeler(chemin, jeton, { ...params, metric, breakdown }));
        if (Object.keys(d).length) compte.details[cle] = { ...compte.details[cle], ...d };
      });
    await decouper("parFormat", "reach,views,total_interactions,likes,comments,saves,shares", "media_product_type");
    await decouper("parAbonnement", "reach", "follow_type");
    await decouper("parAbonnement", "views", "follow_type");
    if (j28.clicsLiens) await decouper("parBouton", "profile_links_taps", "contact_button_type");
    await complement(bilan, "compte : portée par jour", async () => {
      const d = await appeler(chemin, jeton, { metric: "reach", period: "day", metric_type: "time_series", ...mois });
      // Instagram date la fin de chaque journée, au petit matin du lendemain
      compte.porteeParJour = (d.data?.[0]?.values ?? []).filter((x) => typeof x.value === "number" && x.end_time).map((x) => ({ jour: new Date(Date.parse(x.end_time) - JOUR / 2).toISOString().slice(0, 10), portee: x.value }));
    });
    if ((profil.abonnes ?? 0) < SEUIL_PUBLIC) return;
    await decouper("abonnements", "follows_and_unfollows", "follow_type");
    for (const b of ["age", "gender", "city", "country"])
      for (const [cle, metric] of [["publicAbonne", "follower_demographics"], ["publicEngage", "engaged_audience_demographics"]])
        await complement(bilan, `${metric} par ${b}`, async () => {
          const d = decoupages(await appeler(chemin, jeton, { metric, period: "lifetime", metric_type: "total_value", timeframe: "this_month", breakdown: b }));
          if (d[metric]) compte.details[cle] = { ...compte.details[cle], [b]: d[metric] };
        });
  }

  // ---------- Jeton ----------

  // Un jeton de la connexion Instagram se prolonge de 60 jours, au plus tôt 24 heures après sa création.
  // Celui de la connexion unifiée dure ce que dit sa configuration chez Meta : rien à prolonger.
  async function prolonger(s) {
    if (modeDe(s.jeton) === "unifie" || Date.now() - Date.parse(s.renouvele) < JOUR) return s;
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
    if (!/^[A-Za-z0-9_\-.|]{20,2000}$/.test(jeton)) throw refus("Ce texte ne ressemble pas à un jeton d'accès : copiez-le en entier depuis le tableau de bord Meta.");
    await enCours?.catch(() => {});
    suivi = { appels: 0, usage: 0, attente: 0 };
    const profil = await lireProfil(jeton);
    const maintenant = new Date().toISOString();
    await ecrireSecret({ jeton, compte: { id: profil.id, nom: profil.nom }, connecte: maintenant, renouvele: maintenant, ...(modeDe(jeton) === "unifie" ? {} : { expire: new Date(Date.now() + VALIDITE).toISOString(), estimee: true }) });
    studio.diffuser({ type: "statistiques", auteur: "humain", message: "" });
    return lire(); // aucun relevé ici : il attend un clic sur « Actualiser »
  }
  async function deconnecter(meta) {
    if (meta.auteur !== "humain") throw refus("Seule la personne déconnecte le compte Instagram.", 403);
    await rm(FICHIER, { force: true });
    studio.diffuser({ type: "statistiques", auteur: "humain", message: "" });
    return lire();
  }

  // ---------- Relevé ----------

  let enCours = null;
  async function actualiser(meta = {}) {
    if (meta.auteur !== "humain") throw refus("Seule la personne lance un relevé, avec « Actualiser » dans la page Statistiques : chaque relevé interroge son compte Instagram.", 403);
    if (!enCours) {
      const prochain = Date.parse((await lireSecret())?.prochain ?? 0) || 0;
      if (Date.now() < prochain) throw refus(`Pour ménager le compte, le prochain relevé sera possible à ${new Date(prochain).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}.`, 429);
    }
    enCours ??= relever(meta).finally(() => {
      enCours = null;
      studio.diffuser({ type: "statistiques", auteur: "humain", message: "" });
    });
    await enCours;
    return lire(); // lu une fois le relevé terminé
  }

  const typeDe = (m) => (m.media_product_type === "STORY" ? "STORY" : m.media_product_type === "REELS" || /\/reel\//.test(m.permalink ?? "") ? "REELS" : "FEED");
  const FORMATS_IG = { CAROUSEL_ALBUM: "carrousel", VIDEO: "video" };

  async function releverPublication(m, ancien, jeton, bilan, profil) {
    const type = typeDe(m), age = Date.now() - (Date.parse(m.timestamp) || 0);
    const p = {
      id: String(m.id), compte: profil.id, date: m.timestamp ?? "", type: type === "STORY" ? "story" : type === "REELS" ? "reel" : FORMATS_IG[m.media_type] ?? "image",
      texte: m.caption ?? ancien?.texte ?? "", lien: /^https:\/\//.test(m.permalink ?? "") ? m.permalink : "",
      diapos: m.children?.data?.length ?? ancien?.diapos ?? (m.media_type === "CAROUSEL_ALBUM" ? null : 1),
      mesures: { ...ancien?.mesures }, details: { ...ancien?.details }, releve: ancien?.releve ?? null,
    };
    if (typeof m.like_count === "number") p.mesures.jaime = m.like_count;
    if (typeof m.comments_count === "number") p.mesures.commentaires = m.comments_count;
    const vieux = Date.now() - (Date.parse(p.releve) || 0);
    if (bilan.arret || !(age < RECENTES || !p.releve || (age < SUIVIES && vieux > SEMAINE))) return p;
    try {
      const d = await mesurer(`${m.id}/insights`, jeton, type, {}, bilan);
      if (d && Object.keys(d).length) {
        const { jaime, commentaires } = p.mesures;
        // Les compteurs de la publication sont plus à jour que les mesures
        p.mesures = { ...p.mesures, ...d, ...(jaime != null ? { jaime } : {}), ...(commentaires != null ? { commentaires } : {}) };
        p.releve = new Date().toISOString();
        for (const [cle, [metric, breakdown]] of Object.entries(DETAILS))
          if (d[cle]) await complement(bilan, `${metric} par ${breakdown}`, async () => Object.assign(p.details, decoupages(await appeler(`${m.id}/insights`, jeton, { metric, breakdown }))));
      }
    } catch (e) {
      if (e.jetonRefuse) throw e;
      arreter(bilan, e); // on garde ce qui est déjà relevé
    }
    return p;
  }
  const arreter = (bilan, e) => {
    bilan.arret ||= e.message;
    if (e.limite) bilan.limite = true;
  };

  // Les adresses d'images d'Instagram expirent : une copie évite aussi de les recharger à chaque affichage
  const fichierVignette = (id) => join(DOSSIERS.releves, "vignettes", `${id}.jpg`);
  async function copierVignettes(medias) {
    let n = 0;
    for (const m of medias) {
      const id = String(m.id), brut = m.thumbnail_url ?? (m.media_type === "VIDEO" ? "" : m.media_url ?? "");
      if (!/^\d+$/.test(id) || existsSync(fichierVignette(id)) || n >= MAX_VIGNETTES) continue;
      try {
        const u = new URL(brut);
        if (!(ESSAI && u.origin === ESSAI) && !(u.protocol === "https:" && /\.(cdninstagram\.com|fbcdn\.net)$/.test(u.hostname))) continue;
        n++;
        const r = await fetch(u, { signal: AbortSignal.timeout(15000), redirect: "error" });
        if (!r.ok || !/^image\/jpeg/.test(r.headers.get("content-type") ?? "")) continue;
        const d = Buffer.from(await r.arrayBuffer());
        if (d.length > 5e6) continue;
        await studio.ecriture(async () => {
          await mkdir(join(DOSSIERS.releves, "vignettes"), { recursive: true });
          await writeFile(fichierVignette(id), d);
        });
      } catch {} // la publication s'affiche sans image
    }
  }

  // ---------- Fichiers de relevé ----------

  async function ecrireReleve(r) {
    const d = new Date(r.releve), base = nomReleve(d);
    await mkdir(DOSSIERS.releves, { recursive: true });
    let nom = `${base}.json`;
    for (let i = 2; existsSync(join(DOSSIERS.releves, nom)); i++) nom = `${base}-${i}.json`;
    await writeFile(join(DOSSIERS.releves, nom), JSON.stringify({
      type: "releve-instagram", format: 1, releve: r.releve, jour: jourLocal(d), heure: d.toLocaleTimeString("fr-FR"), fuseau: Intl.DateTimeFormat().resolvedOptions().timeZone, ...r,
    }, null, 2) + "\n", { flag: "wx" });
    return nom;
  }
  const pourReleve = (x, projets, quand) => {
    const p = projets.find((y) => y.slug === x.projet);
    const { compte, vignette, projet, choisi, ...reste } = x;
    return { ...reste, ageHeures: x.date ? Math.round((Date.parse(quand) - Date.parse(x.date)) / 36e5) : null, projet: p ? (({ legende, ...y }) => y)(p) : null };
  };

  // Un fichier de relevé ne change jamais : on n'en garde en mémoire que ce qui sert aux comparaisons
  const memoire = new Map();
  async function lireReleves(compte) {
    const noms = (await readdir(DOSSIERS.releves).catch(() => [])).filter((n) => NOM_RELEVE.test(n)).sort((a, b) => a.localeCompare(b, "fr", { numeric: true }));
    for (const n of memoire.keys()) if (!noms.includes(n)) memoire.delete(n);
    for (const nom of noms) {
      if (memoire.has(nom)) continue;
      const r = await readFile(join(DOSSIERS.releves, nom), "utf8").then(JSON.parse).catch(() => null);
      if (!r?.releve || !Array.isArray(r.publications)) continue;
      memoire.set(nom, {
        nom, releve: r.releve, compte: r.compte?.id, complet: !!r.complet, appels: r.appels ?? 0, abonnes: r.compte?.abonnes ?? null, porteeParJour: r.porteeParJour ?? [],
        publications: r.publications.map((x) => ({ id: x.id, date: x.date, mesures: x.mesures ?? {} })),
      });
    }
    return [...memoire.values()].filter((r) => r.compte === compte).sort((a, b) => a.releve.localeCompare(b.releve));
  }
  async function lireReleve(nom) {
    if (!NOM_RELEVE.test(String(nom))) throw refus("Nom de relevé invalide.");
    return readFile(join(DOSSIERS.releves, nom), "utf8").then(JSON.parse).catch(() => { throw refus(`Relevé « ${nom} » introuvable.`, 404); });
  }

  // Les chiffres d'avant les fichiers de relevé deviennent le premier : sans lui, ils seraient écrasés
  async function garderAnciens(projets) {
    if ((await readdir(DOSSIERS.releves).catch(() => [])).some((n) => NOM_RELEVE.test(n))) return;
    const c = (await studio.lireCollection("stats-compte")).at(-1);
    if (!c?.releve) return;
    const publications = (await studio.lireCollection("stats-publications")).filter((x) => x.compte === c.compte);
    const { id, compte, jour, releve, abonnes, suivis, publications: nombre, periodes, ...reste } = c;
    await studio.ecriture(() => ecrireReleve({ releve, complet: false, reconstitue: true, erreur: "", appels: 0, refus: [], compte: { id: compte, abonnes, suivis, publications: nombre }, periodes: Object.fromEntries(Object.entries(periodes ?? {}).map(([k, mesures]) => [k, { mesures }])), ...reste, publications: publications.map((x) => pourReleve(x, projets, releve)) }));
  }

  async function relever(meta) {
    let s = await lireSecret();
    if (!s) throw refus("Aucun compte Instagram connecté. La personne le connecte dans la page Statistiques du studio.", 409);
    suivi = { appels: 0, usage: 0, attente: 0 };
    studio.diffuser({ type: "statistiques", auteur: "humain", message: "" });
    const plusTard = (minutes) => new Date(Date.now() + minutes * 6e4).toISOString();
    try {
      const projets = await studio.textesProjets();
      await garderAnciens(projets);
      s = await prolonger(s);
      const { jeton } = s;
      const profil = await lireProfil(jeton, s.compte?.id);
      const connues = new Map((await studio.lireCollection("stats-publications")).map((x) => [x.id, x]));
      // Mesures qu'Instagram a refusées ces 7 derniers jours : inutile de les redemander à chaque fois
      const retenues = Date.now() - (Date.parse(s.refuseesLe) || 0) < SEMAINE ? s.refusees ?? {} : {};
      const bilan = { recu: false, motif: "", refus: [], sansDroit: false, arret: "", limite: false, detaillees: new Set(), refusees: Object.fromEntries(Object.entries(retenues).map(([k, l]) => [k, new Set(l)])) };
      const medias = await listerMedias(jeton, profil.id);
      // Les stories ne sont lisibles que pendant leurs 24 heures en ligne
      const stories = await complement(bilan, "stories", async () => (await appeler(`${profil.id}/stories`, jeton, { fields: `${CHAMPS_MEDIA_SIMPLES},media_product_type,caption` })).data ?? []).catch((e) => {
        if (e.jetonRefuse) throw e;
        arreter(bilan, e);
      });
      bilan.sansDroit = false; // ce refus-là ne dit rien des mesures
      bilan.motif = "";
      const tous = [...(stories ?? []).filter((x) => x.timestamp).map((x) => ({ ...x, media_product_type: "STORY" })), ...medias];

      const compte = { id: `${profil.id}--${jourLocal()}`, compte: profil.id, jour: jourLocal(), releve: new Date().toISOString(), abonnes: profil.abonnes, suivis: profil.suivis, publications: profil.publications, periodes: {}, details: {}, porteeParJour: [] };
      // Le compte d'abord : il coûte peu, et un arrêt en route ne doit pas le priver de ses totaux
      if (!bilan.arret) try { await releverCompte(jeton, profil, bilan, compte); }
      catch (e) {
        if (e.jetonRefuse) throw e;
        arreter(bilan, e);
      }
      const publications = [];
      for (const m of tous) publications.push(await releverPublication(m, connues.get(String(m.id)), jeton, bilan, profil));
      await copierVignettes(tous);

      // Aucune mesure reçue : sans ce message, il n'y aurait que des tirets sans explication
      const muet = !bilan.arret && !bilan.recu && tous.length
        ? `Portée et vues indisponibles. ${(bilan.motif || "Instagram a répondu sans donner de mesure").replace(/\.?$/, ".")}${modeDe(jeton) === "unifie" ? " Vérifiez que la configuration Meta contient instagram_manage_insights, puis générez un nouveau jeton." : ""}`
        : "";
      const erreur = bilan.arret ? `Relevé incomplet. ${bilan.arret}` : muet;

      // Seules les écritures attendent une sauvegarde en cours : les appels à Instagram, eux, ne la retardent pas
      await studio.ecriture(async () => {
        // Le rapprochement avec les projets est refait à chaque relevé, sauf s'il a été choisi à la main
        const toutes = await studio.modifierCollection("stats-publications", (liste) => {
          const par = new Map(liste.map((x) => [x.id, x]));
          for (const p of publications) {
            const a = par.get(p.id);
            par.set(p.id, { ...p, ...(a?.choisi ? { projet: a.projet, choisi: true } : {}) });
          }
          return rapprocher([...par.values()], projets).sort((a, b) => b.date.localeCompare(a.date));
        }, meta);
        const { id, compte: _, jour, releve, abonnes, suivis, publications: nombre, periodes, ...reste } = compte;
        const maintenant = Date.parse(releve);
        await ecrireReleve({
          releve, complet: !erreur, erreur, appels: suivi.appels, usageLimite: suivi.usage, refus: bilan.refus,
          compte: { id: profil.id, nom: profil.nom, titre: profil.titre, type: profil.type, abonnes, suivis, publications: nombre },
          periodes: Object.fromEntries(Object.entries(periodes).map(([k, mesures]) => [k, { depuis: new Date(maintenant - PERIODES[k][0] * JOUR).toISOString(), jusqua: new Date(maintenant - PERIODES[k][1] * JOUR).toISOString(), mesures }])),
          ...reste,
          publications: toutes.filter((x) => x.compte === profil.id).map((x) => pourReleve(x, projets, releve)),
        });
        // Un point par jour pour la courbe des abonnés ; le détail est dans les fichiers de relevé
        const { porteeParJour, ...duJour } = compte;
        await studio.modifierCollection("stats-compte", (liste) => {
          const a = liste.find((x) => x.id === compte.id);
          return [...liste.filter((x) => x.id !== compte.id), { ...duJour, periodes: { ...a?.periodes, ...Object.fromEntries(Object.entries(periodes).filter(([, v]) => Object.keys(v).length)) } }].sort((x, y) => x.jour.localeCompare(y.jour));
        }, meta);
      });
      const refusees = Object.fromEntries(Object.entries(bilan.refusees).filter(([, v]) => v.size).map(([k, v]) => [k, [...v]]));
      await majSecret(s, {
        compte: { id: profil.id, nom: profil.nom, titre: profil.titre, type: profil.type }, dernier: new Date().toISOString(), erreur, jetonRefuse: false,
        prochain: plusTard(bilan.limite ? Math.max(ATTENTE_LIMITE, suivi.attente) : DELAI / 6e4),
        refusees, refuseesLe: Object.keys(retenues).length ? s.refuseesLe : new Date().toISOString(),
      });
    } catch (e) {
      await majSecret(s, { erreur: e.message, jetonRefuse: !!e.jetonRefuse, ...(e.limite ? { prochain: plusTard(Math.max(ATTENTE_LIMITE, suivi.attente)) } : {}) });
      throw e;
    }
  }

  // ---------- Lecture et rapprochement ----------

  async function lire() {
    const s = await lireSecret();
    const toutes = await studio.lireCollection("stats-publications");
    const historique = await studio.lireCollection("stats-compte");
    // Sans compte connecté, on montre les derniers chiffres relevés
    const id = s?.compte?.id ?? historique.at(-1)?.compte ?? toutes[0]?.compte ?? null;
    const projets = new Map((await studio.listeProjets()).map((p) => [p.slug, p]));
    const releves = await lireReleves(id);
    const avant = new Map((releves.at(-2)?.publications ?? []).map((x) => [x.id, x.mesures]));
    return {
      connecte: !!s,
      enCours: !!enCours,
      ...(s ? { compte: s.compte, dernier: s.dernier ?? null, prochain: Date.parse(s.prochain) > Date.now() ? s.prochain : null, erreur: s.erreur ?? "", jetonRefuse: !!s.jetonRefuse, ...(s.expire ? { expire: s.expire, expirationEstimee: !!s.estimee, joursRestants: Math.max(0, Math.floor((Date.parse(s.expire) - Date.now()) / JOUR)) } : {}) } : {}),
      historique: historique.filter((x) => x.compte === id),
      // Du plus récent au plus ancien, chacun comparé au précédent
      releves: releves.map(({ publications, porteeParJour, compte, ...r }, i) => ({ ...r, publications: publications.length, ...(i ? { depuis: releves[i - 1].releve, gains: comparerReleves(releves[i - 1], releves[i]) } : {}) })).reverse(),
      porteeParJour: releves.findLast((r) => r.porteeParJour.length)?.porteeParJour ?? [],
      publications: toutes.filter((x) => x.compte === id).map((x) => {
        const p = x.projet && projets.get(x.projet);
        return {
          ...x, projet: p ? x.projet : null, vignette: existsSync(fichierVignette(x.id)) ? `/api/statistiques/vignette?id=${x.id}` : "",
          ...(p ? { titreProjet: p.titre, groupe: p.groupe, couverture: p.apercu?.modele ?? "" } : {}),
          ...(avant.has(x.id) ? { avant: avant.get(x.id) } : {}), // au relevé précédent
        };
      }),
    };
  }

  // Pour le bilan mensuel (PUB-08) : ce que lit la page, plus la portée par jour de chaque relevé
  async function pourBilan() {
    const s = await lire();
    const id = s.compte?.id ?? s.historique.at(-1)?.compte ?? null;
    return { ...s, relevesComplets: (await lireReleves(id)).map(({ releve, porteeParJour }) => ({ releve, porteeParJour })) };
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

  const vignette = (id) => (/^\d+$/.test(String(id)) && existsSync(fichierVignette(id)) ? fichierVignette(id) : null);
  return { connecter, deconnecter, actualiser, lire, lier, pourBilan, lireReleve, vignette };
}
