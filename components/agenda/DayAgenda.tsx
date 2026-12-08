"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { ArrowRight, ChevronLeft, ChevronRight } from "lucide-react";
import { addDays } from "@/lib/dates";
import type { Agenda, AgendaLoad, GoalLine } from "@/lib/agenda-service";
import { paceText } from "@/lib/goals";
import { mealDay } from "@/lib/meal-plan";
import { balanceDay, type MealState, type MealStates } from "@/lib/meal-adjust";
import { dequeue, reach, tickId } from "@/lib/diet-queue";
import { NIGHT_NAMES, ROUTINE_START, routineDay, type Step } from "@/lib/skin-care";
import { formatDuration } from "@/lib/study";
import { deadlineLabel, deadlineTone, type StudyTask } from "@/lib/study-tasks";
import { longDate } from "@/components/self-care/DietDay";
import { TONE } from "@/components/study/TaskRow";
import { COLOR_LABELS, COLOR_SWATCH, colorOf, METHOD_LABELS } from "@/components/wardrobe/WashGroupsView";

const errorOf = async (res: Response) => ((await res.json().catch(() => ({}))) as { error?: string }).error ?? "Something went wrong";

const withMeal = (states: MealStates, key: string, state: MealState | null): MealStates => {
  const next = { ...states };
  if (state) next[key] = state;
  else delete next[key];
  return next;
};
const withKey = (set: ReadonlySet<string>, key: string, on: boolean) => {
  const next = new Set(set);
  if (on) next.add(key);
  else next.delete(key);
  return next;
};

/**
 * The portal's day: what every section has on it — the skin care morning, the diet plan's
 * meals, the study planner's deadlines (and, on today, what is overdue), the skin care evening,
 * and on today the flashcards due and the first wash loads to run — in the order the day runs,
 * with the week's study goals at the foot. Each thing is ticked off here through its own
 * section's API, as on its own page; a part that can't be ticked yet (a day ahead, a migration
 * not run) shows without boxes. Keyed by date by the portal, so moving to another day starts
 * afresh.
 */
