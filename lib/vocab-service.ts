// Database side of the vocabulary test. Pure rules live in lib/vocab.ts.

import { cache } from "react";
import type { VocabVerdict } from "@prisma/client";
import { db } from "@/lib/db";
import { SAT_VOCAB_LIST } from "@/lib/sat-vocab-list";
import { buildQuestions, parseWordList, type QuickPool } from "@/lib/vocab";

export interface ImportSummary {
  wordsAdded: number;
  wordsUpdated: number;
  wordsUnchanged: number;
  meaningsTotal: number;
  skipped: { line: number; text: string; reason: string }[];
}

/** Imports the list that ships with the repo, through the same path as a pasted one. */
export function importBuiltinList(): Promise<ImportSummary> {
  return importWordList(SAT_VOCAB_LIST);
}

/**
 * Replaces a word's meanings with the imported ones, leaving words not mentioned alone.
 *
 * Two things shape how this is written:
 *
 *  - It runs in batches, not a query per word. The built-in list is a thousand words, and a
 *    thousand round trips to a hosted database is a request that times out.
 *  - A word whose meanings are unchanged is left completely untouched. Meanings cascade to
 *    questions, so rewriting a word deletes the current run's question about it -- re-importing
 *    the same list would quietly empty a test in progress.
 */
export async function importWordList(input: string): Promise<ImportSummary> {
  const { words, skipped } = parseWordList(input);
  const meaningsTotal = words.reduce((n, w) => n + w.meanings.length, 0);
  if (words.length === 0) {
    return { wordsAdded: 0, wordsUpdated: 0, wordsUnchanged: 0, meaningsTotal: 0, skipped };
  }

  const existing = await db.vocabWord.findMany({
    where: { word: { in: words.map((w) => w.word) } },
    select: { id: true, word: true, meanings: { orderBy: { position: "asc" }, select: { text: true } } },
  });
  const byWord = new Map(existing.map((w) => [w.word, w]));

  const toCreate = words.filter((w) => !byWord.has(w.word));
  const toRewrite = words.filter((entry) => {
    const found = byWord.get(entry.word);
    if (!found) return false;
    const before = found.meanings.map((m) => m.text);
    return before.length !== entry.meanings.length || before.some((t, i) => t !== entry.meanings[i]);
  });

  if (toCreate.length > 0) {
    await db.vocabWord.createMany({
      data: toCreate.map((w) => ({ word: w.word })),
      skipDuplicates: true,
    });
    const created = await db.vocabWord.findMany({
      where: { word: { in: toCreate.map((w) => w.word) } },
      select: { id: true, word: true, meanings: { select: { text: true } } },
    });
    for (const w of created) byWord.set(w.word, w);
  }

  const rewritten = [...toCreate, ...toRewrite];
  if (rewritten.length > 0) {
    const ids = rewritten.map((w) => byWord.get(w.word)?.id).filter((id): id is string => Boolean(id));
    // Meanings are positional, so the simplest correct update is to lay them down again.
    await db.vocabMeaning.deleteMany({ where: { wordId: { in: ids } } });
    await db.vocabMeaning.createMany({
      data: rewritten.flatMap((entry) => {
        const wordId = byWord.get(entry.word)?.id;
        if (!wordId) return [];
        return entry.meanings.map((text, i) => ({ wordId, text, position: i + 1 }));
      }),
    });
  }

  return {
    wordsAdded: toCreate.length,
    wordsUpdated: toRewrite.length,
    wordsUnchanged: words.length - toCreate.length - toRewrite.length,
    meaningsTotal,
    skipped,
  };
}

/** The full test's run in progress, with everything the page needs to render it. Quick tests are
 *  runs too, but never this one. */
export async function currentRun() {
  return db.vocabRun.findFirst({
    where: { kind: "FULL" },
    orderBy: { startedAt: "desc" },
    include: {
      questions: {
        orderBy: { position: "asc" },
        include: { meaning: { include: { word: true } } },
      },
    },
  });
}

/**
 * Starts a fresh run: `limit` questions drawn from the whole list, shuffled, distractors taken
 * from every word rather than only the ones being asked about.
 *
 * This is what "take the test again" does, and it is what resets the three categories -- they are
 * the verdicts on the current run's questions, so a new run starts them empty.
 */
export async function startRun(limit?: number) {
  const meanings = await db.vocabMeaning.findMany({ select: { id: true, wordId: true, text: true } });
  if (meanings.length === 0) return null;

  const built = buildQuestions(meanings, { limit });
  if (built.length === 0) return null;

  const run = await db.vocabRun.create({ data: {} });
  await db.vocabQuestion.createMany({
    data: built.map((q) => ({
      runId: run.id,
      meaningId: q.meaningId,
      position: q.position,
      optionIds: q.optionIds,
    })),
  });
  return run;
}

export interface AnswerOutcome {
  correct: boolean;
  correctMeaningId: string;
  verdict: VocabVerdict | null;
  /** The full test's next unanswered question, so the page can move on without reloading. */
  next?: QuestionView | null;
}

/** A question as the page shows it: the word and its four options, in their stored order. */
export interface QuestionView {
  id: string;
  word: string;
  /** Which sense of the word this asks about, when the word has more than one. */
  senseOf: { position: number; total: number } | null;
  options: { id: string; text: string }[];
}

/** The first unanswered question of a run, ready to show. Null when the run is finished. */
export async function nextQuestionView(runId: string): Promise<QuestionView | null> {
  const next = await db.vocabQuestion.findFirst({
    where: { runId, verdict: null },
    orderBy: { position: "asc" },
    include: { meaning: { include: { word: true } } },
  });
  return next ? questionView(next) : null;
}

