// Champs techniques des contenus : ils ne s'affichent pas, on n'y touche pas
const TECHNICAL = new Set(["_name", "link", "href", "url", "image", "video_url", "icon", "id", "key", "focus"]);

/** Pose une espace insécable avant « ? ! : ; % » et dans les guillemets, pour qu'un signe ne parte pas seul à la ligne. */
export function typo<T>(value: T, key = ""): T {
  if (typeof value === "string") {
    if (TECHNICAL.has(key)) return value;
    return value.replace(/ ([?!:;%»])/g, "\u00a0$1").replace(/« /g, "«\u00a0") as T;
  }
  if (Array.isArray(value)) return value.map((item) => typo(item, key)) as T;
  if (value && typeof value === "object" && Object.getPrototypeOf(value) === Object.prototype) {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, typo(v, k)])) as T;
  }
  return value;
}