export default function DayAgenda({ agenda, clock }: { agenda: Agenda; clock: string }) {
  const { date, today } = agenda;
  const found = mealDay(date);
  const routine = routineDay(date);

  const [meals, setMeals] = useState<MealStates>(agenda.diet?.meals ?? {});
  const [skin, setSkin] = useState<ReadonlySet<string>>(() => new Set(agenda.skin ?? []));
  const [tasks, setTasks] = useState<StudyTask[]>(agenda.study?.tasks ?? []);
  // Things with a request in flight: a second tap waits, so two requests never race each other.
  const [saving, setSaving] = useState<ReadonlySet<string>>(new Set());
  const [error, setError] = useState<string | null>(null);
  const [signIn, setSignIn] = useState(false);

  /** Show the change at once; take it back if the site doesn't take it. True when it did. */
  async function save(id: string, apply: () => void, undo: () => void, request: () => Promise<Response>) {
    if (saving.has(id)) return false;
    apply();
    setError(null);
    setSignIn(false);
    setSaving((s) => withKey(s, id, true));
    try {
      const res = await request();
      if (res.ok) return true;
      undo();
      if (res.status === 401) setSignIn(true);
      else setError(await errorOf(res));
    } catch {
      undo();
      setError("Couldn't reach the site, so that wasn't saved. Try again when you're online.");
    } finally {
      setSaving((s) => withKey(s, id, false));
    }
    return false;
  }

  // ─── Diet: ticked as on the Diet page, eaten with the add-ons the rest of the day needs ───
  const balance = found ? balanceDay(found.day, found.plan, meals) : null;
  const tickMeal = async (key: string) => {
    if (!found) return;
    const before = meals[key] ?? null;
    const changes = balanceDay(found.day, found.plan, withMeal(meals, key, null)).rows.find((r) => r.key === key)?.changes ?? [];
    const next: MealState | null = before?.status === "ate" ? null : { status: "ate", changes: changes.map((c) => c.id), extras: [] };
    const ok = await save(`meal:${key}`, () => setMeals((m) => withMeal(m, key, next)), () => setMeals((m) => withMeal(m, key, before)),
      () => reach("/api/self-care/meals", "PUT", { date, meal: key, status: next?.status ?? null, changes: next?.changes ?? [], extras: [] }));
    // A mark of this meal still waiting in the Diet app's offline queue would undo this one.
    if (ok) await dequeue(tickId(date, key)).catch(() => undefined);
  };

  const tickStep = (key: string) => {
    const on = !skin.has(key);
    return save(`skin:${key}`, () => setSkin((s) => withKey(s, key, on)), () => setSkin((s) => withKey(s, key, !on)),
      () => reach("/api/self-care/skin-care", "PUT", { date, step: key, done: on }));
  };

  const tickTask = (task: StudyTask) => {
    const status = task.status === "COMPLETED" ? "NOT_STARTED" : "COMPLETED";
    const set = (s: StudyTask["status"]) => setTasks((ts) => ts.map((t) => (t.id === task.id ? { ...t, status: s } : t)));
    return save(`task:${task.id}`, () => set(status), () => set(task.status),
      () => reach(`/api/study/tasks/${task.id}`, "PATCH", { status }));
  };

  // ─── What there is to tick, and how much of it is done ───
  const mealRows = balance?.rows.filter((r) => r.counted) ?? [];
  const skinOn = agenda.skin !== null;
  const dietOn = agenda.diet !== null;
  const studyOn = agenda.study !== null;
  const skinCounted = routine ? [...routine.morning, ...routine.evening].filter((s) => !s.info) : [];
  const counted = [
    ...(skinOn ? skinCounted.map((s) => skin.has(s.key)) : []),
    ...(dietOn ? mealRows.map((r) => r.state !== null) : []),
    ...tasks.map((t) => t.status === "COMPLETED"),
  ];
  const done = counted.filter(Boolean).length;

  const subjects = new Map((agenda.study?.subjects ?? []).map((s) => [s.id, s.name]));
  const isToday = date === today;
  const heading = isToday ? "Today" : date === addDays(today, 1) ? "Tomorrow" : date === addDays(today, -1) ? "Yesterday" : "Day";
  const flash = agenda.flashcards;
  const flashLeft = flash ? flash.new + flash.learning + flash.review : 0;

  const stepRow = (step: Step, extra?: string) => (
    <Row key={step.key} title={step.title} meta={[step.product, extra].filter(Boolean).join(" · ")}
      checked={skin.has(step.key)} onToggle={skinOn && !step.info ? () => tickStep(step.key) : undefined} />
  );

  return (
    <section aria-label="The day's to-dos">
      <div className="flex items-center justify-between gap-3 mb-2">
        <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wide">{heading}</h2>
        <div className="flex items-center gap-1">
          <Link href={`/?day=${addDays(date, -1)}`} scroll={false} aria-label="Previous day"
            className="p-1.5 max-sm:p-2.5 rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-100 transition-colors">
            <ChevronLeft className="w-4 h-4" />
          </Link>
          <Link href={`/?day=${addDays(date, 1)}`} scroll={false} aria-label="Next day"
            className="p-1.5 max-sm:p-2.5 rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-100 transition-colors">
            <ChevronRight className="w-4 h-4" />
          </Link>
          {!isToday && (
            <Link href="/" scroll={false}
              className="px-2.5 py-1.5 max-sm:py-2.5 rounded-lg border border-gray-200 text-xs font-semibold text-gray-700 hover:bg-gray-100 transition-colors">
              Today
            </Link>
          )}
        </div>
      </div>

      <div className="bg-white border border-gray-200 rounded-xl">
        <div className="flex items-end justify-between gap-3 px-4 py-3">
          <p className="font-semibold text-gray-900">{longDate(date)}</p>
          {counted.length > 0 && (
            <p className="text-right flex-shrink-0">
              <span className="block text-2xl font-bold text-gray-900 tabular-nums">{done}/{counted.length}</span>
              <span className="block text-xs text-gray-500">done</span>
            </p>
          )}
        </div>

        {error && <p role="alert" className="mx-4 mb-3 bg-red-50 border border-red-200 text-red-700 rounded-lg px-3 py-2 text-sm">{error}</p>}
        {signIn && (
          <p role="alert" className="mx-4 mb-3 bg-sky-50 border border-sky-200 text-sky-800 rounded-lg px-3 py-2 text-sm">
            Sign in again to tick things off.{" "}
            <Link href="/login?from=/" className="font-semibold underline underline-offset-2">Sign in</Link>
          </p>
        )}

        {routine ? (
          <Group title="Skin care · morning" href={`/self-care/skin-care?date=${date}`}>
            {routine.morning.map((s) => stepRow(s))}
          </Group>
        ) : date >= today && date < ROUTINE_START && (
          <Group title="Skin care" href={`/self-care/skin-care?date=${date}`}
            note={`The routine starts on ${longDate(ROUTINE_START)}.`} />
        )}

        <Group title="Diet" href={`/self-care?date=${date}`}
          note={!found ? "No meal plan for this day." : found.day.home ? "The at-home day is an option too: on the Diet page." : undefined}>
          {mealRows.map((r) => {
            const figure = r.meal.kcal === null && r.changes.length === 0 ? null : `${r.kcal.toLocaleString("en-US")} kcal`;
            return (
              <Row key={r.key} title={r.meal.what} checked={r.state?.status === "ate"}
                meta={[r.meal.time, r.state?.status === "skipped" ? "skipped" : figure].filter(Boolean).join(" · ")}
                onToggle={dietOn ? () => tickMeal(r.key) : undefined} />
            );
          })}
        </Group>

        {studyOn && (
          <Group title="Study planner" href="/study/tasks" note={tasks.length === 0 ? "Nothing due." : undefined}>
            {tasks.map((t) => {
              const subject = t.subjectId ? subjects.get(t.subjectId) : undefined;
              const tone = deadlineTone(t, today, clock);
              return (
                <Row key={t.id} title={t.title} checked={t.status === "COMPLETED"} onToggle={() => tickTask(t)}
                  meta={
                    <>
                      {subject && `${subject} · `}
                      <span className={t.status === "COMPLETED" ? "" : TONE[tone]}>{deadlineLabel(t, today, clock)}</span>
                    </>
                  } />
              );
            })}
          </Group>
        )}

        {routine && (
          <Group title={`Skin care · evening · ${NIGHT_NAMES[routine.night].toLowerCase()}`} href={`/self-care/skin-care?date=${date}`}>
            {routine.evening.map((s) => stepRow(s))}
            {routine.shower.map((s) => stepRow(s, "when you shower"))}
          </Group>
        )}

        {flash && flashLeft > 0 && (
          <Group title="Also today">
            <LinkRow href="/study/sat-vocab/flashcards" title="SAT flashcards"
              meta={`${flash.new} new · ${flash.learning} learning · ${flash.review} to review`} />
          </Group>
        )}

        {agenda.wash && (
          <Group title="Wash loads" href={WASH_LOADS} note={agenda.wash.loads.length === 0 ? "Nothing due a wash." : undefined}>
            {agenda.wash.loads.map((load) => <LoadRow key={load.key} load={load} />)}
            {agenda.wash.more > 0 && (
              <LinkRow href={WASH_LOADS} title={`${agenda.wash.more} more ${agenda.wash.more === 1 ? "load" : "loads"} with something due`}
                meta="On the wardrobe's wash loads" />
            )}
          </Group>
        )}

        <Group title="Weekly study goals" href="/study"
          note={agenda.goals.length === 0 ? "No weekly goals set." : undefined}>
          {agenda.goals.map((g) => <GoalRow key={g.key} goal={g} />)}
        </Group>
      </div>
    </section>
  );
}

