// The checks on what is posted to the exchange routes: by the friend's site, and by the portal's
// send sheet. Apart from lib/media-share.ts, which the portal's client component imports, so zod
// stays out of the browser bundle.

import { z } from "zod";
import { NOTE_MAX, SHARE_KINDS, isShareImage, isSourceId } from "@/lib/media-share";

// ─── What the other site sends ───────────────────────────────────────────────

const shortText = (max: number) => z.string().trim().min(1).max(max);

export const shareMediaSchema = z
  .object({
    kind: z.enum(SHARE_KINDS),
    sourceId: z.string().max(40),
    title: shortText(300),
    altTitle: shortText(300).nullable(),
    year: z.number().int().min(1000).max(3000).nullable(),
    image: z.string().max(1000).nullable(),
    creator: shortText(300).nullable(),
    facts: z.array(shortText(120)).max(6),
    lengthMinutes: z.number().int().positive().max(1_000_000).nullable(),
    lengthLabel: shortText(120).nullable(),
  })
  .refine((m) => isSourceId(m.kind, m.sourceId), { message: "Bad catalogue id", path: ["sourceId"] })
  // A cover from anywhere else is dropped rather than refusing the item.
  .transform((m) => ({ ...m, image: m.image && isShareImage(m.image) ? m.image : null }));

/** `POST /api/exchange/inbox` — something sent from the friend's site. */
export const inboxSchema = z.object({
  id: z.uuid(),
  sentAt: z.iso.datetime({ offset: true }),
  note: z.string().trim().max(NOTE_MAX).nullable(),
  media: shareMediaSchema,
});
export type InboxBody = z.infer<typeof inboxSchema>;

/** `POST /api/exchange/send` — from the portal's send sheet. */
export const sendSchema = z.object({
  kind: z.enum(SHARE_KINDS),
  sourceId: z.string().trim().max(40),
  note: z.string().trim().max(NOTE_MAX).optional().nullable(),
});
