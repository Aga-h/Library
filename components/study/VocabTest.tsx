"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, Copy, Download, RotateCcw, X } from "lucide-react";
import { formatWordList, RUN_LENGTHS } from "@/lib/vocab";
import type { QuestionView } from "@/lib/vocab-service";
import { useBringIntoReach } from "@/components/study/useBringIntoReach";

export type { QuestionView };

/** How long a right answer stays green before the next question takes its place. */
const CORRECT_PAUSE_MS = 450;

export interface CategoryEntry {
  questionId: string;
  word: string;
  meaning: string;
}

export interface Categories {
  DONE: CategoryEntry[];
  AMBIGUOUS: CategoryEntry[];
  TO_REVIEW: CategoryEntry[];
}

interface Outcome {
  correct: boolean;
  correctMeaningId: string;
  next: QuestionView | null;
}

/**
 * The full test. It moves through the run on its own: each answer comes back with the next
 * question, so a right answer is filed as Done and replaced without reloading the page. The page
 * remounts it (keyed on the run) when a new run starts.
 */
export default function VocabTest({
  question: firstQuestion,
  answered: answeredBefore,
  total,
  categories: categoriesBefore,
  meaningCount,
}: {
  question: QuestionView | null;
  answered: number;
  total: number;
  categories: Categories;
  /** Every meaning in the list — the longest a run could be. */
  meaningCount: number;
}) {
  const router = useRouter();
  const [, startTransition] = useTransition();
  const [busy, setBusy] = useState(false);
  const [question, setQuestion] = useState(firstQuestion);
  const [answered, setAnswered] = useState(answeredBefore);
  const [categories, setCategories] = useState(categoriesBefore);
  const advanceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  // The whole list, unless a shorter run is picked.
  const [length, setLength] = useState(meaningCount);

  async function post(url: string, body: unknown) {
    setError(null);
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      const d = await res.json().catch(() => ({}));
      setError(d.error ?? "Something went wrong");
      return null;
    }
    return res.json();
  }

  useEffect(() => () => {
    if (advanceTimer.current) clearTimeout(advanceTimer.current);
  }, []);

  async function choose(optionId: string) {
    if (!question || outcome || busy) return;
    setBusy(true);
    setPicked(optionId);
    const result: Outcome | null = await post(`/api/study/vocab/questions/${question.id}/answer`, {
      chosenId: optionId,
    });
    setBusy(false);
    if (!result) {
      setPicked(null);
      return;
    }

    setOutcome(result);
    setAnswered((n) => n + 1);
    const entry: CategoryEntry = {
      questionId: question.id,
      word: question.word,
      meaning: question.options.find((o) => o.id === result.correctMeaningId)?.text ?? "",
    };
    setCategories((c) =>
      result.correct ? { ...c, DONE: [...c.DONE, entry] } : { ...c, TO_REVIEW: [...c.TO_REVIEW, entry] },
    );
    // A right answer needs nothing from you: a moment of green, then the next one.
    if (result.correct) advanceTimer.current = setTimeout(() => advance(result.next), CORRECT_PAUSE_MS);
  }

  function advance(nextQuestion: QuestionView | null) {
    advanceTimer.current = null;
    setQuestion(nextQuestion);
    setPicked(null);
    setOutcome(null);
  }

  async function restart() {
    setBusy(true);
    setPicked(null);
    setOutcome(null);
    await post("/api/study/vocab/run", { limit: length });
    startTransition(() => router.refresh());
    setBusy(false);
  }

  const finished = total > 0 && answered >= total;
  // After a wrong answer, Next is the thumb's next stop on a phone.
  const after = useBringIntoReach<HTMLDivElement>(outcome && !outcome.correct ? outcome : null);

  // The offered lengths, capped at the list, with the whole list always last.
  const lengthChoices = [...new Set([...RUN_LENGTHS.filter((n) => n < meaningCount), meaningCount])];

  return (
    <div className="flex flex-col gap-6">
      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 rounded-lg px-4 py-3 text-sm">{error}</div>
      )}

      {/* Progress + restart. On a phone the restart row drops below the question, so the answers
          start higher up the screen; it is the rarely-used, run-wiping control anyway. */}
      <div className="flex items-center justify-between gap-4 flex-wrap max-sm:contents">
        <div className="flex items-center gap-3 min-w-0">
          <span className="text-sm text-gray-500 tabular-nums">
            {total === 0 ? "No questions yet" : `${answered} / ${total} answered`}
          </span>
          {total > 0 && (
            <div className="w-40 h-2 bg-gray-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-sky-500 rounded-full transition-all"
                style={{ width: `${Math.round((answered / total) * 100)}%` }}
              />
            </div>
          )}
        </div>
        <div className="flex items-center gap-2 max-sm:flex-wrap max-sm:order-1">
          <label htmlFor="run-length" className="sr-only">
            Questions per test
          </label>
          <select
            id="run-length"
            value={length}
            onChange={(e) => setLength(Number(e.target.value))}
            disabled={busy}
            className="border border-gray-200 text-gray-700 rounded-lg px-2.5 py-2 text-sm font-semibold bg-white disabled:opacity-50 max-sm:flex-1 max-sm:min-w-[7.5rem]"
          >
            {lengthChoices.map((n) => (
              <option key={n} value={n}>
                {n >= meaningCount ? `All ${meaningCount}` : `${n} questions`}
              </option>
            ))}
          </select>
          <button
            onClick={restart}
            disabled={busy}
            className="flex items-center gap-2 border border-gray-200 text-gray-700 px-3 py-2 max-sm:py-2.5 max-sm:flex-auto max-sm:justify-center rounded-lg text-sm font-semibold hover:bg-gray-100 disabled:opacity-50 transition-colors"
          >
            <RotateCcw className="w-4 h-4" />
            {total === 0 ? "Start the test" : "Take the test again"}
          </button>
        </div>
      </div>

      {/* The question */}
      {question && (
        <div className="bg-white border border-gray-200 rounded-2xl p-6 max-sm:p-5">
          <p className="text-[11px] font-bold uppercase tracking-wider text-gray-400">
            What does this mean?
            {question.senseOf && (
              <span className="ml-2 font-medium normal-case tracking-normal text-gray-400">
                sense {question.senseOf.position} of {question.senseOf.total}
              </span>
            )}
          </p>
          <h2 className="text-3xl font-bold text-gray-900 mt-1 break-words">{question.word}</h2>

          <ul className="mt-5 space-y-2">
            {question.options.map((option) => {
              const isPicked = picked === option.id;
              const isAnswer = outcome?.correctMeaningId === option.id;
              const reveal = outcome !== null;

              let tone = "border-gray-200 hover:border-gray-400 hover:bg-gray-50";
              // Picked and waiting on the server: show the tap landed.
              if (!reveal && isPicked) tone = "border-sky-400 bg-sky-50";
              else if (reveal && isAnswer) tone = "border-emerald-400 bg-emerald-50";
              else if (reveal && isPicked) tone = "border-red-300 bg-red-50";
              else if (reveal) tone = "border-gray-100 opacity-60";

              return (
                <li key={option.id}>
                  <button
                    onClick={() => choose(option.id)}
                    disabled={busy || reveal}
                    className={`w-full text-left border rounded-xl px-4 py-3 text-sm text-gray-900 transition-colors disabled:cursor-default ${tone}`}
                  >
                    <span className="flex items-start gap-2">
                      {reveal && isAnswer && <Check className="w-4 h-4 text-emerald-600 flex-shrink-0 mt-0.5" />}
                      {reveal && isPicked && !isAnswer && <X className="w-4 h-4 text-red-500 flex-shrink-0 mt-0.5" />}
                      <span>{option.text}</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>

          {outcome && (
            <div ref={after} className="scroll-mt-20 scroll-mb-4 mt-5 pt-5 border-t border-gray-100">
              {outcome.correct ? (
                <p className="text-sm font-semibold text-emerald-700 flex items-center gap-1.5">
                  <Check className="w-4 h-4" /> Correct — filed under Done.
                </p>
              ) : (
                <>
                  <p className="text-sm font-semibold text-red-700 mb-3">
                    Not quite — filed under To Review.
                  </p>
                  <button
                    onClick={() => advance(outcome.next)}
                    className="bg-gray-900 text-white px-4 py-2.5 max-sm:w-full max-sm:py-3 rounded-lg text-sm font-semibold hover:bg-gray-700 disabled:opacity-50 transition-colors"
                  >
                    Next question
                  </button>
                </>
              )}
            </div>
          )}
        </div>
      )}

      {finished && !question && (
        <div className="bg-white border border-gray-200 rounded-2xl p-8 text-center">
          <p className="font-semibold text-gray-900">That is the whole list.</p>
          <p className="text-sm text-gray-500 mt-1">
            The three lists below hold what you filed. They stay until you take the test again.
          </p>
        </div>
      )}

      {/* The categories. Ambiguous is no longer asked for; it shows only for a run that has some. */}
      <div
        className={`grid grid-cols-1 gap-4 max-sm:order-2 ${categories.AMBIGUOUS.length > 0 ? "lg:grid-cols-3" : "lg:grid-cols-2"}`}
      >
        <CategoryList title="Done" entries={categories.DONE} tone="emerald" />
        {categories.AMBIGUOUS.length > 0 && (
          <CategoryList title="Ambiguous" entries={categories.AMBIGUOUS} tone="amber" />
        )}
        <CategoryList title="To Review" entries={categories.TO_REVIEW} tone="red" exportAs="to-review" />
      </div>
    </div>
  );
}

const TONES = {
  emerald: { head: "text-emerald-700 bg-emerald-50 border-emerald-200", dot: "bg-emerald-500" },
  amber: { head: "text-amber-700 bg-amber-50 border-amber-200", dot: "bg-amber-500" },
  red: { head: "text-red-700 bg-red-50 border-red-200", dot: "bg-red-500" },
} as const;

function CategoryList({
  title,
  entries,
  tone,
  exportAs,
}: {
  title: string;
  entries: CategoryEntry[];
  tone: keyof typeof TONES;
  /** Offer the list as a word list (copy, or a .txt named after this). */
  exportAs?: string;
}) {
  const style = TONES[tone];
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(formatWordList(entries));
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // No clipboard (an insecure page, or permission refused): the download still works.
    }
  }

  function download() {
    const blob = new Blob([formatWordList(entries) + "\n"], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${exportAs}-${new Date().toISOString().slice(0, 10)}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <section className="bg-white border border-gray-200 rounded-xl overflow-hidden">
      <div className={`flex items-center justify-between gap-2 px-4 py-2.5 border-b ${style.head}`}>
        <span className="text-sm font-semibold">{title}</span>
        <span className="flex items-center gap-1">
          {exportAs && entries.length > 0 && (
            <>
              <button
                onClick={copy}
                title="Copy as a word list"
                className="flex items-center gap-1 text-xs font-semibold px-2 py-1 rounded-md hover:bg-white/60 transition-colors"
              >
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? "Copied" : "Copy"}
              </button>
              <button
                onClick={download}
                title="Download as a word list (.txt)"
                className="flex items-center gap-1 text-xs font-semibold px-2 py-1 rounded-md hover:bg-white/60 transition-colors"
              >
                <Download className="w-3.5 h-3.5" /> .txt
              </button>
            </>
          )}
          <span className="text-xs tabular-nums ml-1">{entries.length}</span>
        </span>
      </div>
      {entries.length === 0 ? (
        <p className="px-4 py-4 text-sm text-gray-400">Nothing here yet.</p>
      ) : (
        <ul className="divide-y divide-gray-50 max-h-80 overflow-y-auto">
          {entries.map((entry) => (
            <li key={entry.questionId} className="px-4 py-2.5">
              <p className="text-sm font-semibold text-gray-900">{entry.word}</p>
              <p className="text-xs text-gray-500 mt-0.5">{entry.meaning}</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
