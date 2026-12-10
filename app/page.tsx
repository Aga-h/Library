export const dynamic = "force-dynamic";

import { Suspense } from "react";
import Link from "next/link";
import { BookMarked, HeartPulse, Wallet, GraduationCap, ShoppingBag, ArrowRight, Download } from "lucide-react";
import ThemePicker from "@/components/ui/ThemePicker";
import MediaExchange from "@/components/exchange/MediaExchange";
import { exchangeState } from "@/lib/media-share-service";
import DayAgenda from "@/components/agenda/DayAgenda";
import DatabaseStatus from "@/components/database/DatabaseStatus";
import RestoreBackup from "@/components/backup/RestoreBackup";
import { agenda } from "@/lib/agenda-service";
import { clockKey, isDateKey, todayKey, type DateKey } from "@/lib/dates";

const SECTIONS = [
  {
    href: "/library",
    label: "Library",
    description: "Books, anime, manga, games, movies & more",
    icon: BookMarked,
    color: "from-blue-50 to-indigo-50 border-blue-200",
    iconColor: "text-blue-600",
    available: true,
  },
  {
    href: "/self-care",
    label: "Self Care",
    description: "Today's meal plan, the skin care routine, and the wardrobe's washing calculator",
    icon: HeartPulse,
    color: "from-emerald-50 to-teal-50 border-emerald-200",
    iconColor: "text-emerald-600",
    available: true,
  },
  {
    href: "/finances",
    label: "Finances",
    description: "Track monthly budget, expenses, and carryover",
    icon: Wallet,
    color: "from-emerald-50 to-green-50 border-emerald-200",
    iconColor: "text-emerald-600",
    available: true,
  },
  {
    href: "/study",
    label: "Study",
    description: "Study sessions and the stats they level, APs, SAT vocabulary",
    icon: GraduationCap,
    color: "from-sky-50 to-cyan-50 border-sky-200",
    iconColor: "text-sky-600",
    available: true,
  },
  {
    href: "/shopping",
    label: "Shopping",
    description: "Shops you've tried, by category — what was good and what wasn't",
    icon: ShoppingBag,
    color: "from-pink-50 to-rose-50 border-pink-200",
    iconColor: "text-pink-600",
    available: true,
  },
  {
    href: "#",
    label: "Coming Soon",
    description: "More sections are on the way",
    icon: ArrowRight,
    color: "from-gray-50 to-gray-100 border-gray-200",
    iconColor: "text-gray-300",
    available: false,
  },
];

export default async function PortalPage({ searchParams }: { searchParams: Promise<{ day?: string }> }) {
  const today = todayKey();
  const { day: raw } = await searchParams;
  const day: DateKey = raw && isDateKey(raw) ? raw : today;
  const [exchange, dayAgenda] = await Promise.all([exchangeState(), agenda(day, today)]);

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      <header className="theme-header px-4 sm:px-8 py-6 border-b border-gray-200 bg-white">
        <h1 className="text-xl font-bold text-gray-900">My Portal</h1>
        <p className="text-sm text-gray-500 mt-0.5">Your personal hub</p>
      </header>

      {/* One column, the day's to-dos after Exchange; from xl the day stands in the right-hand column.
          The last row is flexible so a long day there never pushes the left-hand rows apart. */}
      <main className="flex-1 p-4 sm:p-8 grid grid-cols-1 content-start gap-8 xl:grid-cols-[minmax(0,56rem)_minmax(18rem,26rem)] xl:grid-rows-[auto_auto_auto_auto_1fr]">
        {/* First, so what a friend sent and its timer are the reminder every visit opens on. */}
        <section className="max-w-4xl min-w-0">
          <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wide mb-2">Exchange</h2>
          <MediaExchange state={exchange} now={new Date().toISOString()} />
        </section>

        <div className="max-w-4xl min-w-0 xl:col-start-2 xl:row-start-1 xl:row-span-5">
          <DayAgenda key={day} agenda={dayAgenda} clock={clockKey()} />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 max-w-4xl min-w-0 content-start xl:col-start-1">
          {SECTIONS.map((section) => {
            const Icon = section.icon;
            return section.available ? (
              <Link key={section.href} href={section.href}
                className={`theme-tile group bg-gradient-to-br ${section.color} border rounded-xl p-6 hover:shadow-md transition-all`}>
                <div className="flex items-center justify-between mb-4">
                  <Icon className={`w-6 h-6 ${section.iconColor}`} />
                  <ArrowRight className="w-4 h-4 text-gray-400 group-hover:translate-x-0.5 transition-transform" />
                </div>
                <p className="font-semibold text-gray-900 mb-1">{section.label}</p>
                <p className="text-sm text-gray-500">{section.description}</p>
              </Link>
            ) : (
              <div key={section.label}
                className={`theme-tile bg-gradient-to-br ${section.color} border rounded-xl p-6 opacity-60`}>
                <div className="flex items-center justify-between mb-4">
                  <Icon className={`w-6 h-6 ${section.iconColor}`} />
                </div>
                <p className="font-semibold text-gray-400 mb-1">{section.label}</p>
                <p className="text-sm text-gray-400">{section.description}</p>
              </div>
            );
          })}
        </div>

        <section className="max-w-4xl min-w-0 mt-4 xl:col-start-1">
          <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wide mb-2">Look</h2>
          <ThemePicker />
        </section>

        <section className="max-w-4xl min-w-0 xl:col-start-1">
          <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wide mb-2">Backup</h2>
          {/* A plain link: the route answers with a file, so the browser saves it (on an iPad, to Files). */}
          <a href="/api/export" download
            className="inline-flex items-center gap-2 max-sm:min-h-10 border border-gray-200 text-gray-700 px-3 py-2 rounded-lg text-sm font-semibold hover:bg-gray-50 transition-colors">
            <Download className="w-4 h-4" /> Download my data
          </a>
          <p className="text-sm text-gray-500 mt-2">Everything on the site as one file, to keep somewhere safe.</p>
          <RestoreBackup />
        </section>

        {/* Streamed in after the rest: it reads the database's catalog, and the page needn't wait. */}
        <Suspense>
          <DatabaseStatus />
        </Suspense>
      </main>
    </div>
  );
}
