"use client";

import { useRouter } from "next/navigation";
import SearchInput from "@/components/ui/SearchInput";

/** The search page's box: typing replaces `?q=`, so the results follow and the back button skips
 *  every keystroke. Focused on arrival when there is nothing searched yet. */
export default function LibrarySearchBox({ q }: { q: string }) {
  const router = useRouter();
  return (
    <SearchInput
      defaultValue={q}
      placeholder="Search your library"
      wide
      autoFocus={!q}
      onSearch={(value) => {
        const v = value.trim();
        router.replace(v ? `/library/search?q=${encodeURIComponent(v)}` : "/library/search");
      }}
    />
  );
}
