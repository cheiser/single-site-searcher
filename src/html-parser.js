import { parse } from "parse5";

const HIDDEN_TAGS = new Set(["script", "style", "noscript", "template"]);

export function parseHtmlDocument(html) {
  const document = parse(html);
  const links = [];
  const textParts = [];

  walk(document, false, links, textParts);

  return {
    links,
    text: textParts.join(" ").replace(/\s+/g, " ").trim()
  };
}

function walk(node, hidden, links, textParts) {
  if (!node || typeof node !== "object") {
    return;
  }

  if (node.nodeName === "#text" && !hidden && typeof node.value === "string") {
    const value = node.value.replace(/\s+/g, " ").trim();
    if (value) {
      textParts.push(value);
    }
    return;
  }

  const nextHidden = hidden || HIDDEN_TAGS.has(node.tagName);
  if (node.tagName === "a" && Array.isArray(node.attrs)) {
    const hrefAttribute = node.attrs.find((attribute) => attribute.name === "href");
    if (hrefAttribute?.value) {
      links.push(hrefAttribute.value);
    }
  }

  if (Array.isArray(node.childNodes)) {
    for (const child of node.childNodes) {
      walk(child, nextHidden, links, textParts);
    }
  }
}
