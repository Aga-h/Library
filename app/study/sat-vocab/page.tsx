export const dynamic = "force-dynamic";

import Link from "next/link";
import { GalleryHorizontalEnd, ListChecks, Zap } from "lucide-react";
import { db } from "@/lib/db";
import { listModules, openSession, toRunningView } from "@/lib/study-service";
import { currentRun, questionView } from "@/lib/vocab-service";
import SatVocabQuickStart from "@/components/study/SatVocabQuickStart";
import VocabTest, { type Categories, type CategoryEntry } from "@/components/study/VocabTest";

export default async function SatVocabPage() {
  const now = new Date();
  const [wordCount, meaningCount, run, modules, running] = await Promise.all([
    db.vocabWord.count(),
    db.vocabMeaning.count(),
    currentRun(),
    listModules(),
    openSession(),
  ]);

  const questions = run?.questions ?? [];
  const answered = questions.filter((q) => q.verdict !== null).length;

  // The first unanswered question is the one to show. The run's questions are already here, in
  // order, so only its options are read.
  const unanswered = questions.find((q) => q.verdict === null);
  const question = unanswered ? await questionView(unanswered) : null;

  const categories: Categories = { DONE: [], AMBIGUOUS: [], TO_REVIEW: [] };
  for (const q of questions) {
    if (q.verdict === null) continue;
    const entry: CategoryEntry = {
      questionId: q.id,
      word: q.meaning.word.word,
      meaning: q.meaning.text,
    };
    categories[q.verdict].push(entry);
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">SAT Vocabulary</h2>
          <p className="text-sm text-gray-500 mt-0.5">
            One question per meaning. Get it right and it goes to Done; get it wrong and it goes
            to To Review.
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
        <Link
          href="/study/sat-vocab/flashcards"
          className="flex items-center gap-2 border border-gray-200 text-gray-700 px-3 py-2 max-sm:py-2.5 rounded-lg text-sm font-semibold hover:bg-gray-100 transition-colors"
        >
          <GalleryHorizontalEnd className="w-4 h-4" /> Flashcards
        </Link>
        <Link
          href="/study/sat-vocab/quick"
          className="flex items-center gap-2 border border-gray-200 text-gray-700 px-3 py-2 max-sm:py-2.5 rounded-lg text-sm font-semibold hover:bg-gray-100 transition-colors"
        >
          <Zap className="w-4 h-4" /> Quick test
        </Link>
        <Link
          href="/study/sat-vocab/words"
          className="flex items-center gap-2 border border-gray-200 text-gray-700 px-3 py-2 max-sm:py-2.5 rounded-lg text-sm font-semibold hover:bg-gray-100 transition-colors"
        >
          <ListChecks className="w-4 h-4" /> {wordCount} word{wordCount === 1 ? "" : "s"}
        </Link>
        </div>
      </div>

      <SatVocabQuickStart
        modules={modules.map((m) => ({ id: m.id, title: m.title, stats: m.stats }))}
        running={running ? { ...toRunningView(running), moduleId: running.moduleId } : null}
        serverNow={now.getTime()}
      />

      {wordCount === 0 ? (
        <div className="border border-dashed border-gray-300 rounded-xl p-10 text-center">
          <ListChecks className="w-8 h-8 text-gray-300 mx-auto mb-3" />
          <p className="font-semibold text-gray-700">No words yet</p>
          <p className="text-sm text-gray-500 mt-1">
            Load the built-in SAT list, or paste your own — the questions build themselves from it.
          </p>
          <Link
            href="/study/sat-vocab/words"
            className="inline-flex items-center gap-2 mt-4 bg-gray-900 text-white px-4 py-2 max-sm:py-2.5 rounded-lg text-sm font-semibold hover:bg-gray-700 transition-colors"
          >
            <ListChecks className="w-4 h-4" /> Add the word list
          </Link>
        </div>
      ) : (
        <VocabTest
          key={run?.id ?? "none"}
          question={question}
          answered={answered}
          total={questions.length}
          categories={categories}
          meaningCount={meaningCount}
        />
      )}
    </div>
  );
}
