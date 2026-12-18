import test from "node:test";
import assert from "node:assert/strict";

import { escapeRegex } from "../utils/search.js";
import { isValidEmail } from "../utils/validation.js";

test("search text is escaped for literal substring matching", () => {
  assert.equal(escapeRegex(" A.[B]+ "), " A\\.\\[B\\]\\+ ");
});

test("email validation accepts normalized addresses and rejects malformed input", () => {
  assert.equal(isValidEmail("  person@example.org "), true);
  assert.equal(isValidEmail("person@localhost"), false);
  assert.equal(isValidEmail("person@@example.org"), false);
});
