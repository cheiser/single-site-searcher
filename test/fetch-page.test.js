import test from "node:test";
import assert from "node:assert/strict";

import { fetchPage } from "../src/fetch-page.js";

test("fetchPage returns HTML content when regular fetch succeeds", async () => {
  const result = await fetchPage("https://example.com", {
    timeoutMs: 1000,
    playwrightFetcher: () => {
      throw new Error("fallback should not run");
    },
    fetchImpl: async () => ({
      ok: true,
      status: 200,
      url: "https://example.com/final",
      headers: new Headers({ "content-type": "text/html; charset=utf-8" }),
      text: async () => "<html>ok</html>"
    })
  });

  assert.deepEqual(result, {
    finalUrl: "https://example.com/final",
    contentType: "text/html; charset=utf-8",
    html: "<html>ok</html>",
    source: "fetch"
  });
});

test("fetchPage falls back to Playwright when fetch returns a non-ok response", async () => {
  const result = await fetchPage("https://example.com", {
    timeoutMs: 1000,
    fetchImpl: async () => ({
      ok: false,
      status: 403,
      url: "https://example.com",
      headers: new Headers()
    }),
    playwrightFetcher: async (url, options) => {
      assert.equal(url, "https://example.com");
      assert.equal(options.timeoutMs, 1000);
      assert.equal(options.manualBrowser, false);

      return {
        finalUrl: "https://example.com/browser",
        contentType: "text/html",
        html: "<html><body>browser fallback</body></html>",
        text: "browser fallback",
        links: ["https://example.com/docs"],
        source: "playwright"
      };
    }
  });

  assert.equal(result.finalUrl, "https://example.com/browser");
  assert.match(result.html, /browser fallback/);
  assert.equal(result.text, "browser fallback");
  assert.deepEqual(result.links, ["https://example.com/docs"]);
  assert.equal(result.source, "playwright");
});

test("fetchPage falls back to Playwright when fetch throws", async () => {
  const result = await fetchPage("https://example.com", {
    timeoutMs: 1000,
    fetchImpl: async () => {
      throw new Error("socket hang up");
    },
    playwrightFetcher: async () => ({
      finalUrl: "https://example.com",
      contentType: "text/html",
      html: "<html><body>from browser</body></html>",
      text: "from browser",
      links: [],
      source: "playwright"
    })
  });

  assert.match(result.html, /from browser/);
  assert.equal(result.text, "from browser");
  assert.equal(result.source, "playwright");
});

test("fetchPage forwards manual browser mode to Playwright fallback", async () => {
  let receivedManualBrowser = null;

  await fetchPage("https://example.com", {
    timeoutMs: 1000,
    manualBrowser: true,
    fetchImpl: async () => {
      throw new Error("socket hang up");
    },
    playwrightFetcher: async (_url, options) => {
      receivedManualBrowser = options.manualBrowser;
      return {
        finalUrl: "https://example.com",
        contentType: "text/html",
        html: "<html></html>",
        text: "",
        links: [],
        source: "playwright"
      };
    }
  });

  assert.equal(receivedManualBrowser, true);
});
