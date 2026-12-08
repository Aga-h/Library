// The wardrobe's wash advice, against the owner's laundry guide ("Çamaşır Rehberi", 2026-12-08). Two
// kinds of check: real garments with the answer the guide gives, and every combination the form can
// produce (every type, colour, method, temperature, cycle, spin and dryer setting, over a spread of
// fibre mixes, names and wear counts) held to the rules that must never break — above all, never
// hotter, faster or rougher than the care label allows.
//
// Run: node --experimental-strip-types --import ./scripts/alias.mjs scripts/test-wash.mjs
import { calculateWash, planWashLoads, readMaterials, washUrgency } from "../lib/wash-calculator.ts";
import {
  COLOR_GROUP_VALUES, DRY_METHOD_VALUES, GARMENT_TYPE_VALUES, SPIN_LEVEL_VALUES, WASH_CYCLE_VALUES,
  WASH_METHOD_VALUES, WASH_TEMP_VALUES,
} from "../lib/constants/enums.ts";

let pass = 0;
const failures = [];
function eq(actual, expected, label) {
  const a = JSON.stringify(actual), e = JSON.stringify(expected);
  if (a === e) pass++; else failures.push(`${label}\n    expected ${e}\n    got      ${a}`);
}
function ok(cond, label) { if (cond) pass++; else failures.push(label); }

const shares = (m) => Object.fromEntries(Object.entries(readMaterials(m).shares).filter(([, v]) => v > 0));
const BASE = {
  materials: "100% cotton", washMethod: "MACHINE", maxTemp: "W40", washCycle: "NORMAL", spinLevel: "NORMAL",
  dryMethod: "TUMBLE_LOW", colorGroup: "LIGHT", type: "TOPS", wornCount: 0,
};
const wash = (over) => calculateWash({ ...BASE, ...over });
const daysAgo = (n) => new Date(Date.now() - n * 86_400_000);
const has = (list, text) => list.some((n) => n.includes(text));

// ─── Reading labels ──────────────────────────────────────────────────────────

eq(shares("80% cotton, 20% polyester"), { synthetic: 20, plant: 80 }, "number first");
eq(shares("cotton 80% polyester 20%"), { synthetic: 20, plant: 80 }, "fibre first");
eq(shares("%95 Pamuk %5 Elastan"), { elastane: 5, plant: 95 }, "a Turkish label, percent sign first");
eq(shares("%100 YÜN"), { wool: 100 }, "Turkish capitals and ü");
eq(shares("%70 Viskon %30 Poliamid"), { wetWeak: 70, synthetic: 30 }, "Turkish viscose and polyamide");
eq(shares("PES 65% CO 35%"), { synthetic: 65, plant: 35 }, "EU fibre codes");
eq(shares("52% polyamide, 48% viscose"), { wetWeak: 48, synthetic: 52 }, "polyamide is nylon");
eq(shares("100% merino wool"), { wool: 100 }, "one fibre in two words counts once");
eq(shares("Cotton blend: 60% cotton 40% polyester"), { synthetic: 40, plant: 60 }, "a fibre in the heading isn't a part");
eq(shares("Shell: 100% wool; Lining: 100% viscose"), { wool: 100, wetWeak: 100 }, "shell and lining each count in full");
eq(shares("Dış: %100 Poliamid Dolgu: %90 kaz tüyü %10 kuş tüyü"), { synthetic: 100, down: 100 }, "a down jacket");
eq(shares("98,5% cotton 1,5% elastane"), { elastane: 1.5, plant: 98.5 }, "decimal commas");
eq(shares("100% linen"), { plant: 100, linen: 100 }, "linen is a plant fibre that creases");
eq(shares("%100 suni deri"), { skin: 100 }, "faux leather is cared for like leather (guide: not washed)");
eq(shares("100% polar"), { synthetic: 100 }, "Turkish 'polar' is polyester fleece");
eq(readMaterials("50% cotton 50% xyzfibre").unknown, ["50% xyzfibre"], "an unknown fibre with a share is reported");
eq(readMaterials("95% cotton 5% other fibres").unknown, [], "5% other fibres is ignored");
eq(readMaterials("blah").unknown, ["blah"], "nothing recognised: all of it reported");
eq(readMaterials("cotton, elastane").missingShare, true, "no percentages");
eq(readMaterials("100% cotton, el yıkama").shares.elastane, 0, "Turkish 'el' (hand) is not elastane");

