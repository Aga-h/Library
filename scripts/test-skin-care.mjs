// Skin care — the routine is transcribed by hand from the owner's document, so these hold it to the
// document's own rules: the weekly evening plan by week and weekday, never salicylic acid and
// retinoid on one night, Sunday always empty, each product joining in its start week, and ticks
// stored under keys that stay unique and stable.
//
// Run: node --experimental-strip-types --import ./scripts/alias.mjs scripts/test-skin-care.mjs
import {
  CAFFEINE_FROM_WEEK, NIGHT_CODES, PRODUCTS, ROUTINE_START, START_SCHEDULE, WEEKLY_PLAN,
  nightOf, planRow, routineDay, routineWeek, tickableSteps, weekStart,
} from "../lib/skin-care.ts";
import { addDays, dayOfWeek } from "../lib/dates.ts";

let pass = 0;
const failures = [];
function eq(actual, expected, label) {
  const a = JSON.stringify(actual), e = JSON.stringify(expected);
  if (a === e) pass++; else failures.push(`${label}\n    expected ${e}\n    got      ${a}`);
}
function ok(cond, label) { if (cond) pass++; else failures.push(label); }

// ─── Start and weeks ─────────────────────────────────────────────────────────
eq(ROUTINE_START, "2026-12-14", "week 1 starts on the date the owner chose");
eq(dayOfWeek(ROUTINE_START), 1, "the routine starts on a Monday, so its weeks are calendar weeks");
eq(routineWeek("2026-12-13"), null, "the day before: not started");
eq(routineDay("2026-12-13"), null, "the day before: no routine day");
eq(nightOf("2026-12-08"), null, "the document's own date: not started");
eq(routineWeek("2026-12-14"), 1, "Mon 14 Dec: week 1");
eq(routineWeek("2026-12-20"), 1, "Sun 20 Dec: still week 1");
eq(routineWeek("2026-12-21"), 2, "Mon 21 Dec: week 2");
eq(routineWeek("2026-12-28"), 3, "Mon 28 Dec: week 3, salicylic acid starts");
eq(routineWeek("2027-01-04"), 4, "across the new year");
eq(routineWeek("2027-02-08"), 9, "Mon 8 Feb 2027: week 9");
eq(weekStart(3), "2026-12-28", "week 3 starts Mon 28 Dec");
eq(weekStart(9), "2027-02-08", "week 9 starts Mon 8 Feb");
// Daylight saving changes (Turkey has none, but dates are UTC keys anyway) can't shift a week.
for (let i = 0; i < 800; i++) {
  const d = addDays(ROUTINE_START, i);
  eq(routineWeek(d), Math.floor(i / 7) + 1, `day ${i} (${d}) is in week ${Math.floor(i / 7) + 1}`);
  ok(dayOfWeek(weekStart(routineWeek(d))) === 1, `${d}: its week starts on a Monday`);
}

// ─── The weekly evening plan, exactly as the document's table ────────────────
const TABLE = {
  1: "– – – – – – –",
  2: "– – – – – – –",
  3: "SA – – SA – – –",
  4: "SA – – SA – – –",
  5: "SA – SA – SA – –",
  6: "SA – SA – SA – –",
  7: "SA R SA – SA R –",
  8: "SA R SA – SA R –",
  9: "SA R SA R SA R –",
  10: "SA R SA R SA R –",
  52: "SA R SA R SA R –",
};
for (const [week, row] of Object.entries(TABLE)) {
  const nights = Array.from({ length: 7 }, (_, i) => NIGHT_CODES[nightOf(addDays(weekStart(Number(week)), i))]);
  eq(nights.join(" "), row, `week ${week}, Monday to Sunday`);
}
eq(WEEKLY_PLAN.map((r) => r.from), [1, 3, 5, 7, 9], "the plan's rows start at weeks 1, 3, 5, 7 and 9");
eq(planRow(4).label, "Weeks 3–4", "week 4 reads the weeks 3–4 row");
eq(planRow(100).label, "Week 9 on", "week 100 reads the last row");

