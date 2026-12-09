// The nightly job's credential. It must fail closed: an unset or short REPORT_TOKEN matches
// nothing, so a missing environment variable can never become an open endpoint.
//
// Run: node --experimental-strip-types scripts/test-report-token.mjs
import { verifyReportToken, verifyWidgetToken, widgetMayCall, widgetTokenRefusal, WIDGET_ROUTES, REPORT_TOKEN_MIN_LENGTH, REPORT_PATH, sameSecret, crossSiteWrite } from "../lib/session.ts";

let pass = 0;
const failures = [];
function ok(cond, label) { if (cond) pass++; else failures.push(label); }

const TOKEN = "k3Jq9vX2mP8wL5nR7tY4zB6cD1fG0hAe"; // 32 characters
const bearer = (t) => `Bearer ${t}`;

ok(TOKEN.length === REPORT_TOKEN_MIN_LENGTH, "fixture sits exactly on the minimum");
ok(REPORT_PATH === "/api/study/review", "the token opens exactly one path");

ok(await verifyReportToken(bearer(TOKEN), TOKEN), "the right token passes");
ok(await verifyReportToken(bearer(TOKEN), `  ${TOKEN}\n`), "a stray newline pasted into the dashboard still matches");
ok(await verifyReportToken(`Bearer   ${TOKEN}  `, TOKEN), "surrounding spaces in the header are ignored");

ok(!(await verifyReportToken(bearer(TOKEN), undefined)), "unset REPORT_TOKEN: nothing passes");
ok(!(await verifyReportToken(bearer(""), "")), "empty token and empty header do not match each other");
ok(!(await verifyReportToken("Bearer ", "")), "…nor a bare prefix");
ok(!(await verifyReportToken(bearer("short"), "short")), "a token under the minimum is refused even when it matches");
ok(!(await verifyReportToken(bearer(TOKEN.slice(0, -1)), TOKEN.slice(0, -1))), "31 characters is one too few");

ok(!(await verifyReportToken(bearer(TOKEN + "x"), TOKEN)), "a longer token fails");
ok(!(await verifyReportToken(bearer(TOKEN.slice(0, -1)), TOKEN)), "a truncated token fails");
ok(!(await verifyReportToken(bearer(TOKEN.replace("k", "K")), TOKEN)), "case matters");
ok(!(await verifyReportToken(bearer("x".repeat(32)), TOKEN)), "a different token of the same length fails");
ok(!(await verifyReportToken(TOKEN, TOKEN)), "the token without the Bearer scheme fails");
ok(!(await verifyReportToken(`Basic ${TOKEN}`, TOKEN)), "a different scheme fails");
ok(!(await verifyReportToken(`bearer ${TOKEN}`, TOKEN)), "the scheme is matched exactly");
ok(!(await verifyReportToken(null, TOKEN)), "no header fails");

// The phone widgets' token: the same fail-closed check, and only the calls the widgets make.
ok(await verifyWidgetToken(bearer(TOKEN), TOKEN), "the widget token passes the same check");
ok(!(await verifyWidgetToken(bearer(TOKEN), undefined)), "unset WIDGET_TOKEN: nothing passes");
ok(!(await verifyWidgetToken(bearer("short"), "short")), "a short WIDGET_TOKEN is refused even when it matches");
ok(WIDGET_ROUTES.length === 3, "the widget token opens exactly three calls");
ok(widgetMayCall("GET", "/api/self-care/day"), "it reads the day");
ok(widgetMayCall("PUT", "/api/self-care/meals"), "it ticks a meal");
ok(widgetMayCall("POST", "/api/self-care/water"), "it logs water");
ok(!widgetMayCall("DELETE", "/api/self-care/water/abc"), "it cannot delete water entries");
ok(!widgetMayCall("GET", "/api/self-care/meals"), "the right path with another method fails");
ok(!widgetMayCall("POST", "/api/self-care/day"), "…both ways");
ok(!widgetMayCall("GET", "/api/self-care/day/x"), "nothing under an allowed path");
ok(!widgetMayCall("GET", "/api/self-care/dayx"), "nor a longer name sharing its start");
ok(!widgetMayCall("GET", REPORT_PATH), "not the study review");
ok(!widgetMayCall("GET", "/self-care"), "not the pages");
ok(!widgetMayCall("get", "/api/self-care/day"), "methods are matched exactly");
// A refused widget is told which side to fix, never the token itself.
ok(/no WIDGET_TOKEN/.test(widgetTokenRefusal(undefined)), "unset on the site: says the site has none");
ok(/no WIDGET_TOKEN/.test(widgetTokenRefusal("  ")), "…as does a blank one");
ok(/no WIDGET_TOKEN/.test(widgetTokenRefusal("short")), "…and one too short to ever match");
ok(/doesn't match/.test(widgetTokenRefusal(TOKEN)), "set on the site: says the two differ");
ok(!widgetTokenRefusal(TOKEN).includes(TOKEN), "the message never carries the token");

// The site password's comparison: exact, whatever the length.
ok(await sameSecret("correct horse", "correct horse"), "the same password matches");
ok(!(await sameSecret("correct hors", "correct horse")), "one character short fails");
ok(!(await sameSecret("correct horse ", "correct horse")), "a trailing space is a different password");
ok(!(await sameSecret("Correct horse", "correct horse")), "case matters");
ok(!(await sameSecret("", "correct horse")), "empty fails");

// Writes sent by another site's page are refused; reads and calls from no page are not.
const HOST = "otuzbir.world";
ok(!crossSiteWrite("POST", `https://${HOST}`, HOST), "a write from this site passes");
ok(!crossSiteWrite("DELETE", `https://${HOST}`, "OTUZBIR.world"), "the host is matched without case");
ok(!crossSiteWrite("POST", "http://localhost:3100", "localhost:3100"), "the port is part of the host");
ok(crossSiteWrite("POST", "http://localhost:3000", "localhost:3100"), "…so another port is another site");
ok(crossSiteWrite("POST", "https://evil.example", HOST), "a write from another site is refused");
ok(crossSiteWrite("PUT", `https://${HOST}.evil.example`, HOST), "…however its name begins");
ok(crossSiteWrite("PATCH", `https://www.${HOST}`, HOST), "…a subdomain included");
ok(crossSiteWrite("POST", "null", HOST), "Origin: null is not this site");
ok(crossSiteWrite("POST", `https://${HOST}`, null), "no host to compare: refused");
ok(!crossSiteWrite("POST", null, HOST), "no Origin (widgets, the friend's server): passes on to the token checks");
ok(!crossSiteWrite("GET", "https://evil.example", HOST), "reads are not writes");
ok(!crossSiteWrite("HEAD", "https://evil.example", HOST), "…nor HEAD");
ok(!crossSiteWrite("OPTIONS", "https://evil.example", HOST), "…nor a preflight");

if (failures.length) {
  console.error(`${pass} passed, ${failures.length} failed\n`);
  for (const f of failures) console.error("  ✗ " + f);
  process.exit(1);
}
console.log(`${pass} passed, 0 failed`);