// ─── The guide's temperatures ────────────────────────────────────────────────

let r = wash({ colorGroup: "LIGHT" });
eq(r.temperature, 30, "everyday colours: 30°C (guide: günlük renkliler 20–30°C)");
r = wash({ colorGroup: "WHITE" });
eq(r.temperature, 40, "white cotton: 40°C");
r = wash({ colorGroup: "DARK", maxTemp: "W60", wornCount: 4 });
eq([r.temperature, r.cycle], [30, "Cotton"], "a dark cotton T-shirt stays at 30°C however worn (it went to 60°C)");
r = wash({ colorGroup: "WHITE", type: "UNDERWEAR", maxTemp: "W60", wornCount: 1 });
eq([r.temperature, r.urgency], [60, "wash_now"], "white cotton underwear: 60°C, after every wear");
r = wash({ materials: "95% cotton 5% elastane", colorGroup: "WHITE", type: "UNDERWEAR", maxTemp: "W60" });
eq(r.temperature, 40, "stretch underwear: elastane keeps it at 40°C");
ok(has(r.notes, "Kept to 40°C for the elastane"), "…says why");
ok(has(r.notes, "oxygen bleach"), "…and that below 60°C an oxygen bleach does the hygiene");
r = wash({ name: "Bath towel", type: "OTHER", colorGroup: "WHITE", maxTemp: "W60" });
eq(r.temperature, 60, "a towel (by name): 60°C");
ok(has(r.notes, "apart from clothes") && has(r.notes, "fabric softener"), "…apart from clothes, no softener");
r = wash({ name: "Nevresim takımı", type: "OTHER", colorGroup: "WHITE", maxTemp: "W60" });
eq(r.temperature, 60, "bedding (Turkish name): 60°C");
r = wash({ materials: "100% linen", maxTemp: "W60", colorGroup: "WHITE" });
eq([r.temperature, r.spinRPM, r.dryer.heat], [30, 800, "low"], "linen: about 30°C, lower spin, low heat");
r = wash({ materials: "100% acrylic", colorGroup: "WHITE" });
eq(r.temperature, 30, "acrylic: 30°C");
r = wash({ materials: "50% modal 50% cotton", colorGroup: "WHITE" });
eq([r.temperature, r.cycle], [30, "Delicates"], "modal: 30°C delicates");
r = wash({ name: "Blue jeans", type: "BOTTOMS", colorGroup: "DARK", dryMethod: "TUMBLE_LOW" });
eq([r.temperature, r.dryer.recommended], [30, false], "jeans: 30°C, hung up not tumbled");
ok(has(r.notes, "Denim: inside out"), "…inside out");
r = wash({ name: "Black stretch jeans", materials: "98% cotton 2% elastane", type: "BOTTOMS", colorGroup: "DARK" });
eq(r.temperature, 20, "stretch jeans: cold (guide: streç kotta soğuk)");
r = wash({ materials: "98% cotton 2% elastane", type: "BOTTOMS", colorGroup: "DARK", dryMethod: "TUMBLE_MEDIUM" });
eq([r.temperature, r.cycle, r.spinRPM, r.dryer.heat], [30, "Cotton", 1200, "low"], "stretch chinos (no denim in the name): low heat");

// ─── Wool, silk and the label ────────────────────────────────────────────────

