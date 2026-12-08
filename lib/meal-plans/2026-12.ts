// "Aralık Beslenme Planı" (8 Dec 2026), transcribed: 8–31 December, meal by meal. The plan is in
// Turkish; dish names stay as the menu writes them. Its targets, tracking and sources sections
// stay in the plan; only what to eat is here, with the tracking's two adjustments among the rules.
//
// This plan has no breakfast and gives kcal per meal only in its budget table: gym days (Mon, Wed,
// Fri) ~1,935, rest weekdays ~1,810, weekends ~1,765. The day tables name each day's dishes, so a
// day is its kind's budget row with that day's dishes, and the 11:00, 16:00 and 21:00 rows come
// from the snack table, which is the same every week. Protein is given for the day only (120–130
// g: the cafeteria ~75–85 g, the shake ~40 g, the evening SEK ~10 g); per meal it is split here as
// the 11:00 dairy ~6 g, lunch ~40 g, dinner ~30 g and a ½ portion of rice, bulgur or pasta ~3 g
// more, which keeps every day in that range.
//
// 29–30 Dec have 300 ml of SEK at 21:00 instead of 200: ~130 kcal and ~16 g by the label the plan
// cites (44 kcal and 5.2 g per 100 ml), so those two days are 40 kcal over their budget row.
// 8 Dec's lunch is "—" in the day table (the plan starts at dinner); it keeps the budget row.
// The plan sets no water goal, so November's carries on. It has no at-home day.
import { dayOfWeek, type DateKey } from "@/lib/dates";
import type { Meal, MealDay, MealPlan } from "@/lib/meal-plan";

const SHAKE = "Shake: 1 scoop whey + 300 ml SEK protein milk";
const GYM: Meal = { time: "Training", what: "Gym", kcal: null, protein: null };

/** The snack table, by weekday (0 = Sunday): 11:00 (none at weekends), 16:00, and what 21:00 skips. */
const WEEK: Record<number, { snack?: string; at16: string; at21: string }> = {
  1: { snack: "kefir + fruit", at16: "Skip the turta", at21: "çorba" },
  2: { snack: "süt + fruit", at16: "Skip the ağlayan kek", at21: "çiğ köfte" },
  3: { snack: "yoğurt + fruit", at16: "Skip the bisküvi pasta", at21: "tuzlu kurabiye" },
  4: { snack: "süt + fruit", at16: "Skip the cheesecake or the ekler", at21: "çorba" },
  5: { snack: "yoğurt, only a little of the granola", at16: "Skip the kuruyemiş", at21: "tost" },
  6: { at16: "Skip the kurabiye", at21: "sandviç" },
  0: { at16: "Take the fruit, skip the yoğurt", at21: "börek and the komposto" },
};

/** The budget table's totals, with protein as split above. */
const TOTAL = {
  gym: { kcal: 1935, protein: 129 },
  weekday: { kcal: 1810, protein: 126 },
  weekend: { kcal: 1765, protein: 123 },
};

type DayText = { lunch: string; dinner: string; note?: string; occasion?: string; sek300?: true };

