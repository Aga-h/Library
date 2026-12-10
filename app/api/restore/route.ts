import { gunzipSync } from "node:zlib";
import { NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { withErrors } from "@/lib/api-errors";
import { refusedRow } from "@/lib/prisma-errors";
import { backupFile, planRestore, type Catalog, type RestoreReport, type TableResult } from "@/lib/restore";

// Adding a whole library back is a few seconds of inserts; the transaction gives up before this.
export const maxDuration = 60;

/** Unpacked, a backup may be this big (today's is 9 MB); past it the file is refused, not read. */
const MAX_UNPACKED = 256 * 1024 * 1024;

/** Thrown once the preview's counts are in, to roll it back. */
class Preview {}

/**
 * Body: a backup file, as written by GET /api/export — gzipped (Content-Type: application/gzip) by
 * the browser, which keeps it far under what Vercel (4.5 MB) and the proxy (10 MB) take. Without
 * ?apply=1 nothing is kept: the rows go in and are rolled back, and the counts are the preview.
 */
async function POSTHandler(request: Request) {
  const apply = new URL(request.url).searchParams.get("apply") === "1";
  const body = Buffer.from(await request.arrayBuffer());
  // A body past what the proxy buffers arrives cut short.
  if (body.length < Number(request.headers.get("content-length") ?? 0)) {
    return NextResponse.json({ error: "The file is too big to send." }, { status: 413 });
  }
  let file: ReturnType<typeof backupFile.safeParse> | null = null;
  try {
    const packed = request.headers.get("content-type") === "application/gzip";
    const text = (packed ? gunzipSync(body, { maxOutputLength: MAX_UNPACKED }) : body).toString("utf8");
    file = backupFile.safeParse(JSON.parse(text));
  } catch {
    // Not gzip, not JSON, or too big unpacked: all the same to the owner.
  }
  if (!file?.success) return NextResponse.json({ error: "That isn't a backup from this site." }, { status: 400 });

  // The tables and columns the database has, and its foreign keys, in one round trip. The SQL is
  // written from these names only.
  const [catalog] = await db.$queryRaw<[Catalog]>`
    SELECT
      (SELECT coalesce(json_object_agg(t.relname, t.columns), '{}') FROM (
         SELECT c.relname, json_agg(a.attname ORDER BY a.attnum) AS columns
           FROM pg_class c JOIN pg_attribute a ON a.attrelid = c.oid
          WHERE c.relnamespace = current_schema()::regnamespace AND c.relkind = 'r'
            AND a.attnum > 0 AND NOT a.attisdropped
          GROUP BY c.relname) t) AS "columns",
      (SELECT coalesce(json_agg(json_build_object(
                'table', child.relname, 'column', ca.attname, 'parent', parent.relname, 'references', pa.attname)), '[]')
         FROM pg_constraint k
         JOIN pg_class child ON child.oid = k.conrelid
         JOIN pg_class parent ON parent.oid = k.confrelid
         JOIN pg_attribute ca ON ca.attrelid = k.conrelid AND ca.attnum = k.conkey[1]
         JOIN pg_attribute pa ON pa.attrelid = k.confrelid AND pa.attnum = k.confkey[1]
        WHERE k.contype = 'f' AND k.connamespace = current_schema()::regnamespace
          AND cardinality(k.conkey) = 1) AS "keys"`;
  const plan = planRestore(file.data, Object.values(Prisma.ModelName), catalog);

  // All of it or none of it: one transaction, so a row the database refuses leaves nothing half-done.
  const tables: TableResult[] = [];
  let table = "";
  try {
    await db.$transaction(
      async (tx) => {
        for (const step of plan.steps) {
          table = step.table;
          const [{ added, orphaned }] = await tx.$queryRawUnsafe<{ added: number; orphaned: number }[]>(
            step.sql,
            JSON.stringify(step.rows),
          );
          tables.push({ table: step.table, inFile: step.rows.length, added, orphaned });
        }
        if (!apply) throw new Preview();
      },
      { maxWait: 10_000, timeout: 50_000 },
    );
  } catch (e) {
    if (!(e instanceof Preview)) {
      const refused = refusedRow(e);
      if (!refused) throw e;
      return NextResponse.json(
        { error: `Nothing was restored: the database refused a row of ${table} (${refused}).` },
        { status: 400 },
      );
    }
  }

  if (apply && tables.some((t) => t.added > 0)) {
    // The two summaries cached by tag; every other page reads the database as it opens.
    revalidateTag("library-stats", { expire: 0 });
    revalidateTag("finance-stats", { expire: 0 });
  }
  const report: RestoreReport = {
    exportedAt: file.data.exportedAt,
    applied: apply,
    tables,
    skipped: plan.skipped,
    droppedColumns: plan.droppedColumns,
  };
  return NextResponse.json(report);
}

export const POST = withErrors(POSTHandler);
