import assert from "node:assert/strict";
import test from "node:test";

import { goBackOrHome } from "./navigation";

test("goBackOrHome calls back when stack history exists", () => {
  let backed = 0;
  let replaced: string | null = null;
  goBackOrHome({
    canGoBack: () => true,
    back: () => {
      backed += 1;
    },
    replace: (href) => {
      replaced = href;
    },
  });

  assert.equal(backed, 1);
  assert.equal(replaced, null);
});

test("goBackOrHome falls back to '/' when navigator has no history", () => {
  let backed = 0;
  let replaced: string | null = null;
  goBackOrHome({
    canGoBack: () => false,
    back: () => {
      backed += 1;
    },
    replace: (href) => {
      replaced = href;
    },
  });

  assert.equal(backed, 0);
  assert.equal(replaced, "/");
});
