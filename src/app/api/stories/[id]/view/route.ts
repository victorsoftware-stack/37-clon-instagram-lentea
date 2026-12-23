import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { stories, storyViews, users } from "@/db/schema";
import { canViewUserContent } from "@/lib/access";
import { assertSameOrigin, getCurrentUser } from "@/lib/auth";

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(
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

  const viewer = await getCurrentUser();
  if (!viewer) {
    return NextResponse.json({ ok: true });
  }

  const rows = await db
    .select({ story: stories, author: users })
    .from(stories)
    .innerJoin(users, eq(stories.authorId, users.id))
    .where(eq(stories.id, id))
    .limit(1);

  if (!rows[0] || !(await canViewUserContent(viewer, rows[0].author))) {
    return NextResponse.json({ error: "Story not found" }, { status: 404 });
  }

  await db
    .insert(storyViews)
    .values({ storyId: id, viewerId: viewer.id })
    .onConflictDoNothing();

  return NextResponse.json({ ok: true });
}
