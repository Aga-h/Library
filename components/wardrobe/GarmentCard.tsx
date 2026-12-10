import Link from "next/link";
import Image from "next/image";
import { optimizable } from "@/lib/image-hosts";
import { Shirt, AlertCircle, CheckCircle, Clock } from "lucide-react";
import { washUrgency } from "@/lib/wash-calculator";

interface Garment {
  id: string; name: string; type: string; brand: string | null;
  color: string | null; colorGroup: string; wornCount: number;
  lastWashed: Date | null; createdAt: Date; image: string | null; materials: string; washMethod: string;
}

const TYPE_LABELS: Record<string, string> = {
  TOPS: "Top", BOTTOMS: "Bottoms", OUTERWEAR: "Outerwear",
  UNDERWEAR: "Underwear", SOCKS: "Socks", ACTIVEWEAR: "Activewear",
  FORMALWEAR: "Formalwear", ACCESSORIES: "Accessories", OTHER: "Other",
};

function urgencyOf(garment: Garment): { color: string; icon: React.ReactNode; label: string } {
  const count = garment.wornCount;
  const { urgency } = washUrgency(garment);
  const verb = garment.washMethod === "DRY_CLEAN" ? "Clean" : "Wash";
  if (garment.washMethod === "DO_NOT_WASH") return { color: "bg-gray-50 border-gray-200", icon: <Shirt className="w-3.5 h-3.5 text-gray-400" />, label: "Not washable" };
  if (urgency === "fresh") return { color: "bg-green-50 border-green-200", icon: <CheckCircle className="w-3.5 h-3.5 text-green-500" />, label: "Clean" };
  if (urgency === "wash_now") return { color: "bg-red-50 border-red-200", icon: <AlertCircle className="w-3.5 h-3.5 text-red-500" />, label: `${verb} now` };
  if (urgency === "wash_soon") return { color: "bg-amber-50 border-amber-200", icon: <Clock className="w-3.5 h-3.5 text-amber-500" />, label: `${verb} soon` };
  return { color: "bg-gray-50 border-gray-200", icon: <Shirt className="w-3.5 h-3.5 text-gray-400" />, label: `${count} wear${count > 1 ? "s" : ""}` };
}

export default function GarmentCard({ garment }: { garment: Garment }) {
  const urgency = urgencyOf(garment);

  return (
    <Link href={`/self-care/wardrobe/${garment.id}`}
      className={`group flex flex-col bg-white border rounded-xl overflow-hidden hover:shadow-md transition-all ${urgency.color}`}>
      <div className="relative bg-gray-100 h-40 flex items-center justify-center overflow-hidden">
        {garment.image ? (
          <Image fill src={garment.image} unoptimized={!optimizable(garment.image)} alt={garment.name} className="object-cover group-hover:scale-105 transition-transform duration-300" sizes="(max-width:640px) 50vw,(max-width:1024px) 33vw,25vw" />
        ) : (
          <Shirt className="w-12 h-12 text-gray-300" />
        )}
      </div>
      <div className="p-4 flex flex-col gap-1 flex-1">
        <h3 className="font-semibold text-gray-900 line-clamp-2 sm:line-clamp-1 break-words text-sm">{garment.name}</h3>
        <p className="text-xs text-gray-400">{TYPE_LABELS[garment.type] ?? garment.type}{garment.brand ? ` · ${garment.brand}` : ""}</p>
        <div className="flex items-center gap-1 mt-auto pt-2 text-xs font-medium text-gray-600">
          {urgency.icon}
          <span>{urgency.label}</span>
        </div>
      </div>
    </Link>
  );
}