// Over two years of the routine: the document's rules, night by night and week by week.
for (let week = 1; week <= 104; week++) {
  const counts = { sa: 0, retinoid: 0, empty: 0 };
  for (let i = 0; i < 7; i++) {
    const date = addDays(weekStart(week), i);
    const day = routineDay(date);
    ok(day !== null, `${date}: has a routine day`);
    counts[day.night]++;
    eq(day.night, nightOf(date), `${date}: the day's night is the plan's`);
    const actives = day.evening.filter((s) => s.key === "pm:sa" || s.key === "pm:retinoid");
    ok(actives.length <= 1, `${date}: never salicylic acid and retinoid on the same night`);
    eq(day.evening.map((s) => s.key)[0], "pm:cleanse", `${date}: the evening starts with cleansing`);
    eq(day.evening.map((s) => s.key)[2], "pm:moisturiser", `${date}: the evening ends with moisturiser`);
    eq(day.evening[1].key, { sa: "pm:sa", retinoid: "pm:retinoid", empty: "pm:empty" }[day.night], `${date}: tonight's step is tonight's active`);
    if (dayOfWeek(date) === 0) eq(day.night, "empty", `${date}: Sunday is always empty`);
    if (day.night === "retinoid") {
      ok(dayOfWeek(addDays(date, -1)) !== 0 && nightOf(addDays(date, -1)) !== "retinoid",
        `${date}: no two retinoid nights in a row`);
    }
    eq(day.morning.map((s) => s.key),
      week >= CAFFEINE_FROM_WEEK
        ? ["am:rinse", "am:caffeine", "am:moisturiser", "am:sunscreen"]
        : ["am:rinse", "am:moisturiser", "am:sunscreen"],
      `${date}: the morning, caffeine from week ${CAFFEINE_FROM_WEEK}`);
    eq(day.shower.map((s) => s.key), ["body:wash", "body:lotion"], `${date}: the shower`);

    const keys = tickableSteps(day).map((s) => s.key);
    eq(new Set(keys).size, keys.length, `${date}: tick keys are unique`);
    ok(!keys.includes("pm:empty"), `${date}: an empty night has nothing to tick`);
    ok(keys.every((k) => /^(am|pm|body):[a-z]+$/.test(k)), `${date}: tick keys look like "am:sunscreen"`);
  }
  const expected =
    week <= 2 ? { sa: 0, retinoid: 0, empty: 7 }
    : week <= 4 ? { sa: 2, retinoid: 0, empty: 5 }
    : week <= 6 ? { sa: 3, retinoid: 0, empty: 4 }
    : week <= 8 ? { sa: 3, retinoid: 2, empty: 2 }
    : { sa: 3, retinoid: 3, empty: 1 };
  eq(counts, expected, `week ${week}: SA, R and empty nights per the start schedule`);
}

// ─── Products and the start schedule agree with the steps ────────────────────
eq(START_SCHEDULE.map((s) => s.week), [1, 2, 3, 5, 7, 9], "the start schedule's weeks");
const firstUse = (key) => {
  for (let week = 1; week <= 20; week++) {
    for (let i = 0; i < 7; i++) {
      const day = routineDay(addDays(weekStart(week), i));
      if (tickableSteps(day).some((s) => s.key === key)) return week;
    }
  }
  return null;
};
eq(firstUse("am:caffeine"), 2, "caffeine eye serum joins in week 2");
eq(firstUse("pm:sa"), 3, "salicylic acid joins in week 3");
eq(firstUse("pm:retinoid"), 7, "retinoid joins in week 7");
eq(firstUse("body:wash"), 1, "body wash from week 1");
const productFrom = (part) => PRODUCTS.find((p) => p.name.includes(part))?.from;
eq(productFrom("Caffeine"), firstUse("am:caffeine"), "the caffeine product is needed the week its step starts");
eq(productFrom("Salicylic Acid 2%"), firstUse("pm:sa"), "salicylic acid is needed the week its step starts");
eq(productFrom("Retinoid"), firstUse("pm:retinoid"), "the retinoid is needed the week its step starts");
eq(PRODUCTS.length, 9, "nine products, as the priority list has");
eq(PRODUCTS.filter((p) => p.from === 1).length, 6, "week 1 needs six of them (start schedule, week 1)");

if (failures.length) {
  console.error(`skin care: ${failures.length} failed, ${pass} passed`);
  for (const f of failures.slice(0, 30)) console.error(`  ✗ ${f}`);
  process.exit(1);
}
console.log(`skin care: all ${pass} checks passed`);
