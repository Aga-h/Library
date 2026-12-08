/**
 * The portal's day: everything in the site that runs by the calendar, for one day — the study
 * planner's deadlines, the diet plan's meals, the skin care routine — and, on today, the SAT
 * flashcards due and the clothes due a wash. Each part is read on its own, so a part whose
 * migration hasn't run is only left out (or shown without its ticks), never the whole portal.
 */
import { db } from "@/lib/db";
import type { DateKey } from "@/lib/dates";
import type { QueueSummary } from "@/lib/flashcards";
import { flashcardsToday } from "@/lib/flashcard-service";
import { mealDay } from "@/lib/meal-plan";
import { dayTracking, type DayTracking } from "@/lib/meal-plan-service";
import { routineDay } from "@/lib/skin-care";
import { skinCareTicks } from "@/lib/skin-care-service";
import { dayTasks } from "@/lib/study-task-service";
import type { StudyLabel, StudyTask } from "@/lib/study-tasks";
import { washUrgency } from "@/lib/wash-calculator";

export type Agenda = {
  date: DateKey;
  today: DateKey;
  /** Due that day and, on today, every open task already overdue. Null before migration 039. */
  study: { tasks: StudyTask[]; subjects: StudyLabel[] } | null;
  /** The meals marked that day. Null on a day ahead or with no plan (the plan still shows), or before 038. */
  diet: DayTracking | null;
  /** The skin care steps ticked. Null on a day ahead, before the routine starts, or before 044. */
  skin: string[] | null;
  /** Today only, and only once the flashcards are in use. */
  flashcards: QueueSummary | null;
  /** Garments to wash now. Today only. */
  washNow: number | null;
};

export async function agenda(date: DateKey, today: DateKey): Promise<Agenda> {
  const past = date <= today;
  const isToday = date === today;
  const [study, diet, skin, flashcards, washNow] = await Promise.all([
    dayTasks(date, today),
    past && mealDay(date) ? dayTracking(date) : null,
    past && routineDay(date) ? skinCareTicks(date) : null,
    isToday ? flashcardsToday() : null,
    isToday ? db.garment.findMany().then((gs) => gs.filter((g) => washUrgency(g).urgency === "wash_now").length) : null,
  ]);
  return { date, today, study, diet, skin, flashcards, washNow };
}