r = wash({ materials: "100% wool", colorGroup: "DARK" });
eq([r.temperature, r.cycle, r.spinRPM, r.dryer.recommended], [30, "Wool / Silk", 600, false], "a wool jumper with the form's defaults");
eq(r.warnings.length, 2, "…warns twice: the normal cycle and the dryer as entered");
ok(has(r.warnings, "Woolmark"), "…and says which wool may go in the dryer");
ok(r.detergent.includes("no enzymes"), "…wool detergent without enzymes");
ok(has(r.notes, "fifth of the drum"), "…a small load");
r = wash({ materials: "100% merino wool", washCycle: "GENTLE", dryMethod: "AIR_FLAT", maxTemp: "W40" });
eq([r.temperature, r.warnings.length], [30, 0], "superwash merino labelled 40°C: 30°C, no warning (40°C can be real)");
r = wash({ materials: "100% wool", washCycle: "GENTLE", dryMethod: "AIR_FLAT", maxTemp: "W60" });
ok(has(r.warnings, "allows 60°C"), "wool labelled 60°C is flagged");
r = wash({ materials: "100% silk", washMethod: "HAND", colorGroup: "VIVID" });
eq([r.temperature, r.cycle, r.spinRPM, r.dryer.recommended], [30, "Hand wash in a basin", 0, false], "a silk scarf, hand wash");
ok(has(r.notes, "bleed in its first wash"), "…silk bleeds the first time");
r = wash({ materials: "100% viscose", maxTemp: "W40" });
eq([r.temperature, r.cycle, r.dryer.recommended], [30, "Delicates", false], "viscose: delicates at 30°C, no dryer");
ok(has(r.notes, "30 minutes"), "…and no long soak");

// ─── Kinds of garment ────────────────────────────────────────────────────────

r = wash({ materials: "88% polyester 12% elastane", type: "ACTIVEWEAR", colorGroup: "DARK", wornCount: 1 });
eq([r.cycle, r.urgency, r.dryer.recommended], ["Synthetics / Easy care", "wash_now", false], "gym top: synthetics, every wear, never the dryer");
ok(has(r.notes, "fabric softener") && has(r.notes, "damp in the bag"), "…no softener, not left damp");
r = wash({ name: "Lace bra", type: "UNDERWEAR", colorGroup: "WHITE", maxTemp: "W60", materials: "85% polyamide 15% elastane" });
eq([r.temperature, r.cycle, r.dryer.recommended], [30, "Delicates", false], "a lace bra: 30°C delicates, no dryer — not a 60°C hygiene wash");
ok(has(r.notes, "mesh laundry bag"), "…in a mesh bag");
r = wash({ name: "Mayo", type: "OTHER", materials: "80% polyamide 20% elastane", colorGroup: "VIVID" });
eq([r.cycle, r.dryer.recommended, r.urgency], ["Delicates", false, "fresh"], "swimwear: delicates, no dryer");
ok(has(r.notes, "Rinse swimwear"), "…rinsed after swimming");
r = wash({ name: "Kadife ceket", type: "OUTERWEAR", materials: "100% cotton", colorGroup: "DARK" });
eq([r.cycle, r.dryer.recommended], ["Delicates", false], "velvet: gentle, never the dryer");
r = wash({ name: "Grey fleece", materials: "100% polyester", colorGroup: "LIGHT" });
ok(has(r.notes, "fleece"), "fleece: no softener");
r = wash({ materials: "Shell: 100% nylon; Filling: 90% down 10% feather", type: "OUTERWEAR", colorGroup: "DARK", dryMethod: "TUMBLE_LOW" });
eq([r.cycle, r.dryer.heat], ["Delicates", "low"], "a down jacket: gentle wash, low heat");
ok(r.detergent.startsWith("Down detergent") && has(r.notes, "dryer balls"), "…down detergent, dryer balls");
r = wash({ materials: "100% leather", type: "OUTERWEAR" });
ok(has(r.warnings, "Leather"), "leather set to machine wash is flagged");
r = wash({ materials: "%100 suni deri", type: "OUTERWEAR", dryMethod: "TUMBLE_LOW" });
ok(has(r.warnings, "faux leather") && !r.dryer.recommended, "faux leather too");
r = wash({ washMethod: "HAND", dryMethod: "TUMBLE_LOW" });
eq(r.dryer.recommended, false, "hand-wash clothes don't go in the dryer (guide: the gentler the wash, the gentler the drying)");

