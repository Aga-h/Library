/**
 * Narrow an untrusted query-string value to a known enum member.
 *
 * List pages previously did `status as BookStatus` straight from searchParams into Prisma, so
 * `?status=nonsense` threw inside the query and surfaced as an uncaught 500. On a page the
 * right behaviour is to ignore an unrecognised filter; API routes should return 400 instead.
 */
export function asEnum<const T extends readonly string[]>(
  value: string | null | undefined,
  allowed: T
): T[number] | undefined {
  return value != null && (allowed as readonly string[]).includes(value)
    ? (value as T[number])
    : undefined;
}

/**
 * For an API route: the first query-string filter whose value isn't one of its allowed members, or
 * null when all are fine (or absent). The caller answers 400 naming it.
 */
export function badFilter(
  params: URLSearchParams,
  filters: Record<string, readonly string[]>
): string | null {
  for (const [name, allowed] of Object.entries(filters)) {
    const value = params.get(name);
    if (value && !allowed.includes(value)) return name;
  }
  return null;
}
