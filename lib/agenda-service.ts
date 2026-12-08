/**
 * The portal's day: everything in the site that runs by the calendar, for one day — the study
 * planner's deadlines, the diet plan's meals, the skin care routine, the week's study goals — and,
 * on today, the SAT flashcards due and the first wash loads to run. Each part is read on its own,
 * so a part whose migration hasn't run is only left out (or shown without its ticks), never the
 * whole portal.
 */
import { db } from "@/lib/db";
import type { DateKey } from "@/lib/dates";
import type { QueueSummary } from "@/lib/flashcards";
import { flashcardsToday } from "@/lib/flashcard-service";
import { goalProgress, type GoalProgress } from "@/lib/goals";
import { mealDay } from "@/lib/meal-plan";
import { dayTracking, type DayTracking } from "@/lib/meal-plan-service";
import { routineDay } from "@/lib/skin-care";
import { skinCareTicks } from "@/lib/skin-care-service";
import { studyTotals, weekSecondsByModule, weeklyGoalMinutes } from "@/lib/study-service";
import { dayTasks } from "@/lib/study-task-service";
import type { StudyLabel, StudyTask } from "@/lib/study-tasks";
import { planWashLoads, washUrgency, type WashLoad } from "@/lib/wash-calculator";

/** A wash load as the portal shows it: its settings and its garments, most worn first. */
export type AgendaLoad = Pick<WashLoad<unknown>, "key" | "method" | "cycle" | "temperature"> & {
  /** `due` once the garment should be washed soon or now. */
  items: { name: string; colorGroup: string; due: boolean }[];
};

export type GoalLine = GoalProgress & { key: string; title: string };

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
  /** Today only: the first loads with something due, and how many more there are. Null with nothing to wash. */
  wash: { loads: AgendaLoad[]; more: number } | null;
  /** The week's goals as they stand that day: the overall one, if set, then each module's. */
  goals: GoalLine[];
};

/** The loads the portal shows before "N more". */
const FIRST_LOADS = 3;

export async function agenda(date: DateKey, today: DateKey): Promise<Agenda> {
  const past = date <= today;
  const isToday = date === today;
  const [study, diet, skin, flashcards, wash, goals] = await Promise.all([
    dayTasks(date, today),
    past && mealDay(date) ? dayTracking(date) : null,
    past && routineDay(date) ? skinCareTicks(date) : null,
    isToday ? flashcardsToday() : null,
    isToday ? washLoads() : null,
    weekGoals(date),
  ]);
  return { date, today, study, diet, skin, flashcards, wash, goals };
}

/** The wash loads with something due, in the order the wardrobe's planner runs them. */
async function washLoads(): Promise<Agenda["wash"]> {
  const loads = planWashLoads(await db.garment.findMany());
  if (loads.length === 0) return null;
  const due = loads.filter((l) => l.dueCount > 0);
  return {
    loads: due.slice(0, FIRST_LOADS).map((l) => ({
      key: l.key, method: l.method, cycle: l.cycle, temperature: l.temperature,
      items: l.items.map((g) => ({
        name: g.name, colorGroup: g.colorGroup, due: ["wash_soon", "wash_now"].includes(washUrgency(g).urgency),
      })),
    })),
    more: Math.max(0, due.length - FIRST_LOADS),
  };
}

/** Like the daily review's: the goals are today's, the time studied is the week's up to `date`. */
async function weekGoals(date: DateKey): Promise<GoalLine[]> {
  const [totals, byModule, overall, modules] = await Promise.all([
    studyTotals(date),
    weekSecondsByModule(date),
    weeklyGoalMinutes(),
    db.module.findMany({
      where: { weeklyGoalMinutes: { not: null } },
      select: { id: true, title: true, weeklyGoalMinutes: true },
      orderBy: { title: "asc" },
    }),
  ]);
  return [
    ...(overall ? [{ key: "overall", title: "All study", ...goalProgress(overall, totals.week, date) }] : []),
    ...modules.map((m) => ({ key: m.id, title: m.title, ...goalProgress(m.weeklyGoalMinutes!, byModule[m.id] ?? 0, date) })),
  ];
}
