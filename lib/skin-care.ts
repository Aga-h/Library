/**
 * The skin care routine: "Agah's skin care routine" (8 Dec 2026, as revised that day with prices
 * and purchases spread over the odd weeks), transcribed as written, in English like the rest of
 * the site, with product names as the routine gives them.
 *
 * Like the meal plans it lives in the repo, not the database: only the ticks are stored
 * (SkinCareCheck, migration 044). A step's `key` is what a tick is stored under, so it is never
 * renamed once in use.
 *
 * The routine builds up week by week from ROUTINE_START: the evening's active (salicylic acid,
 * retinoid or nothing) comes from the routine's weekly plan, and each step joins in the week its
 * product is bought, as the start schedule says. The morning and evening tables name the CeraVe PM
 * as the face moisturiser, but the schedule puts the CeraVe Moisturising Lotion on the face until
 * week 5 and the PM in only if the lotion feels heavy then, so the step says so. scripts/test-skin-care.mjs holds it to the routine's rules: never salicylic
 * acid and retinoid on the same night, Sunday always empty, the weekly counts.
 */
import { addDays, dayOfWeek, fromKey, type DateKey } from "@/lib/dates";

/** Monday of week 1. The owner chose 14 December 2026. A Monday, so routine weeks are calendar weeks. */
export const ROUTINE_START: DateKey = "2026-12-14";

/** What goes on in the evening: salicylic acid, retinoid, or no active at all. */
export type Night = "sa" | "retinoid" | "empty";

export const NIGHT_NAMES: Record<Night, string> = { sa: "Salicylic acid", retinoid: "Retinoid", empty: "Empty night" };
/** As the routine's weekly table writes them. */
export const NIGHT_CODES: Record<Night, string> = { sa: "SA", retinoid: "R", empty: "–" };

export type Step = {
  /** What a tick is stored under. Never renamed once in use. */
  key: string;
  title: string;
  /** null where nothing is put on (lukewarm water, an empty night). */
  product: string | null;
  how: string;
  why: string;
  /** Nothing to do, so nothing to tick: an empty night. */
  info?: true;
};

/** A rule or tip: a lead-in, then the rest. */
export type Note = { lead: string; text: string };

const CLEANSER = "CeraVe Foaming Cleanser";
const FACE_MOISTURISER = "CeraVe PM Facial Moisturising Lotion";
const LOTION = "CeraVe Moisturising Lotion";
const SUNSCREEN = "La Roche-Posay Anthelios UVMune 400 Oil Control Fluid SPF50+";
const SALICYLIC = "The Ordinary Salicylic Acid 2% Anhydrous Solution";
const CAFFEINE = "The Ordinary Caffeine Solution 5% + EGCG";

/** The week each step joins, the week its product is bought (start schedule); any other step is there from week 1. */
export const STEP_FROM: Record<string, number> = { "am:sunscreen": 3, "body:wash": 3, "am:caffeine": 7 };

/** The week the CeraVe PM is decided on: until then the body lotion goes on the face too. */
export const PM_DECISION_WEEK = 5;

/** The face moisturiser step of `week`, morning or evening. */
function faceMoisturiser(step: Step, week: number): Step {
  return week < PM_DECISION_WEEK
    ? { ...step, product: LOTION, how: `${step.how}. The same lotion as for the body, for now` }
    : { ...step, product: `${LOTION} or ${FACE_MOISTURISER}`, how: `${step.how}. The PM only if the lotion felt heavy on your face in week ${PM_DECISION_WEEK}` };
}

const MORNING: Step[] = [
  {
    key: "am:rinse", title: "Rinse", product: "Lukewarm water",
    how: `If you wake up oily, use the ${CLEANSER}`,
    why: "Your skin was cleaned last night; washing it twice a day strains it",
  },
  {
    key: "am:caffeine", title: "Under the eyes", product: CAFFEINE,
    how: "One drop under each eye, tapped in gently with the ring finger",
    why: "Caffeine tightens the blood vessels; kept in the fridge, the serum adds a cold effect too",
  },
  {
    key: "am:moisturiser", title: "Moisturiser", product: FACE_MOISTURISER,
    how: "A thin layer over the whole face",
    why: "Repairs the barrier and evens out the shine",
  },
  {
    key: "am:sunscreen", title: "Sunscreen", product: SUNSCREEN,
    how: "Two finger-lengths for the face and neck, under the eyes included. Top it up if you stay outside for long",
    why: "Prevents dark spots and ageing; salicylic acid and retinoid make the skin more sensitive to the sun",
  },
];

