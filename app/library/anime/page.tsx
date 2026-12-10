export const dynamic = "force-dynamic";

import { Suspense, cache } from "react";
import Link from "next/link";
import { Plus, Tv2, Layers, Globe } from "lucide-react";
import { db } from "@/lib/db";
import AnimeStats from "@/components/anime/AnimeStats";
import AnimeCard from "@/components/anime/AnimeCard";
import AnimeFilters from "@/components/anime/AnimeFilters";
import EntityCard from "@/components/ui/EntityCard";
import MirrorCoversButton from "@/components/ui/MirrorCoversButton";
import GridSkeleton from "@/components/ui/GridSkeleton";
import { ANIME_STATUS_VALUES } from "@/lib/constants/enums";
import { asEnum } from "@/lib/enum-params";
import { LANGUAGE_VALUES } from "@/lib/constants/languages";

const GRID = "grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4";

const CARD_FIELDS = {
  id: true, title: true, studio: true, status: true,
  episodes: true, episodesWatched: true, episodeDuration: true,
  season: true, seasonNumber: true, year: true, language: true,
  coverImage: true, rating: true, timesRewatched: true,
} as const;

function count(n: number, one: string, many = `${one}s`) {
  return `${n} ${n === 1 ? one : many}`;
}

// Every row, stats columns only (all columns pulled unbounded `notes` just for a few counters).
// One query, once per request (`cache`), feeds both the header's count and the stats, so the shell
// streams at once and the grid's query runs beside this one rather than after it.
const statsRows = cache(() =>
  db.anime.findMany({ select: { status: true, episodes: true, episodesWatched: true, episodeDuration: true, timesRewatched: true } }),
);

async function Total() {
  return count((await statsRows()).length, "season");
}

async function Stats() {
  return <AnimeStats anime={await statsRows()} />;
}

interface PageProps { searchParams: Promise<{ status?: string; language?: string; q?: string }> }

export default async function AnimePage({ searchParams }: PageProps) {
  const { status, language, q } = await searchParams;

  return (
    <div>
      {/* Phones: the actions drop under the title and wrap — side by side they were 450-700px wide —
          and are 40px tall (min-h-10). Tablets: they wrap beside the title, to the right. From lg,
          one row as before. */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 lg:gap-0 mb-8">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 break-words">Anime</h1>
          <p className="text-sm text-gray-500 mt-1"><Suspense fallback="…"><Total /></Suspense> in your library</p>
        </div>
        <div className="flex flex-wrap lg:flex-nowrap items-center sm:justify-end gap-2">
          <MirrorCoversButton apiPath="/api/anime/mirror-covers" />
          <Link href="/library/anime/u/new" className="flex items-center gap-2 min-h-10 sm:min-h-0 border border-gray-200 text-gray-700 px-3 py-2 rounded-lg text-sm font-semibold hover:bg-gray-50 transition-colors">
            <Plus className="w-4 h-4" /> Universe
          </Link>
          <Link href="/library/anime/s/new" className="flex items-center gap-2 min-h-10 sm:min-h-0 border border-gray-200 text-gray-700 px-3 py-2 rounded-lg text-sm font-semibold hover:bg-gray-50 transition-colors">
            <Plus className="w-4 h-4" /> Series
          </Link>
          <Link href="/library/anime/new" className="flex items-center gap-2 min-h-10 sm:min-h-0 bg-gray-900 text-white px-4 py-2 rounded-lg text-sm font-semibold hover:bg-gray-700 transition-colors">
            <Plus className="w-4 h-4" /> Add Anime
          </Link>
        </div>
      </div>
      <Suspense><AnimeFilters /></Suspense>
      <Suspense fallback={<GridSkeleton />}>
        <AnimeContent status={status} language={language} q={q} />
      </Suspense>
    </div>
  );
}

function AnimeContent({ status, language, q }: { status?: string; language?: string; q?: string }) {
  const statusFilter = asEnum(status, ANIME_STATUS_VALUES);
  const languageFilter = asEnum(language, LANGUAGE_VALUES);
  // A filter searches the whole library, hierarchy included — otherwise a title inside a
  // series would be unfindable from here. Unfiltered, the page is the three buckets.
  const filtering = Boolean(statusFilter || languageFilter || q);

  return (
    <>
      <Stats />
      {filtering
        ? <FilteredGrid statusFilter={statusFilter} languageFilter={languageFilter} q={q} />
        : <Buckets />}
    </>
  );
}

async function FilteredGrid({
  statusFilter, languageFilter, q,
}: {
  statusFilter: (typeof ANIME_STATUS_VALUES)[number] | undefined;
  languageFilter: (typeof LANGUAGE_VALUES)[number] | undefined;
  q?: string;
}) {
  const filtered = await db.anime.findMany({
    where: {
      ...(statusFilter ? { status: statusFilter } : {}),
      ...(languageFilter ? { language: languageFilter } : {}),
      ...(q ? { OR: [
        { title:  { contains: q, mode: "insensitive" as const } },
        { studio: { contains: q, mode: "insensitive" as const } },
      ]} : {}),
    },
    select: CARD_FIELDS,
    orderBy: { createdAt: "desc" },
  });

  if (filtered.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center">
        <p className="text-gray-400 text-lg font-medium">No anime found</p>
        <p className="text-gray-400 text-sm mt-1">Try adjusting your filters.</p>
      </div>
    );
  }

  return (
    <div className={GRID}>
      {filtered.map((anime) => <AnimeCard key={anime.id} anime={anime} />)}
    </div>
  );
}

