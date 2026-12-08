// Skin care — the routine is transcribed by hand from the owner's document, so these hold it to the
// document's own rules: the weekly evening plan by week and weekday, never salicylic acid and
// retinoid on one night, Sunday always empty, each product joining in its start week, and ticks
// stored under keys that stay unique and stable.
//
// Run: node --experimental-strip-types --import ./scripts/alias.mjs scripts/test-skin-care.mjs
import {
  NIGHT_CODES, PM_DECISION_WEEK, PRICES, PRODUCTS, ROUTINE_START, START_SCHEDULE, STEP_FROM, WEEKLY_PLAN,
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
eq(routineWeek("2026-12-28"), 3, "Mon 28 Dec: week 3, sunscreen and body wash start");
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
  4: "– – – – – – –",
  5: "SA – – SA – – –",
  6: "SA – – SA – – –",
  7: "SA – SA – SA – –",
  8: "SA – SA – SA – –",
  9: "SA R SA – SA R –",
  10: "SA R SA – SA R –",
  11: "SA R SA R SA R –",
  12: "SA R SA R SA R –",
  52: "SA R SA R SA R –",
};
for (const [week, row] of Object.entries(TABLE)) {
  const nights = Array.from({ length: 7 }, (_, i) => NIGHT_CODES[nightOf(addDays(weekStart(Number(week)), i))]);
  eq(nights.join(" "), row, `week ${week}, Monday to Sunday`);
}
eq(WEEKLY_PLAN.map((r) => r.from), [1, 5, 7, 9, 11], "the plan's rows start at weeks 1, 5, 7, 9 and 11");
eq(planRow(4).label, "Weeks 1–4", "week 4 reads the weeks 1–4 row");
eq(planRow(10).label, "Weeks 9–10", "week 10 reads the weeks 9–10 row");
eq(planRow(100).label, "Week 11 on", "week 100 reads the last row");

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
    // Start schedule: sunscreen and body wash bought in week 3, the eye serum in week 7.
    eq(day.morning.map((s) => s.key),
      ["am:rinse", ...(week >= 7 ? ["am:caffeine"] : []), "am:moisturiser", ...(week >= 3 ? ["am:sunscreen"] : [])],
      `${date}: the morning, sunscreen from week 3, caffeine from week 7`);
    eq(day.shower.map((s) => s.key), [...(week >= 3 ? ["body:wash"] : []), "body:lotion"], `${date}: the shower, body wash from week 3`);
    // The body lotion goes on the face until the PM is decided on in week 5.
    for (const s of [day.morning, day.evening].map((part) => part.find((x) => x.key.endsWith(":moisturiser")))) {
      eq(s.product, week < 5 ? "CeraVe Moisturising Lotion" : "CeraVe Moisturising Lotion or CeraVe PM Facial Moisturising Lotion",
        `${date} ${s.key}: the face moisturiser for week ${week}`);
    }

    const keys = tickableSteps(day).map((s) => s.key);
    eq(new Set(keys).size, keys.length, `${date}: tick keys are unique`);
    ok(!keys.includes("pm:empty"), `${date}: an empty night has nothing to tick`);
    ok(keys.every((k) => /^(am|pm|body):[a-z]+$/.test(k)), `${date}: tick keys look like "am:sunscreen"`);
  }
  const expected =
    week <= 4 ? { sa: 0, retinoid: 0, empty: 7 }
    : week <= 6 ? { sa: 2, retinoid: 0, empty: 5 }
    : week <= 8 ? { sa: 3, retinoid: 0, empty: 4 }
    : week <= 10 ? { sa: 3, retinoid: 2, empty: 2 }
    : { sa: 3, retinoid: 3, empty: 1 };
  eq(counts, expected, `week ${week}: SA, R and empty nights per the start schedule`);
}

