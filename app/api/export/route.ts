import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { withErrors } from "@/lib/api-errors";
import { todayKey } from "@/lib/dates";
import { LEFT_OUT, backupFilename, backupFoot, backupHead, backupTable } from "@/lib/data-export";

/** Tables read ahead while the file is written: enough to hide most of the round trips, few enough
 *  to leave the pool to the rest of the site. */
const READ_AHEAD = 3;

async function GETHandler() {
  // Every table the schema knows, but only those the database has: one whose migration has not
  // been run yet is named in the file instead. Each is read with SELECT *, so a column the schema
  // has and the database lacks (a migration not run) does not stop it either.
  const present = new Set(
    (await db.$queryRaw<{ table_name: string }[]>`
      SELECT table_name FROM information_schema.tables WHERE table_schema = current_schema()`
    ).map((r) => r.table_name),
  );
  const models = Object.values(Prisma.ModelName).filter((m) => !LEFT_OUT.includes(m));
  const tables = models.filter((m) => present.has(m));
  const notInDatabase = models.filter((m) => !present.has(m));

  // The names come from the schema, never from the request.
  const reads: Promise<unknown[]>[] = [];
  const readAhead = (from: number) => {
    while (reads.length < Math.min(from + READ_AHEAD, tables.length)) {
      const read = db.$queryRawUnsafe<unknown[]>(`SELECT * FROM "${tables[reads.length]}"`);
      read.catch(() => {}); // a read that fails before its turn is reported at its turn, not as unhandled
      reads.push(read);
    }
  };

  const encoder = new TextEncoder();
  let next = 0;
  // Streamed: Vercel caps a function's answer at 4.5 MB unless it is streamed, and the vocabulary
  // tests alone can grow past that.
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(encoder.encode(backupHead(new Date().toISOString(), notInDatabase)));
    },
    async pull(controller) {
      if (next === tables.length) {
        controller.enqueue(encoder.encode(backupFoot()));
        controller.close();
        return;
      }
      readAhead(next);
      try {
        const rows = await reads[next];
        controller.enqueue(encoder.encode(backupTable(tables[next], rows, next === 0)));
        next++;
      } catch (e) {
        // Too late for a JSON error: the download is cut off, and a cut-off file does not parse,
        // so it cannot be mistaken for a whole one.
        console.error("[api] export:", tables[next], e);
        controller.error(e);
      }
    },
  });

  return new Response(body, {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="${backupFilename(todayKey())}"`,
      "Cache-Control": "no-store",
    },
  });
}

export const GET = withErrors(GETHandler);
