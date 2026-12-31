import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PAGE_NAMES, generatePages, renderPage } from "../src/index.js";

const execFileAsync = promisify(execFile);
const CLI_PATH = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../bin/cli.js");

test("exports only create and show with flat cross-links and zero scripts", () => {
    assert.deepEqual(PAGE_NAMES, ["create", "show"]);

    const createHtml = renderPage("create");
    assert.match(createHtml, /^<!doctype html>/);
    assert.match(createHtml, /href="show\.html"/);
    assert.doesNotMatch(createHtml, /<script/i);

    const showHtml = renderPage("show");
    assert.match(showHtml, /^<!doctype html>/);
    assert.match(showHtml, /href="create\.html"/);
    assert.match(showHtml, /<th[^>]*>patientName<\/th>/);
    assert.match(showHtml, /<th[^>]*>mobile<\/th>/);
    assert.doesNotMatch(showHtml, /<script/i);
});

test("generatePages respects skip-existing and --force", async () => {
    const tmp = await mkdtemp(path.join(os.tmpdir(), "fho-api-"));
    try {
        const first = await generatePages({ targets: ["create", "show"], cwd: tmp });
        assert.deepEqual(first, { created: ["create.html", "show.html"], skipped: [] });

        await writeFile(path.join(tmp, "create.html"), "CUSTOM", "utf8");
        const second = await generatePages({ targets: ["create", "show"], cwd: tmp });
        assert.deepEqual(second, { created: [], skipped: ["create.html", "show.html"] });
        assert.equal(await readFile(path.join(tmp, "create.html"), "utf8"), "CUSTOM");

        const third = await generatePages({ targets: ["create"], cwd: tmp, force: true });
        assert.deepEqual(third, { created: ["create.html"], skipped: [] });
        assert.match(await readFile(path.join(tmp, "create.html"), "utf8"), /^<!doctype html>/);
    } finally {
        await rm(tmp, { recursive: true, force: true });
    }
});

test("CLI writes create.html and show.html into cwd and prints help with no args", async () => {
    const tmp = await mkdtemp(path.join(os.tmpdir(), "fho-cli-"));
    try {
        const help = await execFileAsync(process.execPath, [CLI_PATH], { cwd: tmp });
        assert.match(help.stdout, /Usage: frontend-html-only/);

        const createRun = await execFileAsync(process.execPath, [CLI_PATH, "create"], { cwd: tmp });
        assert.match(createRun.stdout, /created create\.html/);
        assert.match(await readFile(path.join(tmp, "create.html"), "utf8"), /<form /);

        const showRun = await execFileAsync(process.execPath, [CLI_PATH, "show"], { cwd: tmp });
        assert.match(showRun.stdout, /created show\.html/);
        assert.match(await readFile(path.join(tmp, "show.html"), "utf8"), /<table /);

        const skipRun = await execFileAsync(process.execPath, [CLI_PATH, "all"], { cwd: tmp });
        assert.match(skipRun.stdout, /skipped create\.html/);
        assert.match(skipRun.stdout, /skipped show\.html/);
    } finally {
        await rm(tmp, { recursive: true, force: true });
    }
});

test("CLI rejects unknown page names and flags", async () => {
    await assert.rejects(() => execFileAsync(process.execPath, [CLI_PATH, "nope"]));
    await assert.rejects(() => execFileAsync(process.execPath, [CLI_PATH, "--bad"]));
});