const CLEANSE: Step = {
  key: "pm:cleanse", title: "Cleanse", product: CLEANSER,
  how: "With lukewarm water and your fingertips, without scrubbing",
  why: "Takes off the day's oil, sweat and sunscreen",
};

const ACTIVE: Record<Night, Step> = {
  sa: {
    key: "pm:sa", title: "Salicylic acid", product: SALICYLIC,
    how: "A few drops on the nose, forehead and chin, on dry skin",
    why: "Dissolves the plug in blackheads",
  },
  retinoid: {
    key: "pm:retinoid", title: "Retinoid", product: "La Roche-Posay Retinol B3 Serum or adapalene",
    how: "A pea-sized amount over the whole face, not around the eyes",
    why: "Speeds up cell renewal and stops new clogging",
  },
  empty: {
    key: "pm:empty", title: "Empty night", product: null,
    how: "No active product tonight",
    why: "The skin barrier recovers",
    info: true,
  },
};

const NIGHT_MOISTURISER: Step = {
  key: "pm:moisturiser", title: "Moisturiser", product: FACE_MOISTURISER,
  how: "A thin layer over the whole face",
  why: "Balances out the drying from the actives",
};

const SHOWER: Step[] = [
  {
    key: "body:wash", title: "Body wash", product: "CeraVe SA Smoothing Cleanser",
    how: "On the chest, back, shoulders and legs; leave it about a minute, then rinse. If you shave with a razor, on the days you don't shave",
    why: "Clears dead skin and clogged pores",
  },
  {
    key: "body:lotion", title: "Body lotion", product: LOTION,
    how: "After the shower, while the skin is still slightly damp, especially the chest and legs",
    why: "Soft skin lets the hair come out, and it keeps off winter dryness",
  },
];

export const MORNING_INTRO = "Four steps: rinse, under the eyes, moisturise, protect from the sun. Every day, winter included.";
export const EVENING_INTRO = "Three steps: cleanse, tonight's active, moisturise. Salicylic acid and retinoid never go on the same night.";
export const SHOWER_INTRO = "The salicylic acid body wash and the lotion look after both the spots on the chest and back and the ingrown hairs.";

export const SHOWER_NOTES: Note[] = [
  { lead: "Everywhere else:", text: "your usual shower gel. Fragrance is fine in products that rinse off." },
  { lead: "After sport:", text: "shower straight away and change your clothes. Sweat and friction make spots and ingrown hairs worse." },
  { lead: "Water:", text: "lukewarm, 5–10 minutes. Hot water damages the skin barrier." },
];

/** The routine's weekly evening plan, Monday to Sunday; each row holds from its week until the next row's. */
export const WEEKLY_PLAN: { from: number; label: string; nights: Night[] }[] = [
  { from: 1, label: "Weeks 1–4", nights: ["empty", "empty", "empty", "empty", "empty", "empty", "empty"] },
  { from: 5, label: "Weeks 5–6", nights: ["sa", "empty", "empty", "sa", "empty", "empty", "empty"] },
  { from: 7, label: "Weeks 7–8", nights: ["sa", "empty", "sa", "empty", "sa", "empty", "empty"] },
  { from: 9, label: "Weeks 9–10", nights: ["sa", "retinoid", "sa", "empty", "sa", "retinoid", "empty"] },
  { from: 11, label: "Week 11 on", nights: ["sa", "retinoid", "sa", "retinoid", "sa", "retinoid", "empty"] },
];

export const WEEKLY_PLAN_INTRO = "The goal, from week 11: salicylic acid (SA) three nights a week, retinoid (R) three, and one empty night.";

