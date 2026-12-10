export const dynamic = "force-dynamic";

import { Suspense, cache } from "react";
import Link from "next/link";
import { Plus } from "lucide-react";
import { db } from "@/lib/db";
import { containsText } from "@/lib/library-search";
import GameStats from "@/components/games/GameStats";
import GameCard from "@/components/games/GameCard";
import GameFilters from "@/components/games/GameFilters";
import SteamSyncButton from "@/components/games/SteamSyncButton";
import MirrorCoversButton from "@/components/ui/MirrorCoversButton";
import GridSkeleton from "@/components/ui/GridSkeleton";
import { GAME_STATUS_VALUES, GAME_PLATFORM_VALUES } from "@/lib/constants/enums";
import { asEnum } from "@/lib/enum-params";

// Every row, stats columns only (all columns pulled unbounded `notes` just for a few counters).
// One query, once per request (`cache`), feeds both the header's count and the stats, so the shell
// streams at once instead of waiting for a count first.
const statsRows = cache(() =>
  db.game.findMany({ select: { status: true, hoursPlayed: true, achievementsUnlocked: true, achievementsTotal: true } }),
);

async function Total() {
  return (await statsRows()).length;
}

interface PageProps { searchParams: Promise<{ status?: string; platform?: string; q?: string }> }

export default async function GamesPage({ searchParams }: PageProps) {
  const { status, platform, q } = await searchParams;

  return (
    // Phones: a column, so the stats can go after the results (see the stats component).
    <div className="max-sm:flex max-sm:flex-col">
      {/* Phones: the actions drop under the title and wrap — side by side they were 450-700px wide.
          From sm they sit beside it, and drop under it only where the two would not fit. On phones
          the buttons are 40px tall (min-h-10), easier to hit than the desktop's 32-36px. */}
      <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center sm:justify-between gap-4 mb-8">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold text-gray-900 break-words">Games</h1>
          <p className="text-sm text-gray-500 mt-1"><Suspense fallback="…"><Total /></Suspense> games in your library</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <MirrorCoversButton apiPath="/api/games/mirror-covers" />
          <SteamSyncButton />
          <Link href="/library/games/new" className="flex items-center gap-2 max-sm:min-h-10 bg-gray-900 text-white px-4 py-2 rounded-lg text-sm font-semibold hover:bg-gray-700 transition-colors">
            <Plus className="w-4 h-4" /> Add Game
          </Link>
        </div>
      </div>
      <Suspense><GameFilters /></Suspense>
      <Suspense fallback={<GridSkeleton />}>
        <GameContent status={status} platform={platform} q={q} />
      </Suspense>
    </div>
  );
}

async function GameContent({ status, platform, q }: { status?: string; platform?: string; q?: string }) {
  const [stats, filtered] = await Promise.all([
    statsRows(),
    db.game.findMany({
      where: {
        ...(asEnum(status, GAME_STATUS_VALUES) ? { status: asEnum(status, GAME_STATUS_VALUES) } : {}),
        ...(asEnum(platform, GAME_PLATFORM_VALUES) ? { platform: asEnum(platform, GAME_PLATFORM_VALUES) } : {}),
        ...(q ? { OR: [
          { title:     containsText(q) },
          { developer: containsText(q) },
        ]} : {}),
      },
      select: {
        id: true, title: true, developer: true, status: true, platform: true,
        emulated: true, hoursPlayed: true, achievementsUnlocked: true,
        achievementsTotal: true, coverImage: true, rating: true,
      },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  return (
    <>
      <GameStats games={stats} />
      {filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <p className="text-gray-400 text-lg font-medium">No games found</p>
          <p className="text-gray-400 text-sm mt-1">{status || platform || q ? "Try adjusting your filters." : "Add your first game to get started."}</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
          {filtered.map((game) => <GameCard key={game.id} game={game} />)}
        </div>
      )}
    </>
  );
}
