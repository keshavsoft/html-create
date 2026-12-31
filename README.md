# html-create

Minimal CLI and HTML-as-JSON generator powered by [`json-to-html-zero`](https://www.npmjs.com/package/json-to-html-zero).

Reads `./datapackage.json` from `process.cwd()`, finds the single named resource in `resources[]`, and generates `./public/` (`show.html`, `show.js`, `create.html`, `create.js`, `style.css`).

## `npx` Usage

No flags — pass a single resource `<name>`:

```bash
# Show usage
npx html-create

# Reads ./datapackage.json, finds "vouchers", writes ./public/
npx html-create vouchers

# Works for any resource name in resources[]
npx html-create voucherLines
```

Checks performed in order:
1. If `./public/` already exists, stops and asks you to delete it first.
2. If `./datapackage.json` is missing or invalid JSON, prints a clear error.
3. Uses `resources.find(item => item.name === name)` — if not found, lists the available resource names.
4. Builds form/table JSON nodes from `schema.fields`, compiles static HTML via `json-to-html-zero`, writes JS boilerplate prefixed with `const RESOURCE = ...`, and copies fixed `style.css` into `./public/`.

## Programmatic API

`package.json` exports `"."`, and `src/index.js` re-exports the highest version (`./v3/index.js`):

```js
import { findResource, renderPage, generatePublic } from "html-create";

const resource = findResource(datapackage, "vouchers");
const createHtml = renderPage("create", resource);
const showHtml = renderPage("show", resource);

const result = await generatePublic({
  resourceName: "vouchers",
  cwd: process.cwd()
});
console.log(result.created, result.skipped);
```

## Layout

```text
html-create/
├── bin/
│   └── cli.js                  # npx html-create <name>
├── src/
│   ├── index.js                # Re-exports highest version (./v3/index.js)
│   ├── v1/                     # Previous version (untouched)
│   ├── v2/                     # Previous version (untouched)
│   └── v3/
│       ├── index.js            # Public API & resource-to-JSON builders
│       └── templates/          # Fixed shells (create.json, show.json), style.css, create.js, show.js
└── test/
    ├── fixtures/
    │   └── datapackage.json
    ├── v1.test.js
    ├── v2.test.js
    └── v3.test.js              # v3 checks for package, validation, rendering, and CLI
```

## Tests

```bash
npm test
```

## License

MIT — [KeshavSoft](https://github.com/keshavsoft)