/** A section's part of the day: a light bar with its name and a way to its page, then its rows. */
function Group({ title, href, note, children }: { title: string; href?: string; note?: string; children?: ReactNode }) {
  return (
    <div>
      <div className="flex items-center justify-between gap-3 px-4 py-2 bg-gray-50">
        <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wide">{title}</h3>
        {href && (
          <Link href={href} aria-label={`Open ${title.split(" · ")[0]}`}
            className="p-1 max-sm:p-2 -m-1 max-sm:-m-2 rounded text-gray-400 hover:text-gray-900 transition-colors">
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        )}
      </div>
      {note && <p className="px-4 py-2.5 text-sm text-gray-500">{note}</p>}
      {children && <ul className="divide-y divide-gray-100">{children}</ul>}
    </div>
  );
}

/** One thing to do. With `onToggle` it is a checkbox; without, the day can't be ticked yet. */
function Row({ title, meta, checked, onToggle }: { title: string; meta?: ReactNode; checked: boolean; onToggle?: () => void }) {
  const body = (
    <span className="min-w-0 flex-1">
      <span className={`block text-sm break-words ${checked ? "text-gray-400 line-through" : "text-gray-900"}`}>{title}</span>
      {meta && <span className="block text-xs text-gray-500 mt-0.5 break-words">{meta}</span>}
    </span>
  );
  if (!onToggle) return <li className="flex items-start gap-3 px-4 py-2.5">{body}</li>;
  return (
    <li>
      <label className="flex items-start gap-3 px-4 py-2.5 max-sm:py-3 cursor-pointer hover:bg-gray-50 transition-colors">
        <input type="checkbox" checked={checked} onChange={onToggle} className="mt-0.5 w-4 h-4 max-sm:w-5 max-sm:h-5 flex-shrink-0" />
        {body}
      </label>
    </li>
  );
}

