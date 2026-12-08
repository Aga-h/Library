// The wardrobe's wash advice. Two kinds of check: real labels with the answer a laundry guide gives,
// and every combination the form can produce (every type, colour, method, temperature, cycle, spin
// and dryer setting, over a spread of fibre mixes and wear counts) held to the rules that must never
// break — above all, never hotter, faster or rougher than the care label allows.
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
eq(shares("80% polyester 20% faux leather"), { synthetic: 100 }, "faux leather is plastic, not leather");
eq(readMaterials("50% cotton 50% xyzfibre").unknown, ["50% xyzfibre"], "an unknown fibre with a share is reported");
eq(readMaterials("95% cotton 5% other fibres").unknown, [], "5% other fibres is ignored");
eq(readMaterials("blah").unknown, ["blah"], "nothing recognised: all of it reported");
eq(readMaterials("cotton, elastane").missingShare, true, "no percentages");
eq(readMaterials("100% cotton, el yıkama").shares.elastane, 0, "Turkish 'el' (hand) is not elastane");
eq(readMaterials("100% cotton denim").denim, true, "denim");

// ─── Real garments ───────────────────────────────────────────────────────────

let r = wash({ materials: "100% wool", colorGroup: "DARK", type: "TOPS" });
eq([r.temperature, r.cycle, r.spinRPM, r.dryer.recommended], [30, "Wool / Silk", 600, false], "a wool jumper with the form's defaults");
eq(r.warnings.length, 2, "…warns twice: the normal cycle and the dryer as entered");
ok(r.detergent.includes("no enzymes"), "…wool detergent without enzymes");

r = wash({ materials: "100% cotton", colorGroup: "DARK", maxTemp: "W60", wornCount: 4 });
eq([r.temperature, r.cycle], [30, "Cotton"], "a dark cotton T-shirt is never pushed to 60°C (it was at 4 wears)");
eq(r.urgency, "wash_now", "…and is overdue after 4 wears (a T-shirt, not a coat)");

r = wash({ materials: "100% cotton", colorGroup: "WHITE", type: "UNDERWEAR", maxTemp: "W60", wornCount: 1 });
eq([r.temperature, r.urgency], [60, "wash_now"], "white cotton underwear: 60°C, after every wear");

r = wash({ materials: "95% cotton 5% elastane", colorGroup: "WHITE", type: "UNDERWEAR", maxTemp: "W60" });
eq(r.temperature, 40, "stretch underwear: elastane keeps it at 40°C");
ok(r.notes.some((n) => n.includes("40°C") && n.includes("elastane")), "…and says why");

r = wash({ materials: "98% cotton 2% elastane", colorGroup: "DARK", type: "BOTTOMS", maxTemp: "W40", dryMethod: "TUMBLE_MEDIUM" });
eq([r.temperature, r.cycle, r.spinRPM, r.dryer.heat], [30, "Cotton", 1200, "low"], "stretch jeans: cotton programme, low heat");

r = wash({ materials: "88% polyester 12% elastane", type: "ACTIVEWEAR", colorGroup: "DARK", wornCount: 1 });
eq([r.cycle, r.urgency], ["Synthetics / Easy care", "wash_now"], "gym leggings: synthetics, after every wear (was 'still fine')");
ok(r.notes.some((n) => n.includes("fabric softener")), "…without fabric softener");

r = wash({ materials: "100% silk", washMethod: "HAND", colorGroup: "VIVID" });
eq([r.temperature, r.cycle, r.spinRPM, r.dryer.recommended], [30, "Hand wash in a basin", 0, false], "a silk scarf, hand wash");

r = wash({ materials: "100% viscose", maxTemp: "W40", colorGroup: "LIGHT" });
eq([r.temperature, r.cycle, r.dryer.recommended], [30, "Delicates", false], "viscose: delicates at 30°C, no dryer");

r = wash({ materials: "100% wool", washMethod: "DRY_CLEAN", type: "OUTERWEAR", wornCount: 4 });
eq([r.method, r.temperature, r.spinRPM, r.dryer.recommended], ["DRY_CLEAN", null, null, false], "a dry-clean coat gets no machine settings");
eq(r.urgency, "can_wait", "…and a coat isn't due after 4 wears (it was 'wash soon')");

r = wash({ washMethod: "DO_NOT_WASH", wornCount: 3 });
eq([r.method, r.temperature, r.spinRPM, r.preSoak], ["DO_NOT_WASH", null, null, false], "do not wash: no machine settings (it used to get them)");
eq(r.urgency, "can_wait", "…and is never 'wash now'");

r = wash({ materials: "100% lambskin leather", type: "OUTERWEAR" });
ok(r.warnings.some((w) => w.includes("Leather")), "leather set to machine wash is flagged");

r = wash({ materials: "100% linen", maxTemp: "W60", colorGroup: "WHITE" });
eq([r.temperature, r.spinRPM], [40, 800], "white linen: 40°C, spin kept low against creases");