// ─── The dryer ───────────────────────────────────────────────────────────────

r = wash({ type: "SOCKS", colorGroup: "WHITE", dryMethod: "TUMBLE_HIGH", materials: "80% cotton 20% polyester" });
eq(r.dryer.heat, "medium", "never high heat: medium at most");
ok(has(r.notes, "Medium heat is enough"), "…and says so");
ok(has(r.notes, "lint filter"), "…clean the lint filter");
r = wash({ type: "TOPS", dryMethod: "TUMBLE_MEDIUM" });
eq(r.dryer.heat, "low", "a pure cotton T-shirt: low heat");

// ─── Other label rules ───────────────────────────────────────────────────────

r = wash({ materials: "100% wool", washMethod: "DRY_CLEAN", type: "OUTERWEAR", wornCount: 4 });
eq([r.method, r.temperature, r.spinRPM, r.dryer.recommended], ["DRY_CLEAN", null, null, false], "a dry-clean coat gets no machine settings");
r = wash({ washMethod: "DO_NOT_WASH", wornCount: 3 });
eq([r.method, r.temperature, r.spinRPM, r.preSoak, r.urgency], ["DO_NOT_WASH", null, null, false, "can_wait"], "do not wash: no machine settings, never due");
r = wash({ dryMethod: "AIR_DRIP" });
eq(r.spinRPM, 0, "drip dry means no spin");
r = wash({ materials: "100% polyester", washCycle: "GENTLE", spinLevel: "REDUCED" });
eq([r.cycle, r.spinRPM], ["Delicates", 600], "a gentle cycle on the label means delicates");
r = wash({ materials: "100% polyester", colorGroup: "DARK" });
eq([r.cycle, r.detergent], ["Synthetics / Easy care", "Liquid colour detergent"], "synthetics: liquid detergent");
ok(has(r.notes, "half the drum"), "…half a drum");
r = wash({ colorGroup: "WHITE" });
ok(r.detergent.startsWith("Powder heavy-duty"), "whites: powder with bleach");
r = wash({ materials: "qwerty" });
ok(has(r.warnings, "No fibre recognised"), "unknown materials are flagged, not guessed");
r = wash({ colorGroup: "MIXED" });
ok(has(r.notes, "white cloth"), "unsure colours: the white-cloth test");

// ─── How often (the guide's table) ───────────────────────────────────────────

const due = (type, wornCount, extra = {}) => washUrgency({ type, washMethod: "MACHINE", wornCount, materials: "100% cotton", ...extra }).urgency;
eq([0, 1, 2].map((n) => due("TOPS", n)), ["fresh", "wash_soon", "wash_now"], "a shirt: soon after 1, now after 2");
eq(due("TOPS", 1, { name: "White T-shirt" }), "wash_now", "a T-shirt: every wear");
eq(due("TOPS", 1, { name: "Tişört" }), "wash_now", "…named in Turkish");
eq([2, 3, 4].map((n) => due("TOPS", n, { name: "Kazak" })), ["can_wait", "wash_soon", "wash_now"], "a jumper: every 3–4 wears");
eq([2, 3, 4].map((n) => due("TOPS", n, { materials: "100% wool" })), ["can_wait", "wash_soon", "wash_now"], "a wool top counts as a jumper");
eq([2, 3, 4].map((n) => due("BOTTOMS", n)), ["can_wait", "wash_soon", "wash_now"], "trousers: every 3–4 wears");
eq([7, 8, 10].map((n) => due("BOTTOMS", n, { name: "Kot pantolon" })), ["can_wait", "wash_soon", "wash_now"], "jeans: about every 10 wears");
eq([2, 3].map((n) => due("UNDERWEAR", n, { name: "Sütyen" })), ["can_wait", "wash_soon"], "a bra: every 3–4 wears");
eq(due("BOTTOMS", 1, { name: "Gym leggings" }), "wash_now", "leggings: every wear");
eq([30, 45, 60].map((n) => due("OUTERWEAR", n)), ["can_wait", "wash_soon", "wash_now"], "a coat with no dates: by wears");
eq(due("OUTERWEAR", 10, { lastWashed: daysAgo(10) }), "can_wait", "a coat washed 10 days ago");
eq(due("OUTERWEAR", 10, { lastWashed: daysAgo(80) }), "wash_soon", "…80 days ago");
eq(due("OUTERWEAR", 10, { lastWashed: daysAgo(100) }), "wash_now", "…100 days ago: every 3 months");
eq(due("OUTERWEAR", 5, { lastWashed: null, createdAt: daysAgo(120) }), "wash_now", "never washed: counted from when it was added");
eq(due("OUTERWEAR", 0, { lastWashed: daysAgo(400) }), "fresh", "not worn since: still fresh");
eq(washUrgency({ type: "OUTERWEAR", washMethod: "MACHINE", wornCount: 12, materials: "", lastWashed: daysAgo(100) }).urgencyLabel,
  "12 wears over 3 months — wash now", "the coat's label says why");
