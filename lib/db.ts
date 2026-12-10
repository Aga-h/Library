import { Pool } from "pg";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { attachDatabasePool } from "@vercel/functions";

// Next's dev server re-evaluates server modules on every hot reload. Without this guard each
// save built a fresh Pool whose sockets were never closed, so a few dozen edits exhausted the
// database's connection slots. On Vercel the module is evaluated once per instance, so the
// guard is a no-op there.
const globalForDb = globalThis as unknown as {
  __libraryPool?: Pool;
  __libraryDb?: PrismaClient;
};

// Supabase's session pooler (*.pooler.supabase.com, port 5432) turns clients away past its pool
// size — 15 on the small plans — counted across every instance, so there each instance keeps the
// five it always had. The transaction pooler (6543) and a direct connection have room for ten.
const raw = process.env.DATABASE_URL ?? "";
const url = URL.canParse(raw) ? new URL(raw) : null;
const sessionPooler =
  !!url && url.hostname.endsWith(".pooler.supabase.com") && (url.port || "5432") === "5432";

const pool =
  globalForDb.__libraryPool ??
  new Pool({
    connectionString: process.env.DATABASE_URL!,
    // A page reads its parts side by side — the portal's day is twenty-odd queries — and every
    // query beyond the pool's size waits a whole round trip for a free connection. Five made the
    // portal five rounds deep.
    max: sessionPooler ? 5 : 10,
    idleTimeoutMillis: 5_000,
    connectionTimeoutMillis: 5_000,
  });

if (!globalForDb.__libraryPool) {
  // Lets Vercel drain the pool when the instance suspends.
  attachDatabasePool(pool);
}

export const db =
  globalForDb.__libraryDb ??
  new PrismaClient({
    adapter: new PrismaPg(pool),
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") {
  globalForDb.__libraryPool = pool;
  globalForDb.__libraryDb = db;
}
