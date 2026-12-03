// Rendu des vidéos d'un projet (PUB-04) : Chrome photographie chaque image de film.html, puis les
// encode en H.264 (encodeur.js). Rien à installer, rien n'est envoyé sur Internet.
import { availableParallelism } from "node:os";
import { writeFile } from "node:fs/promises";
import { ouvrirNavigateur } from "./navigateur.mjs";

const AVANCE = 12; // images photographiées d'avance, au plus, par page
const TRANCHE = 3 * 2 ** 20; // le MP4 revient de Chrome par morceaux

// adresse : film.html avec ses options ; chemin(nom) : fichier d'une vidéo ; suivi(fait, total) ; arret() : vrai pour s'interrompre
export async function rendreVideos({ exe, profil, adresse, origine, taille, chemin, suivi = () => {}, arret = () => false }) {
  const nav = await ouvrirNavigateur(exe, profil);
  try {
    const nb = Math.max(1, Math.min(4, Math.floor(availableParallelism() / 3)));
    const pages = await Promise.all(Array.from({ length: nb }, () => nav.page(adresse, taille)));
    const atelier = await nav.page(`${origine}/encodeur.html`, { l: 320, h: 240 });
    await Promise.all([...pages, atelier].map((p) => p.attendrePret()));
    const { plan, deborde } = await pages[0].evaluer("({ plan: film.plan, deborde: film.deborde })");
    const compte = (v) => Math.round(v.duree * plan.ips);
    const total = plan.videos.reduce((a, v) => a + compte(v), 0);
    let fait = 0;
    const fichiers = [];
    for (const [k, v] of plan.videos.entries()) {
      const n = compte(v);
      await atelier.evaluer(`ouvrir(${JSON.stringify({ l: plan.l, h: plan.h, ips: plan.ips })})`);
      // Chaque page prend l'image suivante ; l'encodeur les reçoit dans l'ordre
      const pretes = new Map();
      let prochaine = 0, attendue = 0, reveil = [], echec = null;
      const reveiller = () => { const l = reveil; reveil = []; l.forEach((f) => f()); };
      const patienter = () => new Promise((r) => reveil.push(r));
      const photographier = async (p) => {
        while (prochaine < n && !echec) {
          if (prochaine - attendue >= AVANCE * nb) { await patienter(); continue; }
          if (arret()) throw Object.assign(new Error("Vidéo annulée."), { annulee: true });
          const i = prochaine++;
          await p.evaluer(`void film.placer(${k}, ${i / plan.ips})`);
          pretes.set(i, await p.photo({ optimizeForSpeed: true }));
          reveiller();
        }
      };
      const encoder = async () => {
        let avant = null;
        while (attendue < n && !echec) {
          if (!pretes.has(attendue)) { await patienter(); continue; }
          const image = pretes.get(attendue);
          pretes.delete(attendue++);
          await atelier.evaluer(`encodeur.ajouter(${image === avant ? "" : JSON.stringify(image)})`);
          avant = image;
          reveiller();
          if (++fait % 5 === 0 || fait === total) suivi(fait, total);
        }
      };
      const garder = (p) => p.catch((e) => { echec ??= e; reveiller(); });
      await Promise.all([...pages.map((p) => garder(photographier(p))), garder(encoder())]);
      if (echec) throw echec;
      const poids = await atelier.evaluer("finir()");
      const parts = [];
      for (let i = 0; i < poids; i += TRANCHE) parts.push(Buffer.from(await atelier.evaluer(`tranche(${i}, ${TRANCHE})`), "base64"));
      await writeFile(chemin(v.nom), Buffer.concat(parts));
      fichiers.push({ nom: v.nom, duree: v.duree, poids });
      // Image de couverture : la première diapo une fois en place
      if (plan.type === "reel") {
        await pages[0].evaluer(`void film.placer(${k}, ${Math.max(0, v.segments[0].fin - 0.05)})`);
        await writeFile(chemin("reel-couverture"), Buffer.from(await pages[0].photo(), "base64"));
      }
    }
    return { plan, deborde, fichiers };
  } finally {
    await nav.fermer();
  }
}

// Planche pour une IA : deux instants de chaque diapo (pendant l'entrée des textes, puis en place), 10 diapos au plus
export async function apercuVideo({ exe, profil, adresse }) {
  const nav = await ouvrirNavigateur(exe, profil);
  try {
    const p = await nav.page(adresse, { l: 1080, h: 1920 });
    await p.attendrePret();
    const plan = await p.evaluer("film.plan");
    const vues = plan.videos.flatMap((v, k) => v.segments.map((s) => ({ k, s }))).slice(0, 10);
    const l = 200, h = Math.round((plan.h / plan.l) * l);
    const images = [];
    for (const { k, s } of vues)
      for (const t of [Math.min(s.debut + 1.1, s.fin - 0.1), s.fin - 0.05]) {
        await p.evaluer(`void film.placer(${k}, ${t})`);
        images.push({ n: s.n, t, d: await p.photo({ quality: 85, clip: { x: 0, y: 0, width: plan.l, height: plan.h, scale: l / plan.l } }) });
      }
    const colonnes = Math.min(8, images.length), lignes = Math.ceil(images.length / 8);
    const q = await nav.page("about:blank", { l: colonnes * (l + 8) + 8, h: lignes * (h + 28) + 8 });
    const html = images.map((x) => `<figure style="margin:0"><figcaption style="height:20px">${x.n} · ${x.t.toFixed(1).replace(".", ",")} s</figcaption><img width="${l}" height="${h}" src="data:image/jpeg;base64,${x.d}"></figure>`).join("");
    await q.evaluer(`document.body.style.cssText = "margin:0;padding:8px;box-sizing:border-box;display:flex;flex-wrap:wrap;gap:8px;background:#333;color:#fff;font:600 13px sans-serif"; document.body.innerHTML = ${JSON.stringify(html)}; Promise.all([...document.images].map((i) => i.decode())).then(() => 1)`);
    return Buffer.from(await q.photo({ format: "png", quality: undefined }), "base64");
  } finally {
    await nav.fermer();
  }
}
