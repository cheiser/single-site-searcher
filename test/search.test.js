import test from "node:test";
import assert from "node:assert/strict";

import { createMatcher, validateRegex } from "../src/search.js";

test("literal matcher is case-insensitive by default", () => {
  const matcher = createMatcher("needle");
  assert.equal(matcher.matches("A haystack with Needle inside"), true);
});

test("literal matcher returns snippets", () => {
  const matcher = createMatcher("needle");
  const snippets = matcher.collectSnippets("before needle after");
  assert.equal(snippets.length, 1);
  assert.match(snippets[0], /needle/i);
});

test("literal matcher returns match text with original casing", () => {
  const matcher = createMatcher("published");
  const matches = matcher.collectMatches("Before Published After");
  assert.equal(matches.length, 1);
  assert.equal(matches[0].text, "Published");
});

test("regex matcher respects expressions", () => {
  const matcher = createMatcher("n[a-z]+e", { regex: true });
  assert.equal(matcher.matches("There is a needle here."), true);
});

test("validateRegex throws on invalid regex", () => {
  assert.throws(() => validateRegex("["), /Invalid regular expression/);
});
