#!/usr/bin/env node
import { DEFAULT_OUTPUT_DIR, HELP_TEXT, generatePublic } from "../src/index.js";

async function main() {
  const args = process.argv.slice(2);
  if (args.length === 0) {
    console.log(HELP_TEXT);
    return;
  }

  if (args.length > 1) {
    throw new Error(`Expected exactly one argument: <name>. Got: ${args.join(" ")}`);
  }

  const resourceName = args[0];
  if (resourceName.startsWith("-")) {
    throw new Error("Flags are not supported. Pass a single resource <name>.");
  }

  const result = await generatePublic({ resourceName, cwd: process.cwd() });

  if (result.skipped.length > 0) {
    console.error(`${DEFAULT_OUTPUT_DIR}/ already exists. Delete it first.`);
    process.exitCode = 1;
    return;
  }

  for (const file of result.created) console.log(`created ${file}`);
}

main().catch((error) => {
  console.error(`Error: ${error.message}\n`);
  console.error(HELP_TEXT);
  process.exitCode = 1;
});
