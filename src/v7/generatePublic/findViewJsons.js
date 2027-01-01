import { returnString } from "json-to-html-zero";

import fs from 'node:fs/promises';
import path from 'node:path';

const buildHtml = (pageSpec) => {
  return `<!doctype html>\n${returnString(pageSpec, 0)}\n`;
};

async function startFunc(entry) {
  if (entry.isFile() && entry.name.toLowerCase().endsWith('.view.json')) {
    const parentDir = entry.parentPath || entry.path;
    const fullPath = path.join(parentDir, entry.name);

    // Strip the full ".view.json" suffix (case-insensitive)
    const nameOnly = entry.name.replace(/\.view\.json$/i, '');
    const newPath = path.join(parentDir, `${nameOnly}.html`);

    const content = await fs.readFile(fullPath, 'utf8');
    const data = JSON.parse(content);
    const html = buildHtml(data);

    await fs.writeFile(newPath, html, 'utf8');

    console.log(nameOnly);
  }
};

export default startFunc;