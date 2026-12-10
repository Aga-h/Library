import { CheckCircle2, TriangleAlert } from "lucide-react";
import { databaseStatus } from "@/lib/db-status-service";
import type { Plan } from "@/lib/db-status";
import CopySqlButton from "./CopySqlButton";

/** The portal's Database section: up to date, or the updates to paste into Supabase, in order. */
export default async function DatabaseStatus() {
  let plan: Plan | null = null;
  try {
    plan = await databaseStatus();
  } catch (e) {
    // The portal still opens; only this check says it couldn't run.
    console.error("[db-status]", e);
  }
  const waiting = plan ? plan.updates.length : 0;

  return (
    <section className="max-w-4xl min-w-0 xl:col-start-1">
      <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wide mb-2">Database</h2>
      {!plan ? (
        <p className="text-sm text-gray-500">Couldn&apos;t check the database just now.</p>
      ) : waiting + plan.unwritten.length === 0 ? (
        <p className="flex items-center gap-2 text-sm text-gray-500">
          <CheckCircle2 className="w-4 h-4 text-green-600 shrink-0" /> Up to date: it has everything the site expects.
        </p>
      ) : (
        <>
          {waiting > 0 && (
            <>
              <p className="text-sm text-gray-700">
                {waiting === 1
                  ? "1 update to run. Paste it into Supabase → SQL Editor, run it, then reload this page. It is safe to run twice."
                  : `${waiting} updates to run, in this order. Paste each into Supabase → SQL Editor and run it, then reload this page. Each is safe to run twice.`}
              </p>
              <ol className="mt-3 bg-white border border-gray-200 rounded-xl divide-y divide-gray-100">
                {plan.updates.map((update) => {
                  const name = update.file ?? "Row level security";
                  return (
                    <li key={name} className="px-4 py-3 min-w-0">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="font-mono text-sm text-gray-900 break-all">{name}</p>
                        <CopySqlButton sql={update.sql} name={name} />
                      </div>
                      <p className="text-sm text-gray-500 mt-1 break-words">Adds {update.adds.join(", ")}.</p>
                      <details className="mt-1">
                        <summary className="cursor-pointer py-2.5 sm:py-1 text-xs font-bold text-gray-400 uppercase tracking-wide hover:text-gray-600">
                          The SQL
                        </summary>
                        <pre className="mt-1 max-h-72 overflow-auto rounded-lg bg-gray-50 p-3 text-xs text-gray-700">{update.sql}</pre>
                      </details>
                    </li>
                  );
                })}
              </ol>
            </>
          )}
          {plan.unwritten.length > 0 && (
            <p className="mt-3 flex gap-2 bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 text-sm text-amber-800 break-words">
              <TriangleAlert className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                No file in prisma/manual-migrations adds {plan.unwritten.join(", ")}: one has to be written.
              </span>
            </p>
          )}
        </>
      )}
    </section>
  );
}
