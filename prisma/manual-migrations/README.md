# Manual migrations

`prisma db push` cannot reach this project's Supabase instance from the usual dev
environments (the pooled connection rejects DDL, and the direct host is not always
reachable), so schema changes are applied by pasting these scripts into the
**Supabase → SQL Editor**.

Every script here is **idempotent** — safe to run again if you are unsure whether it
already went through.

Apply them in filename order, then run `npx prisma generate` locally so the client
types match.

**The portal says which are still to run.** Its Database section compares what the code
expects with the database and lists the files that add what is missing, in order, with their SQL
to copy (`lib/db-status.ts`). It finds them by their statements, so a file adds things with
`CREATE TABLE`, `ALTER TABLE "X" ADD COLUMN`, `CREATE TYPE … AS ENUM` or `ALTER TYPE … ADD VALUE`,
on quoted names, as every file here does.

**Which side goes first depends on the direction of the change.** A migration that *adds*
something must run **before** the code that uses it. A migration that *removes* something —
`008` is the first — must run **after** the code that stopped referencing it, because Prisma
names every column explicitly in its `SELECT`s and will fail on a column its schema still
declares. Getting this backwards is what broke books and manga once already.

| Script | What it does |
|---|---|
| `001-comics-hierarchy-and-indexes.sql` | Replaces the flat `Comic` table with the Publisher → Universe → Title → Issue hierarchy, adds `Subscription`, and applies the index tuning from the repo audit. |
| `002-expense-idempotency.sql` | Adds a unique `Expense.clientId` so the offline expense logger can retry without creating duplicate expenses. |
| `003-derived-status.sql` | Removes DROPPED/ON_HOLD/DNF, adds `Book.pagesRead` and `Manga.ongoing`, and backfills every status from its progress counts. Aborts without changing anything if a removed value is still in use. |
| `004-tv-hierarchy-and-comic-covers.sql` | Gives TV a Universe → Series → Season hierarchy with real foreign keys (`SET NULL`, so deleting a parent never deletes its children), backfills the old `seriesName` strings into real series rows, and drops the cover columns from comic publishers, universes and titles. |
| `005-anime-hierarchy.sql` | Gives anime the same Universe → Series → Season hierarchy as TV, with real foreign keys (`SET NULL`) and a backfill of the old `seriesName` strings. Leaves `Anime.season` — the *airing* season enum — alone. |
| `006-book-hierarchy.sql` | Gives books a Universe → Series → Book hierarchy (`SET NULL`). No backfill: books never had a `seriesName`, so every existing book stays standalone until it is filed by hand. |
| `007-movie-universes.sql` | Gives movies a Universe → Movie hierarchy (`SET NULL`). Two levels only — there is no series tier for films. No backfill. |
| `008-drop-series-name.sql` | Drops the legacy `seriesName` strings from `TvShow` and `Anime`, superseded by the real series foreign keys in 004/005. **Run order is reversed for this one — deploy the code that no longer references the column FIRST, then run this.** Aborts without changing anything if any row still has a `seriesName` but no `seriesId`. |
| `009-season-number.sql` | Adds `seasonNumber` to `TvShow` and `Anime` so a season is picked rather than typed into the title, plus the `(seriesId, seasonNumber)` ordering index. Additive — run **before** the deploy. |
| `010-dry-run-season-from-title.sql` | **Read-only.** Proposes a season number and stripped title for every existing entry whose title looks season-suffixed, and flags the ambiguous ones. Review its output before any backfill is written. |
| `011-backfill-season-number.sql` | Fills `seasonNumber` from titles already ending in "| Season N", reviewed against the real library first. **Does not strip titles** — that format is deliberate. Trims trailing whitespace, which is what lets "Supernatural | Season 4 " match. |
| `012-calendar.sql` | Creates the Calendar section: `DayPlan`, `DayActivity`, `SchoolTerm`, `DayOff`, `CalendarDay` and the `DayKind` enum. Dates are real `date` columns, not timestamps. **Includes `ENABLE ROW LEVEL SECURITY` on all five** — every other public table already has it, and without it these would be the only ones readable by the Supabase anon key. Additive — run **before** the deploy. |
| `013-event-modules.sql` | Turns per-day events into reusable **modules** (`EventModule`) placed into days (`DayPlanModule`), and converts every existing activity — identical ones merged into one shared module. `DayActivity` is deliberately kept as the only surviving copy of the pre-conversion timetables. Additive — run **before** the deploy. |
| `014-task-stats.sql` | Adds `stats` to `EventModule` and rebuilds `Task` against the calendar — a task is now one module on one date, not a row in a parallel module system. Drops the standalone `Module` table and the first-cut task tables with it. The rebuild is **guarded on the old shape**, so a second run leaves real task history alone. Enables RLS on the three tables it creates, which the superseded `prisma/tasks-tables.sql` failed to do. Additive for the calendar — run **before** the deploy. |
| `015-ap-courses.sql` | Creates `ApCourse` and `ApUnit` for the AP unit tracker. Additive, RLS on — run **before** the deploy. |
| `016-ap-units.sql` | Loads the 6 AP courses and their 37 units from the College Board CEDs. Requires 015. An **upsert**: it refreshes titles and weightings so a CED correction can be applied by editing this file and re-running, but never writes `completedAt`, so ticked units stay ticked. |
| `017-free-study.sql` | Adds `StudySession` for studying with nothing scheduled, makes `XpAward.taskId` nullable and adds `XpAward.studySessionId` so XP can come from either source, each with its own unique index. Additive, RLS on — run **before** the deploy. |
| `018-sat-vocab.sql` | Creates `VocabWord`, `VocabMeaning`, `VocabRun`, `VocabQuestion` and the `VocabVerdict` enum for the SAT vocabulary test. Additive, RLS on — run **before** the deploy. |
| `019-drop-calendar.sql` | **Removes the calendar.** Renames `EventModule` to `Module` and drops its hours, adds `moduleId`/`moduleTitle` to `StudySession`, converts every worked `Task` into a study session carrying its date, seconds and XP, then drops `Task`, `TaskSession`, `CalendarDay`, `DayPlan`, `DayPlanModule`, `DayActivity`, `DayOff`, `SchoolTerm` and the `TaskStatus`/`DayKind` enums. Destructive but **loses no XP and no study time**. The new code needs the new shape, so unlike other removals this runs as soon as the deploy is live. |
| `020-study-goals.sql` | Adds `Module.weeklyGoalMinutes` and the single-row `StudyConfig` table for weekly study goals. Additive, RLS on — run **before** the deploy. **Requires 019** (the `Module` rename). Verified: the pre-migration drift report listed exactly these two changes, a re-run is a no-op, and `migrate diff` is empty after. |
| `021-drop-comic-credits-and-dates.sql` | Drops `ComicTitle.author`, `ComicTitle.artist` and `ComicIssue.releaseDate` — comics no longer record a writer, artist or release date. **Destructive and optional**: run only **after** the deploy is live (the code before it still reads them); nothing breaks if it is never run, since all three are nullable and unused. |
| `022-comicvine.sql` | Adds `ComicTitle.comicVineId` and a unique index on `(universeId, comicVineId)`, so importing a Comic Vine run again updates it instead of duplicating it. Additive — run **before** the deploy. Verified: drift before it was exactly these two changes, re-run is a no-op, `migrate diff` empty after. |
| `023-tmdb.sql` | Adds `Movie.tmdbId` (unique) and `Movie.imdbId`, so importing a film from TMDB again lands on the same row. Additive — run **before** (or right as) the deploy; the movie pages error until it has run. Verified on a copy of the previous schema: re-run is a no-op, `migrate diff` empty after. |
| `024-clear-movies.sql` | **One-time, destructive, asked for (2026-10-02):** deletes every movie and movie universe so the library can be rebuilt from TMDB. Needs 023 first. Guarded: does nothing at all once any film has been imported from TMDB, so a later re-run can never wipe the rebuilt library — which also means it must run **before** the first import. Verified: run before 023 it errors and deletes nothing; after 023 it empties both tables; after an import it skips with every row intact. |
| `025-tv-tmdb.sql` | Adds `TvSeries.tmdbId` (unique) and `TvSeries.imdbId`, so importing a show again — or "Check for new seasons" — lands on the same series. Additive — run **before** (or right as) the deploy; the TV pages error until it has run. Verified on a copy of the previous schema holding a duplicate season number: re-run is a no-op, `migrate diff` empty after. |
| `026-clear-tv.sql` | **One-time, destructive, asked for (2026-10-02):** deletes every season, series and TV universe so the library can be rebuilt from TMDB. Needs 025 first. Guarded like 024: does nothing once any show has been imported. Verified: before 025 it errors and deletes nothing; after 025 it empties all three tables; after an import it skips with every row intact. |
| `027-anime-mal.sql` | Adds `Anime.malId` (unique) — on MyAnimeList each season is its own entry, so the link is per row. Additive — run **before** (or right as) the deploy; the anime pages error until it has run. Verified on a copy of the previous schema with hand-entered anime: re-run is a no-op, `migrate diff` empty after. |
| `028-clear-anime.sql` | **Optional, one-time, destructive:** deletes every anime, anime series and anime universe for a clean rebuild from MyAnimeList. Offered, not assumed (the user said "the same" as TV). Needs 027 first; guarded like 024/026 — does nothing once anything has been imported. Verified: before 027 it errors and deletes nothing; after 027 it empties all three tables (on a copy); after an import it skips. |
| `029-shopping.sql` | Creates `Shop` for the Shopping section: name, address, a free-text category, and what you liked / didn't. Additive, **RLS on** — run **before** (or right as) the deploy; the Shopping pages error until it has run, nothing else does. Verified on a copy of the schema: re-run is a no-op, `migrate diff` empty after. |
| `030-shop-products.sql` | Creates `ShopProduct`: products under a shop, each with a name and a comment of its own; deleting a shop deletes its products (`ON DELETE CASCADE`). Additive, **RLS on**, requires 029 — run **before** (or right as) the deploy; the Shopping pages error until it has run. Verified on a copy of the schema: re-run is a no-op, `migrate diff` empty after. |
| `031-fund-source.sql` | Adds the `FundSource` enum (`BASE`/`EXTRA`) and a `source` column, default `BASE`, to `Expense` and `Subscription`, saying which card paid: the monthly budget or additional income. Additive and harmless to the old code, so it can run while the current site is live. The new code needs it: the finance pages error until it has run, and phone-logged expenses wait on the device meanwhile. Verified on a copy of the schema: existing rows become `BASE`, a re-run is a no-op, `migrate diff` empty after. |
| `032-manga-mal.sql` | Adds `Manga.malId` (unique) — on MyAnimeList a manga is one entry for the whole series, so the link is per row. Additive — run **before** (or right as) the deploy; the manga pages error until it has run. Verified on the local copy of the schema: re-run is a no-op, `migrate diff` empty after. |
| `033-installments.sql` | Creates `Installment` (name, total, count, first year/month, `source`) for purchases paid in monthly installments; RLS on. Also creates the `FundSource` type if 031 hasn't run (same definition, so they can run in either order). Additive — run **before** (or right as) the deploy; the finance pages error until it has run. Verified: twice on the local copy (no-op the second time, `migrate diff` empty), and on an empty database without 031. |
| `034-flashcards-quick-tests.sql` | Adds `VocabRunKind` / `VocabCardState`, `VocabCard` and `VocabReview` for SAT flashcards, plus `kind`/`pool` on `VocabRun` so a quick test never becomes the full run. Additive — run **before** (or right as) the deploy; the SAT Vocabulary pages error until it has run. |
| `035-book-openlibrary.sql` | Adds `Book.openLibraryId` (unique) — on Open Library a work is the book itself, so the link is per row. Additive — run **before** (or right as) the deploy; the book pages error until it has run. |
| `036-book-google-books.sql` | Adds `Book.googleBooksId` (unique) — Google Books is edition-centric, so search collapses volumes by title + author and a row remembers at most one. Additive — run **before** (or right as) the deploy; the book pages error until it has run. |
| `037-book-owned-kindle.sql` | Adds `Book.ownedKindle` (default false). `owned` stays the physical copy. Additive — run **before** (or right as) the deploy; the book pages error until it has run. |
| `038-diet-tracking.sql` | Creates `MealCheck` (a meal ticked off on a date, named by its row label) and `WaterIntake` (water drunk, one row per entry), RLS on both. Additive, and the Diet page shows the plan without it — only ticking meals and logging water wait for it. Verified on the local copy of the schema: re-run is a no-op, `migrate diff` empty after. |
| `039-study-tasks.sql` | Creates the study planner: `StudySubject`, `StudyCategory`, `StudyTask`, `StudySubtask`, and the priority and status enums. Seeds the seven default categories only while the category table is empty, so a re-run does not undo a rename. Deleting a subject or category sets the task's link to null; deleting a task deletes its steps. Additive, RLS on — run **before** (or right as) the deploy. The Planner page says so until it has run; the rest of Study does not read these tables. |
| `040-gpa.sql` | Creates `GpaLesson` for the GPA calculator: weekly hours and the marks for each half of the year. Averages are computed, not stored. Additive, RLS on — run **before** (or right as) the deploy. The GPA page still opens without it and says saving waits for it. |
| `041-meal-choices.sql` | Adds `status` (`ate` / `skipped`), `changes` (the add-ons and trims an eaten meal was eaten with) and `extras` (what was eaten on top) to `MealCheck`, so a meal can be skipped and the rest of the day rebalances. Existing rows default to eaten as planned. Additive — plain ticks keep working before it runs; skipping and extras wait for it. |
| `042-media-shares.sql` | Creates `MediaShare`: media sent to a friend's site and received from it, with the receiver's deadline and when it was finished (`docs/media-exchange.md`). Additive, RLS on — run **before** (or right as) the deploy. The portal still opens without it and says the exchange is waiting for it. |
| `043-gpa-announced.sql` | Adds `announced` to `GpaLesson`: the marks that are the announced result rather than a prediction. Empty by default, so existing marks stay predictions. Additive — the GPA page keeps working before it runs; the announced checkboxes wait for it. |
| `044-skin-care.sql` | Creates `SkinCareCheck` (a step of the skin care routine ticked off on a date, named by its key in `lib/skin-care.ts`), RLS on. Additive — the Skin Care page shows the routine without it; only ticking steps off waits for it. Verified on the local copy of the schema: re-run is a no-op, `migrate diff` empty after. |
| `045-login-attempts.sql` | Creates `LoginAttempt` (the login throttle: attempts per IP in a 15-minute window), RLS on. Additive — logging in works without it, the throttle then counts in each server instance's memory as before. Verified on the local copy of the schema: re-run is a no-op, `migrate diff` empty after. |