eq(washUrgency({ type: "BOTTOMS", washMethod: "DRY_CLEAN", wornCount: 3, materials: "" }).urgencyLabel, "3 wears — dry clean soon", "dry clean says so");

// ─── Every combination the form allows ───────────────────────────────────────

const MATERIALS = [
  "100% cotton", "100% wool", "100% silk", "100% viscose", "100% polyester", "95% cotton 5% elastane",
  "80% polyester 20% elastane", "60% cotton 40% polyester", "100% linen", "Shell: 100% nylon; Filling: 90% down 10% feather",
  "100% leather", "70% acrylic 30% wool", "50% modal 50% cotton", "", "unknown stuff",
];
const NAMES = ["", "Blue jeans", "Bath towel", "Lace bra", "Kazak", "T-shirt", "Mayo", "Kadife etek", "Nevresim"];
const LABEL_TEMP = { COLD: 20, W30: 30, W40: 40, W60: 60, W90: 90 };
const HEAT_RANK = { low: 1, medium: 2, high: 3 };
const LABEL_HEAT = { TUMBLE_LOW: 1, TUMBLE_MEDIUM: 2, TUMBLE_HIGH: 3 };
const URGENCY_RANK = { fresh: 0, can_wait: 1, wash_soon: 2, wash_now: 3 };
const broken = new Map();
function rule(cond, name, input) {
  if (cond) { pass++; return; }
  if (!broken.has(name)) broken.set(name, input);
}

