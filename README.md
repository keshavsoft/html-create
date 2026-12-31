# html-create

Minimal CLI and HTML-as-JSON generator powered by [`json-to-html-zero`](https://www.npmjs.com/package/json-to-html-zero) (zero dependencies).

Reads `./datapackage.json`, finds a single named resource in `resources[]`, and writes a ready-to-run **`./public/`** CRUD UI (`show.html`, `show.js`, `create.html`, `create.js`, `style.css`).

[![version](https://img.shields.io/badge/version-1.3.1-0969da)](./package.json) [![npm version](https://img.shields.io/npm/v/html-create)](https://www.npmjs.com/package/html-create) [![Node >=20](https://img.shields.io/badge/node-%3E%3D20-339933)](https://nodejs.org) [![GitHub Pages Docs](https://img.shields.io/badge/docs-GitHub%20Pages-0969da)](https://keshavsoft.github.io/html-create/) [![Powered by json-to-html-zero](https://img.shields.io/badge/powered%20by-json--to--html--zero-6f42c1)](https://www.npmjs.com/package/json-to-html-zero) [![License: MIT](https://img.shields.io/badge/license-MIT-blue)](./package.json)

**[Docs (GitHub Pages)](https://keshavsoft.github.io/html-create/)** · **[npm](https://www.npmjs.com/package/html-create)** · **[GitHub](https://github.com/keshavsoft/html-create)** · **[Issues](https://github.com/keshavsoft/html-create/issues)**

---

## The KeshavSoft Data-to-App Pipeline

Start with one `datapackage.json` and run two tiny zero-flag commands, then serve `./public/` and `./openapi3.json` with `openapi-simple`:

```text
datapackage.json  (single source of truth)
  ├── npx datapackage-to-openapi <name>  →  ./openapi3.json
  └── npx html-create <name>             →  ./public/
                                              └── served with openapi-simple
```

| Package | Role | Docs | npm | GitHub |
| :--- | :--- | :--- | :--- | :--- |
| **`html-create`** *(this repo)* | `datapackage.json` + `<name>` → `public/` CRUD UI | [GitHub Pages](https://keshavsoft.github.io/html-create/) | [npm](https://www.npmjs.com/package/html-create) | [Repo](https://github.com/keshavsoft/html-create) |
| **`datapackage-to-openapi`** | `datapackage.json` + `<name>` → `openapi3.json` | [GitHub Pages](https://keshavsoft.github.io/datapackage-to-openapi/) | [npm](https://www.npmjs.com/package/datapackage-to-openapi) | [Repo](https://github.com/keshavsoft/datapackage-to-openapi) |
| **`openapi-simple`** | Serves `openapi3.json` as validated JSON-file CRUD API | [GitHub Pages](https://keshavsoft.github.io/openapi-simple/) | [npm](https://www.npmjs.com/package/openapi-simple) | [Repo](https://github.com/keshavsoft/openapi-simple) |
| **`json-to-html-zero`** | Zero-dependency HTML-as-JSON compiler used internally | [GitHub Pages](https://keshavsoft.github.io/json-to-html-zero/) | [npm](https://www.npmjs.com/package/json-to-html-zero) | [Repo](https://github.com/keshavsoft/json-to-html-zero) |

---

## `npx` Usage

No flags — pass a single resource `<name>`:

```bash
# Show usage and checks
npx html-create

# Read ./datapackage.json, find "vouchers", write ./public/
npx html-create vouchers

# Works for any resource name in resources[]
npx html-create voucherLines
```

### Checks Performed (in order)

1. **Output check first:** if `./public/` already exists, stops and asks you to delete it first (`exit 1`).
2. **Input check:** if `./datapackage.json` is missing or invalid JSON, prints a clear one-line error.
3. **Single-resource lookup:** uses `resources.find(item => item?.name === name)` — if not found, lists the available resource names.
4. **Generate `./public/`:** compiles static HTML via `json-to-html-zero`, prefixes fixed JS boilerplate with `const RESOURCE = ...`, and copies fixed `style.css`.

---

## What Gets Generated (`./public/`)

| File | How it is built | Role |
| :--- | :--- | :--- |
| **`public/show.html`** | Fixed `show.json` shell + generated `<thead>` columns (`Actions` included, empty `<tbody>`) | List page compiled with `json-to-html-zero` |
| **`public/show.js`** | `const RESOURCE = ...;` + fixed `show.js` boilerplate | Loads `/api/v1/<name>`, renders rows, handles `<dialog>` delete confirmation |
| **`public/create.html`** | Fixed `create.json` shell + generated field JSON nodes from `schema.fields` | Create / edit form compiled with `json-to-html-zero` |
| **`public/create.js`** | `const RESOURCE = ...;` + fixed `create.js` boilerplate | Post-interaction ARIA validation, `POST` create, `PATCH` edit via `?id=` |
| **`public/style.css`** | Copied verbatim (fixed file, zero hardcoded columns) | Container-query stacked table (`attr(data-label)`), validation styles, modal scroll lock |

### Field Type Mapping

Primary-key fields are skipped automatically on forms and tables.

| Table Schema `type` | HTML input | `create.js` / `show.js` handling |
| :--- | :--- | :--- |
| `string` | `<input type="text">` *(+ `minlength` if set)* | Trimmed string |
| `date` | `<input type="date">` | `YYYY-MM-DD` string |
| `number` | `<input type="number" step="any">` | Coerced with `Number(...)` |
| `integer` | `<input type="number" step="1">` | Coerced with `Number(...)` |
| `boolean` | `<input type="checkbox">` | `true`/`false`, displayed as `Yes`/`No` |

---

## Programmatic API

Requires Node.js `>=20` and ESM (`"type": "module"`). `package.json` exports `"."`, and `src/index.js` re-exports `./v3/index.js`:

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

---

## Package Layout

```text
html-create/
├── bin/
│   └── cli.js                  # npx html-create <name>
├── docs/
│   └── index.html              # GitHub Pages documentation site
├── src/
│   ├── index.js                # Re-exports highest version (./v3/index.js)
│   ├── v1/                     # Previous version (kept untouched)
│   ├── v2/                     # Previous version (kept untouched)
│   └── v3/
│       ├── index.js            # Public API & resource-to-JSON builders
│       └── templates/          # Fixed shells (create.json, show.json), style.css, create.js, show.js
└── test/
    ├── fixtures/
    │   └── datapackage.json
    ├── v1.test.js              # Previous version tests
    ├── v2.test.js              # Previous version tests
    └── v3.test.js              # v3 checks for package, validation, rendering, and CLI
```

Only `src`, `bin`, and `README.md` are included in the published npm tarball (`package.json` `"files"`).

---

## Tests

```bash
npm test
```

## License

MIT — [KeshavSoft](https://github.com/keshavsoft)