export const WEEKLY_PLAN_NOTES: string[] = [
  "Sunday is always empty, so the barrier can recover.",
  "Stinging, peeling or redness: turn one SA night and one R night into empty nights, and build back up once the skin settles.",
  "After a few months, if your skin is comfortable, the split can become 4 R and 2 SA. In the long run the retinoid does the main work.",
  "If adapalene comes from a dermatologist, the frequency they give applies. This plan is for the over-the-counter Retinol B3.",
  "The salicylic acid body wash isn't part of this plan.",
];

/** Week of the routine `date` falls in, counting from 1; null before the routine starts. */
export function routineWeek(date: DateKey): number | null {
  const days = Math.round((fromKey(date).getTime() - fromKey(ROUTINE_START).getTime()) / 86_400_000);
  return days < 0 ? null : Math.floor(days / 7) + 1;
}

/** The Monday that starts week `week`. */
export const weekStart = (week: number): DateKey => addDays(ROUTINE_START, (week - 1) * 7);

/** The weekly plan's row for a week. */
export function planRow(week: number) {
  return [...WEEKLY_PLAN].reverse().find((row) => week >= row.from) ?? WEEKLY_PLAN[0];
}

/** What goes on in the evening of `date`; null before the routine starts. */
export function nightOf(date: DateKey): Night | null {
  const week = routineWeek(date);
  return week === null ? null : planRow(week).nights[(dayOfWeek(date) + 6) % 7];
}

export type RoutineDay = { week: number; night: Night; morning: Step[]; evening: Step[]; shower: Step[] };

/** The routine on `date`; null before it starts. */
export function routineDay(date: DateKey): RoutineDay | null {
  const week = routineWeek(date);
  const night = nightOf(date);
  if (week === null || night === null) return null;
  const has = (s: Step) => week >= (STEP_FROM[s.key] ?? 1);
  const face = (s: Step) => (s.key.endsWith(":moisturiser") ? faceMoisturiser(s, week) : s);
  return {
    week,
    night,
    morning: MORNING.filter(has).map(face),
    evening: [CLEANSE, ACTIVE[night], NIGHT_MOISTURISER].map(face),
    shower: SHOWER.filter(has),
  };
}

/** The steps that can be ticked on a day: everything but an empty night's placeholder. */
export function tickableSteps(day: RoutineDay): Step[] {
  return [...day.morning, ...day.evening, ...day.shower].filter((s) => !s.info);
}

/**
 * The start schedule: products join one at a time, so one that causes trouble is caught at once.
 * `buy`: what to get that week, null when nothing; `cost`: about how much, in TL, as [low, high].
 */
export const START_SCHEDULE: { week: number; buy: string | null; cost: [number, number]; starts: string }[] = [
  { week: 1, buy: `${CLEANSER}, ${LOTION}`, cost: [1490, 1490], starts: "The cleanser; the lotion on both the face and the body" },
  { week: 3, buy: "La Roche-Posay UVMune 400 Oil Control Fluid, CeraVe SA Smoothing Cleanser", cost: [1460, 1460], starts: "Sunscreen, body wash" },
  { week: 5, buy: `${SALICYLIC}; CeraVe PM (only if the lotion felt heavy on your face)`, cost: [575, 1525], starts: "Salicylic acid, two nights a week" },
  { week: 7, buy: `${CAFFEINE}, a new sunscreen`, cost: [1425, 1425], starts: "Eye serum; salicylic acid three nights a week" },
  { week: 9, buy: "La Roche-Posay Retinol B3 Serum (watch for a discount)", cost: [1235, 2700], starts: "Retinoid, two nights a week" },
  { week: 11, buy: null, cost: [0, 0], starts: "Retinoid, three nights a week" },
];

export const START_INTRO = "Products are added gradually, so a product that causes trouble is spotted straight away.";

