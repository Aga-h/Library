// Wash calculator — turns a garment's care label and fibre content into machine settings, drying
// advice, how soon it needs washing, and which garments can share a load.
//
// The care label, as entered, is the ceiling: nothing here goes hotter, spins faster or dries
// hotter than it allows, and "dry clean" / "do not wash" never get machine settings. What the
// fibres are known to need can only make the advice gentler. Where the label as entered allows far
// more than that fibre ever does (wool in the dryer — often a form field left at its default), the
// gentler setting is used and a warning says to check the label. A fibre it doesn't know is
// reported, never guessed at.
//
// The rules follow the owner's laundry guide ("Çamaşır Rehberi: Yıkama, Kurutma ve Kumaş Bakımı",
// 2026-12-08, built on GINETEX / ISO 3758, IKW, Woolmark, CHOICE and Which?): everyday clothes at
// 30°C, whites 40°C, underwear, socks, towels and bedding 60°C where the label allows; the dryer on
// low or medium only; sorted by colour (whites · lights · darks with brights) and by programme.

export type Urgency = "fresh" | "can_wait" | "wash_soon" | "wash_now";

export interface WashRecommendation {
  method: "MACHINE" | "HAND" | "DRY_CLEAN" | "DO_NOT_WASH";
  /** °C. null when the garment isn't washed in water (dry clean, do not wash). */
  temperature: number | null;
  cycle: string;
  /** 0 is no spin. null when the garment isn't washed in water. */
  spinRPM: number | null;
  detergent: string;
  preSoak: boolean;
  dryer: {
    recommended: boolean;
    heat?: "low" | "medium" | "high";
    alternative?: string;
  };
  /** The label as entered disagrees with the fibres, or the fibres couldn't be read: check it. */
  warnings: string[];
  notes: string[];
  urgency: Urgency;
  urgencyLabel: string;
}

export interface GarmentInput {
  materials: string;
  washMethod: string;
  maxTemp: string;
  washCycle: string;
  spinLevel: string;
  dryMethod: string;
  colorGroup: string;
  type: string;
  wornCount: number;
  /** The garment's name: "jeans", "kazak", "havlu"… pick out what the guide treats differently. */
  name?: string;
  /** For a coat's "every few months": when it was last washed, else when it was added. */
  lastWashed?: Date | string | null;
  createdAt?: Date | string | null;
}

// ─── Reading the fibre content ───────────────────────────────────────────────

type Family =
  | "wool"      // wool and other animal hair: felts with heat and agitation
  | "silk"
  | "wetWeak"   // viscose, cupro, acetate, bamboo: lose strength when wet, shrink
  | "modal"     // modal, lyocell: regenerated too, but much stronger wet
  | "elastane"
  | "acrylic"
  | "synthetic" // polyester, nylon and the like
  | "plant"     // cotton, linen, hemp
  | "linen"     // linen and hemp, which also crease badly at a high spin
  | "skin"      // leather, suede, fur: not for water
  | "down";

const FAMILIES: Family[] = ["wool", "silk", "wetWeak", "modal", "elastane", "acrylic", "synthetic", "plant", "linen", "skin", "down"];

// Names as they appear on labels, lowercased with accents stripped (so Turkish "yün" is "yun"):
// English, Turkish, the EU / ISO 2076 codes (CO, PES, EL…) and the main European languages. Only
// codes that can't be mistaken for a word are listed: not "el" (Turkish "hand", as in el yıkama).
const FIBRE_NAMES: [Family[], string[]][] = [
  [["wool"], [
    "wool", "virgin wool", "new wool", "pure new wool", "lambswool", "lambs wool", "merino", "merino wool",
    "cashmere", "alpaca", "mohair", "angora", "camel hair", "yak", "vicuna", "llama",
    "yun", "saf yun", "kuzu yunu", "merinos", "merinos yunu", "kasmir", "alpaka", "tiftik", "deve tuyu",
    "laine", "wolle", "lana", "wo", "wv", "ws",
  ]],
  [["silk"], ["silk", "mulberry silk", "ipek", "soie", "seide", "seta", "se"]],
  [["wetWeak"], [
    "viscose", "viscosa", "viskose", "rayon", "cupro", "acetate", "triacetate", "bamboo",
    "viskon", "viskoz", "kupro", "asetat", "bambu", "cv",
  ]],
  [["modal"], ["modal", "lyocell", "tencel", "liyosel", "tensel", "cmd", "cly"]],
  [["elastane"], ["elastane", "elastan", "elasthane", "spandex", "lycra", "likra"]],
  [["acrylic"], ["acrylic", "polyacrylic", "modacrylic", "akrilik", "acrylique", "acrilico", "pan"]],
  [["synthetic"], [
    "polyester", "poliester", "pes", "nylon", "naylon", "polyamide", "polyamid", "poliamid", "pa",
    "polypropylene", "polipropilen", "polyurethane", "poliuretan", "pu", "elastomultiester",
    "metallic", "metalik", "lurex", "microfiber", "microfibre", "mikrofiber", "fleece", "polar",
    "faux fur", "suni kurk",
  ]],
  [["plant"], ["cotton", "organic cotton", "pamuk", "organik pamuk", "coton", "baumwolle", "algodon", "cotone", "co", "jute", "jut"]],
  [["plant", "linen"], ["linen", "flax", "keten", "lin", "leinen", "lino", "hemp", "kenevir", "ramie", "li"]],
  // Faux leather is plastic, but it is cared for like leather: not washed, never in the dryer.
  [["skin"], [
    "leather", "genuine leather", "suede", "nubuck", "fur", "sheepskin", "deri", "hakiki deri", "suet", "nubuk", "kurk",
    "faux leather", "vegan leather", "suni deri",
  ]],
  [["down"], ["down", "feather", "feathers", "duck down", "goose down", "kaz tuyu", "ordek tuyu", "kus tuyu"]],
];

