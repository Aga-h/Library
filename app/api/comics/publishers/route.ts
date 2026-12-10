import { NextRequest, NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { isUniqueViolation } from "@/lib/prisma-errors";
import { readJson, withErrors } from "@/lib/api-errors";

const createPublisherSchema = z.object({
  name: z.string().min(1, "Name is required"),
  notes: z.string().optional(),
});

async function GETHandler() {
  const publishers = await db.comicPublisher.findMany({ orderBy: { name: "asc" } });
  return NextResponse.json(publishers);
}

async function POSTHandler(request: NextRequest) {
  const body = await readJson(request);
  const result = createPublisherSchema.safeParse(body);

  if (!result.success) {
    return NextResponse.json(
      { error: "Validation failed", issues: result.error.issues },
      { status: 400 }
    );
  }

  const data = result.data;
  const name = data.name.trim();

  try {
    const publisher = await db.comicPublisher.create({
      data: {
        name,
        notes: data.notes || null,
      },
    });
    revalidateTag("library-stats", { expire: 0 });
    return NextResponse.json(publisher, { status: 201 });
  } catch (e) {
    if (isUniqueViolation(e)) {
      return NextResponse.json(
        { error: `A publisher named "${name}" already exists` },
        { status: 409 }
      );
    }
    throw e;
  }
}

export const GET = withErrors(GETHandler);
export const POST = withErrors(POSTHandler);