/** The rules no answer may break, whatever was entered. */
function check(input) {
  const { washMethod, maxTemp, washCycle, spinLevel, dryMethod, colorGroup, type, materials, name = "" } = input;
  const r = calculateWash(input);
  rule(r.method === washMethod, "the method is the label's", input);
  if (washMethod !== "MACHINE" && washMethod !== "HAND") {
    rule(r.temperature === null && r.spinRPM === null && !r.dryer.recommended && !r.preSoak,
      "dry clean / do not wash get no machine settings", input);
    return;
  }
  rule(r.temperature !== null && r.temperature <= LABEL_TEMP[maxTemp], "never hotter than the label", input);
  rule(r.temperature >= 20, "a real temperature", input);
  if (washMethod === "HAND") rule(r.temperature <= 40 && r.spinRPM === 0 && !r.dryer.recommended, "hand wash: 40°C at most, no spin, no dryer", input);
  if (spinLevel === "NONE" || dryMethod === "AIR_DRIP") rule(r.spinRPM === 0, "no spin when the label says so", input);
  if (spinLevel === "REDUCED") rule(r.spinRPM <= 800, "reduced spin is reduced", input);
  if (washCycle === "GENTLE") rule(r.spinRPM <= 600 && r.cycle !== "Cotton" && r.cycle !== "Mixed / Everyday", "gentle on the label is gentle", input);
  if (!LABEL_HEAT[dryMethod]) rule(!r.dryer.recommended, "no dryer when the label rules it out", input);
  if (r.dryer.recommended) {
    rule(HEAT_RANK[r.dryer.heat] <= LABEL_HEAT[dryMethod], "never more dryer heat than the label", input);
    rule(r.dryer.heat !== "high", "never high heat (guide: low or medium)", input);
  }
  if (type === "ACTIVEWEAR") rule(!r.dryer.recommended, "activewear never in the dryer", input);
  const s = readMaterials(materials).shares;
  if (s.wool >= 10 || s.silk >= 10) {
    rule(r.temperature <= 30 && !r.dryer.recommended && r.spinRPM <= 600, "wool and silk: 30°C, gentle spin, no dryer", input);
    rule(r.detergent.includes("no enzymes"), "wool and silk: never enzyme detergent", input);
  }
  if (s.wetWeak >= 30) rule(r.temperature <= 30 && !r.dryer.recommended, "viscose: 30°C, no dryer", input);
  if (s.elastane > 0) rule(r.temperature <= 40, "elastane: 40°C at most", input);
  if (s.skin > 0) rule(!r.dryer.recommended && r.warnings.length > 0, "leather: flagged, never the dryer", input);
  const hygiene = (type === "UNDERWEAR" || type === "SOCKS" || /towel|nevresim/i.test(name)) && !/bra/i.test(name);
  if (!hygiene) rule(r.temperature <= (colorGroup === "WHITE" ? 40 : 30), "everyday clothes: 30°C, whites 40°C", input);
  return r;
}

let combos = 0;
for (const type of GARMENT_TYPE_VALUES) for (const colorGroup of COLOR_GROUP_VALUES)
for (const washMethod of WASH_METHOD_VALUES) for (const maxTemp of WASH_TEMP_VALUES)
for (const washCycle of WASH_CYCLE_VALUES) for (const spinLevel of SPIN_LEVEL_VALUES)
for (const dryMethod of DRY_METHOD_VALUES) for (const materials of MATERIALS) {
  check({ materials, washMethod, maxTemp, washCycle, spinLevel, dryMethod, colorGroup, type, wornCount: 3 + (combos % 7) });
  combos++;
}
ok(combos === 648_000, `every combination of the form tried (${combos})`);

// Names change the kind of garment, so they get a sweep of their own over what they interact with.
let named = 0;
for (const name of NAMES) for (const type of GARMENT_TYPE_VALUES) for (const colorGroup of COLOR_GROUP_VALUES)
for (const washMethod of WASH_METHOD_VALUES) for (const dryMethod of DRY_METHOD_VALUES) for (const materials of MATERIALS) {
  check({ ...BASE, name, type, colorGroup, washMethod, dryMethod, materials, maxTemp: "W60", wornCount: named % 9 });
  named++;
}

// Wears only move the urgency (and the pre-soak).
for (const name of NAMES) for (const type of GARMENT_TYPE_VALUES) for (const washMethod of WASH_METHOD_VALUES) for (const materials of MATERIALS) {
  let prev = -1;
  for (let wornCount = 0; wornCount <= 70; wornCount += wornCount < 12 ? 1 : 6) {
    const input = { ...BASE, name, type, washMethod, materials, wornCount };
    const r = calculateWash(input);
    rule(r.urgencyLabel.length > 0, "an urgency label", input);
    rule(URGENCY_RANK[r.urgency] >= prev, "more wears is never less urgent", input);
    rule(r.urgency === "fresh" ? wornCount === 0 : true, "only unworn is fresh", input);
    if (washMethod === "DO_NOT_WASH") rule(r.urgency === "can_wait", "do not wash is never due", input);
    prev = URGENCY_RANK[r.urgency];
  }
}

// ─── Loads ───────────────────────────────────────────────────────────────────

