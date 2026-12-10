// `npm test`: every scripts/test-*.mjs, a few at a time. Each test's output is printed whole once it
// ends — its summary line when it passes, everything when it fails — and the run fails if any did.
// A new test file is picked up without touching package.json.
//
// Run some only: npm test -- wash gpa
import { spawn } from "node:child_process";
import { readdirSync } from "node:fs";
import { availableParallelism } from "node:os";
import { resolve } from "node:path";

const dir = import.meta.dirname;
const root = resolve(dir, "..");
const only = process.argv.slice(2);
const tests = readdirSync(dir)
  .filter((f) => /^test-.+\.mjs$/.test(f))
  .filter((f) => only.length === 0 || only.some((n) => f === `test-${n}.mjs` || f === n))
  .sort();

if (tests.length === 0) {
  console.error(`No test matches ${only.join(", ")}`);
  process.exit(1);
}

function run(file) {
  return new Promise((done) => {
    const started = Date.now();
    const child = spawn(
      process.execPath,
      [
        "--experimental-strip-types",
        // The .ts modules are ES modules in a package without "type": "module"; node says so, once
        // per test, four lines each time.
        "--disable-warning=MODULE_TYPELESS_PACKAGE_JSON",
        "--import", "./scripts/alias.mjs",
        `scripts/${file}`,
      ],
      { cwd: root },
    );
    let output = "";
    child.stdout.on("data", (d) => (output += d));
    child.stderr.on("data", (d) => (output += d));
    child.on("close", (code) => done({ file, code, output: output.trimEnd(), ms: Date.now() - started }));
  });
}

const queue = [...tests];
const results = [];
await Promise.all(
  Array.from({ length: Math.min(availableParallelism(), queue.length) }, async () => {
    while (queue.length) {
      const result = await run(queue.shift());
      const name = result.file.replace(/^test-|\.mjs$/g, "");
      const seconds = (result.ms / 1000).toFixed(1);
      if (result.code === 0) {
        console.log(`✓ ${name.padEnd(16)} ${seconds.padStart(5)}s  ${result.output.split("\n").pop()}`);
      } else {
        console.log(`✗ ${name} (exit ${result.code})\n${result.output}\n`);
      }
      results.push(result);
    }
  }),
);

const failed = results.filter((r) => r.code !== 0);
console.log(failed.length ? `\n${failed.length} of ${results.length} failed` : `\nAll ${results.length} passed`);
process.exit(failed.length ? 1 : 0);
