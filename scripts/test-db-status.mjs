// The portal's Database section: what a SQL file adds, what a database lacks, and which files close
// the gap, in order. Checked on small made-up cases, then on this repo's real schema and SQL files.
//
// Run: npm test -- db-status
import fs from "node:fs";
import path from "node:path";
import prismaClient from "@prisma/client";
import { addsOf, expectedFrom, findGaps, planFor, describe } from "../lib/db-status.ts";

let pass = 0;
const failures = [];
function ok(cond, label) { if (cond) pass++; else failures.push(label); }
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// ─── What a file adds ────────────────────────────────────────────────────────

const sql = `
-- A comment that mentions CREATE TABLE "Ghost" and ALTER TABLE "Ghost" ADD COLUMN "boo" adds nothing.
BEGIN;
CREATE TABLE IF NOT EXISTS "LoginAttempt" (
  "ip"      TEXT NOT NULL,
  CONSTRAINT "LoginAttempt_pkey" PRIMARY KEY ("ip")
);
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'FundSource') THEN
    CREATE TYPE "FundSource" AS ENUM ('BASE', 'EXTRA');
  END IF;
  CREATE TABLE "Plain" ("id" TEXT);
END $$;
ALTER TABLE "Expense"      ADD COLUMN IF NOT EXISTS "source" "FundSource" NOT NULL DEFAULT 'BASE';
alter table "Book" add column "pagesRead" INTEGER; -- then CREATE TYPE "Nope" in a trailing comment
ALTER TABLE "ShopProduct" ADD CONSTRAINT "ShopProduct_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "Shop"("id");
ALTER TABLE "EventModule" RENAME TO "Module";
ALTER TYPE "Stat" ADD VALUE IF NOT EXISTS 'LUCK';
ALTER TABLE "LoginAttempt" ENABLE ROW LEVEL SECURITY;
COMMIT;
`;
const adds = addsOf(sql);
ok(same([...adds.tables].sort(), ["LoginAttempt", "Module", "Plain"]), "tables: created, created in a DO block, and renamed to");
ok(same([...adds.columns].sort(), ["Book.pagesRead", "Expense.source"]), "columns: only ALTER TABLE … ADD COLUMN, any case or spacing");
ok(!adds.columns.has("LoginAttempt.ip"), "a column inside CREATE TABLE is not one it adds to an existing table");
ok(same([...adds.types], ["FundSource"]), "types: CREATE TYPE … AS ENUM");
ok(same([...adds.values], ["Stat.LUCK"]), "values: ALTER TYPE … ADD VALUE");
ok(!adds.tables.has("Ghost") && !adds.columns.has("Ghost.boo") && !adds.types.has("Nope"), "comments are left out");
ok(addsOf("").tables.size === 0 && addsOf("SELECT 1;").columns.size === 0, "a file that adds nothing");

// ─── What the code expects ───────────────────────────────────────────────────

const exp = expectedFrom(
  [
    { name: "Book", dbName: null, fields: [{ name: "id", kind: "scalar" }, { name: "status", kind: "enum" }, { name: "series", kind: "object" }] },
    { name: "Mapped", dbName: "mapped_table", fields: [{ name: "id", kind: "scalar" }] },
  ],
  { BookStatus: { READ: "READ", READING: "READING" } },
);
ok(same(exp.tables, { Book: ["id", "status"], mapped_table: ["id"] }), "columns are scalar and enum fields; relations are not; @@map names the table");
ok(same(exp.enums, { BookStatus: ["READ", "READING"] }), "enum values");

// ─── What the database lacks ─────────────────────────────────────────────────

const expected = {
  tables: { Book: ["id", "title", "ownedKindle"], LoginAttempt: ["ip"], MealCheck: ["id", "status"] },
  enums: { FundSource: ["BASE", "EXTRA"], Stat: ["STR", "LUCK"] },
};
const found = {
  columns: [["Book", "id"], ["Book", "title"], ["MealCheck", "id"], ["MealCheck", "status"], ["Other", "x"]],
  enumValues: [["Stat", "STR"], ["OtherType", "A"]],
  rlsOn: ["Book", "Other"],
};
const gaps = findGaps(expected, found);
ok(same(gaps.map(describe), [
  "type FundSource",
  "Stat value LUCK",
  "column Book.ownedKindle",
  "table LoginAttempt",
  "row level security on MealCheck",
]), `the gaps: ${JSON.stringify(gaps.map(describe))}`);
ok(!gaps.some((g) => g.kind !== "table" && g.table === "LoginAttempt"), "a missing table's columns and row level security come with it");
ok(findGaps(expected, {
  columns: [["Book", "id"], ["Book", "title"], ["Book", "ownedKindle"], ["LoginAttempt", "ip"], ["MealCheck", "id"], ["MealCheck", "status"]],
  enumValues: [["FundSource", "BASE"], ["FundSource", "EXTRA"], ["Stat", "STR"], ["Stat", "LUCK"]],
  rlsOn: ["Book", "LoginAttempt", "MealCheck"],
}).length === 0, "up to date: no gaps, and extra tables or types in the database don't count");

// ─── Which files close the gaps ──────────────────────────────────────────────

