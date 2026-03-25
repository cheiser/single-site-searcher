function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function createMatcher(query, { regex = false, caseSensitive = false } = {}) {
  if (!query) {
    throw new Error("Search query must not be empty.");
  }

  if (regex) {
    const flags = caseSensitive ? "g" : "gi";
    const expression = new RegExp(query, flags);

    return {
      matches(text) {
        return expression.test(text);
      },
      collectSnippets(text, limit = 3) {
        return this.collectMatches(text, limit).map((match) => match.snippet);
      },
      collectMatches(text, limit = 3) {
        const globalExpression = new RegExp(query, flags);
        return collectRegexMatches(text, globalExpression, limit);
      }
    };
  }

  const haystackNeedle = caseSensitive ? query : query.toLowerCase();

  return {
    matches(text) {
      const haystack = caseSensitive ? text : text.toLowerCase();
    return haystack.includes(haystackNeedle);
      },
    collectSnippets(text, limit = 3) {
      return this.collectMatches(text, limit).map((match) => match.snippet);
    },
    collectMatches(text, limit = 3) {
      return collectLiteralMatches(text, query, { caseSensitive, limit });
    }
  };
}

function collectRegexMatches(text, expression, limit) {
  const matches = [];
  let match = expression.exec(text);

  while (match && matches.length < limit) {
    matches.push(makeMatch(text, match.index, match.index + match[0].length));

    if (match[0].length === 0) {
      expression.lastIndex += 1;
    }

    match = expression.exec(text);
  }

  return matches;
}

function collectLiteralMatches(text, query, { caseSensitive, limit }) {
  const matches = [];
  const source = caseSensitive ? text : text.toLowerCase();
  const needle = caseSensitive ? query : query.toLowerCase();
  let index = source.indexOf(needle);

  while (index !== -1 && matches.length < limit) {
    matches.push(makeMatch(text, index, index + query.length));
    index = source.indexOf(needle, index + Math.max(1, query.length));
  }

  return matches;
}

function makeMatch(text, start, end) {
  const padding = 40;
  const snippetStart = Math.max(0, start - padding);
  const snippetEnd = Math.min(text.length, end + padding);
  const prefix = snippetStart > 0 ? "..." : "";
  const suffix = snippetEnd < text.length ? "..." : "";
  return {
    start,
    end,
    text: text.slice(start, end),
    snippet: `${prefix}${text.slice(snippetStart, snippetEnd).replace(/\s+/g, " ").trim()}${suffix}`
  };
}

export function validateRegex(query) {
  try {
    // Construct once purely for validation.
    void new RegExp(query);
  } catch (error) {
    throw new Error(`Invalid regular expression: ${error.message}`);
  }
}

export { escapeRegExp };
