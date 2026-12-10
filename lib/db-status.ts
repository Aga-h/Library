// "Database" on the portal: the hand-run SQL updates (prisma/manual-migrations) the database is
// still missing. What the code expects comes from its Prisma client, what the database has from its
// catalog, and each gap is matched to the first file that adds it — the file the owner pastes into
// Supabase's SQL Editor. Every file there is safe to run twice, so pasting one that has partly run
// is fine.
//
// Pure: lib/db-status-service.ts reads the database and the files.

/** What the code expects: each table's columns, and each enum type's values. */
export interface Expected {
  tables: Record<string, string[]>;
  enums: Record<string, string[]>;
}

/** What the database has, from its catalog. */
export interface Found {
  /** [table, column] for every column of every table. */
  columns: [string, string][];
  /** [type, value] for every value of every enum type. */
  enumValues: [string, string][];
  /** The tables with row level security on. */
  rlsOn: string[];
}

export type Gap =
  | { kind: "table"; table: string }
  | { kind: "column"; table: string; column: string }
  | { kind: "type"; type: string }
  | { kind: "value"; type: string; value: string }
  | { kind: "rls"; table: string };

/** One update to run: a file to paste, or (file null) the row level security lines written here. */
export interface Update {
  file: string | null;
  sql: string;
  /** What it adds that the database lacks. */
  adds: string[];
}

export interface Plan {
  /** In the order to run them: the files in filename order, then row level security. */
  updates: Update[];
  /** What the database lacks that no file adds: a new file has to be written. */
  unwritten: string[];
}

interface ModelShape {
  name: string;
  dbName: string | null;
  fields: readonly { name: string; kind: string }[];
}

/** What a Prisma client expects, from its models (Prisma.dmmf) and enums ($Enums). */
export function expectedFrom(models: readonly ModelShape[], enums: Record<string, Record<string, string>>): Expected {
  return {
    tables: Object.fromEntries(models.map((m) => [
      m.dbName ?? m.name,
      m.fields.filter((f) => f.kind === "scalar" || f.kind === "enum").map((f) => f.name),
    ])),
    enums: Object.fromEntries(Object.entries(enums).map(([type, values]) => [type, Object.values(values)])),
  };
}

/** What the database lacks. A missing table's columns and row level security come with it. */
export function findGaps(expected: Expected, found: Found): Gap[] {
  const tables = new Set(found.columns.map(([table]) => table));
  const columns = new Set(found.columns.map(([table, column]) => `${table}.${column}`));
  const types = new Set(found.enumValues.map(([type]) => type));
  const values = new Set(found.enumValues.map(([type, value]) => `${type}.${value}`));
  const rlsOn = new Set(found.rlsOn);
  const gaps: Gap[] = [];
  for (const [type, typeValues] of Object.entries(expected.enums)) {
    if (!types.has(type)) gaps.push({ kind: "type", type });
    else for (const value of typeValues) if (!values.has(`${type}.${value}`)) gaps.push({ kind: "value", type, value });
  }
  for (const [table, tableColumns] of Object.entries(expected.tables)) {
    if (!tables.has(table)) {
      gaps.push({ kind: "table", table });
      continue;
    }
    for (const column of tableColumns) if (!columns.has(`${table}.${column}`)) gaps.push({ kind: "column", table, column });
    if (!rlsOn.has(table)) gaps.push({ kind: "rls", table });
  }
  return gaps;
}

/** What one file can add to a database: tables, columns, enum types and values. */
export interface Adds {
  tables: Set<string>;
  columns: Set<string>;
  types: Set<string>;
  values: Set<string>;
}

/**
 * Read from the file's statements, comments left out. A column counts only from an
 * `ALTER TABLE … ADD COLUMN`: a `CREATE TABLE IF NOT EXISTS` never adds one to a table already there.
 */
export function addsOf(sql: string): Adds {
  const code = sql.replace(/--.*$/gm, "");
  const all = (re: RegExp) => [...code.matchAll(re)];
  return {
    tables: new Set([
      ...all(/CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?"(\w+)"/gi).map((m) => m[1]),
      ...all(/ALTER\s+TABLE\s+(?:IF\s+EXISTS\s+)?"\w+"\s+RENAME\s+TO\s+"(\w+)"/gi).map((m) => m[1]),
    ]),
    columns: new Set(
      all(/ALTER\s+TABLE\s+(?:IF\s+EXISTS\s+)?"(\w+)"\s+ADD\s+COLUMN\s+(?:IF\s+NOT\s+EXISTS\s+)?"(\w+)"/gi).map((m) => `${m[1]}.${m[2]}`),
    ),
    types: new Set(all(/CREATE\s+TYPE\s+"(\w+)"\s+AS\s+ENUM/gi).map((m) => m[1])),
    values: new Set(
      all(/ALTER\s+TYPE\s+"(\w+)"\s+ADD\s+VALUE\s+(?:IF\s+NOT\s+EXISTS\s+)?'(\w+)'/gi).map((m) => `${m[1]}.${m[2]}`),
    ),
  };
}

/** A gap as the owner reads it. */
export function describe(gap: Gap): string {
  switch (gap.kind) {
    case "table": return `table ${gap.table}`;
    case "column": return `column ${gap.table}.${gap.column}`;
    case "type": return `type ${gap.type}`;
    case "value": return `${gap.type} value ${gap.value}`;
    case "rls": return `row level security on ${gap.table}`;
  }
}

function covers(adds: Adds, gap: Gap): boolean {
  switch (gap.kind) {
    case "table": return adds.tables.has(gap.table);
    case "column": return adds.columns.has(`${gap.table}.${gap.column}`);
    case "type": return adds.types.has(gap.type);
    case "value": return adds.values.has(`${gap.type}.${gap.value}`);
    case "rls": return false;
  }
}

/**
 * The updates that close the gaps: each gap goes to the first file that adds it. Row level security
 * is one line a table, written here rather than found in a file. A table that comes in with a file
 * can uncover the next update — a later file adding a column to it — once that one has run.
 */
export function planFor(gaps: Gap[], migrations: { file: string; sql: string }[]): Plan {
  const files = [...migrations].sort((a, b) => a.file.localeCompare(b.file)).map((m) => ({ ...m, adds: addsOf(m.sql) }));
  const byFile = new Map<string, string[]>();
  const unwritten: string[] = [];
  const rls: string[] = [];
  for (const gap of gaps) {
    if (gap.kind === "rls") {
      rls.push(gap.table);
      continue;
    }
    const file = files.find((m) => covers(m.adds, gap))?.file;
    if (file) byFile.set(file, [...(byFile.get(file) ?? []), describe(gap)]);
    else unwritten.push(describe(gap));
  }
  const updates: Update[] = files
    .filter((m) => byFile.has(m.file))
    .map((m) => ({ file: m.file, sql: m.sql, adds: byFile.get(m.file)! }));
  if (rls.length) {
    updates.push({
      file: null,
      sql: rls.map((table) => `ALTER TABLE "${table}" ENABLE ROW LEVEL SECURITY;\n`).join(""),
      adds: [`row level security on ${rls.join(", ")}`],
    });
  }
  return { updates, unwritten };
}
