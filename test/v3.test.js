import test from "node:test";
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { copyFile, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import {
  DEFAULT_INPUT_FILE,
  DEFAULT_OUTPUT_DIR,
  HELP_TEXT,
  OUTPUT_FILES,
  findResource,
  generatePublic,
  renderPage
} from "../src/index.js";

const execFileAsync = promisify(execFile);
const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const CLI_PATH = path.join(ROOT_DIR, "bin", "cli.js");
const SAMPLE_DATAPACKAGE = path.join(ROOT_DIR, "test", "fixtures", "datapackage.json");

test("package.json exposes v3 CLI and json-to-html-zero dependency", async () => {
  const pkg = JSON.parse(await readFile(path.join(ROOT_DIR, "package.json"), "utf8"));
  assert.equal(pkg.name, "html-create");
  assert.equal(pkg.version, "3.0.0");
  assert.equal(pkg.bin?.["html-create"], "./bin/cli.js");
  assert.deepEqual(pkg.exports, { ".": "./src/index.js" });
  assert.deepEqual(pkg.files, ["src", "bin", "README.md"]);
  assert.equal(pkg.dependencies?.["json-to-html-zero"], "^1.3.3");
});

test("findResource and renderPage build generic create/show HTML for any resource", async () => {
  const dp = JSON.parse(await readFile(SAMPLE_DATAPACKAGE, "utf8"));

  const vouchers = findResource(dp, "vouchers");
  assert.equal(vouchers.apiUrl, "/api/v1/vouchers");
  assert.deepEqual(vouchers.fields.map((f) => f.name), ["voucherNumber", "voucherDate", "reference"]);

  const createHtml = renderPage("create", vouchers);
  assert.match(createHtml, /^<!doctype html>/);
  assert.match(createHtml, /action="\/api\/v1\/vouchers"/);
  assert.match(createHtml, /id="voucherNumber"/);
  assert.match(createHtml, /type="date" id="voucherDate"/);
  assert.match(createHtml, /src="\.\/create\.js"/);
  assert.doesNotMatch(createHtml, /patientName|clinic-form|createAndRedirect/);

  const showHtml = renderPage("show", vouchers);
  assert.match(showHtml, /^<!doctype html>/);
  assert.match(showHtml, />Voucher Number<\/th>/);
  assert.match(showHtml, />Voucher Date<\/th>/);
  assert.match(showHtml, />Reference<\/th>/);
  assert.match(showHtml, />Actions<\/th>/);
  assert.match(showHtml, /<tbody id="table-body-id"><\/tbody>/);
  assert.match(showHtml, /src="\.\/show\.js"/);

  const lines = findResource(dp, "voucherLines");
  const linesCreate = renderPage("create", lines);
  assert.match(linesCreate, /action="\/api\/v1\/voucherLines"/);
  assert.match(linesCreate, /type="number" id="amount"/);
  assert.match(linesCreate, /step="any"/);
});

test("findResource validates datapackage structure and lists available names", async () => {
  const dp = JSON.parse(await readFile(SAMPLE_DATAPACKAGE, "utf8"));

  assert.throws(() => findResource(dp, ""), /Missing resource <name>/);
  assert.throws(() => findResource([], "vouchers"), /must be a JSON object/);
  assert.throws(() => findResource({ resources: [] }, "vouchers"), /non-empty resources array/);
  assert.throws(
    () => findResource(dp, "missing"),
    /Resource "missing" not found.*Available: vouchers, voucherLines/
  );
  assert.throws(
    () => findResource({ resources: [{ name: "empty", schema: { fields: [] } }] }, "empty"),
    /non-empty schema\.fields array/
  );
  assert.throws(
    () => findResource({ resources: [{ name: "pkOnly", schema: { primaryKey: ["id"], fields: [{ name: "id", type: "string" }] } }] }, "pkOnly"),
    /at least one non-primary-key field/
  );
  assert.throws(
    () => findResource({ resources: [{ name: "bad", schema: { fields: [{ name: "x", type: "object" }] } }] }, "bad"),
    /Unsupported Table Schema field type "object" on "x"/
  );
});

test("generatePublic checks public/ first, validates datapackage.json, and writes 5 files", async () => {
  const tmp = await mkdtemp(path.join(os.tmpdir(), "hc-v3-api-"));
  try {
    await assert.rejects(
      () => generatePublic({ resourceName: "vouchers", cwd: tmp }),
      /datapackage\.json not found in this folder/
    );

    const outDir = path.join(tmp, DEFAULT_OUTPUT_DIR);
    await mkdir(outDir);
    const skipped = await generatePublic({ resourceName: "vouchers", cwd: tmp });
    assert.deepEqual(skipped.created, []);
    assert.deepEqual(skipped.skipped, [DEFAULT_OUTPUT_DIR]);

    await rm(outDir, { recursive: true, force: true });
    await writeFile(path.join(tmp, DEFAULT_INPUT_FILE), "{bad json", "utf8");
    await assert.rejects(
      () => generatePublic({ resourceName: "vouchers", cwd: tmp }),
      /datapackage\.json is not valid JSON/
    );

    await copyFile(SAMPLE_DATAPACKAGE, path.join(tmp, DEFAULT_INPUT_FILE));
    const created = await generatePublic({ resourceName: "vouchers", cwd: tmp });
    assert.deepEqual(created.skipped, []);
    assert.deepEqual(created.created, OUTPUT_FILES.map((f) => `public/${f}`));

    const styleCss = await readFile(path.join(outDir, "style.css"), "utf8");
    assert.match(styleCss, /attr\(data-label\)/);
    assert.doesNotMatch(styleCss, /Voucher Date|voucherNumber/);

    const showJs = await readFile(path.join(outDir, "show.js"), "utf8");
    assert.match(showJs, /const RESOURCE = /);
    assert.match(showJs, /"apiUrl": "\/api\/v1\/vouchers"/);
  } finally {
    await rm(tmp, { recursive: true, force: true });
  }
});

test("CLI accepts zero flags and a single <name> argument", async () => {
  const tmp = await mkdtemp(path.join(os.tmpdir(), "hc-v3-cli-"));
  try {
    const noArgs = await execFileAsync(process.execPath, [CLI_PATH], { cwd: tmp });
    assert.equal(noArgs.stdout.trim(), HELP_TEXT);

    await assert.rejects(
      () => execFileAsync(process.execPath, [CLI_PATH, "a", "b"], { cwd: tmp }),
      (err) => {
        assert.match(err.stderr, /Expected exactly one argument: <name>/);
        return true;
      }
    );

    await assert.rejects(
      () => execFileAsync(process.execPath, [CLI_PATH, "--force"], { cwd: tmp }),
      (err) => {
        assert.match(err.stderr, /Flags are not supported/);
        return true;
      }
    );

    await copyFile(SAMPLE_DATAPACKAGE, path.join(tmp, DEFAULT_INPUT_FILE));
    await assert.rejects(
      () => execFileAsync(process.execPath, [CLI_PATH, "nope"], { cwd: tmp }),
      (err) => {
        assert.match(err.stderr, /Resource "nope" not found.*Available: vouchers, voucherLines/);
        return true;
      }
    );

    const run = await execFileAsync(process.execPath, [CLI_PATH, "voucherLines"], { cwd: tmp });
    assert.match(run.stdout, /created public\/show\.html/);
    assert.match(run.stdout, /created public\/create\.html/);

    await assert.rejects(
      () => execFileAsync(process.execPath, [CLI_PATH, "vouchers"], { cwd: tmp }),
      (err) => {
        assert.match(err.stderr, /public\/ already exists\. Delete it first\./);
        return true;
      }
    );
  } finally {
    await rm(tmp, { recursive: true, force: true });
  }
});