const FAMILIES_OF = new Map<string, Family[]>(FIBRE_NAMES.flatMap(([families, names]) => names.map((n) => [n, families] as const)));
// Longest first, so "faux leather" is read before "leather" and "merino wool" before "wool".
const FIBRE_RE = new RegExp(
  `(?<![a-z])(${[...FAMILIES_OF.keys()].sort((a, b) => b.length - a.length).map((n) => n.replace(/ /g, "\\s+")).join("|")})(?![a-z])`,
  "g",
);
// "80% cotton" and Turkish labels' "%80 pamuk".
const PERCENT_RE = /(\d+(?:[.,]\d+)?)\s*%|%\s*(\d+(?:[.,]\d+)?)/g;

export interface Composition {
  /** Per family, 0–100: its largest share in any one part of the garment (shell, lining…). */
  shares: Record<Family, number>;
  /** How many fibres were read, and whether any of them had no percentage. */
  fibreCount: number;
  missingShare: boolean;
  /** Text that held a percentage but no fibre this knows, or all of it when nothing was read. */
  unknown: string[];
}

function normalise(text: string): string {
  return text.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/ı/g, "i");
}

function wordsOf(text: string): string {
  return text.replace(/[^a-z]+/g, " ").trim().split(" ").slice(0, 3).join(" ");
}

type Token = { kind: "fibre"; families: Family[]; start: number; end: number }
  | { kind: "percent"; value: number; start: number; end: number };
type Fibre = { families: Family[]; share: number | null };

/**
 * Gives each fibre its percentage. A label either puts the number first ("80% cotton") or the
 * fibre first ("cotton 80%"), and keeps to it.
 */
function pairUp(text: string, tokens: Token[], numberFirst: boolean) {
  const fibres: Fibre[] = [];
  const unknown: string[] = [];
  let unpaired = 0;
  let pending: (Token & { kind: "percent" }) | null = null; // number first: a number waiting for its fibre
  let awaiting: Fibre | null = null; // fibre first: the reverse
  let prevEnd = 0;
  const unclaimed = (p: Token & { kind: "percent" }, words: string) => {
    unpaired++;
    // "5% other fibres" is on many labels and too small to change anything.
    if (words && !(p.value <= 10 && /^(other|others|diger|autres|andere|otras)\b/.test(words))) unknown.push(`${p.value}% ${words}`);
  };
  for (const t of tokens) {
    if (numberFirst) {
      if (t.kind === "percent") {
        if (pending) unclaimed(pending, wordsOf(text.slice(pending.end, t.start)));
        pending = t;
      } else {
        fibres.push({ families: t.families, share: pending?.value ?? null });
        pending = null;
      }
    } else if (t.kind === "fibre") {
      awaiting = { families: t.families, share: null };
      fibres.push(awaiting);
    } else if (awaiting) {
      awaiting.share = t.value;
      awaiting = null;
    } else {
      unclaimed(t, wordsOf(text.slice(prevEnd, t.start)));
    }
    prevEnd = t.end;
  }
  if (pending) unclaimed(pending, wordsOf(text.slice(pending.end)));

  // A fibre named again without a number ("Cotton blend: 60% cotton…") is a heading, not a part.
  const counted = fibres.filter((f) => f.share !== null || !fibres.some((o) => o.share !== null && o.families.join() === f.families.join()));
  return { fibres: counted, unknown, unpaired: unpaired + counted.filter((f) => f.share === null).length };
}

export function readMaterials(materials: string): Composition {
  const text = normalise(materials);
  const tokens: Token[] = [];
  for (const m of text.matchAll(FIBRE_RE)) {
    tokens.push({ kind: "fibre", families: FAMILIES_OF.get(m[1].replace(/\s+/g, " "))!, start: m.index, end: m.index + m[0].length });
  }
  for (const m of text.matchAll(PERCENT_RE)) {
    const value = Number((m[1] ?? m[2]).replace(",", "."));
    tokens.push({ kind: "percent", value, start: m.index, end: m.index + m[0].length });
  }
  tokens.sort((a, b) => a.start - b.start);

  // Read it both ways and keep the one that leaves less unpaired; number first on a tie.
  const numberFirst = pairUp(text, tokens, true);
  const fibreFirst = pairUp(text, tokens, false);
  const { fibres, unknown } = fibreFirst.unpaired < numberFirst.unpaired ? fibreFirst : numberFirst;

  // The parts of a garment (shell, lining, filling) each add up to 100%. A fibre with no
  // percentage counts as all of its part: the advice then leans gentle rather than guessing.
  const parts: Partial<Record<Family, number>>[] = [];
  let part: Partial<Record<Family, number>> = {};
  let sum = 0;
  for (const f of fibres) {
    for (const family of f.families) part[family] = (part[family] ?? 0) + (f.share ?? 100);
    sum += f.share ?? 0;
    if (sum >= 99.5) { parts.push(part); part = {}; sum = 0; }
  }
  if (Object.keys(part).length > 0) parts.push(part);
  const shares = Object.fromEntries(
    FAMILIES.map((family) => [family, Math.min(100, Math.max(0, ...parts.map((p) => p[family] ?? 0)))]),
  ) as Record<Family, number>;

  if (fibres.length === 0 && unknown.length === 0 && /[a-z]/.test(text)) unknown.push(materials.trim().slice(0, 40));

  return {
    shares,
    fibreCount: fibres.length,
    missingShare: fibres.some((f) => f.share === null),
    unknown,
  };
}