// ─── Products and the start schedule agree with the steps ────────────────────
// "Alımlar tek haftalara (1, 3, 5, 7, 9) yayıldı", and week 11 brings the third retinoid night.
eq(START_SCHEDULE.map((s) => s.week), [1, 3, 5, 7, 9, 11], "the start schedule's weeks");
eq(START_SCHEDULE.map((s) => s.cost), [[1490, 1490], [1460, 1460], [575, 1525], [1425, 1425], [1235, 2700], [0, 0]], "each week's spend");
eq(START_SCHEDULE.at(-1).buy, null, "week 11: nothing to buy");
const firstUse = (key) => {
  for (let week = 1; week <= 20; week++) {
    for (let i = 0; i < 7; i++) {
      const day = routineDay(addDays(weekStart(week), i));
      if (tickableSteps(day).some((s) => s.key === key)) return week;
    }
  }
  return null;
};
eq(firstUse("am:sunscreen"), 3, "sunscreen joins in week 3");
eq(firstUse("body:wash"), 3, "the body wash joins in week 3");
eq(firstUse("pm:sa"), 5, "salicylic acid joins in week 5");
eq(firstUse("am:caffeine"), 7, "caffeine eye serum joins in week 7");
eq(firstUse("pm:retinoid"), 9, "retinoid joins in week 9");
eq(firstUse("body:lotion"), 1, "the body lotion from week 1");
for (const [key, week] of Object.entries(STEP_FROM)) eq(firstUse(key), week, `${key} joins in its week, ${week}`);
const productFrom = (part) => PRODUCTS.find((p) => p.name.includes(part))?.from;
eq(productFrom("Caffeine"), firstUse("am:caffeine"), "the caffeine product is needed the week its step starts");
eq(productFrom("Salicylic Acid 2%"), firstUse("pm:sa"), "salicylic acid is needed the week its step starts");
eq(productFrom("Retinoid"), firstUse("pm:retinoid"), "the retinoid is needed the week its step starts");
eq(productFrom("UVMune"), firstUse("am:sunscreen"), "the sunscreen is needed the week its step starts");
eq(productFrom("SA Smoothing"), firstUse("body:wash"), "the body wash is needed the week its step starts");
eq(productFrom("PM Facial"), PM_DECISION_WEEK, "the PM is decided on in week 5");
eq(PRODUCTS.length, 9, "nine products, as the priority list has");
eq(PRODUCTS.filter((p) => p.from === 1).map((p) => p.name.split(" (")[0]),
  ["CeraVe Foaming Cleanser", "Philips OneBlade Face + Body", "CeraVe Moisturising Lotion"],
  "week 1: the two bought then, and the OneBlade you have");
// What each schedule week buys, by the products' own names.
const BOUGHT = { 1: ["Foaming Cleanser", "Moisturising Lotion"], 3: ["UVMune 400", "SA Smoothing"], 5: ["Salicylic Acid 2%", "CeraVe PM"], 7: ["Caffeine", "sunscreen"], 9: ["Retinol B3"] };
for (const [week, parts] of Object.entries(BOUGHT)) {
  const buy = START_SCHEDULE.find((x) => x.week === Number(week)).buy;
  for (const part of parts) ok(buy.includes(part), `week ${week} buys the ${part}`);
}

// ─── Prices ──────────────────────────────────────────────────────────────────
eq(PRICES.filter((p) => !p.optional).length, 9, "a price row for each of the nine products");
eq(PRICES.filter((p) => p.optional).length, 2, "and the two optional ones");
for (const p of PRICES) {
  for (const s of [p.seller, p.backup].filter(Boolean)) {
    ok(/^https:\/\/[^\s]+$/.test(s.url), `${p.product}: ${s.name} has a https link`);
    ok(s.price === null || (s.price > 0 && Math.abs(Math.round(s.price * 100) - s.price * 100) < 1e-6), `${p.product}: ${s.name}'s price is in TL and kuruş`);
  }
}
eq(PRICES.find((p) => p.product.startsWith("Philips")).seller, null, "the OneBlade: nothing to buy");
eq(PRICES.find((p) => p.product.startsWith("CeraVe Foaming")).seller.price, 749.93, "the cleanser: 749,93 TL at Dermoeczanem");

if (failures.length) {
  console.error(`skin care: ${failures.length} failed, ${pass} passed`);
  for (const f of failures.slice(0, 30)) console.error(`  ✗ ${f}`);
  process.exit(1);
}
console.log(`skin care: all ${pass} checks passed`);
