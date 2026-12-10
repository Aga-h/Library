// SAT vocabulary: reading a pasted list, and building a test whose questions have exactly one
// correct answer. Both are pure, and both decide whether the test is right or quietly wrong.
//
// Run: node --experimental-strip-types scripts/test-vocab.mjs
import { parseWordList, formatWordList, searchWords, buildQuestions, shuffle, OPTIONS_PER_QUESTION } from "../lib/vocab.ts";
import { SAT_VOCAB_LIST, SAT_VOCAB_WORD_COUNT } from "../lib/sat-vocab-list.ts";

let pass = 0;
const failures = [];
function eq(actual, expected, label) {
  const a = JSON.stringify(actual), e = JSON.stringify(expected);
  if (a === e) pass++; else failures.push(`${label}\n    expected ${e}\n    got      ${a}`);
}
function ok(cond, label) { if (cond) pass++; else failures.push(label); }

function seededRng(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 0x100000000; };
}

// ── separators ───────────────────────────────────────────────────────────────
const seps = parseWordList([
  "abate — to lessen in intensity",
  "aberrant – deviating from the norm",
  "abscond: to depart secretly",
  "abstain\tto refrain from",
  "accolade - an award or honour",
].join("\n"));
eq(seps.words.map((w) => w.word), ["abate", "aberrant", "abscond", "abstain", "accolade"], "every separator form");
eq(seps.skipped, [], "nothing skipped");

// A hyphenated word must not be split on its own hyphen.
const hyphen = parseWordList("self-effacing — modest about oneself");
eq(hyphen.words[0].word, "self-effacing", "hyphenated word survives");
eq(hyphen.words[0].meanings, ["modest about oneself"], "…and keeps its meaning");

// ── several meanings ─────────────────────────────────────────────────────────
const multi = parseWordList("abate — to lessen in intensity; to reduce in amount; to put an end to");
eq(multi.words[0].meanings.length, 3, "three senses off one line");
eq(multi.words[0].meanings[2], "to put an end to", "trailing sense kept");

const numbered = parseWordList("cardinal — 1. of foremost importance 2. a deep red 3. a songbird");
eq(numbered.words[0].meanings, ["of foremost importance", "a deep red", "a songbird"], "numbered senses");

// ── junk and edge cases ──────────────────────────────────────────────────────
const messy = parseWordList([
  "",
  "   ",
  "justawordwithnomeaning",
  "— meaning with no word",
  "lonely —   ",
  "valid — a real meaning",
].join("\n"));
eq(messy.words.map((w) => w.word), ["valid"], "only the valid line is kept");
eq(messy.skipped.length, 3, "three lines reported, not silently dropped");
ok(messy.skipped.every((s) => s.line > 0 && s.reason), "each skip names its line and reason");

const dupes = parseWordList("abate — to lessen\nabate — to reduce in amount\nABATE — to lessen");
eq(dupes.words.length, 1, "the same word twice merges");
eq(dupes.words[0].meanings, ["to lessen", "to reduce in amount"], "…merging senses, without duplicating");

// ── building the test ────────────────────────────────────────────────────────
// Three words: one with three senses, two with one each, plus filler for distractors.
const meanings = [
  { id: "m1", wordId: "w1", text: "to lessen" },
  { id: "m2", wordId: "w1", text: "to reduce in amount" },
  { id: "m3", wordId: "w1", text: "to put an end to" },
  { id: "m4", wordId: "w2", text: "deviating from the norm" },
  { id: "m5", wordId: "w3", text: "to depart secretly" },
  { id: "m6", wordId: "w4", text: "an award or honour" },
  { id: "m7", wordId: "w5", text: "excessively dry" },
  { id: "m8", wordId: "w6", text: "dull, commonplace" },
];
const questions = buildQuestions(meanings, { random: seededRng(42) });

eq(questions.length, meanings.length, "one question per meaning, not per word");
eq(questions.map((q) => q.position), [...meanings.keys()], "positions are 0..n-1 in order");
eq([...new Set(questions.map((q) => q.meaningId))].length, meanings.length, "every meaning asked exactly once");

const byId = new Map(meanings.map((m) => [m.id, m]));

