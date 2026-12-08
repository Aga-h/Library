"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { addDays, dayOfWeek, isDateKey, todayKey, weekStartOf, type DateKey } from "@/lib/dates";
import {
  EVENING_INTRO, EXPECTATIONS, EXPECTATIONS_NOTE, MORNING_INTRO, NIGHT_CODES, NIGHT_NAMES, OPTIONAL,
  OPTIONAL_INTRO, PRICES, PRICES_INTRO, PRICES_NOTES, PRODUCTS, PRODUCTS_INTRO, PROFILE, PROFILE_INTRO, PROFILE_NOTE, ROUTINE_START, RULES,
  RULES_INTRO, SHAVING, SHAVING_INTRO, SHOWER_INTRO, SHOWER_NOTES, START_INTRO, START_SCHEDULE,
  TROUBLESHOOTING, WEEKLY_PLAN, WEEKLY_PLAN_INTRO, WEEKLY_PLAN_NOTES,
  nightOf, planRow, routineDay, tickableSteps, weekStart, type Note, type Seller, type Step,
} from "@/lib/skin-care";
import { longDate, WEEKDAYS } from "@/components/self-care/DietDay";
import { Summary, Tile } from "@/components/self-care/DayTracker";

const PAGE = "/self-care/skin-care";
/** Monday first, as the routine's weekly table has them. */
const WEEK = [1, 2, 3, 4, 5, 6, 0].map((d) => WEEKDAYS[d].slice(0, 3));
/** "14 December", for a date this year or next. */
const dayMonth = (key: DateKey) => longDate(key).split(" ").slice(1, 3).join(" ");

/** "₺749,93", "₺740": TL as the finance pages write it, with the decimals only where there are some. */
const tl = (n: number) => new Intl.NumberFormat("tr-TR", {
  style: "currency", currency: "TRY", minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2,
}).format(n);
/** A start-schedule week's spend: "~₺1.490", or "~₺575–₺1.525". */
const spend = ([low, high]: [number, number]) => `~${tl(low)}${high > low ? `–${tl(high)}` : ""}`;

const errorOf = async (res: Response) => ((await res.json().catch(() => ({}))) as { error?: string }).error ?? "Something went wrong";

/**
 * The Skin Care page: one day of the routine — the morning, tonight's active from the weekly plan,
 * the shower — with each step ticked off on today and the days before it, then the routine's
 * reference (products, the weekly plan, shaving, what to expect, the rules) folded away below.
 * `ticks` is null on a day still ahead, before the routine starts, or while migration 044 hasn't
 * run (`waiting`); the routine shows either way.
 */