// A wardrobe of every type × colour × method × a few fibres and names, each worn a few times.
const wardrobe = [];
let n = 0;
for (const type of GARMENT_TYPE_VALUES) for (const colorGroup of COLOR_GROUP_VALUES)
for (const washMethod of WASH_METHOD_VALUES) for (const materials of MATERIALS.slice(0, 9)) {
  wardrobe.push({
    ...BASE, id: `g${n}`, name: NAMES[n % NAMES.length], type, colorGroup, washMethod, materials, wornCount: n % 6,
    maxTemp: WASH_TEMP_VALUES[n % 5], washCycle: WASH_CYCLE_VALUES[n % 2], spinLevel: SPIN_LEVEL_VALUES[n % 3],
    dryMethod: DRY_METHOD_VALUES[n % 8],
  });
  n++;
}
const FAMILY = { WHITE: "WHITE", LIGHT: "LIGHT", DARK: "DARK", VIVID: "DARK", MIXED: "MIXED" };
const loads = planWashLoads(wardrobe);
const placed = loads.flatMap((l) => l.items.map((g) => g.id));
eq(new Set(placed).size, placed.length, "no garment in two loads");
eq(placed.length, wardrobe.filter((g) => g.washMethod !== "DO_NOT_WASH").length, "every washable garment is in a load, no do-not-wash one is");
for (const load of loads) {
  const recs = load.items.map((g) => calculateWash(g));
  rule(load.items.every((g) => g.washMethod === load.method), "one method per load", load.key);
  if (load.method !== "DRY_CLEAN") {
    rule(load.items.every((g) => FAMILY[g.colorGroup] === load.colorGroup), "one colour pile per load (darks with brights)", load.key);
    rule(load.colorGroup !== "WHITE" || load.items.every((g) => g.colorGroup === "WHITE"), "whites only with whites", load.key);
    rule(recs.every((r) => r.temperature === load.temperature), "every garment washes at the load's temperature", load.key);
    rule(recs.every((r) => load.spinRPM <= r.spinRPM), "the load spins no faster than any garment allows", load.key);
    if (load.method === "MACHINE") {
      const cycles = new Set(recs.map((r) => r.cycle));
      for (const c of ["Wool / Silk", "Delicates", "Cotton"]) {
        rule(!cycles.has(c) || cycles.size === 1, `${c} garments don't share a load with other programmes`, load.key);
      }
      const towels = load.items.filter((g) => /towel/i.test(g.name)).length;
      rule(towels === 0 || towels === load.items.length, "towels apart from clothes", load.key);
      rule(load.fill !== null, "a machine load says how full", load.key);
    }
    eq(load.airDry.length, recs.filter((r) => !r.dryer.recommended).length, `every no-dryer garment is listed (${load.key})`);
  }
  eq(load.dueCount, recs.filter((r) => r.urgency === "wash_soon" || r.urgency === "wash_now").length, `due count (${load.key})`);
}
const sample = planWashLoads([
  { ...BASE, id: "red", colorGroup: "VIVID", materials: "100% cotton", wornCount: 2 },
  { ...BASE, id: "black", colorGroup: "DARK", materials: "100% cotton", wornCount: 2 },
  { ...BASE, id: "poly", colorGroup: "DARK", materials: "100% polyester", wornCount: 2 },
  { ...BASE, id: "towel", name: "Hand towel", type: "OTHER", colorGroup: "WHITE", maxTemp: "W60", wornCount: 2 },
  { ...BASE, id: "socks", type: "SOCKS", colorGroup: "WHITE", maxTemp: "W60", wornCount: 1 },
]);
eq(sample.map((l) => l.items.map((g) => g.id).join("+")).sort(), ["poly", "red+black", "socks", "towel"].sort(),
  "red goes with black; polyester apart from cotton; towels apart from socks");
eq(planWashLoads([]), [], "no garments, no loads");

for (const [name, input] of broken) failures.push(`rule broken: ${name}\n    e.g. ${JSON.stringify(input)}`);
if (failures.length) {
  console.error(`wash: ${failures.length} failed, ${pass} passed\n  ${failures.join("\n  ")}`);
  process.exit(1);
}
console.log(`wash: all ${pass} checks passed (${combos + named} combinations)`);