// A quick test asks about a pool only, but draws wrong answers from every word.
const pooled = buildQuestions(meanings, { ask: (m) => m.id === "m4" || m.id === "m5", random: seededRng(7) });
eq(pooled.map((q) => q.meaningId).sort(), ["m4", "m5"], "a pool: only its meanings are asked about");
ok(pooled.every((q) => q.optionIds.length === OPTIONS_PER_QUESTION), "…each still with four options");
ok(pooled.some((q) => q.optionIds.some((id) => !["m4", "m5"].includes(id))), "…wrong answers drawn from outside the pool");
eq(buildQuestions(meanings, { ask: (m) => m.wordId === "w1", limit: 2, random: seededRng(3) }).length, 2, "a pool with a size: at most that many");
for (const q of questions) {
  ok(q.optionIds.length === OPTIONS_PER_QUESTION, `question ${q.meaningId} has ${OPTIONS_PER_QUESTION} options`);
  ok(q.optionIds.includes(q.meaningId), `question ${q.meaningId} includes its own answer`);
  ok(new Set(q.optionIds).size === q.optionIds.length, `question ${q.meaningId} has no repeated option`);

  // The rule that keeps the test honest.
  const ownWord = byId.get(q.meaningId).wordId;
  const sameWordDistractors = q.optionIds
    .filter((id) => id !== q.meaningId)
    .filter((id) => byId.get(id).wordId === ownWord);
  eq(sameWordDistractors, [], `question ${q.meaningId}: no distractor from its own word`);

  // One option per word: two senses of the same other word would waste a slot.
  const wordsOnShow = q.optionIds.map((id) => byId.get(id).wordId);
  eq(new Set(wordsOnShow).size, wordsOnShow.length, `question ${q.meaningId}: one option per word`);
}

// ── two words, one definition ────────────────────────────────────────────────
// Real lists do this: amiable and amicable are both "friendly". Offering one as a distractor for
// the other marks a correct answer wrong, so an option must never read the same as the answer.
const clashing = [
  { id: "c1", wordId: "amiable", text: "friendly" },
  { id: "c2", wordId: "amicable", text: "  Friendly.  " },
  { id: "c3", wordId: "cloying", text: "sickeningly sweet" },
  { id: "c4", wordId: "saccharine", text: "sickeningly sweet" },
  { id: "c5", wordId: "arid", text: "excessively dry" },
  { id: "c6", wordId: "banal", text: "dull, commonplace" },
];
const byClashId = new Map(clashing.map((m) => [m.id, m]));
const norm = (t) => t.toLowerCase().replace(/\s+/g, " ").replace(/[.,;:]+$/, "").trim();
for (let seed = 1; seed <= 40; seed++) {
  for (const q of buildQuestions(clashing, { random: seededRng(seed) })) {
    const answer = norm(byClashId.get(q.meaningId).text);
    const others = q.optionIds.filter((id) => id !== q.meaningId).map((id) => norm(byClashId.get(id).text));
    ok(!others.includes(answer), `seed ${seed}, ${q.meaningId}: no distractor reading the same as the answer`);
    eq(new Set(others).size, others.length, `seed ${seed}, ${q.meaningId}: no two distractors reading alike`);
  }
}

// ── a short run out of a long list ───────────────────────────────────────────
const limited = buildQuestions(meanings, { limit: 3, random: seededRng(11) });
eq(limited.length, 3, "limit caps how many questions are asked");
eq(limited.map((q) => q.position), [0, 1, 2], "…and they are still positioned 0..n-1");
eq([...new Set(limited.map((q) => q.meaningId))].length, 3, "…with no meaning asked twice");
for (const q of limited) ok(q.optionIds.includes(q.meaningId), "short run: answer present");

// Distractors come from the whole list, not just the meanings being asked about — otherwise a
// 25-question run would show the same 25 options over and over.
const askedIds = new Set(limited.map((q) => q.meaningId));
const optionsOutsideTheRun = limited.flatMap((q) => q.optionIds).filter((id) => !askedIds.has(id));
ok(optionsOutsideTheRun.length > 0, "short run draws distractors from the whole list");

eq(buildQuestions(meanings, { limit: 999, random: seededRng(11) }).length, meanings.length,
  "a limit above the list size asks the whole list");
eq(buildQuestions(meanings, { random: seededRng(11) }).length, meanings.length,
  "no limit asks the whole list");
eq(buildQuestions(meanings, { limit: 0, random: seededRng(11) }).length, 0, "a limit of zero asks nothing");

// ── a word with few neighbours still gets a question ─────────────────────────
const tiny = buildQuestions(
  [{ id: "a1", wordId: "x", text: "one" }, { id: "a2", wordId: "x", text: "two" }, { id: "b1", wordId: "y", text: "three" }],
  { random: seededRng(7) },
);
eq(tiny.length, 3, "a tiny list still produces every question");
for (const q of tiny) {
  ok(q.optionIds.includes(q.meaningId), "tiny list: answer still present");
  ok(q.optionIds.length <= OPTIONS_PER_QUESTION, "tiny list: never more options than the cap");
}
const onlyOne = buildQuestions([{ id: "s1", wordId: "solo", text: "alone" }], { random: seededRng(3) });
eq(onlyOne.length, 1, "one meaning in the whole list still gives one question");
eq(onlyOne[0].optionIds, ["s1"], "…with nothing to distract it");

// ── the shuffle actually shuffles, and keeps everything ──────────────────────
const items = Array.from({ length: 50 }, (_, i) => i);
const mixed = shuffle(items, seededRng(9));
eq([...mixed].sort((a, b) => a - b), items, "shuffle loses and invents nothing");
ok(mixed.join() !== items.join(), "shuffle changes the order");
eq(items, Array.from({ length: 50 }, (_, i) => i), "shuffle does not mutate its input");