// ─── What the garment is ─────────────────────────────────────────────────────

// Kinds of garment the guide treats differently, read from the name ("Blue denim jeans", "Yün
// kazak"). A name it doesn't recognise changes nothing.
type Kind = "jeans" | "tshirt" | "knit" | "leggings" | "swim" | "bra" | "pyjamas" | "towel" | "bedding";

const word = (words: string) => new RegExp(`(?<![a-z])(${words})(?![a-z])`);
const KIND_WORDS: [Kind, RegExp][] = [
  ["bra", word("bras?|bralettes?|sutyen")],
  ["swim", word("swimsuit|swimwear|swimming costume|bikini|mayo")],
  ["leggings", word("leggings?|tayt|tights|kulotlu corap")],
  ["jeans", word("jeans?|denim|kot")],
  ["tshirt", word("t ?-?shirts?|tisort|tees?|tank tops?|atlet")],
  ["knit", word("sweaters?|jumpers?|cardigans?|knit|knitwear|kazak|hirka|triko|sweatshirts?|hoodies?|kapusonlu")],
  ["pyjamas", word("pyjamas?|pajamas?|pijama")],
  ["towel", word("towels?|havlu|bornoz|bathrobe")],
  ["bedding", word("sheets?|duvet covers?|pillow ?cases?|nevresim|carsaf|yastik kilifi")],
];

interface Features {
  kind: Kind | null;
  denim: boolean;
  lace: boolean;
  /** Velvet, sequins, beading: gentle, inside out, never in the dryer. */
  fragile: boolean;
  fleece: boolean;
}

function featuresOf(materials: string, name: string | undefined): Features {
  const named = normalise(name ?? "");
  const both = `${normalise(materials)} ${named}`;
  const kind = KIND_WORDS.find(([, re]) => re.test(named))?.[0] ?? null;
  return {
    kind,
    denim: kind === "jeans" || word("denim").test(both),
    lace: word("lace|dantel").test(both),
    fragile: word("velvet|velour|kadife|sequins?|sequined|payet\\w*|boncuk\\w*|beaded|embellished").test(both),
    fleece: word("fleece|polar").test(both),
  };
}

// ─── What the fibres allow ───────────────────────────────────────────────────

// How much of a fibre it takes to change the care. Below these a blend behaves like its main
// fibre: a sock with 5% wool washes like a cotton sock.
const PROTEIN_MIN = 10;        // wool or silk: wool programme, 30°C, no dryer
const WET_WEAK_MIN = 30;       // viscose and the like: delicates, 30°C, no dryer
const MODAL_MIN = 50;          // modal, lyocell: delicates, 30°C
const STRETCH_MIN = 15;        // elastane in leggings and swimwear: delicates, 30°C, no dryer
const SYNTHETIC_MAJORITY = 50; // polyester, nylon, acrylic, elastane together: synthetics
const PLANT_MAJORITY = 70;     // cotton, linen: cotton programme
const LINEN_MAJORITY = 50;     // linen: 30°C, lower spin, low heat — it shrinks with heat and creases

const FAMILY_NAME: Record<Family, string> = {
  wool: "wool", silk: "silk", wetWeak: "viscose", modal: "modal / lyocell", elastane: "elastane",
  acrylic: "acrylic", synthetic: "polyester / nylon", plant: "cotton", linen: "linen", skin: "leather / suede", down: "down",
};

/** The hottest water the fibres and the kind of garment take, and why. */
function maxTemp(c: Composition, f: Features): { temp: number; why: string; fibre: boolean } | null {
  const s = c.shares;
  const fibre = (family: Family) => ({ why: FAMILY_NAME[family], fibre: true });
  if (f.denim && s.elastane > 0) return { temp: 20, why: "stretch denim", fibre: false };
  if (s.silk >= PROTEIN_MIN) return { temp: 30, ...fibre("silk") };
  if (s.wool >= PROTEIN_MIN) return { temp: 30, ...fibre("wool") };
  if (s.wetWeak >= WET_WEAK_MIN) return { temp: 30, ...fibre("wetWeak") };
  if (s.skin > 0) return { temp: 30, ...fibre("skin") };
  if (s.modal >= MODAL_MIN) return { temp: 30, ...fibre("modal") };
  if (s.acrylic >= PROTEIN_MIN) return { temp: 30, ...fibre("acrylic") };
  if (s.elastane >= STRETCH_MIN) return { temp: 30, ...fibre("elastane") };
  if (s.linen >= LINEN_MAJORITY) return { temp: 30, ...fibre("linen") };
  if (f.denim) return { temp: 30, why: "denim", fibre: false };
  if (f.kind === "bra" || f.kind === "swim") return { temp: 30, why: f.kind === "bra" ? "bra" : "swimwear", fibre: false };
  if (s.elastane > 0) return { temp: 40, ...fibre("elastane") };
  if (s.wetWeak > 0) return { temp: 40, ...fibre("wetWeak") };
  if (s.synthetic >= SYNTHETIC_MAJORITY) return { temp: 40, ...fibre("synthetic") };
  if (s.down > 0) return { temp: 40, ...fibre("down") };
  if (f.lace) return { temp: 40, why: "lace", fibre: false };
  return null;
}

