// "Restore from a backup" (the portal's Backup, POST /api/restore): adds back every row of a backup
// file (lib/data-export.ts) that the site doesn't have. Nothing here is changed or deleted: a row
// whose key is already taken stays as the site has it. The route runs every table in one
// transaction, rolled back for the preview. This is the part that needs no database: reading the
// file, the order the tables go in, and the SQL for each.

import { z } from "zod";
import { LEFT_OUT } from "@/lib/data-export";

/** The file "Download my data" writes. Other keys (notInDatabase) are ignored. */
export const backupFile = z.object({
  exportedAt: z.string(),
  tables: z.record(z.string(), z.array(z.record(z.string(), z.unknown()))),
});
export type BackupFile = z.infer<typeof backupFile>;

/** A foreign key: `table`.`column` points at `parent`.`references`. */
export interface ForeignKey {
  table: string;
  column: string;
  parent: string;
  references: string;
}

/** The database as the restore needs it, from its catalog. */
export interface Catalog {
  /** Every table the database has, with its columns. */
  columns: Record<string, string[]>;
  keys: ForeignKey[];
}

/** One table's rows and the statement that adds them. */
export interface RestoreStep {
  table: string;
  sql: string;
  rows: Record<string, unknown>[];
}

export interface RestorePlan {
  steps: RestoreStep[];
  /** Tables in the file that aren't restored, and why. */
  skipped: { table: string; reason: string }[];
  /** "Table.column" in the file that the database no longer has: those values don't come back. */
  droppedColumns: string[];
}

/** What came of one table: its rows in the file, those added, and those left out because a row
 *  they point at isn't here. The rest were here already. */
export interface TableResult {
  table: string;
  inFile: number;
  added: number;
  orphaned: number;
}

export interface RestoreReport {
  exportedAt: string;
  applied: boolean;
  tables: TableResult[];
  skipped: RestorePlan["skipped"];
  droppedColumns: string[];
}

/** Parents before their children, so a row's parent is back before it is; otherwise by name. */
export function insertOrder(tables: string[], keys: ForeignKey[]): string[] {
  const left = new Set(tables);
  const order: string[] = [];
  while (left.size) {
    const ready = [...left]
      .filter((t) => !keys.some((k) => k.table === t && k.parent !== t && left.has(k.parent)))
      .sort();
    // A loop of keys can't go in order: its tables go by name, and a row whose parent isn't back
    // yet is left out rather than failing.
    const next = ready.length ? ready : [...left].sort().slice(0, 1);
    for (const t of next) {
      left.delete(t);
      order.push(t);
    }
  }
  return order;
}

const quote = (name: string) => `"${name.replaceAll('"', '""')}"`;

/**
 * Adds a table's rows from the JSON in $1: only the columns given (the rest take their defaults),
 * only rows whose parents are here, and only rows whose keys aren't taken (ON CONFLICT DO NOTHING:
 * the primary key or any other unique one). Answers how many were added, and how many were left
 * out for a missing parent. Postgres reads each value as its column's type: ISO dates and times,
 * arrays as JSON or as Postgres text ("{A,B}"), JSON as JSON.
 */
export function insertSql(table: string, columns: string[], keys: ForeignKey[]): string {
  const cols = columns.map(quote).join(", ");
  const parentsHere = keys
    .filter((k) => k.table === table && columns.includes(k.column))
    .map((k) => `(r.${quote(k.column)} IS NULL OR EXISTS (SELECT 1 FROM ${quote(k.parent)} p WHERE p.${quote(k.references)} = r.${quote(k.column)}))`)
    .join(" AND ") || "true";
  return [
    `WITH r AS (SELECT * FROM json_populate_recordset(NULL::${quote(table)}, $1::json)),`,
    `added AS (INSERT INTO ${quote(table)} (${cols}) SELECT ${columns.map((c) => `r.${quote(c)}`).join(", ")} FROM r WHERE ${parentsHere} ON CONFLICT DO NOTHING RETURNING 1)`,
    `SELECT (SELECT count(*) FROM added)::int AS added, (SELECT count(*) FROM r WHERE NOT (${parentsHere}))::int AS orphaned`,
  ].join("\n");
}

/**
 * What to run for a file: the tables both the site and the database have, in order, each with the
 * columns both the file and the database have. Every name in the SQL is one the database itself
 * gave; the file only decides which of them are used.
 */
export function planRestore(file: BackupFile, models: readonly string[], catalog: Catalog): RestorePlan {
  const skipped: RestorePlan["skipped"] = [];
  const droppedColumns: string[] = [];
  const tables: string[] = [];
  for (const [table, rows] of Object.entries(file.tables)) {
    if (LEFT_OUT.includes(table)) skipped.push({ table, reason: "never in a backup" });
    else if (!models.includes(table)) skipped.push({ table, reason: "no longer on the site" });
    else if (!catalog.columns[table]) skipped.push({ table, reason: "not in the database yet" });
    else if (rows.length) tables.push(table);
  }
  const steps: RestoreStep[] = [];
  for (const table of insertOrder(tables, catalog.keys)) {
    const rows = file.tables[table];
    const have = new Set(catalog.columns[table]);
    const inFile = [...new Set(rows.flatMap((row) => Object.keys(row)))];
    const columns = catalog.columns[table].filter((c) => inFile.includes(c));
    droppedColumns.push(...inFile.filter((c) => !have.has(c)).map((c) => `${table}.${c}`));
    if (columns.length) steps.push({ table, sql: insertSql(table, columns, catalog.keys), rows });
    else skipped.push({ table, reason: "none of its columns are in the database" });
  }
  return { steps, skipped, droppedColumns };
}
