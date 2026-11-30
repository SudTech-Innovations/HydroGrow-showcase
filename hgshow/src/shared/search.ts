// Recherche floue des articles de blog, tolérante aux fautes de frappe.
// Chaque mot saisi est comparé au vocabulaire des articles : s'il n'y figure pas
// (ni en entier, ni en début de mot), il est remplacé par le ou les mots les plus
// proches au sens de la distance de Damerau-Levenshtein.

export interface SearchDocument {
  slug: string;
  title: string;
  tags: string[];
  description: string;
  body: string;
}

export interface SearchResult {
  // Articles trouvés, du plus pertinent au moins pertinent
  slugs: string[];
  // Saisie corrigée, à afficher ; null si aucun mot n'a été corrigé
  correction: string | null;
}

// Poids d'un mot selon l'endroit où il apparaît
const WEIGHTS = { title: 10, tags: 6, description: 3, body: 1 } as const;

// Mots trop courants pour aider à trouver un article
const STOP_WORDS = new Set(
  ("a au aux avec ce ces comment dans de des du elle en est et il je la le les leur ma mais mes mon ne " +
    "ou par pas pour pourquoi qu que quel quelle qui sa se ses son sur ta te tes ton tu un une vos votre").split(" "),
);

// Minuscules, sans accents ni ligatures : « Détecter l’œil » → ["detecter", "l", "oeil"]
function split(text: string): { key: string; word: string }[] {
  return (text.toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu) ?? []).map((word) => ({
    word,
    key: word
      .normalize("NFD")
      .replace(/\p{M}/gu, "")
      .replace(/œ/g, "oe")
      .replace(/æ/g, "ae"),
  }));
}

// Nombre de fautes entre deux mots : lettre ajoutée, oubliée, remplacée,
// ou deux lettres voisines inversées (chacune compte pour 1)
export function distance(a: string, b: string): number {
  let beforePrevious: number[] = [];
  let previous = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const current = [i];
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      current[j] = Math.min(previous[j] + 1, current[j - 1] + 1, previous[j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        current[j] = Math.min(current[j], beforePrevious[j - 2] + 1);
      }
    }
    beforePrevious = previous;
    previous = current;
  }
  return previous[b.length];
}

// Fautes tolérées : aucune sur les mots très courts (« eau » ne doit pas devenir « eux »)
const tolerance = (length: number) => (length < 4 ? 0 : length < 7 ? 1 : 2);

interface Word {
  // Écriture d'origine, avec accents, pour l'affichage
  label: string;
  count: number;
}

export function createSearch(documents: SearchDocument[]) {
  const vocabulary = new Map<string, Word>();

  const indexed = documents.map((document) => {
    // Pour chaque mot de l'article, le meilleur poids parmi les champs où il figure
    const words = new Map<string, number>();
    const fields = {
      title: document.title,
      tags: document.tags.join(" "),
      description: document.description,
      body: document.body,
    };
    for (const [field, text] of Object.entries(fields)) {
      const weight = WEIGHTS[field as keyof typeof WEIGHTS];
      for (const { key, word } of split(text)) {
        words.set(key, Math.max(weight, words.get(key) ?? 0));
        const known = vocabulary.get(key);
        if (known) known.count++;
        else vocabulary.set(key, { label: word, count: 1 });
      }
    }
    return { slug: document.slug, words };
  });

  // Mots du vocabulaire correspondant à un mot saisi, avec leur qualité (0 à 1)
  function match(term: string): { matches: Map<string, number>; correction?: string } {
    const matches = new Map<string, number>();
    for (const key of vocabulary.keys()) {
      if (key === term) matches.set(key, 1);
      // Mot en cours de saisie, ou pluriel
      else if (term.length > 1 && key.startsWith(term)) matches.set(key, 0.7);
      // Pluriel saisi alors que l'article emploie le singulier
      else if (key.length > 2 && (term === `${key}s` || term === `${key}x`)) matches.set(key, 0.9);
    }
    if (matches.size) return { matches };

    // Aucun mot ne correspond : on cherche les plus proches. La comparaison porte aussi
    // sur le début des mots, pour corriger une saisie encore incomplète (« tempér… »).
    let best = tolerance(term.length);
    let closest: { key: string; whole: boolean }[] = [];
    for (const key of vocabulary.keys()) {
      const whole = Math.abs(key.length - term.length) <= best ? distance(term, key) : Infinity;
      let partial = Infinity;
      if (term.length >= 5) {
        for (let length = term.length - 1; length <= term.length + 1 && length < key.length; length++) {
          partial = Math.min(partial, distance(term, key.slice(0, length)));
        }
      }
      const found = Math.min(whole, partial);
      if (found > best) continue;
      if (found < best) closest = [];
      best = found;
      closest.push({ key, whole: whole === found });
    }
    if (!closest.length) return { matches };

    // Un mot entier proche vaut mieux qu'un simple début de mot
    const wholeWords = closest.filter(({ whole }) => whole);
    const kept = wholeWords.length ? wholeWords : closest;
    // Mot proposé à l'écran : même première lettre de préférence, puis le plus fréquent
    const rank = ({ key }: { key: string }) =>
      (key[0] === term[0] ? 1_000_000 : 0) + vocabulary.get(key)!.count;
    kept.sort((a, b) => rank(b) - rank(a));
    for (const { key } of kept) {
      // Le mot retrouvé vaut aussi pour son pluriel : « captuer » trouve « capteurs »
      for (const other of vocabulary.keys()) {
        if (other.startsWith(key) && !matches.has(other)) matches.set(other, 0.35);
      }
      matches.set(key, 0.5);
    }
    return { matches, correction: vocabulary.get(kept[0].key)!.label };
  }

  return function search(query: string): SearchResult {
    const all = split(query);
    const meaningful = all.filter(({ key }) => key.length > 1 && !STOP_WORDS.has(key));
    // Saisie faite uniquement de mots courants ou d'une lettre : on la garde telle quelle
    const terms = meaningful.length ? meaningful : all;

    const found = terms.map(({ key, word }) => ({ word, ...match(key) }));

    const scored = indexed.map(({ slug, words }) => {
      let hits = 0;
      let score = 0;
      // Vrai si chaque mot trouvé figure dans le titre, les mots-clés ou la description
      let central = true;
      for (const { matches } of found) {
        let termScore = 0;
        let weight = 0;
        for (const [key, quality] of matches) {
          termScore = Math.max(termScore, quality * (words.get(key) ?? 0));
          weight = Math.max(weight, words.get(key) ?? 0);
        }
        if (termScore) {
          hits++;
          central &&= weight >= WEIGHTS.description;
        }
        score += termScore;
      }
      return { slug, hits, score, central };
    });

    // Les articles contenant tous les mots ; à défaut, ceux qui en contiennent le plus.
    // À score égal, l'ordre des documents (du plus récent au plus ancien) est conservé.
    const mostHits = Math.max(0, ...scored.map(({ hits }) => hits));
    const candidates = mostHits ? scored.filter(({ hits }) => hits === mostHits) : [];
    // Les articles dont c'est le sujet suffisent ; ceux qui ne citent le mot que dans
    // leur texte ne sont proposés que s'il n'y en a aucun
    const onTopic = candidates.filter(({ central }) => central);
    const slugs = (onTopic.length ? onTopic : candidates).sort((a, b) => b.score - a.score).map(({ slug }) => slug);

    const corrected = found.some(({ correction }) => correction);
    return {
      slugs,
      correction: corrected ? found.map(({ word, correction }) => correction ?? word).join(" ") : null,
    };
  };
}
