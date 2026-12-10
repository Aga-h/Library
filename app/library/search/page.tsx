export const dynamic = "force-dynamic";

import { Suspense, type ReactNode } from "react";
import Link from "next/link";
import {
  ArrowRight, BookMarked, BookOpen, Film, Gamepad2, Layers, Newspaper, Tv2, type LucideIcon,
} from "lucide-react";
import { db } from "@/lib/db";
import { cleanQuery, containsText, rankByTitle, SHOWN } from "@/lib/library-search";
import LibrarySearchBox from "@/components/library-search/LibrarySearchBox";
import GridSkeleton from "@/components/ui/GridSkeleton";
import EntityCard from "@/components/ui/EntityCard";
import BookCard from "@/components/books/BookCard";
import AnimeCard from "@/components/anime/AnimeCard";
import MovieCard from "@/components/movies/MovieCard";
import TvCard from "@/components/tv/TvCard";
import GameCard from "@/components/games/GameCard";
import MangaCard from "@/components/manga/MangaCard";
import ArticleCard from "@/components/articles/ArticleCard";

const GRID = "grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4";

interface PageProps {
  searchParams: Promise<{ q?: string | string[] }>;
}

export default async function SearchPage({ searchParams }: PageProps) {
  const q = cleanQuery((await searchParams).q);

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Search</h1>
        <p className="text-sm text-gray-500 mt-1">
          Your whole library at once, by title, author, studio, director, developer or publication
        </p>
      </div>
      <div className="mb-8">
        <LibrarySearchBox q={q} />
      </div>
      {q && (
        <Suspense key={q} fallback={<GridSkeleton />}>
          <Results q={q} />
        </Suspense>
      )}
    </div>
  );
}

interface Group {
  label: string;
  icon: LucideIcon;
  count: number;
  cards: ReactNode[];
  /** The type's own list, searching the same thing, when it has more than SHOWN. TV and comics
   *  have no search on their lists, and are few: they show every match instead. */
  seeAll: string | null;
}

