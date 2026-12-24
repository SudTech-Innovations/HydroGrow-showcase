// `npm test` : la journée de la maquette raconte une histoire cohérente.
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  DAY,
  DRIFTING,
  EVENT,
  TANKS,
  formatClock,
  formatPh,
  isLogged,
  isOff,
  linePath,
  messageAt,
  phAt,
} from "./app-demo.ts";

const hours = Array.from({ length: DAY * 10 + 1 }, (_, i) => i / 10);

test("les autres bacs restent dans leur plage toute la journée", () => {
  TANKS.forEach(({ number, crop }, tank) => {
    if (tank === DRIFTING) return;
    for (const t of hours) {
      const ph = phAt(tank, t, null);
      assert.ok(ph >= crop.low && ph <= crop.high, `bac ${number} à ${t} h : ${ph}`);
    }
  });
});

test("acceptée, la proposition ramène le pH dans la plage ; refusée, il continue de monter", () => {
  const { crop } = TANKS[DRIFTING];
  assert.ok(isOff(DRIFTING, EVENT, null));
  for (const t of hours.filter((h) => h >= 10)) {
    const ph = phAt(DRIFTING, t, "accepted");
    assert.ok(ph >= crop.low && ph <= crop.high, `${t} h : ${ph}`);
    assert.ok(isOff(DRIFTING, t, "refused"));
  }
  assert.ok(phAt(DRIFTING, DAY, "refused") > phAt(DRIFTING, EVENT, null));
});

test("en autonome, la dérive se corrige et se note sans jamais attendre de réponse", () => {
  const { crop } = TANKS[DRIFTING];
  assert.ok(isOff(DRIFTING, EVENT, "auto"));
  assert.ok(!isLogged(EVENT, "auto") && isLogged(12, "auto"));
  for (const t of hours) {
    assert.equal(messageAt(t, "auto").pending, false);
    if (t >= 11) assert.ok(phAt(DRIFTING, t, "auto") <= crop.high && phAt(DRIFTING, t, "auto") >= crop.low);
  }
});

test("en manuel, la maquette n'attend une réponse qu'une fois, à l'heure de la proposition", () => {
  assert.equal(messageAt(EVENT - 0.1, null).pending, false);
  assert.equal(messageAt(EVENT, null).pending, true);
  for (const answer of ["accepted", "refused"])
    assert.ok(hours.every((t) => t < EVENT || !messageAt(t, answer).pending));
});

test("heures, nombres et tracé", () => {
  assert.equal(formatClock(EVENT), "06:42");
  assert.equal(formatClock(DAY), "00:00");
  assert.equal(formatPh(6.56), "6,6");
  assert.match(linePath(0, 0, null), /^M[\d. ]+$/);
  assert.doesNotMatch(linePath(DRIFTING, DAY, "accepted"), /NaN/);
});
