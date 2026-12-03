// Chrome sans interface, piloté par son protocole d'outils (CDP) pour les rendus qu'une simple ligne
// de commande ne sait pas faire : vidéos image par image (PUB-04) et bilan à hauteur variable (PUB-08).
// Les échanges passent par un tube et non par un port : rien d'autre sur l'ordinateur ne peut s'y connecter.
import { spawn } from "node:child_process";

export async function ouvrirNavigateur(exe, profil) {
  const proc = spawn(exe, ["--headless=new", "--disable-gpu", "--hide-scrollbars", "--mute-audio", "--no-first-run", "--disable-background-timer-throttling", "--disable-renderer-backgrounding", "--disable-backgrounding-occluded-windows", `--user-data-dir=${profil}`, "--remote-debugging-pipe", "about:blank"], { stdio: ["ignore", "ignore", "ignore", "pipe", "pipe"] });
  const [entree, sortie] = [proc.stdio[3], proc.stdio[4]];
  const attentes = new Map();
  let n = 0, morts = null, morceaux = [];
  const mourir = (e) => {
    morts ??= e;
    for (const a of attentes.values()) a.ko(morts);
    attentes.clear();
  };
  const fini = new Promise((r) => proc.once("close", r));
  proc.once("error", () => mourir(new Error("Chrome n'a pas pu démarrer.")));
  proc.once("exit", () => mourir(new Error("Chrome s'est arrêté pendant le rendu.")));
  entree.on("error", () => {});
  sortie.on("error", () => {});
  sortie.on("data", (d) => {
    let i;
    while ((i = d.indexOf(0)) >= 0) {
      const m = JSON.parse(Buffer.concat([...morceaux, d.subarray(0, i)]).toString("utf8"));
      morceaux = [];
      d = d.subarray(i + 1);
      const a = attentes.get(m.id);
      if (!a) continue;
      attentes.delete(m.id);
      if (m.error) a.ko(new Error(`Chrome : ${m.error.message}`));
      else a.ok(m.result);
    }
    if (d.length) morceaux.push(d);
  });
  const envoyer = (method, params = {}, sessionId) =>
    new Promise((ok, ko) => {
      if (morts) return ko(morts);
      attentes.set(++n, { ok, ko });
      entree.write(`${JSON.stringify({ id: n, method, params, ...(sessionId ? { sessionId } : {}) })}\0`);
    });

  return {
    async page(url, { l, h }) {
      const { targetId } = await envoyer("Target.createTarget", { url: "about:blank", width: l, height: h, newWindow: true });
      const { sessionId } = await envoyer("Target.attachToTarget", { targetId, flatten: true });
      const p = {
        cdp: (methode, params) => envoyer(methode, params, sessionId),
        // Évalue une expression (promesse attendue) et renvoie sa valeur
        async evaluer(expression) {
          const r = await p.cdp("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
          if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description?.split("\n")[0].replace(/^Error: /, "") ?? r.exceptionDetails.text);
          return r.result.value;
        },
        // La page annonce elle-même qu'elle est prête (data-pret) ou qu'elle a échoué (data-erreur)
        async attendrePret(delai = 45000) {
          const fin = Date.now() + delai;
          for (;;) {
            const d = await p.evaluer("({ ...document.body?.dataset })").catch(() => ({}));
            if (d.erreur) throw new Error(d.erreur);
            if (d.pret) return;
            if (Date.now() > fin) throw new Error("La page à photographier n'a pas fini de se charger.");
            await new Promise((r) => setTimeout(r, 50));
          }
        },
        photo: async (options = {}) => (await p.cdp("Page.captureScreenshot", { format: "jpeg", quality: 96, ...options })).data,
      };
      await p.cdp("Emulation.setDeviceMetricsOverride", { width: l, height: h, deviceScaleFactor: 1, mobile: false });
      await p.cdp("Page.navigate", { url });
      return p;
    },
    async fermer() {
      if (!morts) await Promise.race([envoyer("Browser.close").catch(() => {}), new Promise((r) => setTimeout(r, 3000))]);
      const tuer = setTimeout(() => proc.kill("SIGKILL"), 3000);
      await fini;
      clearTimeout(tuer);
    },
  };
}