async function Results({ q }: { q: string }) {
  // Each type matched on the same columns its list page searches, so "see all" agrees with the
  // count here; all eight in one round trip.
  const [books, anime, movies, shows, games, manga, articles, comics] = await Promise.all([
    db.book.findMany({
      where: { OR: [{ title: containsText(q) }, { author: containsText(q) }] },
      select: {
        id: true, title: true, author: true, status: true, owned: true, ownedKindle: true,
        language: true, pages: true, pagesRead: true, coverImage: true, rating: true,
        timesReread: true, publisher: true,
      },
      orderBy: { createdAt: "desc" },
    }),
    db.anime.findMany({
      where: { OR: [{ title: containsText(q) }, { studio: containsText(q) }] },
      select: {
        id: true, title: true, studio: true, status: true,
        episodes: true, episodesWatched: true, episodeDuration: true,
        season: true, seasonNumber: true, year: true, language: true,
        coverImage: true, rating: true, timesRewatched: true,
      },
      orderBy: { createdAt: "desc" },
    }),
    db.movie.findMany({
      where: { OR: [{ title: containsText(q) }, { director: containsText(q) }, { studio: containsText(q) }] },
      select: {
        id: true, title: true, director: true, status: true,
        runtime: true, year: true, coverImage: true, rating: true, timesRewatched: true,
      },
      orderBy: { createdAt: "desc" },
    }),
    db.tvShow.findMany({
      where: { OR: [{ title: containsText(q) }, { creator: containsText(q) }] },
      select: {
        id: true, title: true, creator: true, status: true, seasonNumber: true,
        totalEpisodes: true, episodesWatched: true, episodeRuntime: true,
        coverImage: true, rating: true, timesRewatched: true,
      },
      orderBy: { createdAt: "desc" },
    }),
    db.game.findMany({
      where: { OR: [{ title: containsText(q) }, { developer: containsText(q) }] },
      select: {
        id: true, title: true, developer: true, status: true, platform: true,
        emulated: true, hoursPlayed: true, achievementsUnlocked: true,
        achievementsTotal: true, coverImage: true, rating: true,
      },
      orderBy: { createdAt: "desc" },
    }),
    db.manga.findMany({
      where: { OR: [{ title: containsText(q) }, { author: containsText(q) }] },
      select: {
        id: true, title: true, author: true, status: true, format: true,
        totalVolumes: true, volumesRead: true, totalChapters: true,
        chaptersRead: true, language: true, coverImage: true, rating: true,
        timesReread: true,
      },
      orderBy: { createdAt: "desc" },
    }),
    db.article.findMany({
      where: { OR: [{ title: containsText(q) }, { author: containsText(q) }, { publication: containsText(q) }] },
      select: {
        id: true, title: true, author: true, publication: true, url: true,
        status: true, wordCount: true, language: true,
        coverImage: true, rating: true, timesReread: true,
      },
      orderBy: { createdAt: "desc" },
    }),
    db.comicTitle.findMany({
      where: { name: containsText(q) },
      select: {
        id: true, name: true,
        universe: { select: { id: true, name: true, publisher: { select: { id: true, name: true } } } },
      },
      orderBy: { name: "asc" },
    }),
  ]);

  const list = (path: string) => `${path}?q=${encodeURIComponent(q)}`;
  const top = <T,>(rows: T[], title: (row: T) => string) => rankByTitle(rows, q, title).slice(0, SHOWN);

  const groups: Group[] = [
    {
      label: "Books", icon: BookOpen, count: books.length, seeAll: list("/library/books"),
      cards: top(books, (b) => b.title).map((b) => <BookCard key={b.id} book={b} />),
    },
    {
      label: "Anime", icon: Layers, count: anime.length, seeAll: list("/library/anime"),
      cards: top(anime, (a) => a.title).map((a) => <AnimeCard key={a.id} anime={a} />),
    },
    {
      label: "Movies", icon: Film, count: movies.length, seeAll: list("/library/movies"),
      cards: top(movies, (m) => m.title).map((m) => <MovieCard key={m.id} movie={m} />),
    },
    {
      label: "TV Shows", icon: Tv2, count: shows.length, seeAll: null,
      cards: rankByTitle(shows, q, (s) => s.title).map((s) => <TvCard key={s.id} show={s} />),
    },
    {
      label: "Games", icon: Gamepad2, count: games.length, seeAll: list("/library/games"),
      cards: top(games, (g) => g.title).map((g) => <GameCard key={g.id} game={g} />),
    },
    {
      label: "Manga", icon: BookMarked, count: manga.length, seeAll: list("/library/manga"),
      cards: top(manga, (m) => m.title).map((m) => <MangaCard key={m.id} manga={m} />),
    },
    {
      label: "Comics", icon: BookMarked, count: comics.length, seeAll: null,
      cards: rankByTitle(comics, q, (c) => c.name).map((c) => (
        <EntityCard
          key={c.id}
          href={`/library/comics/${c.universe.publisher.id}/${c.universe.id}/${c.id}`}
          name={c.name}
          subtitle={`${c.universe.publisher.name} · ${c.universe.name}`}
          icon={BookMarked}
        />
      )),
    },
    {
      label: "Articles", icon: Newspaper, count: articles.length, seeAll: list("/library/articles"),
      cards: top(articles, (a) => a.title).map((a) => <ArticleCard key={a.id} article={a} />),
    },
  ];

  const total = groups.reduce((n, g) => n + g.count, 0);
  if (total === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center">
        <p className="text-gray-400 text-lg font-medium">Nothing matches “{q}”</p>
        <p className="text-gray-400 text-sm mt-1">Try part of a title or a name.</p>
      </div>
    );
  }

  return (
    <div className="space-y-10">
      <p className="text-sm text-gray-500">
        {total} {total === 1 ? "match" : "matches"} for “{q}”
      </p>
      {groups.filter((g) => g.count > 0).map(({ label, icon: Icon, count, cards, seeAll }) => (
        <section key={label}>
          <h2 className="flex items-center gap-2 text-sm font-semibold text-gray-500 uppercase tracking-wide mb-4">
            <Icon className="w-4 h-4" /> {label} · {count}
          </h2>
          <div className={GRID}>{cards}</div>
          {seeAll && count > SHOWN && (
            <Link
              href={seeAll}
              className="mt-4 inline-flex items-center gap-2 max-sm:min-h-10 border border-gray-200 text-gray-700 px-3 py-2 rounded-lg text-sm font-semibold hover:bg-gray-50 transition-colors"
            >
              All {count} in {label} <ArrowRight className="w-4 h-4" />
            </Link>
          )}
        </section>
      ))}
    </div>
  );
}