export default function SkinCareDay({ date, today, ticks, waiting }: {
  date: DateKey;
  today: DateKey;
  ticks: string[] | null;
  waiting: boolean;
}) {
  const [done, setDone] = useState<ReadonlySet<string>>(() => new Set(ticks ?? []));
  // Steps with a request in flight: a second tap waits, so two requests never race each other.
  const [saving, setSaving] = useState<ReadonlySet<string>>(new Set());
  const [error, setError] = useState<string | null>(null);
  const [signIn, setSignIn] = useState(false);

  // The app left open overnight: coming back to it on a new day shows the new day.
  useEffect(() => {
    const onShow = () => {
      const raw = new URLSearchParams(window.location.search).get("date");
      const asked = raw && isDateKey(raw) ? raw : null;
      if (document.visibilityState === "visible" && !asked && todayKey() !== date) window.location.reload();
    };
    document.addEventListener("visibilitychange", onShow);
    return () => document.removeEventListener("visibilitychange", onShow);
  }, [date]);

  const day = routineDay(date);
  const tracked = ticks !== null;
  const isToday = date === today;
  const title = isToday ? "Today's skin care" : date === addDays(today, 1) ? "Tomorrow's skin care" : "Skin care";

  const withKey = (set: ReadonlySet<string>, key: string, on: boolean) => {
    const next = new Set(set);
    if (on) next.add(key);
    else next.delete(key);
    return next;
  };

  /** Tick a step off, or take the tick off; undone again if the site doesn't take it. */
  async function toggle(key: string) {
    if (saving.has(key)) return;
    const on = !done.has(key);
    setDone((d) => withKey(d, key, on));
    setError(null);
    setSignIn(false);
    setSaving((s) => withKey(s, key, true));
    try {
      const res = await fetch("/api/self-care/skin-care", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ date, step: key, done: on }),
      });
      if (!res.ok) {
        setDone((d) => withKey(d, key, !on));
        if (res.status === 401) setSignIn(true);
        else setError(await errorOf(res));
      }
    } catch {
      setDone((d) => withKey(d, key, !on));
      setError("Couldn't reach the site, so that wasn't saved. Try again when you're online.");
    } finally {
      setSaving((s) => withKey(s, key, false));
    }
  }

  const steps = day ? tickableSteps(day).filter((s) => !s.key.startsWith("body:")) : [];
  const doneCount = steps.filter((s) => done.has(s.key)).length;
  const added = day ? START_SCHEDULE.find((s) => s.week === day.week) : undefined;
  const first = START_SCHEDULE[0];
  const actions = tracked ? { done, toggle } : null;

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">{title}</h2>
          <p className="text-sm text-gray-500 mt-0.5">
            {longDate(date)}
            {day ? ` · week ${day.week} · ${NIGHT_NAMES[day.night].toLowerCase()}` : ` · starts ${longDate(ROUTINE_START)}`}
          </p>
        </div>
        <div className="flex items-center gap-1">
          <Link href={`${PAGE}?date=${addDays(date, -1)}`} aria-label="Previous day"
            className="p-2 max-sm:p-2.5 rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-100 transition-colors">
            <ChevronLeft className="w-4 h-4" />
          </Link>
          <Link href={`${PAGE}?date=${addDays(date, 1)}`} aria-label="Next day"
            className="p-2 max-sm:p-2.5 rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-100 transition-colors">
            <ChevronRight className="w-4 h-4" />
          </Link>
          {!isToday && (
            <Link href={PAGE}
              className="px-3 py-2 max-sm:py-2.5 rounded-lg border border-gray-200 text-sm font-semibold text-gray-700 hover:bg-gray-100 transition-colors">
              Today
            </Link>
          )}
        </div>
      </div>

      {!day ? (
        <section className="bg-white border border-gray-200 rounded-xl px-4 py-4 space-y-2 text-sm text-gray-600">
          <p className="font-semibold text-gray-900">The routine starts on {longDate(ROUTINE_START)}.</p>
          <p>
            Week 1 needs: {first.buy} — {spend(first.cost)}. Get them before then; where to buy each is under
            Prices and where to buy below.
          </p>
          <Link href={`${PAGE}?date=${ROUTINE_START}`}
            className="inline-block px-3 py-2 max-sm:py-2.5 rounded-lg border border-gray-200 text-sm font-semibold text-gray-700 hover:bg-gray-100 transition-colors">
            See the first day
          </Link>
        </section>
      ) : (
        <>
          <div className="grid grid-cols-3 gap-3">
            <Tile label="week" value={String(day.week)} hint={planRow(day.week).label} />
            <Tile label="tonight" value={day.night === "empty" ? "Empty" : NIGHT_CODES[day.night]}
              hint={day.night === "empty" ? "No active" : NIGHT_NAMES[day.night]} />
            {tracked ? (
              <Tile label="steps done" value={`${doneCount}/${steps.length}`} hint="Morning and evening" done={doneCount} of={steps.length} />
            ) : (
              <Tile label="steps" value={String(steps.length)} hint="Morning and evening" />
            )}
          </div>

          {added && (
            <p className="bg-sky-50 border border-sky-200 text-sky-800 rounded-xl px-4 py-3 text-sm">
              {added.buy && <><span className="font-semibold">Buy this week:</span> {added.buy} — {spend(added.cost)}. </>}
              <span className="font-semibold">Starting:</span> {added.starts}.
            </p>
          )}

          {error && (
            <p role="alert" className="bg-red-50 border border-red-200 text-red-700 rounded-lg px-4 py-3 text-sm">{error}</p>
          )}
          {signIn && (
            <p role="alert" className="bg-sky-50 border border-sky-200 text-sky-800 rounded-xl px-4 py-3 text-sm">
              Sign in again to tick steps off.{" "}
              <Link href={`/login?from=${PAGE}`} className="font-semibold underline underline-offset-2">Sign in</Link>
            </p>
          )}
          {waiting && (
            <p className="text-sm text-gray-500">
              Ticking steps off starts once <code>044-skin-care.sql</code> has run in Supabase.
            </p>
          )}

          <Steps title="Morning" intro={MORNING_INTRO} steps={day.morning} actions={actions} saving={saving} />
          <Steps title="Evening" intro={EVENING_INTRO} steps={day.evening} actions={actions} saving={saving} />
          <Steps title="Shower" intro={SHOWER_INTRO} steps={day.shower} actions={actions} saving={saving} notes={SHOWER_NOTES} />

          <section>
            <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wide mb-2">This week&apos;s evenings</h3>
            <div className="grid grid-cols-7 gap-1">
              {Array.from({ length: 7 }, (_, i) => addDays(weekStartOf(date), i)).map((d, i) => {
                const night = nightOf(d);
                const here = d === date;
                return (
                  <Link key={d} href={`${PAGE}?date=${d}`} aria-current={here ? "date" : undefined}
                    aria-label={`${WEEKDAYS[dayOfWeek(d)]} ${dayMonth(d)}: ${night ? NIGHT_NAMES[night] : "before the routine"}`}
                    className={`flex flex-col items-center gap-0.5 py-2 max-sm:py-2.5 rounded-lg transition-colors ${
                      here ? "bg-gray-900 text-white" : "bg-gray-50 text-gray-700 hover:bg-gray-100"
                    }`}>
                    <span className="text-[11px]">{WEEK[i]}</span>
                    <span className="text-sm font-semibold">{night ? NIGHT_CODES[night] : ""}</span>
                  </Link>
                );
              })}
            </div>
            <p className="text-[11px] text-gray-400 mt-2">SA salicylic acid · R retinoid · – empty night</p>
          </section>
        </>
      )}

      <details open={!day || undefined}>
        <Summary>Products</Summary>
        <div className="space-y-3">
          <p className="text-sm text-gray-500">{PRODUCTS_INTRO}</p>
          <Rows rows={PRODUCTS.map((p, i) => ({
            label: String(i + 1).padStart(2, "0"),
            title: p.name,
            text: p.does,
            more: `${p.where} · from week ${p.from} (${dayMonth(weekStart(p.from))})`,
          }))} />
        </div>
      </details>

      <details open={!day || undefined}>
        <Summary>Prices and where to buy</Summary>
        <div className="space-y-3">
          <p className="text-sm text-gray-500">{PRICES_INTRO}</p>
          <Rows rows={PRICES.filter((p) => !p.optional).map(priceRow)} />
          <h4 className="text-sm font-semibold text-gray-900 pt-1">Optional products</h4>
          <Rows rows={PRICES.filter((p) => p.optional).map(priceRow)} />
          <ul className="space-y-1.5 text-sm text-gray-600 list-disc pl-5">
            {PRICES_NOTES.map((n) => <li key={n}>{n}</li>)}
          </ul>
        </div>
      </details>

      <details>
        <Summary>Weekly evening plan</Summary>
        <div className="space-y-3">
          <p className="text-sm text-gray-500">{WEEKLY_PLAN_INTRO}</p>
          <div className="bg-white border border-gray-200 rounded-xl overflow-x-auto">
            <table className="w-full text-sm text-center tabular-nums">
              <thead>
                <tr className="text-xs font-semibold text-gray-500">
                  <th scope="col" className="px-3 py-2 text-left font-semibold">Weeks</th>
                  {WEEK.map((d) => <th key={d} scope="col" className="px-1.5 py-2 font-semibold">{d}</th>)}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {WEEKLY_PLAN.map((row) => {
                  const now = day !== null && planRow(day.week) === row;
                  return (
                    <tr key={row.from} className={now ? "bg-gray-50 font-semibold text-gray-900" : "text-gray-700"}>
                      <th scope="row" className="px-3 py-2 text-left font-semibold whitespace-nowrap">
                        {row.label.replace(/^Weeks? /, "")}
                      </th>
                      {row.nights.map((n, i) => <td key={i} className="px-1.5 py-2">{NIGHT_CODES[n]}</td>)}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <ul className="space-y-1.5 text-sm text-gray-600 list-disc pl-5">
            {WEEKLY_PLAN_NOTES.map((n) => <li key={n}>{n}</li>)}
          </ul>
        </div>
      </details>

      <details>
        <Summary>Start schedule and what to expect</Summary>
        <div className="space-y-3">
          <p className="text-sm text-gray-500">{START_INTRO}</p>
          <Rows rows={START_SCHEDULE.map((s) => ({
            label: `Week ${s.week}`,
            title: s.starts,
            text: s.buy ? `Buy: ${s.buy}` : "Nothing to buy",
            more: `${s.buy ? `${spend(s.cost)} · ` : ""}from ${dayMonth(weekStart(s.week))}`,
          }))} />
          <h4 className="text-sm font-semibold text-gray-900 pt-1">When it shows</h4>
          <Notes notes={EXPECTATIONS.map((e) => ({ lead: `${e.what}:`, text: e.when }))} />
          <p className="text-sm text-gray-500">{EXPECTATIONS_NOTE}</p>
        </div>
      </details>

      <details>
        <Summary>Shaving and ingrown hairs</Summary>
        <div className="space-y-3">
          <p className="text-sm text-gray-500">{SHAVING_INTRO}</p>
          <Rows rows={SHAVING.map((s) => ({ label: s.where, title: s.method === "—" ? null : s.method, text: s.how }))} />
        </div>
      </details>

      <details>
        <Summary>Rules, and if something goes wrong</Summary>
        <div className="space-y-3">
          <p className="text-sm text-gray-500">{RULES_INTRO}</p>
          <ul className="space-y-1.5 text-sm text-gray-600 list-disc pl-5">
            {RULES.map((r) => <li key={r}>{r}</li>)}
          </ul>
          <Notes notes={TROUBLESHOOTING} />
        </div>
      </details>

      <details>
        <Summary>Optional products</Summary>
        <div className="space-y-3">
          <p className="text-sm text-gray-500">{OPTIONAL_INTRO}</p>
          <Rows rows={OPTIONAL.map((o, i) => ({ label: String(i + 1).padStart(2, "0"), title: o.name, text: o.when, more: `Why not now: ${o.whyNot}` }))} />
        </div>
      </details>

      <details>
        <Summary>Skin profile</Summary>
        <div className="space-y-3">
          <p className="text-sm text-gray-500">{PROFILE_INTRO}</p>
          <Rows rows={PROFILE.map((p) => ({ label: p.area, title: p.now, text: `Goal: ${p.goal}` }))} />
          <p className="text-sm text-gray-500">{PROFILE_NOTE}</p>
        </div>
      </details>
    </div>
  );
}

type Actions = { done: ReadonlySet<string>; toggle: (key: string) => void } | null;

const grid = "sm:grid sm:grid-cols-[8.5rem_minmax(0,1fr)] sm:items-baseline sm:gap-4";

/** A part of the day's routine. With `actions` (null on a day that can't be ticked) each step is a checkbox. */
function Steps({ title, intro, steps, actions, saving, notes }: {
  title: string;
  intro: string;
  steps: Step[];
  actions: Actions;
  saving: ReadonlySet<string>;
  notes?: Note[];
}) {
  return (
    <section className="space-y-2">
      <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wide">{title}</h3>
      <p className="text-sm text-gray-500">{intro}</p>
      <div className="bg-white border border-gray-200 rounded-xl divide-y divide-gray-100">
        {steps.map((step, i) => {
          const ticked = actions?.done.has(step.key) ?? false;
          const cells = (
            <>
              <span className="block text-xs font-semibold text-gray-500 uppercase tracking-wide">
                {String(i + 1).padStart(2, "0")} {step.title}
              </span>
              <span className="block min-w-0 mt-0.5 sm:mt-0">
                {step.product && (
                  <span className={`block text-sm font-semibold break-words ${ticked ? "text-gray-400 line-through" : "text-gray-900"}`}>
                    {step.product}
                  </span>
                )}
                <span className={`block text-sm break-words ${ticked ? "text-gray-400" : "text-gray-700"}`}>{step.how}</span>
                <span className="block text-xs text-gray-500 mt-1">{step.why}</span>
              </span>
            </>
          );
          if (!actions || step.info) {
            return (
              <div key={step.key} className={`flex items-start gap-3 px-4 py-3 ${step.info ? "bg-gray-50" : ""}`}>
                {actions && <span className="w-5 flex-shrink-0" aria-hidden />}
                <span className={`min-w-0 flex-1 ${grid}`}>{cells}</span>
              </div>
            );
          }
          return (
            <label key={step.key} className="flex items-start gap-3 px-4 py-3 cursor-pointer hover:bg-gray-50 transition-colors">
              <input type="checkbox" checked={ticked} onChange={() => actions.toggle(step.key)}
                aria-busy={saving.has(step.key) || undefined} className="mt-0.5 w-5 h-5 flex-shrink-0" />
              <span className={`min-w-0 flex-1 ${grid}`}>{cells}</span>
            </label>
          );
        })}
      </div>
      {notes && <Notes notes={notes} />}
    </section>
  );
}

/** A shop, linked, with its price and any note: "Dermoeczanem ₺749,93". */
function SellerLink({ seller }: { seller: Seller }) {
  return (
    <>
      <a href={seller.url} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-gray-900">{seller.name}</a>
      {seller.price !== null && ` ${tl(seller.price)}`}
      {seller.note && ` (${seller.note})`}
    </>
  );
}

/** A product's row in Prices: its price as the label, the trusted seller and why, then the backup. */
const priceRow = (p: (typeof PRICES)[number]) => ({
  label: p.seller?.price != null ? tl(p.seller.price) : "—",
  title: p.product,
  text: p.seller ? <><SellerLink seller={{ ...p.seller, price: null }} />: {p.why}</> : p.why,
  more: p.backup ? <>Backup: <SellerLink seller={p.backup} /></> : undefined,
});

/** Reference rows: a label, then what it is, then the detail. */
function Rows({ rows }: { rows: { label: string; title: string | null; text: ReactNode; more?: ReactNode }[] }) {
  return (
    <div className="bg-white border border-gray-200 rounded-xl divide-y divide-gray-100">
      {rows.map((r) => (
        <div key={`${r.label}:${r.title}`} className={`px-4 py-3 ${grid}`}>
          <span className="block text-xs font-semibold text-gray-500 uppercase tracking-wide">{r.label}</span>
          <span className="block min-w-0 mt-0.5 sm:mt-0">
            {r.title && <span className="block text-sm font-semibold text-gray-900 break-words">{r.title}</span>}
            {r.text && <span className="block text-sm text-gray-700 break-words">{r.text}</span>}
            {r.more && <span className="block text-xs text-gray-500 mt-1">{r.more}</span>}
          </span>
        </div>
      ))}
    </div>
  );
}

function Notes({ notes }: { notes: Note[] }) {
  return (
    <ul className="space-y-1.5 text-sm text-gray-600">
      {notes.map((n) => (
        <li key={n.lead}><span className="font-semibold text-gray-900">{n.lead}</span> {n.text}</li>
      ))}
    </ul>
  );
}
