import { fetchPage } from "./fetch-page.js";
import { normalizeUrl, resolveSameOriginUrl } from "./url-utils.js";

export async function crawlSite({
  startUrl,
  matcher,
  parseHtml,
  maxPages = 100,
  maxDepth = Infinity,
  concurrency = 4,
  timeoutMs = 10000,
  verbose = false,
  manualBrowser = false,
  fetchImpl = globalThis.fetch,
  pageFetcher = fetchPage
}) {
  if (typeof parseHtml !== "function") {
    throw new Error("A parseHtml function is required.");
  }

  const normalizedStartUrl = normalizeUrl(startUrl);
  if (!normalizedStartUrl) {
    throw new Error("The start URL must use http or https.");
  }

  const origin = new URL(normalizedStartUrl).origin;
  const queue = [{ url: normalizedStartUrl, depth: 0 }];
  const visited = new Set([normalizedStartUrl]);
  const matches = [];
  const errors = [];
  const activeTasks = new Set();
  let crawledPages = 0;

  const launchTask = (item) => {
    const task = processQueueItem(item)
      .catch((error) => {
        errors.push({ url: item.url, message: error.message });
      })
      .finally(() => {
        activeTasks.delete(task);
      });

    activeTasks.add(task);
  };

  const processQueueItem = async ({ url, depth }) => {
    if (crawledPages >= maxPages) {
      return;
    }

    crawledPages += 1;

    if (verbose) {
      process.stderr.write(`Crawling ${url}\n`);
    }

    const page = await pageFetcher(url, { timeoutMs, fetchImpl, manualBrowser });
    if (!page.html) {
      return;
    }

    const parsed = parseHtml(page.html);
    const pageText = page.text ?? parsed.text;
    const pageLinks = page.links ?? parsed.links;

    if (matcher.matches(pageText)) {
      const matchDetails = typeof matcher.collectMatches === "function" ? matcher.collectMatches(pageText) : [];
      matches.push({
        url,
        matchedUrl: buildTextFragmentUrl(url, matchDetails[0]?.text),
        snippets: matchDetails.map((match) => match.snippet),
        source: page.source ?? "unknown"
      });
    }

    if (verbose) {
      const preview = pageText.replace(/\s+/g, " ").trim().slice(0, 200);
      process.stderr.write(`  Source: ${page.source ?? "unknown"}\n`);
      process.stderr.write(`  Text preview: ${preview || "[empty]"}\n`);
    }

    if (depth >= maxDepth) {
      return;
    }

    for (const link of pageLinks) {
      if (visited.size >= maxPages) {
        break;
      }

      const resolved = resolveSameOriginUrl(page.finalUrl ?? url, link, origin);
      if (!resolved || visited.has(resolved)) {
        continue;
      }

      visited.add(resolved);
      queue.push({ url: resolved, depth: depth + 1 });
    }
  };

  while (queue.length > 0 || activeTasks.size > 0) {
    while (queue.length > 0 && activeTasks.size < concurrency && crawledPages < maxPages) {
      launchTask(queue.shift());
    }

    if (activeTasks.size > 0) {
      await Promise.race(activeTasks);
    }
  }

  return {
    matches,
    visitedCount: visited.size,
    crawledPages,
    errors
  };
}

function buildTextFragmentUrl(url, matchedText) {
  if (!matchedText) {
    return url;
  }

  const baseUrl = new URL(url);
  baseUrl.hash = `:~:text=${encodeURIComponent(matchedText)}`;
  return baseUrl.toString();
}
