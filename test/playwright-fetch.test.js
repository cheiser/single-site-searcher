import test from "node:test";
import assert from "node:assert/strict";

import { isChallengePage } from "../src/playwright-fetch.js";

test("isChallengePage detects common Cloudflare verification text", () => {
  assert.equal(isChallengePage("Utför säkerhetsverifiering"), true);
  assert.equal(isChallengePage("Just a moment..."), true);
  assert.equal(isChallengePage("Normal page content with Published"), false);
});
