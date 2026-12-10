# Current state

**Goal:** Media library app (MyPortal) — feature work plus repo-wide audit fixes.
**Branch:** work on `claude/cool-dirac-nt2iix`; `main` is the GitHub default and what Vercel deploys.
**Updated:** 2026-12-10 — The three the owner picked ("1.2.3") are on `main`: restore from a
backup, database status, Soft Club contrast. Region / pooler questions are for later.
**History:** this file was compacted on 2026-12-10. Every finished item's full write-up (what the
owner asked, what was built, how it was checked) is in commit `275f034`'s copy:
`git show 275f034:.claude/PROGRESS.md`.

## Done

Features on `main`, newest first (details in `275f034`'s copy and `git log`):
restore from a backup and database status (portal) · Soft Club contrast · "Download my data" backup (portal) · library-wide search · optimisation pass (Next below) · SAT word list search (word or meaning, accents ignored; 658d330, another session) · security hardening (Next 16.4.6, login redirect, DB login throttle, cross-site writes, CSP) ·
flashcards on Soft Club · skin care routine + its 8 Dec revision · portal day agenda (every section's
to-dos, wash loads, weekly study goals) · December / November diet plans · wardrobe wash advice
aligned to the laundry guide · GPA calculator + announced marks · media exchange with a friend's site
(queue) · diet skip / ate-more rebalancing · floating back button · study planner · Diet as a
home-screen app (offline) and Scriptable widgets · Self Care section · Books from Google Books
(editions Cover Flow, physical/Kindle, page counts) · comics from Comic Vine · movies and TV from
TMDB · anime and manga from MyAnimeList (+ whole-list import) · looks (Soft Club default; Acid,
Early Cyber, Cyberdelia, Classic archived) · flashcards (SM-2) + quick tests · SAT vocabulary ·
daily review + nightly routine · weekly study goals · finances (pots, installments, offline logger) ·
shopping (metro map, products) · auto-derived status · media hierarchies.

## Next

Optimisation pass, 2026-12-10 (on `claude/cool-dirac-nt2iix`):

- [x] **Exchange schemas out of the portal's browser bundle** (`lib/media-share-schema.ts`): the
      portal shipped all of zod. 410fa31.
- [x] **Library dashboard fresh after a change**: `revalidateTag("library-stats", { expire: 0 })`
      (64 sites; "max" showed old counts once), and its three query batches as one. 5da25fe.
- [x] **Fewer sequential DB round trips** (908c8f3): Prisma `relationJoins` (103 pages' HTML + RSC
      payload byte-identical with and without it), list pages stream their shell and read stats +
      grid side by side, `openSession` cached per render, Study reads the planner alongside, pool
      5 → 10. Local copy at 100 ms per trip: Books/Anime 420 → 109 ms, detail pages 313 → 110,
      Comics 315 → 108, Study 618 → 212, portal 531 → 217.
- [x] **Bad input is a 400, not a 500** (0efb02a): a fuzz of 123 routes found 443 bad answers.
      Every route reads its body with `readJson`, `withErrors` turns Postgres' "invalid text"
      (a NUL byte) into 400 and a missing row into 404, list GETs reject an unknown status /
      language / platform filter. What is left locally is the mirror and Steam routes' missing keys.
- [x] **SAT vocabulary** one round trip less on the test and quick test pages (3f35e74); **daily
      review** reads the run's answered count in its one batch (5147257).
- [x] **Filter dropdowns named** for screen readers (30d069e) — a rendered sweep of every page at
      1280 and 390 px now finds no unnamed control.
- [x] **Covers from any site show on cards** (6adb577): a hand-entered cover from a host outside
      `remotePatterns` was a broken 400 card. `lib/image-hosts.ts` names the optimised hosts once;
      detail pages use `next/image` with `sizes`.
- [x] **`npm test` is `scripts/run-tests.mjs`** (c8fe81b): finds every `scripts/test-*.mjs`, runs
      them side by side, one line per pass, whole output on a failure; `npm test -- wash gpa`.
- Looked at and left: trigram indexes (search is `ILIKE` on small tables, 0.4 ms), client bundles
  (largest page chunk 17 KB gzipped), `loadMonth`'s upsert (no write when the row exists).
- [x] **Merged to `main`** (8c83508), after merging in `main`'s SAT word list search. The pool is
      10 except behind Supabase's session pooler, where it stays 5 (read from DATABASE_URL, f7dfd6d).
- [x] **Library-wide search** (owner said yes, 2026-12-10) — 49ef76f: `/library/search` under
      Dashboard, every type's matches as its own cards (10 a type + "All N in Books"); list pages
      and the search now match `%` and `_` literally (`containsText`). Checked 1180 / 390.
- [x] **Download my data** (owner said yes, 2026-12-10) — 5dc0f19: portal → Backup → a JSON file of
      every table (`GET /api/export`, streamed, `SELECT *` so pending migrations don't break it,
      `LoginAttempt` left out). Checked: 47 tables / 29,889 rows equal to the DB, missing table
      and column, a failing table cuts the file off, 401 signed out. No restore yet — ask if wanted.
- Noticed, not changed: a NUL byte in a list page's `?q=` errors its grid (owner-only pages).
- [x] **Last multi-trip pages** (2026-12-10, owner: "anything else that can be done"): finance month
      526 → 113 ms (its budget `upsert` was a 5-statement transaction; 173e70a), flashcards and quick
      test ~357 → ~216, shop edit 211 → 111, a flashcard answer 0.85 → 0.73 s (9c27278). Output
      byte-identical before/after. Every other page is one round trip (+ pool waves on the portal).
- **Found, for the region talk:** `lib/db.ts` closes idle connections after 5 s, so a page opened
  after reading the last one for 5 s+ reconnects first: at 100 ms a trip, Books 111 → 427 ms, portal
  320 → 633. Cheap if Supabase is in Tokyo (hnd1), costly if not. A longer `idleTimeoutMillis`
  would keep them, but `attachDatabasePool` keeps the function alive that long (Vercel bills it):
  the owner's call. A flashcard answer is 7 trips (5 are its transaction); one SQL statement could
  make it 4 — only worth it if the database stays far away.
- [x] **Soft Club contrast** (owner, 2026-12-10: "3"): label words cyan → `#17609f` (brackets and
      glows stay cyan; navy signs and shop notes keep their own colour), title readout gray-500 →
      gray-600. Measured on every page at 1180/390 against the real sky behind each one: labels
      pass AA in 418/441 places (was 0), readouts 137/168 (was 0). soft-club.md §3 and §12 updated.
- [x] **Database status** (owner: "2"): the portal's Database section compares what the code
      expects (Prisma client) with the database's catalog (one 1 ms query, streamed in) and lists
      the files in `prisma/manual-migrations/` that add what is missing, in order, each with Copy
      SQL and the SQL shown; row level security off is one generated line a table. Checked: up to
      date, and a database behind on 034/037/045 + RLS (order, clipboard = file, 1180/390).
- [x] **Restore from a backup** (owner: "1"): portal → Backup → Restore from a backup. Default
      chosen: adds back every row of the file the site doesn't have, changes and deletes nothing;
      it shows what it would add first (a dry run, rolled back), then "Restore N rows". Checked on
      the local test database (29,890 rows): 1,086 deleted rows (a vocab run with its 1,069
      questions, a comic publisher with everything under it, a shop, study sessions, XP, an
      expense) came back and a re-export matched the original row for row; a second restore adds
      0; an edited row stays edited; a refused row → 400, nothing kept; not a backup / bad gzip /
      cut short → 400; 1180 / 390. Up to 4.5 MB gzipped a request (the test data's 8.9 MB file
      packs to 1.5). Limit: a deleted series, universe, module, subject or category comes back,
      but the rows that pointed at it stay unlinked (rows already here are never changed).
- [ ] Later, with the owner: the Supabase project's region (`vercel.json` pins functions to Tokyo
      `hnd1`) and DATABASE_URL's port (6543 or the session pooler's 5432). Soft Club: one step
      darker for the last contrast misses, and the light secondary greys (soft-club.md §12).

## Blocked / needs the user

- **Which SQL is still to run: see the portal's Database section** (from 2026-12-10). It checks the
  live database, so the "run …sql" items below may already be done; it lists only what is missing.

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
