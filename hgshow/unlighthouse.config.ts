import { readFileSync } from "node:fs";
import { defineUnlighthouseConfig } from "unlighthouse/config";

// Analyse Lighthouse du site construit, servi par « npm run preview » (voir README.md)

// Les pages du sitemap : celles que la recherche doit trouver. Ses adresses visent
// hydrogrow.fr, seul le chemin est gardé pour analyser la version locale.
const sitemap = readFileSync(new URL("./dist/sitemap-0.xml", import.meta.url), "utf-8");
const pages = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(([, url]) => new URL(url).pathname);

const desktop = process.argv.includes("--desktop");

export default defineUnlighthouseConfig({
  site: "http://localhost:4321",
  // Un tableau, pas une fonction : Unlighthouse 0.20 ignore une fonction sans argument
  urls: pages,
  scanner: { device: "mobile" },
  // Ralentissement standard de Lighthouse. L'option « throttle » d'Unlighthouse 0.20 ne convient pas :
  // elle ne ralentit pas le processeur et simule un réseau mobile même avec --desktop
  lighthouseOptions: {
    // Script de statistiques fourni par Vercel : il n'existe qu'en ligne, son erreur 404 fausserait le score
    blockedUrlPatterns: ["*/_vercel/insights/*"],
    throttlingMethod: "simulate",
    throttling: desktop
      ? { rttMs: 40, throughputKbps: 10240, cpuSlowdownMultiplier: 1 }
      : { rttMs: 150, throughputKbps: 1638.4, cpuSlowdownMultiplier: 4 },
  },
  // Une page à la fois : à plusieurs, elles se disputent le processeur et le temps de blocage devient faux
  puppeteerClusterOptions: { maxConcurrency: 1 },
});