type Heat = "none" | "low" | "medium" | "high";
const HEAT_RANK: Record<Heat, number> = { none: 0, low: 1, medium: 2, high: 3 };

/**
 * The most dryer heat the garment takes. `labelWrong` marks fibres whose labels almost never allow
 * the dryer, so a label that does was probably left at the form's default.
 */
function maxHeat(c: Composition, f: Features, type: string, method: string, washCycle: string):
  { heat: Heat; why: string; labelWrong?: boolean } {
  const s = c.shares;
  if (s.silk >= PROTEIN_MIN) return { heat: "none", why: "silk", labelWrong: true };
  if (s.wool >= PROTEIN_MIN) return { heat: "none", why: "wool", labelWrong: true };
  if (s.skin > 0) return { heat: "none", why: "leather / suede", labelWrong: true };
  if (s.wetWeak >= WET_WEAK_MIN) return { heat: "none", why: "viscose", labelWrong: true };
  if (s.elastane >= STRETCH_MIN || type === "ACTIVEWEAR" || f.kind === "leggings" || f.kind === "swim" || f.kind === "bra") {
    return { heat: "none", why: "stretch" };
  }
  if (f.denim) return { heat: "none", why: "denim" };
  if (f.lace || f.fragile) return { heat: "none", why: "fragile" };
  if (method === "HAND") return { heat: "none", why: "hand wash" };
  if (s.elastane > 0) return { heat: "low", why: "elastane" };
  if (s.wetWeak > 0) return { heat: "low", why: "viscose" };
  if (s.modal >= MODAL_MIN) return { heat: "low", why: "modal / lyocell" };
  if (s.acrylic >= PROTEIN_MIN) return { heat: "low", why: "acrylic" };
  if (s.linen >= LINEN_MAJORITY) return { heat: "low", why: "linen" };
  if (s.synthetic >= SYNTHETIC_MAJORITY) return { heat: "low", why: "polyester / nylon" };
  if (s.down > 0) return { heat: "low", why: "down" };
  if (washCycle === "GENTLE") return { heat: "low", why: "a gentle-cycle garment" };
  if (type === "TOPS" && s.plant >= 95) return { heat: "low", why: "pure cotton tops" };
  // Low or medium, never high: high heat shrinks and wears clothes out.
  return { heat: "medium", why: "" };
}

// Machine programmes, gentlest last. A load runs the gentlest programme any of its garments needs.
type Programme = "Cotton" | "Mixed" | "Synthetics" | "Delicates" | "Wool";
const PROGRAMME_RANK: Record<Programme, number> = { Cotton: 0, Mixed: 1, Synthetics: 2, Delicates: 3, Wool: 4 };
const PROGRAMME_LABEL: Record<Programme, string> = {
  Cotton: "Cotton", Mixed: "Mixed / Everyday", Synthetics: "Synthetics / Easy care", Delicates: "Delicates", Wool: "Wool / Silk",
};
const PROGRAMME_SPIN: Record<Programme, number> = { Cotton: 1200, Mixed: 1000, Synthetics: 800, Delicates: 600, Wool: 600 };
// How full the drum goes (IKW: a 7 kg machine takes 7 kg on cotton, 4 on easy care, 1.5 on wool).
const PROGRAMME_FILL: Record<Programme, string> = {
  Cotton: "Fill the drum, a hand's width free at the top",
  Mixed: "Fill the drum, a hand's width free at the top",
  Synthetics: "Fill about half the drum",
  Delicates: "Fill about a third of the drum",
  Wool: "A small load — about a fifth of the drum",
};

function programmeOf(c: Composition, f: Features, washCycle: string): Programme {
  const s = c.shares;
  if (s.wool >= PROTEIN_MIN || s.silk >= PROTEIN_MIN) return "Wool";
  if (washCycle === "GENTLE" || s.wetWeak >= WET_WEAK_MIN || s.modal >= MODAL_MIN || s.elastane >= STRETCH_MIN
    || s.down > 0 || f.lace || f.fragile || f.kind === "bra" || f.kind === "swim") {
    return "Delicates";
  }
  if (s.synthetic + s.acrylic + s.elastane >= SYNTHETIC_MAJORITY) return "Synthetics";
  if (s.plant >= PLANT_MAJORITY) return "Cotton";
  return "Mixed";
}

// ─── How soon it needs washing ───────────────────────────────────────────────

