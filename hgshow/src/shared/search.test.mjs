import assert from "node:assert/strict";
import { test } from "node:test";
import { createSearch, distance } from "./search.ts";

const doc = (slug, title, extra = {}) => ({ slug, title, tags: [], description: "", body: "", ...extra });

const search = createSearch([
  doc("temperature", "Pourquoi surveiller la température de l’eau"),
  doc("pompe", "Panne de pompe : la culture en danger", { body: "Sans pompe, l’eau ne circule plus." }),
  doc("algues", "Algues : les comprendre et les éviter", { tags: ["eau"] }),
  doc("ph", "Le pH en hydroponie", { tags: ["nutriments"] }),
]);

test("distance : ajout, oubli, remplacement et inversion comptent pour une faute", () => {
  assert.equal(distance("pompe", "pompe"), 0);
  assert.equal(distance("pompes", "pompe"), 1);
  assert.equal(distance("pmpe", "pompe"), 1);
  assert.equal(distance("pompr", "pompe"), 1);
  assert.equal(distance("pmope", "pompe"), 1);
});

test("mot exact, sans accents ni majuscules, ou en cours de saisie", () => {
  for (const query of ["température", "TEMPERATURE", "tempér"]) {
    assert.deepEqual(search(query), { slugs: ["temperature"], correction: null }, query);
  }
});

test("une faute de frappe est corrigée vers le mot le plus proche", () => {
  assert.deepEqual(search("pmope"), { slugs: ["pompe"], correction: "pompe" });
  assert.deepEqual(search("temperatrue"), { slugs: ["temperature"], correction: "température" });
  assert.deepEqual(search("alges"), { slugs: ["algues"], correction: "algues" });
  assert.deepEqual(search("hidroponie"), { slugs: ["ph"], correction: "hydroponie" });
});

test("un mot corrigé trouve aussi son pluriel", () => {
  const plural = createSearch([doc("un", "Un capteur"), doc("deux", "Des capteurs")]);
  assert.deepEqual(plural("captuer").slugs, ["un", "deux"]);
});

test("saisie incomplète et fautive", () => {
  assert.deepEqual(search("tenper").slugs, ["temperature"]);
});

test("un mot cité seulement dans le texte ne compte qu'à défaut de mieux", () => {
  assert.deepEqual(search("eau").slugs, ["temperature", "algues"]);
  assert.deepEqual(search("circule").slugs, ["pompe"]);
});

test("le titre pèse plus que le texte, les mots courants sont ignorés", () => {
  assert.equal(search("la pompe").slugs[0], "pompe");
  assert.deepEqual(search("le ph").slugs, ["ph"]);
});

test("plusieurs mots : les articles qui les contiennent tous", () => {
  assert.deepEqual(search("pompe eau").slugs, ["pompe"]);
});

test("pluriel", () => {
  assert.deepEqual(search("pompes"), { slugs: ["pompe"], correction: null });
});

test("aucun résultat pour une saisie sans rapport", () => {
  assert.deepEqual(search("zzzzzz"), { slugs: [], correction: null });
  assert.deepEqual(search(""), { slugs: [], correction: null });
});
