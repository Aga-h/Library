// Which pictures go through Next's image optimiser (`/_next/image`). It only fetches the hosts
// next.config.ts allows, and refuses (400) any other: a cover address typed in by hand from another
// site showed as a broken image on the cards. Everything not allowed is shown as it is, which is
// also what the catalogues' hotlinked covers (TMDB, MyAnimeList, Google Books, Comic Vine) need.
// Client-safe: no environment variables, so the cards and the config share it.

/** Steam's cover art, until steam-sync mirrors it into Supabase. next.config.ts allows these. */
export const STEAM_IMAGE_HOSTS = [
  "cdn.cloudflare.steamstatic.com",
  "cdn2.steamgriddb.com",
  "cdn.steamgriddb.com",
] as const;

/** Where covers mirrored into the project's Supabase bucket live; next.config.ts allows its host. */
export const MIRRORED_PATH = "/storage/v1/object/public/";

/** True when `/_next/image` will fetch `src`: resize it and serve AVIF/WebP. Else pass `unoptimized`. */
export function optimizable(src: string): boolean {
  let url: URL;
  try {
    url = new URL(src);
  } catch {
    return false;
  }
  if (url.protocol !== "https:") return false;
  if ((STEAM_IMAGE_HOSTS as readonly string[]).includes(url.hostname)) return true;
  // The project's host is only known on the server (SUPABASE_URL); any Supabase project's public
  // storage path is taken as ours.
  return url.hostname.endsWith(".supabase.co") && url.pathname.startsWith(MIRRORED_PATH);
}
