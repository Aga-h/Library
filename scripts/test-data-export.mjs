// "Download my data": the pieces the route streams must join into one valid JSON file holding
// exactly the rows given, whatever the rows contain.
//
// Run: npm test -- data-export
import { backupFilename, backupHead, backupTable, backupFoot, LEFT_OUT } from "../lib/data-export.ts";

let pass = 0;
const failures = [];
function ok(cond, label) { if (cond) pass++; else failures.push(label); }

function file(exportedAt, missing, tables) {
  return backupHead(exportedAt, missing)
    + tables.map(([name, rows], i) => backupTable(name, rows, i === 0)).join("")
    + backupFoot();
}

const at = "2026-12-10T08:00:00.000Z";
const tricky = {
  id: "b1", title: "Quote \" and backslash \\ and newline\n and tab\t", author: "Çağ — 日本",
  pages: 412, rating: null, owned: false, tags: ["a", "b"], media: { nested: { deep: [1, 2.5] } },
  createdAt: new Date("2026-01-02T03:04:05.000Z"),
};
const tables = [
  ["Book", [tricky, { id: "b2", title: "Dune" }]],
  ["BookSeries", []],
  ["MealCheck", [{ date: new Date("2026-12-01T00:00:00.000Z"), meal: "breakfast" }]],
];

const text = file(at, ["SkinCareCheck"], tables);
let parsed = null;
try { parsed = JSON.parse(text); } catch (e) { failures.push(`the file is valid JSON (${e.message})`); }

if (parsed) {
  pass++;
  ok(parsed.exportedAt === at, "exportedAt");
  ok(JSON.stringify(parsed.notInDatabase) === '["SkinCareCheck"]', "tables not in the database are named");
  ok(JSON.stringify(Object.keys(parsed.tables)) === '["Book","BookSeries","MealCheck"]', "every table, in the order written");
  ok(parsed.tables.Book.length === 2, "every row");
  ok(parsed.tables.Book[0].title === tricky.title, "quotes, backslashes, newlines and tabs survive");
  ok(parsed.tables.Book[0].author === tricky.author, "non-ASCII text survives");
  ok(parsed.tables.Book[0].rating === null && parsed.tables.Book[0].owned === false, "null and false survive");
  ok(JSON.stringify(parsed.tables.Book[0].media) === JSON.stringify(tricky.media), "JSON columns keep their shape");
  ok(parsed.tables.Book[0].createdAt === "2026-01-02T03:04:05.000Z", "dates are ISO strings");
  ok(Array.isArray(parsed.tables.BookSeries) && parsed.tables.BookSeries.length === 0, "an empty table is an empty list");
  ok(parsed.tables.MealCheck[0].meal === "breakfast", "a table with a two-column key");
}

ok(text.split("\n").filter((l) => l.startsWith('      {"id":"b')).length === 2, "a row a line");
ok(JSON.parse(file(at, [], [])).tables && Object.keys(JSON.parse(file(at, [], [])).tables).length === 0, "no tables at all is still valid");
ok(JSON.parse(file(at, [], [["Only", []]])).tables.Only.length === 0, "a single empty table is valid");
ok(text.endsWith("\n"), "ends with a newline");

ok(backupFilename("2026-12-10") === "myportal-backup-2026-12-10.json", "file name carries the day");
ok(LEFT_OUT.includes("LoginAttempt"), "the login throttle's IP addresses are left out");

if (failures.length) {
  console.error(`${pass} passed, ${failures.length} failed\n`);
  for (const f of failures) console.error("  ✗ " + f);
  process.exit(1);
}
console.log(`${pass} passed, 0 failed`);