/** In the routine's order of priority. `from`: the week it is first used. */
export const PRODUCTS: { name: string; does: string; where: string; from: number }[] = [
  { name: "CeraVe Foaming Cleanser (normal to oily skin)", does: "Cleans off oil, sweat and sunscreen without drying the skin. Replaces the current cleanser", where: "Pharmacy", from: 1 },
  { name: FACE_MOISTURISER, does: "Ceramides, niacinamide and hyaluronic acid: repairs the barrier, evens out the shine", where: "Pharmacy", from: PM_DECISION_WEEK },
  { name: SUNSCREEN, does: "Daily protection against dark spots and ageing; matte, for oily and combination skin", where: "Pharmacy", from: 3 },
  { name: SALICYLIC, does: "Oil-soluble, so it gets into the pore and dissolves the blackhead plug", where: "Sephora", from: 5 },
  { name: "Philips OneBlade Face + Body (QP2824/10)", does: "Doesn't cut the hair below the skin, which removes the main cause of ingrown hairs", where: "You already have it", from: 1 },
  { name: "CeraVe SA Smoothing Cleanser", does: "Clears dead skin on the body: against spots and ingrown hairs", where: "Pharmacy", from: 3 },
  { name: "Retinoid: adapalene (Differin) or La Roche-Posay Retinol B3 Serum", does: "The most effective ingredient for blackheads in the long run", where: "Adapalene: a dermatologist's prescription; Retinol B3: pharmacy", from: 9 },
  { name: LOTION, does: "Body moisturiser: fewer hairs curling back under the skin, less winter dryness", where: "Pharmacy", from: 1 },
  { name: CAFFEINE, does: "Firms and brightens under the eyes, for a while", where: "Sephora", from: 7 },
];

/** A shop and its price in TL; `price` null where the routine gives none. */
export type Seller = { name: string; url: string; price: number | null; note?: string };

export const PRICES_INTRO = "Purchases are spread over the odd weeks (1, 3, 5, 7, 9), about 1,200–1,500 TL each time; only the Retinol B3 week depends on the discount. The CeraVe Moisturising Lotion goes on both the face and the body at first; the CeraVe PM is decided in week 5. Prices were checked on 8 December 2026 and change often; shipping to school.";

