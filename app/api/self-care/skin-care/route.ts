import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { readJson, withErrors } from "@/lib/api-errors";
import { fromKey, isDateKey, todayKey } from "@/lib/dates";
import { routineDay, tickableSteps } from "@/lib/skin-care";
import { isMissingTable } from "@/lib/prisma-errors";

const schema = z.object({
  date: z.string().refine(isDateKey, "Not a date"),
  step: z.string().min(1),
  /** Done, or not done: the tick taken off. */
  done: z.boolean(),
});

/**
 * Tick a step of the skin care routine off, or take the tick off. Sets the state rather than
 * flipping it, so a repeated request lands the same. Only today and earlier, and only a step that
 * day's routine has: tonight's active is the weekly plan's, not any active.
 */
async function PUTHandler(request: Request) {
  const result = schema.safeParse(await readJson(request));
  if (!result.success) return NextResponse.json({ error: "Validation failed" }, { status: 400 });
  const { date, step, done } = result.data;

  if (date > todayKey()) return NextResponse.json({ error: "That day hasn't come yet" }, { status: 400 });
  const day = routineDay(date);
  if (!day) return NextResponse.json({ error: "The routine hadn't started on that day" }, { status: 400 });
  if (!tickableSteps(day).some((s) => s.key === step)) {
    return NextResponse.json({ error: "That step isn't in the routine for that day" }, { status: 400 });
  }

  const where = { date: fromKey(date), step };
  try {
    if (done) {
      await db.skinCareCheck.upsert({ where: { date_step: where }, create: where, update: {}, select: { step: true } });
    } else {
      await db.skinCareCheck.deleteMany({ where });
    }
  } catch (e) {
    if (!isMissingTable(e)) throw e;
    return NextResponse.json(
      { error: "Ticking steps off starts once 044-skin-care.sql has run in Supabase." },
      { status: 503 },
    );
  }
  return NextResponse.json({ step, done });
}

export const PUT = withErrors(PUTHandler);
