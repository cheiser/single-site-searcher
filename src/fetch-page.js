import { fetchPageWithPlaywright } from "./playwright-fetch.js";

export async function fetchPage(
  url,
  { timeoutMs, fetchImpl = globalThis.fetch, playwrightFetcher = fetchPageWithPlaywright, manualBrowser = false } = {}
) {
  if (typeof fetchImpl !== "function") {
    throw new Error("A fetch implementation is required.");
  }

  try {
    const response = await fetchImpl(url, {
      headers: {
        "accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "accept-language": "en-US,en;q=0.9",
        "cache-control": "no-cache",
        "pragma": "no-cache",
        "sec-fetch-dest": "document",
        "sec-fetch-mode": "navigate",
        "sec-fetch-site": "none",
        "upgrade-insecure-requests": "1",
        "user-agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/136.0.0.0 Safari/537.36"
      },
      redirect: "follow",
      signal: AbortSignal.timeout(timeoutMs)
    });

    if (!response.ok) {
      throw new Error(`Request failed with status ${response.status}`);
    }

    const contentType = response.headers.get("content-type") ?? "";
    if (!/text\/html|application\/xhtml\+xml/i.test(contentType)) {
      return {
        finalUrl: response.url,
        contentType,
        html: null
      };
    }

    return {
      finalUrl: response.url,
      contentType,
      html: await response.text(),
      source: "fetch"
    };
  } catch (error) {
    if (typeof playwrightFetcher !== "function") {
      throw error;
    }

    return playwrightFetcher(url, { timeoutMs, cause: error, manualBrowser });
  }
}
