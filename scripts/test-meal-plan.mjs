// Meal plans — transcribed by hand from the user's monthly plan, so these are mostly checksums on
// the transcription: a day's total is the sum of its meals, a meal's kcal is the sum of the dishes
// bracketed in it, no day is missing, and the gym days fall where the plan puts them.
//
// Run: node --experimental-strip-types --import ./scripts/alias.mjs scripts/test-meal-plan.mjs
import { MEAL_PLANS, mealDay, mealKey, planRange, tickableMeals } from "../lib/meal-plan.ts";
import { eaten as eatenOf, statesFromChecked } from "../lib/meal-adjust.ts";
import { addDays, dayOfWeek, isDateKey } from "../lib/dates.ts";

let pass = 0;
const failures = [];
function eq(actual, expected, label) {
  const a = JSON.stringify(actual), e = JSON.stringify(expected);
  if (a === e) pass++; else failures.push(`${label}\n    expected ${e}\n    got      ${a}`);
}
function ok(cond, label) { if (cond) pass++; else failures.push(label); }

const sum = (meals, field) => meals.reduce((n, m) => n + (m[field] ?? 0), 0);

// Mains, soups, sides and salad carry their menu kcal in brackets: "Mantı (322)". Where a meal
// lists them, they add up to the meal, as does a dish the plan estimates: "Nohut (~280, no kcal on
// the menu)". Portions like "(~150 g cooked)" are not brackets of kcal.
function checkMeals(meals, total, where) {
  eq(sum(meals, "kcal"), total.kcal, `${where}: kcal total is the sum of the meals`);
  // Protein is an estimate per meal, rounded, so the plan's total can be a gram off the sum.
  const protein = sum(meals, "protein");
  ok(Math.abs(protein - total.protein) <= 1, `${where}: protein total ${total.protein} g is within 1 g of the meals' ${protein} g`);
  for (const m of meals) {
    ok(m.time.trim() !== "" && m.what.trim() !== "", `${where} ${m.time}: has a time and something to eat`);
    const dishes = [...m.what.matchAll(/\(~?(\d+)[,)]/g)].map((x) => Number(x[1]));
    if (dishes.length) eq(dishes.reduce((a, b) => a + b, 0), m.kcal, `${where} ${m.time}: dishes add up to the meal`);
  }
}

const DEC = MEAL_PLANS[2];
const seen = new Map();
for (const plan of MEAL_PLANS) {
  const keys = Object.keys(plan.days).sort();
  ok(keys.length > 0, `${plan.title}: has days`);
  for (const key of keys) {
    const day = plan.days[key];
    ok(isDateKey(key), `${plan.title}: ${key} is a real date`);
    ok(day.kind === "rest" || day.kind === "gym", `${key}: is a rest or gym day`);
    ok(!seen.has(key), `${key}: only one plan covers it (also in ${seen.get(key)})`);
    seen.set(key, plan.title);
    checkMeals(day.meals, day.total, key);
    // October and November: "Every day below lands within about 50 kcal of that." December's days
    // are its budget table's rows instead, checked below.
    if (plan !== DEC) {
      ok(Math.abs(day.total.kcal - plan.target[day.kind]) <= 50,
        `${key}: ${day.total.kcal} kcal is within 50 of the ${day.kind}-day target ${plan.target[day.kind]}`);
    }
  }
  // A missing day would just show "no plan" on the site; the plan runs without gaps.
  const { first, last } = planRange(plan);
  for (let k = first; k <= last; k = addDays(k, 1)) ok(plan.days[k], `${plan.title}: ${k} is in the plan`);
  if (plan.home) checkMeals(plan.home.meals, plan.home.total, `${plan.title} at home`);
  ok(plan.rules.length > 0, `${plan.title}: has its rules`);
}

// October: gym on Monday, Wednesday and Friday, rest the other four days.
for (const [key, day] of Object.entries(MEAL_PLANS[0].days)) {
  eq(day.kind, [1, 3, 5].includes(dayOfWeek(key)) ? "gym" : "rest", `${key}: gym days are Mon, Wed, Fri`);
}
eq(planRange(MEAL_PLANS[0]), { first: "2026-10-22", last: "2026-10-31" }, "October runs 22–31");
// Weekends offer the at-home day, as does the bank holiday.
for (const key of ["2026-10-24", "2026-10-25", "2026-10-29", "2026-10-31"]) ok(MEAL_PLANS[0].days[key].home, `${key}: offers the at-home day`);
ok(!MEAL_PLANS[0].days["2026-10-22"].home, "a weekday at the cafeteria does not");

