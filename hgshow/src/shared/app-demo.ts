// Scénario de la maquette de l'application (components/shared/AppDemo.astro) : une journée dans la serre.
// Partagé par le rendu au build et le script du navigateur. Valeurs d'exemple, pas des mesures :
// les plages de pH sont celles du tableau du blog.

export interface Crop {
  name: string;
  low: number;
  high: number;
  /** pH autour duquel la culture oscille */
  ph: number;
}

export const CROPS: Crop[] = [
  { name: "Basilic", low: 5.5, high: 6, ph: 5.78 },
  { name: "Tomate", low: 6, high: 6.5, ph: 6.25 },
  { name: "Laitue", low: 6, high: 7, ph: 6.4 },
];
export const PER_CROP = 4;
export const TANKS = CROPS.flatMap((crop, c) =>
  Array.from({ length: PER_CROP }, (_, i) => ({ number: c * PER_CROP + i + 1, crop })),
);

/** Le bac qui dérive (rang dans TANKS) et l'heure où Pulse le repère */
export const DRIFTING = 6;
export const EVENT = 6.7;
export const DAY = 24;
/** Durée du calcul par Pulse, du contrôle par Nexus, puis du dosage, en heures de la journée simulée */
const DETECT = 0.9;
const CHECK = 0.8;
const DOSING = 1.8;

/** Qui décide du dosage : l'application seule ("auto"), ou le visiteur (pas encore répondu, accepté, refusé) */
export type Answer = "auto" | "accepted" | "refused" | null;

/** Début du contrôle par Nexus : après le calcul de Pulse, ou dès l'accord du visiteur */
const checkStart = (answer: Answer) => EVENT + (answer === "auto" ? DETECT : 0);
/** La correction se joue au ralenti, pour qu'on ait le temps de la lire */
export const isCorrecting = (t: number, answer: Answer) =>
  t >= EVENT && t < checkStart(answer) + CHECK + DOSING && (answer === "auto" || answer === "accepted");
/** La décision entre au journal une fois l'ordre contrôlé, ou refusé */
export const isLogged = (t: number, answer: Answer) =>
  answer === "refused" ? t >= EVENT : answer !== null && t >= checkStart(answer) + CHECK;

export function phAt(tank: number, t: number, answer: Answer): number {
  const { crop } = TANKS[tank];
  if (tank !== DRIFTING) return crop.ph + 0.06 * Math.sin(t * 0.9 + tank) + 0.03 * Math.sin(t * 2.1 + tank);
  const rising = 6.19 + 0.055 * Math.min(t, EVENT) + 0.01 * Math.sin(t * 2.4);
  if (answer === null || answer === "refused") return rising + 0.022 * Math.max(0, t - EVENT);
  const since = Math.max(0, t - checkStart(answer));
  const k = Math.min(1, Math.max(0, (since - CHECK) / DOSING));
  return rising - 0.33 * k * k * (3 - 2 * k) + 0.006 * Math.max(0, since - CHECK - DOSING);
}

/** Une dérive n'est signalée qu'à l'heure où Pulse la repère */
export const isOff = (tank: number, t: number, answer: Answer) =>
  tank === DRIFTING && t >= EVENT && phAt(tank, t, answer) > TANKS[tank].crop.high;

export const waterAt = (tank: number, t: number) => Math.round(88 - (tank % 5) - t * 0.6);
export const airAt = (t: number) => Math.round(20 + 4 * Math.sin(((t - 8) / DAY) * 2 * Math.PI));
export const formatPh = (ph: number) => ph.toFixed(1).replace(".", ",");
export const formatClock = (t: number) => {
  const minutes = Math.floor(t * 60 + 1e-6) % (DAY * 60);
  return [Math.floor(minutes / 60), minutes % 60].map((n) => String(n).padStart(2, "0")).join(":");
};

/** Ce que l'application dit à cette heure. `pending` : elle attend une réponse. */
export function messageAt(t: number, answer: Answer) {
  const tank = `bac ${TANKS[DRIFTING].number}`;
  if (t >= EVENT && answer === null)
    return {
      pending: true,
      icon: "ph-heartbeat",
      title: "Pulse propose un dosage",
      text: `Le ${tank} sort de sa plage.`,
    };
  const say = (icon: string, title: string, text: string) => ({ pending: false, icon, title, text });
  if (t < 6) return say("ph-moon", "Nuit calme", "La surveillance continue, bac par bac.");
  if (t < EVENT) return say("ph-sun", "La journée commence", "L'éclairage s'allume dans la serre.");
  if (answer === "refused")
    return t >= DAY
      ? say("ph-moon", "Fin de journée", "Passez en autonome, pour comparer.")
      : say("ph-x", "Proposition refusée", `Le pH du ${tank} continue de monter.`);
  const start = checkStart(answer);
  if (t < start) return say("ph-heartbeat", "Pulse calcule un dosage", `Le ${tank} sort de sa plage.`);
  if (t < start + CHECK) return say("ph-shield-check", "Nexus vérifie l'ordre", "Il le compare aux limites du profil.");
  if (t < start + CHECK + DOSING) return say("ph-flask", "Dosage en cours", `Le pH du ${tank} redescend.`);
  return t >= DAY
    ? say(
        "ph-moon",
        "Fin de journée",
        answer === "auto" ? "Une dérive corrigée, sans intervention." : "Une dérive, corrigée et notée au journal.",
      )
    : say(
        "ph-check-circle",
        "pH revenu dans la plage",
        answer === "auto" ? "Sans intervention, et noté au journal." : "La décision est notée dans le journal.",
      );
}

// ---------- Courbe du jour ----------
export const CHART = { width: 300, height: 66, pad: 6, min: 5.45, max: 7.05 };
export const xOf = (t: number) => CHART.pad + (t / DAY) * (CHART.width - 2 * CHART.pad);
export const yOf = (ph: number) =>
  CHART.height - CHART.pad - ((ph - CHART.min) / (CHART.max - CHART.min)) * (CHART.height - 2 * CHART.pad);

/** Tracé du pH d'un bac, de minuit à l'heure donnée */
export function linePath(tank: number, until: number, answer: Answer): string {
  const points: number[] = [];
  for (let t = 0; t < until; t += 0.25) points.push(t);
  return [...points, until]
    .map((t, i) => `${i ? "L" : "M"}${xOf(t).toFixed(1)} ${yOf(phAt(tank, t, answer)).toFixed(1)}`)
    .join("");
}
