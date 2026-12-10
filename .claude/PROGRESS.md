# Current state

**Goal:** Media library app — feature work plus the repo-wide audit fixes.
**Branch:** `main` — the only branch, the GitHub default and what Vercel deploys. `cursor/floating-back-button-ba9e`, `cursor/sat-vocab-quick-start-7565` and `cursor/study-planner-d637` were already on it and are deleted. `cursor/gpa-calculator-1369` was not; its GPA calculator is on `main` now.
**Updated:** 2026-12-10 — SAT word list has a search (word or meaning). Security hardening: Next 16.4.6 + audit fixes, login redirect fix, login throttle in the database (needs `045-login-attempts.sql` — see Blocked), cross-site writes refused, basic CSP. Flashcards page fixed on Soft Club (running panel's button and chips, answer bar). Skin Care follows the routine's revision (purchases on odd weeks, plan two weeks slower, prices and sellers). The portal's day panel also lists the first wash loads to run (today) and the week's study goals (foot). December diet plan is in (`lib/meal-plans/2026-12.ts`, 8–31 Dec, no migration). The portal shows the day's to-dos from every section (study planner, diet, skin care, flashcards, wash), tickable, day by day (no migration). Self Care has a Skin Care tab (`/self-care/skin-care`): the owner's routine day by day from Mon 14 Dec 2026, steps ticked off (needs `044-skin-care.sql` — see Blocked). On `main`, deployed. Wardrobe wash advice rewritten and aligned to the user's laundry guide (`lib/wash-calculator.ts`, no migration, no AI/API cost): the care label is a hard ceiling, fibres and the garment's kind (read from its name) only make it gentler, the guide's temperatures, dryer rules, wear table and sorting; 4M checks in `scripts/test-wash.mjs`. On `main`. SAT Vocabulary full test: a right answer goes straight to Done and the next question appears without a page reload (no migration; a run in progress keeps its answers); its To Review list exports as a word list (Copy / .txt). GPA marks can be ticked "announced" (green field) to tell results from predictions (needs `043-gpa-announced.sql` — see Blocked). Media exchange with a friend's site on the portal (042 run and env vars set on this site; waiting on the friend's side — see Blocked). Diet meals can be skipped or eaten with more, and the rest of the day rebalances (needs `041-meal-choices.sql` — see Blocked). November diet plan is in (`lib/meal-plans/2026-11.ts`, 5–30 Nov; the 14–21 break shows the at-home day, gym version Mon/Wed/Fri). Floating back button records the visit when the browser history entry is written, so it returns to the previous page. SAT Vocabulary can stop whatever is already running and start itself. GPA calculator at `/study/gpa` (needs `040-gpa.sql`; 039 is the study planner). `prisma/fresh-install.sql` includes `LoginAttempt` (48 tables). Site address is configurable: `SITE_URL`, else Vercel's production domain (Open Library User-Agent); the Scriptable widgets keep a `SITE` constant to edit on a copy. `prisma/fresh-install.sql` builds the whole schema on a new, empty database (for a copy of the site; regenerate it after schema changes). Domain moving from otuzbir.world to sadwankel.site: the DNS/Vercel/Claude-environment steps are the user's — see Blocked. Floating back button on long pages (bottom-right, in-site history, parent fallback). Study planner at `/study/tasks` (subjects, categories, deadlines, steps, filters). Needs `039-study-tasks.sql` before it stores anything — see Blocked. SAT Vocabulary (`/study/sat-vocab`) has a Start SAT Vocabulary button. It starts the existing study timer for the module named SAT vocabulary (same `/api/study/start` and stop), and leaves the test, flashcards and quick test alone. A session is already one-at-a-time: the same module keeps running; another module can be stopped from this page, which then starts SAT Vocabulary. No module by that name: the page points at Modules. Diet is a home-screen app like the expense logger ("Diet", works offline: the site is blocked on the school Wi-Fi) — see Blocked to install it. The Scriptable widgets it replaces are still in `scriptable/`. Diet: meals tick off and water is logged toward the day's goal. Every look but Soft Club is archived (no longer updated). Self Care section: Diet, Skin Care and Wardrobe tabs (October and November plans in `lib/meal-plans/`; December when the user sends it). Google Books daily limit is 1,000 — see Blocked. Soft Club guideline is `docs/design/soft-club.md`. Remaining: trigram search indexes; `next/image` on 8 detail pages; `aria-label`s on icon-only controls. Migrations 029–040, `MAL_CLIENT_ID`, and `GOOGLE_BOOKS_API_KEY` still need the user — the live books pages error until 035–037 run, the planner until 039, saving GPA grades until 040.

## Done

- [x] **Portal: the day's to-dos from every section** (user, 2026-12-08: "study de planner var,
      dietin kendi düzeni var, self care in var; bu tarz takvim kullanan her şeyi ana ekranda ortak
      bir takvimde mergele, gün gün ilerleyen; sağda baya iyi boş alan var"). On the portal, in the
      right-hand column from xl (1280px; the user's iPad is ~1366), below Exchange on narrower
      screens. One film band per day, ◀ ▶ and Today (`/?day=YYYY-MM-DD`, scroll kept), a done/total
      LED, then in the order the day runs: skin care morning · diet (the followed rows, kcal,
      skipped) · study planner (due that day, plus every open overdue task on today, planner's
      tones) · skin care evening with tonight's active, and shower · "also today" (SAT flashcards
      new/learning/review once in use; garments to wash now). Ticks go through each section's own
      API: skin care PUT, task PATCH Completed ↔ Not started (as the planner's checkbox), diet PUT
      with the add-ons `balanceDay` proposes and the Diet app's queued mark for it dropped. A failed
      or offline tick is undone with a message. `lib/agenda-service.ts` (+ `dayTasks` in the study
      service, side-effect-free `flashcardsToday`); a missing table hides that part (planner,
      flashcards) or shows it without boxes (diet, skin care). Self Care card now mentions skin
      care. Checked in Chromium on Soft Club at 390/1180/1366/1920 against seeded tasks, subjects
      and flashcards: ticks of all three kinds survive reload and show on their own pages, a tick
      after a skip carries Diet's add-on, a 500 undoes, day arrows and Today, a day ahead has no
      skin boxes, the portal loads with StudyTask/VocabReview/SkinCareCheck/MealCheck missing.
      No new tables. Lint, typecheck, `npm test`. On `main`; Vercel deploy succeeded.
- [x] **Self Care → Skin Care tab** (user, 2026-12-08: "self care in icine bir skin care kismi
      eklenicek", from "Agah'ın Cilt Bakım Rutini", 8 Dec 2026). Owner's choices: week 1 starts
      **Mon 14 Dec 2026** (`ROUTINE_START`), and steps are **ticked** per day. `/self-care/skin-care`,
      a tab between Diet and Wardrobe: day nav like Diet; tiles (week, tonight's active, steps done
      of morning + evening); "New this week" from the start schedule; morning (caffeine from week 2),
      evening (cleanse, tonight's SA / retinoid / empty night, moisturise), shower (body wash,
      lotion — not in the count); this week's evenings (each a link to its day); folds for products
      (where to buy, the week each is first needed), the weekly plan (this week's row lit), start
      schedule and results, shaving, rules and troubleshooting, optional products, profile. Before
      the 14th it says when it starts and opens Products. Routine transcribed in English, product
      names as written (`lib/skin-care.ts`). Ticks: `SkinCareCheck` (044), `PUT
      /api/self-care/skin-care` (only today and earlier, only a step that day's routine has — no SA
      on an R night, nothing on an empty night); a failed or offline save is undone with a message
      (no offline queue, unlike Diet). Checked: `scripts/test-skin-care.mjs` (10,145 checks: the
      document's table week by week, 104 weeks of SA/R/empty counts, never SA + R on one night,
      Sunday empty, products vs first use; two deliberate breaks fail it); 044 twice on Postgres 16
      (RLS on, `migrate diff` empty), `fresh-install.sql` matches the schema (46 tables); in
      Chromium on Soft Club at 1180/390 (no sideways scroll, no console errors) with the start date
      moved back locally to tick for real: ticks and unticks survive reload, API refusals (future,
      wrong active, empty night, before start, caffeine in week 1, bad input, signed out 401),
      500 and offline undo the tick, before-044 shows the note and the API says 503. Lint,
      typecheck, `npm test`. On `main`; Vercel deploy succeeded.
- [x] **Wardrobe: wash advice rewritten, then aligned to the owner's laundry guide** (user,
      2026-12-08: "it's primitive and can give wrong answers"; no paid AI; then sent "Çamaşır
      Rehberi: Yıkama, Kurutma ve Kumaş Bakımı" as the reference — the rules now follow it, cited at
      the top of `lib/wash-calculator.ts`). Deterministic, no schema change. The care label as entered
      is the ceiling (temperature, spin, dryer heat; hand wash ≤40°C; drip dry = no spin); fibres and
      the kind of garment only make it gentler; where the label allows far more than the fibre ever
      does (wool + the form's default dryer, wool at 60°C) it warns "Check the care label".
      Guide rules: everyday clothes 30°C, whites 40°C, underwear/socks/towels/bedding 60°C (else an
      oxygen-bleach note); linen, acrylic, modal 30°C; jeans 30°C, stretch jeans cold; dryer low or
      medium only, never for wool, silk, viscose, leather/faux leather, activewear, leggings, swimwear,
      bras, lace, velvet, sequins, jeans or hand-wash items; drum fill per programme; detergent per
      pile (powder with bleach for whites, liquid for synthetics, no enzymes for wool/silk, down
      detergent). Wear limits from the guide's table: T-shirt/leggings/swimwear/underwear/socks/
      activewear every wear, shirts 1–2, jumpers/trousers/bras/pyjamas/towels 3–4, jeans ~10, bedding
      weekly, coats every 3 months (by `lastWashed`, else `createdAt`; ~60 wears without a date). The
      kind of garment is read from its name (EN + TR: jeans/kot, tişört, kazak, tayt, mayo, sütyen,
      pijama, havlu, nevresim, kadife, payet…). Loads: whites · lights · darks with brights · unsorted;
      cotton · synthetics/blends · delicates · wool; towels apart; same temperature; settings safe for
      every garment. Labels read in English/Turkish/EU codes, number- or fibre-first, shell/lining;
      unknown fibres reported. `scripts/test-wash.mjs`: the guide's cases plus 842,400 combinations
      (form × fibres × names) held to the never-break rules; deliberately broken caps fail it.
      Not covered (no form field — would need a migration): bleach and iron symbols, soil level,
      lint shedders vs attractors beyond towels. Checked in Chromium (Soft Club, 1180 + 390) against
      Postgres with 17 seeded garments: list, loads, 8 detail pages; no console errors, no sideways
      scroll. On `main` (user's OK, 2026-12-08).
- [x] **GPA: announced vs predicted marks** (user, 2026-11-12: "I mix up my predictions and announced
      results"). Each mark box has an "announced" checkbox; a ticked mark's field turns green (Soft
      Club: subway green with a lime underline, `.gpa-announced` in `app/themes.css`; other looks:
      `app/globals.css`). The year readout says "3 of 5 marks announced". Clearing a mark drops its
      tick. Stored as `GpaLesson.announced` (mark keys), migration `043-gpa-announced.sql`. Before
      043 the page works as before and says the checkboxes wait for it. Checked on Postgres 16
      before and after 043 (create/save/delete, 503 on announcing early) and in Chromium at 1180/390.
      No `@default` on the Prisma field on purpose: Prisma would write it and break creates pre-043.

- [x] **November diet plan** (user, 2026-11-04: "November is here", with "November Cut Plan: Day by
      Day"). `lib/meal-plans/2026-11.ts`, transcribed as written, 5–30 Nov. 1–4 Nov have no plan (it
      starts Thu 5). The mid-term break (14–21) has no day tables, only "follow At home": those days
      are the at-home rows, and on Mon/Wed/Fri the plan's gym-day bullet is applied to them (+rice at
      dinner, +fruit before training: 2,030 kcal, ~158 g, the rice's ~3 g protein being the one
      figure not in the plan). Test: an estimated dish "(~280, …)" now counts in a meal's sum.

- [x] **Floating back button and SAT Vocabulary quick start** (2026-10-26). The back button was
      noting the visit before the browser had added it, so it had no previous page and did
      nothing useful. It now notes the visit when the history entry is written. The menu watcher
      has its own callback, so the production type check passes. SAT Vocabulary, flashcards and
      the quick test start a study session for whichever module is picked from the list. A session
      that is already running can be stopped and the picked one started from the same control.
- [x] **Configurable site address** (2026-10-26). `lib/openlibrary-service.ts` names the site from
      `SITE_URL`, then `VERCEL_PROJECT_PRODUCTION_URL`, else no address. No env var needed on the
      live deploy. Documented in README and `scriptable/README.md`, so a copy can use its own domain.
- [x] **Fresh-install SQL** (2026-10-26). `prisma/fresh-install.sql`: `prisma migrate diff --from-empty`
      plus RLS on every table. The first 44 were checked on a blank Postgres 16. `GpaLesson` was
      added in the same shape when the GPA calculator landed (45 tables). Must be regenerated
      when the schema changes.
- [x] **GPA calculator** on `main` (`/study/gpa`), from `cursor/gpa-calculator-1369`. A lesson, its
      weekly hours, and the exams, performances and project for each half of the year. A blank
      mark is skipped. Each half is weighted by hours; the year is the average of the two halves.
      Migration is `040-gpa.sql` — 039 was already the study planner. The page still opens before
      040 and says saving waits for it. **Needs 040 run** (see Blocked).
- [x] **SAT Vocabulary quick start** (`/study/sat-vocab`). A "Start SAT Vocabulary" button on that
      page starts the existing study session for the module named SAT vocabulary (then SAT vocab,
      then the older "sat vocab study" names). Same start and stop as Study, so hours, XP and the
      one-open-session rule are unchanged. Two starts at once take a lock, so both cannot insert.
      Already running that module: the timer and "Stop and bank it", no second session. Another
      module running: left as it is, with a link back to
      Study. No such module, or one with no stats: the page says how to fix it and does not start
      a free session. It does not rebuild the test — "Start the test" still owns that.
- [x] Finances section — budget, expenses (10 categories), additional income, carryover, TRY currency
- [x] Recurring subscriptions — per-issue billing, cancel-from-next-month
- [x] Comics restructured into Publisher → Universe → Title → Issue (real FKs, cascade deletes)
- [x] Per-issue reread tracking; reading time counts every pass, not every issue
- [x] Audit Phase 1 — security: Next 16.2.3 → 16.3.1 (6 middleware-bypass advisories),
      upload path-traversal closed, image `remotePatterns` narrowed, signed HMAC session token,
      401 JSON for `/api/*`, logout, login rate limit, open-redirect fix
- [x] Audit Phase 2 — correctness: dead "Time Remaining" stat, edit forms can clear fields,
      filter params validated (400 not 500)
- [x] Audit Phase 3 — performance: cover-mosaic preload storm removed, list-page over-fetching,
      17 components off the client bundle, steam-sync N+1 batched, index gaps
- [x] Audit Phase 4 — robustness: `withErrors` on route handlers, db connection guard,
      finance caching made real
- [x] Audit Phase 5/6 — shared form helpers, label `htmlFor`, ESLint + lint/typecheck scripts
- [x] Verified idempotent SQL migration at `prisma/manual-migrations/001-…sql`
- [x] RLS enabled on all public tables (closes the Supabase REST API to the anon key)
- [x] Cross-session resume — `.claude/PROGRESS.md` + SessionStart hook
- [x] **Mobile expense logger (PWA)** — `/finances/log`, installable to the iOS home screen,
      offline queue in IndexedDB, idempotent sync. Verified end-to-end against a real
      Postgres + Chromium: 10/10 browser checks, and duplicate-free in the database.

- [x] **Study section — SAT vocabulary** (`/study/sat-vocab`). One multiple-choice question per
      *meaning*, so a word with three senses is asked three times. Answer right and it is
      filed as Done by itself (2026-12-04: Ambiguous is no longer asked; old Ambiguous entries
      still show, and the column hides when empty); answer wrong and it goes to To Review and
      cannot be reclassified. Each answer comes back with the next question, so the test moves
      on without reloading the page (~0.5 s after a right answer, most of it a green flash). The To Review list has Copy and
      .txt buttons that export it as a word list ("word - meaning", senses numbered) — read-only,
      `formatWordList` in `lib/vocab.ts`. Do not paste it back into the word-list importer: a word
      re-imported with fewer senses has its meanings rewritten, which deletes the current run's
      questions about it. A run is the **whole list** by default — all 1,068 questions — with 25 / 50 /
      100 / 250 on offer next to the button for a shorter sitting. Distractors are always drawn
      from the whole vocabulary, so a short run is not four options deep. The three lists show word + meaning and persist until "Take the test again",
      which builds and reshuffles a fresh run. The word list is pasted in at
      `/study/sat-vocab/words` — no migration needed to change it, and re-importing a word
      replaces its meanings rather than duplicating. **The rules that make the test honest:**
      a distractor is never another sense of the same word (that would be a second correct
      answer) and never reads the same as the answer (different words share definitions —
      amiable and amicable are both "friendly"); at most one option per word. Verified on real
      generated runs, not just in unit tests.

- [x] **XP curve retuned** — `k` 5 → 10, with the scale tied to `30k` so level 1 stays at about
      half an hour. Each level now costs +10.5% instead of +22%, and a doubling of hours buys
      ~7 levels instead of 3.5. Level 30 moved from 805h to 95h; the old level-30 wall now sits
      at level 50. No migration: XP is stored, level is derived, so every stat re-mapped on
      deploy and the numbers jumped up once. `scripts/test-leveling.mjs` pins the properties
      (round-trips, monotonicity, levels-per-doubling, the hour targets) — 17,292 assertions.

- [x] **`middleware.ts` → `proxy.ts`** — the Next 16 rename, which also moves it from the Edge
      runtime to Node.js. Auth re-verified end to end against a production build: unauthenticated
      pages redirect, `/api/*` gets 401 JSON, the PWA install assets stay public, `/loginsomething`
      is still not treated as public, and a tampered, garbage, empty or raw-AUTH_SECRET cookie is
      rejected — so the HMAC is genuinely verified under the new runtime. Cookie keeps
      Secure/HttpOnly/SameSite=lax.

- [x] **Knowledge graph removed** — `graphify-out/` (3.5 MB, 21 files) was a snapshot built at
      `0e13734`, four features out of date, and AGENTS.md told every session to trust it first.
      Deleted along with `scripts/seal-graph-html.mjs`, the `graph:seal` script and the
      `vis-network` dependency that existed only to seal it.

- [x] **Docs refresh** — README was still create-next-app boilerplate; CODEBASE.md was a 41 KB
      "complete reference" that predated Finances, Calendar, Tasks and APs and still documented
      the **pre-audit auth** (session cookie = AUTH_SECRET), which the security work deliberately
      removed. Both rewritten, every claim checked against the code. Migrations README table now
      covers 001-017 in order. Deleted 4.4 MB of Vercel request-log CSVs and gitignored the
      pattern.





- [x] **Auto-derived status** for Books/TV/Anime/Manga — computed from progress counts on every
      write, status dropdown removed, Dropped/On Hold/DNF deleted. Books gained `pagesRead`,
      manga gained a *still releasing* flag. 127 unit assertions + 11 database-level API checks.

- [x] **Phase 1 of the hierarchy work** — shared `ui/` components (Breadcrumb, EntityCard,
      LevelStats, DeleteEntityButton, HierarchyForm) extracted from comics; comic publishers,
      universes and titles lost their images; TV gained Universe → Series → Season with the
      `seriesName` backfill; Seasons Watched replaced by Episodes Watched. **Shipped.**

- [x] **Phase 2 of the hierarchy work** — anime gained Universe → Series → Season, mirroring TV:
      `AnimeUniverse` + extended `AnimeSeries` + `Anime.seriesId` (all `SET NULL`), four API
      routes, seven pages under `u/` and `s/`, and the main page rebuilt as three buckets
      (universes / series with no universe / seasons with no series). A filter or search still
      sweeps the whole library so nothing inside a series becomes unfindable.
      Also fixed along the way, both of which were live bugs from Phase 1:
      **`?seriesId=` was ignored** — "Add Season" from a series page created an unattached
      season, because neither form had a series field. Both forms now have one
      (`components/ui/SeriesSelect.tsx`), prefilled from the query string, so a season can also
      be moved between series from its edit page.
      **Detail pages had no way back up** — TV and anime seasons now carry a breadcrumb showing
      Universe › Series › Title, with each level linked.
      **Shipped.**

- [x] **Phase 3 of the hierarchy work** — books gained Universe → Series → Book plus standalone,
      same shape as anime. Migration `006` has no backfill: books never had a `seriesName`, so
      every existing book stays standalone until filed by hand. The book form gained the shared
      series picker, and the detail page a Universe › Series › Title breadcrumb.
      Also removed the dead `/api/tv-series` route, twin of the `anime-series` one deleted in
      Phase 2. **Shipped.**

- [x] **Phase 4 of the hierarchy work** — movies gained Universe → Movie. Two levels, not
      three: a franchise *is* the universe, so films sit directly inside it and the main page
      has two buckets rather than three. Migration `007`, no backfill. Films inside a universe
      list in release-year order, since that is how a franchise is watched.
      The shared picker was generalised from `SeriesSelect` to `HierarchySelect` (and
      `lib/series-options.ts` to `lib/hierarchy-options.ts`) so movies can pick a universe
      with the same control the other three use for a series.
      **Shipped.**

- [x] **Attach an existing entry to its parent.** You could only ever *create* a new series
      inside a universe, never file one you already had, and the series edit form had no
      universe field at all. **No migration** — every route already accepted its parent key on
      PATCH with 404/409 guards; nothing sent it. Added `components/ui/AttachExistingButton.tsx`
      on the three universe pages, the three series pages and the movie universe page, plus a
      Universe field on `HierarchyForm` for the three series edit and new pages. Three real
      bugs fixed on the way: the 409 rendered `A series named "undefined" already exists here`
      whenever the request carried no name (which is every move); the four leaf forms never
      called `router.refresh()`, so a series you moved something *out of* still listed it; and
      standalone entries sorted last in every picker, because Postgres puts NULLs last and
      Prisma cannot override that on a relation `orderBy`.

- [x] **Migrations 002–007 confirmed applied, and the hierarchy work deployed.** Confirmed by a
      read-only preflight query rather than assumed: 14 table/column checks plus the four status
      enums, all clean. Locally the four scripts were replayed in order onto the pre-deploy
      schema and `prisma migrate diff` came back empty, proving the chain produces exactly the
      schema the code expects. Merged fast-forward into `claude/repository-overview-FcVyQ`
      (`67e4641..e3cef41`) — no divergence, no conflicts.

- [x] **Migration `008` — the dead `seriesName` columns dropped.** The user confirmed the
      backfilled TV and anime series look right. `seriesName` is out of `schema.prisma` and the
      four TV/anime API routes, and `008-drop-series-name.sql` drops both columns behind a guard
      that aborts if any row still has a name but no `seriesId`. **This is the first migration
      whose run order is reversed** — a removal has to follow the code that stopped using the
      column, because Prisma names every column explicitly in its SELECTs. Verified by running
      one build of the new code against the same database before *and* after the drop: pages,
      creates and edits all fine in both states.

- [x] **Season is picked, not typed into the title.** `TvShow.seasonNumber` / `Anime.seasonNumber`
      (migration `009`, additive). Opening "Add Season" from a series preselects the next unused
      number and prefills the title as "{Series} Season {n}" — nothing to type — but a title the
      user writes themselves is never overwritten, guarded by a `titleDirty` flag that means
      "the user typed this", not "a title exists". Seasons inside a series now order by number
      (nulls last) instead of by insertion. Season badge on cards and detail pages.
      `Anime.season` is the AIRING enum and untouched; its form label became **"Aired"** so two
      controls are never both called "Season". Added `NumberSelectField` to `components/ui/form.tsx`
      rather than making the season a seventh copy of the `timesRewatched` select.
      **`010` is a read-only dry run** for parsing seasons out of existing titles — it must be
      reviewed before a backfill is written, because "Stranger Things 4" and "Steins;Gate 0" are
      indistinguishable from real suffixes by shape.
      The dry run came back clean — 16 rows, all the safe "Season N" pattern, no false
      positives — so `011` backfills them. Two findings from the real data: titles use a
      **`Show | Season N`** separator, which the prefill now reproduces; and
      "Supernatural | Season 4 " carried a **trailing space** that defeated the anchored match
      and hid it among its seven siblings, so `011` trims before matching. Titles are **not**
      stripped: that format is the user's, and the season number is stored alongside it.


- [x] **Events became reusable modules.** An `EventModule` is a name plus its hours
      ("Sat vocab study 00:00–01:00"); days are built by placing modules, and editing a module
      updates every day it is in. Migration `013` converts every existing `DayActivity`,
      **merging identical ones into one shared module** — 8 activities across 3 days became 5
      modules with each day keeping exactly the events it had.
      `DayActivity` is deliberately NOT dropped: it is the only surviving copy of the
      pre-conversion timetables and makes the change reversible. A later migration removes it,
      and per the direction rule that one runs *after* the deploy that stops reading it.

- [x] **Calendar and tasks removed.** Days, day plans, dealing, school terms, days off and
      calendar-driven tasks are gone, along with the 50%-of-the-hours bar and extinguished days.
      Modules survive without hours: a module is a title plus the 1–3 stats it trains. You study
      by starting a session and picking one; stopping pays one XP per whole minute to each of its
      stats. No module rolls three at random, for one-off things. `/tasks` and `/calendar` were
      folded into one **Study** section — sessions, modules, stats, APs and SAT vocabulary — so
      the portal is four cards and "study" means one thing. Migration `019` converts every worked
      task into a study session: **no XP and no study time was lost**, proven by before/after
      totals on a seeded copy of the old schema.

- [x] **Daily review** — `/study/review` (any date, prev/next) and the same as JSON at
      `GET /api/study/review`: time per module, XP and level-ups, streak, AP units ticked, SAT
      questions answered with the words that went to To Review. Day boundaries go through
      `todayKey`, so 00:30 in Istanbul counts for that day, not the previous UTC one — proven by
      a mutation test that swaps in UTC and fails. The endpoint also accepts
      `Authorization: Bearer <REPORT_TOKEN>` for exactly that path and GET only; unset or under
      32 chars it fails closed (verified end to end, including the literal string "undefined").
- [x] **Nightly review routine** `trig_01CmCeMSpvvCU2xYoyRyNjQy` — `15 20 * * *` UTC = 23:15
      Istanbul (UTC+3 year-round, no DST). Fresh session per night, push notification on. It
      curls the JSON and writes the report; if setup is missing it says exactly what, and never
      invents numbers. No connectors — it needs none. Environment `env_01ChuErCg6LBHyTA3T7HcGXZ`.

- [x] **MyPortal Handbook** (Claude Doc, the user's reference) —
      https://claude.ai/code/artifact/a0b04b43-3225-436e-9296-1072eeff057d — rewritten 2026-09-24
      for the current app: Calendar/Tasks/Working a task/Free study sections removed; new Study,
      SAT vocabulary and Daily review sections; Stats, At a glance and environment table corrected
      (it listed `NEXT_PUBLIC_APP_TIMEZONE`, which no code reads — the zone is fixed in
      `lib/dates.ts`). 2026-10-02 (rev 28): TMDB movie import paragraphs under Library, and
      `COMICVINE_API_KEY` / `TMDB_API_KEY` rows in the environment table. Rev 30: TV import, episode buttons and time-watched paragraphs. Rev 31: anime import paragraphs and the `MAL_CLIENT_ID` row. Rev 32: "Look" paragraph + table of the five themes under At a glance. Rev 34: Self Care (Diet + Wardrobe). Rev 36: Diet ticks and water; the other looks archived. Rev 37: the phone widgets. Rev 38: "On the home screen" (the Diet app) replaces them. Rev 42: Diet meal choices (skip, ate more, the rest of today evening out, 041).
      **Update it whenever a section's behaviour changes.**

- [x] **Weekly study goals** — an overall target in hours and one per module, all set inline in
      the Study page's This week box: every studyable module has its own row there, with "Set goal"
      when it has none (also editable on the Modules page). Progress bars on the Study page, a "2h / 5h this
      week" line on each module card, and a Weekly goals block in the daily review and the 23:15
      report. Per-day need counts today and rounds up, so it never under-asks — a property test
      checks that over every day of a week. Verified over HTTP against Postgres: every bad input
      refused (0, negative, over 168h, a sliver, a string), clearing works, and progress matched
      SQL including a running session.

- [x] **Comics: writer, artist and release date removed** — from the forms, the pages, the API and
      the schema (`ComicTitle.author`/`artist`, `ComicIssue.releaseDate`). All three were nullable,
      so the new code runs fine against a database that still has them: verified that every comics
      page renders with none of the old values leaking, and a stale client still sending them is
      accepted with the fields ignored.

- [x] **Soft Club, guideline pass** (asked 2026-10-19: only restyle Soft Club, follow the new
      doc and reference images, then correct the look's mistakes). Standing rule is in `AGENTS.md`.
      What was wrong, against `docs/design/soft-club.md`:
      - `tracking-wider` labels (study, flashcards, quick tests, APs) stayed bold caps with no
        brackets. "TOTAL LEVEL" / "LEVEL" were caps in the text, so the label rule never saw them.
      - Levels, scores, the stopwatch and the expense amount are figures but only `text-2xl` was
        LED. The word under test was a bold centred headline.
      - Sign-in and the missing page were a centred icon badge.
      - `divide-x` columns had no dotted rule (Bowienet's are vertical). Detail cells were centred.
      - Checks inherited a transparent border. Disabled controls kept their glow. Cover hover
        zoomed. Shopping stations bounced in. Selection was a lime fill. Header dots kept a hole
        for a target that, beside a sidebar, sits in the menu. Season chips were hard dark pills.
      Label contrast (cyan at 2.9:1) is still the owner's call, as the guideline says.
      On `cursor/soft-club-guideline-a2c6`.

## Next

- [x] **SAT word list: search** (user, 2026-12-10, iPad screenshot of `/study/sat-vocab/words`:
      "can you add a search function for this wordlist"). A search box in the "In the list" header
      (the shared `SearchInput`); the list filters in the browser — all ~1,000 words are on the
      page already, so no API. `searchWords` in `lib/vocab.ts`: word or any meaning, case and
      accents ignored ("facade" finds façade), words starting with it first, then words containing
      it, then words found only by a meaning; "n of N words" while searching, a note when nothing
      matches. 18 new assertions in test-vocab (590). Checked in Chromium 1194×834 and 390 on
      Soft Club against the built-in list (991 words locally): aba / facade / lessen / CLICHE /
      no match / cleared, no sideways scroll, no console errors. No migration. On `main`
      (658d330), deployed.

- [x] **Security hardening** (user, 2026-12-09: "what can we do to increase the security of the
      site" → "do the things you can do"). (1) Next 16.3.1 → 16.4.6 (19 advisories, 6 critical,
      several in the public `/_next/image`) and `npm audit fix`; Prisma CLI, client and adapter
      aligned at 7.10.1. Left: `effect` ReDoS inside the Prisma CLI (build tool only; the fix is a
      downgrade to Prisma 6). (2) Login `?from=/\evil.com` / `/<tab>/evil.com` sent you off the site
      after a right password → the login page uses `normalizePath`. (3) Login throttle (10 per IP
      per 15 min) counted in `LoginAttempt` (045) instead of per-instance memory, which it falls back
      to until 045 runs. (4) Password compared with `sameSecret` (digests, no early exit), shared
      with the tokens. (7) CSP `frame-ancestors 'none'; object-src 'none'; base-uri 'self';
      form-action 'self'`. (8) Proxy refuses a write whose `Origin` isn't the host (`crossSiteWrite`,
      403); no `Origin` (widgets, friend's server) goes on to the token checks. Checked: 56 session
      + 168 back-nav assertions, production build on the local DB — cross-site/`null` Origin 403,
      same-site writes and no-Origin token calls unchanged, throttle 429 on the 11th try in both
      modes, survives a restart, exactly 10 under 20 parallel tries, a right password clears it;
      045 twice + `migrate diff` empty; `fresh-install.sql` builds (48 tables, all RLS); Chromium:
      the three redirect tricks land on /library, `from=/study/tasks` kept, 10 pages 200, rating a
      flashcard sends Origin and saves, framing refused, no other CSP messages. Not done (bigger
      or the owner's call): sign out everywhere, passkeys/2FA, a strict nonce CSP.
      On `main` (bff10a8), deployed; live on www.sadwankel.site: CSP served, cross-site and
      `Origin: null` writes 403, same-site login and the widget token path unchanged.

- [x] **Flashcards page on Soft Club** (user, 2026-12-09, iPad screenshot of a running "sat
      vocabulary practice" session on the SAT flashcards: "şurası düzgün gözükmüyo"). What was
      wrong: on the navy running panel "Stop and bank it" was a near-white capsule with dark ink
      on navy (unreadable); the WIS/DEX chips faded out into the navy with the end of their
      word; the card's answer strip was a separate white bar inside the band, cutting the
      buttons' glow at its sides; Hard (gray-600) and Easy (sky-600) had no glow. Fix, Soft Club
      section of `app/themes.css` only: a capsule on `.bg-gray-900` is lit from within with light
      ink; a stat chip there keeps its fill; `.theme-card-actions` (new hook on the two action
      strips in `Flashcards.tsx`) has no bar of its own and its card lets the glow out; sky-600 and
      gray-600 join the glow list. Same running panel on `/study` gets the fix too. Checked in
      Chromium 1194×834 and 390 (card hidden/shown, running panel on both pages). No migration.
      On `main` (56e7f2c), deployed.

- [x] **Skin care: the routine's 8 Dec revision** (user sent the updated "Agahın Cilt Bakım Rutini",
      "some changes in skin care"). Diff vs the first version: purchases spread over odd weeks
      (1: foaming cleanser + body lotion, which goes on the face too until week 5; 3: sunscreen +
      SA body wash; 5: SA, PM only if the lotion is heavy; 7: caffeine + a new sunscreen; 9:
      Retinol B3; 11: R ×3); evening plan shifted two weeks (1–4 empty, 5–6 SA Mon/Thu, 7–8 SA
      M/W/F, 9–10 + R Tue/Sat, 11+ full); new "prices and trusted sellers" section; OneBlade "you
      have it". In `lib/skin-care.ts`: `STEP_FROM` (sunscreen and body wash week 3, caffeine week
      7), face moisturiser = the body lotion until `PM_DECISION_WEEK` 5, then "lotion or PM";
      `START_SCHEDULE` is now {buy, cost [low, high] TL, starts}; `PRICES` + notes. Skin Care page:
      "Buy this week … — ~₺…. Starting: …" banner, a "Prices and where to buy" section (seller
      links, backup, tr-TR ₺ like Finances; open before the routine starts), the schedule rows
      with what to buy. Tick keys unchanged (none stored yet: starts 14 Dec). test-skin-care
      rewritten to the new tables (11,659 checks). Checked in Chromium 1180/390 (weeks 1, 3, 5, 7,
      9, 11 and the portal on 14 Dec). No migration. On `main` (4fc8866), deployed.

- [x] **Portal day: wash loads and weekly study goals** (user, 2026-12-08, iPad screenshot of the
      portal: "bu takvim yerinde ilk atılabilecek çamaşır grupları olabilir, en altta haftalık ders
      çalışma hedefleri"). Today: "Wash loads" — the first 3 loads with something due, in
      `planWashLoads` order, each its colour pile · programme · °C and "n of m due: names", "+N more"
      linking to the wardrobe's loads view; "Nothing due a wash." when none; hidden with no
      garments. Replaces the "N to wash now" line (`Agenda.washNow` → `wash`). Foot, every day:
      "Weekly study goals" — overall + each module with a goal, time studied that week up to that
      day, bar and pace line (as the daily review). `COLOR_LABELS`/`COLOR_SWATCH`/`colorOf`/
      `METHOD_LABELS` exported from WashGroupsView. Display only, no migration. Checked in Chromium
      390/1180/1366/1920 (today, 7 and 14 Dec, no goals, nothing due). On `main` (e6d8872), deployed.

- [x] **December diet plan** (user, 2026-12-08: "Aralık Beslenme Planı", "diet icin"): 8–31 Dec
      in `lib/meal-plans/2026-12.ts`, registered in `MEAL_PLANS`. Built from the plan's tables: each
      day is its kind's budget row (no breakfast; gym Mon/Wed/Fri 1,935, rest weekday 1,810,
      weekend 1,765) with that day's dishes, and the weekly snack table's 11:00/16:00/21:00 rows.
      Protein per meal is a stated split of the plan's day figure (snack 6, lunch 40, dinner 30,
      ½ side +3 → 123–129 g). 29–30 Dec 300 ml SEK (+40 kcal, +6 g); 8 Dec lunch ("—") keeps the
      budget row. No at-home day → `MealPlan.home` optional (DayTracker, tickableMeals,
      balanceDay guarded); no water goal → November's 2.5/3 L carried over. test-meal-plan: the
      ±50-of-target rule is Oct/Nov's only; December checks its budget rows, shake timing, SEK,
      snack days. Checked in Chromium 1180/390 (8, 9, 12, 29 Dec; Nov at-home still shows; portal);
      tick round-trip on 8 Dec. No migration. On `main` (d6f9dfe), deployed.
      *Not done, worth knowing:* December rows carry no per-dish kcal, so "ate more" on a December
      day can only trim the 11:00 fruit (Tue/Thu) — the soup/side trims key on menu brackets. Skips
      still rebalance with add-ons.

- [x] **Media exchange: a queue, and three times the time** (user, 2026-11-11: "birden fazla
      gonderebilelim, siraya girsin; timer 3 katı her şey için; ekranda en son gönderilen ilk;
      hepsinin süresi aynı anda çalışsın"). One-open rule gone from send and inbox (50 unfinished
      each way is only a guard). Allowance ×3: 3 days per hour rounded up, 6–180, 21 unknown;
      items already stored keep their deadline. Portal: every open item newest first, each its own
      timer and Finished button; Send something always there; last three the friend finished.
      `docs/cursor-media-exchange.md` regenerated with a "changes since the first version" section
      for the friend; `docs/cursor-media-exchange-update.md` is the update alone (user asked for it). Checked: 5,236 assertions (incl. ×3 of the old rule at every length), two
      production builds over HTTP (three sends in a row → three queued on the other side at 9 / 36
      / 9 days, finishing the middle one marks only it), Chromium at 1180/390 on Soft Club (no
      sideways scroll, no page errors), lint, typecheck, `npm test`, `next build`.

- [x] **Media exchange with a friend's site** (user, 2026-11-11: send each other media from the
      portal, a timer by length as a reminder, "finished" goes back so the next can be sent). On the
      portal, above the sections: **from {friend}** (cover, details, note, LED countdown + bar,
      Finished it) and **to {friend}** (their countdown while open; else Send something → type,
      search TMDB / MyAnimeList / Google Books, pick, note, send). One open each way. Deadline =
      1 h/day rounded up, 2–60 days, 7 unknown; worked out by the receiving site. Details are read
      fresh from the catalogue on the server, never from the browser. `MediaShare` (042), routes
      under `/api/exchange/*`; the friend's two calls (`inbox`, `inbox/{id}/finished`) pass the
      proxy on `EXCHANGE_TOKEN` and re-check it in the handler. Unreached friend: a send is rolled
      back (502, no row left); a finish is saved and the portal offers "Tell them again". Protocol
      and setup: `docs/media-exchange.md`. Checked: 1,804 assertions in `test-media-share.mjs`;
      042 twice on Postgres 16 (+ `fresh-install.sql` on blank DBs, `migrate diff` empty, RLS on);
      two production builds talking to each other over HTTP with stubbed TMDB/MAL (send, the
      one-open block, both directions, finish → sender unblocked, friend down on finish then retry,
      friend down on send, token on any other path, session cookie on inbox, before-042 503);
      Chromium on Soft Club at 1180/390 (no sideways scroll; only console errors are Vercel
      speed-insights, local only); lint, typecheck, `npm test`, `next build`. Not checked: the
      "no friend set" text in a browser, Google Books search (quota), real TMDB/MAL. No synopsis
      is sent (the parsers don't read one); the item links to its catalogue page.

- [x] **Diet: "didn't / won't eat it" and "ate more", with the rest of today rebalancing** (user,
      2026-11-05: "select it like i did this / i didnt do this / wont do this … the diet should
      update itself to include more/less"; picked: skip + ate more/extra; rest of today only).
      The tick is still "ate it"; ⋯ on a meal opens "Didn't / won't eat it" and "Ate more" (bread,
      sütlaç, dessert, pastry, seconds of the main at its menu kcal, or any kcal). `lib/meal-adjust.ts`
      (pure): each meal's add-ons (½/1 scoop whey, a yoğurt, ½/1 portion of rice, the day's soup, a
      snack-table yoğurt + fruit, a slice of peynir) and trims (shake without the 3ü1, no salad oil,
      fruit, a rice/pasta side, ayran, soup — never the main, the yogurt or the whey), read from the
      row text. When the day is >50 kcal off, every combination of the open meals' changes is tried
      (a few thousand at most) and the best kept: within ±50, then protein (made up / least lost),
      fewest changes, cheapest trims; never carries the day >50 past the plan. Skipping the gym row
      on a gym day makes the goal the rest day's (−200). Marking an at-home row follows the at-home
      day. An eaten meal keeps the changes it was eaten with. Note on the page: what moved, and
      where the day ends if it can't be evened out (amber under 1,700). Tomorrow is untouched.
      `MealCheck` gains `status` / `changes` / `extras` (041); before 041, reads fall back and plain
      ticks still work (raw insert — Prisma writes every defaulted column), skip/extras answer 503.
      PUT takes `{status, changes, extras}` (changes checked against the meal's own options) and
      the old `{checked}` (widgets, ticks already queued on phones). Queue and saved days carry
      states; old saved days/ticks are read as eaten. Checked: 3,115 assertions in
      `test-meal-adjust.mjs` (every day × every meal skipped / +400), queue tests, local Postgres
      16 before and after 041 (twice; `migrate diff` empty; old rows → ate), the API over HTTP
      (validation, auth, future day, unknown meal), Chromium at 390/1180 on Soft Club (skip, tick
      with add-ons, extras, reload, offline queue then sync; no console errors, no sideways
      scroll), lint, typecheck, `npm test`, `next build`. Handbook rev 42.

- [x] **Floating back button** (asked 2026-10-25). One control in the root layout
      (`components/layout/FloatingBackButton.tsx`), fixed bottom-right, shown once a long page
      has scrolled past the arrow at the top. `lib/back-nav.ts` steps back through this tab's
      pages (`router.back`) and otherwise goes where that page's own arrow goes — a series when
      `?seriesId=` says so, this month from the expense logger, the portal from a section. It
      does not leave the site, and it skips `/finances` and `/wardrobe` (both redirect back).
      Hidden on short pages and while a drawer or sheet is open. Soft Club uses the existing
      capsule; the "Go back" tip is pale film in `#17609f`.
- [x] **Study planner** (2026-10-25) — `/study/tasks`, linked from the Study menu, with a due-today line on the Study page once the tables exist. Quick add is a title and a date; Details adds the description, subject, category, time, priority, status, tags and steps. Subjects and categories are separate (a course vs homework / exam / revision); the seven defaults are seeded only while no category exists. Views: Today, the next 7 days, Overdue, All, No date, Done, plus a week strip that opens one day. Open vs finished, and filters for subject, category, priority, status and tag, combine. Search is the title and the description. Sort is deadline, priority, newest or A to Z. The four figures and the bar are counted from the tasks. Finishing a task stamps `completedAt` once; leaving Completed clears it. A date with no time lasts the Istanbul day; a time is overdue the minute after it. No reminder is scheduled — overdue and today are highlighted. Deleting a subject or category unfiles the task. Checked: 111 unit assertions, migration 039 twice against Postgres (`migrate diff` empty, a rename survived the re-run, RLS on all four tables), the API over HTTP (auth, validation, stamp, steps, unfile), and Chromium on Soft Club at 1180 and 390 (create, edit, tick, filter, delete, reload, no sideways scroll, 0 animations under reduced motion). Handbook not updated — it lives outside the repo.
- [x] **Diet as a home-screen app, like the expense logger** (user, 2026-10-22: "i dont think
      scriptables is the way, lets do the shortcut we did in finance"). The site is blocked on the
      school Wi-Fi (maybe the dorm's too), so it works offline:
      - its own install: `public/diet.webmanifest` (start `/self-care`, "Diet") + `icons/diet-*.png`
        (the salad glyph drawn like the expense wallet), linked from the Self Care layout with its own
        Apple title; public in `proxy.ts`. The expense logger keeps its own (checked in the head).
      - `sw.js` v2 precaches `/self-care` too, falls back per section, and gives `/self-care` and
        `/finances/log` 4 s before showing the cached copy (only those two: they know a copy when
        they see one; other pages keep waiting, as before)
      - `lib/diet-queue.ts`: ticks and water made without the site go to IndexedDB and are sent on
        the next foreground (load, focus, visible, `online`), chained like the expense queue; water
        carries a client id (`POST /api/self-care/water` takes `id`, a replay is 200 not a second
        row); a tick sent online drops any older queued tick of that meal
      - `DietDay`: a page older than 5 min came from the cache, so it shows the asked day (or today)
        from the bundled plan with the day's last confirmed state + the queue; reopening on a new
        day reloads. Dates spelled out by hand: Node's and the browser's Intl differ by a comma,
        which broke hydration (React #418) — caught in testing
      Checked in Chromium (390, Soft Club) against Postgres, with the page's address hanging and
      everything else refused: cached page in 4.0 s; 2 ticks + 500 ml queued, 330 ml taken back
      before sending; DB empty; reopened still blocked, queue intact; unblocked → DB has both ticks
      and one 500, a second sync adds nothing, a fresh load shows them; next morning still blocked,
      Thursday's cached page shows Friday's plan. Expense logger still opens offline. No page
      errors. 12 overlay tests.
      2026-10-22, user (iPad, school Wi-Fi, screenshot): "it redirected me to expense logger".
      Cause, reproduced in Chromium: the Diet app shares the Expenses app's offline helper, still
      v1 (it can only update by reaching the site, which the school blocks), and v1 falls back to
      `/finances/log` for any page it hasn't saved. One open on a network that reaches the site
      installs v2, and Diet then opens on the blocked network. Found on the way: v2 deleted v1's
      saved build files, so pages opened offline right after the update couldn't run (a tick did
      nothing — the expense logger too). Now build files are never dropped (content-hashed; only
      old `shell-*` caches go). Checked v1 → new and the earlier live v2 → new: offline, Diet queues
      a tick and Expenses queues an expense.
- [x] **Diet as phone widgets (Scriptable)** (user, 2026-10-22: "i want the diet tab to be a widget where
      can i check off and see meals and as a separate widget log water i installed scriptable").
      `scriptable/Diet.js` (large: today's meals with ticks and kcal eaten; medium: the next three
      still to eat; small: kcal and the next meal) and `scriptable/Water.js` (small: litres of the
      goal, with a bar). Scriptable widgets can't run code on tap — a tap opens the app — and iOS
      decides when they redraw (no in-script reload; `refreshAfterDate` asks for 5 min). So a tapped
      meal is ticked in the app and the day's checklist (UITable) opens to tick more; a tap on Water
      asks +250 / +500 / another amount until Done. Setup in `scriptable/README.md`.
      Auth: `WIDGET_TOKEN` bearer, same fail-closed check as REPORT_TOKEN, for exactly
      `WIDGET_ROUTES` (`lib/session.ts`): `GET /api/self-care/day` (new), `PUT /api/self-care/meals`,
      `POST /api/self-care/water` — not the password, since Scriptable's Keychain is shared by every
      script. The script makes the token on first run (2 UUIDs, 64 hex), copies it, and stops until
      Vercel has it; a refused token offers to change it. Checked: the token's scope over HTTP
      (DELETE water, other APIs, pages, wrong / no token → refused; 15 assertions in
      test-report-token), and both scripts run end to end in Node against a stand-in for
      Scriptable's API and the local server (`/tmp` harness, not committed): setup, refused token,
      large / medium / small widgets, a widget tap ticking a meal + a checklist tap, untick, a
      stale row, water +250 / "abc" refused / 330 (DB +580 ml), site unreachable. Every property
      used was checked against docs.scriptable.app. **Not seen on a real phone** — see Blocked.
      2026-10-22, user: "i added the WIDGET_TOKEN but doesnt work". Found: no deploy since the last
      push (07:47 UTC) — Vercel only gives new env vars to deployments made after them — and two
      script gaps: a problem widget (not connected / refused) set no tap, so a tap only opened
      Scriptable; and "refused" didn't say which side was wrong. Now a refused widget token gets
      why (`widgetTokenRefusal`: the site has none vs. the two differ), the scripts show it with the
      phone token's first 6 / last 4 to compare with Vercel, and a problem widget runs its script.
      After the push deployed, the live site has the token (probe → "doesn't match").
      Then the user: "it says couldnt reach site". The live site answers a Scriptable-like request in
      ~1.3 s with JSON, so it's the phone side — but the scripts hid the cause: `loadJSON` failing
      for any reason became "Couldn't reach the site" with no detail. Now `loadString` (fails only
      with no answer at all) + JSON.parse, and the message carries iOS's own reason, or the status
      and the start of a non-JSON page. Then the user (iPad, 13:28 on a school day): "the site is
      banned on school wifi" — that is the cause: the school network blocks the domain, so Scriptable
      gets no answer there. Nothing in the script needed changing. Not built: a way round the
      school's filter. Offered, not built: show the last day fetched when the site can't be reached.
- [x] **Diet: tick meals off, log water** (user, 2026-10-22: "add checkboxes to meals so i keep track
      and add a water intaker where i can enter how much i drank and it count towards todays goal").
      Every meal row on today and earlier days is a checkbox (the at-home rows too, on the days that
      offer them); the tiles count up — kcal and protein from the ticked meals against the day's
      plan, water against its goal (2.5 / 3 L), each with a bar. Water: +250 / +500 ml or a typed
      amount (1–3,000 ml), each entry a chip with its time and ✕. A day ahead shows the plan only.
      `MealCheck` (date + row label; `home:` for the at-home rows) and `WaterIntake` (one row per
      entry): migration 038, RLS on, verified twice on the local copy + `migrate diff` empty. Before
      038 runs the page still shows the plan, with a line saying what waits for it (P2021 caught in
      `dayTracking`; checked by renaming the tables). `PUT /api/self-care/meals` sets a tick (repeat
      is a no-op); `POST /api/self-care/water`, `DELETE /api/self-care/water/[id]`. Refused with 400:
      a day ahead, a meal the day's plan lacks (incl. `home:` on a cafeteria weekday), a bad date,
      0 / 3,001 / 1.5 / "500" ml; a gone entry is 404; no session 401 — all checked over HTTP with the
      rows checked in Postgres. In Chromium (Soft Club, 1180 + 390): ticks and water update the tiles
      at once (741 kcal = 368 + 373; 0.83 L = 500 + 330), survive a reload, tomorrow has no boxes,
      no sideways scroll, no console errors, 0 animations under reduced motion. Ticks are optimistic
      and roll back with a message if the save fails; a second tap waits for the first.
      Handbook rev 36. 038 run by the user (2026-10-22).
- [x] **Self Care section** (user, 2026-10-22: "Wardrobe isn't a standalone section from now on, it is
      a tab under Self Care"; plus a diet tab showing *today's* meals from their monthly plan; they
      send a new plan each month). `/self-care` is the Diet tab (as `/study` is Study): the day's
      kcal / protein / water, the day's note, its meals, prev / next / Today (`?date=`; a bad date
      is today), a folded "Weekends at home" on weekends and the bank holiday, and the plan's
      rules, folded. A day with no plan says so and links the plans there are. Wardrobe moved to
      `/self-care/wardrobe` (`git mv`, links updated); `/wardrobe/*` 307-redirects there
      (next.config); `/api/wardrobe` unchanged. Portal tile Wardrobe → Self Care.
      Plans are in the repo, no migration: `lib/meal-plan.ts` + `lib/meal-plans/2026-10.ts`
      (22–31 Oct, "October Cut Plan: Day by Day" as updated 22 Oct). **Next month:** transcribe the
      new plan into `lib/meal-plans/YYYY-MM.ts`, add it to `MEAL_PLANS`, run
      `scripts/test-meal-plan.mjs` — it checks each total against the meals (protein may be 1 g
      off, as in the plan itself: Sun 25, Wed 28, home), each meal against its bracketed dishes, no
      missing day, and October's gym days on Mon/Wed/Fri (190 checks; two planted typos caught).
      Checked on a production build against Postgres in Chromium: five looks at 1180 and 390, no
      sideways scroll, no console errors besides Speed Insights, 0 animations under reduced
      motion; portal tile → today, next → "Tomorrow's meals", wardrobe add → edit → delete on the
      new paths (database checked). Handbook rev 34: Wardrobe chapter became Self Care (Diet + Wardrobe).
- [x] **Books: change a book's edition after importing** (user, 2026-10-20: "after you import a book
      you can't import a different edition of it"; they had imported a 544-page "Mistborn: Mistborn
      Book One"). Book page → "Change edition" opens the picker for that book (search, ISBN or a
      Google Books link); "Use this edition" sends `replace: true` with `bookId` to the import route.
      linkBook then swaps googleBooksId, pages, cover, publisher and the title it was picked under;
      status/owned/Kindle/rating/notes/series stay, and so do an uploaded (Supabase) cover and the
      page you're on (`pagesReadOnNewEdition`: kept, capped below the new length; finished stays
      finished). Refused: another author's book (400), an edition with <2 pages. Publisher follows
      the new edition even when null. (Review of ca89a3c found the cover overwrite, the rescaling
      and the other-author case; the client half of that review never ran — checked by hand in
      Chromium instead: in-place refresh, 409 shown, hand-added books unchanged.) 2026-10-21, user:
      "change edition doesn't work" — with a second book of the same title in the library (their first
      import), the search row holding the wanted edition said "Already <title>" and had no Choose.
      Replace mode no longer blocks title matches (only an exact edition clash, 409 from the server).
      Reproduced and fixed on a production build (`next build && next start`). Checked on the local app:
      a read, Kindle "Mistborn: Mistborn Book One" (647p Gollancz) → 2006 Tor → "Mistborn: The
      Final Empire", 541p, Macmillan, purple cover, still read (541/541), still Kindle.
      Idea, not done: stored covers are still zoom=1 (128px, soft on the book page); the picker's
      `fife=w400-h600` jacket would be sharp there too.
- [x] **Books: "Hero of Ages under Book One", wrong page count, can't tell editions apart** (user,
      2026-10-20, live screenshots). (1) A bare "Mistborn: Mistborn Book One" was guessed into the
      series' earliest book in the list — The Hero of Ages (2008) when The Final Empire's early
      listings were missing. Now: a book some listing numbers otherwise ("Book Three") is never the
      guess, and a guess needs the bare listing's length to fit; else it stays its own row. The
      picker looks up page counts of up to 4 series-only listings so they can be placed (`seriesOnly`).
      (2) The flow's large cover was zoom=2, which for previewable books is a scan of page one — the
      2006 hardcover showed a plain Tor title page, not its purple jacket. Now zoom=1 + `fife=w400-h600`
      (real jacket, ~400×600). (3) Counts: the list says 542, Google's page and the import 541; the
      picker now confirms the centred edition with volumes.get (`pagesState: "checked"`), an ISBN
      search's exact listing too. (4) The caption shows the ISBN; an eBook row says "eBook".
      Checked in Chromium (Soft Club) against recorded real answers: "mistborn" → Final Empire →
      "Print · Macmillan · 2006 · 541 pages / Edition 2 of 5 · ISBN 9780765311788", purple cover.
      Review (6 agents) fixes: the edition search returns `elsewhere` (ids it placed in other books)
      and the picker drops those from the row's editions (a 3-in-1 omnibus rode along); only a
      number that names its series ("Book Three of Mistborn") rules a book out (A Dance with Dragons
      had split in two); confirmed counts update the row too; a failed lookup stays "failed" (asked
      again); no second lookup while one is in flight; counts from volumes.get come marked "checked";
      series-title lookups only for English listings of the same number. Not done: a bilingual
      "El imperio final / The Final Empire" (tagged en) still shows as its own row.
- [x] **Books: the 2006 Tor hardcover of Mistborn can't be found** (user, 2026-10-19, screenshot of
      ISBN 9780765311788 = volume `dlfOfxkm1PoC`; Google calls the publisher "Macmillan"). Cause:
      Google returns it only for author-less queries ("mistborn", "the final empire"), and since
      ~1 Oct 2026 answers every `isbn:`/`intitle:`/`inauthor:` search with 0 (widely reported;
      discuss.google.dev thread 401929, issuetracker 569300353). Fixed: edition queries
      [full+A, rest+A, full, head, rest] (one-part: [full+A, full, series+A]) — 27/31 editions on 6
      books vs 23; live, "mistborn the final empire" → picker shows the 2006 hardcover first.
      ISBN → Open Library title → plain Google queries → the listing with that ISBN (else the book's
      editions; Google's own error if nothing is found). google.com/books/edition/<name>/<id> links
      on any Google domain. Searches retried 12× within 15s, volume lookups 3×; page 2 / `isbn:`
      failures keep page 1; ISBN path fits 60s (52s worst measured). groupEditions: a listing with no
      author joins only when one author's book matches. 3-lens adversarial review (6 agents): 7 real
      findings, all fixed with tests that fail on the old code. `country=US` on every call.
      Not done (worth a look): show the ISBN in the Cover Flow caption (Tor editions all say
      "Macmillan"); "piranesi" ranks an art book above Clarke's novel; a listing titled "Dune. Frank
      Herbert" becomes a row with no editions; the client search fetch has no .catch (a network
      error leaves the spinner); page-count lookups are the biggest quota cost (up to 40 a search).
- [x] **Books: editions from real Google data** (asked 2026-10-19: Portuguese titles, Hero of Ages
      under Book One, "Google Books didn't answer" live; then "only editions with covers").
      Tested with the real key (cloud env has `GOOGLE_BOOKS_API_KEY`; Google needs `country=US` from
      this container — not from Vercel). Found: ~half of requests get a quick 503 → `get` retries
      them (4 pauses) and a 429 once; `inauthor:"Full Name"` returns 0 results always, and
      `inauthor:Sanderson` returns 0 for Hero of Ages → edition queries use plain author words;
      `totalItems` is wrong (says 1, sends 20) → second search page no longer gated on it; at most 20
      per page and an author search has no page 2 → that request is gone; one failed edition query
      no longer fails the rest. Google sends no `seriesInfo` (even `includeNonComicsSeries=true`),
      so the "resolve Book One via seriesInfo" plan is dead. Cover: a small-only cover is a
      300×391 "image not available" at zoom=2 (real at zoom=1) — now detected; editions without a
      cover are left out of the flow, the row's own too (a book with none keeps one card).
      Real responses in `scripts/fixtures/google-books-mistborn.json`. Live: Final Empire 4–5
      editions, Hero of Ages 4, Well of Ascension 4. Not checked in the full app UI (needs the DB).
      Seen, not fixed: "piranesi" ranks an art book above Clarke's novel.
- [x] **Books: editions, third pass** (asked 2026-10-19, live screenshots: "nothing really changed").
      Google's "image not available" placeholder showed as covers — now detected (575×750 / 128×170)
      and the edition dropped or shown at zoom=1; "Mistborn: Mistborn Book One" was its own row — a
      bare series name now joins the series' earliest book; a two-book listing no longer joins either;
      "Mistborn The Final Empire" without a colon matches; study guides dropped; the row's face is the
      usual length, not a 1000-page omnibus. Stand-in reproduction: 10 editions in one flow. Still
      unverified against live Google — the API may simply not return every edition the website lists.
- [x] **Books: editions — English only, covers only, none lost for a page count** (asked 2026-10-19:
      the 2006 Tor hardcover, ISBN 9780765311788, was in no Final Empire flow). Its page count is
      missing from search results and the picker only refilled 12, so it was dropped. Now every
      English edition with a cover is listed; the count is fetched when the flow stops on it (one
      `volumes.get`), Import waits. Untagged listings must have an English title. Reproduced and fixed
      against a stand-in; not checked against live Google (anonymous quota spent).
- [x] **Books: every edition in the Cover Flow** (asked 2026-10-19, with screenshots of Google's
      "Other editions" for The Final Empire). Editions were split into separate books ("The Final
      Empire", "…: Mistborn Book One", the tenth anniversary) and cut to one per page count. Now
      `groupEditions` parses titles (series names, positions, edition dressing, format words, boxed
      sets) and keeps every edition; the picker searches the title and each half by author; covers are
      zoom=2. Checked against a stand-in serving those real listings: all 9 editions in one flow.
      Can't be checked against live Google from here — the anonymous quota is spent.
- [x] **Review of Cursor's changes** (asked 2026-10-19: "it didn't do a good job"). On `main`:
      - Soft Club sign-in (and 404) was jammed in the corner over the data text under a lone icon
        (PR #1) — now a title block set in from the edge. Confirmed on the live site.
      - Edition Cover Flow: a bare "Mistborn" listing grouped the whole series as one book's
        editions (`sharedShortTitles`); Choose now runs an edition search (title + `inauthor:`,
        `/api/books/openlibrary/editions`) and merges it; the flow was rebuilt (lint error, endless
        frame loop, blurry zoom=5 thumbs, empty covers, a tab stop per cover, lost mouse drags).
      - Picking another edition of a book already in the library added it twice (Google ids are
        per edition) — now matched as the same book; ownership boxes hidden for such a book.
      - Quick test's restart control never moved below the question on a phone (`order` in a block).
      - PhoneSheet locked desktop scrolling during an inline confirm.
      Checked in Chromium against Postgres and a Google Books stand-in; import verified in the DB.
      Not changed: `scripts/phone-audit.mjs` needs `playwright-core` (not a dependency) and a
      Chrome path that isn't here — a dev tool, left as is.
- [x] **Books: edition Cover Flow** (asked 2026-10-19: don't list every edition as its own
      search hit). Search stays one row per title. Choose opens a Cover Flow of that title's
      editions (different page counts), then physical / Kindle ownership, then import.
      Notes: `docs/design/how-cover-flow-works.md`. On `main`. No browser check here (no Postgres).
- [x] **Books: Mistborn: The Final Empire missing** (asked 2026-10-19). Google stores the
      title as "Mistborn" and the subtitle as "The Final Empire", so search showed "Mistborn"
      and folded it into other Mistborn books. Subtitle is now part of the title. `langRestrict=en`
      is not sent: it drops books Google tagged `un` and can return nothing. A tagged translation
      is still left out. Search is the first 80 volumes that have a page count. On `main`.
- [x] **Working rules** (asked 2026-10-19). How to change this repo — read first, match the
      surrounding code, keep the diff to the task, verify, and say what was not checked — is
      in `AGENTS.md` under "How to work", so later sessions load it. On `main`.
- [x] **Books: English titles** (asked 2026-10-19: Mistborn came back as "O Império Final").
      Title search asks Google Books for English only, and a tagged translation is dropped
      even when it has more pages. An ISBN still opens that exact edition. On `main`.
- [x] **Books: physical copy and Kindle** (asked 2026-10-19). Add Book can tick “A physical
      copy” and “It on Kindle” before import; new rows save both. The book form has the same
      two boxes. `owned` stays the physical copy; `ownedKindle` is new (037, default false).
      Re-import does not change either. On `main`.
- [x] **Books: paperback page count on every search hit** (asked 2026-10-19, after Vol. 1
      was fixed). The blank-count refetch only covered the closest few titles, so the rest
      of a search still showed Kindle pages. Every paperback the list reports as 0 pages is
      fetched with `volumes.get`. A physical copy wins over a longer Kindle file. On `main`.
- [x] **Books: Google Books only** (asked 2026-10-19: drop Open Library). Add Book searches
      Google Books `/volumes` only; import and "Check Google Books" never call Open Library.
      Hits without a page count are still omitted. Existing `openLibraryId` rows stay and
      match by title+author so a Google Books import does not duplicate them. Search needs
      `GOOGLE_BOOKS_API_KEY` (no OL fallback). Tests: OL matching 92, Google Books 71. On `main`.
- [x] **Books: hide hits with no page count** (asked 2026-10-19: cannot add them to the library).
      Combined search omits a work unless Open Library or Google Books has pages; a page count
      from the other catalogue still shows the row. Add Book no longer lists “No page count”.
      On `main`.
- [x] **Books: search title follows the query's language** (asked 2026-10-19: Mushoku Tensei
      English title came back in Chinese/Japanese). Open Library's work title is 無職転生;
      English lives on the edition. Prefer the edition/Google Books title in the same script
      as the query, list those first, import that title. On `main`.
- [x] **Books: Google Books + no auto-tick** (asked 2026-10-18: Open Library missed a title;
      search ticked every match). Search Open Library and Google Books together; merge by
      title+author; GB-only hits still show (lifted first when they match the query). Results
      start unticked — All/None stay explicit. `Book.googleBooksId` unique (036).
      `GOOGLE_BOOKS_API_KEY` optional: without it GB may 403/429 and search still returns Open
      Library, with a notice. Publisher filled from GB when blank. Importable if either source
      has a page count; search only lists those. Tests: OL 105, GB + combined search 92. On `main`.
      **Needs 036 + the API key** (see Blocked). No browser e2e here (no Postgres).
- [x] **Books from Open Library** (asked 2026-10-18: auto-import like the other library sections).
      Open Library Search API — no key. A work is one book (`Book.openLibraryId` unique, 035).
      "Add Book" searches a title, an author, an ISBN or a work id; tick several (Harry Potter
      lists the seven novels first) into a series you pick, or standalone. Author, page-count
      median, cover; publisher skipped (edition soup); language is yours. Hand-added linked by
      title+author; re-import fills blanks only; "Find / Check Open Library" on the book page.
      Goodreads has no public API.
      **Needs 035 run** (see Blocked). No env var. On `main`.
- [x] **Comics: import a whole run from Comic Vine** — "Add Comic" searches Comic Vine; Import
      creates the comic and every issue (names + covers); "Check for new issues" on an imported comic
      picks up new releases. Read/Owned buttons were already on every issue row. Verified against a
      local stand-in speaking Comic Vine's documented API, over real HTTP and Postgres: a 446-issue
      run in 5 pages; importing over a hand-added comic kept read/owned/rating/your own name and only
      filled blanks; re-import added nothing; a new release was picked up; a double tap made one
      comic; ½/-1/1.1 placed in order, 1.MU and a 1.1/1.10 collision reported; placeholder covers
      refused; missing key → 503 with a plain message, wrong key → plain message, rate limit → 429.
      **Confirmed working on the live site with real Comic Vine data by the user (2026-10-01)**,
      covers included — so `pickImage` finds the real image fields.
      marvelreading.com is out for good: Cloudflare challenge on every non-browser request, and
      robots.txt disallows ClaudeBot.
- [x] **Movies: auto-log from TMDB** (asked 2026-10-02). IMDb ruled out — its Conditions of Use forbid
      "robots, screen scraping, or similar data gathering" without written consent, and it has no public
      API; TMDB gives each film's IMDb id, so the detail page links to IMDb. "Add Movie" (from a universe
      it aims at that universe) searches films, collections and keyword tags; a collection/tag opens a
      preview with checkboxes in release order → import up to 100 with director(s), studio, runtime,
      year, language, poster. Re-import only fills blanks; standalone films move in; films in another
      universe stay and are reported. One-tap Watched toggle on every card. TMDB notice + logo shown.
      Verified against a local stand-in speaking TMDB's documented API, over real HTTP + Postgres and in
      Chromium: 45-film tag → 44 added + 1 reported, max 6 requests in flight, re-import changed no row;
      hand-added film linked keeping status/rating/runtime/notes; Thor before Captain America on the
      universe page; double tap → one row; v3 key and v4 token both work; no key 503, bad key, rate
      limit 429, TMDB down — all plain messages, key never in them; mirror-covers skips TMDB posters.
      Migrations: 023 idempotent, drift empty; 024 errors (deletes nothing) before 023, wipes after,
      and skips once anything is imported. **Confirmed working on the live site by the user (2026-10-02)** — 023 and 024 run, `TMDB_API_KEY` set.
- [x] **TV shows from TMDB** (asked 2026-10-02: "same as movies, first delete everything, then
      import; also total hours watched like the other sections"). A show → a series, every numbered
      season → a row ("Name | Season N") with episodes, runtime (average of its episodes), year,
      poster, creator, network; keyword tags import several shows at once; "Watched" marks aired
      episodes only. Re-import / "Check for new seasons" adds seasons, raises episode counts, fills
      blanks. −/+/All episode buttons on season cards. Time watched on the TV page (the old `TvStats`
      that computed it was never rendered — deleted), universe and series headers.
      Verified against a local TMDB stand-in, over real HTTP + Postgres and in Chromium: specials
      skipped; 36-season show fetched in 3 calls (1 + 20 + 16 appended); two "The Office" told apart
      by year; hand-made series linked keeping your title/watched/runtime; standalone moved in, other
      universe left; airing season gained an episode and went Completed → Watching; a season announced
      undated got its year once dated (found and fixed: it took the show's start year); triple tap →
      one series, 3 seasons (advisory lock in an interactive transaction — first use of either here,
      works with the pg adapter); time totals match the DB; 025/026 verified like 023/024.
      **Confirmed working on the live site by the user (2026-10-02)** — 025 and 026 run.
- [x] **Anime from MyAnimeList** (asked 2026-10-02: "the same for anime, maybe derive from
      myanimelist"). Official MAL API v2 only — not the website (robots.txt blocks ClaudeBot) and not
      Jikan (scrapes it). Pick any entry → its run (sequel/prequel links, ≤ 40) in watch order →
      import as a series; one standalone entry stays single; English/romaji title toggle (titles
      stored as MAL gives them — license forbids altering); "Check for new seasons"; −/+/All episode
      buttons (now shared with TV in `components/ui/EpisodeButtons.tsx`); time watched on universe
      and series headers (the Anime page already had it). Verified against a local MAL stand-in over
      real HTTP + Postgres, with hand-entered anime kept: walk from the middle of AoT finds all 7,
      skips the side story, tries a broken link once, caps a 45-entry franchise at 40; your S1 linked
      keeping rating/notes/watched/length; Your Name stayed single; your no-year Frieren moved into a
      new series; refresh added S3 and raised S2's count; triple tap → 1 row. Found and fixed during
      testing: a 2nd "Hunter x Hunter" (1999) joined the 2011 one's series (same-named series counted
      as hand-made — now only if nothing in it is from MAL); refresh pulled in a music clip (now
      skipped); "Journey's" vs typed "journeys" didn't match (apostrophes now dropped — shared with
      films/TV). Known limit: a hand entry titled unlike MAL (e.g. "AoT S2 (my name)") is not matched
      and gets a duplicate — why 028 is recommended. **Not yet run against real MyAnimeList.**
- [x] **Site themes** (asked 2026-10-02: restyle inspired by Gen X Soft Club, Acid Design, Early Cyber,
      Cyberdelia; "i leave it to you"; no AI images). Aesthetics Wiki is behind a Cloudflare challenge
      (403 everywhere, robots.txt too) — not circumvented; researched via web search + CARI/daisyUI.
      Five looks, picked on the portal and at the foot of the Library/Study sidebars, stored in a
      `theme` cookie (server-rendered, no flash; status-bar colour follows): Soft Club (DEFAULT —
      concrete/seafoam/transit blue, Archivo, metro-line menu with station stops, station-sign brand,
      pill buttons, bokeh + grain, frosted panels), Acid (black grid, acid green highlight, chrome
      Unbounded headlines, checkerboard bands, Space Mono "//" labels), Early Cyber (1-bit dither
      desktop, black rules, hard shadows, pinstripe title bars, Pixelify Sans, thermographic bars),
      Cyberdelia (ultraviolet glow, SVG wireframe floor, spectral panel edges, Audiowide 3D-extruded
      titles, spectral buttons), Classic (unchanged). See CODEBASE.md "Looks". Verified in Chromium:
      40+ screenshots across portal/dashboard/lists/forms/study/finances/login/phone logger, no console
      errors; picker switches instantly, persists across reload, sidebar picker works. Found and fixed
      during testing: body background went transparent (wrapper rule caught <body>); Cyberdelia's open
      menu item filled solid; Study/Wardrobe titles are h2s; the 3D-transform floor was invisible
      (perspective() puts the vanishing point at the origin) — redrawn as a flat SVG.
      **LIVE BUG (2026-10-02, user: "clicking on the themes dont change nothing"), fixed:** the deployed
      stylesheet had no theme rules at all — Vercel's build dropped the two `@import`s that came after
      `@import "tailwindcss"` (CSS ignores @import after rules; locally Tailwind inlined them anyway, so
      every local test passed). Now `app/layout.tsx` imports theme-palettes.css and themes.css as their
      own stylesheets. Lesson: check the LIVE CSS (`$PORTAL_URL` is set in this environment — it is the
      apex domain and 308-redirects to www, so curl needs -L) rather than trusting a local build.
- [x] **Soft Club redesign** (user, 2026-10-02: all themes "look like corporate slop with no soul…
      lets start with gen x soft club", with 24 reference images: tDR sleeves, Tresor, Y2K transit, CD
      singles). Pass 1 (pushed 97122f0): one cyan cast, lime and orange lights, Lexend Exa / Share
      Tech Mono / DotGothic16, numbered menu, roll signs, CD-shelf tiles. User: "looks really good
      now", BUT too solid ("in gen x soft club its all blurry and there are no definite lines yet you
      can distinguish the shapes with the colors and by the blurry lines — look at the blur album
      cover and the gen x image"), too much like Classic, and the look picker's other colours throw
      the vibe off. Pass 2:
      - no borders anywhere; panels are glowing haze fields that smear sideways; per-tint glows;
        covers fade at their edges
      - line art behind everything: data text, rules, frames, subway map
      - portal and dashboard sections are a CD tracklist of colour-washed streaks
      - the sidebar is a wash of light, not a column
      - ThemePicker folds into a "Look" menu in every theme: inline on the portal, a popover in
        the sidebars, closes on Escape and outside click
      Checked in Chromium across the portal, dashboard, lists, series, detail, add form, study,
      finances, wardrobe and login, at 1180px and 390px; the production build has no console
      errors besides Speed Insights, which only exists on Vercel. Dev-only noise: Next 16 dev
      intermittently logs "Router action dispatched before initialization" and a layout hydration
      diff on any theme. The same happens without these changes, and the production build is clean.
      Pass 3, after the user said "really good job… just a few problems left": the white panels
      "look like a cheaper way of conveying shapes", so get rid of white backgrounds generally,
      from the images. Replacements:
      - panels are pale-blue film bands between hairline rules with a cyan tab (Ambient Lounge,
        Bowienet), frosting the line art behind them
      - rows and strips are Junkie XL light bars; stat boxes are Kaskade colour blobs
      - dividers are dotted; secondary buttons are GameCube capsules
      Bug caught in testing: the capsule rule caught card links (`a.border.bg-white.rounded-xl`)
      and turned book cards into arches, so card links are now excluded.
      Checked against seeded books, wardrobe, subscriptions, modules and vocab data in the local
      test DB.
      Pass 4 (2026-10-03, user: "the design looks really good now totally on vibe… add animations
      that'll fit the vibe to smoothen the user process"). Planned with the frontend-design skill:
      one orchestrated arrival, everything else answering an action, reduced motion respected.
      - arrival: the page pulls in like carriages, sideways from a blur, and the LED figures
        flicker on
      - actions: the menu sign rolls on navigation; a light passes along a hovered track; a press
        lights up and fades; a field's underline scans in; menus pull into focus; loading
        placeholders get a light scan
      - cut on review: progress bars filling on load, as the stock dashboard move
      Verified with the Web Animations API in Chromium: delays stagger as planned, the roll fires
      on client-side navigation, and reduced motion leaves 0 running animations.
      Pre-existing in every theme: the Library/Study sidebars don't collapse on a phone, so the
      dashboard is squeezed at 390px; the finances page overflows to the right at 390px.
- [x] **Acid redesign** (user, 2026-10-03, 14 reference posters in a zip: "be loyal to
      the design material more than your skills guidelines… I again expect animations"). What the
      references share:
      - ground: black, often on creased paper
      - ink: white line work plus ONE loud accent — acid green mostly, lavender or red-orange
        sometimes
      - structure: chamfered HUD frames, OS windows with "– □ ×", modular outlined grids
      - small marks: capsule tags, >>>> chevrons, barcodes, serials and coordinates, hatch bars,
        crosshairs, ✦ sparkles, the R/RESTRICTED box
      - type: extended heavy caps, blackletter accents, mono small caps, stacked echo words,
        vertical outlined words
      - images: duotone in the accent
      Built: Isolation windows (SVG border-image) on every panel, HUD modules, capsule tags,
      extended-caps titles with acid extrusion, blackletter brand, globe with turning text ring,
      ruled sidebar rail, vertical outlined section word, duotone covers, hatched acid slabs.
      Motion: stepped boots, glitch titles, marching chevrons, cover glitch to colour, blinking
      cursor, scanline. Fixed along the way: the wardrobe's colour swatches used theme grays,
      so "Dark colours" showed light on dark looks; they now use fixed colours.
      Checked in Chromium on portal, dashboard, books, series, finances, study, vocab, wardrobe and
      login at 1180px and 390px; reduced motion leaves 0 animations.
      Pass 2 (user: "love the animations… but it looks too much like the original site… acid is
      based on what people see when they take drugs so it does not look hallucinatory and
      ethereal enough"):
      - liquid: SVG marble fills the edge word and the first module's right half
      - layout: a collage, with the first module double-size and the others tilted
      - titles: holographic, melting through a live SVG displacement filter
      - menu: outlined extended caps
      - effects: drips, drifting auras, hover tracers, thermal-mapped covers
      - filters: in components/ThemeFilters.tsx
      Also fixed the look picker in every theme (user screenshot): the
      capsule rule for outlined buttons turned the picker cards into ovals, so the cards are excluded and
      get their own styling in Soft Club and Acid; card content is top-aligned.
      Pass 3 (user: the feature module's liquid "is supposed to be moving" and "the site works
      really slow" on Acid). Measured on the production build: Acid ran at 31fps vs 60 for the
      other looks. Causes:
      - drifting auras with blur(28px) + a screen blend (the biggest cost)
      - a full-screen screen-blend grain overlay
      - repaint-through-filter animations: holo titles, the flowing edge word, the twinkling
        sparkle inside the filtered title, and an animated feTurbulence
      Fixed:
      - the liquid is a pre-rendered seamless tile, app/acid-marble.webp, made by
        scripts/acid-marble.mjs
      - the feature module pours it down on its own transform-only layer
      - auras without blur or blend, grain without blend, melt static
      Now 60fps on all four pages; reduced motion leaves it still.
- [x] **Soft Club design guideline** (user, 2026-10-19: "write a detailed guideline for gen x
      soft club"): `docs/design/soft-club.md`, drawn from the shipped CSS, the owner's feedback
      above, and CARI's definition. Covers the rules, tokens, type, surfaces, controls, layers,
      motion, motifs, do/don't and a build checklist. The user then committed the 24 reference
      images; they are in `docs/design/references/softclub/` and indexed in the guideline's §1.
      Open for the owner (see Blocked): label and readout contrast is below AA.
- [x] ~~Then Early Cyber, then Cyberdelia~~ — dropped. The owner archived every look but Soft Club
      (2026-10-22): the others stay selectable as they are and are no longer updated or checked.
- [x] **Anime: import a whole MyAnimeList list** (user, 2026-10-14, Turkish: log every anime in their
      list with the auto import, all watched, only complete seasons — no films, OVAs, specials,
      recaps). I can't log into the site from here, so it's a page they run once:
      `/library/anime/import` (link on Add Anime)
      - sources: MAL username (official list endpoint with the Client ID — unverified without
        OAuth; clear error pointing to the file if MAL refuses), the user's .xlsx (copy of their
        MAL Completed page, titles only), or MAL's .xml/.xml.gz export (ids)
      - season = TV/ONA, ≥2 ep, ONA episodes ≥10 min; TV short-episode seasons kept (Saiki K.);
        left-out listed by reason, tickable; title rows matched exactly (title/English/synonym),
        type + episode count break ties, no fuzzy guessing → "not found" list
      - groups ticked seasons by their run (existing run route), imports each group as watched
        through the existing import; already-imported start unticked → re-run is a no-op
      - `lib/mal-list.ts` + `lib/xlsx-lite.ts`, 41 tests (synthetic fixture
        `scripts/fixtures/mal-list-page.xlsx`); verified against a local MAL stand-in modelled on
        their list (57 rows): 38 seasons, 18 left out, 1 not found; HxH 148 vs the 1999 decoy,
        Charlotte vs same-name specials; import → 38 watched/COMPLETED in 10 series (MHA grouped
        through a recap between seasons); re-run unticks everything; username path same result
      - the user's file had 266 rows (135 TV, 24 ONA, 37 Movie, 26 OVA, 28 Special, 14 TV
        Special, 1 CM, 1 PV); not committed. The container was reset mid-task and the upload
        was lost with it — they'd upload it again on the page
      - **LIVE BUG (2026-10-14, user): "after some point it errors; what was done stays, the rest needs a
        restart from scratch"** (no screenshot; Vercel showed no runtime logs). Cause: the page retried
        a 429 once and stopped the whole import on any 502/503; a dropped connection threw out of the
        loop. Fixed: up to 5 tries with 5–45 s pauses on 429/5xx/connection loss, keeps going past a
        failed series, and the result offers "Try the N not imported again" (no re-reading the list).
        Verified with a stand-in refusing 10% of requests at random + a mid-import Stop → retry: all
        imported, no duplicates, one series.
      - **needs MAL_CLIENT_ID + 027** (see Blocked, anime)
- [x] **Whole site on a phone** (user, 2026-10-15: "make the whole site work on a phone properly";
      2026-10-18: pick up Claude's WIP and put it on the live site).
      Baseline (Soft Club, 390px): Library/Study squeezed by a 224px sidebar; finance months ~807px
      wide; 59/90 pages had fields under 16px (iOS zoom).
      - [x] phase 1: Library/Study top bar + drawer (`SectionNav`), layouts, looks, 16px fields, ui/*
      - [x] phase 2: per-section pages (portal/login, library, study, finances, shopping, wardrobe)
      - [x] nits: PhoneSheet Escape/focus/scroll-lock; Movies/TV/Mirror/drawer tap heights;
            Early Cyber top bar + drawer close; Cyberdelia top-bar slash hidden; QuickTest wrap
      - [x] shell breakpoint `md` (768) → `lg` (1024), so iPad portrait and phone landscape keep
            the drawer instead of the squeezed sidebar; desktop 1180 still has the sidebar
      - [x] phase 3: 89 routes × 5 looks at 390×844, 445/445 no sideways scroll and no field
            under 16px (`scripts/phone-seed.mjs`, `scripts/phone-audit.mjs`). Drawer closes on
            navigate; delete confirm is a bottom sheet and dismisses on Escape.
      On `main` (fast-forward of `cursor/phone-interface-a49b`). No schema/env changes.
- [x] **Study: flashcards (Anki-style) + quick tests** (user, 2026-10-15: "aside from the full question
      tab, build a flashcard system like anki's, and smaller question pool tests beside that (the full
      question test should stay)"). Full test untouched (only links added to its header).
      - flashcards `/study/sat-vocab/flashcards`: a card per word, SM-2 with Anki's defaults in
        `lib/flashcards.ts` (30 tests), queue + daily limits (20 new / 200 reviews, editable), Undo
        (Z), keys space/1–4, intervals on the buttons, waits for the next learning card
      - quick tests `/study/sat-vocab/quick`: `VocabRun.kind = QUICK`; pools all / To Review /
        Ambiguous / not asked yet / forgotten flashcards; 10/20/30/50; score + missed list
      - `currentRun()` and the daily review now read FULL runs only
      - migration `034-flashcards-quick-tests.sql` (verified: twice, `migrate diff` empty)
      - verified in Chromium on a local DB with the built-in list: quick tests left the full run
        byte-identical; buttons 1m/6m/10m/4d; Easy → due 4am in 4 days; undo; a double answer counted
        once; new-card limit respected
      - **needs 034 run** (see Blocked).
- [x] **Manga: import a whole MyAnimeList list** (user, 2026-10-15: "can you make this for manga as
      well"). Page `/library/manga/import` ("Import list" on the Manga page). Sources: MAL username
      (`/users/{name}/mangalist?status=completed`), MAL's manga export (.xml/.gz), or an .xlsx copy of
      the manga list page — ids from the title cells' links (`sheetLinks` in `lib/xlsx-lite.ts`); a
      link-less line is found by exact title at import, never guessed. Rules in `lib/mal-manga-list.ts`
      (13 tests): novels left out (Books), only Completed. Each manga → the existing
      `/api/manga/mal/import` as read, one at a time, with the shared retrying `lib/fetch-retry.ts`
      (the anime page now uses it too); "Try the N not imported again". `/api/manga/mal/places` unticks
      what's already in. Verified in Chromium against a stand-in refusing 10% at random: manhwa with
      writer/artist split, one-shot by title, light novel left out, hand-added Berserk linked keeping
      progress/rating/notes, re-run → no duplicates, username + unknown-user paths.
      **LIVE BUG (2026-10-15, user's file): "No manga found in that list."** Their file is the
      "All Manga" page: no Type column, status glued to titles ("Blue Lock PublishingAdd - More"),
      reading rows "189 / -" in Chapters, finished ones a bare count. Fixed: Type optional, titles
      cleaned, status + chapter/volume read from Chapters/Volumes; they also asked for Reading ones →
      imported as Reading at their chapter (`progress` on /api/manga/mal/import, capped at the total);
      only on hold/dropped/planned and novels left out; username/export read progress too. Their
      file: 180 rows (93 reading, 87 completed), all with ids (not committed).
      Also: a finished line keeps its list count, used when MAL still calls the series running; and
      `mangaProgress` now counts in volumes when only volumes are logged (chapters 0) — before, "1 of
      6 volumes" with a known chapter total read as not started. Verified with their real file in
      Chromium (stand-in MAL refusing 10%): 179 added, 1 light novel reported, re-run adds nothing;
      only the 4 "Reading" lines with nothing logged stay Plan to read.
      **Needs 032 run + `MAL_CLIENT_ID`** (see Blocked).
- [x] **Finances: installment purchases** (user, 2026-10-09: "like subscriptions but for a limited time
      as there are limited installments"):
      - `Installment` via `033-installments.sql` (verified twice + on a DB without 031)
      - `lib/installments.ts` (33 tests): split to the kuruş, rounding on the first, always adds up
      - counted in carryover, month balances and the month API (so quick log's card balances too)
      - month page "Installments": k/N, this month's share, progress, left + last month, card tag,
        delete with confirm; upcoming "from <month>"; paid off folded away; add form with
        Total/Each, count 2–60, first month 36 back–3 ahead, preview "N × X · until <month>"
      - verified: balances in 5 months match hand-worked deltas to the kuruş (incl. a 333,34
        first installment and an Extra plan running the card negative), move card, delete, 404s,
        7 validation cases; browser flow; Soft Club/Classic/Acid + 390px
      - **needs 033 run** (see Blocked)
- [x] **Manga from MyAnimeList** (user, 2026-10-08: "use the myanimelist api for manga too to derive
      mangas books from"):
      - `Manga.malId` (unique) via `032-manga-mal.sql` (verified: twice, `migrate diff` empty)
      - rules in `lib/mal-manga.ts` (38 tests): format from media type, author/artist from credit
        roles, ongoing from publishing status, 0 = unknown count, title match, fill-blanks merge;
        light novels/novels listed but not imported (Books)
      - `/api/manga/mal/{search,import,refresh}`; "Add Manga" searches MAL first (To read / Read,
        Japanese / English title, reading language); a hand-added manga with the same title is
        linked, never duplicated; "Find on MyAnimeList" links a hand-added one from its page;
        "Check MyAnimeList" fills final counts once a series ends
      - covers from MAL's CDN (unoptimized), excluded from manga mirroring
      - verified against a local MAL stand-in: API cases (link, already, add, read, ongoing,
        manhwa, novel 400, 404, concurrent ×3 → one row, refresh after ending, 409s) and browser
        flows (add, link yours, link from page, check) in Soft Club/Classic/Acid
      - **needs 032 run + MAL_CLIENT_ID** (see Blocked)
- [x] **Finances: money sources** (user, 2026-10-07: "when I am logging expenses I need to select the
      income source too, my base or extra, and it says how many TL is left in which, to see which
      card I should shop with"):
      - `FundSource` on Expense/Subscription via `031-fund-source.sql` (verified)
      - pots carried over separately, Base + Extra = the old total (`lib/fund-sources.ts`, 16
        tests)
      - quick log: "Pay with" picker showing what's left on each card, the last card remembered,
        a warning when the amount is over and the other card has enough, offline = last figures
        minus queued
      - month page: a Base and an Extra card with left / budget-or-income / carried / spent;
        expense and subscription pickers; tap a row's tag to move it
      - fixed on the way: finance writes used `revalidateTag(…, "max")`, which serves stale
        carryover once (wrong balance right after editing an earlier month); now `{ expire: 0 }`
      - verified with hand-worked figures (Base 42,470 / Extra 1,780 / 44,250), moving past and
        present expenses, old queued items (no source → Base), and the browser flow (pick, warn,
        log, offline −40 locally, upload, figures match)
      - **The user must run 031** (see Blocked). Existing expenses and subscriptions all start on
        Base; anything really paid from extra income needs a tap to move it
- [x] **Shopping: products** (user, 2026-10-07: "keep the what I liked and what I didn't section but
      allow me to add a product, their name and comment on that specifically"):
      - `ShopProduct` + `030-shop-products.sql` (cascade with the shop, RLS on, verified)
      - API `/api/shopping/[id]/products[/productId]`, writes scoped to the shop
      - shop page `/shopping/[id]`: notes + Edit + products added, edited and deleted in place
      - map cards list products and link "add a product"; search covers products; saving a shop
        lands on its page; deleting a shop warns how many products go with it
      - Soft Club: products numbered 01, 02 in LED digits in the line's colour, small rings on the
        map
      - verified: API (refusals, cross-shop edit/delete → 404 and unchanged, 401) and a browser
        flow (card → form, add, clear a comment, delete, search, new shop → its page, cascade
        delete leaves 0 rows)
      - **The user must run 030** (see Blocked)
- [x] **Shopping section** (user, 2026-10-07: "add sites of these businesses… write what I liked,
      what I didn't… categorize them like clothing, tech etc… design with just soft club rn, acid
      later"):
      - `Shop` model + `029-shopping.sql` (RLS on), API `/api/shopping`, pages `/shopping`,
        `/new` and `/[id]/edit`, and a portal tile
      - `lib/shopping.ts` with 46 tests: https added, non-http refused, names from domains
        (incl. com.tr / co.uk), categories filed case-insensitively, line codes and colours
      - Soft Club look: a metro map. Categories are glowing lines with ring badges, shops are
        lit stations coded C01, liked in lime and didn't-like in orange; on arrival the line
        draws in and the stations light up in turn
      - verified against local Postgres: the API (create, merge, refuse, edit, clear a note,
        delete twice → 404, 401 without login) and the browser flow (portal → add with
        auto-name → filed under the existing category → edit → delete)
      - 60fps in all looks; reduced motion leaves it still
      - **Acid styling still to do** (the user said later); for now it gets Acid's generic windows
      - **The user must run 029 first** (see Blocked)
- [ ] **Trigram search indexes.** Every list page searches with `contains` → `ILIKE '%q%'`,
      which no btree can serve, so each search is a full sequential scan. Needs
      `CREATE EXTENSION pg_trgm` plus a GIN index per searched column. Requires a SQL script
      in `prisma/manual-migrations/` since `db push` can't reach this database.
- [ ] **`next/image` on the 8 remaining detail pages** (`app/library/*/[id]/page.tsx` and
      `app/wardrobe/[id]/page.tsx`). These are the largest images on the site and the only ones
      still unoptimised — no resizing, no AVIF/WebP, no lazy loading, CLS on every load.
      The card components were migrated already; copy that pattern.
- [ ] **`aria-label`s on icon-only controls.** Only 3 exist. lucide auto-applies
      `aria-hidden` to childless icons, so an icon-only button/link has an empty accessible
      name. Sweep `components/` for buttons and links whose only child is an icon.

## Blocked / needs the user

- **Login throttle: run `prisma/manual-migrations/045-login-attempts.sql`** in the Supabase SQL
  Editor. Additive (one table), safe to re-run. Until then logging in works and the limit is counted
  per server instance, as before.

- **Account security (only the owner can):** 2FA on GitHub, Vercel, Supabase and Namecheap, and
  Namecheap's transfer lock on both domains; `AUTH_PASSWORD` a long passphrase, `AUTH_SECRET` 32+
  random characters (changing `AUTH_SECRET` + redeploy signs every device out); Vercel Deployment
  Protection on for preview deployments if any are built. Optional: turn off Supabase's Data API
  (Settings → API) — the site uses Prisma and the service key, never the REST API.

- **Skin Care ticks: run `prisma/manual-migrations/044-skin-care.sql`** in the Supabase SQL Editor.
  Additive (one new table), safe to re-run. Until then the Skin Care page shows the routine and a
  note instead of the checkboxes. The routine's week 1 is Mon 14 Dec 2026; to move it, change
  `ROUTINE_START` in `lib/skin-care.ts` (must stay a Monday — the tests check).

- **GPA announced marks: run `prisma/manual-migrations/043-gpa-announced.sql`** in the Supabase SQL
  Editor. Additive (one column, existing marks stay predictions), safe to re-run. Until then the
  GPA page works as before and shows a note instead of the checkboxes.

- **Media exchange: the friend's side** (now the queue version — until their inbox drops the
  one-open 409, every second item sent to them is refused). On this site 042 has run and `FRIEND_SITE_URL`,
  `FRIEND_NAME`, `EXCHANGE_TOKEN` are set (user, 2026-11-11). Waiting on the friend to build their
  side with Cursor from `docs/cursor-media-exchange.md`, set the same token, and send one each way
  to test. Not verified live from here (the session's credentials don't open the portal). 2026-11-11: the
  live portal still said "Connect a friend's site" after the vars were added; it now names what is
  missing (unset on this deployment, not https, token under 32) to tell a missing redeploy apart.

- **Diet choices: run `prisma/manual-migrations/041-meal-choices.sql`** in the Supabase SQL Editor.
  Additive (three columns on `MealCheck`, existing ticks become "ate"), safe to re-run. Until it
  runs, ticks work as before and the ⋯ choices are hidden with a note; a skip queued offline before
  then waits on the phone and is sent once it has run.

- **Move the site to sadwankel.site** (user, 2026-10-25). **2026-12-09: `www.sadwankel.site` serves the site
  (apex 308s to www), but `otuzbir.world` and `www.otuzbir.world` answer Vercel's
  DEPLOYMENT_NOT_FOUND (404), not the 308 to the new domain step 3 asks for** — old bookmarks,
  home-screen apps and anything still pointed at the old domain (the nightly review, if `PORTAL_URL`
  wasn't changed) hit that 404. Re-add them in Vercel → Domains as redirects to www.sadwankel.site. Code already uses `www.sadwankel.site`
  (Scriptable scripts, Open Library User-Agent). On 2026-10-25 DNS still pointed at Namecheap's
  parking page. In this order:
  1. Vercel → project → Settings → Domains: add `sadwankel.site` and `www.sadwankel.site`, apex
     redirecting to www (as otuzbir.world does). Copy the DNS records it shows.
  2. Namecheap → sadwankel.site → Advanced DNS: delete the parking/URL-redirect records, add the
     records Vercel shows (`A @` and `CNAME www`). Wait until Vercel says Valid Configuration.
  3. Vercel: change `otuzbir.world` / `www.otuzbir.world` to 308-redirect to `www.sadwankel.site`.
     Keep them (and the registration) for a while — old bookmarks and home-screen apps use them.
  4. Claude environment Default (claude.ai/code → Default → gear): `PORTAL_URL` =
     `https://www.sadwankel.site`; Network secrets → the review token's Allowed websites: add
     `sadwankel.site` and `www.sadwankel.site` (else the nightly review gets 401); if Network
     access is Custom, add both there too. The routine prompt reads `PORTAL_URL` — no change.
  5. Devices: sign in again on the new domain (cookies are per host). Open the old Diet and
     expense apps once online so queued entries sync, then delete them and re-add from
     `www.sadwankel.site/self-care` and `/finances/log`. Theme choice is per domain too.
  Supabase needs nothing (no Supabase Auth; storage is server-side). No env var holds the domain.

- **Study planner: run `prisma/manual-migrations/039-study-tasks.sql`** in the Supabase SQL Editor.
  Additive, RLS on, safe to re-run. It creates subjects, categories, tasks and steps, and loads
  Homework, Exam Preparation, Revision, Assignments, Reading, Projects and Other only while the
  category table is empty — a re-run will not undo a rename. `/study` still loads before it runs.
  Planner says what is waiting; the due-today line on the Study page stays hidden until the tables
  exist.

- **GPA calculator: run `prisma/manual-migrations/040-gpa.sql`** in the Supabase SQL Editor.
  Additive, RLS on, safe to re-run. Saving grades waits for it. The GPA page still opens and says so.

- **Add Diet to the home screen** (replaces the Scriptable widgets): on a network that reaches the
  site, open www.sadwankel.site/self-care in Safari → Share → Add to Home Screen ("Diet", salad
  icon). Open it once there and sign in — a home-screen app has its own login, separate from
  Safari's. From then on it opens and works on the school Wi-Fi too; ticks and water sync when it
  next reaches the site. Scriptable: the scripts are still in `scriptable/` and `WIDGET_TOKEN` is
  still set — the user can delete the variable in Vercel, and say if the scripts should go.

- **Google Books daily limit is 1,000 queries** (project 931263747605, the key in the cloud env).
  It ran out on 2026-10-19 during testing (resets 07:00 UTC). If Vercel uses the same key, Add Book
  fails until the reset. Ask Google Cloud → Books API → Quotas for more, or use a separate key for
  testing. A search costs ~15–45 queries (2 pages + page-count lookups), opening editions ~5.

- **Soft Club contrast (optional).** Should the cyan `<label>` text (2.9:1) and the grey title
  readout (4.2:1) move to `#17609f` and gray-600 to pass AA? It changes the look slightly.
  See `docs/design/soft-club.md` §12.
- **Books: run `035-book-openlibrary.sql`, then `036-book-google-books.sql`, then
  `037-book-owned-kindle.sql`** in the Supabase SQL Editor NOW — the book pages error until
  035 has run; 036 adds `googleBooksId`; 037 adds `ownedKindle` (Kindle, separate from the
  physical `owned` flag). All safe to re-run. Set `GOOGLE_BOOKS_API_KEY` in Vercel (Google
  Cloud → Credentials → API key, enable Books API) and redeploy — Add Book has no other
  catalogue. Never in chat.

- **Study: run `034-flashcards-quick-tests.sql`** in the Supabase SQL Editor NOW — the SAT Vocabulary
  pages error until it has run. Additive, safe to re-run.
- **Finances: run `033-installments.sql`** in the Supabase SQL Editor NOW — the finance pages error
  until it has run. Additive, safe to re-run; works before or after 031 (run 031 too).
- **Manga: run `032-manga-mal.sql`** in the Supabase SQL Editor NOW — the manga pages error until it
  has run. Additive, safe to re-run. Importing also needs `MAL_CLIENT_ID` (same as anime, below).
- **Finances: run `031-fund-source.sql`** in the Supabase SQL Editor NOW — the finance pages error
  until it has run (phone-logged expenses wait safely on the device). Additive, safe to re-run.
  Then move any past expense that was paid from extra income to Extra (tap its tag).
- **Shopping: run `029-shopping.sql`, then `030-shop-products.sql`** in the Supabase SQL Editor —
  the Shopping pages error until both have run (nothing else is affected). Additive, safe to re-run.
  (029 was handed over 2026-10-07; whether it ran is unconfirmed.)
- **Anime from MyAnimeList — in this order:**
  1. Get a Client ID: myanimelist.net (logged in) → myanimelist.net/apiconfig → Create ID. App type
     "web"; the redirect/homepage URL can be the site's address (unused); pick Non-Commercial. Copy
     the **Client ID** (not the secret) into Vercel as `MAL_CLIENT_ID`, then **redeploy**. Never in chat.
  2. Run `027-anime-mal.sql` **now** — the anime pages error until it runs. Additive.
  3. Optional but recommended: `028-clear-anime.sql` **before importing anything** for a clean slate
     (like TV). Skipping it keeps your entries; ones titled like MAL are matched, others duplicate.

- **Network access is now Full** on the Default environment (user changed it 2026-10-01) — it
  applied to the running session immediately.

- **Set up the nightly review** (the routine fires regardless and reports what is missing):
  1. Vercel → project → Settings → Environment Variables: `REPORT_TOKEN` = 32+ random chars,
     then **redeploy** (env changes only reach new deployments).
  2. Claude environment **Default** (the routine's): edited ONLY from claude.ai/code in a browser
     or the desktop app — the cloud "Default" button above a new session's message box → gear
     icon. NOT from inside a session, and not from the iPad app (the gear is hover-only). Add env
     vars `REPORT_TOKEN` (same as Vercel) and `PORTAL_URL` (site address, no trailing slash).
  3. Same dialog → Network access → Custom → add the site's host to Allowed domains, keeping
     "Also include default list of common package managers" ticked. Trusted (the default)
     denies `*.vercel.app` (proxy 403, verified).
  User reported steps 2–3 done on 2026-09-24; a manual test run was fired
  (session `cse_01G3vT8cDNyiXCTVyJFZQUpA`) — its transcript shows which step, if any, still fails.

- **Nightly review: fixed 2026-10-02.** `PORTAL_URL` (Default environment) is the bare domain, which
  308-redirects to www; the routine's curl didn't follow it, so every run got a 308 instead of the
  review (and following it drops the Authorization header across hosts → 401). The routine prompt
  (trig_01CmCeMSpvvCU2xYoyRyNjQy) now resolves the final host without the token, then sends the
  token there. Verified from this environment: HTTP 200 with the day's JSON. Nothing for the user to
  do; optionally set `PORTAL_URL` to the www address.

- **Set the GitHub repo description.** There is no tool for it here; it is Settings → General.
  Suggested: "Personal hub — media library, wardrobe, finances, calendar and a task tracker that
  levels stats. Next.js, Prisma, Supabase."

- **Provide the production URL.** It is recorded nowhere in the repo, so the deploy of the
  hierarchy work has never been checked in the browser — only proven correct locally. It is
  also needed to give exact PWA install instructions.

- **Optional: `prisma/manual-migrations/021-drop-comic-credits-and-dates.sql`** — drops the
  three comic columns. Destructive (their data is deleted) and only AFTER the deploy is live.
  Nothing breaks if it is never run. Verified: drift before it was exactly its three drops,
  re-run is a no-op, `migrate diff` empty after, app still fine with the columns gone.

- **Run `prisma/manual-migrations/020-study-goals.sql`** after 019 — additive (goal column +
  `StudyConfig`). The deployed code reads these, so **/study and the nightly report error until it
  runs.**

- **Run `prisma/manual-migrations/019-drop-calendar.sql`** after 018 — removes the calendar and
  rebuilds study around modules. It is destructive (day plans, terms, days off and task rows are
  deleted for good) but carries every worked task across as a study session, so XP, levels and
  study-time totals come out unchanged. Verified against a seeded copy of the old schema: 315 XP
  and 9,300 seconds identical before and after, `migrate diff` empty, second run a no-op.
  **/study errors until it runs**, because the new code needs the new shape.

- **Run `prisma/manual-migrations/018-sat-vocab.sql`** — creates `VocabWord`, `VocabMeaning`,
  `VocabRun`, `VocabQuestion` and the `VocabVerdict` enum. Additive, RLS on, safe to re-run.
  `/study/sat-vocab` errors until it runs. No seed data: the word list is imported through the UI.

- **Load the word list** at `/study/sat-vocab/words` once 018 is applied — one button,
  "Load the built-in SAT list (991 words)". The list lives in the repo at `lib/sat-vocab-list.ts`,
  so correcting a definition is an edit there plus pressing the button again; pasting a custom
  list still works alongside it.

- **Run `prisma/manual-migrations/015-ap-courses.sql` then `016-ap-units.sql`** — 015 creates
  `ApCourse`/`ApUnit` (additive, RLS on); 016 loads the 6 courses and 37 units. 016 is an upsert
  that refreshes titles and weightings but never writes `completedAt`, so re-running it applies a
  CED correction without un-ticking finished units — verified. 016 depends on 015, so run in order.

- **Four unit weightings are missing** (`weighting IS NULL`), because the pasted lists cut off
  before them: Stats Unit 5 Regression Analysis, Physics C Mech Unit 7 Oscillations, World
  History Unit 9 Globalization, Macro Unit 6 Open Economy. The tracker just shows no percentage.
  To fill them in, edit 016 and re-run it.

- collegeboard.org is blocked by this environment's egress proxy (apcentral and apstudents both;
  `recentRelayFailures` empty, so it is policy). Any future CED data has to come from the user —
  WebSearch summaries of those pages contradicted each other on unit counts.

- Migration `022-comicvine.sql` is **applied** — inferred: the user confirmed the comics import
  works on the live site, and every comics page reads `comicVineId`. `COMICVINE_API_KEY` is in Vercel.
- Migrations `014-task-stats.sql` and `017-free-study.sql` are **applied** (user confirmed).
  014 added `stats` to `EventModule` and rebuilt `Task` against the calendar; 017 added
  `StudySession` and the `XpAward` columns for free study.

- **Run `prisma/manual-migrations/012-calendar.sql`, then `013-event-modules.sql`** — both
  additive, so both go in **before** the deploy. 012 creates the Calendar tables; 013 adds
  event modules and converts existing activities into them. Both enable RLS on what they create
  and are safe to re-run.
- **Run `prisma/manual-migrations/008-drop-series-name.sql`** — but only *after* the deploy
  carrying this commit is live, since it is a removal (see the run-order note in that file).
  Nothing breaks if it is never run: the columns just sit there unused. It is safe to re-run.
- Migrations `001`–`007`, `009` and `011` and the RLS block are **all applied**. `010` was a
  read-only dry run, not a migration. Only `008` is outstanding, and it is optional.
- Any *future* schema change needs the same treatment: `prisma db push` cannot reach this
  Supabase instance (no credentials here, and port 5432 is blocked), so write an idempotent
  script into `prisma/manual-migrations/` and ask the user to paste it into the Supabase SQL
  Editor. **Do not assume it has been run — confirm it**, and confirm with a query rather than
  a yes/no. The preflight pattern that worked: a `VALUES` list of expected (table, column)
  pairs left-joined against `information_schema.columns`, reporting `ok` / `*** MISSING ***`
  per migration, plus a `pg_enum` roll-up for enum changes. Test it against a throwaway
  Postgres *and* prove it can fail before handing it over.

## Notes for the next session

- **Seeing the app here.** Postgres 16 is installed: `pg_ctlcluster 16 main start`, a database +
  `.env` with `DATABASE_URL`/`AUTH_PASSWORD`/`AUTH_SECRET`, `npx prisma db push`, then
  `node scripts/phone-seed.mjs`. Google Books' anonymous quota is usually spent, so point
  `GOOGLE_BOOKS_BASE_URL` at a local stand-in. Chromium is at `/opt/pw-browsers`; install
  `playwright-core` in the scratchpad, not the repo. The live site (www.sadwankel.site) serves
  `/login` without a session, so the sign-in page can be checked after a deploy.

- **Always merge finished work into `main`.** Vercel production is `main` only — other branches
  are not published as the site. Fast-forward when possible; don't leave a completed feature
  sitting on a `cursor/` branch.

- **Commit work in progress before long test runs.** On 2026-10-14 the container was reset
  mid-task: everything uncommitted (and the user's upload) was gone, and the repo came back empty.

- **`.claude/skills/frontend-design/`** is Anthropic's frontend-design skill, copied unmodified
  from anthropics/claude-plugins-official (commit d182ca4; `/plugin install` isn't available in
  these cloud sessions). It is Apache-2.0, so its `LICENSE.txt` must stay beside it. Use it for UI
  and theme work. Where it warns against a device the user asked for (Soft Club's numbered menu,
  mono labels, middle-dot meta lines), the user's brief wins, as the skill itself says.
- **Soft Club work follows `docs/design/soft-club.md`.** Read it before designing in that look, and
  update it when the owner's feedback changes a rule. The owner's references still outrank it.
- **Real data found two defects that 68 unit assertions did not.** The 991-word list contains six
  pairs of different words sharing one definition verbatim, which the builder happily offered as
  each other's distractors — 51 of 240 questions broken on that data. And a per-word import loop
  was 991 round trips, fine against localhost and a timeout against Supabase. Run new code over
  the actual corpus before believing it.

- The expense logger's duplicate bug was only visible by checking the **database**, not the UI —
  the browser tests all passed while Postgres held 4 rows for 3 expenses. Assert against the data
  store, not just the screen.
- A client-side lock cannot prevent duplicate submissions across page contexts (two tabs, or a
  navigation racing the `online` event). Idempotency has to be enforced server-side.

- **The container is wiped between sessions.** `node_modules/` will be gone; the session-start
  hook reinstalls it. Anything not committed is lost.
- `npm run build` is the real gate — `tsc --noEmit` alone misses Next-specific failures like a
  client component importing something that pulls in `lib/db` (and therefore `pg`).
- 3 npm advisories remain, all in the Prisma **CLI** (`@prisma/config` → `deepmerge-ts`).
  Fixing needs `--force`. `prisma` is a devDependency, so none of it reaches production.
- The user often works from an iPad — prefer pasting SQL and commands directly into chat over
  linking to repo paths they'd have to go open.