## How 019 was verified

It is the only migration so far that both deletes tables and has to preserve what was in them,
so it was run against a throwaway PostgreSQL 16 built from the *previous* schema and seeded with
the cases that could break it: two modules sharing a title (the new unique index), a module with
no stats (an old plain calendar event), a completed task with XP, a failed task with real time on
it but no XP, a task never started, and a free study session that had already paid. Checked for:

- total XP and every per-stat total **identical** before and after (315, unchanged)
- total seconds studied **identical** before and after (9,300, unchanged)
- the duplicate title disambiguated to `Study` and `Study (2)` rather than either failing or
  dropping one
- the failed task's time carried across — an hour spent on something you then failed was always
  counted as studied, and still is
- the never-started task creating no session
- `prisma migrate diff` reporting **no difference** against `schema.prisma`
- a second run changing nothing: same XP, same seconds, same row counts, still no difference
- all nine calendar tables and both enums gone, RLS on `Module`, `StudySession` and `XpAward`

Then end-to-end against the migrated database over real HTTP: starting a module session
snapshots that module's stats, stopping pays one XP per whole minute, a second stop pays nothing,
a stat-less or unknown module is refused, free study rolls three, and deleting a module leaves
its sessions, seconds and XP untouched and still readable by name.

## How 001 was verified

Rather than trusting it by inspection, it was run against a throwaway PostgreSQL 16
instance seeded to match the production schema, and checked for:

- a clean first run, and a second run that is a complete no-op (idempotency)
- `ON DELETE CASCADE` actually removing issues when their publisher is deleted
- the `(titleId, issueNumber)` unique constraint rejecting a duplicate issue
- `issueNumber` ordering numerically (`#0 #1 #1.5 #2 #10`, not string order)
- `prisma migrate diff` reporting **no** residual drift for any table it touches

## How 004–007 were verified

Same bar as 001, against a throwaway PostgreSQL 16 pushed to the previous schema:

- clean first run, second run a complete no-op
- `prisma migrate diff` reporting an **empty** migration against `schema.prisma`
- the `seriesName` backfill collapsing rows that shared a name into one series, while
  rows with a NULL or empty name stayed standalone
- deleting a universe leaving its series intact, and deleting a series leaving its
  seasons intact (`SET NULL`, verified as `confdeltype = 'n'` on both foreign keys)
- every season reachable through exactly one path, and a series inside a universe
  absent from the section's main page
- `Anime.season` still typed `AnimeSeason` afterwards
