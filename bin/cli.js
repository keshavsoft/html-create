#!/usr/bin/env node
import { PAGE_NAMES, generatePages } from "../src/index.js";

const HELP_TEXT = `Usage: frontend-html-only <page...> [--force]

Pages:
  create        Write create.html into the current directory
  show          Write show.html into the current directory
  all           Write all pages (create.html and show.html)

Flags:
  --force       Overwrite existing HTML files
  -h, --help    Show this help message

Examples:
  npx frontend-html-only create
  npx frontend-html-only show
  npx frontend-html-only create show
  npx frontend-html-only all --force
`;

async function main() {
    const args = process.argv.slice(2);
    if (args.length === 0 || args.includes("-h") || args.includes("--help")) {
        console.log(HELP_TEXT.trimEnd());
        return;
    }

    const force = args.includes("--force");
    const targets = args.filter((arg) => !arg.startsWith("-"));
    const unknownFlags = args.filter((arg) => arg.startsWith("-") && arg !== "--force");
    if (unknownFlags.length > 0) {
        throw new Error(`Unknown flag(s): ${unknownFlags.join(", ")}`);
    }

    const result = await generatePages({ targets, cwd: process.cwd(), force });

    for (const file of result.created) console.log(`created ${file}`);
    for (const file of result.skipped) console.log(`skipped ${file} (use --force to overwrite)`);
}

main().catch((error) => {
    console.error(`Error: ${error.message}`);
    console.error(`Valid pages: ${PAGE_NAMES.join(", ")}, all`);
    process.exitCode = 1;
});
