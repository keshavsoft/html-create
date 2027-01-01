import { readdir } from "node:fs/promises";
import copyFiles from "./generatePublic/index.js";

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

import path from 'node:path';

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
  const destination = path.join(cwd, "public");

  await copyFiles({ sourceDir, destination });

  return true;
}

export default {
  DEFAULT_OUTPUT_DIR,
  HELP_TEXT,
  getAllowedTemplates,
  getHelpText,
  generatePublic
};