const files = [
  { file: "045-z.sql", sql: `CREATE TABLE IF NOT EXISTS "LoginAttempt" ("ip" TEXT);` },
  { file: "033-x.sql", sql: `CREATE TYPE "FundSource" AS ENUM ('BASE', 'EXTRA');\nCREATE TABLE IF NOT EXISTS "Installment" ("id" TEXT);` },
  { file: "031-y.sql", sql: `CREATE TYPE "FundSource" AS ENUM ('BASE', 'EXTRA');\nALTER TABLE "Expense" ADD COLUMN IF NOT EXISTS "source" "FundSource";` },
];
const plan = planFor([
  { kind: "table", table: "LoginAttempt" },
  { kind: "type", type: "FundSource" },
  { kind: "column", table: "Expense", column: "source" },
  { kind: "table", table: "Installment" },
  { kind: "column", table: "Book", column: "mystery" },
  { kind: "rls", table: "MealCheck" },
  { kind: "rls", table: "Shop" },
], files);
ok(same(plan.updates.map((u) => u.file), ["031-y.sql", "033-x.sql", "045-z.sql", null]), `in filename order, row level security last: ${JSON.stringify(plan.updates.map((u) => u.file))}`);
ok(same(plan.updates[0].adds, ["type FundSource", "column Expense.source"]), "a gap goes to the first file that adds it (031, not 033)");
ok(plan.updates[0].sql === files[2].sql, "an update's SQL is the file, word for word");
ok(plan.updates[3].sql === `ALTER TABLE "MealCheck" ENABLE ROW LEVEL SECURITY;\nALTER TABLE "Shop" ENABLE ROW LEVEL SECURITY;\n`, "row level security: a line a table");
ok(same(plan.updates[3].adds, ["row level security on MealCheck, Shop"]), "row level security: one line saying where");
ok(same(plan.unwritten, ["column Book.mystery"]), "what no file adds is said, not dropped");
ok(same(planFor([], files), { updates: [], unwritten: [] }), "nothing missing, nothing to run");
ok(planFor([{ kind: "value", type: "Stat", value: "LUCK" }], [{ file: "001.sql", sql: `CREATE TYPE "Stat" AS ENUM ('STR', 'LUCK');` }]).unwritten.length === 1,
  "a value missing from a type that exists needs ADD VALUE: re-creating the type can't add it");

// ─── This repo's schema and SQL files ────────────────────────────────────────

const dir = path.join(import.meta.dirname, "..", "prisma", "manual-migrations");
const real = fs.readdirSync(dir).filter((f) => f.endsWith(".sql")).map((file) => ({ file, sql: fs.readFileSync(path.join(dir, file), "utf8") }));
ok(real.length >= 45, `the SQL files are read (${real.length})`);
const code = expectedFrom(prismaClient.Prisma.dmmf.datamodel.models, prismaClient.$Enums);
ok(Object.keys(code.tables).length >= 48 && code.tables.Book.includes("ownedKindle") && code.enums.FundSource.includes("EXTRA"), "the code's schema comes from the Prisma client");

// A database with everything the code expects, then with pieces taken out.
const full = {
  columns: Object.entries(code.tables).flatMap(([t, cs]) => cs.map((c) => [t, c])),
  enumValues: Object.entries(code.enums).flatMap(([t, vs]) => vs.map((v) => [t, v])),
  rlsOn: Object.keys(code.tables),
};
const without = (drop) => ({
  columns: full.columns.filter(([t, c]) => !drop.tables?.includes(t) && !drop.columns?.includes(`${t}.${c}`)),
  enumValues: full.enumValues.filter(([t]) => !drop.types?.includes(t)),
  rlsOn: full.rlsOn.filter((t) => !drop.tables?.includes(t) && !drop.rls?.includes(t)),
});
const run = (drop) => planFor(findGaps(code, without(drop)), real);
const filesOf = (p) => p.updates.map((u) => u.file);

ok(same(run({}), { updates: [], unwritten: [] }), "the code's own schema is up to date");
ok(same(filesOf(run({ tables: ["LoginAttempt"] })), ["045-login-attempts.sql"]), "no LoginAttempt: run 045");
ok(same(filesOf(run({ columns: ["Book.googleBooksId", "Book.ownedKindle"] })), ["036-book-google-books.sql", "037-book-owned-kindle.sql"]), "two Book columns: 036 then 037");
ok(same(filesOf(run({ columns: ["MealCheck.status", "MealCheck.changes", "MealCheck.extras"] })), ["041-meal-choices.sql"]), "meal choices: 041");
ok(same(filesOf(run({ tables: ["VocabCard", "VocabReview"], types: ["VocabCardState", "VocabRunKind"], columns: ["VocabRun.kind", "VocabRun.pool"] })), ["034-flashcards-quick-tests.sql"]), "flashcards: 034 covers its tables, types and columns");
ok(same(filesOf(run({ types: ["FundSource"], tables: ["Installment"], columns: ["Expense.source", "Subscription.source"] })), ["031-fund-source.sql", "033-installments.sql"]), "fund source and installments: 031, 033");
ok(same(filesOf(run({ rls: ["Book"] })), [null]), "row level security off on one table: the one line");
const broken = run({ columns: ["Book.title"] });
ok(broken.updates.length === 0 && same(broken.unwritten, ["column Book.title"]), "a column no file adds is reported as unwritten");

if (failures.length) {
  console.error(`${pass} passed, ${failures.length} failed\n`);
  for (const f of failures) console.error("  ✗ " + f);
  process.exit(1);
}
console.log(`${pass} passed, 0 failed`);