type Limits = { soon: number; now: number };
// Wears before a wash is due ("soon") and overdue ("now"), from the guide's table: what touches the
// skin after every wear, jumpers and trousers every 3–4, jeans about every 10, coats every 3 months.
const EVERY_WEAR: Limits = { soon: 1, now: 1 };
const WEARS: Record<string, Limits> = {
  UNDERWEAR: EVERY_WEAR,
  SOCKS: EVERY_WEAR,
  ACTIVEWEAR: EVERY_WEAR,
  TOPS: { soon: 1, now: 2 },
  BOTTOMS: { soon: 3, now: 4 },
  FORMALWEAR: { soon: 3, now: 4 },
  ACCESSORIES: { soon: 5, now: 8 },
  OTHER: { soon: 3, now: 4 },
};
const KIND_WEARS: Record<Kind, Limits> = {
  tshirt: EVERY_WEAR, leggings: EVERY_WEAR, swim: EVERY_WEAR,
  knit: { soon: 3, now: 4 }, bra: { soon: 3, now: 4 }, pyjamas: { soon: 3, now: 4 }, towel: { soon: 3, now: 4 },
  jeans: { soon: 8, now: 10 },
  bedding: { soon: 6, now: 7 },
};
// Coats and jackets: about every 3 months of wear. By the calendar when the date is known, and by
// wears otherwise (three months of most days).
const OUTERWEAR_WEARS: Limits = { soon: 45, now: 60 };
const OUTERWEAR_DAYS: Limits = { soon: 75, now: 90 };

function wearLimits(type: string, f: Features, c: Composition): Limits {
  if (type === "OUTERWEAR") return OUTERWEAR_WEARS;
  if (f.kind === "bra") return KIND_WEARS.bra;
  if (type === "UNDERWEAR" || type === "SOCKS" || type === "ACTIVEWEAR") return EVERY_WEAR;
  if (f.kind) return KIND_WEARS[f.kind];
  // Wool doesn't hold smells: a wool top is a jumper, aired between wears.
  if (type === "TOPS" && c.shares.wool >= 50) return KIND_WEARS.knit;
  return WEARS[type] ?? WEARS.OTHER;
}

function daysSince(date: Date | string | null | undefined): number | null {
  if (!date) return null;
  const ms = Date.now() - new Date(date).getTime();
  return Number.isFinite(ms) ? Math.max(0, ms / 86_400_000) : null;
}

function urgencyOf(input: GarmentInput, method: string, c: Composition, f: Features): { urgency: Urgency; urgencyLabel: string } {
  const { type, wornCount } = input;
  if (method === "DO_NOT_WASH") return { urgency: "can_wait", urgencyLabel: "Not washable — air it out or spot clean" };
  const verb = method === "DRY_CLEAN" ? "dry clean" : "wash";
  if (wornCount <= 0) return { urgency: "fresh", urgencyLabel: method === "DRY_CLEAN" ? "Freshly cleaned" : "Freshly washed" };
  const { soon, now } = wearLimits(type, f, c);
  if (now === 1) return { urgency: "wash_now", urgencyLabel: `${verb[0].toUpperCase()}${verb.slice(1)} after every wear` };
  const wears = `${wornCount} wear${wornCount > 1 ? "s" : ""}`;
  if (type === "OUTERWEAR") {
    const days = daysSince(input.lastWashed ?? input.createdAt);
    const over = days !== null && days >= 60 ? ` over ${Math.floor(days / 30)} months` : "";
    if (wornCount >= now || (days !== null && days >= OUTERWEAR_DAYS.now)) return { urgency: "wash_now", urgencyLabel: `${wears}${over} — ${verb} now` };
    if (wornCount >= soon || (days !== null && days >= OUTERWEAR_DAYS.soon)) return { urgency: "wash_soon", urgencyLabel: `${wears}${over} — ${verb} soon` };
    return { urgency: "can_wait", urgencyLabel: `${wears} — still fine` };
  }
  if (wornCount >= now) return { urgency: "wash_now", urgencyLabel: `${wears} — ${verb} now` };
  if (wornCount >= soon) return { urgency: "wash_soon", urgencyLabel: `${wears} — ${verb} soon` };
  return { urgency: "can_wait", urgencyLabel: `${wears} — still fine` };
}

/** How soon a garment needs washing: the same answer on the card, the list and the loads. */
export function washUrgency(g: Pick<GarmentInput, "type" | "washMethod" | "wornCount" | "materials" | "name" | "lastWashed" | "createdAt">) {
  const method = g.washMethod === "HAND" || g.washMethod === "DRY_CLEAN" || g.washMethod === "DO_NOT_WASH" ? g.washMethod : "MACHINE";
  return urgencyOf(g as GarmentInput, method, readMaterials(g.materials), featuresOf(g.materials, g.name));
}

// ─── The recommendation ──────────────────────────────────────────────────────

const LABEL_TEMP: Record<string, number> = { COLD: 20, W30: 30, W40: 40, W60: 60, W90: 90 };
const LABEL_HEAT: Record<string, Heat> = { TUMBLE_HIGH: "high", TUMBLE_MEDIUM: "medium", TUMBLE_LOW: "low" };
// The hand-wash symbol allows 40°C at most.
const HAND_MAX = 40;

/** Underwear, socks, towels and bedding: washed hot for hygiene, where the label allows. */
function isHygiene(type: string, f: Features): boolean {
  if (f.kind === "bra") return false;
  return type === "UNDERWEAR" || type === "SOCKS" || f.kind === "towel" || f.kind === "bedding";
}

/** The temperature to wash at, before the label and the fibres limit it. */
function targetTemp(type: string, colorGroup: string, f: Features): number {
  if (isHygiene(type, f)) return 60;
  // White cotton greys at lower temperatures; everyday colours are clean at 30°C and fade less.
  if (colorGroup === "WHITE") return 40;
  return 30;
}