r = wash({ dryMethod: "AIR_DRIP" });
eq(r.spinRPM, 0, "drip dry means no spin");

r = wash({ materials: "100% polyester", washCycle: "GENTLE", spinLevel: "REDUCED" });
eq([r.cycle, r.spinRPM], ["Delicates", 600], "a gentle cycle on the label means delicates");

r = wash({ materials: "qwerty" });
ok(r.warnings.some((w) => w.startsWith("No fibre recognised")), "unknown materials are flagged, not guessed");
eq(r.temperature, 40, "…and the label (40°C) decides");

// ─── Urgency ─────────────────────────────────────────────────────────────────

const due = (type, wornCount, materials = "100% cotton") => washUrgency({ type, washMethod: "MACHINE", wornCount, materials }).urgency;
eq([0, 1, 2, 3].map((n) => due("TOPS", n)), ["fresh", "can_wait", "wash_soon", "wash_now"], "a T-shirt");
eq([1, 3, 5].map((n) => due("TOPS", n, "100% wool")), ["can_wait", "wash_soon", "wash_now"], "a wool jumper goes longer");
eq([1, 3, 5].map((n) => due("BOTTOMS", n)), ["can_wait", "wash_soon", "wash_now"], "jeans");
eq([5, 7, 10].map((n) => due("OUTERWEAR", n)), ["can_wait", "wash_soon", "wash_now"], "a coat");
eq([1, 1, 1].map((_, i) => due(["UNDERWEAR", "SOCKS", "ACTIVEWEAR"][i], 1)), ["wash_now", "wash_now", "wash_now"], "worn against the skin");
eq(washUrgency({ type: "BOTTOMS", washMethod: "DRY_CLEAN", wornCount: 3, materials: "" }).urgencyLabel, "3 wears — dry clean soon", "dry clean says so");

// ─── Every combination the form allows ───────────────────────────────────────

const MATERIALS = [
  "100% cotton", "100% wool", "100% silk", "100% viscose", "100% polyester", "95% cotton 5% elastane",
  "80% polyester 20% elastane", "60% cotton 40% polyester", "100% linen", "Shell: 100% nylon; Filling: 90% down 10% feather",
  "100% leather", "70% acrylic 30% wool", "50% modal 50% cotton", "", "unknown stuff",
];
const LABEL_TEMP = { COLD: 20, W30: 30, W40: 40, W60: 60, W90: 90 };
const HEAT_RANK = { low: 1, medium: 2, high: 3 };
const LABEL_HEAT = { TUMBLE_LOW: 1, TUMBLE_MEDIUM: 2, TUMBLE_HIGH: 3 };
const URGENCY_RANK = { fresh: 0, can_wait: 1, wash_soon: 2, wash_now: 3 };
const broken = new Map();
function rule(cond, name, input) {
  if (cond) { pass++; return; }
  if (!broken.has(name)) broken.set(name, input);
}
let combos = 0;
for (const type of GARMENT_TYPE_VALUES) for (const colorGroup of COLOR_GROUP_VALUES)
for (const washMethod of WASH_METHOD_VALUES) for (const maxTemp of WASH_TEMP_VALUES)
for (const washCycle of WASH_CYCLE_VALUES) for (const spinLevel of SPIN_LEVEL_VALUES)
for (const dryMethod of DRY_METHOD_VALUES) for (const materials of MATERIALS) {
  const input = { materials, washMethod, maxTemp, washCycle, spinLevel, dryMethod, colorGroup, type, wornCount: 3 + (combos % 7) };
  const r = calculateWash(input);
  combos++;
  const water = washMethod === "MACHINE" || washMethod === "HAND";
  rule(r.method === washMethod, "the method is the label's", input);
  if (!water) {
    rule(r.temperature === null && r.spinRPM === null && !r.dryer.recommended && !r.preSoak,
      "dry clean / do not wash get no machine settings", input);
    continue;
  }
  rule(r.temperature !== null && r.temperature <= LABEL_TEMP[maxTemp], "never hotter than the label", input);
  rule(r.temperature >= 20, "a real temperature", input);
  if (washMethod === "HAND") rule(r.temperature <= 40 && r.spinRPM === 0, "hand wash: 40°C at most, no spin", input);
  if (spinLevel === "NONE" || dryMethod === "AIR_DRIP") rule(r.spinRPM === 0, "no spin when the label says so", input);
  if (spinLevel === "REDUCED") rule(r.spinRPM <= 800, "reduced spin is reduced", input);
  if (washCycle === "GENTLE") rule(r.spinRPM <= 600 && r.cycle !== "Cotton" && r.cycle !== "Mixed / Everyday", "gentle on the label is gentle", input);
  if (!LABEL_HEAT[dryMethod]) rule(!r.dryer.recommended, "no dryer when the label rules it out", input);
  if (r.dryer.recommended) rule(HEAT_RANK[r.dryer.heat] <= LABEL_HEAT[dryMethod], "never more dryer heat than the label", input);
  const s = readMaterials(materials).shares;
  if (s.wool >= 10 || s.silk >= 10) {
    rule(r.temperature <= 30 && !r.dryer.recommended && r.spinRPM <= 600, "wool and silk: 30°C, gentle spin, no dryer", input);
    rule(!r.detergent.startsWith("Regular"), "wool and silk: never regular (enzyme) detergent", input);
  }
  if (s.elastane > 0) rule(r.temperature <= 40, "elastane: 40°C at most", input);
  // Underwear and socks are the exception: they're washed for hygiene, as hot as the label allows.
  if (["DARK", "VIVID", "MIXED"].includes(colorGroup) && !["UNDERWEAR", "SOCKS"].includes(type)) {
    rule(r.temperature <= 30, "colours: 30°C", input);
  }
}
ok(combos === 648_000, `every combination of the form tried (${combos})`);