/** The trusted seller for each product, why, and a backup. Null seller: nothing to buy. */
export const PRICES: { product: string; seller: Seller | null; why: string; backup: Seller | null; optional?: true }[] = [
  {
    product: "CeraVe Foaming Cleanser 236 ml",
    seller: { name: "Dermoeczanem", url: "https://www.dermoeczanem.com/cerave-temizleyiciler", price: 749.93 },
    why: "Online pharmacy; an authorised CeraVe seller, free shipping",
    backup: { name: "Evdeeczane", url: "https://www.evdeeczane.com/cerave-kopuren-temizleyici-236-ml", price: 867.47 },
  },
  {
    product: "CeraVe PM Facial Moisturising Lotion 52 ml",
    seller: { name: "Dermoeczanem", url: "https://www.dermoeczanem.com/cerave-nemlendiriciler-ve-losyonlar", price: 949.9 },
    why: "Listed on the site as \"Nemlendirici Yüz Kremi-Kuru Ciltler İçin\"; the barcode should be 3337875597449",
    backup: { name: "Farmakozmetika", url: "https://www.farmakozmetika.com.tr/cerave-facial-moisturising-lotion-52-ml-1119", price: 1115.9 },
  },
  {
    product: "La Roche-Posay Anthelios UVMune 400 Oil Control Fluid SPF50+ 50 ml",
    seller: { name: "Dermoeczanem", url: "https://www.dermoeczanem.com/la-roche-posay-anthelios-uvmune400-oil-control-fluide-spf50-karma-ve-yagli-icin-yuz-gunes-kremi-50-ml", price: 829.9 },
    why: "Online pharmacy; the page's stock information contradicts itself, so check in the basket. Get the untinted one, not the tinted version",
    backup: { name: "eczane.com.tr", url: "https://www.eczane.com.tr/la-roche-posay-anthelios-uvmune-400-control-fluid-gunes-kremi-spf50-50-ml", price: 1149.9 },
  },
  {
    product: "CeraVe SA Smoothing Cleanser 236 ml",
    seller: { name: "SYU", url: "https://www.syu.com.tr/urun/cerave-sa-smoothing-cleanser-236-ml", price: 631.5 },
    why: "A health products site; not found on Dermoeczanem",
    backup: { name: "e-eczacı", url: "https://e-eczaci.com/cerave-sa-smoothing-cleanser-236-ml", price: null, note: "price on the site" },
  },
  {
    product: "CeraVe Moisturising Lotion 236 ml",
    seller: { name: "Dermoeczanem", url: "https://www.dermoeczanem.com/vucut-losyonu", price: 740 },
    why: "Online pharmacy; an authorised CeraVe seller",
    backup: { name: "Eczaneden", url: "https://eczaneden.com/urun/cerave-nemlendirici-losyon-236-ml-pompali-sise", price: 919.9 },
  },
  {
    product: "The Ordinary Caffeine Solution 5% + EGCG 30 ml",
    seller: { name: "Sephora", url: "https://www.sephora.com.tr/markalar/a-dan-z-ye-markalar/the-ordinary-ordin/", price: 595 },
    why: "The official store chain",
    backup: { name: "Dermoeczanem", url: "https://www.dermoeczanem.com/the-ordinary-caffeine-solution-5-egcg-goz-cevresi-serumu-30-ml", price: 595 },
  },
  {
    product: "The Ordinary Salicylic Acid 2% Anhydrous Solution 30 ml",
    seller: { name: "Sephora", url: "https://www.sephora.com.tr/markalar/a-dan-z-ye-markalar/the-ordinary-ordin/?scgid=new-trending", price: 575 },
    why: "The official store chain",
    backup: { name: "Dermoeczanem", url: "https://www.dermoeczanem.com/the-ordinary", price: 575, note: "stock varies" },
  },
  {
    product: "La Roche-Posay Retinol B3 Serum 30 ml",
    seller: { name: "Farmareyon", url: "https://www.farmareyon.com/products/la-roche-posay-retinol-b3-serum-30-ml", price: 1234.94, note: "discounted" },
    why: "Says it buys from La Roche-Posay's official distributor in Turkey",
    backup: { name: "Dermoeczanem", url: "https://www.dermoeczanem.com/la-roche-posay-retinol-b3-yaslanma-ve-kirisiklik-karsiti-serum-30-ml", price: 2679.9 },
  },
  { product: "Philips OneBlade Face + Body", seller: null, why: "You already have it", backup: null },
  {
    product: "La Roche-Posay Pure Vitamin C10 Serum",
    seller: { name: "Kozvit", url: "https://www.kozvit.com/la-roche-posay-pure-vitamin-c10-isilti-veren-serum-lap005408", price: 600.51, note: "10 ml" },
    why: "Says it buys from La Roche-Posay's official distributor in Turkey",
    backup: { name: "Farmakozmetika", url: "https://www.farmakozmetika.com.tr/la-roche-posay-pure-vitamin-c-10-serum-30-ml-1284", price: 1600.9, note: "30 ml, out of stock when checked" },
    optional: true,
  },
  {
    product: "COSRX Advanced Snail 96 Mucin Power Essence 100 ml",
    seller: { name: "SweetCare", url: "https://www.sweetcare.com/cosrx-advanced-snail-96-mucin-power-essence-p-016711kx?st=01&country=tr", price: 980.22 },
    why: "A Europe-based online pharmacy that ships to Turkey",
    backup: { name: "Watsons", url: "https://www.cimri.com/cilt-temizleme-ve-peeling/en-ucuz-cosrx-advanced-snail-96-mucin-power-essence-100-ml-salyangoz-ozlu-nemlendirici-ve-besleyici-esans-fiyatlari,2310457036", price: null, note: "listed on Cimri" },
    optional: true,
  },
];

export const PRICES_NOTES: string[] = [
  "Total for weeks 1–9: about 6,200–8,600 TL, the eye serum and one sunscreen refill included. The low end is without the PM and with the Retinol B3 on discount; the high end, with the PM and the Retinol B3 at full price.",
  "Running costs: at a full dose the sunscreen runs out in about 4 weeks (~830 TL); the cleansers every 2–3 months; the lotion sooner, since it goes on the body too.",
  "On marketplaces like Trendyol, Hepsiburada and Amazon, buy only from the brand's official store or listings sold by Amazon.",
  "For offers far below the list price (a sunscreen at 350–480 TL, say), check the seller and the expiry date.",
  "When a product arrives, check that the box is sealed and look at the expiry date.",
];

export const PRODUCTS_INTRO = "The first three are the base; the rest are added in this order.";

export const PROFILE_INTRO = "The routine targets three things: blackheads on the nose and forehead, mild spots on the chest and back, and ingrown hairs on the chest and legs.";

