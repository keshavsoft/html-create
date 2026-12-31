import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { HELP_TEXT, PAGE_NAMES, generatePages, renderPage } from "../src/index.js";

const execFileAsync = promisify(execFile);
const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const CLI_PATH = path.join(ROOT_DIR, "bin", "cli.js");

test("package.json bin entry matches package name (fixes npx html-create)", async () => {
    const pkg = JSON.parse(await readFile(path.join(ROOT_DIR, "package.json"), "utf8"));
    assert.equal(pkg.name, "html-create");
    assert.equal(pkg.version, "2.0.0");
    assert.equal(pkg.bin?.["html-create"], "./bin/cli.js");
    assert.deepEqual(pkg.exports, { ".": "./src/index.js" });
    assert.equal(pkg.dependencies?.["json-to-html-zero"], "^1.3.3");
});

test("exports only create and show with flat cross-links and zero scripts", () => {
    assert.deepEqual(PAGE_NAMES, ["create", "show"]);
    assert.match(HELP_TEXT, /Only "create" and "show" are valid/);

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
    const tmp = await mkdtemp(path.join(os.tmpdir(), "hc-api-"));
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

test("CLI prints help on no args, help, and --help, and generates create.html & show.html", async () => {
    const tmp = await mkdtemp(path.join(os.tmpdir(), "hc-cli-"));
    try {
        for (const args of [[], ["help"], ["--help"], ["-h"]]) {
            const run = await execFileAsync(process.execPath, [CLI_PATH, ...args], { cwd: tmp });
            assert.match(run.stdout, /Usage: html-create/);
            assert.match(run.stdout, /Only "create" and "show" are valid/);
        }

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

test("CLI rejects invalid page names and flags with clear valid-pages help", async () => {
    await assert.rejects(
        () => execFileAsync(process.execPath, [CLI_PATH, "nope"]),
        (err) => {
            assert.match(err.stderr, /Invalid page "nope"/);
            assert.match(err.stderr, /Only "create" and "show" are valid/);
            assert.match(err.stderr, /Usage: html-create/);
            return true;
        }
    );

    await assert.rejects(
        () => execFileAsync(process.execPath, [CLI_PATH, "--bad"]),
        (err) => {
            assert.match(err.stderr, /Unknown flag\(s\): --bad/);
            assert.match(err.stderr, /Usage: html-create/);
            return true;
        }
    );
});
