// "Download my data" (GET /api/export): every table of the site in one JSON file, written a table at
// a time so the whole database is never one string in memory. This is the file's shape; the route
// reads the tables and streams these pieces in order.
//
// {
//   "exportedAt": "2026-12-10T08:00:00.000Z",
//   "notInDatabase": ["SkinCareCheck"],     ← tables whose migration has not been run yet
//   "tables": {
//     "Book": [
//       {…one row a line…}
//     ],
//     …
//   }
// }

/** Left out: the login throttle's rows are visitors' IP addresses and counters, not the owner's data. */
export const LEFT_OUT: readonly string[] = ["LoginAttempt"];

export function backupFilename(day: string): string {
  return `myportal-backup-${day}.json`;
}

/** Everything before the first table. */
export function backupHead(exportedAt: string, notInDatabase: string[]): string {
  return `{\n  "exportedAt": ${JSON.stringify(exportedAt)},\n  "notInDatabase": ${JSON.stringify(notInDatabase)},\n  "tables": {`;
}

/** One table: its name and its rows, a row a line. `first` leaves out the comma before it. */
export function backupTable(name: string, rows: unknown[], first: boolean): string {
  const body = rows.length ? `\n${rows.map((r) => `      ${JSON.stringify(r)}`).join(",\n")}\n    ` : "";
  return `${first ? "" : ","}\n    ${JSON.stringify(name)}: [${body}]`;
}

/** Everything after the last table. */
export function backupFoot(): string {
  return "\n  }\n}\n";
}
