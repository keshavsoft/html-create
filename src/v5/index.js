import { access, mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { returnString } from "json-to-html-zero";
import createSpec from "./templates/create.json" with { type: "json" };
import showSpec from "./templates/show.json" with { type: "json" };

export const DEFAULT_INPUT_FILE = "datapackage.json";
export const DEFAULT_OUTPUT_DIR = "public";
export const OUTPUT_FILES = Object.freeze([
  "show.html",
  "show.js",
  "create.html",
  "create.js",
  "style.css"
]);

const SUPPORTED_TYPES = new Set(["string", "date", "number", "integer", "boolean"]);
const TEMPLATES_DIR = new URL("./templates/", import.meta.url);

export const HELP_TEXT = `Usage: html-create <name>

Reads ./datapackage.json, finds the resource matching <name>,
and writes ./public/ (show.html, show.js, create.html, create.js, style.css).

Checks performed:
  1. Stops if ./public/ already exists (delete it first).
  2. Stops if ./datapackage.json is missing or invalid JSON.
  3. Finds the single resource matching <name> in resources[].
  4. Writes static HTML (via json-to-html-zero), JS boilerplate, and fixed CSS into ./public/.

Examples:
  npx html-create vouchers
  npx html-create voucherLines`;

function toLabel(name) {
  return String(name)
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/[_-]+/g, " ")
    .replace(/^./, (ch) => ch.toUpperCase());
}

function findNodeById(node, id) {
  if (!node || typeof node !== "object") return null;
  if (node.attributes?.id === id) return node;
  if (Array.isArray(node.children)) {
    for (const child of node.children) {
      const match = findNodeById(child, id);
      if (match) return match;
    }
  }
  return null;
}

export function findResource(datapackage, resourceName) {
  if (typeof resourceName !== "string" || !resourceName.trim()) {
    throw new Error("Missing resource <name>.");
  }

  if (!datapackage || typeof datapackage !== "object" || Array.isArray(datapackage)) {
    throw new Error("datapackage.json must be a JSON object.");
  }

  if (!Array.isArray(datapackage.resources) || datapackage.resources.length === 0) {
    throw new Error("datapackage.json must define a non-empty resources array.");
  }

  const name = resourceName.trim();
  const resource = datapackage.resources.find((item) => item?.name === name);
  if (!resource) {
    const available = datapackage.resources.map((item) => item?.name).filter(Boolean);
    const hint = available.length > 0 ? ` Available: ${available.join(", ")}.` : "";
    throw new Error(`Resource "${name}" not found in datapackage.json.${hint}`);
  }

  const rawFields = resource?.schema?.fields;
  if (!Array.isArray(rawFields) || rawFields.length === 0) {
    throw new Error(`Resource "${name}" must define a non-empty schema.fields array.`);
  }

  const pkFields = new Set(
    Array.isArray(resource.schema.primaryKey)
      ? resource.schema.primaryKey
      : resource.schema.primaryKey
        ? [resource.schema.primaryKey]
        : []
  );

  const fields = [];
  for (const field of rawFields) {
    if (!field || typeof field !== "object" || typeof field.name !== "string" || !field.name.trim()) {
      throw new Error("Every field in schema.fields must have a non-empty string name.");
    }
    if (!SUPPORTED_TYPES.has(field.type)) {
      throw new Error(`Unsupported Table Schema field type "${field.type}" on "${field.name}".`);
    }
    if (pkFields.has(field.name)) continue;

    fields.push({
      name: field.name,
      label: toLabel(field.name),
      type: field.type,
      description: field.description || "",
      required: Boolean(field.constraints?.required),
      minLength: field.constraints?.minLength
    });
  }

  if (fields.length === 0) {
    throw new Error(`Resource "${name}" must define at least one non-primary-key field.`);
  }

  return {
    name,
    label: toLabel(name),
    apiUrl: `/api/v1/${name}`,
    fields
  };
}

