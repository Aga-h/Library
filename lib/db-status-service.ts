// Reads what lib/db-status.ts compares: the database's catalog, and the SQL files that update it.

import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { $Enums, Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { expectedFrom, findGaps, planFor, type Found, type Plan } from "@/lib/db-status";

// Bundled with the portal by next.config.ts (outputFileTracingIncludes); not otherwise deployed.
const MIGRATIONS = path.join(process.cwd(), "prisma", "manual-migrations");

/** The updates the database is missing. One round trip; the files are read only when one is. */
export async function databaseStatus(): Promise<Plan> {
  const [found] = await db.$queryRaw<[Found]>`
    SELECT
      (SELECT coalesce(json_agg(json_build_array(c.relname, a.attname)), '[]')
         FROM pg_attribute a JOIN pg_class c ON c.oid = a.attrelid
        WHERE c.relnamespace = current_schema()::regnamespace AND c.relkind = 'r'
          AND a.attnum > 0 AND NOT a.attisdropped) AS "columns",
      (SELECT coalesce(json_agg(json_build_array(t.typname, e.enumlabel)), '[]')
         FROM pg_enum e JOIN pg_type t ON t.oid = e.enumtypid
        WHERE t.typnamespace = current_schema()::regnamespace) AS "enumValues",
      (SELECT coalesce(json_agg(c.relname), '[]')
         FROM pg_class c
        WHERE c.relnamespace = current_schema()::regnamespace AND c.relkind = 'r' AND c.relrowsecurity) AS "rlsOn"`;
  const gaps = findGaps(expectedFrom(Prisma.dmmf.datamodel.models, $Enums), found);
  if (!gaps.length) return { updates: [], unwritten: [] };
  const files = (await readdir(MIGRATIONS)).filter((file) => file.endsWith(".sql"));
  const migrations = await Promise.all(
    files.map(async (file) => ({ file, sql: await readFile(path.join(MIGRATIONS, file), "utf8") })),
  );
  return planFor(gaps, migrations);
}
