import { NextRequest, NextResponse } from "next/server";
import { SESSION_COOKIE, SESSION_MAX_AGE, createSessionToken, sameSecret } from "@/lib/session";
import { withErrors } from "@/lib/api-errors";
import { db } from "@/lib/db";
import { isMissingTable } from "@/lib/prisma-errors";

// Fixed-window, per-IP throttle on password attempts. Counted in the database (LoginAttempt), so
// every server instance sees the same count and a cold start doesn't wipe it.
const WINDOW_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 10;

// Until 045-login-attempts.sql has run: the count kept in this instance's memory, as before.
const memory = new Map<string, { count: number; resetAt: number }>();

function rateLimitedInMemory(ip: string, now: number): boolean {
  const entry = memory.get(ip);
  if (!entry || now > entry.resetAt) {
    memory.set(ip, { count: 1, resetAt: now + WINDOW_MS });
    return false;
  }
  entry.count++;
  return entry.count > MAX_ATTEMPTS;
}

/** Counts this attempt and says whether the address is over the limit. */
async function rateLimited(ip: string): Promise<boolean> {
  const now = new Date();
  try {
    // Ended windows go first — anyone's, so the table holds only the last 15 minutes' addresses —
    // then this attempt is counted in one upsert, which Postgres runs as a single statement.
    await db.loginAttempt.deleteMany({ where: { resetAt: { lte: now } } });
    const { count } = await db.loginAttempt.upsert({
      where: { ip },
      create: { ip, count: 1, resetAt: new Date(now.getTime() + WINDOW_MS) },
      update: { count: { increment: 1 } },
      select: { count: true },
    });
    return count > MAX_ATTEMPTS;
  } catch (e) {
    if (isMissingTable(e)) return rateLimitedInMemory(ip, now.getTime());
    throw e;
  }
}

/** A right password starts the address over. */
async function clearAttempts(ip: string): Promise<void> {
  memory.delete(ip);
  try {
    await db.loginAttempt.deleteMany({ where: { ip } });
  } catch (e) {
    if (!isMissingTable(e)) throw e;
  }
}

async function POSTHandler(request: NextRequest) {
  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0].trim() ??
    request.headers.get("x-real-ip") ??
    "unknown";

  if (await rateLimited(ip)) {
    return NextResponse.json(
      { error: "Too many attempts. Try again later." },
      { status: 429 }
    );
  }

  let password: unknown;
  try {
    ({ password } = await request.json());
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  const secret = process.env.AUTH_SECRET;
  const expected = process.env.AUTH_PASSWORD;
  if (!secret || !expected || typeof password !== "string" || !(await sameSecret(password, expected))) {
    return NextResponse.json({ error: "Wrong password" }, { status: 401 });
  }

  await clearAttempts(ip);

  const response = NextResponse.json({ ok: true });
  response.cookies.set(SESSION_COOKIE, await createSessionToken(secret), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: SESSION_MAX_AGE,
    path: "/",
  });
  return response;
}

async function DELETEHandler() {
  const response = NextResponse.json({ ok: true });
  response.cookies.delete(SESSION_COOKIE);
  return response;
}

export const POST = withErrors(POSTHandler);
export const DELETE = withErrors(DELETEHandler);
