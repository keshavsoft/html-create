#!/usr/bin/env node
import { HELP_TEXT, generatePages } from "../src/index.js";

async function main() {
    const args = process.argv.slice(2);
    if (args.length === 0 || args[0] === "help" || args.includes("-h") || args.includes("--help")) {
        console.log(HELP_TEXT);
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
    console.error(`Error: ${error.message}\n`);
    console.error(HELP_TEXT);
    process.exitCode = 1;
});