function buildFieldNode(field, index, total) {
  const hintId = `${field.name}-hint`;
  const errorId = `${field.name}-error`;

  if (field.type === "boolean") {
    const inputAttrs = {
      type: "checkbox",
      id: field.name,
      name: field.name
    };
    if (field.description) inputAttrs["aria-describedby"] = hintId;

    const children = [
      {
        tagName: "input",
        attributes: inputAttrs,
        classList: ["form-check-input"]
      },
      {
        tagName: "label",
        attributes: { for: field.name },
        classList: ["form-check-label"],
        textContent: field.label
      }
    ];

    if (field.description) {
      children.push({
        tagName: "span",
        attributes: { id: hintId },
        classList: ["field-hint"],
        textContent: field.description
      });
    }

    return {
      tagName: "div",
      classList: ["form-check", "mb-3"],
      children
    };
  }

  const inputType = field.type === "date"
    ? "date"
    : field.type === "number" || field.type === "integer"
      ? "number"
      : "text";

  const inputAttrs = {
    type: inputType,
    id: field.name,
    name: field.name,
    enterkeyhint: index === total - 1 ? "done" : "next",
    "data-error": errorId
  };

  if (field.description) inputAttrs["aria-describedby"] = hintId;
  if (field.required) inputAttrs.required = true;
  if (field.minLength !== undefined) inputAttrs.minlength = field.minLength;
  if (field.type === "number") inputAttrs.step = "any";
  if (field.type === "integer") inputAttrs.step = "1";

  const labelChildren = field.required
    ? [
      `${field.label} `,
      {
        tagName: "span",
        attributes: { "aria-hidden": "true" },
        textContent: "*"
      }
    ]
    : [field.label];

  const groupChildren = [
    {
      tagName: "label",
      attributes: { for: field.name },
      classList: ["form-label", "mb-1"],
      children: labelChildren
    }
  ];

  if (field.description) {
    groupChildren.push({
      tagName: "span",
      attributes: { id: hintId },
      classList: ["field-hint"],
      textContent: field.description
    });
  }

  groupChildren.push(
    {
      tagName: "input",
      attributes: inputAttrs,
      classList: ["form-control"]
    },
    {
      tagName: "div",
      attributes: { id: errorId },
      classList: ["field-error"],
      children: [
        {
          tagName: "span",
          attributes: { role: "img", "aria-label": "Error" },
          textContent: "!"
        },
        ` Please enter a valid ${field.label.toLowerCase()}.`
      ]
    }
  );

  return {
    tagName: "div",
    classList: ["mb-3"],
    children: groupChildren
  };
}

export function buildFormFieldsSpec(fields) {
  const nodes = fields.map((field, index) => buildFieldNode(field, index, fields.length));
  nodes.push({
    tagName: "div",
    classList: ["d-flex", "justify-content-end", "gap-2"],
    children: [
      {
        tagName: "a",
        attributes: { href: "show.html" },
        classList: ["btn", "btn-outline-secondary"],
        textContent: "Cancel"
      },
      {
        tagName: "button",
        attributes: { type: "submit", id: "submit-btn" },
        classList: ["btn", "btn-success"],
        textContent: "Save"
      }
    ]
  });
  return nodes;
}

export function buildStaticTableSpec(fields) {
  const columns = [...fields.map((field) => field.label), "Actions"];
  return {
    tagName: "table",
    attributes: {
      class: "table table-hover table-striped align-middle border mb-0",
      id: "table-tag-id"
    },
    children: [
      {
        tagName: "colgroup",
        attributes: { id: "table-colgroup-id" },
        children: columns.map(() => ({ tagName: "col" }))
      },
      {
        tagName: "thead",
        attributes: { class: "table-dark", id: "table-header-id" },
        children: [
          {
            tagName: "tr",
            attributes: { id: "table-header-row-id" },
            children: columns.map((label) => ({
              tagName: "th",
              attributes: {
                scope: "col",
                class: "py-3 px-3 fw-semibold text-uppercase small"
              },
              textContent: label
            }))
          }
        ]
      },
      {
        tagName: "tbody",
        attributes: { id: "table-body-id" },
        children: []
      }
    ]
  };
}