function dryAlternative(dryMethod: string, c: Composition, f: Features, type: string): string {
  if (dryMethod === "DRY_CLEAN") return "Leave the drying to the dry cleaner";
  if (dryMethod === "AIR_DRIP") return "Drip dry — hang it straight from the rinse, without wringing";
  if (c.shares.wool >= PROTEIN_MIN || f.kind === "knit" || dryMethod === "AIR_FLAT") {
    return c.shares.wool >= PROTEIN_MIN || f.kind === "knit"
      ? "Press the water out in a towel, shape it and lay it flat — hung up, a wet knit stretches"
      : "Lay flat to dry on a clean towel";
  }
  if (c.shares.silk >= PROTEIN_MIN) return "Press the water out in a towel, then hang it in the shade";
  if (f.denim) return "Turn it inside out and hang it in the shade — the dryer shrinks and fades denim";
  if (c.shares.elastane >= STRETCH_MIN || type === "ACTIVEWEAR" || f.kind === "leggings" || f.kind === "swim" || f.kind === "bra") {
    return "Hang it in the shade — dryer heat slackens elastane for good";
  }
  if (f.lace || f.fragile) return "Lay flat or hang to dry";
  if (dryMethod === "AIR_LINE") return "Hang on a line or drying rack";
  return "Air dry away from direct heat";
}

interface Assessment {
  rec: WashRecommendation;
  programme: Programme | null;
  features: Features;
}