/** A day of the day tables: its dishes in its kind's budget row. */
function day(date: DateKey, { lunch, dinner, note, occasion, sek300 }: DayText): [DateKey, MealDay] {
  const dow = dayOfWeek(date);
  const { snack, at16, at21 } = WEEK[dow];
  const gym = dow === 1 || dow === 3 || dow === 5;
  const weekend = !snack;
  const evening: Meal = sek300
    ? { time: "21:00", what: `300 ml SEK protein milk, plain, instead of 200. Skip the ${at21}`, kcal: 130, protein: 16 }
    : { time: "21:00", what: `200 ml SEK protein milk, plain. Skip the ${at21}`, kcal: 90, protein: 10 };
  const meals: Meal[] = weekend
    ? [
        { time: "Lunch", what: `${lunch}. With the multivitamin`, kcal: 875, protein: 43 },
        { time: "16:00", what: `${SHAKE}. ${at16}`, kcal: 250, protein: 40 },
        { time: "18:30 dinner", what: dinner, kcal: 550, protein: 30 },
        evening,
      ]
    : [
        { time: "11:00", what: `Multivitamin + ${snack}`, kcal: 170, protein: 6 },
        { time: "Lunch", what: lunch, kcal: 750, protein: 40 },
        ...(gym
          ? [
              { time: "16:00", what: at16, kcal: null, protein: null },
              GYM,
              { time: "After training", what: `${SHAKE}, right after the session`, kcal: 250, protein: 40 },
            ]
          : [{ time: "16:00", what: `${SHAKE}. ${at16}`, kcal: 250, protein: 40 }]),
        { time: "18:30 dinner", what: dinner, kcal: gym ? 675 : 550, protein: gym ? 33 : 30 },
        evening,
      ];
  const total = TOTAL[gym ? "gym" : weekend ? "weekend" : "weekday"];
  return [date, {
    kind: gym ? "gym" : "rest",
    ...(occasion && { occasion }),
    ...(note && { note }),
    meals,
    total: sek300 ? { kcal: total.kcal + 40, protein: total.protein + 6 } : total,
  }];
}

const LOW_PROTEIN_DAY = "One of the month's two lowest-protein days: 300 ml of SEK at 21:00 instead of 200.";
const DESSERT = (name: string) => `The ${name} can be one of the week's 2 desserts`;

