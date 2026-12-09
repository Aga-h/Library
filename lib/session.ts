// Signed session tokens. The cookie must never contain AUTH_SECRET itself — a leaked cookie
// would then be the environment secret, unrevocable and shared by every session.
//
// Uses Web Crypto, which is available both in the proxy and in route handlers, so one
// implementation serves both. (The proxy runs on the Node.js runtime as of Next 16.)

const encoder = new TextEncoder();

export const SESSION_COOKIE = "session";
export const SESSION_MAX_AGE = 60 * 60 * 24 * 30; // 30 days

interface Payload {
  /** issued-at, epoch seconds */
  iat: number;
  /** expires-at, epoch seconds */
  exp: number;
  /** random, so two tokens issued in the same second still differ */
  jti: string;
}

function b64urlEncode(bytes: Uint8Array): string {
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

// Returns an ArrayBuffer-backed view explicitly: Uint8Array.from() widens to ArrayBufferLike,
// which crypto.subtle's BufferSource parameter rejects under strict TS.
function b64urlDecode(s: string): Uint8Array<ArrayBuffer> {
  const b64 = s.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(s.length / 4) * 4, "=");
  const bin = atob(b64);
  const out = new Uint8Array(new ArrayBuffer(bin.length));
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function hmacKey(secret: string): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"]
  );
}

export async function createSessionToken(secret: string): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  const payload: Payload = {
    iat: now,
    exp: now + SESSION_MAX_AGE,
    jti: b64urlEncode(crypto.getRandomValues(new Uint8Array(12))),
  };
  const body = b64urlEncode(encoder.encode(JSON.stringify(payload)));
  const sig = await crypto.subtle.sign("HMAC", await hmacKey(secret), encoder.encode(body));
  return `${body}.${b64urlEncode(new Uint8Array(sig))}`;
}

/** Constant-time via crypto.subtle.verify — no early-exit string compare. */
export async function verifySessionToken(token: string | undefined, secret: string): Promise<boolean> {
  if (!token) return false;
  const dot = token.lastIndexOf(".");
  if (dot <= 0) return false;

  const body = token.slice(0, dot);
  const sig = token.slice(dot + 1);

  try {
    const ok = await crypto.subtle.verify(
      "HMAC",
      await hmacKey(secret),
      b64urlDecode(sig),
      encoder.encode(body)
    );
    if (!ok) return false;

    const payload = JSON.parse(new TextDecoder().decode(b64urlDecode(body))) as Payload;
    return typeof payload.exp === "number" && payload.exp > Math.floor(Date.now() / 1000);
  } catch {
    return false;
  }
}

// ─── Writes from another site ────────────────────────────────────────────────

const WRITE_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

/**
 * Whether a write was sent by a page on another site. The session cookie is SameSite=lax, which
 * already keeps it off another site's POST; this is the second layer, the check Next makes for
 * Server Actions: the Origin header against the host the request was sent to. A browser sends
 * Origin with every write. Calls without one — the phone widgets, the friend's server, the nightly
 * job — are not from a page, and their tokens are checked as before. `Origin: null` (a sandboxed
 * frame, a redirect from elsewhere) is not this site.
 */
export function crossSiteWrite(method: string, origin: string | null, host: string | null): boolean {
  if (!WRITE_METHODS.has(method) || origin === null) return false;
  if (!host) return true;
  try {
    return new URL(origin).host !== host.toLowerCase();
  } catch {
    return true;
  }
}

// ─── The nightly report's token ──────────────────────────────────────────────

/**
 * The scheduled review reads exactly one endpoint with its own token, rather than holding the
 * site password — which would unlock everything, including writes.
 */
export const REPORT_PATH = "/api/study/review";

/** Shorter tokens are refused outright, so a weak one cannot be set by accident. */
export const REPORT_TOKEN_MIN_LENGTH = 32;

/**
 * Checks an `Authorization: Bearer …` header against REPORT_TOKEN.
 *
 * Fails closed: with the token unset or too short nothing matches, so a blank variable can never
 * turn into `"" === ""`. The comparison is over SHA-256 digests — always 32 bytes — with no early
 * exit, so it reveals neither the token's length nor where the first wrong character is.
 */
export async function verifyReportToken(
  header: string | null,
  expected: string | undefined,
): Promise<boolean> {
  const want = expected?.trim();
  if (!want || want.length < REPORT_TOKEN_MIN_LENGTH) return false;
  if (!header?.startsWith("Bearer ")) return false;
  const presented = header.slice("Bearer ".length).trim();
  if (presented === "") return false;
  return sameSecret(presented, want);
}

/**
 * Whether two secrets are equal, compared over their SHA-256 digests — always 32 bytes — with no
 * early exit, so the time taken reveals neither the length nor where the first wrong character is.
 */
export async function sameSecret(presented: string, expected: string): Promise<boolean> {
  const [a, b] = await Promise.all([
    crypto.subtle.digest("SHA-256", encoder.encode(presented)),
    crypto.subtle.digest("SHA-256", encoder.encode(expected)),
  ]);
  const x = new Uint8Array(a);
  const y = new Uint8Array(b);
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x[i] ^ y[i];
  return diff === 0;
}

// ─── The phone widgets' token ────────────────────────────────────────────────

/**
 * The Scriptable widgets on the phone read the day's meals, tick them off and log water with
 * their own token, WIDGET_TOKEN, rather than the site password: it opens these calls and nothing
 * else, and changing it in Vercel locks out a lost phone without touching anything else.
 */
export const WIDGET_ROUTES = [
  "GET /api/self-care/day",
  "PUT /api/self-care/meals",
  "POST /api/self-care/water",
] as const;

/** Whether the widgets' token may make this call: an exact method and path, nothing under it. */
export function widgetMayCall(method: string, pathname: string): boolean {
  return (WIDGET_ROUTES as readonly string[]).includes(`${method} ${pathname}`);
}

/** The same fail-closed check as REPORT_TOKEN's, against WIDGET_TOKEN. */
export const verifyWidgetToken = verifyReportToken;

/**
 * Why a widget's token was refused, said to the phone: the site has no usable WIDGET_TOKEN (unset,
 * under 32 characters, or set without a redeploy), or the two differ. Telling them apart is what
 * lets a widget that can't connect say which side to fix; neither reveals the token.
 */
export function widgetTokenRefusal(expected: string | undefined): string {
  return (expected?.trim().length ?? 0) >= REPORT_TOKEN_MIN_LENGTH
    ? "The token on this phone doesn't match WIDGET_TOKEN on the site."
    : "The site has no WIDGET_TOKEN yet. Add it in Vercel (32 or more characters), then redeploy.";
}

// ─── The friend's site ───────────────────────────────────────────────────────

/**
 * The friend's site sends media here, and says when it's finished what was sent from here, with
 * EXCHANGE_TOKEN — the same value set on both sites. It opens these two calls and nothing else.
 * See docs/media-exchange.md.
 */
const FRIEND_ROUTES = [
  /^POST \/api\/exchange\/inbox$/,
  /^POST \/api\/exchange\/inbox\/[0-9a-f-]{36}\/finished$/,
];

/** Whether the friend's token may make this call: an exact method and path. */
export function friendMayCall(method: string, pathname: string): boolean {
  const call = `${method} ${pathname}`;
  return FRIEND_ROUTES.some((r) => r.test(call));
}

/** The same fail-closed check as REPORT_TOKEN's, against EXCHANGE_TOKEN. */
export const verifyFriendToken = verifyReportToken;