function assess(input: GarmentInput): Assessment {
  const { materials, washCycle, spinLevel, dryMethod, colorGroup, type, wornCount } = input;
  const method: WashRecommendation["method"] =
    input.washMethod === "HAND" || input.washMethod === "DRY_CLEAN" || input.washMethod === "DO_NOT_WASH" ? input.washMethod : "MACHINE";
  const c = readMaterials(materials);
  const f = featuresOf(materials, input.name);
  const s = c.shares;
  const protein = s.wool >= PROTEIN_MIN || s.silk >= PROTEIN_MIN;
  const warnings: string[] = [];
  const notes: string[] = [];
  const urgency = urgencyOf(input, method, c, f);

  if (method === "DRY_CLEAN" || method === "DO_NOT_WASH") {
    const dryClean = method === "DRY_CLEAN";
    return {
      programme: null,
      features: f,
      rec: {
        method, temperature: null, spinRPM: null, preSoak: false, warnings, ...urgency,
        cycle: dryClean ? "Professional dry clean" : "Do not wash",
        detergent: dryClean ? "None — the dry cleaner's job" : "None",
        dryer: { recommended: false, alternative: dryClean ? "Leave the drying to the dry cleaner" : "Air it out on a hanger" },
        notes: dryClean
          ? [
            "Don't wash it at home: dry-clean-only clothes can shrink or lose their shape in water",
            "Tell the cleaner what any stain is — it comes out more easily",
          ]
          : ["Air it out after wearing and spot clean marks with a damp cloth"],
      },
    };
  }

  if (c.unknown.length > 0) {
    warnings.push(c.fibreCount === 0
      ? `No fibre recognised in "${c.unknown.join(", ")}" — the advice follows the care label only. Write it as on the label, e.g. "80% cotton, 20% polyester".`
      : `Fibre not recognised: ${c.unknown.map((u) => `"${u}"`).join(", ")} — that part follows the care label only.`);
  }
  if (c.fibreCount > 1 && c.missingShare) {
    warnings.push("Some fibres have no percentage, so each counts as most of the garment and the advice leans gentle. Add the label's percentages for sharper advice.");
  }
  if (s.skin > 0) {
    warnings.push("Leather, suede and faux leather aren't washed in water — check the label. A specialist cleaner is the safe choice.");
  }

  // ── Temperature: the lowest of what cleans it, what the label allows, what the garment takes ──
  const labelTemp = LABEL_TEMP[input.maxTemp] ?? 40;
  const target = targetTemp(type, colorGroup, f);
  const cap = maxTemp(c, f);
  const otherLimit = Math.min(target, labelTemp, method === "HAND" ? HAND_MAX : Infinity);
  const temperature = Math.min(otherLimit, cap?.temp ?? Infinity);
  // A label allowing 60°C or more on wool, silk or viscose is almost certainly a slip; 40°C can be
  // real (superwash wool), and 30°C is still safe for it.
  if (cap && cap.fibre && cap.temp <= 30 && labelTemp > 40) {
    warnings.push(`The label as entered allows ${labelTemp}°C, but ${cap.why} is washed at ${cap.temp}–40°C at most — ${cap.temp}°C is used. Check the label.`);
  } else if (cap && cap.temp < otherLimit) {
    notes.push(`Kept to ${cap.temp}°C for the ${cap.why}`);
  }
  if (isHygiene(type, f) && temperature < 60) {
    notes.push("Below 60°C, add an oxygen bleach (fine on most colours) to get it hygienically clean");
  }

  // ── Programme and spin ──
  const programme = method === "MACHINE" ? programmeOf(c, f, washCycle) : null;
  if (programme === "Wool" && washCycle !== "GENTLE") {
    warnings.push(`The label as entered says a normal cycle, but ${s.silk >= PROTEIN_MIN ? "silk" : "wool"} needs the wool or gentle programme — that's used. Check the label.`);
  }
  let spinRPM = 0;
  if (programme) {
    spinRPM = s.silk >= PROTEIN_MIN ? 400 : PROGRAMME_SPIN[programme];
    if (s.linen >= LINEN_MAJORITY) spinRPM = Math.min(spinRPM, 800);
    if (washCycle === "GENTLE") spinRPM = Math.min(spinRPM, 600);
    if (spinLevel === "REDUCED") spinRPM = Math.min(spinRPM, 800);
    // Drip dry means hanging it wet from the rinse: the label rules out spinning too.
    if (spinLevel === "NONE" || dryMethod === "AIR_DRIP") spinRPM = 0;
  }

  // ── Detergent: powder with bleach for whites, colour for colours, no enzymes for wool and silk ──
  let detergent: string;
  if (protein) detergent = "Wool / silk detergent (no enzymes)";
  else if (s.down > 0) detergent = "Down detergent — regular detergent strips the down's oils";
  else if (programme === "Delicates" || method === "HAND") detergent = "Mild detergent for delicates";
  else if (type === "ACTIVEWEAR" || f.kind === "leggings") detergent = "Sports detergent, or regular with an oxygen bleach booster";
  else if (colorGroup === "WHITE") detergent = "Powder heavy-duty detergent (with bleach)";
  else if (programme === "Synthetics" || temperature <= 20) detergent = "Liquid colour detergent";
  else detergent = "Colour detergent (no bleach or optical brighteners)";

  // ── Dryer: the label's heat, lowered to what the garment takes ──
  let dryer: WashRecommendation["dryer"];
  const labelHeat = LABEL_HEAT[dryMethod] ?? "none";
  const heatCap = maxHeat(c, f, type, method, washCycle);
  if (labelHeat === "none") {
    dryer = { recommended: false, alternative: dryAlternative(dryMethod, c, f, type) };
  } else if (heatCap.heat === "none") {
    if (heatCap.labelWrong) {
      warnings.push(heatCap.why === "wool"
        ? "The label as entered allows the dryer, but most wool shrinks in one — air dry is used. Only wool whose label shows the tumble-dry symbol (Woolmark, superwash) may go on low."
        : `The label as entered allows the dryer, but ${heatCap.why} shrinks or loses its shape in one — air dry is used. Check the label.`);
    }
    dryer = { recommended: false, alternative: dryAlternative(dryMethod, c, f, type) };
  } else {
    let heat: Heat = labelHeat;
    if (HEAT_RANK[heatCap.heat] < HEAT_RANK[heat]) {
      heat = heatCap.heat;
      notes.push(heatCap.heat === "medium"
        ? "Medium heat is enough in the dryer — high heat shrinks and wears clothes"
        : `Low heat in the dryer for the ${heatCap.why} — more shrinks or creases it`);
    }
    dryer = { recommended: true, heat: heat as "low" | "medium" | "high" };
    notes.push("Use the dryer's sensor (cupboard-dry) programme, take it out slightly damp, and clean the lint filter after every load");
  }

  // ── Pre-soak: only when it's well past its usual wash, and never for wool, silk or viscose ──
  const preSoak = wornCount >= wearLimits(type, f, c).now + 2 && !protein && s.wetWeak < WET_WEAK_MIN && s.skin === 0;

  // ── Tips ──
  if (programme) notes.push(PROGRAMME_FILL[programme]);
  if (protein) {
    notes.push("Regular (bio) detergent has enzymes that eat wool and silk — use a wool / silk one, and no fabric softener");
    notes.push("Don't wring — press the water out in a towel");
    if (s.wool >= PROTEIN_MIN) notes.push("Rinse at the wash temperature: a sudden change felts wool");
    if (s.silk >= PROTEIN_MIN) notes.push("Silk can bleed in its first wash: wash it alone, don't soak it, and dry it out of the sun");
  }
  if (s.wetWeak >= WET_WEAK_MIN) notes.push("Viscose is weak while wet — don't wring it or soak it for more than 30 minutes, and reshape it before drying");
  if (f.kind === "towel") {
    notes.push("Wash towels apart from clothes — they shed lint — and skip fabric softener: it makes them less absorbent");
  } else if (type === "ACTIVEWEAR" || f.kind === "leggings" || f.kind === "swim") {
    notes.push("Wash inside out, and skip fabric softener — it traps sweat smells in the fibres");
    if (f.kind === "swim") notes.push("Rinse swimwear in clean water straight after swimming");
    else notes.push("Don't leave it damp in the bag: hang it up until wash day");
  } else if (f.fleece) {
    notes.push("Skip fabric softener on fleece — it stops it breathing");
  } else if (s.elastane > 0) {
    notes.push("Skip fabric softener — it wears out elastane");
  }
  if (f.kind === "bra") notes.push("Close the hooks and wash it in a mesh laundry bag");
  if (f.lace || f.fragile) notes.push("Inside out, in a mesh laundry bag");
  if (f.denim) notes.push("Denim: inside out with the zip closed, and alone the first time it's washed");
  if (colorGroup === "DARK" || colorGroup === "VIVID") {
    notes.push("Wash inside out to keep the colour, and dry it in the shade — sun fades dark and bright colours");
    notes.push("New dark or bright clothes bleed: wash them alone or with the same colours the first few times — a colour-catcher sheet is insurance, not a substitute");
  }
  if (colorGroup === "MIXED") {
    notes.push("Unsure if it bleeds? Wet a hidden spot and press a white cloth on it — colour on the cloth means wash it apart, never with whites");
  }
  if (colorGroup === "WHITE") notes.push("Dry whites in the sun — it brightens them. Bleach only if the label allows it");
  if (s.linen >= LINEN_MAJORITY) notes.push("Take linen out as soon as it finishes, shape it and hang it — it creases if left in the drum");
  if (s.down > 0) {
    notes.push("Down: an extra rinse, then — if the label allows the dryer — tumble low with two or three dryer balls until completely dry. Hung up, it clumps and can go mouldy");
  }
  if (method === "HAND") {
    notes.push(`Lukewarm water, ${temperature}°C at most: submerge and squeeze gently, don't rub or wring. Rinse in water of the same temperature`);
  }
  if (dryMethod === "AIR_DRIP" && method === "MACHINE" && spinLevel !== "NONE") notes.push("Drip dry on the label: skip the spin");

  return {
    programme,
    features: f,
    rec: {
      method, temperature, cycle: programme ? PROGRAMME_LABEL[programme] : "Hand wash in a basin", spinRPM,
      detergent, preSoak, dryer, warnings, notes, ...urgency,
    },
  };
}

