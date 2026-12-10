export const dynamic = "force-dynamic";

import { Suspense, cache } from "react";
import Link from "next/link";
import { Plus, Upload } from "lucide-react";
import { db } from "@/lib/db";
import { containsText } from "@/lib/library-search";
import MangaStats from "@/components/manga/MangaStats";
import MangaCard from "@/components/manga/MangaCard";
import MangaFilters from "@/components/manga/MangaFilters";
import MirrorCoversButton from "@/components/ui/MirrorCoversButton";
import GridSkeleton from "@/components/ui/GridSkeleton";
import { MANGA_STATUS_VALUES } from "@/lib/constants/enums";
import { asEnum } from "@/lib/enum-params";
import { LANGUAGE_VALUES } from "@/lib/constants/languages";

// Every row, stats columns only (all columns pulled unbounded `notes` just for a few counters).
// One query, once per request (`cache`), feeds both the header's count and the stats, so the shell
// streams at once instead of waiting for a count first.
const statsRows = cache(() =>
  db.manga.findMany({ select: { status: true, chaptersRead: true, totalChapters: true, volumesRead: true, language: true, timesReread: true } }),
);

async function Total() {
  return (await statsRows()).length;
}

interface PageProps { searchParams: Promise<{ status?: string; language?: string; q?: string }> }

export default async function MangaPage({ searchParams }: PageProps) {
  const { status, language, q } = await searchParams;

  return (
    <div>
      {/* Phones: the actions drop under the title and wrap — side by side they were 450-700px wide —
          and are 40px tall (min-h-10). Tablets: they wrap beside the title, to the right. From lg,
          one row as before. */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 lg:gap-0 mb-8">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 break-words">Manga</h1>
          <p className="text-sm text-gray-500 mt-1"><Suspense fallback="…"><Total /></Suspense> manga in your library</p>
        </div>
        <div className="flex flex-wrap lg:flex-nowrap items-center sm:justify-end gap-2">
          <MirrorCoversButton apiPath="/api/manga/mirror-covers" />
          <Link href="/library/manga/import" className="flex items-center gap-2 min-h-10 sm:min-h-0 border border-gray-200 text-gray-700 px-3 py-2 rounded-lg text-sm font-semibold hover:bg-gray-50 transition-colors">
            <Upload className="w-4 h-4" /> Import list
          </Link>
          <Link href="/library/manga/new" className="flex items-center gap-2 min-h-10 sm:min-h-0 bg-gray-900 text-white px-4 py-2 rounded-lg text-sm font-semibold hover:bg-gray-700 transition-colors">
            <Plus className="w-4 h-4" /> Add Manga
          </Link>
        </div>
      </div>
      <Suspense><MangaFilters /></Suspense>
      <Suspense fallback={<GridSkeleton />}>
        <MangaContent status={status} language={language} q={q} />
      </Suspense>
    </div>
  );
}

async function MangaContent({ status, language, q }: { status?: string; language?: string; q?: string }) {
  const [stats, filtered] = await Promise.all([
    statsRows(),
    db.manga.findMany({
      where: {
        ...(asEnum(status, MANGA_STATUS_VALUES) ? { status: asEnum(status, MANGA_STATUS_VALUES) } : {}),
        ...(asEnum(language, LANGUAGE_VALUES) ? { language: asEnum(language, LANGUAGE_VALUES) } : {}),
        ...(q ? { OR: [
          { title:  containsText(q) },
          { author: containsText(q) },
        ]} : {}),
      },
      select: {
        id: true, title: true, author: true, status: true, format: true,
        totalVolumes: true, volumesRead: true, totalChapters: true,
        chaptersRead: true, language: true, coverImage: true, rating: true,
        timesReread: true,
      },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  return (
    <>
      <MangaStats manga={stats} />
      {filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <p className="text-gray-400 text-lg font-medium">No manga found</p>
          <p className="text-gray-400 text-sm mt-1">{status || language || q ? "Try adjusting your filters." : "Add your first manga to get started."}</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
          {filtered.map((manga) => <MangaCard key={manga.id} manga={manga} />)}
        </div>
      )}
    </>
  );
}
