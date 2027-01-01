import { cp, readdir } from "node:fs/promises";
import { returnString } from "json-to-html-zero";

export const DEFAULT_OUTPUT_DIR = "public";

const TEMPLATES_DIR = new URL("./templates/", import.meta.url);

export const HELP_TEXT = `Usage: node-init-ks <template>

Copies a starter template into the current working directory.

Behavior:
  1. Validates <template> against the directories in src/v3/templates/.
  2. Copies the selected template files into the current directory
     (overwriting existing files with the same names).

Help flags:
  help, -h, --h, -help, --help, -?, /?

Examples:
  node-init-ks simple
  node-init-ks public
  npx node-init-ks public

After scaffolding:
  npm install
  node app.js

Package: https://www.npmjs.com/package/node-init-ks`;

import fs from 'node:fs/promises';
import path from 'node:path';

const buildHtml = (pageSpec) => {
  return `<!doctype html>\n${returnString(pageSpec, 0)}\n`;
};

async function processJsonFiles(dirPath) {
  // Reads all files and subdirectories recursively
  const entries = await fs.readdir(dirPath, {
    recursive: true,
    withFileTypes: true
  });

  for (const entry of entries) {
    // Filter for files ending with .json (case-insensitive)
    if (entry.isFile() && path.extname(entry.name).toLowerCase() === '.json') {
      // entry.parentPath is available in Node v20.12+ / v22+ (falls back to entry.path)
      const fullPath = path.join(entry.parentPath || entry.path, entry.name);
      const nameOnly = path.parse(entry.name).name;

      const newPath = path.join(entry.parentPath || entry.path, `${nameOnly}.html`);

      // console.log(fullPath);

      const content = await fs.readFile(fullPath, 'utf8');
      const data = JSON.parse(content);
      const html = buildHtml(data);

      await fs.writeFile(newPath, html, 'utf8');

      console.log(nameOnly);
    }
  }
}

const afterCopy = (dirPath) => {

  processJsonFiles(dirPath);


};

export async function getAllowedTemplates() {
  const entries = await readdir(TEMPLATES_DIR, { withFileTypes: true });
  return entries
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name);
}

export async function getHelpText() {
  const allowedTemplates = await getAllowedTemplates();
  return `${HELP_TEXT}\n\nAllowed templates:\n  ${allowedTemplates.join("\n  ")}`;
}

export async function generatePublic({
  resourceName,
  cwd = process.cwd()
} = {}) {
  if (typeof resourceName !== "string" || !resourceName.trim()) {
    throw new Error("Missing resource <name>.");
  }

  const name = resourceName.trim();

  const allowedTemplates = await getAllowedTemplates();

  if (!allowedTemplates.includes(name)) {
    throw new Error(
      `Invalid template "${name}". Allowed templates: ${allowedTemplates.join(", ")}`
    );
  }

  const sourceDir = new URL(`./${name}`, TEMPLATES_DIR);

  await cp(sourceDir, cwd, { recursive: true });

  await afterCopy(cwd);

  return {
    created: [name],
    skipped: []
  };
}

export default {
  DEFAULT_OUTPUT_DIR,
  HELP_TEXT,
  getAllowedTemplates,
  getHelpText,
  generatePublic
};