type QuestionRow = {
  id: string;
  optionIds: string[];
  meaning: { wordId: string; position: number; word: { word: string } };
};

/** A question already read (with its meaning and word) made ready to show — for a page that has
 *  the run's questions in hand, which saves reading the next one again. */
export async function questionView(next: QuestionRow): Promise<QuestionView> {
  // Option text lives on other words' meanings, so resolve just this question's four.
  const [options, senseCount] = await Promise.all([
    db.vocabMeaning.findMany({ where: { id: { in: next.optionIds } }, select: { id: true, text: true } }),
    db.vocabMeaning.count({ where: { wordId: next.meaning.wordId } }),
  ]);
  const byId = new Map(options.map((o) => [o.id, o.text]));

  return {
    id: next.id,
    word: next.meaning.word.word,
    senseOf: senseCount > 1 ? { position: next.meaning.position, total: senseCount } : null,
    // optionIds is already shuffled; keep that order.
    options: next.optionIds.filter((id) => byId.has(id)).map((id) => ({ id, text: byId.get(id)! })),
  };
}

/**
 * Records the chosen option. A wrong answer goes straight to To Review with no say in the
 * matter. In the full test a right one is filed as Done; in a quick test it stays unfiled.
 */
export async function answerQuestion(questionId: string, chosenId: string): Promise<AnswerOutcome | null> {
  const question = await db.vocabQuestion.findUnique({
    where: { id: questionId },
    include: { run: { select: { kind: true } } },
  });
  if (!question) return null;
  if (!question.optionIds.includes(chosenId)) return null;

  const full = question.run.kind === "FULL";
  const correct = chosenId === question.meaningId;
  const verdict: VocabVerdict | null = correct ? (full ? "DONE" : null) : "TO_REVIEW";

  await db.vocabQuestion.update({
    where: { id: questionId },
    data: { chosenId, verdict, answeredAt: new Date() },
  });

  const outcome: AnswerOutcome = { correct, correctMeaningId: question.meaningId, verdict };
  if (full) outcome.next = await nextQuestionView(question.runId);
  return outcome;
}

/** Files a correctly-answered question as Done or Ambiguous. */
export async function setVerdict(questionId: string, verdict: "DONE" | "AMBIGUOUS"): Promise<boolean> {
  const question = await db.vocabQuestion.findUnique({ where: { id: questionId } });
  if (!question || question.chosenId === null) return false;
  // A wrong answer is not yours to reclassify.
  if (question.chosenId !== question.meaningId) return false;

  await db.vocabQuestion.update({ where: { id: questionId }, data: { verdict } });
  return true;
}

// ─── Quick tests ─────────────────────────────────────────────────────────────

/** The latest quick test, finished or not, with its questions. */
export async function currentQuickRun() {
  return db.vocabRun.findFirst({
    where: { kind: "QUICK" },
    orderBy: { startedAt: "desc" },
    include: {
      questions: {
        orderBy: { position: "asc" },
        include: { meaning: { include: { word: true } } },
      },
    },
  });
}

/** The latest full run, once per render however many pools ask for it (`cache` passes straight
 *  through outside one, as in a route handler). */
const latestFullRun = cache(() =>
  db.vocabRun.findFirst({ where: { kind: "FULL" }, orderBy: { startedAt: "desc" }, select: { id: true } }));

/** The meanings a pool holds — what a quick test may ask about. */
export async function poolMeaningIds(pool: QuickPool): Promise<Set<string> | null> {
  if (pool === "all") return null;
  if (pool === "flashcards_missed") {
    const meanings = await db.vocabMeaning.findMany({
      where: { word: { card: { lapses: { gt: 0 } } } },
      select: { id: true },
    });
    return new Set(meanings.map((m) => m.id));
  }
  const run = await latestFullRun();
  if (pool === "unasked") {
    // Everything, until a full test has been started; then what it hasn't asked yet.
    if (!run) return null;
    const [asked, all] = await Promise.all([
      db.vocabQuestion.findMany({
        where: { runId: run.id, chosenId: { not: null } },
        select: { meaningId: true },
      }),
      db.vocabMeaning.findMany({ select: { id: true } }),
    ]);
    const done = new Set(asked.map((q) => q.meaningId));
    return new Set(all.map((m) => m.id).filter((id) => !done.has(id)));
  }
  if (!run) return new Set();
  const filed = await db.vocabQuestion.findMany({
    where: { runId: run.id, verdict: pool === "to_review" ? "TO_REVIEW" : "AMBIGUOUS" },
    select: { meaningId: true },
  });
  return new Set(filed.map((q) => q.meaningId));
}

/**
 * Starts a quick test: up to `size` questions from one pool, wrong answers from the whole list.
 * It is a run of its own — the full test, its current run and its three lists are left alone.
 * Null when the pool is empty.
 */
export async function startQuickRun(pool: QuickPool, size: number) {
  const [meanings, allowed] = await Promise.all([
    db.vocabMeaning.findMany({ select: { id: true, wordId: true, text: true } }),
    poolMeaningIds(pool),
  ]);
  const built = buildQuestions(meanings, { limit: size, ...(allowed ? { ask: (m) => allowed.has(m.id) } : {}) });
  if (built.length === 0) return null;

  return db.$transaction(async (tx) => {
    const run = await tx.vocabRun.create({ data: { kind: "QUICK", pool } });
    await tx.vocabQuestion.createMany({
      data: built.map((q) => ({ runId: run.id, meaningId: q.meaningId, position: q.position, optionIds: q.optionIds })),
    });
    return run;
  });
}
