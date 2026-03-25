# single-site-searcher

A minimal-dependency Node.js CLI that recursively searches a single site's HTML pages for a text query.

## Runtime

- Node.js, currently `25.2.1`

## Dependency policy

The implementation uses a third-party package:

- `parse5`: parses HTML so links and visible text can be extracted without regex-based HTML parsing

Everything else uses built-in Node APIs (`fetch`, `URL`, `node:test`, `process.argv`).

## Optional Runtime Dependency

If a site blocks normal HTTP fetching, the tool falls back to `playwright-cli` when it is available on `PATH`.

- No npm package was added for this fallback.
- If `playwright-cli` is missing and a site requires browser execution, the tool will tell the user to install it.

## Usage

```bash
single-site-searcher <start-url> <query> [options]
```

Options:

- `--max-pages <n>`
- `--max-depth <n>`
- `--concurrency <n>`
- `--timeout-ms <n>`
- `--case-sensitive`
- `--regex`
- `--verbose`

## Install

```bash
npm install
```

