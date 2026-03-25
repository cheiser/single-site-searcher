import { exec, execFile } from "node:child_process";
import { randomUUID } from "node:crypto";
import readline from "node:readline/promises";
import { promisify } from "node:util";

const execAsync = promisify(exec);
const execFileAsync = promisify(execFile);
const VALUE_START = "__SINGLE_SITE_SEARCHER_VALUE_START__";
const VALUE_END = "__SINGLE_SITE_SEARCHER_VALUE_END__";

const CHALLENGE_PATTERNS = [
  /just a moment/i,
  /security verification/i,
  /verify you are (?:human|not a robot)/i,
  /performing security verification/i,
  /utf[oö]r s[aä]kerhetsverifiering/i,
  /den h[aä]r webbplatsen anv[aä]nder en s[aä]kerhetstj[aä]nst/i,
  /cf-mitigated/i,
  /cloudflare/i
];

export async function fetchPageWithPlaywright(url, { timeoutMs = 10000, manualBrowser = false } = {}) {
  const command = process.platform === "win32" ? "playwright-cli.cmd" : "playwright-cli";
  const session = `single-site-searcher-${randomUUID()}`;

  try {
    const openArgs = manualBrowser ? ["open", url, "--headed"] : ["open", url];
    await runPlaywrightCommand(command, session, openArgs, timeoutMs);
    await runPlaywrightCommand(command, session, ["run-code", "(async () => { await page.waitForLoadState('domcontentloaded'); await page.waitForTimeout(1500); })()"], timeoutMs);

    let snapshot = await collectPageSnapshot(command, session, url, timeoutMs);

    if (isChallengePage(snapshot.text, snapshot.html)) {
      if (!manualBrowser) {
        throw new Error(
          "Playwright reached an anti-bot verification page instead of the target content. Re-run with `--manual-browser` to clear it in the opened browser session."
        );
      }

      await waitForManualBrowserConfirmation(url);
      await runPlaywrightCommand(command, session, ["run-code", "(async () => { await page.waitForLoadState('domcontentloaded'); await page.waitForTimeout(1000); })()"], timeoutMs);
      snapshot = await collectPageSnapshot(command, session, url, timeoutMs);

      if (isChallengePage(snapshot.text, snapshot.html)) {
        throw new Error("Playwright is still on an anti-bot verification page after manual confirmation.");
      }
    }

    return {
      finalUrl: snapshot.finalUrl || url,
      contentType: snapshot.contentType || "text/html",
      html: snapshot.html || "",
      text: snapshot.text || "",
      links: parseLinks(snapshot.linksJson),
      source: "playwright"
    };
  } catch (error) {
    if (error?.code === "ENOENT") {
      throw new Error(
        "Regular fetch failed and Playwright fallback is unavailable. Install `playwright-cli` so browser fallback can be used."
      );
    }

    const detail = getCommandErrorDetail(error);
    throw new Error(`Regular fetch failed and Playwright fallback also failed: ${detail}`);
  } finally {
    try {
      await runPlaywrightCommand(command, session, ["close"], timeoutMs);
    } catch {
      // Best-effort session cleanup.
    }
  }
}

async function collectPageSnapshot(command, session, url, timeoutMs) {
  const [finalUrl, html, contentType, text, linksJson] = await Promise.all([
      evaluateString(command, session, "window.location.href", timeoutMs),
      evaluateString(command, session, "document.documentElement.outerHTML", timeoutMs),
      evaluateString(command, session, 'document.contentType || "text/html"', timeoutMs),
      evaluateString(command, session, 'document.body?.innerText || document.documentElement?.innerText || ""', timeoutMs),
      evaluateString(
        command,
        session,
        'JSON.stringify(Array.from(document.querySelectorAll("a[href]"), (anchor) => anchor.href))',
        timeoutMs
      )
    ]);

  return { finalUrl: finalUrl || url, html, contentType, text, linksJson };
}

async function evaluateString(command, session, expression, timeoutMs) {
  const wrappedExpression = `() => "${VALUE_START}" + encodeURIComponent(String(${expression})) + "${VALUE_END}"`;
  const { stdout } = await runPlaywrightCommand(command, session, ["eval", wrappedExpression], timeoutMs);
  return parseMarkedValue(stdout);
}

async function runPlaywrightCommand(command, session, args, timeoutMs) {
  if (process.platform === "win32") {
    const commandLine = [command, `-s=${session}`, ...args].map(quoteWindowsArg).join(" ");
    return execAsync(commandLine, {
      timeout: timeoutMs,
      windowsHide: true,
      maxBuffer: 10 * 1024 * 1024
    });
  }

  return execFileAsync(command, [`-s=${session}`, ...args], {
    timeout: timeoutMs,
    windowsHide: true,
    maxBuffer: 10 * 1024 * 1024
  });
}

function quoteWindowsArg(value) {
  const stringValue = String(value);
  if (!/[\s"]/u.test(stringValue)) {
    return stringValue;
  }

  return `"${stringValue.replace(/"/g, '\\"')}"`;
}

function parseMarkedValue(output) {
  const start = output.indexOf(VALUE_START);
  const end = output.indexOf(VALUE_END, start + VALUE_START.length);

  if (start === -1 || end === -1) {
    throw new Error(`Could not find browser payload in Playwright output: ${output.trim()}`);
  }

  const candidate = output.slice(start + VALUE_START.length, end);
  return decodeURIComponent(candidate);
}

function parseLinks(linksJson) {
  try {
    const parsed = JSON.parse(linksJson);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function isChallengePage(text = "", html = "") {
  const combined = `${text}\n${html}`;
  return CHALLENGE_PATTERNS.some((pattern) => pattern.test(combined));
}

async function waitForManualBrowserConfirmation(url) {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stderr
  });

  try {
    await rl.question(
      `Playwright opened ${url} but hit a verification page. Complete the verification in the browser window, then press Enter here to continue. `
    );
  } finally {
    rl.close();
  }
}

function getCommandErrorDetail(error) {
  const stderr = error?.stderr?.trim();
  const stdout = error?.stdout?.trim();

  if (stderr) {
    return stderr;
  }

  if (stdout) {
    return stdout;
  }

  if (error?.message) {
    return error.message;
  }

  return "unknown Playwright error";
}