export const PROFILE: { area: string; now: string; goal: string }[] = [
  { area: "Face", now: "Combination skin: the nose and forehead shine, and there are blackheads", goal: "Fewer blackheads, a protected skin barrier" },
  { area: "Under the eyes", now: "Slightly dark", goal: "A fresher look (cosmetic, for a while)" },
  { area: "Chest, back", now: "Mild spots that don't itch", goal: "Keep the pores clear" },
  { area: "Chest, legs", now: "Ingrown hairs from shaving with a razor", goal: "Change how you shave" },
];

export const PROFILE_NOTE = "A dermatologist isn't necessary. The one exception: adapalene, the most effective product for blackheads, needs a prescription in Turkey.";

export const SHAVING_INTRO = "The fix for ingrown hairs: the OneBlade instead of a razor on the chest and legs. A razor cuts the hair below the skin, and curly hairs turn back and grow into it.";

export const SHAVING: { where: string; method: string; how: string }[] = [
  { where: "Chest, legs", method: "OneBlade with the body comb", how: "Leaves the hair short; the lowest risk of ingrown hairs" },
  { where: "Face", method: "OneBlade or a razor", how: `With a razor: at the end of the shower, with gel, with the grain, with a sharp blade, without stretching the skin. Then the ${FACE_MOISTURISER}` },
  { where: "Ingrown hairs you have now", method: "Wait", how: "Don't shave or pick those areas for 2–3 weeks. Once a hair is out at the surface, lift it gently with clean tweezers" },
  { where: "See a doctor", method: "—", how: "If an ingrown hair is hot, painful or swollen, or keeps coming back in the same place" },
];

export const EXPECTATIONS: { what: string; when: string }[] = [
  { what: "Blackheads (salicylic acid)", when: "4–8 weeks" },
  { what: "Retinoid", when: "About 3 months" },
  { what: "Ingrown hairs (OneBlade)", when: "The ones you have come out in 2–3 weeks, and new ones get rarer" },
  { what: "Under the eyes (caffeine)", when: "Right after putting it on, for a while" },
];

export const EXPECTATIONS_NOTE = "Some of the grey dots on the nose are sebum filaments: normal. They never go completely, they only get less visible.";

export const OPTIONAL_INTRO = "Neither is needed for now; think about them once the routine has settled.";

export const OPTIONAL: { name: string; when: string; whyNot: string }[] = [
  {
    name: "La Roche-Posay Pure Vitamin C10 Serum",
    when: "Once the routine has gone two months without trouble; in the morning, before the moisturiser",
    whyNot: "It does nothing for blackheads, and started alongside salicylic acid and retinoid it risks irritation. If it turns orange or brown, it has gone off",
  },
  {
    name: "COSRX Advanced Snail 96 Mucin Power Essence",
    when: "Only if the retinoid dries your skin out a lot; under the moisturiser",
    whyNot: "It is essentially a moisturiser, and the CeraVe PM does the same job. Fakes are common: buy it only from Sephora or the official store",
  },
];

export const RULES_INTRO = "If your skin reacts badly to a product, take a step back: rushing makes blackheads worse.";

export const RULES: string[] = [
  "Always use lukewarm water.",
  "Products that stay on the skin are fragrance-free. Spray perfume on your clothes, not on freshly shaved skin.",
  "Don't squeeze blackheads. No nose strips, no harsh scrubs.",
  "Keep curl products away from the hairline.",
  "Retinoid never goes around the eyes, and sunscreen is never skipped.",
  "Add each new active product on its own.",
  "For under the eyes: less salt in the evening, enough sleep, don't rub your eyes, a cold compress in the morning.",
];

export const TROUBLESHOOTING: Note[] = [
  { lead: "Stinging, peeling, redness:", text: "turn one SA night and one R night into empty nights, and build back up once the skin settles." },
  { lead: "Tight skin after the cleanser:", text: "switch to the CeraVe Hydrating Cleanser." },
  { lead: "Spots in new places after a new moisturiser or sunscreen:", text: "stop that product. This isn't purging." },
  { lead: "An ingrown hair that is hot, painful or swollen:", text: "see a doctor." },
  { lead: "Still a lot of blackheads after 3 months:", text: "see a dermatologist and ask for adapalene." },
];
