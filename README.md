# frontend-html-only

Minimal CLI and HTML-as-JSON package powered by [`json-to-html-zero`](https://www.npmjs.com/package/json-to-html-zero) (which has 0 dependencies). *(Temporarily wired to `file:../json-to-html-zero` for local dev; switch to `"^1.3.3"` before `npm publish`.)*

HTML lives inside `src/v1/pages/` as **pure JSON data** (no template strings, no JSDOM, no runtime JavaScript). The CLI compiles the JSON tree in memory with `json-to-html-zero` and writes only the final `.html` files.

## `npx` Usage

```bash
# Write create.html into the current folder
npx frontend-html-only create

# Write show.html into the current folder
npx frontend-html-only show

# Write both in one command
npx frontend-html-only create show

# Write all pages
npx frontend-html-only all

# Overwrite existing files
npx frontend-html-only all --force

# Show usage help (also default with no args)
npx frontend-html-only --help
```

Existing files are **skipped** by default unless `--force` is passed.

## Programmatic API

`package.json` exports only `"."`, and `src/index.js` always re-exports the highest version (`./v1/index.js`):

```js
import { pages, renderPage, generatePages, buildHtml } from "frontend-html-only";

// Render a single page to an HTML5 string
const html = renderPage("show", {
  columns: [{ columnName: "patientName" }, { columnName: "mobile" }]
});

// Write selected pages into any directory
const result = await generatePages({
  targets: ["create", "show"],
  cwd: process.cwd(),
  force: false
});
console.log(result); // { created: ["create.html", "show.html"], skipped: [] }
```

## Layout

```text
frontend-html-only/
├── bin/
│   └── cli.js              # npx entrypoint
├── src/
│   ├── index.js            # Exports highest version only (./v1/index.js)
│   └── v1/
│       ├── index.js        # Public API: pages, renderPage, generatePages, buildHtml
│       └── pages/          # Pure HTML-as-JSON data (create.json, show.json, columns.json)
└── test/
    └── v1.test.js          # API + CLI unit tests
```

## Tests

```bash
npm test
```

## License

MIT — [KeshavSoft](https://github.com/keshavsoft)
# html-create