function LinkRow({ href, title, meta, lead }: { href: string; title: string; meta: string; lead?: ReactNode }) {
  return (
    <li>
      <Link href={href} className="flex items-center gap-3 px-4 py-2.5 max-sm:py-3 hover:bg-gray-50 transition-colors">
        {lead}
        <span className="min-w-0 flex-1">
          <span className="block text-sm text-gray-900">{title}</span>
          <span className="block text-xs text-gray-500 mt-0.5 break-words">{meta}</span>
        </span>
        <ArrowRight className="w-3.5 h-3.5 text-gray-400 flex-shrink-0" />
      </Link>
    </li>
  );
}

const WASH_LOADS = "/self-care/wardrobe?view=groups";

/** A load to run: its colour pile and settings, then what in it is due. */
function LoadRow({ load }: { load: AgendaLoad }) {
  const color = colorOf(load.items);
  const due = load.items.filter((g) => g.due);
  const title = load.method === "DRY_CLEAN"
    ? "Dry cleaning"
    : [COLOR_LABELS[color], load.method === "MACHINE" ? load.cycle : METHOD_LABELS[load.method], load.temperature !== null && `${load.temperature}°C`]
      .filter(Boolean).join(" · ");
  return (
    <LinkRow href={WASH_LOADS} title={title}
      lead={load.method !== "DRY_CLEAN" && <span className={`w-3 h-3 rounded-full flex-shrink-0 ${COLOR_SWATCH[color]}`} />}
      meta={`${due.length} of ${load.items.length} due: ${due.map((g) => g.name).join(", ")}`} />
  );
}

/** A weekly goal: time studied against it, and what finishing it takes. */
function GoalRow({ goal }: { goal: GoalLine }) {
  return (
    <li className="px-4 py-2.5">
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <span className="min-w-0 break-words text-gray-900">{goal.title}</span>
        <span className="text-gray-500 tabular-nums whitespace-nowrap">
          {formatDuration(goal.doneSeconds)} / {formatDuration(goal.goalSeconds)}
        </span>
      </div>
      <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden mt-1.5" role="progressbar" aria-label={goal.title}
        aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(goal.fraction * 100)}>
        <div className={`h-full rounded-full ${goal.met ? "bg-emerald-500" : "bg-sky-500"}`} style={{ width: `${Math.round(goal.fraction * 100)}%` }} />
      </div>
      <p className="text-xs text-gray-500 mt-1">{paceText(goal, formatDuration)}</p>
    </li>
  );
}