async function Buckets() {
  // Three buckets. A series inside a universe is deliberately absent from this page — you
  // reach it by opening its universe — and likewise a season inside a series.
  const [universes, looseSeries, looseAnime] = await Promise.all([
    db.animeUniverse.findMany({
      orderBy: { name: "asc" },
      include: { series: { select: { id: true, _count: { select: { anime: true } } } } },
    }),
    db.animeSeries.findMany({
      where: { universeId: null },
      orderBy: { name: "asc" },
      include: { _count: { select: { anime: true } } },
    }),
    db.anime.findMany({ where: { seriesId: null }, select: CARD_FIELDS, orderBy: { createdAt: "desc" } }),
  ]);

  if (universes.length === 0 && looseSeries.length === 0 && looseAnime.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center">
        <p className="text-gray-400 text-lg font-medium">Nothing here yet</p>
        <p className="text-gray-400 text-sm mt-1">Add an anime, or group things with a series or universe.</p>
      </div>
    );
  }

  return (
    <div className="space-y-10">
      {universes.length > 0 && (
        <section>
          <h2 className="flex items-center gap-2 text-sm font-semibold text-gray-500 uppercase tracking-wide mb-4">
            <Globe className="w-4 h-4" /> Universes
          </h2>
          <div className={GRID}>
            {universes.map((u) => (
              <EntityCard
                key={u.id}
                href={`/library/anime/u/${u.id}`}
                name={u.name}
                icon={Globe}
                meta={`${count(u.series.length, "series", "series")} · ${count(u.series.reduce((s, x) => s + x._count.anime, 0), "season")}`}
              />
            ))}
          </div>
        </section>
      )}

      {looseSeries.length > 0 && (
        <section>
          <h2 className="flex items-center gap-2 text-sm font-semibold text-gray-500 uppercase tracking-wide mb-4">
            <Layers className="w-4 h-4" /> Series
          </h2>
          <div className={GRID}>
            {looseSeries.map((s) => (
              <EntityCard
                key={s.id}
                href={`/library/anime/s/${s.id}`}
                name={s.name}
                icon={Layers}
                meta={count(s._count.anime, "season")}
              />
            ))}
          </div>
        </section>
      )}

      {looseAnime.length > 0 && (
        <section>
          <h2 className="flex items-center gap-2 text-sm font-semibold text-gray-500 uppercase tracking-wide mb-4">
            <Tv2 className="w-4 h-4" /> Standalone
          </h2>
          <div className={GRID}>
            {looseAnime.map((anime) => <AnimeCard key={anime.id} anime={anime} />)}
          </div>
        </section>
      )}
    </div>
  );
}
