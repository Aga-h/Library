// The library-wide search (/library/search): what it looks for, how it matches, and the order a
// type's matches are shown in. The list pages search with the same `containsText` on the same
// columns, so a type's "see all" link lands on exactly the matches counted here.

/** Longest query looked for; anything past it is dropped. */
export const QUERY_MAX = 100;

/** Matches of one type shown before its "see all" link. */
export const SHOWN = 10;

/**
 * The query as searched: one value (a repeated `?q=` keeps the first), trimmed, NUL bytes dropped
 * (Postgres refuses them in text, and the page would error), at most QUERY_MAX characters. Empty
 * means there is nothing to search for.
 */
export function cleanQuery(raw: string | string[] | undefined): string {
  const value = Array.isArray(raw) ? raw[0] : raw;
  return (value ?? "").replaceAll("\0", "").trim().slice(0, QUERY_MAX).trim();
}

/**
 * A case-insensitive `contains` filter that matches the text literally. Prisma puts the value into a
 * LIKE pattern as it is, so a "%" or "_" in a search matched anything ("%" found every book).
 */
export function containsText(q: string) {
  return { contains: q.replace(/[\\%_]/g, "\\$&"), mode: "insensitive" as const };
}

/**
 * A type's matches, best first: a title that starts with the query, then a title that contains it,
 * then the rest (found by author, studio and so on). Each rank keeps the order it was given in.
 */
export function rankByTitle<T>(rows: T[], q: string, title: (row: T) => string): T[] {
  const needle = q.toLowerCase();
  const rank = (row: T) => {
    const t = title(row).toLowerCase();
    return t.startsWith(needle) ? 0 : t.includes(needle) ? 1 : 2;
  };
  return rows
    .map((row, i) => ({ row, i, r: rank(row) }))
    .sort((a, b) => a.r - b.r || a.i - b.i)
    .map((x) => x.row);
}
