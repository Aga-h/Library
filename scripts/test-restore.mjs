// Restore from a backup: which files count as backups, the order tables go back in, the SQL for
// each, and what is left out and why. The SQL itself is run against Postgres by hand (see PROGRESS).
//
// Run: npm test -- restore
import { backupFile, insertOrder, insertSql, planRestore } from "../lib/restore.ts";
import { backupHead, backupTable, backupFoot } from "../lib/data-export.ts";

let pass = 0;
const failures = [];
function ok(cond, label) { if (cond) pass++; else failures.push(label); }
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// ─── What counts as a backup ─────────────────────────────────────────────────

const exported = backupHead("2026-12-10T08:00:00.000Z", ["SkinCareCheck"])
  + backupTable("Book", [{ id: "b1", title: "Dune", createdAt: "2026-01-02T03:04:05.000Z" }], true)
  + backupTable("BookSeries", [], false)
  + backupFoot();
const parsed = backupFile.safeParse(JSON.parse(exported));
ok(parsed.success && parsed.data.tables.Book[0].title === "Dune", "the file Download my data writes is a backup");
ok(!backupFile.safeParse({ exportedAt: "x" }).success, "no tables: not a backup");
ok(!backupFile.safeParse({ exportedAt: "x", tables: [] }).success, "tables as a list: not a backup");
ok(!backupFile.safeParse({ exportedAt: "x", tables: { Book: [["b1"]] } }).success, "a row that is a list: not a backup");
ok(!backupFile.safeParse({ exportedAt: "x", tables: { Book: [null] } }).success, "a row that is null: not a backup");
ok(!backupFile.safeParse({ tables: {} }).success, "no exportedAt: not a backup");
ok(!backupFile.safeParse([1, 2]).success && !backupFile.safeParse(null).success, "a list, or null: not a backup");

// ─── The order tables go back in ─────────────────────────────────────────────

const keys = [
  { table: "VocabReview", column: "cardId", parent: "VocabCard", references: "id" },
  { table: "VocabCard", column: "wordId", parent: "VocabWord", references: "id" },
  { table: "Book", column: "seriesId", parent: "BookSeries", references: "id" },
  { table: "BookSeries", column: "universeId", parent: "BookUniverse", references: "id" },
  { table: "Movie", column: "universeId", parent: "MovieUniverse", references: "id" },
];
const order = insertOrder(["VocabReview", "Book", "VocabCard", "BookSeries", "VocabWord", "BookUniverse", "Movie", "Garment"], keys);
const before = (a, b) => order.indexOf(a) < order.indexOf(b);
ok(order.length === 8 && new Set(order).size === 8, "every table once");
ok(before("VocabWord", "VocabCard") && before("VocabCard", "VocabReview"), "a chain of parents goes first to last");
ok(before("BookUniverse", "BookSeries") && before("BookSeries", "Book"), "universe, series, book");
ok(order.indexOf("Movie") >= 0, "a parent not in the file (MovieUniverse) doesn't hold its child back");
ok(same(insertOrder(["B", "A", "C"], []), ["A", "B", "C"]), "with no keys, by name");
const loop = insertOrder(["A", "B", "C"], [
  { table: "A", column: "b", parent: "B", references: "id" },
  { table: "B", column: "a", parent: "A", references: "id" },
]);
ok(same([...loop].sort(), ["A", "B", "C"]), `a loop of keys still lists every table once: ${loop}`);
ok(same(insertOrder(["T"], [{ table: "T", column: "parentId", parent: "T", references: "id" }]), ["T"]), "a table pointing at itself doesn't wait on itself");

// ─── The SQL for one table ───────────────────────────────────────────────────

const book = insertSql("Book", ["id", "title", "seriesId"], keys);
ok(book.includes(`json_populate_recordset(NULL::"Book", $1::json)`), "values come in as one JSON parameter, read as the table's types");
ok(book.includes(`INSERT INTO "Book" ("id", "title", "seriesId") SELECT r."id", r."title", r."seriesId" FROM r`), "only the columns given");
ok(book.includes("ON CONFLICT DO NOTHING"), "a row whose key is taken is left as the site has it");
ok(book.includes(`(r."seriesId" IS NULL OR EXISTS (SELECT 1 FROM "BookSeries" p WHERE p."id" = r."seriesId"))`), "a row whose parent isn't here is left out");
ok(book.includes("AS added") && book.includes("AS orphaned"), "answers what was added and what was left out");
ok(!book.includes("$2") && !book.includes("Dune"), "no value is ever in the SQL text");
const noParent = insertSql("Book", ["id", "title"], keys);
ok(noParent.includes("WHERE true") && !noParent.includes("BookSeries"), "a key whose column isn't restored isn't checked");
ok(insertSql('We"ird', ['co"l'], []).includes(`INSERT INTO "We""ird" ("co""l")`), "names are quoted, quotes doubled");

// ─── What a file restores ────────────────────────────────────────────────────

const file = {
  exportedAt: "2026-12-10T08:00:00.000Z",
  tables: {
    Book: [{ id: "b1", title: "Dune", oldColumn: "x", 'x"); DROP TABLE "Book"; --': 1 }, { id: "b2", title: "Emma" }],
    BookSeries: [{ id: "s1", name: "Dune" }],
    LoginAttempt: [{ ip: "1.2.3.4" }],
    Ghost: [{ id: "g1" }],
    Pending: [{ id: "p1" }],
    Empty: [],
  },
};
const catalog = {
  columns: { Book: ["id", "title", "seriesId", "createdAt"], BookSeries: ["id", "name", "universeId"], LoginAttempt: ["ip"], Empty: ["id"] },
  keys,
};
const plan = planRestore(file, ["Book", "BookSeries", "LoginAttempt", "Pending", "Empty"], catalog);
ok(same(plan.steps.map((s) => s.table), ["BookSeries", "Book"]), `steps: the parent first (${plan.steps.map((s) => s.table)})`);
const bookStep = plan.steps.find((s) => s.table === "Book");
ok(bookStep.sql.includes(`("id", "title")`), "a table's columns are the ones both the file and the database have");
ok(!bookStep.sql.includes("DROP") && !bookStep.sql.includes("oldColumn"), "a name only the file has never reaches the SQL");
ok(bookStep.rows === file.tables.Book, "the rows go as the file has them");
ok(same(plan.droppedColumns, ["Book.oldColumn", 'Book.x"); DROP TABLE "Book"; --']), `columns the database no longer has are named: ${JSON.stringify(plan.droppedColumns)}`);
ok(same(plan.skipped, [
  { table: "LoginAttempt", reason: "never in a backup" },
  { table: "Ghost", reason: "no longer on the site" },
  { table: "Pending", reason: "not in the database yet" },
]), `skipped, with reasons: ${JSON.stringify(plan.skipped)}`);
ok(!plan.steps.some((s) => s.table === "Empty") && !plan.skipped.some((s) => s.table === "Empty"), "an empty table is nothing to do, not a skip");
const stranger = planRestore({ exportedAt: "x", tables: { Book: [{ nothing: 1 }] } }, ["Book"], catalog);
ok(stranger.steps.length === 0 && stranger.skipped[0]?.reason === "none of its columns are in the database", "rows sharing no column with the table are skipped, not inserted empty");

if (failures.length) {
  console.error(`${pass} passed, ${failures.length} failed\n`);
  for (const f of failures) console.error("  ✗ " + f);
  process.exit(1);
}
console.log(`${pass} passed, 0 failed`);
