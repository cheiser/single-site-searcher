import test from "node:test";
import assert from "node:assert/strict";

import { crawlSite } from "../src/crawler.js";
import { createMatcher } from "../src/search.js";

test("crawlSite prefers browser-provided text and links when available", async () => {
  const pages = new Map([
    [
      "https://example.com/",
      {
        finalUrl: "https://example.com/",
        html: "<html><body><div id='app'></div></body></html>",
        text: "Visible Published text",
        links: ["https://example.com/about"]
      }
    ],
    [
      "https://example.com/about",
      {
        finalUrl: "https://example.com/about",
        html: "<html><body><div id='app'></div></body></html>",
        text: "Secondary page",
        links: []
      }
    ]
  ]);

  const parseHtml = () => ({
    links: [],
    text: ""
  });

  const result = await crawlSite({
    startUrl: "https://example.com",
    matcher: createMatcher("published"),
    parseHtml,
    pageFetcher: async (url) => pages.get(url),
    timeoutMs: 1000
  });

  assert.equal(result.matches.length, 1);
  assert.equal(result.matches[0].url, "https://example.com/");
  assert.equal(result.matches[0].matchedUrl, "https://example.com/#:~:text=Published");
  assert.equal(result.visitedCount, 2);
});
