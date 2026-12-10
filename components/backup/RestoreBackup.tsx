"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Upload } from "lucide-react";
import { APP_TIME_ZONE } from "@/lib/dates";
import type { RestoreReport } from "@/lib/restore";

/** The file as it goes to the site, packed once and sent for the preview and again to restore. */
interface Sent {
  body: Blob;
  type: string;
}

type Stage =
  | { kind: "idle" }
  | { kind: "busy"; doing: string }
  | { kind: "preview"; report: RestoreReport; sent: Sent }
  | { kind: "done"; report: RestoreReport }
  | { kind: "error"; message: string };

/** Gzipped where the browser can: a request carries 4.5 MB at most, and a backup — mostly the same
 *  column names over and over — packs to about a tenth. */
async function pack(file: File): Promise<Sent> {
  if (typeof CompressionStream === "undefined") return { body: file, type: "application/json" };
  const body = await new Response(file.stream().pipeThrough(new CompressionStream("gzip"))).blob();
  return { body, type: "application/gzip" };
}

async function send({ body, type }: Sent, apply: boolean): Promise<RestoreReport> {
  let res: Response;
  try {
    res = await fetch(`/api/restore${apply ? "?apply=1" : ""}`, { method: "POST", headers: { "Content-Type": type }, body });
  } catch {
    throw new Error("Couldn't reach the site. Try again.");
  }
  if (res.status === 413) throw new Error("The backup is too big to send in one go.");
  const data = await res.json().catch(() => null);
  if (!res.ok || !data) throw new Error(data?.error ?? "The restore didn't go through.");
  return data as RestoreReport;
}

const count = (n: number) => n.toLocaleString("en-GB");
const rows = (n: number) => `${count(n)} ${n === 1 ? "row" : "rows"}`;

function when(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? iso
    : d.toLocaleString("en-GB", { timeZone: APP_TIME_ZONE, day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

/** "Restore from a backup", in the portal's Backup section: a file in, what it would add, then add it. */
export default function RestoreBackup() {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [stage, setStage] = useState<Stage>({ kind: "idle" });

  async function run(doing: string, step: () => Promise<Stage>) {
    setStage({ kind: "busy", doing });
    try {
      setStage(await step());
    } catch (e) {
      setStage({ kind: "error", message: e instanceof Error && e.message ? e.message : "Something went wrong." });
    }
  }

  const check = (file: File) =>
    run("Reading the backup…", async () => {
      const sent = await pack(file);
      return { kind: "preview", report: await send(sent, false), sent };
    });

  const restore = (sent: Sent) =>
    run("Restoring…", async () => {
      const report = await send(sent, true);
      router.refresh();
      return { kind: "done", report };
    });

  const close = () => setStage({ kind: "idle" });
  const busy = stage.kind === "busy";

  return (
    <div className="mt-4">
      <button
        type="button"
        onClick={() => fileRef.current?.click()}
        disabled={busy}
        className="inline-flex items-center gap-2 max-sm:min-h-10 border border-gray-200 text-gray-700 px-3 py-2 rounded-lg text-sm font-semibold hover:bg-gray-50 disabled:opacity-50 transition-colors"
      >
        <Upload className="w-4 h-4" /> {busy ? stage.doing : "Restore from a backup"}
      </button>
      {/* Any file: the site checks it, and a type filter would only hide a backup saved under
          another name. */}
      <input
        ref={fileRef}
        type="file"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = ""; // so choosing the same file again still counts
          if (file) check(file);
        }}
      />
      <p className="text-sm text-gray-500 mt-2">
        Adds back what a downloaded file has and the site doesn&apos;t. Nothing here is changed or deleted.
      </p>

      <div aria-live="polite">
        {stage.kind === "error" && <p className="mt-3 text-sm text-red-600">{stage.message}</p>}
        {stage.kind === "preview" && (
          <Report report={stage.report}>
            {added(stage.report) > 0 && (
              <button
                type="button"
                onClick={() => restore(stage.sent)}
                className="bg-gray-900 text-white px-4 py-2 max-sm:min-h-10 rounded-lg text-sm font-semibold hover:bg-gray-700 transition-colors"
              >
                Restore {rows(added(stage.report))}
              </button>
            )}
            <button
              type="button"
              onClick={close}
              className="border border-gray-200 text-gray-700 px-4 py-2 max-sm:min-h-10 rounded-lg text-sm font-semibold hover:bg-gray-50 transition-colors"
            >
              {added(stage.report) > 0 ? "Cancel" : "Close"}
            </button>
          </Report>
        )}
        {stage.kind === "done" && (
          <Report report={stage.report}>
            <button
              type="button"
              onClick={close}
              className="border border-gray-200 text-gray-700 px-4 py-2 max-sm:min-h-10 rounded-lg text-sm font-semibold hover:bg-gray-50 transition-colors"
            >
              Close
            </button>
          </Report>
        )}
      </div>
    </div>
  );
}

const added = (report: RestoreReport) => report.tables.reduce((sum, t) => sum + t.added, 0);

/** What a backup adds (or added), what stays, and what can't come back. */
function Report({ report, children }: { report: RestoreReport; children: React.ReactNode }) {
  const total = added(report);
  const byTable = report.tables.filter((t) => t.added > 0).map((t) => `${t.table} ${count(t.added)}`).join(", ");
  const orphaned = report.tables.reduce((sum, t) => sum + t.orphaned, 0);
  const kept = report.tables.reduce((sum, t) => sum + t.inFile - t.added - t.orphaned, 0);
  const lead = report.applied
    ? total ? `Restored ${rows(total)}: ${byTable}.` : "Nothing to restore: everything in it was already here."
    : total ? `Restoring adds ${rows(total)}: ${byTable}.` : "Everything in it is already here.";
  return (
    <div className="mt-3 bg-white border border-gray-200 rounded-xl px-4 py-3 space-y-1.5 text-sm text-gray-700 break-words">
      <p className="font-semibold text-gray-900">Backup of {when(report.exportedAt)}</p>
      <p>{lead}</p>
      {kept > 0 && <p className="text-gray-500">{rows(kept)} already here stay as they are.</p>}
      {orphaned > 0 && <p className="text-gray-500">{rows(orphaned)} left out: they belong to something that isn&apos;t here.</p>}
      {report.skipped.length > 0 && (
        <p className="text-gray-500">Not restored: {report.skipped.map((s) => `${s.table} (${s.reason})`).join(", ")}.</p>
      )}
      {report.droppedColumns.length > 0 && (
        <p className="text-gray-500">Not restored, as the site no longer keeps them: {report.droppedColumns.join(", ")}.</p>
      )}
      <div className="flex flex-wrap gap-2 pt-1.5">{children}</div>
    </div>
  );
}
