import assert from "node:assert/strict";
import { test } from "node:test";
import { reduceCss, usedNames, widenSelectors } from "./subset.mjs";

const css = `.ph {
  font-family: "Phosphor" !important;
}

.ph.ph-leaf:before {
  content: "\\e2da";
}
.ph.ph-leaf-two:before {
  content: "\\e2db";
}
`;

test("seules les icônes citées sont gardées", () => {
  const { css: reduced, characters } = reduceCss(css, usedNames(['<i class="ph-leaf text-lg" />']));
  assert.equal(characters, "\ue2da");
  assert.match(reduced, /ph-leaf:before/);
  assert.doesNotMatch(reduced, /ph-leaf-two/);
});

test("une icône s'écrit sans la classe ph", () => {
  const wide = widenSelectors(css);
  assert.match(wide, /\[class\^="ph-"\]/);
  assert.match(wide, /^\.ph-leaf:before/m);
});

test("un format inconnu fait échouer le build", () => {
  assert.throws(() => reduceCss(".autre {}", new Set(["ph-leaf"])));
});
