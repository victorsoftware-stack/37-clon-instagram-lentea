import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { posts, savedPosts, users } from "@/db/schema";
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

  const existing = await db
    .select({ postId: savedPosts.postId })
    .from(savedPosts)
    .where(and(eq(savedPosts.userId, user.id), eq(savedPosts.postId, id)))
    .limit(1);

  let saved: boolean;
  if (existing[0]) {
    await db
      .delete(savedPosts)
      .where(and(eq(savedPosts.userId, user.id), eq(savedPosts.postId, id)));
    saved = false;
  } else {
    await db
      .insert(savedPosts)
      .values({ userId: user.id, postId: id })
      .onConflictDoNothing();
    saved = true;
  }

  return NextResponse.json({ saved });
}
