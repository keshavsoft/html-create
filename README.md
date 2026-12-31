# html-create

Minimal CLI and HTML-as-JSON package powered by [`json-to-html-zero`](https://www.npmjs.com/package/json-to-html-zero) (which has 0 dependencies).

HTML lives inside `src/v2/pages/` as **pure JSON data** (no template strings, no JSDOM, no runtime JavaScript). Running `npx html-create` compiles the JSON tree in memory with `json-to-html-zero` and writes static Bootstrap 5 `.html` files straight into `process.cwd()`.

Only **`create`** and **`show`** are valid pages (use **`all`** to generate both).

## `npx` Usage

```bash
# Show help (also default when no args are given)
npx html-create
npx html-create help
npx html-create --help

# Write create.html into the current directory
npx html-create create

# Write show.html into the current directory
npx html-create show

# Write both in one command
npx html-create create show
npx html-create all

# Overwrite existing files
npx html-create all --force
```

Existing files are **skipped** by default unless `--force` is passed.

## Programmatic API

`package.json` exports only `"."`, and `src/index.js` always re-exports the highest version (`./v2/index.js`):

```js
import { PAGE_NAMES, HELP_TEXT, pages, renderPage, generatePages, buildHtml } from "html-create";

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
html-create/
├── bin/
│   └── cli.js              # npx html-create entrypoint
├── src/
│   ├── index.js            # Exports highest version only (./v2/index.js)
│   ├── v1/                 # Previous version (kept untouched)
│   └── v2/
│       ├── index.js        # Public API: PAGE_NAMES, HELP_TEXT, pages, buildHtml, renderPage, generatePages
│       └── pages/          # Pure HTML-as-JSON data (create.json, show.json, columns.json)
└── test/
    ├── v1.test.js
    └── v2.test.js          # v2 API, bin check, help text, and CLI tests
```

## Tests

```bash
npm test
```

## License

MIT — [KeshavSoft](https://github.com/keshavsoft)
