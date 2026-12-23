import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { postMedia, posts, users } from "@/db/schema";
import { canMutateContent, canViewUserContent } from "@/lib/access";
import { assertSameOrigin, getCurrentUser } from "@/lib/auth";
import { enrichPosts, syncPostHashtags } from "@/lib/social";
import { getMediaStorage } from "@/lib/storage";
import { updatePostSchema } from "@/lib/validation";

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  if (!UUID_REGEX.test(id)) {
    return NextResponse.json({ error: "Invalid post ID" }, { status: 400 });
  }

  const viewer = await getCurrentUser();
  const rows = await db
    .select({ post: posts, author: users })
    .from(posts)
    .innerJoin(users, eq(posts.authorId, users.id))
    .where(eq(posts.id, id))
    .limit(1);

  const record = rows[0];
  if (!record) {
    return NextResponse.json({ error: "Post not found" }, { status: 404 });
  }

  const allowed = await canViewUserContent(viewer, record.author);
  if (!allowed) {
    return NextResponse.json({ error: "Post not found" }, { status: 404 });
  }

  const [enriched] = await enrichPosts([record.post], viewer?.id ?? null);
  return NextResponse.json({ post: enriched });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!assertSameOrigin(request)) {
    return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  }

  const { id } = await context.params;
  if (!UUID_REGEX.test(id)) {
    return NextResponse.json({ error: "Invalid post ID" }, { status: 400 });
  }

  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const existing = await db
    .select()
    .from(posts)
    .where(eq(posts.id, id))
    .limit(1);
  if (!existing[0]) {
    return NextResponse.json({ error: "Post not found" }, { status: 404 });
  }

  // Only the original author can edit caption
  if (!canMutateContent(user, existing[0].authorId, false)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = updatePostSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Validation failed" }, { status: 400 });
  }

  const [updated] = await db
    .update(posts)
    .set({
      caption: parsed.data.caption,
      location:
        parsed.data.location !== undefined
          ? parsed.data.location || null
          : existing[0].location,
      updatedAt: new Date(),
    })
    .where(eq(posts.id, id))
    .returning();

  await syncPostHashtags(updated.id, updated.caption);
  const [enriched] = await enrichPosts([updated], user.id);

  return NextResponse.json({ post: enriched });
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!assertSameOrigin(request)) {
    return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  }

  const { id } = await context.params;
  if (!UUID_REGEX.test(id)) {
    return NextResponse.json({ error: "Invalid post ID" }, { status: 400 });
  }

  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const existing = await db
    .select()
    .from(posts)
    .where(eq(posts.id, id))
    .limit(1);
  if (!existing[0]) {
    return NextResponse.json({ error: "Post not found" }, { status: 404 });
  }

  if (!canMutateContent(user, existing[0].authorId, true)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const mediaRows = await db
    .select({ storageKey: postMedia.storageKey })
    .from(postMedia)
    .where(eq(postMedia.postId, id));

  await db.delete(posts).where(eq(posts.id, id));

  const storage = getMediaStorage();
  for (const m of mediaRows) {
    await storage.delete(m.storageKey);
  }

  return NextResponse.json({ ok: true });
}