// Wears only move the urgency (and the pre-soak), so they get their own sweep.
for (const type of GARMENT_TYPE_VALUES) for (const washMethod of WASH_METHOD_VALUES) for (const materials of MATERIALS) {
  let prev = -1;
  for (let wornCount = 0; wornCount <= 15; wornCount++) {
    const input = { ...BASE, type, washMethod, materials, wornCount };
    const r = calculateWash(input);
    rule(r.urgencyLabel.length > 0, "an urgency label", input);
    rule(URGENCY_RANK[r.urgency] >= prev, "more wears is never less urgent", input);
    rule(r.urgency === "fresh" ? wornCount === 0 : true, "only unworn is fresh", input);
    if (washMethod === "DO_NOT_WASH") rule(r.urgency === "can_wait", "do not wash is never due", input);
    prev = URGENCY_RANK[r.urgency];
  }
}

// ─── Loads ───────────────────────────────────────────────────────────────────

// A wardrobe of every type × colour × method × a few fibres, each worn a few times.
const wardrobe = [];
let n = 0;
for (const type of GARMENT_TYPE_VALUES) for (const colorGroup of COLOR_GROUP_VALUES)
for (const washMethod of WASH_METHOD_VALUES) for (const materials of MATERIALS.slice(0, 9)) {
  wardrobe.push({
    ...BASE, id: `g${n}`, type, colorGroup, washMethod, materials, wornCount: n % 6,
    maxTemp: WASH_TEMP_VALUES[n % 5], washCycle: WASH_CYCLE_VALUES[n % 2], spinLevel: SPIN_LEVEL_VALUES[n % 3],
    dryMethod: DRY_METHOD_VALUES[n % 8],
  });
  n++;
}
const loads = planWashLoads(wardrobe);
const placed = loads.flatMap((l) => l.items.map((g) => g.id));
eq(new Set(placed).size, placed.length, "no garment in two loads");
eq(placed.length, wardrobe.filter((g) => g.washMethod !== "DO_NOT_WASH").length, "every washable garment is in a load, no do-not-wash one is");
for (const load of loads) {
  const recs = load.items.map((g) => calculateWash(g));
  rule(load.items.every((g) => g.washMethod === load.method), "one method per load", load.key);
  if (load.method !== "DRY_CLEAN") {
    rule(load.items.every((g) => g.colorGroup === load.colorGroup), "one colour group per load", load.key);
    rule(recs.every((r) => r.temperature === load.temperature), "every garment washes at the load's temperature", load.key);
    rule(recs.every((r) => load.spinRPM <= r.spinRPM), "the load spins no faster than any garment allows", load.key);
    const wool = recs.filter((r) => r.cycle === "Wool / Silk").length;
    rule(wool === 0 || wool === recs.length || load.method === "HAND", "wool never shares a machine load with anything else", load.key);
    const delicate = recs.filter((r) => r.cycle === "Delicates").length;
    rule(delicate === 0 || delicate === recs.length || load.method === "HAND", "delicates never share a machine load with the rest", load.key);
    rule(load.airDry.every((g) => !calculateWash(g).dryer.recommended), "air-dry list is right", load.key);
    eq(load.airDry.length, recs.filter((r) => !r.dryer.recommended).length, `every no-dryer garment is listed (${load.key})`);
  }
  eq(load.dueCount, recs.filter((r) => r.urgency === "wash_soon" || r.urgency === "wash_now").length, `due count (${load.key})`);
}
for (const [name, input] of broken) failures.push(`rule broken: ${name}\n    e.g. ${JSON.stringify(input)}`);
eq(planWashLoads([]), [], "no garments, no loads");

if (failures.length) {
  console.error(`wash: ${failures.length} failed, ${pass} passed\n  ${failures.join("\n  ")}`);
  process.exit(1);
}
console.log(`wash: all ${pass} checks passed (${combos} combinations)`);
