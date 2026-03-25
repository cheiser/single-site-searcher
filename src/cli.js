#!/usr/bin/env node

import { crawlSite } from "./crawler.js";
import { createMatcher, validateRegex } from "./search.js";

async function main() {
  const args = parseArgs(process.argv.slice(2));

  if (args.help) {
    process.stdout.write(`${getUsage()}\n`);
    process.exitCode = 0;
    return;
  }

  if (args.error) {
    process.stderr.write(`${args.error}\n\n${getUsage()}\n`);
    process.exitCode = 1;
    return;
  }

  const { startUrl, query, options } = args;

  const parseHtmlDocument = await loadHtmlParser();

  if (options.regex) {
    validateRegex(query);
  }

  const matcher = createMatcher(query, {
    regex: options.regex,
    caseSensitive: options.caseSensitive
  });

  const result = await crawlSite({
    startUrl,
    matcher,
    parseHtml: parseHtmlDocument,
    maxPages: options.maxPages,
    maxDepth: options.maxDepth,
    concurrency: options.concurrency,
    timeoutMs: options.timeoutMs,
    verbose: options.verbose,
    manualBrowser: options.manualBrowser
  });

  if (result.matches.length === 0) {
    process.stdout.write("No matches found.\n");
  } else {
    for (const match of result.matches) {
      process.stdout.write(`${match.url}\n`);
      process.stdout.write(`  jump=${match.matchedUrl ?? match.url}\n`);
      if (options.verbose) {
        process.stdout.write(`  source=${match.source ?? "unknown"}\n`);
        for (const snippet of match.snippets) {
          process.stdout.write(`  ${snippet}\n`);
        }
      }
    }
  }

  if (options.verbose && result.errors.length > 0) {
    process.stderr.write("\nEncountered crawl errors:\n");
    for (const error of result.errors) {
      process.stderr.write(`- ${error.url}: ${error.message}\n`);
    }
  }
}

async function loadHtmlParser() {
  try {
    const module = await import("./html-parser.js");
    return module.parseHtmlDocument;
  } catch (error) {
    if (error?.code === "ERR_MODULE_NOT_FOUND" || /parse5/i.test(error?.message ?? "")) {
      throw new Error(
        "The HTML parser dependency is not installed. Verify `parse5` and then install dependencies before running a crawl."
      );
    }

    throw error;
  }
}

function parseArgs(argv) {
  const options = {
    maxPages: 100,
    maxDepth: Number.POSITIVE_INFINITY,
    concurrency: 4,
    timeoutMs: 10000,
    caseSensitive: false,
    regex: false,
    verbose: false
    ,
    manualBrowser: false
  };

  const positionals = [];

  for (let index = 0; index < argv.length; index += 1) {
    const value = argv[index];

    if (value === "--help" || value === "-h") {
      return { help: true };
    }

    if (value === "--case-sensitive") {
      options.caseSensitive = true;
      continue;
    }

    if (value === "--regex") {
      options.regex = true;
      continue;
    }

    if (value === "--verbose") {
      options.verbose = true;
      continue;
    }

    if (value === "--manual-browser") {
      options.manualBrowser = true;
      continue;
    }

    if (value.startsWith("--")) {
      const numericValue = argv[index + 1];
      if (numericValue == null) {
        return { error: `Missing value for ${value}` };
      }

      const parsedNumber = Number.parseInt(numericValue, 10);
      if (!Number.isFinite(parsedNumber) || parsedNumber < 1) {
        return { error: `${value} must be a positive integer.` };
      }

      if (value === "--max-pages") {
        options.maxPages = parsedNumber;
      } else if (value === "--max-depth") {
        options.maxDepth = parsedNumber;
      } else if (value === "--concurrency") {
        options.concurrency = parsedNumber;
      } else if (value === "--timeout-ms") {
        options.timeoutMs = parsedNumber;
      } else {
        return { error: `Unknown option: ${value}` };
      }

      index += 1;
      continue;
    }

    positionals.push(value);
  }

  if (positionals.length < 2) {
    return { error: "Expected <start-url> and <query>." };
  }

  return {
    startUrl: positionals[0],
    query: positionals[1],
    options
  };
}

function getUsage() {
  return [
    "Usage:",
    "  single-site-searcher <start-url> <query> [options]",
    "",
    "Options:",
    "  --max-pages <n>       Maximum number of pages to crawl (default: 100)",
    "  --max-depth <n>       Maximum link depth to traverse",
    "  --concurrency <n>     Number of concurrent fetches (default: 4)",
    "  --timeout-ms <n>      Request timeout in milliseconds (default: 10000)",
    "  --case-sensitive      Match using case-sensitive search",
    "  --regex               Treat <query> as a regular expression",
    "  --verbose             Print crawl progress and snippets",
    "  --manual-browser      Pause Playwright fallback so you can clear verification pages manually",
    "  --help, -h            Show this help text"
  ].join("\n");
}

main().catch((error) => {
  process.stderr.write(`${error.message}\n`);
  process.exitCode = 1;
});
