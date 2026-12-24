// Fonctions pures du plugin d'icônes, essayées par `npm test`.

/** Tous les noms « ph-xxx » cités dans les textes. */
export function usedNames(texts) {
  return new Set(texts.flatMap((text) => text.match(/\bph-[a-z0-9-]+/g) ?? []));
}

/** Retire les règles des icônes non citées ; renvoie aussi les caractères à garder dans la police. */
export function reduceCss(css, names) {
  let characters = "";
  const reduced = css.replace(
    /\.ph\.(ph-[a-z0-9-]+):before\s*\{\s*content:\s*"\\([0-9a-f]+)";\s*\}\s*/g,
    (rule, name, code) => {
      if (!names.has(name)) return "";
      characters += String.fromCodePoint(parseInt(code, 16));
      return rule;
    },
  );
  if (!characters)
    throw new Error("Icônes Phosphor : aucune règle reconnue, le format de la feuille de style a changé.");
  return { css: reduced, characters };
}

/** `ph-xxx` suffit, sans la classe `ph`. */
export function widenSelectors(css) {
  return css.replaceAll(".ph.ph-", ".ph-").replace(/^\.ph \{/m, '.ph,\n[class^="ph-"],\n[class*=" ph-"] {');
}