export function calculateWash(input: GarmentInput): WashRecommendation {
  return assess(input).rec;
}

// ─── Loads ───────────────────────────────────────────────────────────────────

export interface WashLoad<G> {
  key: string;
  method: "MACHINE" | "HAND" | "DRY_CLEAN";
  /** WHITE, LIGHT, DARK (dark and bright together) or MIXED; null for dry cleaning. */
  colorGroup: string | null;
  cycle: string;
  temperature: number | null;
  spinRPM: number | null;
  /** How full the drum goes; null for hand wash and dry cleaning. */
  fill: string | null;
  items: G[];
  /** How many are due (wash soon or now). */
  dueCount: number;
  /** Washed with the rest, but not for the dryer. */
  airDry: G[];
}

// The guide's three colour piles: whites · lights and pastels · darks (black, navy, red, denim).
// Unsorted colours stay apart until tested.
const COLOR_FAMILY: Record<string, string> = { WHITE: "WHITE", LIGHT: "LIGHT", DARK: "DARK", VIVID: "DARK", MIXED: "MIXED" };
const COLOR_ORDER = ["WHITE", "LIGHT", "DARK", "MIXED"];
// The guide's programme piles: sturdy cotton and linen · synthetics and blends · delicates · wool.
const CARE_CLASS: Record<Programme, string> = { Cotton: "cotton", Mixed: "easy", Synthetics: "easy", Delicates: "delicate", Wool: "wool" };

/**
 * Sorts garments into loads that can be washed together: same method, colour pile, programme pile
 * and temperature, and towels apart from clothes (they shed lint). Each load's settings are safe for
 * every garment in it. Garments that can't be washed are left out.
 */
export function planWashLoads<G extends GarmentInput>(garments: G[]): WashLoad<G>[] {
  const loads = new Map<string, WashLoad<G>>();
  const ranks = new Map<string, number>(); // the gentlest programme in each load so far
  for (const g of garments) {
    const { rec, programme, features } = assess(g);
    if (rec.method === "DO_NOT_WASH") continue;
    const family = COLOR_FAMILY[g.colorGroup] ?? "MIXED";
    const pile = `${programme ? CARE_CLASS[programme] : "hand"}${features.kind === "towel" ? "-towels" : ""}`;
    const key = rec.method === "DRY_CLEAN" ? "DRY_CLEAN" : `${rec.method}__${family}__${pile}__${rec.temperature}`;
    let load = loads.get(key);
    if (!load) {
      load = {
        key, method: rec.method, colorGroup: rec.method === "DRY_CLEAN" ? null : family, cycle: rec.cycle,
        temperature: rec.temperature, spinRPM: rec.spinRPM, fill: programme ? PROGRAMME_FILL[programme] : null,
        items: [], dueCount: 0, airDry: [],
      };
      loads.set(key, load);
      ranks.set(key, programme ? PROGRAMME_RANK[programme] : 0);
    }
    load.items.push(g);
    if (rec.urgency === "wash_soon" || rec.urgency === "wash_now") load.dueCount++;
    if (rec.method !== "DRY_CLEAN" && !rec.dryer.recommended) load.airDry.push(g);
    if (load.spinRPM !== null && rec.spinRPM !== null) load.spinRPM = Math.min(load.spinRPM, rec.spinRPM);
    if (programme && PROGRAMME_RANK[programme] > ranks.get(key)!) {
      ranks.set(key, PROGRAMME_RANK[programme]);
      load.cycle = rec.cycle;
      load.fill = PROGRAMME_FILL[programme];
    }
  }

  const methodOrder = { MACHINE: 0, HAND: 1, DRY_CLEAN: 2 };
  return [...loads.values()]
    .map((load) => ({ ...load, items: [...load.items].sort((a, b) => b.wornCount - a.wornCount) }))
    .sort((a, b) =>
      b.dueCount - a.dueCount
      || methodOrder[a.method] - methodOrder[b.method]
      || COLOR_ORDER.indexOf(a.colorGroup ?? "") - COLOR_ORDER.indexOf(b.colorGroup ?? "")
      || (b.temperature ?? 0) - (a.temperature ?? 0));
}
