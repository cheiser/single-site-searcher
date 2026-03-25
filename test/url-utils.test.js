import test from "node:test";
import assert from "node:assert/strict";

import { normalizeUrl, resolveSameOriginUrl } from "../src/url-utils.js";

test("normalizeUrl drops fragments and default ports", () => {
  assert.equal(normalizeUrl("https://example.com:443/docs/page/#intro"), "https://example.com/docs/page");
});

test("normalizeUrl removes trailing slash for non-root paths", () => {
  assert.equal(normalizeUrl("https://example.com/docs/"), "https://example.com/docs");
});

test("resolveSameOriginUrl resolves relative URLs", () => {
  const result = resolveSameOriginUrl("https://example.com/docs/page", "../about", "https://example.com");
  assert.equal(result, "https://example.com/about");
});

test("resolveSameOriginUrl rejects external origins", () => {
  const result = resolveSameOriginUrl("https://example.com", "https://other.com/page", "https://example.com");
  assert.equal(result, null);
});

test("resolveSameOriginUrl rejects mailto and common assets", () => {
  assert.equal(resolveSameOriginUrl("https://example.com", "mailto:test@example.com", "https://example.com"), null);
  assert.equal(resolveSameOriginUrl("https://example.com", "/report.pdf", "https://example.com"), null);
});