// November: 5–30, gym on Mon, Wed and Fri through the break too (its gym-day version).
const NOV = MEAL_PLANS[1];
eq(planRange(NOV), { first: "2026-11-05", last: "2026-11-30" }, "November runs 5–30");
for (const [key, day] of Object.entries(NOV.days)) {
  eq(day.kind, [1, 3, 5].includes(dayOfWeek(key)) ? "gym" : "rest", `${key}: gym days are Mon, Wed, Fri`);
}
// The break is the at-home day itself, so it doesn't offer it a second time; weekends do.
for (let k = "2026-11-14"; k <= "2026-11-21"; k = addDays(k, 1)) {
  ok(!NOV.days[k].home && NOV.days[k].note?.startsWith("Mid-term break"), `${k}: a break day`);
  if (NOV.days[k].kind === "rest") eq(NOV.days[k].total, NOV.home.total, `${k}: the rest-day version is the at-home day`);
}
eq(NOV.days["2026-11-16"].total, { kcal: 2030, protein: 158 }, "a gym day at home adds the rice and the fruit: 1,810 + 150 + 70");
for (const key of ["2026-11-07", "2026-11-08", "2026-11-22", "2026-11-28", "2026-11-29"]) ok(NOV.days[key].home, `${key}: offers the at-home day`);
ok(!NOV.days["2026-11-05"].home, "a November weekday at the cafeteria does not");

// December: 8–31, gym Mon, Wed and Fri, no breakfast and no at-home day. Each day is its budget
// row: gym ~1,935, rest weekdays ~1,810, weekends ~1,765, and 29–30 have 300 ml of SEK (+40).
eq(planRange(DEC), { first: "2026-12-08", last: "2026-12-31" }, "December runs 8–31");
eq(DEC.home, undefined, "December has no at-home day");
for (const [key, day] of Object.entries(DEC.days)) {
  const dow = dayOfWeek(key);
  const kind = [1, 3, 5].includes(dow) ? "gym" : "rest";
  eq(day.kind, kind, `${key}: gym days are Mon, Wed, Fri`);
  const budget = kind === "gym" ? 1935 : dow === 0 || dow === 6 ? 1765 : 1810;
  const sek300 = key === "2026-12-29" || key === "2026-12-30";
  eq(day.total.kcal, budget + (sek300 ? 40 : 0), `${key}: the budget row's ${budget} kcal${sek300 ? " + 40 for 300 ml of SEK" : ""}`);
  // "Protein: 120–130 g a day", and the two low days make it up with the extra SEK.
  ok(day.total.protein >= 120 && day.total.protein <= (sek300 ? 136 : 130), `${key}: ${day.total.protein} g of protein is in range`);
  ok(!day.home && day.meals.every((m) => m.time !== "Breakfast"), `${key}: no breakfast, no at-home day`);
  const evening = day.meals.find((m) => m.time === "21:00");
  ok(evening?.what.startsWith(sek300 ? "300 ml SEK" : "200 ml SEK"), `${key}: ${sek300 ? 300 : 200} ml of SEK at 21:00`);
  // One shake a day: after training on gym days, at 16:00 on the others.
  const shakes = day.meals.filter((m) => m.what.startsWith("Shake"));
  eq(shakes.map((m) => m.time), [kind === "gym" ? "After training" : "16:00"], `${key}: one shake, at the right time`);
  // The 11:00 snack is served on weekdays; at weekends the multivitamin goes with lunch.
  const weekend = dow === 0 || dow === 6;
  eq(day.meals.some((m) => m.time === "11:00"), !weekend, `${key}: 11:00 snack on weekdays only`);
  ok(day.meals.some((m) => /multivitamin/i.test(m.what)), `${key}: the multivitamin`);
}
eq(DEC.days["2026-12-31"].occasion, "New Year's Eve", "31 Dec is New Year's Eve");
eq(DEC.days["2026-12-09"].meals.map((m) => m.time), ["11:00", "Lunch", "16:00", "Training", "After training", "18:30 dinner", "21:00"],
  "a gym day's rows, in order");
