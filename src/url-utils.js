const SKIPPED_PROTOCOLS = new Set(["mailto:", "tel:", "javascript:"]);

const ASSET_EXTENSION_PATTERN =
  /\.(?:7z|avi|bmp|css|csv|doc|docx|eot|gif|gz|ico|jpe?g|js|json|m4a|m4v|mov|mp3|mp4|pdf|png|ppt|pptx|rar|svg|tar|tgz|txt|wav|webm|webp|woff2?|xls|xlsx|xml|zip)$/i;

export function normalizeUrl(inputUrl) {
  const url = inputUrl instanceof URL ? new URL(inputUrl.href) : new URL(String(inputUrl));

  if (!/^https?:$/.test(url.protocol)) {
    return null;
  }

  url.hash = "";

  if ((url.protocol === "https:" && url.port === "443") || (url.protocol === "http:" && url.port === "80")) {
    url.port = "";
  }

  if (url.pathname.length > 1 && url.pathname.endsWith("/")) {
    url.pathname = url.pathname.slice(0, -1);
  }

  return url.toString();
}

export function shouldSkipDiscoveredUrl(candidate) {
  if (SKIPPED_PROTOCOLS.has(candidate.protocol)) {
    return true;
  }

  return ASSET_EXTENSION_PATTERN.test(candidate.pathname);
}

export function resolveSameOriginUrl(baseUrl, href, origin) {
  if (!href || typeof href !== "string") {
    return null;
  }

  const trimmedHref = href.trim();
  if (!trimmedHref) {
    return null;
  }

  let resolved;

  try {
    resolved = new URL(trimmedHref, baseUrl);
  } catch {
    return null;
  }

  if (shouldSkipDiscoveredUrl(resolved)) {
    return null;
  }

  const normalized = normalizeUrl(resolved);
  if (!normalized) {
    return null;
  }

  const normalizedUrl = new URL(normalized);
  if (normalizedUrl.origin !== origin) {
    return null;
  }

  return normalized;
}
