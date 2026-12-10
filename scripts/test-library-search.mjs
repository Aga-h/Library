// The library-wide search: query cleaning, literal matching, and the order a type's matches are shown in.
//
// Run: npm test -- library-search
import { cleanQuery, containsText, rankByTitle, QUERY_MAX } from "../lib/library-search.ts";

let pass = 0;
const failures = [];
function ok(cond, label) { if (cond) pass++; else failures.push(label); }

// --- cleanQuery
ok(cleanQuery(undefined) === "", "no query is empty");
ok(cleanQuery("") === "", "an empty query is empty");
ok(cleanQuery("   ") === "", "spaces alone are empty");
ok(cleanQuery("  dune ") === "dune", "trimmed");
ok(cleanQuery(["dune", "foundation"]) === "dune", "a repeated ?q= keeps the first");
ok(cleanQuery([]) === "", "an empty list is empty");
ok(cleanQuery("du\0ne") === "dune", "a NUL byte is dropped");
ok(cleanQuery("\0") === "", "a NUL byte alone is empty");
ok(cleanQuery("x".repeat(QUERY_MAX + 50)).length === QUERY_MAX, "cut at QUERY_MAX");
ok(cleanQuery("a".repeat(QUERY_MAX - 1) + " b") === "a".repeat(QUERY_MAX - 1), "no trailing space left by the cut");
ok(cleanQuery("Çocuk Kalbi") === "Çocuk Kalbi", "case and accents are kept for the database to match");

// --- containsText: the text is matched as it is, never as a LIKE pattern
const pat = (q) => containsText(q).contains;
ok(pat("dune") === "dune", "plain text is unchanged");
ok(pat("100%") === "100\\%", "% is escaped");
ok(pat("a_b") === "a\\_b", "_ is escaped");
ok(pat("C:\\x") === "C:\\\\x", "a backslash is escaped, so it cannot escape what follows");
ok(pat("%_%") === "\\%\\_\\%", "every wildcard, not just the first");
ok(containsText("x").mode === "insensitive", "case-insensitive");

// The escaped value as Postgres reads it, inside LIKE '%…%' with its default escape (backslash):
// unescape it again and it must be the query exactly.
const unescape = (p) => p.replace(/\\(.)/g, "$1");
for (const q of ["100%", "a_b", "back\\slash", "%", "_", "\\", "\\%", "50% off_now\\"]) {
  ok(unescape(pat(q)) === q, `round trip: ${JSON.stringify(q)}`);
}

// --- rankByTitle
const rows = [
  { title: "The Dune Encyclopedia", by: "a" },   // contains
  { title: "Children of Dune", by: "b" },        // contains
  { title: "Foundation", by: "Dune Press" },     // found by another column
  { title: "Dune", by: "c" },                    // starts with
  { title: "dune messiah", by: "d" },            // starts with, other case
];
const ranked = rankByTitle(rows, "Dune", (r) => r.title).map((r) => r.title);
ok(JSON.stringify(ranked) === JSON.stringify([
  "Dune", "dune messiah", "The Dune Encyclopedia", "Children of Dune", "Foundation",
]), `starts-with, then contains, then the rest, each in the given order — got ${ranked.join(" | ")}`);
ok(rankByTitle([], "x", (r) => r.title).length === 0, "nothing in, nothing out");
ok(rankByTitle(rows, "DUNE", (r) => r.title)[0].title === "Dune", "case does not matter");
const same = rankByTitle(rows, "zzz", (r) => r.title);
ok(same.every((r, i) => r === rows[i]), "no title matches: the given order is kept");
ok(rows[0].title === "The Dune Encyclopedia", "the input is not reordered in place");
ok(rankByTitle([{ name: "Saga" }], "sa", (r) => r.name)[0].name === "Saga", "any title field (comics have name)");

if (failures.length) {
  console.error(`${pass} passed, ${failures.length} failed\n`);
  for (const f of failures) console.error("  ✗ " + f);
  process.exit(1);
}
console.log(`${pass} passed, 0 failed`);