// Two runs over the same list differ — otherwise "shuffled again" would be a lie.
const runA = buildQuestions(meanings, { random: seededRng(1) }).map((q) => q.meaningId).join();
const runB = buildQuestions(meanings, { random: seededRng(2) }).map((q) => q.meaningId).join();
ok(runA !== runB, "a fresh run comes out in a different order");

// ── the list that ships with the repo ────────────────────────────────────────
// Guards the data, not just the code: an edit to sat-vocab-list.ts that breaks the format fails
// here rather than silently dropping words at import time.
const builtin = parseWordList(SAT_VOCAB_LIST);
eq(builtin.skipped, [], "every line of the built-in list parses");
eq(builtin.words.length, SAT_VOCAB_WORD_COUNT, "…and the advertised word count is the real one");
ok(builtin.words.length > 900, "the built-in list is the whole list");
ok(builtin.words.every((w) => w.meanings.length > 0), "every built-in word has at least one meaning");
ok(builtin.words.every((w) => !/[\s,;]/.test(w.word)), "no built-in word token swallowed its meaning");
ok(builtin.words.every((w) => w.meanings.every((m) => m.length > 1)), "no built-in meaning is a stray fragment");
const builtinWords = builtin.words.map((w) => w.word.toLowerCase());
eq(new Set(builtinWords).size, builtinWords.length, "no word appears twice in the built-in list");

// ── exporting a list ─────────────────────────────────────────────────────────
const exported = formatWordList([
  { word: "abide", meaning: "to put up with" },
  { word: "abate", meaning: "to reduce, lessen" },
  { word: "abide", meaning: "to remain" },
  { word: "abide", meaning: "to remain" },
]);
eq(exported, "abide - 1. to put up with; 2. to remain\nabate - to reduce, lessen", "export groups a word's senses, keeps order, drops repeats");
eq(parseWordList(exported).words, [
  { word: "abide", meanings: ["to put up with", "to remain"] },
  { word: "abate", meanings: ["to reduce, lessen"] },
], "an exported list reads back as the same words and meanings");
const builtinBack = parseWordList(formatWordList(builtin.words.flatMap((w) => w.meanings.map((meaning) => ({ word: w.word, meaning })))));
eq(builtinBack.words, builtin.words, "the whole built-in list survives export and re-reading");
eq(formatWordList([]), "", "nothing to export is an empty list");

// ── searching the word list ──────────────────────────────────────────────────
const LISTED = [
  { word: "abase", meanings: [{ text: "to humiliate, degrade" }] },
  { word: "abate", meanings: [{ text: "to reduce, lessen" }] },
  { word: "debate", meanings: [{ text: "a formal discussion" }] },
  { word: "façade", meanings: [{ text: "the wall of a building" }, { text: "a deceptive appearance" }] },
  { word: "lessen", meanings: [{ text: "to make smaller" }] },
  { word: "platitude", meanings: [{ text: "an uninspired remark, cliché" }] },
];
const found = (q) => searchWords(LISTED, q).map((w) => w.word);
eq(found(""), LISTED.map((w) => w.word), "a blank search is the whole list");
eq(found("   "), LISTED.map((w) => w.word), "…and so is one of spaces");
eq(found("aba"), ["abase", "abate"], "a word's start finds it");
eq(found("ABA"), ["abase", "abate"], "case is ignored");
eq(found(" aba "), ["abase", "abate"], "surrounding spaces are ignored");
eq(found("bate"), ["abate", "debate"], "the middle of a word finds it too");
eq(found("lessen"), ["lessen", "abate"], "a word that starts with it comes before one found by its meaning");
eq(found("bat"), ["abate", "debate"], "inside words, A to Z kept");
eq(found("ate"), ["abate", "debate", "abase"], "a meaning-only match (humiliate) comes after the words");
eq(found("deceptive"), ["façade"], "any meaning of a word finds it, not only the first");
eq(found("facade"), ["façade"], "accents are ignored in the word");
eq(found("cliche"), ["platitude"], "…and in the meaning");
eq(found("façade"), ["façade"], "typing the accent still finds it");
eq(found("zzz"), [], "nothing matches: an empty list");
ok(searchWords(LISTED, "aba")[0] === LISTED[0], "the words themselves come back, not copies");
eq(LISTED.map((w) => w.word), ["abase", "abate", "debate", "façade", "lessen", "platitude"], "the list given is left alone");
const listedBuiltin = parseWordList(SAT_VOCAB_LIST).words.map((w) => ({ word: w.word, meanings: w.meanings.map((text) => ({ text })) }));
ok(listedBuiltin.every((w) => searchWords(listedBuiltin, w.word).includes(w)), "every built-in word is found by its own spelling");

if (failures.length) {
  console.error(`${pass} passed, ${failures.length} failed\n`);
  for (const f of failures) console.error("  ✗ " + f);
  process.exit(1);
}
console.log(`${pass} passed, 0 failed`);
