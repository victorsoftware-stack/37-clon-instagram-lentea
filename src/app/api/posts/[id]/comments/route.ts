import { NextResponse } from "next/server";
import { and, asc, eq, notInArray } from "drizzle-orm";
import { db } from "@/db";
import { comments, posts, users } from "@/db/schema";
import { canViewUserContent, getBlockedUserIds } from "@/lib/access";
import { assertSameOrigin, getCurrentUser } from "@/lib/auth";
import { checkRateLimit } from "@/lib/rate-limit";
import { createMentionNotifications, createNotification } from "@/lib/social";
import { createCommentSchema } from "@/lib/validation";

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
  const postRows = await db
    .select({ post: posts, author: users })
    .from(posts)
    .innerJoin(users, eq(posts.authorId, users.id))
    .where(eq(posts.id, id))
    .limit(1);

  if (!postRows[0] || !(await canViewUserContent(viewer, postRows[0].author))) {
    return NextResponse.json({ error: "Post not found" }, { status: 404 });
  }

  const blockedIds = await getBlockedUserIds(viewer?.id);

  const rows = await db
    .select({
      id: comments.id,
      postId: comments.postId,
      parentId: comments.parentId,
      content: comments.content,
      createdAt: comments.createdAt,
      author: {
        id: users.id,
        username: users.username,
        displayName: users.displayName,
        avatarUrl: users.avatarUrl,
        role: users.role,
      },
    })
    .from(comments)
    .innerJoin(users, eq(comments.authorId, users.id))
    .where(
      and(
        eq(comments.postId, id),
        eq(users.isSuspended, false),
        blockedIds.length > 0
          ? notInArray(comments.authorId, blockedIds)
          : undefined
      )
    )
    .orderBy(asc(comments.createdAt));

  return NextResponse.json({
    comments: rows.map((r) => ({
      ...r,
      createdAt: r.createdAt.toISOString(),
    })),
  });
}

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

  const rl = await checkRateLimit(`comment:${user.id}`, 40, 10 * 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many comments. Please slow down." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } }
    );
  }

  const postRows = await db
    .select({ post: posts, author: users })
    .from(posts)
    .innerJoin(users, eq(posts.authorId, users.id))
    .where(eq(posts.id, id))
    .limit(1);

  if (!postRows[0] || !(await canViewUserContent(user, postRows[0].author))) {
    return NextResponse.json({ error: "Post not found" }, { status: 404 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = createCommentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  let parentCommentAuthorId: string | null = null;
  let resolvedParentId: string | null = null;

  if (parsed.data.parentId) {
    const parentRows = await db
      .select()
      .from(comments)
      .where(
        and(eq(comments.id, parsed.data.parentId), eq(comments.postId, id))
      )
      .limit(1);
    if (!parentRows[0]) {
      return NextResponse.json(
        { error: "Parent comment not found" },
        { status: 404 }
      );
    }
    // Enforce 1-level reply depth by flattening reply-to-reply onto top-level parent
    resolvedParentId = parentRows[0].parentId ?? parentRows[0].id;
    parentCommentAuthorId = parentRows[0].authorId;
  }

  const [created] = await db
    .insert(comments)
    .values({
      postId: id,
      authorId: user.id,
      parentId: resolvedParentId,
      content: parsed.data.content,
    })
    .returning();

  await createNotification({
    recipientId: postRows[0].author.id,
    actorId: user.id,
    type: resolvedParentId ? "REPLY" : "COMMENT",
    postId: id,
    commentId: created.id,
  });

  if (parentCommentAuthorId && parentCommentAuthorId !== postRows[0].author.id) {
    await createNotification({
      recipientId: parentCommentAuthorId,
      actorId: user.id,
      type: "REPLY",
      postId: id,
      commentId: created.id,
    });
  }

  await createMentionNotifications(user.id, parsed.data.content, id, created.id);

  return NextResponse.json(
    {
      comment: {
        id: created.id,
        postId: created.postId,
        parentId: created.parentId,
        content: created.content,
        createdAt: created.createdAt.toISOString(),
        author: {
          id: user.id,
          username: user.username,
          displayName: user.displayName,
          avatarUrl: user.avatarUrl,
          role: user.role,
        },
      },
    },
    { status: 201 }
  );
}