export const DECEMBER_2026: MealPlan = {
  title: "December Nutrition Plan",
  target: { rest: 1800, gym: 2000 },
  water: { rest: 2.5, gym: 3 },
  waterNote: "500 ml before lunch and dinner",
  days: Object.fromEntries([
    // 8–13 December
    day("2026-12-08", {
      lunch: "Not in the day tables, which start at dinner today. The usual: main + soup + yoğurt + salad",
      dinner: "Rosto köfte + yoğurt + salad, fruit. Skip the kuskus and the yayla çorba",
    }),
    day("2026-12-09", {
      note: "Dolma at dinner, so the second yoğurt matters.",
      lunch: "Köfte İskender, leaving half the pide under it (its yoğurt is on it) + salad. Skip the çorba and the pilav",
      dinner: `Karışık dolma + yoğurt + a 2nd bowl of yoğurt (starchy and low in protein) + salad. Skip the tarhana and the makarna. ${DESSERT("puding")}`,
    }),
    day("2026-12-10", {
      lunch: "Şnitzel + kereviz çorba + yoğurt + salad. Skip the bulgur",
      dinner: "Patlıcan musakka + yoğurt + salad. Skip the pilav and the düğün çorba",
    }),
    day("2026-12-11", {
      note: "Meat at both meals: the strongest day of the week.",
      lunch: "Et döner + Anadolu çorba + yoğurt + salad. Skip the bulgur and the ayva tatlısı",
      dinner: `Fırın tavuk + ½ garnitürlü pilav + yoğurt + salad. Skip the Romen çorba. ${DESSERT("muhallebi")}`,
    }),
    day("2026-12-12", {
      lunch: "Karnabahar graten + sakala çarpan çorba + ½ kıymalı makarna + yoğurt + a 2nd bowl of yoğurt (low in protein) + salad",
      dinner: "Lahmacun + ayran + salad. Skip the çorba",
    }),
    day("2026-12-13", {
      lunch: "Anne köftesi + arpa şehriyeli çorba + ½ fırın makarna + yoğurt + salad. Skip the kemalpaşa",
      dinner: "Tavuk sote + yoğurt + salad, fruit. Skip the nohutlu pilav and the brokoli çorba",
    }),
    // 14–20 December
    day("2026-12-14", {
      lunch: "Tavuk ızgara + köylü çorba + yoğurt + salad, fruit. Skip the bolonez makarna",
      dinner: "Kış türlüsü + analı kızlı çorba, instead of the ½ pilav today (it has köfte and nohut in it) + yoğurt + salad, a mandalina. Skip the tel şehriyeli pilav",
    }),
    day("2026-12-15", {
      lunch: "Çökertme köfte (the potatoes under it are your starch; its yoğurt is on top) + salad. Skip the tarhana, the bulgur and the dilber dudağı",
      dinner: "Fırın tavuk + yoğurt + salad, fruit. Skip the mısırlı pilav and the tutmaç çorba",
    }),
    day("2026-12-16", {
      lunch: "Etli nohut + işkembe or şehriye çorba + yoğurt + salad. Skip the pilav",
      dinner: `Arnavut tavuk + ½ soslu spagetti + yoğurt + salad. Skip the ıspanak sufle and the buğday çorba. ${DESSERT("şarlot")}`,
    }),
    day("2026-12-17", {
      note: "Dinner is low in protein: take the 2nd bowl of yoğurt.",
      lunch: "Hamburger köfte + sebze çorba + ayran + salad. Skip the kaşarlı pide",
      dinner: "Kıymalı ıspanak + yoğurt + a 2nd bowl of yoğurt (low in protein) + salad. Skip the su böreği and the şafak çorba",
    }),
    day("2026-12-18", {
      note: "Fish and chicken: the cleanest day of the week.",
      lunch: "Fırın balık + sebze çorba + yoğurt + salad. Skip the pilav and the un helvası",
      dinner: "Piliç haşlama + ½ bulgur + yoğurt + salad, fruit. Skip the havuç çorba",
    }),
    day("2026-12-19", {
      lunch: "Etli bezelye + ezogelin + ½ makarna + yoğurt + salad",
      dinner: "Karışık pide, one portion + yoğurt + salad. Skip the soslu patates and the yayla çorba",
    }),
    day("2026-12-20", {
      lunch: "Sahan köfte + yüksük çorba + ½ bulgur + yoğurt + salad. Skip the revani",
      dinner: "Tas kebabı + yoğurt + salad, fruit. Skip the pilav and the ıspanak çorba",
    }),
    // 21–27 December
    day("2026-12-21", {
      lunch: "Kadınbudu köfte + alaca çorba + yoğurt + salad. Skip the bulgur",
      dinner: `Kıymalı kabak + mercimek çorba, instead of the ½ side today + yoğurt + salad. Skip the mac & cheese. ${DESSERT("supangle")}`,
    }),
    day("2026-12-22", {
      note: "Meat at both meals.",
      lunch: "Piliç döner + tutmaç çorba + yoğurt + salad. Skip the pilav and the triliçe",
      dinner: "Etli taze fasulye + yoğurt + salad, fruit. Skip the kremalı mantarlı makarna and the düğün çorba",
    }),
    day("2026-12-23", {
      note: "A weak lunch; the chicken at dinner makes up for it.",
      lunch: "Karışık dolma + yoğurt + a 2nd bowl of yoğurt (starchy and low in protein) + salad. Skip the naneli yoğurt çorba, the su böreği and the komposto",
      dinner: "Köri soslu tavuk + ½ sade makarna + yoğurt + salad, fruit. Skip the sütlü mısır çorba",
    }),
    day("2026-12-24", {
      note: "Meat at both meals.",
      lunch: "Güveçte mantarlı kavurma + domates çorba + yoğurt + salad. Skip the bulgur and the kum tatlısı",
      dinner: "Etli kuru fasulye + yoğurt + salad. Skip the pilav and the mercimek çorba",
    }),
    day("2026-12-25", {
      lunch: "Lahmacun + ayran + salad, fruit. Skip the ezogelin",
      dinner: `Tavuk fajita + ½ soslu makarna + yoğurt + salad; if it comes with lavaş, skip the makarna. Skip the şehriye çorba. ${DESSERT("keşkül")}`,
    }),
    day("2026-12-26", {
      lunch: "Karnıyarık + mantar çorba + ½ pilav + yoğurt + salad. Skip the kalburabastı",
      dinner: "Makarna günü, one normal plate and no seconds + yoğurt + salad",
    }),
    day("2026-12-27", {
      lunch: "Fırın baget + mercimek çorba + ½ mantarlı biberli makarna + yoğurt + salad",
      dinner: "Ekşili köfte + yoğurt + salad, a meyveli kup. Skip the makarna and the havuç çorba",
    }),
    // 28–31 December
    day("2026-12-28", {
      lunch: `Mevsim türlü + düğün çorba + yoğurt + a 2nd bowl of yoğurt (low in protein) + salad. Skip the pilav. ${DESSERT("portakallı muhallebi")}`,
      dinner: "Çıtır tavuk + ½ bulgur + yoğurt + salad, fruit. Skip the mantar çorba",
    }),
    day("2026-12-29", {
      note: LOW_PROTEIN_DAY,
      sek300: true,
      lunch: "Fırın balık + tarhana çorba + yoğurt + salad. Skip the meyhane pilavı and the helva",
      dinner: "Karnabahar graten + salad (low in protein, and no yoğurt on the menu). Skip the mısırlı erişte and the şehriye çorba",
    }),
    day("2026-12-30", {
      note: LOW_PROTEIN_DAY,
      sek300: true,
      lunch: "Fırın ciğer + yüksük çorba + yoğurt + salad; if you don't eat ciğer, the çorba + 2 bowls of yoğurt. Skip the meyhane pilavı",
      dinner: "Taze fasulye + ½ pilav + yoğurt + a 2nd bowl of yoğurt (low in protein) + salad. Skip the arpa şehriye çorba and the haşhaşpare",
    }),
    day("2026-12-31", {
      occasion: "New Year's Eve",
      lunch: "Hamburger + yoğurt + salad. Skip the mercimek çorba and the pilav",
      dinner: "Hindi ızgara + yoğurt + salad, and one of the kabak tatlısı or the iç pilav. Skip the havuç çorba",
    }),
  ]),
  rules: [
    { lead: "No breakfast,", text: "so lunch and dinner carry the calories. What's cut: the 16:00 cakes, desserts, bread and most of the rice and pasta. The meat, yoğurt and milk stay." },
    { lead: "Yoğurt and salad", text: "come with every lunch and dinner." },
    { lead: "Starchy mains", text: "(lahmacun, pide, hamburger in bread, makarna günü, karışık dolma, köfte İskender, çökertme): no soup or side at that meal; yoğurt or ayran and salad are enough." },
    { lead: "Low-protein mains", text: "(dolma, karnabahar graten, türlü, zeytinyağlı taze fasulye, kıymalı ıspanak): take a second bowl of yoğurt, or 300 ml of SEK at 21:00 instead of 200. The day tables say where." },
    { lead: "Bread:", text: "none at lunch or dinner." },
    { lead: "Salad bar:", text: "half the plate vegetables, at most 1 spoon of oil. Skip the Amerikan salata, the patates salatası, the yoğurtlu makarna and the şehriye salatası." },
    { lead: "Desserts:", text: "fruit is free. You have 2 desserts a week: pick the milky ones (puding, muhallebi, keşkül, sütlaç). The syrupy ones (revani, kemalpaşa, triliçe, haşhaşpare) cost the most." },
    { lead: "Drinks:", text: "water, ayran, unsweetened tea. No komposto or fruit juice." },
    { lead: "The shake", text: "(1 scoop whey + 300 ml SEK, ~40 g protein, ~250 kcal): right after training on gym days, at 16:00 instead of the cake on the others. 200 ml of plain SEK at 21:00 every day." },
    { lead: "SEK milk:", text: "finish an opened 1 L carton within 2 days, as the label says. 300 ml in the shake and 200 ml at night is 500 ml a day, so a carton lasts exactly 2 days." },
    { lead: "Multivitamin:", text: "with the 11:00 snack; at weekends, with lunch." },
    { lead: "Whey figures", text: "are for a typical scoop (~24 g protein, ~120 kcal); check your own label." },
    { lead: "Let your waist decide:", text: "the kcal are the menu's portion values and real portions vary. Measure it every Monday morning before eating or drinking, at the navel: about 0.5 cm less a week is on track. Decide every two weeks, one change at a time." },
    { lead: "Waist the same for two weeks:", text: "drop the ½ side at weekend lunch. Weights dropping in training, or always tired: a full side instead of ½ at gym-day dinner. Never go below 1,800 kcal." },
  ],
};
