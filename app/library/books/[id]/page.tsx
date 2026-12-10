export const dynamic = "force-dynamic";

import { notFound } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import {
  BookOpen,
  Clock,
  Globe,
  Building2,
  Pencil,
  } from "lucide-react";
import { db } from "@/lib/db";
import { optimizable } from "@/lib/image-hosts";
import { calculateReadingTime, formatReadingTime } from "@/lib/reading-time";
import { LANGUAGE_CONFIG, type LanguageKey } from "@/lib/constants/languages";
import Breadcrumb from "@/components/ui/Breadcrumb";
import DeleteBookButton from "@/components/books/DeleteBookButton";
import OpenLibraryPanel from "@/components/books/OpenLibraryPanel";
import { bookSeriesOptions } from "@/lib/hierarchy-options";

interface PageProps {
  params: Promise<{ id: string }>;
}

const STATUS_STYLES: Record<string, { label: string; className: string }> = {
  READ:          { label: "Read",         className: "bg-green-100 text-green-700" },
  READING:       { label: "Reading",      className: "bg-blue-100 text-blue-700" },
  WANT_TO_READ:  { label: "Plan to Read", className: "bg-amber-100 text-amber-700" },
  DNF:           { label: "Dropped",      className: "bg-red-100 text-red-700" },
};

export default async function BookDetailPage({ params }: PageProps) {
  const { id } = await params;
  const [book, seriesOpts] = await Promise.all([
    db.book.findUnique({
      where: { id },
      include: { series: { include: { universe: true } } },
    }),
    bookSeriesOptions(),
  ]);
  if (!book) notFound();

  const status = STATUS_STYLES[book.status] ?? STATUS_STYLES.WANT_TO_READ;
  const baseTime = calculateReadingTime(book.pages, book.language as LanguageKey);
  const totalMinutes = baseTime.minutes * (book.timesReread + 1);
  const langLabel = LANGUAGE_CONFIG[book.language as LanguageKey]?.label ?? book.language;

  return (
    <div className="max-w-2xl mx-auto">
      <Breadcrumb
        rootHref="/library/books"
        rootLabel="Books"
        crumbs={[
          ...(book.series?.universe
            ? [{ label: book.series.universe.name, href: `/library/books/u/${book.series.universe.id}` }]
            : []),
          ...(book.series ? [{ label: book.series.name, href: `/library/books/s/${book.series.id}` }] : []),
          { label: book.title },
        ]}
      />

      <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
        {/* Cover + header */}
        {/* Phones: the title spans the card, with the cover beside the author, actions and badges
            below it. Squeezed into the column beside the cover, acid's giant type broke nearly
            every word. The wrappers in between turn into `contents` so their children become
            cells of this grid; the last row (1fr) takes up whatever height the cover has left over
            so the rows beside it stay tight. From sm it is the old flex row, cover beside it all. */}
        <div className="grid grid-cols-[4.5rem_minmax(0,1fr)] grid-rows-[repeat(4,auto)_1fr] gap-x-4 p-5 sm:flex sm:gap-6 sm:p-8 sm:pb-6">
          <div className="row-[2/-1] self-start flex-shrink-0 w-[4.5rem] h-[6.25rem] sm:w-28 sm:h-40 relative rounded-lg bg-gray-100 overflow-hidden flex items-center justify-center">
            {book.coverImage ? (
              <Image fill src={book.coverImage} alt={book.title} className="object-cover" sizes="(max-width:640px) 72px, 112px" loading="eager"
                unoptimized={!optimizable(book.coverImage)} />
            ) : (
              <BookOpen className="w-10 h-10 text-gray-300" />
            )}
          </div>

          {/* From sm, Edit/Delete sit beside the title, and drop under it only when the title's
              longest word wouldn't fit beside them (acid's giant type) — the heading is capped at
              this column's width (cqw), so such a word wraps instead of pushing the buttons off
              the card. */}
          <div className="max-sm:contents flex-1 min-w-0 @container">
            <div className="max-sm:contents flex flex-col sm:flex-row sm:flex-wrap sm:items-start sm:justify-between gap-3 sm:gap-4">
              <div className="max-sm:contents sm:grow sm:basis-56">
                <h1 className="col-span-2 mb-3 sm:mb-0 min-w-0 text-xl font-bold text-gray-900 leading-snug break-words max-w-[100cqw] sm:w-fit">
                  {book.title}
                </h1>
                <p className="col-start-2 min-w-0 break-words text-gray-500 mt-1">{book.author}</p>
              </div>
              <div className="col-start-2 self-start mt-3 sm:mt-0 flex flex-wrap gap-2 flex-shrink-0">
                <Link
                  href={`/library/books/${book.id}/edit`}
                  className="flex items-center gap-1.5 border border-gray-200 text-gray-600 px-3 py-2.5 sm:py-1.5 rounded-lg text-xs font-semibold hover:bg-gray-50 transition-colors"
                >
                  <Pencil className="w-3.5 h-3.5" /> Edit
                </Link>
                <DeleteBookButton bookId={book.id} />
              </div>
            </div>

            <div className="col-start-2 self-start flex flex-wrap gap-2 mt-3">
              <span className={`text-xs font-semibold px-2.5 py-1 rounded-full ${status.className}`}>
                {status.label}
              </span>
              {book.owned && (
                <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-purple-100 text-purple-700">
                  Physical copy
                </span>
              )}
              {book.ownedKindle && (
                <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-gray-900 text-white">
                  Kindle
                </span>
              )}
              {book.rating !== null && (
                <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-amber-50 text-amber-600">
                  ★ {book.rating}/10
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Details grid */}
        <div className="border-t border-gray-100 grid grid-cols-2 sm:grid-cols-4 divide-x divide-y divide-gray-100">
          <DetailCell icon={<BookOpen className="w-4 h-4" />} label="Pages" value={book.pages.toLocaleString()} />
          <DetailCell icon={<Globe className="w-4 h-4" />} label="Language" value={langLabel} />
          <DetailCell icon={<Clock className="w-4 h-4" />} label="Est. Time" value={formatReadingTime(totalMinutes)} sub={`${Math.round(totalMinutes / 60 * 10) / 10}h`} />
          <DetailCell icon={<Building2 className="w-4 h-4" />} label="Publisher" value={book.publisher ?? "—"} />
        </div>

        <div className="px-4 sm:px-8 py-4 border-t border-gray-100">
          <OpenLibraryPanel
            bookId={book.id}
            title={book.title}
            googleBooksId={book.googleBooksId}
            language={book.language as LanguageKey}
            seriesOptions={seriesOpts}
          />
        </div>

        {/* Notes */}
        {book.notes && (
          <div className="px-5 pb-5 sm:px-8 sm:pb-8 pt-6 border-t border-gray-100">
            <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wide mb-3">
              Notes
            </h2>
            <p className="text-sm text-gray-700 whitespace-pre-wrap break-words">{book.notes}</p>
          </div>
        )}
      </div>
    </div>
  );
}

function DetailCell({
  icon,
  label,
  value,
  sub,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  sub?: string;
}) {
  return (
    <div className="min-w-0 flex flex-col items-center justify-center gap-1 p-3 sm:p-4 text-center">
      <div className="text-gray-400">{icon}</div>
      <p className="text-xs text-gray-400 font-medium">{label}</p>
      <p className="text-sm font-bold text-gray-800 max-w-full break-words">{value}</p>
      {sub && <p className="text-xs text-gray-400">{sub}</p>}
    </div>
  );
}
