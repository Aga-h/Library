"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";

/** Copies an update's SQL. It comes with the page, so the copy happens within the tap, as Safari needs. */
export default function CopySqlButton({ sql, name }: { sql: string; name: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(sql);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // No clipboard (an insecure page, or permission refused): the SQL is on the page to select.
    }
  }

  return (
    <button
      type="button"
      onClick={copy}
      aria-label={copied ? "Copied" : `Copy SQL: ${name}`}
      className="inline-flex items-center gap-2 max-sm:min-h-10 border border-gray-200 text-gray-700 px-3 py-1.5 rounded-lg text-sm font-semibold hover:bg-gray-50 transition-colors"
    >
      {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
      {copied ? "Copied" : "Copy SQL"}
    </button>
  );
}
