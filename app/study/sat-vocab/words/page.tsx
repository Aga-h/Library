export const dynamic = "force-dynamic";

import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { db } from "@/lib/db";
import { SAT_VOCAB_WORD_COUNT } from "@/lib/sat-vocab-list";
import VocabImport from "@/components/study/VocabImport";
import VocabWordList from "@/components/study/VocabWordList";

export default async function VocabWordsPage() {
  const words = await db.vocabWord.findMany({
    orderBy: { word: "asc" },
    include: { meanings: { orderBy: { position: "asc" } } },
  });
  const meaningCount = words.reduce((n, w) => n + w.meanings.length, 0);

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <Link
        href="/study/sat-vocab"
        className="inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-800 transition-colors max-sm:py-2.5"
      >
        <ChevronLeft className="w-4 h-4" /> Back to the test
      </Link>

      <div>
        <h2 className="text-2xl font-bold text-gray-900">Word list</h2>
        <p className="text-sm text-gray-500 mt-0.5">
          {words.length} word{words.length === 1 ? "" : "s"}, {meaningCount} meaning
          {meaningCount === 1 ? "" : "s"} — so {meaningCount} question
          {meaningCount === 1 ? "" : "s"} in a full test.
        </p>
      </div>

      <section className="bg-white border border-gray-200 rounded-xl p-5">
        <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wide mb-3">Add words</h3>
        <VocabImport builtinSize={SAT_VOCAB_WORD_COUNT} />
      </section>

      {words.length > 0 && (
        <VocabWordList
          words={words.map((w) => ({
            id: w.id,
            word: w.word,
            meanings: w.meanings.map((m) => ({ id: m.id, position: m.position, text: m.text })),
          }))}
        />
      )}
    </div>
  );
}
