export const dynamic = "force-dynamic";

import { isDateKey, todayKey, type DateKey } from "@/lib/dates";
import { routineDay } from "@/lib/skin-care";
import { skinCareTicks } from "@/lib/skin-care-service";
import SkinCareDay from "@/components/self-care/SkinCareDay";

export default async function SkinCarePage({ searchParams }: { searchParams: Promise<{ date?: string }> }) {
  const today = todayKey();
  const { date: raw } = await searchParams;
  const date: DateKey = raw && isDateKey(raw) ? raw : today;
  // Ticks are for today and the days before it, once the routine has started; other days only show it.
  const trackable = routineDay(date) !== null && date <= today;
  const ticks = trackable ? await skinCareTicks(date) : null;

  return <SkinCareDay date={date} today={today} ticks={ticks} waiting={trackable && ticks === null} />;
}
