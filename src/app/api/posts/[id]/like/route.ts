import { NextResponse } from "next/server";
import { and, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { likes, posts, users } from "@/db/schema";
import { canViewUserContent } from "@/lib/access";
import { assertSameOrigin, getCurrentUser } from "@/lib/auth";
import { createNotification } from "@/lib/social";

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
    return NextResponse.json({ error: "Invalid post ID" }, { status: 400 });
  }

  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const rows = await db
    .select({ post: posts, author: users })
    .from(posts)
    .innerJoin(users, eq(posts.authorId, users.id))
    .where(eq(posts.id, id))
    .limit(1);

  if (!rows[0] || !(await canViewUserContent(user, rows[0].author))) {
    return NextResponse.json({ error: "Post not found" }, { status: 404 });
  }

  // Optional body { mode: "like" | "unlike" | "toggle" } for idempotent double-tap
  let mode: "like" | "unlike" | "toggle" = "toggle";
  try {
    const body = (await request.json()) as { mode?: string };
    if (body?.mode === "like" || body?.mode === "unlike") {
      mode = body.mode;
    }
  } catch {
    // Empty body defaults to toggle
  }

  const existing = await db
    .select({ postId: likes.postId })
    .from(likes)
    .where(and(eq(likes.userId, user.id), eq(likes.postId, id)))
    .limit(1);

  let liked = Boolean(existing[0]);

  if (mode === "like" || (mode === "toggle" && !liked)) {
    await db
      .insert(likes)
      .values({ userId: user.id, postId: id })
      .onConflictDoNothing();
    if (!liked) {
      await createNotification({
        recipientId: rows[0].author.id,
        actorId: user.id,
        type: "LIKE",
        postId: id,
      });
    }
    liked = true;
  } else if (mode === "unlike" || (mode === "toggle" && liked)) {
    await db
      .delete(likes)
      .where(and(eq(likes.userId, user.id), eq(likes.postId, id)));
    liked = false;
  }

  const countRows = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(likes)
    .where(eq(likes.postId, id));

  return NextResponse.json({
    liked,
    likeCount: Math.max(0, countRows[0]?.count ?? 0),
  });
}
