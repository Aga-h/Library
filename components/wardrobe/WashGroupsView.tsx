import Link from "next/link";
import { planWashLoads, washUrgency } from "@/lib/wash-calculator";

export const COLOR_LABELS: Record<string, string> = {
  WHITE: "White", LIGHT: "Light colours", DARK: "Dark colours", VIVID: "Vivid colours", MIXED: "Mixed / unsorted",
  DARK_VIVID: "Dark & bright colours",
};

/** Darks and brights share a load; say which of them this one holds. */
export function colorOf(items: Pick<Garment, "colorGroup">[]): string {
  const groups = new Set(items.map((g) => g.colorGroup));
  if (groups.has("DARK") && groups.has("VIVID")) return "DARK_VIVID";
  return [...groups][0];
}
export const METHOD_LABELS: Record<string, string> = {
  MACHINE: "Machine wash", HAND: "Hand wash", DRY_CLEAN: "Dry clean",
};

// The garments' real colours, so fixed values rather than the theme's grays: on a dark look
// "gray-700" is a light gray, which would show dark clothes as light.
export const COLOR_SWATCH: Record<string, string> = {
  WHITE: "bg-[#ffffff] border-2 border-[#d1d5db]",
  LIGHT: "bg-[#e5e7eb]",
  DARK: "bg-[#374151]",
  VIVID: "bg-gradient-to-br from-[#f472b6] via-[#facc15] to-[#60a5fa]",
  MIXED: "bg-gradient-to-r from-[#374151] via-[#d1d5db] to-[#ffffff]",
  DARK_VIVID: "bg-gradient-to-br from-[#374151] via-[#374151] to-[#f472b6]",
};

const TYPE_LABELS: Record<string, string> = {
  TOPS: "Top", BOTTOMS: "Bottoms", OUTERWEAR: "Outerwear",
  UNDERWEAR: "Underwear", SOCKS: "Socks", ACTIVEWEAR: "Activewear",
  FORMALWEAR: "Formalwear", ACCESSORIES: "Accessories", OTHER: "Other",
};

interface Garment {
  id: string; name: string; type: string; brand: string | null;
  colorGroup: string; materials: string; washMethod: string; maxTemp: string;
  washCycle: string; spinLevel: string; dryMethod: string; wornCount: number;
  lastWashed?: Date | null; createdAt?: Date;
}

function urgencyBadge(g: Garment) {
  const { urgency } = washUrgency(g);
  if (urgency === "fresh") return { label: "Clean", cls: "bg-green-50 text-green-700 border-green-200" };
  if (urgency === "wash_now") return { label: g.washMethod === "DRY_CLEAN" ? "Clean now" : "Wash now", cls: "bg-red-50 text-red-700 border-red-200" };
  const wears = `${g.wornCount} wear${g.wornCount > 1 ? "s" : ""}`;
  if (urgency === "wash_soon") return { label: wears, cls: "bg-amber-50 text-amber-700 border-amber-200" };
  return { label: wears, cls: "bg-gray-50 text-gray-500 border-gray-200" };
}

/** One of a group's wash settings, kept on a line with the "·" before it when the line wraps. */
function Setting({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center gap-2 sm:gap-3 whitespace-nowrap">
      <span className="text-gray-300">·</span>
      <span className="text-sm text-gray-600">{children}</span>
    </span>
  );
}

export default function WashGroupsView({ garments }: { garments: Garment[] }) {
  const loads = planWashLoads(garments);

  if (loads.length === 0) {
    return (
      <p className="text-sm text-gray-400 py-12 text-center">
        No washable garments yet — add some items first.
      </p>
    );
  }

  return (
    <div className="space-y-4">
      {loads.map((load) => (
        <div key={load.key} className="bg-white border border-gray-200 rounded-xl overflow-hidden">
          {/* Load header: settings safe for every garment in it */}
          <div className="px-4 sm:px-5 py-4 bg-gray-50 border-b border-gray-100 space-y-2">
            <div className="flex items-center justify-between gap-4 max-sm:flex-col max-sm:items-start max-sm:gap-3">
              <div className="flex items-center gap-x-2 gap-y-1 sm:gap-3 flex-wrap">
                {load.colorGroup && <span className={`w-4 h-4 rounded-full flex-shrink-0 inline-block ${COLOR_SWATCH[colorOf(load.items)]}`} />}
                <span className="font-semibold text-gray-800 text-sm">{load.colorGroup ? COLOR_LABELS[colorOf(load.items)] : "Dry cleaning"}</span>
                {load.method !== "DRY_CLEAN" && <Setting>{METHOD_LABELS[load.method]}</Setting>}
                {load.method === "MACHINE" && <Setting>{load.cycle}</Setting>}
                {load.temperature !== null && <Setting>{load.temperature}°C</Setting>}
                {load.method === "MACHINE" && <Setting>{load.spinRPM ? `${load.spinRPM} rpm` : "No spin"}</Setting>}
              </div>
              <div className="flex-shrink-0">
                {load.dueCount > 0 ? (
                  <span className="text-xs font-semibold bg-red-50 text-red-700 border border-red-200 px-2.5 py-1 rounded-full">
                    {load.dueCount} of {load.items.length} due
                  </span>
                ) : (
                  <span className="text-xs font-semibold bg-green-50 text-green-700 border border-green-200 px-2.5 py-1 rounded-full">
                    Nothing due
                  </span>
                )}
              </div>
            </div>
            {load.fill && <p className="text-xs text-gray-500">{load.fill}</p>}
            {load.airDry.length > 0 && (
              <p className="text-xs text-gray-500 break-words">
                {load.airDry.length === load.items.length
                  ? "Air dry all of these — none go in the dryer"
                  : `Air dry, not the dryer: ${load.airDry.map((g) => g.name).join(", ")}`}
              </p>
            )}
          </div>

          {/* Item list */}
          <ul className="divide-y divide-gray-50">
            {load.items.map((item) => {
              const badge = urgencyBadge(item);
              return (
                <li key={item.id}>
                  <Link
                    href={`/self-care/wardrobe/${item.id}`}
                    className="flex items-center justify-between gap-3 px-4 sm:px-5 py-3 hover:bg-gray-50 transition-colors"
                  >
                    <div className="min-w-0 break-words">
                      <span className="text-sm font-medium text-gray-800">{item.name}</span>
                      {/* A wrapping row breaks before a "·", never after it: <wbr> inside the
                          span (so the margin stays at the end of the line above), &nbsp; after. */}
                      {item.brand && <span className="text-xs text-gray-400 ml-1.5"><wbr />·&nbsp;{item.brand}</span>}
                      <span className="text-xs text-gray-400 ml-1.5">
                        <wbr />·&nbsp;{TYPE_LABELS[item.type] ?? item.type}
                      </span>
                    </div>
                    <span className={`flex-shrink-0 whitespace-nowrap text-xs font-semibold border px-2 py-0.5 rounded-full ${badge.cls}`}>
                      {badge.label}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </div>
  );
}
