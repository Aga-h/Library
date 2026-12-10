"use client";

import { useMemo, useState } from "react";
import SearchInput from "@/components/ui/SearchInput";
import { searchWords } from "@/lib/vocab";

export interface ListedWord {
  id: string;
  word: string;
  meanings: { id: string; position: number; text: string }[];
}

/** The word list, with a search over each word and its meanings. The whole list is on the page. */
export default function VocabWordList({ words }: { words: ListedWord[] }) {
  const [query, setQuery] = useState("");
  const shown = useMemo(() => searchWords(words, query), [words, query]);
  const searching = query.trim() !== "";

  return (
    <section className="bg-white border border-gray-200 rounded-xl overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-5 py-3 border-b border-gray-100">
        <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wide">In the list</h3>
        <SearchInput defaultValue="" onSearch={setQuery} placeholder="Word or meaning" />
      </div>
      {searching && (
        <p className="px-5 pt-3 text-xs text-gray-500" aria-live="polite">
          {shown.length === 0
            ? `No word or meaning has “${query.trim()}”.`
            : `${shown.length} of ${words.length} word${words.length === 1 ? "" : "s"}`}
        </p>
      )}
      <ul className="divide-y divide-gray-50">
        {shown.map((word) => (
          <li key={word.id} className="px-5 py-3">
            <p className="font-semibold text-gray-900 text-sm">{word.word}</p>
            <ol className="mt-1 space-y-0.5">
              {word.meanings.map((meaning) => (
                <li key={meaning.id} className="text-xs text-gray-500">
                  {word.meanings.length > 1 && (
                    <span className="text-gray-300 tabular-nums mr-1.5">{meaning.position}.</span>
                  )}
                  {meaning.text}
                </li>
              ))}
            </ol>
          </li>
        ))}
      </ul>
    </section>
  );
}
