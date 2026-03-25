import test from "node:test";
import assert from "node:assert/strict";

import { crawlSite } from "../src/crawler.js";
import { createMatcher } from "../src/search.js";

test("crawlSite follows same-origin links and deduplicates cycles", async () => {
  const pages = new Map([
    [
      "https://example.com/",
      {
        finalUrl: "https://example.com/",
        html: "<html><body>home <a href='/about'>About</a> <a href='/docs#intro'>Docs</a></body></html>"
      }
    ],
    [
      "https://example.com/about",
      {
        finalUrl: "https://example.com/about",
        html: "<html><body>about needle <a href='/'>Home</a></body></html>"
      }
    ],
    [
      "https://example.com/docs",
      {
        finalUrl: "https://example.com/docs",
        html: "<html><body>docs <a href='/about'>About again</a></body></html>"
      }
    ]
  ]);

  const fetchImpl = async (url) => ({
    ok: true,
    status: 200,
    url,
    headers: new Headers({ "content-type": "text/html; charset=utf-8" }),
    text: async () => {
      const page = pages.get(url);
      if (!page) {
        throw new Error(`Missing test page for ${url}`);
      }
      return page.html;
    }
  });

  const parseHtml = (html) => {
    const links = [...html.matchAll(/href=['"]([^'"]+)['"]/g)].map((match) => match[1]);
    const text = html.replace(/<[^>]+>/g, " ");
    return { links, text };
  };

  const result = await crawlSite({
    startUrl: "https://example.com",
    matcher: createMatcher("needle"),
    parseHtml,
    fetchImpl,
    maxPages: 10,
    concurrency: 2,
    timeoutMs: 1000
  });

  assert.equal(result.matches.length, 1);
  assert.equal(result.matches[0].url, "https://example.com/about");
  assert.equal(result.visitedCount, 3);
  assert.equal(result.crawledPages, 3);
});

test("crawlSite honors maxDepth and ignores non-html responses", async () => {
  const fetchImpl = async (url) => {
    if (url === "https://example.com/") {
      return {
        ok: true,
        status: 200,
        url,
        headers: new Headers({ "content-type": "text/html" }),
        text: async () => "<a href='/depth-1'>Depth1</a>"
      };
    }

    return {
      ok: true,
      status: 200,
      url,
      headers: new Headers({ "content-type": "application/pdf" }),
      text: async () => ""
    };
  };

  const parseHtml = (html) => ({
    links: [...html.matchAll(/href=['"]([^'"]+)['"]/g)].map((match) => match[1]),
    text: html
  });

  const result = await crawlSite({
    startUrl: "https://example.com",
    matcher: createMatcher("needle"),
    parseHtml,
    fetchImpl,
    maxPages: 10,
    maxDepth: 1,
    timeoutMs: 1000
  });

  assert.equal(result.matches.length, 0);
  assert.equal(result.visitedCount, 2);
  assert.equal(result.crawledPages, 2);
});
