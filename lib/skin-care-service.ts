import { db } from "@/lib/db";
import { fromKey, type DateKey } from "@/lib/dates";
import { isMissingTable } from "@/lib/prisma-errors";

/**
 * The keys of the steps ticked on a day. Null until migration 044 has run, so the Skin Care page
 * can still show the routine without them.
 */
export async function skinCareTicks(date: DateKey): Promise<string[] | null> {
  try {
    const rows = await db.skinCareCheck.findMany({ where: { date: fromKey(date) }, select: { step: true } });
    return rows.map((r) => r.step);
  } catch (e) {
    if (isMissingTable(e)) return null;
    throw e;
  }
}