export function buildHtml(pageSpec) {
  return `<!doctype html>\n${returnString(pageSpec, 0)}\n`;
}

export function renderPage(pageName, resource) {
  if (pageName === "create") {
    const spec = structuredClone(createSpec);
    const titleNode = findNodeById(spec, "page-title");
    if (titleNode) titleNode.textContent = `${resource.label} — Create`;
    const headingNode = findNodeById(spec, "form-heading");
    if (headingNode) headingNode.textContent = `New ${resource.label}`;
    const formSlot = findNodeById(spec, "resource-form");
    if (!formSlot) {
      throw new Error('Missing id="resource-form" mount slot in create.json.');
    }
    formSlot.attributes.action = resource.apiUrl;
    formSlot.children = buildFormFieldsSpec(resource.fields);
    return buildHtml(spec);
  }

  if (pageName === "show") {
    const spec = structuredClone(showSpec);
    const titleNode = findNodeById(spec, "page-title");
    if (titleNode) titleNode.textContent = `${resource.label} — Show All`;
    const headingNode = findNodeById(spec, "page-heading");
    if (headingNode) headingNode.textContent = resource.label;
    const tableSlot = findNodeById(spec, "table");
    if (!tableSlot) {
      throw new Error('Missing id="table" mount slot in show.json.');
    }
    tableSlot.children = [buildStaticTableSpec(resource.fields)];
    return buildHtml(spec);
  }

  throw new Error(`Invalid page "${pageName}". Expected "create" or "show".`);
}

async function fileExists(targetPath) {
  try {
    await access(targetPath);
    return true;
  } catch {
    return false;
  }
}

async function readTemplate(fileName) {
  return readFile(new URL(fileName, TEMPLATES_DIR), "utf8");
}

export async function generatePublic({
  resourceName,
  cwd = process.cwd()
} = {}) {
  if (typeof resourceName !== "string" || !resourceName.trim()) {
    throw new Error("Missing resource <name>.");
  }

  const name = resourceName.trim();
  const inputPath = path.resolve(cwd, DEFAULT_INPUT_FILE);
  const outputDir = path.resolve(cwd, DEFAULT_OUTPUT_DIR);

  if (await fileExists(outputDir)) {
    return { created: [], skipped: [DEFAULT_OUTPUT_DIR], outputDir, resourceName: name };
  }

  let raw;
  try {
    raw = await readFile(inputPath, "utf8");
  } catch (error) {
    if (error?.code === "ENOENT") {
      throw new Error(`${DEFAULT_INPUT_FILE} not found in this folder.`);
    }
    throw error;
  }

  let datapackage;
  try {
    datapackage = JSON.parse(raw);
  } catch (error) {
    throw new Error(`${DEFAULT_INPUT_FILE} is not valid JSON: ${error.message}`);
  }

  const resource = findResource(datapackage, name);
  const configBanner = `const RESOURCE = ${JSON.stringify(resource, null, 2)};\n\n`;

  const [showJsTemplate, createJsTemplate, styleCss] = await Promise.all([
    readTemplate("show.js"),
    readTemplate("create.js"),
    readTemplate("style.css")
  ]);

  const files = {
    "show.html": renderPage("show", resource),
    "show.js": `${configBanner}${showJsTemplate}`,
    "create.html": renderPage("create", resource),
    "create.js": `${configBanner}${createJsTemplate}`,
    "style.css": styleCss
  };

  await mkdir(outputDir, { recursive: true });
  const created = [];
  for (const fileName of OUTPUT_FILES) {
    await writeFile(path.join(outputDir, fileName), files[fileName], "utf8");
    created.push(`${DEFAULT_OUTPUT_DIR}/${fileName}`);
  }

  return { created, skipped: [], outputDir, resourceName: name };
}

export default {
  DEFAULT_INPUT_FILE,
  DEFAULT_OUTPUT_DIR,
  OUTPUT_FILES,
  HELP_TEXT,
  findResource,
  buildFormFieldsSpec,
  buildStaticTableSpec,
  buildHtml,
  renderPage,
  generatePublic
};

