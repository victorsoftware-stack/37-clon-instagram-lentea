import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { stories } from "@/db/schema";
import { canMutateContent } from "@/lib/access";
import { assertSameOrigin, getCurrentUser } from "@/lib/auth";
import { getMediaStorage } from "@/lib/storage";

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!assertSameOrigin(request)) {
    return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  }

  const { id } = await context.params;
  if (!UUID_REGEX.test(id)) {
    return NextResponse.json({ error: "Invalid story ID" }, { status: 400 });
  }

  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const rows = await db
    .select()
    .from(stories)
    .where(eq(stories.id, id))
    .limit(1);

  if (!rows[0]) {
    return NextResponse.json({ error: "Story not found" }, { status: 404 });
  }

  if (!canMutateContent(user, rows[0].authorId, true)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  await db.delete(stories).where(eq(stories.id, id));
  await getMediaStorage().delete(rows[0].storageKey);

  return NextResponse.json({ ok: true });
}
