// Structural check rather than an instanceof against Prisma's error class — the driver-adapter
// client re-exports those from a path that shifts between versions.
export function isUniqueViolation(e: unknown): boolean {
  return (
    typeof e === "object" &&
    e !== null &&
    "code" in e &&
    (e as { code?: unknown }).code === "P2002"
  );
}

/** The row to update or delete wasn't there (P2025) — someone deleted it first. */
export function isNotFound(e: unknown): boolean {
  return (
    typeof e === "object" &&
    e !== null &&
    "code" in e &&
    (e as { code?: unknown }).code === "P2025"
  );
}

/** A row pointed at a parent that isn't there (P2003) — say, a shop deleted a moment earlier. */
export function isForeignKeyViolation(e: unknown): boolean {
  return (
    typeof e === "object" &&
    e !== null &&
    "code" in e &&
    (e as { code?: unknown }).code === "P2003"
  );
}

/** The table isn't there (P2021): code deployed ahead of the migration that creates it. */
export function isMissingTable(e: unknown): boolean {
  return (
    typeof e === "object" &&
    e !== null &&
    "code" in e &&
    (e as { code?: unknown }).code === "P2021"
  );
}

/** A column isn't there (P2022): code deployed ahead of the migration that adds it. */
export function isMissingColumn(e: unknown): boolean {
  return (
    typeof e === "object" &&
    e !== null &&
    "code" in e &&
    (e as { code?: unknown }).code === "P2022"
  );
}

/** Postgres refused the text itself (22021): a NUL byte, which `%00` in an address or a body sends. */
export function isInvalidText(e: unknown): boolean {
  const cause = (e as { meta?: { driverAdapterError?: { cause?: { code?: unknown } } } } | null)?.meta
    ?.driverAdapterError?.cause;
  return cause?.code === "22021";
}

/**
 * A raw query refused a row (Postgres classes 22 and 23: a value of the wrong type, a required one
 * missing, a broken rule): Postgres's own message, which names the value or column. Null otherwise.
 */
export function refusedRow(e: unknown): string | null {
  if ((e as { code?: unknown } | null)?.code !== "P2010") return null;
  const cause = (e as { meta?: { driverAdapterError?: { cause?: { originalCode?: unknown; originalMessage?: unknown } } } })
    .meta?.driverAdapterError?.cause;
  return typeof cause?.originalCode === "string" && /^2[23]/.test(cause.originalCode) && typeof cause.originalMessage === "string"
    ? cause.originalMessage
    : null;
}