eq(DEC.days["2026-12-12"].meals.map((m) => m.kcal), [875, 250, 550, 90], "a weekend: ½ side at lunch, shake, dinner, SEK");

// Ticks name a meal by its row label, so no two rows a day can tick may share one.
for (const plan of MEAL_PLANS) {
  for (const [key, day] of Object.entries(plan.days)) {
    const keys = tickableMeals(day, plan.home).map((t) => t.key);
    eq(new Set(keys).size, keys.length, `${key}: every meal that can be ticked has its own label`);
  }
}
{
  const plan = MEAL_PLANS[0];
  const thu = plan.days["2026-10-22"];
  const sat = plan.days["2026-10-24"];
  const all = tickableMeals(thu, plan.home).map((t) => t.key).filter((k) => !k.startsWith("home:"));
  const eaten = (day, _home, keys) => eatenOf(day, plan, statesFromChecked([...keys]));
  eq(eaten(thu, plan.home, new Set()), { kcal: 0, protein: 0 }, "nothing ticked, nothing eaten");
  eq(eaten(thu, plan.home, all), { kcal: 1769, protein: 113 }, "every meal ticked is the day's total");
  eq(eaten(thu, plan.home, new Set(["Lunch", "21:00"])), { kcal: 1028, protein: 70 }, "lunch and the shake: 693 + 335 kcal");
  eq(eaten(thu, plan.home, new Set(["16:00"])), { kcal: 0, protein: 0 }, "a row with nothing counted adds nothing");
  eq(eaten(thu, plan.home, new Set(["home:Lunch"])), { kcal: 0, protein: 0 }, "no at-home rows on a cafeteria weekday");
  eq(eaten(sat, plan.home, new Set(["home:Lunch", "home:21:00"])), { kcal: 870, protein: 94 }, "a weekend counts the at-home rows");
  eq(eaten(thu, plan.home, new Set(["Dinner", "lunch"])), { kcal: 0, protein: 0 }, "a label the day doesn't have counts for nothing");
  eq(mealKey(thu.meals[2]), "Lunch", "a meal's key is its label");
  eq(mealKey(plan.home.meals[2], true), "home:Lunch", "…with home: for the at-home rows");
}

// Lookup
eq(mealDay("2026-10-22")?.day.total, { kcal: 1769, protein: 113 }, "Thu 22 Oct is the first day: 1,769 kcal");
eq(mealDay("2026-10-22")?.plan.title, "October Cut Plan", "…from the October plan");
eq(mealDay("2026-10-29")?.day.occasion, "Cumhuriyet Bayramı", "Thu 29 is the bank holiday");
eq(mealDay("2026-10-21"), null, "the day before the plan starts has none");
eq(mealDay("2026-11-01"), null, "neither has the day after it ends");
eq(mealDay("2026-11-04"), null, "nor the days before November's starts");
eq(mealDay("2026-11-05")?.plan.title, "November Cut Plan", "Thu 5 Nov is November's first day");
eq(mealDay("2026-11-05")?.day.total, { kcal: 1818, protein: 108 }, "…at 1,818 kcal");
eq(mealDay("2026-11-26")?.day.total.protein, 99, "Thu 26 is the lowest-protein day");
eq(mealDay("2026-12-01"), null, "nor the days before December's starts");
eq(mealDay("2026-12-08")?.plan.title, "December Nutrition Plan", "Tue 8 Dec is December's first day");
eq(mealDay("2026-12-08")?.day.total, { kcal: 1810, protein: 126 }, "…a rest weekday, 1,810 kcal");
eq(mealDay("2027-01-01"), null, "and nothing after it yet");
eq(mealDay("2026-10-22", []), null, "no plans, no day");

if (failures.length) {
  console.error(`${pass} passed, ${failures.length} failed\n`);
  for (const f of failures) console.error("  ✗ " + f);
  process.exit(1);
}
console.log(`${pass} passed, 0 failed`);
